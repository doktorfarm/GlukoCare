// Checks the research agent definition: valid frontmatter, and every file it tells itself to read exists.
import { readFileSync, existsSync } from "node:fs";
const root = new URL("../", import.meta.url);
const text = readFileSync(new URL(".claude/agents/glukocare-badania.md", root), "utf8");
const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
if (!m) throw new Error("agent: missing frontmatter");
const fm = Object.fromEntries(m[1].split("\n").map(l => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 1).trim()]));
for (const k of ["name", "description", "tools"]) if (!fm[k]) throw new Error("agent: frontmatter needs " + k);
if (fm.name !== "glukocare-badania") throw new Error("agent: name must match the file name");
const refs = [...new Set([...text.matchAll(/`((?:docs|tests|worker|hosted)\/[\w./-]+|CLAUDE\.md)`/g)].map(r => r[1]))];
for (const r of refs) if (!existsSync(new URL(r, root))) throw new Error("agent: referenced file is missing: " + r);
if (refs.length < 5) throw new Error("agent: expected references to CLAUDE.md, docs and tests");
const reg = readFileSync(new URL("docs/badania/wytyczne.md", root), "utf8");
if (!/Stan na \*\*\d{4}-\d{2}-\d{2}\*\*/.test(reg)) throw new Error("wytyczne.md: needs a dated 'Stan na' line");
console.log("PASS: research agent definition and its " + refs.length + " referenced files");
