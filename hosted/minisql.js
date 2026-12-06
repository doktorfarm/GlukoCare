// Minimal in-memory SQL engine for the hosted (browser) build of the demo.
// It implements only the SQL subset that worker/index.js and the migrations use,
// with SQLite semantics for NULL, and mimics node:sqlite's DatabaseSync API
// (exec, prepare().get/run), so tests/smoke.mjs can run on it unchanged.
// Unsupported SQL throws, so a new query in the worker fails loudly in tests.

export function createMiniDb() {
  const tables = new Map(); // name -> {cols: [{name, def}], rows: Map(pk -> row), pk}

  function tokenize(sql) {
    const out = [];
    const re = /\s+|--[^\n]*|(\?)|('(?:[^']|'')*')|(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)?)|(<=|>=|!=|<>|[=<>+\-*(),;])/y;
    let m;
    re.lastIndex = 0;
    while (re.lastIndex < sql.length) {
      const at = re.lastIndex;
      if (!(m = re.exec(sql))) throw new Error("minisql: cannot read SQL at: " + sql.slice(at, at + 20));
      if (m[1]) out.push({ t: "param" });
      else if (m[2]) out.push({ t: "str", v: m[2].slice(1, -1).replace(/''/g, "'") });
      else if (m[3]) out.push({ t: "num", v: Number(m[3]) });
      else if (m[4]) out.push({ t: "id", v: m[4], u: m[4].toUpperCase() });
      else if (m[5]) out.push({ t: "op", v: m[5] === "<>" ? "!=" : m[5] });
    }
    return out;
  }

  function parser(sql) {
    const toks = tokenize(sql);
    let i = 0, params = 0;
    const peek = () => toks[i];
    const isKw = (...kws) => peek()?.t === "id" && kws.includes(peek().u);
    const isOp = v => peek()?.t === "op" && peek().v === v;
    const kw = k => { if (!isKw(k)) throw new Error(`minisql: expected ${k} in: ${sql}`); i++; };
    const op = v => { if (!isOp(v)) throw new Error(`minisql: expected "${v}" in: ${sql}`); i++; };
    const ident = () => { const t = toks[i++]; if (t?.t !== "id") throw new Error("minisql: expected a name in: " + sql); return t.v; };
    function term() {
      const t = toks[i++];
      if (!t) throw new Error("minisql: unexpected end of: " + sql);
      if (t.t === "param") { const n = params++; return { k: "param", n }; }
      if (t.t === "num" || t.t === "str") return { k: "lit", v: t.v };
      if (t.t === "op" && t.v === "(") { const e = expr(); op(")"); return e; }
      if (t.t === "op" && t.v === "-") return { k: "neg", e: term() };
      if (t.t === "id") {
        if (t.u === "NULL") return { k: "lit", v: null };
        if (t.u === "COALESCE") {
          op("("); const args = [expr()];
          while (isOp(",")) { i++; args.push(expr()); }
          op(")"); return { k: "coalesce", args };
        }
        if (t.v.toLowerCase().startsWith("excluded.")) return { k: "excluded", c: t.v.slice(9) };
        return { k: "col", c: t.v };
      }
      throw new Error("minisql: unexpected token in: " + sql);
    }
    function expr() {
      let e = term();
      while (isOp("+") || isOp("-")) { const o = toks[i++].v; e = { k: "bin", o, a: e, b: term() }; }
      return e;
    }
    function pred() {
      const a = expr();
      if (isKw("IS")) {
        i++;
        let not = false;
        if (isKw("NOT")) { i++; not = true; }
        return { k: "is", not, a, b: expr() };
      }
      const t = toks[i++];
      if (t?.t !== "op" || !["=", "!=", "<", ">", "<=", ">="].includes(t.v)) throw new Error("minisql: expected a comparison in: " + sql);
      return { k: "cmp", o: t.v, a, b: expr() };
    }
    function cond() {
      const ps = [pred()];
      while (isKw("AND")) { i++; ps.push(pred()); }
      if (isKw("OR")) throw new Error("minisql: OR is not supported: " + sql);
      return ps;
    }
    function assigns() {
      const list = [];
      do { if (list.length) i++; const c = ident(); op("="); list.push([c, expr()]); } while (isOp(","));
      return list;
    }
    function names() {
      op("("); const list = [ident()];
      while (isOp(",")) { i++; list.push(ident()); }
      op(")"); return list;
    }
    function where() { if (isKw("WHERE")) { i++; return cond(); } return []; }
    function done(s) { if (isOp(";")) i++; if (i < toks.length) throw new Error("minisql: unsupported SQL after statement: " + sql); s.params = params; return s; }

    if (isKw("SELECT")) {
      i++;
      let cols = null;
      if (isOp("*")) i++;
      else { cols = [ident()]; while (isOp(",")) { i++; cols.push(ident()); } }
      kw("FROM");
      return done({ k: "select", table: ident(), cols, where: where() });
    }
    if (isKw("UPDATE")) {
      i++;
      const table = ident();
      kw("SET");
      return done({ k: "update", table, set: assigns(), where: where() });
    }
    if (isKw("INSERT")) {
      i++; kw("INTO");
      const table = ident(), cols = names();
      kw("VALUES"); op("(");
      const vals = [expr()];
      while (isOp(",")) { i++; vals.push(expr()); }
      op(")");
      let conflict = null;
      if (isKw("ON")) {
        i++; kw("CONFLICT");
        const target = names();
        kw("DO");
        if (isKw("NOTHING")) { i++; conflict = { target, nothing: true }; }
        else { kw("UPDATE"); kw("SET"); conflict = { target, set: assigns() }; }
      }
      return done({ k: "insert", table, cols, vals, conflict });
    }
    throw new Error("minisql: unsupported statement: " + sql);
  }

  function evaluate(e, row, args, excluded) {
    switch (e.k) {
      case "param": {
        const v = args[e.n];
        if (v === undefined) throw new Error("minisql: missing value for parameter " + (e.n + 1));
        return v;
      }
      case "lit": return e.v;
      case "col": if (!(e.c in row)) throw new Error("minisql: no such column: " + e.c); return row[e.c];
      case "excluded": return excluded[e.c] ?? null;
      case "neg": { const v = evaluate(e.e, row, args, excluded); return v == null ? null : -v; }
      case "coalesce": for (const a of e.args) { const v = evaluate(a, row, args, excluded); if (v != null) return v; } return null;
      case "bin": {
        const a = evaluate(e.a, row, args, excluded), b = evaluate(e.b, row, args, excluded);
        if (a == null || b == null) return null;
        return e.o === "+" ? a + b : a - b;
      }
    }
    throw new Error("minisql: cannot evaluate " + e.k);
  }
  function holds(ps, row, args) {
    return ps.every(p => {
      const a = evaluate(p.a, row, args), b = evaluate(p.b, row, args);
      if (p.k === "is") return (a === b || (a == null && b == null)) !== p.not;
      if (a == null || b == null) return false;
      switch (p.o) {
        case "=": return a === b;
        case "!=": return a !== b;
        case "<": return a < b;
        case ">": return a > b;
        case "<=": return a <= b;
        case ">=": return a >= b;
      }
    });
  }
  const table = name => { const t = tables.get(name); if (!t) throw new Error("minisql: no such table: " + name); return t; };
  const blank = t => Object.fromEntries(t.cols.map(c => [c.name, c.def]));

  function run(s, args) {
    if (args.length !== s.params) throw new Error(`minisql: expected ${s.params} values, got ${args.length}`);
    const t = table(s.table);
    if (s.k === "select") {
      for (const row of t.rows.values()) if (holds(s.where, row, args)) {
        return s.cols ? Object.fromEntries(s.cols.map(c => [c, evaluate({ k: "col", c }, row, args)])) : { ...row };
      }
      return undefined;
    }
    if (s.k === "update") {
      let changes = 0;
      for (const [pk, row] of t.rows) if (holds(s.where, row, args)) {
        const next = { ...row };
        for (const [c, e] of s.set) { if (!(c in row)) throw new Error("minisql: no such column: " + c); next[c] = evaluate(e, row, args); }
        t.rows.set(pk, next); changes++;
      }
      return { changes, lastInsertRowid: 0 };
    }
    if (s.k === "insert") {
      const incoming = blank(t);
      s.cols.forEach((c, n) => { if (!(c in incoming)) throw new Error("minisql: no such column: " + c); incoming[c] = evaluate(s.vals[n], incoming, args); });
      const pk = incoming[t.pk];
      const old = t.rows.get(pk);
      if (old) {
        if (!s.conflict || s.conflict.target.length !== 1 || s.conflict.target[0] !== t.pk) throw new Error("minisql: UNIQUE constraint failed: " + t.pk);
        if (s.conflict.nothing) return { changes: 0, lastInsertRowid: 0 };
        const next = { ...old };
        for (const [c, e] of s.conflict.set) { if (!(c in old)) throw new Error("minisql: no such column: " + c); next[c] = evaluate(e, old, args, incoming); }
        t.rows.set(pk, next);
      } else t.rows.set(pk, incoming);
      return { changes: 1, lastInsertRowid: 0 };
    }
  }

  const cache = new Map();
  const db = {
    // Migrations: CREATE TABLE and ALTER TABLE ... ADD COLUMN, as used in drizzle/.
    exec(sqlText) {
      const text = sqlText.replace(/--[^\n]*/g, "");
      for (const raw of text.split(";")) {
        const stmt = raw.trim();
        if (!stmt) continue;
        let m;
        if ((m = /^CREATE TABLE\s+(\w+)\s*\(([\s\S]*)\)$/i.exec(stmt))) {
          const cols = [], t = { cols, rows: new Map(), pk: null };
          for (const part of m[2].split(",")) {
            const c = /^\s*(\w+)\s+\w+([\s\S]*)$/.exec(part);
            if (!c) throw new Error("minisql: cannot read column: " + part);
            cols.push({ name: c[1], def: defaultOf(c[2]) });
            if (/PRIMARY KEY/i.test(c[2])) t.pk = c[1];
          }
          if (!t.pk) throw new Error("minisql: table needs a PRIMARY KEY: " + m[1]);
          tables.set(m[1], t);
        } else if ((m = /^ALTER TABLE\s+(\w+)\s+ADD COLUMN\s+(\w+)\s+\w+([\s\S]*)$/i.exec(stmt))) {
          const t = table(m[1]), def = defaultOf(m[3]);
          t.cols.push({ name: m[2], def });
          for (const [pk, row] of t.rows) t.rows.set(pk, { ...row, [m[2]]: def });
        } else throw new Error("minisql: unsupported migration: " + stmt);
      }
    },
    prepare(sql) {
      if (!cache.has(sql)) cache.set(sql, parser(sql));
      const s = cache.get(sql);
      return { get: (...args) => run(s, args), run: (...args) => run(s, args) };
    },
    // Used by the hosted page to persist and restore one owner's row.
    getRow(name, pk) { const r = table(name).rows.get(pk); return r ? { ...r } : null; },
    putRow(name, row) {
      const t = table(name), next = blank(t);
      for (const c of t.cols) if (row[c.name] !== undefined) next[c.name] = row[c.name];
      if (next[t.pk] == null) throw new Error("minisql: row has no " + t.pk);
      t.rows.set(next[t.pk], next);
    },
  };
  function defaultOf(rest) {
    const d = /DEFAULT\s+('(?:[^']|'')*'|-?\d+(?:\.\d+)?|NULL)/i.exec(rest);
    if (!d || /^NULL$/i.test(d[1])) return null;
    return d[1].startsWith("'") ? d[1].slice(1, -1).replace(/''/g, "'") : Number(d[1]);
  }
  return db;
}
