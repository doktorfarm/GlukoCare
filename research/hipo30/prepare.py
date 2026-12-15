"""Przygotowanie danych PEDAP i DCLP5 (Jaeb Center) do modelu hipo za 30 min.

Uruchomienie (dane NIE trafiają do repozytorium):
    python3 -I prepare.py --pedap <katalog z plikami PEDAP> --dclp5 <katalog DCLP5> --out <plik.parquet>

Wynik: jedna tabela na siatce 5-minutowej: pacjent, zbiór, wiek, czas, CGM, bolus (U),
węglowodany (g, tylko PEDAP). Bez dat urodzenia ani innych danych z ankiet.
"""
import argparse
import os

import numpy as np
import pandas as pd

GRID = "5min"


def read_pipe(path, cols):
    return pd.read_csv(path, sep="|", usecols=cols, dtype=str, low_memory=False)


def to_grid(cgm, bolus, ptid_col="PtID"):
    """Zaokrągla odczyty CGM do siatki 5 min i dokleja sumy bolusów i węglowodanów."""
    cgm = cgm.dropna(subset=["t", "cgm"])
    cgm["t"] = cgm["t"].dt.round(GRID)
    g = cgm.groupby([ptid_col, "t"], as_index=False)["cgm"].mean()
    b = bolus.dropna(subset=["t"]).copy()
    b["t"] = b["t"].dt.floor(GRID)
    agg = {"bolus": "sum"}
    if "carbs" in b:
        agg["carbs"] = "sum"
    b = b.groupby([ptid_col, "t"], as_index=False).agg(agg)
    out = []
    for pt, gp in g.groupby(ptid_col):
        idx = pd.date_range(gp["t"].min(), gp["t"].max(), freq=GRID)
        s = gp.set_index("t")["cgm"].reindex(idx)
        frame = pd.DataFrame({"t": idx, "cgm": s.values})
        frame[ptid_col] = pt
        bp = b[b[ptid_col] == pt].set_index("t")
        frame["bolus"] = bp["bolus"].reindex(idx).fillna(0).values
        if "carbs" in bp:
            frame["carbs"] = bp["carbs"].reindex(idx).fillna(0).values
        else:
            frame["carbs"] = np.nan
        out.append(frame)
    return pd.concat(out, ignore_index=True)


def parse_cgm(df, tcol):
    df = df.rename(columns={tcol: "t", "CGMValue": "cgm"})
    df["t"] = pd.to_datetime(df["t"], format="%m/%d/%Y %I:%M:%S %p", errors="coerce")
    df["cgm"] = pd.to_numeric(df["cgm"], errors="coerce")
    # Pompa Tandem zapisuje 40 (LOW) i 400 (HIGH) jako granice zakresu sensora.
    df.loc[(df["cgm"] < 39) | (df["cgm"] > 401), "cgm"] = np.nan
    return df[["PtID", "t", "cgm"]]


def pedap(root):
    f = lambda n: os.path.join(root, n)
    cgm = parse_cgm(read_pipe(f("PEDAPTandemCGMDATAGXB.txt"), ["PtID", "DeviceDtTm", "CGMValue"]), "DeviceDtTm")
    b = read_pipe(f("PEDAPTandemBolusDelivered.txt"), ["PtID", "DeviceDtTm", "BolusAmount", "CarbAmount"])
    b = b.rename(columns={"DeviceDtTm": "t", "BolusAmount": "bolus", "CarbAmount": "carbs"})
    b["t"] = pd.to_datetime(b["t"], format="%m/%d/%Y %I:%M:%S %p", errors="coerce")
    b["bolus"] = pd.to_numeric(b["bolus"], errors="coerce").fillna(0)
    b["carbs"] = pd.to_numeric(b["carbs"], errors="coerce").fillna(0)
    roster = read_pipe(f("PtRoster.txt"), ["PtID", "AgeAsofEnrollDt"]).rename(columns={"AgeAsofEnrollDt": "age"})
    g = to_grid(cgm, b)
    g["dataset"] = "PEDAP"
    return g, roster


def dclp5(root):
    f = lambda n: os.path.join(root, n)
    raw = read_pipe(f("DCLP5TandemCGMDATAGXB_b.txt"), ["PtID", "DataDtTm", "CGMValue", "DataDtTm_adjusted"])
    # Kolumna *_adjusted (gdy wypełniona) to czas po korekcie zegara pompy.
    raw["DataDtTm"] = raw["DataDtTm_adjusted"].fillna(raw["DataDtTm"])
    cgm = parse_cgm(raw.drop(columns="DataDtTm_adjusted"), "DataDtTm")
    b = read_pipe(f("DCLP5TandemBolus_Completed_Combined_b.txt"), ["PtID", "DataDtTm", "BolusAmount", "DataDtTm_adjusted"])
    b["DataDtTm"] = b["DataDtTm_adjusted"].fillna(b["DataDtTm"])
    b = b.rename(columns={"DataDtTm": "t", "BolusAmount": "bolus"})[["PtID", "t", "bolus"]]
    b["t"] = pd.to_datetime(b["t"], format="%m/%d/%Y %I:%M:%S %p", errors="coerce")
    b["bolus"] = pd.to_numeric(b["bolus"], errors="coerce").fillna(0)
    roster = read_pipe(f("PtRoster.txt"), ["PtID", "AgeAtEnrollment"]).rename(columns={"AgeAtEnrollment": "age"})
    g = to_grid(cgm, b)
    g["dataset"] = "DCLP5"
    return g, roster


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pedap", required=True)
    ap.add_argument("--dclp5", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    parts = []
    for fn, root in ((pedap, a.pedap), (dclp5, a.dclp5)):
        g, roster = fn(root)
        roster["age"] = pd.to_numeric(roster["age"], errors="coerce")
        g = g.merge(roster.drop_duplicates("PtID"), on="PtID", how="left")
        # Identyfikator pacjenta unikalny między zbiorami.
        g["pt"] = g["dataset"] + "-" + g["PtID"].astype(str)
        parts.append(g.drop(columns="PtID"))
        print(fn.__name__, "pacjenci:", g["PtID"].nunique(), "punkty siatki:", len(g), "z CGM:", int(g["cgm"].notna().sum()))
    pd.concat(parts, ignore_index=True).to_parquet(a.out, index=False)


if __name__ == "__main__":
    main()
