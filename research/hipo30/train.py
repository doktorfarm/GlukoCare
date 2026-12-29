"""Model badawczy: czy w ciągu 30 min glukoza spadnie poniżej 70 mg/dl.

    python3 -I train.py --grid <plik.parquet z prepare.py> --out <katalog wyników>

Walidacja po pacjentach (GroupKFold, 5 części): model nigdy nie widzi danych osoby,
na której jest oceniany. Porównanie z prostą prognozą z trendu (jak alarm
„niedługo niski” w czytnikach CGM). Wyniki: metrics.json i results.md.
Tylko do badań. Nie służy do decyzji klinicznych ani do dawkowania.
"""
import argparse
import json
import os

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

HYPO = 70  # mg/dl, poziom 1 wg konsensusu TIR 2019
H = 6  # horyzont: 6 kroków po 5 min = 30 min
REFRACTORY = 6  # po alarmie kolejny dopiero po 30 min
SEED = 20261215

FEATURES = ["cgm", "d5", "d15", "d30", "d60", "slope30", "std60", "min60", "iob", "hour_sin", "hour_cos", "age"]


def features(g):
    """Cechy liczone wyłącznie z przeszłości (do chwili t włącznie)."""
    g = g.sort_values("t").reset_index(drop=True)
    c = g["cgm"]
    out = pd.DataFrame({"pt": g["pt"], "dataset": g["dataset"], "age": g["age"], "t": g["t"], "cgm": c})
    for k, name in ((1, "d5"), (3, "d15"), (6, "d30"), (12, "d60")):
        out[name] = c - c.shift(k)
    # Nachylenie z ostatnich 7 punktów (30 min), mg/dl na 5 min.
    x = np.arange(7) - 3.0
    lags = np.stack([c.shift(6 - i).values for i in range(7)], axis=1)
    out["slope30"] = (lags * x).sum(axis=1) / (x ** 2).sum()
    out["std60"] = c.rolling(13, min_periods=8).std()
    out["min60"] = c.rolling(13, min_periods=8).min()
    # Uproszczona insulina aktywna z bolusów: liniowy zanik w 4 h (bez bazy, bez modelu farmakokinetyki).
    w = np.linspace(1, 0, 48, endpoint=False)
    out["iob"] = np.convolve(g["bolus"].values, w)[: len(g)]
    hour = g["t"].dt.hour + g["t"].dt.minute / 60
    out["hour_sin"] = np.sin(2 * np.pi * hour / 24)
    out["hour_cos"] = np.cos(2 * np.pi * hour / 24)
    # Cel: najniższa wartość w kolejnych 30 min.
    fut = np.stack([c.shift(-k).values for k in range(1, H + 1)], axis=1)
    out["fut_n"] = np.isfinite(fut).sum(axis=1)
    with np.errstate(all="ignore"):
        out["fut_min"] = np.nanmin(np.where(np.isfinite(fut), fut, np.inf), axis=1)
    out["y"] = (out["fut_min"] < HYPO).astype(int)
    out["recent_n"] = c.rolling(7, min_periods=1).count()
    return out


def baseline_score(df):
    """Prognoza z trendu: wartość za 30 min = obecna + 6 × nachylenie z 15 min."""
    pred = df["cgm"] + 6 * (df["d15"] / 3)
    return pred, -pred.values  # niższa prognoza = wyższe ryzyko


def alarm_stats(df, alarm):
    """Alarmy z przerwą 30 min: trafione, fałszywe na dobę, wykryte epizody i czas wyprzedzenia."""
    trig_total = trig_true = 0
    caught = episodes = 0
    leads = []
    days = 0.0
    for _, g in df.assign(alarm=alarm).groupby("pt", sort=False):
        g = g.sort_values("t")
        a = g["alarm"].values
        y = g["y"].values
        t = g["t"].values
        days += len(g) * 5 / 1440
        last = -10 ** 9
        trig_idx = []
        for i in np.flatnonzero(a):
            if i - last >= REFRACTORY:
                trig_idx.append(i)
                last = i
        trig_idx = np.array(trig_idx, dtype=int)
        trig_total += len(trig_idx)
        trig_true += int(y[trig_idx].sum()) if len(trig_idx) else 0
        # Epizod: pierwszy punkt < 70 po co najmniej 30 min (6 odczytów) ≥ 70.
        below = g["cgm"].values < HYPO
        prev_ok = pd.Series(~below).rolling(H, min_periods=H).sum().shift(1).values == H
        onsets = np.flatnonzero(below & prev_ok)
        for o in onsets:
            episodes += 1
            window = (t >= t[o] - np.timedelta64(30, "m")) & (t <= t[o] - np.timedelta64(5, "m"))
            hits = np.flatnonzero(window & a.astype(bool))
            if len(hits):
                caught += 1
                leads.append((t[o] - t[hits[0]]) / np.timedelta64(1, "m"))
    false = trig_total - trig_true
    return {
        "alarmy": int(trig_total),
        "trafne_alarmy_proc": round(100 * trig_true / max(trig_total, 1), 1),
        "falszywe_na_dobe": round(false / days, 2),
        "epizody": int(episodes),
        "wykryte_epizody_proc": round(100 * caught / max(episodes, 1), 1),
        "mediana_wyprzedzenia_min": float(np.median(leads)) if leads else None,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--grid", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--train-step", type=int, default=3, help="co który wiersz do uczenia (oszczędność pamięci)")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)

    grid = pd.read_parquet(a.grid)
    df = pd.concat([features(g) for _, g in grid.groupby("pt", sort=False)], ignore_index=True)
    # Prognozujemy początek spadku: teraz ≥ 70, wystarczająco danych z przeszłości i przyszłości.
    full = df[(df["cgm"].notna())].copy()
    ok = full[(full["cgm"] >= HYPO) & (full["recent_n"] >= 5) & (full["fut_n"] >= 4) & full["d15"].notna()].copy()
    print("wiersze do oceny:", len(ok), "odsetek pozytywnych:", round(ok["y"].mean(), 4), "pacjenci:", ok["pt"].nunique())

    pts = np.array(sorted(ok["pt"].unique()))
    rng = np.random.default_rng(SEED)
    rng.shuffle(pts)
    fold_of = {p: i % 5 for i, p in enumerate(pts)}
    ok["fold"] = ok["pt"].map(fold_of)

    # Dwa punkty pracy. „Jak trend”: tyle alarmów, ile daje reguła z trendu (prognoza < 70).
    # „Połowa alarmów”: o połowę mniej. Progi zawsze dobierane na danych uczących danej części.
    FACTORS = {"jak trend": 1.0, "połowa alarmów": 0.5}
    oof = {"hgb": np.zeros(len(ok)), "logreg": np.zeros(len(ok))}
    thr = {(n, f): [] for n in ("hgb", "logreg", "trend") for f in FACTORS}
    base_pred, base_score = baseline_score(ok)
    base_rule = (base_pred < HYPO).values
    ok_idx = np.arange(len(ok))
    for k in range(5):
        tr = ok_idx[(ok["fold"] != k).values]
        te = ok_idx[(ok["fold"] == k).values]
        tr_s = tr[:: a.train_step]
        X, y = ok.iloc[tr_s][FEATURES], ok.iloc[tr_s]["y"]
        rate = base_rule[tr_s].mean()
        for f, fac in FACTORS.items():
            thr[("trend", f)].append(float(np.quantile(base_score[tr_s], 1 - rate * fac)))
        models = {
            "hgb": HistGradientBoostingClassifier(max_iter=300, learning_rate=0.08, max_leaf_nodes=31, random_state=SEED),
            "logreg": make_pipeline(StandardScaler(), LogisticRegression(max_iter=500)),
        }
        for name, m in models.items():
            med = X.median()
            Xf = X if name == "hgb" else X.fillna(med)
            m.fit(Xf, y)
            p_tr = m.predict_proba(Xf)[:, 1]
            for f, fac in FACTORS.items():
                thr[(name, f)].append(float(np.quantile(p_tr, 1 - rate * fac)))
            Xt = ok.iloc[te][FEATURES]
            Xt = Xt if name == "hgb" else Xt.fillna(med)
            oof[name][te] = m.predict_proba(Xt)[:, 1]
        print("część", k + 1, "gotowa")

    res = {"opis": "PEDAP + DCLP5, walidacja 5-krotna po pacjentach", "pacjenci": int(ok["pt"].nunique()),
           "wiersze": int(len(ok)), "pozytywne_proc": round(100 * ok["y"].mean(), 2), "modele": {}}
    y = ok["y"].values
    labels = {"trend": "trend (baseline)", "logreg": "regresja logistyczna", "hgb": "gradient boosting"}
    scores = {"trend": base_score, "logreg": oof["logreg"], "hgb": oof["hgb"]}
    variants = {}
    for f in FACTORS:
        for name in ("trend", "logreg", "hgb"):
            alarm = np.zeros(len(ok), dtype=bool)
            for k in range(5):
                m = (ok["fold"] == k).values
                alarm[m] = scores[name][m] >= thr[(name, f)][k]
            variants[f"{labels[name]}, {f}"] = (scores[name], alarm)

    groups = {"wszyscy": np.ones(len(ok), dtype=bool),
              "2-6 lat": (ok["age"] <= 6).values,
              "7-12 lat": ((ok["age"] >= 7) & (ok["age"] <= 12)).values,
              "13+ lat": (ok["age"] >= 13).values}
    for vname, (score, alarm) in variants.items():
        res["modele"][vname] = {}
        for gname, gm in groups.items():
            if gm.sum() == 0 or y[gm].sum() == 0:
                continue
            r = {"pacjenci": int(ok.loc[gm, "pt"].nunique()),
                 "AUROC": round(float(roc_auc_score(y[gm], score[gm])), 3),
                 "AUPRC": round(float(average_precision_score(y[gm], score[gm])), 3)}
            full_alarm = pd.Series(False, index=full.index)
            full_alarm.loc[ok.index[gm & alarm]] = True
            fm = full["pt"].isin(ok.loc[gm, "pt"].unique()).values
            r.update(alarm_stats(full[fm], full_alarm.values[fm]))
            res["modele"][vname][gname] = r
    with open(os.path.join(a.out, "metrics.json"), "w") as f:
        json.dump(res, f, ensure_ascii=False, indent=2)

    lines = [f"Pacjenci: {res['pacjenci']}, ocenianych chwil: {res['wiersze']:,}, z hipo w ciągu 30 min: {res['pozytywne_proc']}%", "",
             "| Model | Grupa | Pacjenci | AUROC | AUPRC | Wykryte epizody | Mediana wyprzedzenia | Trafne alarmy | Fałszywe/dobę |",
             "|---|---|---|---|---|---|---|---|---|"]
    for vname, gs in res["modele"].items():
        for gname, r in gs.items():
            lead = "—" if r["mediana_wyprzedzenia_min"] is None else f"{r['mediana_wyprzedzenia_min']:.0f} min"
            lines.append(f"| {vname} | {gname} | {r['pacjenci']} | {r['AUROC']} | {r['AUPRC']} | {r['wykryte_epizody_proc']}% z {r['epizody']} | {lead} | {r['trafne_alarmy_proc']}% | {r['falszywe_na_dobe']} |")
    with open(os.path.join(a.out, "results.md"), "w") as f:
        f.write("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
