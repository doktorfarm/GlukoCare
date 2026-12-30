// The page /przychodnia-sor: two systems, one goal. The fictional clinic (view K) and the fictional emergency department
// (view E) each talk to the server on their own, with their own view header, so each column shows only what that system
// may see (the server decides, lib/care-loop.mjs and worker/index.js). The middle is the link between them: every packet
// is a real message of the case, drawn where its clock puts it (sent → delivered, or stopped and red when it failed).
// Nothing here is a recording: the autopilot presses the same buttons a person would, through the same API.
// ?system=przychodnia or ?system=sor shows one system, for two devices. Reduced motion: no moving packets.
// The script avoids backticks and dollar-brace so it can live in this template literal unchanged.

import { yearsPl } from "./care-loop.mjs";
import { siteNav, NAV_WORKER, SITE_NAV_CSS } from "./site-nav.mjs";
import { READ_TIME_JS } from "./read-time.mjs";

export const LOOP_SCRIPT_MARK = "<script>\n/* two-systems */";

export const TWO_SYSTEMS_PAGE = String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GlukoCare • Widok techniczny: poradnia i SOR</title>
<style>
${SITE_NAV_CSS}
:root{color-scheme:dark;--text:#ece9fb;--muted:#aca6cc;--edge:#a78bfa2e;--panel:#16132bcc;--k:#5eead4;--e:#fb7185;--ok:#86efac;--warn:#fde68a;--bad:#fca5a5;--accent:#a78bfa}
*{box-sizing:border-box}html{background:#0b0a18}
body{margin:0;min-height:100dvh;color:var(--text);font-family:system-ui,-apple-system,sans-serif;background:radial-gradient(ellipse at 12% -8%,#0f766e44,transparent 50%),radial-gradient(ellipse at 88% -8%,#be123c3d,transparent 50%),#0b0a18}
a{color:#c4b5fd}button{font:inherit;font-weight:720;border:0;border-radius:12px;padding:10px 14px;min-height:44px;cursor:pointer;background:#7c4ddb;color:#fff}
.vsel{display:inline-flex;gap:6px;align-items:center;font-size:.875rem}.vsel select{min-height:44px;max-width:min(260px,calc(100vw - 120px));min-width:0;border-radius:12px;border:1px solid var(--edge);background:#1a1530;color:var(--text);padding:6px 8px;font:inherit}button.ghost{background:#ffffff12;color:var(--text);border:1px solid var(--edge)}button:disabled{opacity:.45;cursor:default}
button:focus-visible,a:focus-visible,summary:focus-visible,input:focus-visible{outline:3px solid #e879f9;outline-offset:2px}
header{padding:16px 18px 6px;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:baseline}
h1{margin:0;font-size:1.35rem;letter-spacing:-.02em}h1 b{background:linear-gradient(90deg,var(--k),var(--accent),var(--e));-webkit-background-clip:text;background-clip:text;color:transparent}
.tags{display:flex;flex-wrap:wrap;gap:6px}.tag{font-size:.75rem;padding:4px 9px;border-radius:999px;border:1px solid var(--edge);color:var(--muted)}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:6px 18px 10px}.bar .sep{flex:1}
.barmore{position:relative}.barmore>summary,.emore>summary{cursor:pointer;list-style:none;display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--edge);color:var(--muted,#aca6cc);font-weight:600;font-size:.9rem}.barmore>summary::-webkit-details-marker,.emore>summary::-webkit-details-marker{display:none}.barmore>summary::after,.emore>summary::after{content:" ▾";margin-left:6px}.barmore[open]>summary::after,.emore[open]>summary::after{content:" ▴"}
.bmenu{position:absolute;z-index:40;top:calc(100% + 6px);left:0;display:grid;gap:6px;min-width:min(300px,86vw);padding:8px;border:1px solid var(--edge);border-radius:14px;background:var(--panel);box-shadow:0 12px 30px rgba(0,0,0,.45);background:#16132b}.bmenu button{text-align:left}
.emore{margin-top:10px}
.goal{margin:0 18px 12px;padding:12px 14px;border:1px solid var(--edge);border-radius:18px;background:var(--panel)}
.goal p{margin:0 0 10px;font-weight:700}.goal .who{float:right;font-size:.8125rem;color:var(--muted);font-weight:600}
.who b{padding:3px 9px;border-radius:999px;color:#0b0a18;transition:background .5s}.who b[data-o="K"]{background:var(--k)}.who b[data-o="E"]{background:var(--e)}
.ms{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;list-style:none;margin:0;padding:0;position:relative}@media(max-width:600px){.ms{grid-template-columns:repeat(7,minmax(68px,1fr));overflow-x:auto;scrollbar-width:none;padding-bottom:2px}.ms::-webkit-scrollbar{display:none}}
.ms li{font-size:.75rem;color:var(--muted);text-align:center;padding:26px 2px 0;position:relative;line-height:1.25}
.ms li::before{content:"";position:absolute;top:4px;left:50%;width:16px;height:16px;margin-left:-8px;border-radius:50%;border:2px solid #4c4672;background:#0b0a18;transition:all .5s}
.ms li[data-done="1"]{color:var(--text)}.ms li[data-done="1"]::before{background:var(--ok);border-color:var(--ok);box-shadow:0 0 14px var(--ok)}
.ms li:not(:last-child)::after{content:"";position:absolute;top:11px;left:calc(50% + 10px);right:calc(-50% + 10px);height:2px;background:#4c4672}
.ms li[data-done="1"]:not(:last-child)::after{background:linear-gradient(90deg,var(--ok),#4c4672)}
.grid{display:grid;gap:12px;padding:0 12px 12px;grid-template-columns:minmax(0,1fr)}
@media(min-width:1000px){.grid{grid-template-columns:minmax(0,1fr) 220px minmax(0,1fr)}}
body[data-only] .grid{grid-template-columns:minmax(0,1fr)}
.sys{border:1px solid var(--edge);border-radius:20px;background:var(--panel);padding:14px;min-width:0;position:relative;overflow:hidden}
.sys::before{content:"";position:absolute;inset:0 0 auto;height:3px;background:var(--c)}
.sys[data-sys="K"]{--c:var(--k)}.sys[data-sys="E"]{--c:var(--e)}
.sys[data-lead="1"]{box-shadow:0 0 0 1px var(--c),0 0 32px -8px var(--c)}
.sys h2{margin:0;font-size:1.1rem;display:flex;gap:8px;align-items:center}.sys h2 i{width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 10px var(--c)}
.sys .site{margin:2px 0 10px;color:var(--muted);font-size:.8125rem}
.card{border:1px solid var(--edge);border-radius:14px;padding:10px 12px;margin:0 0 10px;background:#0b0a1866}
.card h3{margin:0 0 6px;font-size:.9375rem}.card p{margin:0 0 6px;font-size:.875rem;line-height:1.45}.muted{color:var(--muted)}
.card.flash{animation:flash 1.4s ease-out}@keyframes flash{from{box-shadow:0 0 0 2px var(--c),0 0 30px var(--c)}to{box-shadow:none}}
.tir{display:flex;height:16px;border-radius:8px;overflow:hidden;margin:6px 0 4px}.tir span{display:block;height:100%}
.legend{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:.75rem;color:var(--muted)}
.recs{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.recs li{border-left:3px solid var(--p);padding:4px 0 4px 10px}.recs li[data-new="1"]{background:linear-gradient(90deg,#fde68a1f,transparent);animation:flash 1.6s}
.recs li[data-p="pilne"]{--p:var(--bad)}.recs li[data-p="ważne"]{--p:var(--warn)}.recs li[data-p="informacja"]{--p:var(--accent)}
.prio{font-size:.6875rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--p)}.newtag{margin-left:6px;font-size:.6875rem;font-weight:800;color:#0b0a18;background:var(--warn);padding:1px 6px;border-radius:6px}
.ev{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
.ev details{font-size:.75rem}.ev summary{cursor:pointer;list-style:none;padding:2px 8px;border-radius:999px;background:#a78bfa22;border:1px solid #a78bfa55}
.ev summary::-webkit-details-marker{display:none}.ev details[open]{flex-basis:100%}.ev details div{margin-top:4px;padding:8px;border-radius:10px;background:#0b0a18;color:var(--muted);line-height:1.4}
.crit{list-style:none;margin:6px 0;padding:0;font-size:.8125rem;display:grid;gap:3px}.crit li::before{content:"✗ ";color:var(--muted)}.crit li[data-met="1"]::before{content:"✓ ";color:var(--ok)}
.sev{display:inline-block;margin:2px 0 6px;padding:3px 10px;border-radius:999px;font-weight:800;font-size:.8125rem;background:var(--bad);color:#3b0712}
.labs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:6px 0}.labs label{font-size:.75rem;color:var(--muted);display:grid;gap:2px}
.labs input{font:inherit;padding:7px 8px;border-radius:9px;border:1px solid var(--edge);background:#0b0a18;color:var(--text);min-width:0}
.acts{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0}.acts:empty{display:none}
.note{font-size:.75rem;color:var(--muted);margin:6px 0 0}
.offline{margin:0 0 10px;padding:8px 10px;border-radius:12px;background:#fde68a22;border:1px solid #fde68a66;color:var(--warn);font-size:.8125rem}
.bus{border:1px solid var(--edge);border-radius:20px;background:var(--panel);padding:10px;display:flex;flex-direction:column;gap:8px;min-width:0}
body[data-only] .bus{order:-1}
.bus h2{margin:0;font-size:.875rem;text-align:center;color:var(--muted)}
.bus svg{width:100%;height:auto;display:block}
.lane{stroke:#4c4672;stroke-width:2;stroke-dasharray:4 6;fill:none}.bus[data-down="1"] .lane{stroke:#fca5a580;stroke-dasharray:2 10}
.end{font-size:11px;font-weight:800}.endK{fill:var(--k)}.endE{fill:var(--e)}
.pk circle{stroke:#0b0a18;stroke-width:2}.pk text{font-size:9px;font-weight:800;fill:#0b0a18;text-anchor:middle;dominant-baseline:central}
.pk[data-s="pending"] circle{fill:var(--accent);filter:drop-shadow(0 0 6px var(--accent))}.pk[data-s="failed"] circle{fill:var(--bad)}
.pk[data-s="delivered"] circle{fill:var(--warn)}.pk[data-s="read"] circle{fill:#93c5fd}.pk[data-s="accepted"] circle{fill:var(--ok)}
.msgs{list-style:none;margin:0;padding:0;display:grid;gap:6px;font-size:.75rem}
.msgs li{border:1px solid var(--edge);border-radius:10px;padding:6px 8px;line-height:1.35}.msgs b{display:block;font-size:.8125rem}
.msgs li[data-s="failed"]{border-color:#fca5a5aa}.msgs li[data-s="accepted"]{border-color:#86efac88}
.log{margin:0 12px 12px;border:1px solid var(--edge);border-radius:18px;background:var(--panel);padding:10px 14px}
.log h2{margin:0 0 6px;font-size:.9375rem}.log ol{margin:0;padding:0;list-style:none;display:grid;gap:4px;font-size:.8125rem;max-height:240px;overflow:auto}
.log li{display:grid;grid-template-columns:70px 88px 1fr;gap:6px}.log time{color:var(--muted);font-variant-numeric:tabular-nums}
.log .w{font-weight:800}.log .wK{color:var(--k)}.log .wE{color:var(--e)}.log .wsystem{color:var(--accent)}
.net{margin:0 12px 12px;border:1px solid var(--edge);border-radius:20px;background:var(--panel);padding:12px 14px;display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
@media(min-width:1000px){.net{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr)}}
.net h2{margin:0 0 2px;font-size:1.05rem}.net svg{width:100%;height:auto;display:block}
.mapbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin:6px 0 2px;font-size:.8125rem;color:var(--muted)}
.sw{display:inline-flex;align-items:center;gap:6px;cursor:pointer}.sw input{appearance:none;-webkit-appearance:none;width:30px;height:17px;border-radius:9px;background:#4c4672;position:relative;margin:0;cursor:pointer;transition:background .2s}
.sw input::after{content:"";position:absolute;left:2px;top:2px;width:13px;height:13px;border-radius:50%;background:#ece9fb;transition:transform .2s}.sw input:checked{background:var(--accent)}.sw input:checked::after{transform:translateX(13px)}
.sw input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.legend{display:flex;flex-wrap:wrap;gap:4px 12px;margin-left:auto}.legend span{display:inline-flex;align-items:center;gap:5px}.legend i{width:9px;height:9px;border-radius:50%;display:inline-block;background:var(--c)}
.ring{fill:none;stroke:#a78bfa40;stroke-width:1.2;stroke-dasharray:3 5}.ringl{fill:var(--muted);font-size:9.5px;text-anchor:middle;letter-spacing:.06em;text-transform:uppercase}
.edge{stroke:#4c4672;stroke-width:1.4;transition:opacity .3s}.edge[data-s]{stroke:#a78bfa99;stroke-width:2}.edge[data-s="done"]{stroke:#86efacaa}.edge[data-s="taken"]{stroke:#93c5fdaa}
.edge[data-s="overdue"],.edge[data-s="declined"],.edge[data-s="failed"]{stroke:#fca5a5bb;stroke-dasharray:5 4}.edge[data-s="withdrawn"]{stroke:#4c4672;stroke-dasharray:2 4}
.nd{transition:opacity .3s}.nd .disc{fill:#16132b;stroke:#4c4672;stroke-width:2.2;transition:fill .4s,stroke .4s}.nd .ico{fill:none;stroke:#c4b5fd;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.nd text{fill:var(--text);font-size:10.5px;text-anchor:middle;font-weight:600}.nd .sub{fill:var(--muted);font-size:9px;font-weight:400}.nd .dot{fill:transparent;stroke:#0b0a18;stroke-width:2}
.nd[data-s="pending"] .disc,.nd[data-s="delivered"] .disc{stroke:var(--warn)}.nd[data-s="pending"] .dot,.nd[data-s="delivered"] .dot{fill:var(--warn)}
.nd[data-s="taken"] .disc{stroke:#93c5fd;fill:#1e3a5f}.nd[data-s="taken"] .dot{fill:#93c5fd}
.nd[data-s="done"] .disc{stroke:var(--ok);fill:#14532d;filter:drop-shadow(0 0 8px #86efac88)}.nd[data-s="done"] .dot{fill:var(--ok)}
.nd[data-s="overdue"] .disc,.nd[data-s="declined"] .disc,.nd[data-s="failed"] .disc{stroke:var(--bad);animation:pulse 1.2s infinite alternate}.nd[data-s="overdue"] .dot,.nd[data-s="declined"] .dot,.nd[data-s="failed"] .dot{fill:var(--bad)}
.nd[data-s="withdrawn"] .disc{stroke-dasharray:3 3}.nd[data-hub="1"] .disc{stroke:var(--k);fill:#0f3d3a;stroke-width:2.6}.nd[data-hub="1"] .ico{stroke:var(--k)}
.nd[data-sup="1"] .disc{stroke:#fdba74}.nd[data-sup="1"] .ico{stroke:#fdba74}.nd[data-sup="1"][data-s="alert"] .disc{stroke:var(--bad);animation:pulse 1s infinite alternate}.nd[data-sup="1"][data-s="alert"] .dot{fill:var(--bad)}
.nd[data-dim="1"],.edge[data-dim="1"]{opacity:.18}
@keyframes pulse{from{stroke-width:2.2}to{stroke-width:5.5}}
.tk circle{fill:var(--accent);stroke:#0b0a18;stroke-width:2;filter:drop-shadow(0 0 6px var(--accent))}
.hist{grid-column:1/-1;border-top:1px solid var(--edge);padding-top:10px}.hist h3{margin:0 0 6px;font-size:.875rem;display:flex;gap:8px;align-items:baseline}.hist h3 small{color:var(--muted);font-weight:400}
.chips{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 8px;scroll-snap-type:x proximity}
.chip{flex:0 0 auto;scroll-snap-align:end;display:grid;justify-items:center;gap:3px;width:96px;padding:7px 6px;border:1px solid var(--edge);border-radius:12px;background:#0b0a1866;color:var(--text);font:inherit;font-size:.6875rem;line-height:1.25;cursor:pointer;text-align:center}
.chip i{width:22px;height:22px;border-radius:50%;border:2px solid #4c4672;display:grid;place-items:center;font-style:normal;font-size:.625rem;color:var(--muted)}
.chip time{color:var(--muted);font-variant-numeric:tabular-nums}.chip span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.chip[aria-pressed="true"]{border-color:var(--accent);background:#a78bfa22}.chip[aria-pressed="true"] i{border-color:var(--accent);color:var(--text)}.chip[data-live="1"] i{border-color:var(--k)}
.replay{margin:0 0 6px;font-size:.75rem;color:var(--warn)}
.roles{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));align-content:start}
.role{border:1px solid var(--edge);border-radius:14px;padding:10px 12px;background:#0b0a1866}.role h3{margin:0 0 4px;font-size:.9375rem}
.role .task{margin:6px 0 0;padding:6px 8px;border-radius:10px;background:#ffffff08;font-size:.8125rem;line-height:1.4}.role .task b{display:block}
.role .task[data-s="done"]{background:#86efac14}.role .task[data-s="overdue"],.role .task[data-s="declined"]{background:#fca5a518}
body[data-only] .net{grid-template-columns:minmax(0,1fr)}body[data-net] main,body[data-net] .goal .who{display:none}
footer{padding:0 18px 20px;font-size:.75rem;color:var(--muted);line-height:1.5}
.flow{margin:0 18px 12px;display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}@media(min-width:1000px){.flow{grid-template-columns:minmax(300px,.8fr) minmax(0,1.6fr)}}
.pipe{grid-column:1/-1;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;list-style:none;margin:0;padding:0}
.pipe li{position:relative;border:1px solid var(--edge);border-radius:14px;padding:8px 10px;background:var(--panel);font-size:.75rem;color:var(--muted);line-height:1.3;transition:all .4s}
.pipe li b{display:block;font-size:.8125rem;color:var(--text)}.pipe li+li::before{content:"→";position:absolute;left:-12px;top:50%;transform:translateY(-50%);color:#4c4672;font-weight:800}
.pipe li[data-on="1"]{border-color:#5eead488;background:#0f3d3a99}.pipe li[data-on="1"]::before{color:var(--k)}
.pipe li[data-warn="1"]{border-color:#fde68aaa;background:#78350f55}.pipe li[data-alarm="1"]{border-color:#fca5a5;background:#7f1d1d66;animation:glow 1.2s infinite alternate}
@keyframes glow{from{box-shadow:0 0 0 #fca5a500}to{box-shadow:0 0 18px #fca5a566}}
@media(max-width:700px){.pipe{grid-template-columns:repeat(3,minmax(0,1fr))}.pipe li+li::before{display:none}}
.sensor,.mapc{border:1px solid var(--edge);border-radius:20px;background:var(--panel);padding:12px 14px}.sensor h2,.mapc h2{margin:0 0 4px;font-size:1.05rem}
.val{display:flex;align-items:baseline;gap:10px;margin:6px 0}.val b{white-space:nowrap;font-size:2.2rem;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.val span{color:var(--muted);font-size:.875rem}
.val[data-stale="1"] b{color:var(--muted);text-decoration:line-through 2px #fca5a5aa}
.kind{display:inline-block;padding:4px 10px;border-radius:999px;font-size:.8125rem;font-weight:700;background:#ffffff12}
.kind[data-k="hypo2"],.kind[data-k="hyper2"]{background:#7f1d1d;color:#fecaca}.kind[data-k="hypo1"],.kind[data-k="hyper1"]{background:#78350f;color:#fde68a}.kind[data-k="range"]{background:#14532d;color:#bbf7d0}
.spark{width:100%;height:auto;display:block;margin:8px 0}.band{opacity:.3}.sline{fill:none;stroke:#ece9fb;stroke-width:2.2;stroke-linejoin:round}.sdot{fill:#ece9fb}.sdet{stroke:#fca5a5;stroke-width:1.5;stroke-dasharray:3 3}
.spark text{fill:var(--muted);font-size:9px}.det{margin:8px 0 0;padding:8px 10px;border-radius:12px;background:#7f1d1d44;border:1px solid #fca5a566;font-size:.8125rem;line-height:1.45}
.stalebox{margin:8px 0 0;padding:8px 10px;border-radius:12px;background:#78350f44;border:1px solid #fde68a66;font-size:.8125rem;line-height:1.45}
.map{width:100%;height:auto;display:block;border-radius:14px;background:#0e0c1f}
.m-park{fill:#14532d;opacity:.55}.m-blocks{fill:#2a2550;opacity:.8}.m-av{stroke:#4c4672;stroke-width:14;stroke-linecap:round;fill:none}.m-st{stroke:#3a3560;stroke-width:6;stroke-linecap:round;fill:none}
.m-rail{stroke:#6b6497;stroke-width:3;stroke-dasharray:14 8;fill:none}.m-lbl{fill:#8c86b3;font-size:13px;font-style:italic}
.mp circle.d{stroke:#0b0a18;stroke-width:2.5}.mp text{fill:var(--text);font-size:13px;text-anchor:middle;font-weight:650;paint-order:stroke;stroke:#0e0c1f;stroke-width:4px}
.mp[data-k="clinic"] circle.d{fill:var(--k)}.mp[data-k="sor"] circle.d{fill:var(--e)}.mp[data-k="zrm"] circle.d{fill:#fdba74}.mp[data-k="poz"] circle.d,.mp[data-k="night"] circle.d{fill:#a78bfa}
.mp[data-k="team"] circle.d{fill:#93c5fd}.mp[data-k="volunteer"] circle.d{fill:#f9a8d4}.mp[data-k="supervisor"] circle.d{fill:#fde68a}.mp[data-k="home"] circle.d,.mp[data-k="school"] circle.d{fill:#ece9fb}.mp[data-k="public"] circle.d{fill:#86efac}
.mp[data-s="pending"] circle.d,.mp[data-s="delivered"] circle.d{stroke:var(--warn);stroke-width:4}.mp[data-s="taken"] circle.d{stroke:#93c5fd;stroke-width:4}.mp[data-s="done"] circle.d{stroke:var(--ok);stroke-width:5}
.mp[data-s="overdue"] circle.d,.mp[data-s="declined"] circle.d,.mp[data-s="failed"] circle.d{stroke:var(--bad);stroke-width:5}
.mlink{stroke:#a78bfa66;stroke-width:2;stroke-dasharray:5 5}.mlink[data-s="done"]{stroke:#86efac88}.mlink[data-s="overdue"],.mlink[data-s="declined"],.mlink[data-s="failed"]{stroke:#fca5a5aa}
.mmsg{stroke:#ece9fb33;stroke-width:2}.pt{fill:var(--accent);stroke:#0b0a18;stroke-width:2}.pt[data-s="failed"]{fill:var(--bad)}.pt[data-s="sensor"]{fill:var(--k)}
.pat circle{fill:#ece9fb;stroke:#0b0a18;stroke-width:3}.pat .ring{fill:none;stroke:var(--bad);stroke-width:3;animation:ring 1.4s infinite}.pat text{fill:#0b0a18;font-size:12px;font-weight:800;text-anchor:middle}
@keyframes ring{from{r:14;opacity:1}to{r:38;opacity:0}}
.veh rect{fill:#fdba74;stroke:#0b0a18;stroke-width:2}.veh text{fill:#0b0a18;font-size:11px;font-weight:800;text-anchor:middle}.route{stroke:#fdba74aa;stroke-width:4;fill:none;stroke-dasharray:2 8;stroke-linecap:round}
body[data-only]:not([data-only="K"]) .flow{display:none}
.hero{overflow-x:auto;margin:0 18px 12px;border:1px solid var(--edge);border-radius:22px;background:radial-gradient(ellipse at 50% 0%,#a78bfa22,transparent 60%),#0d0b1fcc;padding:10px 12px 6px}
.hero svg{width:100%;min-width:760px;height:auto;display:block}.hero .cap{margin:2px 6px 6px;font-size:.8125rem;color:var(--muted)}
.hl{fill:none;stroke:#4c4672;stroke-width:3;stroke-linecap:round;transition:stroke .4s}.hl[data-on="1"]{stroke:var(--k);stroke-dasharray:4 12;animation:flow .9s linear infinite;filter:drop-shadow(0 0 4px #5eead4aa)}
.hl[data-on="1"][data-c="e"]{stroke:var(--e);filter:drop-shadow(0 0 4px #fb7185aa)}.hl[data-on="1"][data-c="w"]{stroke:#fdba74}.hl[data-on="1"][data-c="n"]{stroke:#a78bfa}
.hl[data-warn="1"]{stroke:var(--bad);stroke-dasharray:2 10;animation:none;opacity:.7}
@keyframes flow{to{stroke-dashoffset:-32}}
.hn .bg{fill:#16132b;stroke:#4c4672;stroke-width:2.5;transition:all .4s}.hn .ic{fill:none;stroke:#aca6cc;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;transition:stroke .4s}
.hn text{fill:var(--text);font-size:15px;font-weight:700;text-anchor:middle}.hn .hs{fill:var(--muted);font-size:12px;font-weight:500}
.hn[data-on="1"] .bg{stroke:var(--k);fill:#0f3d3a}.hn[data-on="1"] .ic{stroke:#ccfbf1}.hn[data-c="e"][data-on="1"] .bg{stroke:var(--e);fill:#4c0519}.hn[data-c="e"][data-on="1"] .ic{stroke:#ffe4e6}
.hn[data-c="w"][data-on="1"] .bg{stroke:#fdba74;fill:#431407}.hn[data-c="n"][data-on="1"] .bg{stroke:#a78bfa;fill:#2e1065}
.hn[data-alarm="1"] .bg{stroke:var(--bad);fill:#7f1d1d;animation:hpulse 1s infinite alternate}.hn[data-warn="1"] .bg{stroke:var(--warn);fill:#422006}
@keyframes hpulse{from{stroke-width:2.5}to{stroke-width:7}}
.arm{fill:#3b2f5c}.skin{fill:#c9a98f}.sen{fill:#e5e7eb;stroke:#0b0a18;stroke-width:3}.sen2{fill:none;stroke:#94a3b8;stroke-width:2}.wave{fill:none;stroke:var(--k);stroke-width:2.5;stroke-linecap:round;opacity:.0}
.hero[data-live="1"] .wave{animation:wave 1.4s infinite}.hero[data-live="1"] .wave.w2{animation-delay:.25s}.hero[data-live="1"] .wave.w3{animation-delay:.5s}
@keyframes wave{0%{opacity:0}30%{opacity:1}100%{opacity:0}}
.phone{fill:#0b0a18;stroke:#aca6cc;stroke-width:3}.scr{fill:#16132b}.pv{fill:var(--text);font-size:30px;font-weight:800;text-anchor:middle}.pu{fill:var(--muted);font-size:10px;text-anchor:middle}
.pk2{font-size:11px;font-weight:700;text-anchor:middle;fill:var(--muted)}.pk2[data-k="hypo2"],.pk2[data-k="hyper2"]{fill:#fca5a5}.pk2[data-k="hypo1"],.pk2[data-k="hyper1"]{fill:var(--warn)}.pk2[data-k="range"]{fill:var(--ok)}
body[data-only]:not([data-only="K"]) .hero{display:none}
.narr{position:sticky;top:56px;z-index:5;margin:0 18px 12px;padding:12px 16px;border-radius:20px;border:1px solid #a78bfa66;background:linear-gradient(90deg,#0f3d3aee,#1e1b4bee 55%,#4c0519ee);box-shadow:0 10px 30px -12px #000;backdrop-filter:blur(6px)}
.narr .nhead{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.narr .nstep{font-size:.75rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:3px 9px;border-radius:999px;background:#ffffff1f;white-space:nowrap}
.narr b#nTitle{font-size:1.2rem;line-height:1.3}.narr p{margin:6px 0 0;font-size:.95rem;line-height:1.45;max-width:110ch}
.narr .nbar{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:4px;margin:8px 0 0}.narr .nbar i{height:5px;border-radius:3px;background:#ffffff22;transition:background .4s}.narr .nbar i[data-on="1"]{background:var(--k)}.narr .nbar i[data-now="1"]{background:#fff;box-shadow:0 0 8px #fff}
.narr .nwarn{color:var(--warn);font-weight:700}.narr .nnext{padding:8px 10px;border-radius:12px;background:#ffffff14;border:1px dashed #ffffff55;font-weight:700}
.narr .nfoot{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-top:8px;font-size:.8125rem;color:#ddd6fe}
.seg{display:inline-flex;border:1px solid #ffffff33;border-radius:12px;overflow:hidden}.seg button{border-radius:0;background:transparent;color:var(--text);min-height:38px;padding:6px 12px;font-size:.8125rem}.seg button[aria-pressed="true"]{background:#ffffffe6;color:#1e1b4b}
.narr .clock{font-variant-numeric:tabular-nums;font-weight:800;font-size:1rem;color:#fff}.narr .lat{font-variant-numeric:tabular-nums}
#nNext{background:#fff;color:#1e1b4b;min-height:38px;animation:hpulse 1s infinite alternate}
button.next,form.ef[data-next="1"]{outline:3px solid #fff;outline-offset:2px;box-shadow:0 0 18px #fff8}
.hfocus{fill:none;stroke:#fff;stroke-width:3;stroke-dasharray:7 7;opacity:.9;transform-box:fill-box;transform-origin:center;animation:spin 8s linear infinite}.hfocusT{fill:#fff;font-size:13px;font-weight:800;text-anchor:middle;letter-spacing:.12em}
@keyframes spin{to{transform:rotate(360deg)}}
.entries{margin:0 12px 12px;padding:12px 14px;border:1px solid var(--edge);border-radius:20px;background:var(--panel);position:relative;overflow:hidden}.entries::before{content:"";position:absolute;inset:0 0 auto;height:3px;background:var(--k)}
.entries h2{margin:0 0 2px;font-size:1.1rem}.eforms{display:grid;gap:10px;grid-template-columns:minmax(0,1fr);margin-top:10px}@media(min-width:900px){.eforms{grid-template-columns:repeat(3,minmax(0,1fr))}}
.ef{border:1px solid var(--edge);border-radius:14px;padding:10px 12px;background:#0b0a1866;display:grid;gap:6px;align-content:start}.ef h3{margin:0;font-size:.95rem}
.ef label{font-size:.75rem;color:var(--muted);display:grid;gap:2px}.ef label.chk{display:flex;gap:8px;align-items:center;font-size:.8125rem}.ef [hidden]{display:none!important}
.ef input[type=number],.ef input:not([type]){font:inherit;padding:7px 8px;border-radius:9px;border:1px solid var(--edge);background:#0b0a18;color:var(--text);min-width:0}
.ef .two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.ef .opts{display:flex;flex-wrap:wrap;gap:6px}.ef .opts label{display:flex;gap:6px;align-items:center;font-size:.8125rem;color:var(--text);padding:6px 9px;border:1px solid var(--edge);border-radius:10px}
.ef .opts button{min-height:34px;padding:5px 9px;font-size:.75rem}.ef .hint{font-size:.72rem;color:var(--muted);margin:0}
.elist{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:8px}.elist li{border:1px solid var(--edge);border-radius:14px;padding:9px 12px;background:#0b0a1866;font-size:.875rem;line-height:1.45}
.elist li>b{display:block}.elist .res{display:inline-block;margin:4px 0;padding:3px 9px;border-radius:999px;font-weight:800;font-size:.8125rem;background:#86efac22;color:var(--ok)}
.elist .res[data-k="hypo2"],.elist .res[data-k="hyper2"]{background:#fca5a522;color:var(--bad)}.elist .res[data-k="hypo1"],.elist .res[data-k="hyper1"]{background:#fde68a22;color:var(--warn)}
.elist .old{color:var(--warn);font-weight:700}.elist .lat{color:var(--muted);font-size:.75rem}
body[data-only]:not([data-only="K"]) .entries{display:none}body[data-net] .narr{display:none}
.rescue{margin-top:10px;border-top:1px solid var(--edge);padding-top:10px;min-height:250px}.rescue h3{margin:0 0 6px;font-size:.95rem}.rescue h3 small{color:var(--muted);font-weight:400;font-size:.75rem}
.rnear{margin:0 0 8px;padding:8px 10px;border-radius:12px;background:#ffffff0d;font-size:.875rem;line-height:1.4;min-height:2.9em}.rnear[data-k="alarm"]{background:#7f1d1d55;border:1px solid #fca5a588}.rnear[data-k="ok"]{background:#14532d55;border:1px solid #86efac66}
.rlist{list-style:none;margin:0;padding:0;display:grid;gap:5px;grid-template-columns:repeat(auto-fit,minmax(210px,1fr))}.rlist li{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;align-items:center;padding:6px 9px;border-radius:10px;border:1px solid var(--edge);font-size:.78rem;line-height:1.3}
.rlist li i{grid-row:span 2;width:28px;height:28px;border-radius:8px;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:.75rem;color:#0b0a18;background:var(--ok)}.rlist li small{color:var(--muted)}
.rlist li[data-s="soon"] i{background:var(--warn)}.rlist li[data-s="expired"] i{background:var(--bad)}.rlist li[data-s="expired"]{border-color:#fca5a5aa;background:#7f1d1d33}.rlist li[data-s="expired"] b{text-decoration:line-through 2px #fca5a5}.rlist li[data-near="1"]{outline:2px solid var(--ok);outline-offset:1px}
.mr rect{stroke:#0b0a18;stroke-width:2}.mr text{font-size:11px;font-weight:800;fill:#0b0a18;text-anchor:middle}.mr[data-s="ok"] rect{fill:var(--ok)}.mr[data-s="soon"] rect{fill:var(--warn)}.mr[data-s="expired"] rect{fill:var(--bad)}
.mnear{stroke:var(--ok);stroke-width:3;stroke-dasharray:6 6;fill:none;animation:flow 1s linear infinite}
.narr .real{flex-basis:100%;color:#a7f3d0;font-size:.8125rem}
.narr #nText{min-height:2.9em}.narr .nfoot{min-height:6.4em;align-content:flex-start}.narr .lat{flex-basis:100%}@media(max-height:500px) and (orientation:landscape){.narr{position:relative;top:auto}}@media(max-width:700px),(max-height:500px) and (orientation:landscape){.narr{padding:10px 12px;margin:0 8px 10px}.narr .nfoot{min-height:0}.narr .lat{display:none}.narr b#nTitle{font-size:1.05rem;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.6em}.narr #nText{font-size:.875rem;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;min-height:4.35em}.narr .real{font-size:.72rem;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.6em}.narr .nslot{height:3.9em;overflow:hidden}.narr .nslot p{font-size:.8125rem;margin-top:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.narr .nslot p[hidden]{display:none}}.narr .nslot{min-height:2.6em}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head>
<body>
${siteNav(NAV_WORKER, "tech")}
<header><h1>Widok techniczny · <b>Poradnia ⇄ SOR</b></h1>
<div class="tags"><span class="tag">dwa systemy, jeden cel</span><span class="tag">dane fikcyjne</span><span class="tag">wsparcie decyzji, nie zlecenia</span><span class="tag">nic nie wychodzi poza demo</span></div></header>
<div class="bar" id="bar">
<label class="vsel" id="vselL">Wariant <select id="variant"></select></label><button id="auto">▶ Odtwórz cały przebieg</button>
<details class="barmore" id="barMore"><summary>Więcej: ręcznie, awaria łącza</summary><div class="bmenu">
<button id="newVariant" class="ghost">Rozpocznij wybrany wariant ręcznie</button><button id="newHypo" class="ghost">Nowa sprawa: hipoglikemia</button><button id="newDka" class="ghost">Nowa sprawa: kwasica ketonowa</button><button id="link" class="ghost">Symuluj awarię łącza</button>
</div></details>
</div>
<section class="narr" id="narr" aria-label="Co się teraz dzieje"><div class="nhead"><span class="nstep" id="nStep">Start</span><b id="nTitle" aria-live="polite">Wybierz scenariusz albo odtwórz cały przebieg</b></div>
<div class="nbar" id="nBar" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
<p id="nText"></p><div class="nslot"><p class="nwarn" id="nWarn" role="status" hidden></p><p class="nnext" id="nNextText" hidden></p></div>
<div class="nfoot"><div class="seg" role="group" aria-label="Tempo pokazu"><button type="button" id="mLive" aria-pressed="true">⚡ Czas rzeczywisty</button><button type="button" id="mStep" aria-pressed="false">Krok po kroku</button></div>
<button type="button" id="nNext" hidden>Dalej ▶</button><span class="clock" id="nClock"></span><span class="lat" id="nLat"></span><span class="real" id="nReal"></span></div></section>
<section class="hero" id="hero" aria-label="Jak to działa"><p class="cap">Jak to działa: od czujnika na ramieniu do SOR, poradni i sieci opieki. Ilustracja świeci według stanu sprawy poniżej.</p><svg viewBox="0 0 1180 430" role="img" aria-label="Ilustracja przepływu: czujnik na ramieniu wysyła odczyty do telefonu, telefon do GlukoCare, GlukoCare łączy się z SOR, poradnią i siecią opieki"><path class="hl" id="hl-sensor-phone" data-l="sensor-phone" data-c="" d="M218 210 L282 210"/><path class="hl" id="hl-phone-hub" data-l="phone-hub" data-c="" d="M378 210 L506 210"/><path class="hl" id="hl-hub-sor" data-l="hub-sor" data-c="e" d="M592 185 C680 110 720 70 796 70"/><path class="hl" id="hl-hub-clinic" data-l="hub-clinic" data-c="" d="M606 210 L796 210"/><path class="hl" id="hl-hub-net" data-l="hub-net" data-c="n" d="M592 235 C680 310 720 350 796 350"/><path class="hl" id="hl-sor-clinic" data-l="sor-clinic" data-c="e" d="M808 98 C725 122 725 158 808 182"/><path class="hl" id="hl-zrm-sor" data-l="zrm-sor" data-c="w" d="M1016 70 L874 70"/><path class="hl" id="hl-clinic-home" data-l="clinic-home" data-c="" d="M874 210 L1016 210"/><path class="hl" id="hl-net-vol" data-l="net-vol" data-c="n" d="M874 350 L1016 350"/><g class="hn" data-n="sensor" data-c="" transform="translate(120 210)"><path class="arm" d="M-110 -40 C-60 -55 40 -55 90 -35 C100 -30 100 30 90 35 C40 55 -60 55 -110 40 Z"/><path class="skin" d="M-104 -32 C-60 -45 36 -45 84 -28 C92 -24 92 24 84 28 C36 45 -60 45 -104 32 Z" opacity=".9"/>
<circle class="bg" r="36" opacity="0"/><circle class="sen" r="30"/><circle class="sen2" r="20"/><circle r="6" fill="#64748b"/>
<path class="wave" d="M40 -18 a26 26 0 0 1 0 36"/><path class="wave w2" d="M52 -28 a40 40 0 0 1 0 56"/><path class="wave w3" d="M64 -38 a54 54 0 0 1 0 76"/>
<text y="76">Czujnik CGM</text><text class="hs" y="92" id="hs-sensor">na ramieniu, odczyt co 5 min</text></g><g class="hn" data-n="phone" data-c="" transform="translate(330 210)"><circle class="bg" r="1" opacity="0"/><rect class="phone" x="-52" y="-80" width="104" height="160" rx="14"/><rect class="scr" x="-44" y="-66" width="88" height="126" rx="8"/>
<text class="pv" y="-10" id="hpVal">–</text><text class="pu" y="6">mg/dl</text><text class="pk2" y="30" id="hpKind">czeka</text>
<text y="100">Telefon pacjenta</text><text class="hs" y="116" id="hs-phone">aplikacja przekazuje dane</text></g><g class="hn" data-n="hub" data-c="" transform="translate(556 210)"><circle class="bg" r="46"/><path class="ic" transform="scale(2) translate(-12 -12)" d="M12 2l8.7 5v10L12 22l-8.7-5V7z M6 12h3l2-4 3 8 2-4h2"/><text y="66">GlukoCare</text><text class="hs" y="82" id="hs-hub">odbiór i rozpoznanie, czuwa 24/7</text></g><g class="hn" data-n="sor" data-c="e" transform="translate(840 70)"><circle class="bg" r="34"/><path class="ic" transform="scale(1.6) translate(-12 -12)" d="M4 21V8l8-5 8 5v13H4z M10 21v-5h4v5 M12 6.5v6 M9 9.5h6"/><text y="54">SOR</text><text class="hs" y="70" id="hs-sor">Szpital Demo (fikcyjny)</text></g><g class="hn" data-n="clinic" data-c="" transform="translate(840 210)"><circle class="bg" r="34"/><path class="ic" transform="scale(1.6) translate(-12 -12)" d="M6 3v6a4 4 0 0 0 8 0V3 M10 13v3a5 5 0 0 0 10 0v-2 M20 12a2 2 0 1 0 0 .01"/><text y="54">Poradnia</text><text class="hs" y="70" id="hs-clinic">poradnia diabetologiczna</text></g><g class="hn" data-n="net" data-c="n" transform="translate(840 350)"><circle class="bg" r="34"/><path class="ic" transform="scale(1.6) translate(-12 -12)" d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M2 21c0-4 3-6 6-6s6 2 6 6 M16 11a3 3 0 1 0 0-6 M18 15c2 1 4 3 4 6"/><text y="54">Sieć opieki</text><text class="hs" y="70" id="hs-net">POZ, zespoły, nadzór</text></g><g class="hn" data-n="zrm" data-c="w" transform="translate(1050 70)"><circle class="bg" r="30"/><path class="ic" transform="scale(1.6) translate(-12 -12)" d="M2 17V8h11v9 M13 11h4l4 4v2h-8 M6 19a2 2 0 1 0 .01 0 M17 19a2 2 0 1 0 .01 0 M7.5 10v4 M5.5 12h4"/><text y="50">ZRM</text><text class="hs" y="66" id="hs-zrm">decyzja dyspozytora</text></g><g class="hn" data-n="home" data-c="" transform="translate(1050 210)"><circle class="bg" r="30"/><path class="ic" transform="scale(1.6) translate(-12 -12)" d="M3 11l9-8 9 8 M5 10v11h14V10 M10 21v-6h4v6"/><text y="50">Dom i rodzina</text><text class="hs" y="66" id="hs-home">powrót z planem</text></g><g class="hn" data-n="vol" data-c="n" transform="translate(1050 350)"><circle class="bg" r="30"/><path class="ic" transform="scale(1.6) translate(-12 -12)" d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/><text y="50">Wolontariusze</text><text class="hs" y="66" id="hs-vol">bez danych medycznych</text></g><circle id="hfocus" class="hfocus" r="0" cx="0" cy="0" visibility="hidden"/><text id="hfocusT" class="hfocusT" visibility="hidden">TERAZ</text></svg></section>
<section class="goal" aria-label="Wspólny cel"><span class="who" id="who"></span><p id="goal">Rozpocznij sprawę, aby zobaczyć, jak oba systemy pracują na jeden cel.</p><ol class="ms" id="ms"></ol></section>
<section class="flow" id="flow" aria-label="Od czujnika do systemu, rozpoznanie i przekazanie">
<ol class="pipe" id="pipe"><li data-st="sensor"><b>Czujnik CGM</b><span>czeka na sprawę</span></li><li data-st="phone"><b>Telefon pacjenta</b><span>przekazuje odczyty</span></li><li data-st="system"><b>GlukoCare</b><span>odbiera dane za zgodą</span></li><li data-st="detect"><b>Rozpoznanie</b><span>progi ATTD/ISPAD</span></li><li data-st="sor"><b>SOR</b><span>przyjęcie</span></li><li data-st="clinic"><b>Poradnia</b><span>wypis i plan</span></li></ol>
<div class="sensor" id="sensor"><h2>Czujnik CGM (fikcyjny) → system</h2><p class="note" id="sensorWho">Odczyt co 5 minut, w pokazie przyspieszony. Dane czujnika trafiają do GlukoCare; z placówek widzi je tylko poradnia, która prowadzi pacjenta. Poradnia nie czuwa całą dobę: alarm idzie do pacjenta i opiekunów.</p>
<div class="val" id="sval"><b id="sNow">–</b><span id="sChange"></span></div><span class="kind" id="sKind">brak odczytu</span>
<svg class="spark" id="spark" viewBox="0 0 320 150" role="img" aria-label="Odczyty czujnika"></svg>
<div id="sDet"></div><div class="acts"><button id="sensorBtn" class="ghost">Symuluj utratę sygnału czujnika</button></div></div>
<div class="mapc"><h2 id="mapTitle">Mapa dzielnicy</h2><svg class="map" id="map" viewBox="0 0 1000 620" role="img" aria-label="Mapa dzielnicy: dom, szkoła, poradnia, SOR, stacja ZRM, punkty POZ, zespoły, wolontariusze"><g id="mBase"></g><g id="mLinks"></g><g id="mPlaces"></g><g id="mMove"></g></svg><p class="note" id="mapNote"></p>
<div class="rescue" id="rescue"><h3>Zapasy ratunkowe <small>glukagon i insulina: gdzie leżą i do kiedy są ważne</small></h3><p class="rnear" id="rNear">Rozpocznij sprawę, aby zobaczyć zapasy w pobliżu pacjenta.</p><ul class="rlist" id="rList"></ul><p class="note" id="rNote"></p><div id="rEv"></div></div></div>
</section>
<main class="grid">
<section class="sys" data-sys="K" id="sysK" aria-label="System poradni"><h2><i></i>Poradnia</h2><p class="site" id="siteK"></p><p class="offline" id="offK" role="status" hidden></p><div id="bodyK"></div><div class="acts" id="actsK"></div></section>
<section class="bus" id="bus" aria-label="Łącze między systemami"><h2>Łącze między systemami</h2>
<svg viewBox="0 0 200 150" role="img" aria-label="Przesyłki między poradnią a SOR"><text class="end endK" x="4" y="14">Poradnia</text><text class="end endE" x="196" y="14" text-anchor="end">SOR</text>
<path class="lane" d="M10 50 H190"/><path class="lane" d="M10 100 H190"/><text x="100" y="40" text-anchor="middle" fill="#aca6cc" font-size="9">poradnia → SOR</text><text x="100" y="125" text-anchor="middle" fill="#aca6cc" font-size="9">SOR → poradnia</text><g id="packets"></g></svg>
<ul class="msgs" id="msgs"></ul></section>
<section class="sys" data-sys="E" id="sysE" aria-label="System SOR"><h2><i></i>SOR</h2><p class="site" id="siteE"></p><p class="offline" id="offE" role="status" hidden></p><div id="bodyE"></div><div class="acts" id="actsE"></div></section>
</main>
<section class="entries" id="entries" aria-label="Wpisy ręczne w systemie poradni"><h2>Wpisy ręczne w systemie poradni</h2>
<p class="note">Gdy czegoś nie przyśle czujnik, wpisuje się to ręcznie: lekarz, pielęgniarka, pacjent albo opiekun. System od razu porównuje wpis z progami i kryteriami wytycznych, pokazuje źródło i zapisuje czas. Nie podaje dawek insuliny: przelicznik i dawkę ustala zespół diabetologiczny z rodziną.</p>
<details class="emore" id="eMore"><summary>Wpisz ręcznie: glikemia, rozpoznanie, posiłek</summary><div class="eforms">
<form class="ef" id="fGlu" data-type="glucose"><h3>Glikemia z glukometru</h3><div class="two"><label>Wynik (mg/dl)<input type="number" name="mgdl" min="20" max="600" step="1" value="48" required></label><label>Zmierzono (minut temu)<input type="number" name="minutesAgo" min="0" max="720" step="1" value="0"></label></div>
<p class="hint">Progi: &lt;54, &lt;70, &gt;180, &gt;250 mg/dl (konsensus ATTD 2019). Pomiar starszy niż kwadrans system oznaczy jako stary odczyt.</p><button>Zapisz i oceń</button></form>
<form class="ef" id="fDx" data-type="diagnosis"><h3>Rozpoznanie: sprawdź kryteria</h3><div class="opts"><label><input type="radio" name="kind" value="hypo" checked>Hipoglikemia</label><label><input type="radio" name="kind" value="dka">Kwasica ketonowa</label><button type="button" class="ghost" id="dxFill">Wstaw wyniki z pokazu</button></div>
<label>Glukoza (mg/dl)<input type="number" name="glucoseMgdl" step="any" value="38"></label><label class="chk" data-dx="hypo"><input type="checkbox" name="neededAssistance" checked>Epizod wymagał pomocy innej osoby</label>
<div class="two" data-dx="dka" hidden><label>pH żylne<input type="number" name="ph" step="0.01" value="7.18"></label><label>HCO₃⁻ (mmol/l)<input type="number" name="bicarbonate" step="any" value="9"></label><label>β-hydroksymaślan (mmol/l)<input type="number" name="ketonesMmol" step="any" value="4.8"></label></div>
<p class="hint">Hipoglikemia: poziomy ATTD/ISPAD (poziom 3 to zdarzenie wymagające pomocy, bez progu liczbowego). Kwasica: kryteria i postać według ISPAD 2022. System podpowiada, rozpoznanie stawia lekarz.</p><button>Zapisz i porównaj z kryteriami</button></form>
<form class="ef" id="fMeal" data-type="meal"><h3>Posiłek: przelicz na WW i WBT</h3><div class="opts" id="presets"></div>
<label>Nazwa<input name="name" maxlength="40" value="Obiad"></label><div class="two"><label>Węglowodany ogółem (g)<input type="number" name="carbsG" min="0" max="1000" step="any" value="60"></label><label>w tym błonnik (g)<input type="number" name="fiberG" min="0" max="200" step="any" value="6"></label><label>Białko (g)<input type="number" name="proteinG" min="0" max="500" step="any" value="25"></label><label>Tłuszcz (g)<input type="number" name="fatG" min="0" max="500" step="any" value="15"></label></div>
<p class="hint">1 WW = 10 g węglowodanów przyswajalnych; 1 WBT = 100 kcal z białka i tłuszczu. Gotowe posiłki mają wartości przykładowe do pokazu; w praktyce z etykiety albo tabel.</p><button>Zapisz i przelicz</button></form>
</div></details><p class="offline" id="offX" role="status" hidden></p><ol class="elist" id="elist"></ol></section>
<section class="net" id="net" aria-label="Sieć opieki"><div><h2>Sieć opieki poradni</h2><p class="note" id="netNote">Po przejęciu wypisu poradnia wysyła zadania do punktu POZ, zespołu przeszkolonych opiekunów i wolontariusza. Nadzór widzi, co utknęło, i przekazuje dalej.</p>
<div class="mapbar"><label class="sw"><input type="checkbox" id="fActive">tylko aktywne</label><label class="sw"><input type="checkbox" id="fDone">ukryj zakończone</label>
<span class="legend" aria-hidden="true"><span style="--c:var(--warn)"><i></i>czeka</span><span style="--c:#93c5fd"><i></i>w toku</span><span style="--c:var(--ok)"><i></i>wykonane</span><span style="--c:var(--bad)"><i></i>do decyzji nadzoru</span></span></div>
<p class="replay" id="replay" role="status" hidden></p>
<svg viewBox="0 0 640 490" role="img" aria-label="Mapa powiązań sieci opieki: poradnia w środku, w pierwszym kręgu nadzór i zespoły opiekunów, w drugim punkty POZ i wolontariusze"><g id="rings"></g><g id="edges"></g><g id="tasks"></g><g id="nodes"></g></svg></div>
<div class="roles"><div class="role" id="roleQ"><h3>Punkty POZ</h3><div id="bodyQ"></div><p class="offline" id="offQ" hidden></p><div class="acts" id="actsQ"></div></div>
<div class="role" id="roleZ"><h3>Zespoły przeszkolonych opiekunów</h3><div id="bodyZ"></div><p class="offline" id="offZ" hidden></p><div class="acts" id="actsZ"></div></div>
<div class="role" id="roleW"><h3>Wolontariusze</h3><div id="bodyW"></div><p class="offline" id="offW" hidden></p><div class="acts" id="actsW"></div></div>
<div class="role" id="roleN"><h3>Nadzór koordynacji</h3><div id="bodyN"></div><p class="offline" id="offN" hidden></p><div class="acts" id="actsN"></div></div></div>
<div class="hist" aria-label="Historia połączeń"><h3>Historia połączeń <small>wybierz chwilę, aby zobaczyć mapę z tamtego momentu</small></h3><div class="chips" id="hist"></div></div></section>
<section class="log" aria-label="Wspólny przebieg sprawy"><h2>Wspólny przebieg (każdy uczestnik widzi swoją część)</h2><ol id="log"></ol></section>
<footer><p>Symulacja na fikcyjnych danych. Poradnia i SOR to dwa osobne widoki: każdy pyta serwer sam i widzi tylko swoje dane oraz to, co do niego dotarło. Wysłanie nie oznacza dostarczenia, dostarczenie nie oznacza odczytu, a odczyt nie oznacza przejęcia; kontakt z rodziną nie jest dowodem udzielenia pomocy. Rekomendacje pokazują źródło, rodzaj dowodu i pewność odczytu źródła; nie zawierają dawek ani zleceń. Czasy przesyłek to parametry pokazu. Otwórz <a href="?system=przychodnia" id="onlyK">tylko poradnię</a> i <a href="?system=sor" id="onlyE">tylko SOR</a> na dwóch urządzeniach tego samego konta, a także <a href="?system=punkt">punkt POZ</a>, <a href="?system=zespol">zespół opiekunów</a>, <a href="?system=wolontariusz">wolontariusza</a> i <a href="?system=nadzor">nadzór</a>. Wolontariusz nie dostaje danych medycznych ani informacji o pobycie na SOR.</p></footer>
<script>
/* two-systems */
(function(){
"use strict";
${READ_TIME_JS}
${yearsPl.toString()}
var $=function(id){return document.getElementById(id);};
var only=new URL(location.href).searchParams.get("system");
var ONLY=({przychodnia:"K",poradnia:"K",sor:"E",punkt:"Q",poz:"Q",zespol:"Z",wolontariusz:"W",nadzor:"N"})[only]||null;
var NETR=["Q","Z","W","N"],ALL=["K","E","Q","Z","W","N"];
if(ONLY){document.body.dataset.only=ONLY;if(ONLY!=="K")$("sysK").hidden=true;if(ONLY!=="E")$("sysE").hidden=true;
 if(NETR.indexOf(ONLY)>=0){document.body.dataset.net=ONLY;NETR.forEach(function(r){if(r!==ONLY)$("role"+r).hidden=true;});["vselL","auto","barMore"].forEach(function(id){$(id).hidden=true;});}}
var reduced=matchMedia("(prefers-reduced-motion: reduce)");
var tf=new Intl.DateTimeFormat("pl-PL",{timeStyle:"medium",timeZone:"Europe/Warsaw"});
var views={},online={K:true,E:true,Q:true,Z:true,W:true,N:true},lastOk={},offset=0,busy=false,auto=false,seen={};
// Tempo of the show: "live" runs at the real speed of the system (measured round trips in ms), "step" waits for “Dalej”
// before every step the autopilot takes and says what it is about to do. ?tempo=krok opens in the step mode.
var mode=new URL(location.href).searchParams.get("tempo")==="krok"?"step":"live",nextPick=null,goOn=null,approved=null,lat={view:null,step:null},lastEntry=null,formCase=null;
var NAMES={K:"Poradnia",E:"SOR",M:"ZRM",Q:"Punkt POZ",Z:"Zespół",W:"Wolontariusz",N:"Nadzór",system:"System"};
var STEP={scene:"ZRM: zespół na miejscu",zrmAssess:"ZRM: zapisz ocenę po glukagonie",zrmDecide:"ZRM: decyzja",observe:"Zapisz ocenę po obserwacji",decide:"Decyzja: wypis do domu",arrive:"Przyjmij pacjenta",triage:"Wykonaj triaż",assess:"Zapisz wyniki i oceń",discharge:"Wypisz i wyślij kartę",guardian:"Kontakt z rodziną: jest komu przekazać",resend:"Wyślij ponownie",
 read:"Odczytaj kartę z SOR",accept:"Przejmij dalsze prowadzenie",contact:"Kontakt z rodziną: potwierdzony",dispatch:"Wyślij zadania do sieci opieki",close:"Zamknij pętlę opieki",
 take:"Przyjmuję",done:"Zgłoś wykonanie",decline:"Nie mogę wykonać",escalate:"Przekaż dalej",confirm:"Potwierdź: sieć wykonała zadania"};
function h(tag,attrs){var n=document.createElement(tag);if(attrs)for(var k in attrs){if(k==="text")n.textContent=attrs[k];else if(k==="cls")n.className=attrs[k];else n.setAttribute(k,attrs[k]);}
 for(var i=2;i<arguments.length;i++){var c=arguments[i];if(c==null||c===false)continue;n.append(c);}return n;}
function api(sys,path,body){return fetch(path,body?{method:"POST",headers:{"X-GlukoCare-View":sys,"Content-Type":"application/json"},body:JSON.stringify(body)}:{headers:{"X-GlukoCare-View":sys}});}
function evChips(ids,ev){var box=h("div",{cls:"ev"});(ids||[]).forEach(function(id){var e=ev&&ev[id];if(!e)return;
 box.append(h("details",null,h("summary",{text:e.short}),h("div",null,h("strong",{text:e.title}),document.createElement("br"),e.citation+(e.doi?" · doi:"+e.doi:"")+(e.pmc?" · "+e.pmc:"")+" · "+e.kind+(e.grade?" · stopień "+e.grade:"")+" · pewność "+e.certainty+" ("+e.certaintyText+") · sprawdzono "+e.checked)));});return box;}
function recList(recs,ev){return h.apply(null,["ul",{cls:"recs"}].concat(recs.map(function(r){return h("li",{"data-p":r.priority,"data-new":r.isNew?"1":"0"},
 h("span",{cls:"prio",text:r.priority}),r.isNew?h("span",{cls:"newtag",text:"NOWE po epizodzie"}):null,h("p",{text:r.finding}),h("p",{cls:"muted",text:"Do rozważenia: "+r.consider}),evChips(r.evidence,ev));})));}
function tir(m){var p=m.percent,parts=[["veryLow","#be123c","<54"],["low","#fb7185","54–69"],["inRange","#22c55e","70–180"],["high","#fbbf24","181–250"],["veryHigh","#f97316",">250"]];
 var bar=h("div",{cls:"tir",role:"img","aria-label":"Rozkład czasu w zakresach"});var lg=h("div",{cls:"legend"});
 parts.forEach(function(x){bar.append(h("span",{style:"width:"+p[x[0]]+"%;background:"+x[1]}));lg.append(h("span",{text:x[2]+": "+String(Math.round(p[x[0]]*10)/10).replace(".",",")+"%"}));});
 return h("div",null,bar,lg);}
function card(key,title){var c=h("div",{cls:"card"},h("h3",{text:title}));if(!seen[key]){seen[key]=1;if(!reduced.matches&&Object.keys(seen).length>2)c.classList.add("flash");}return c;}
function classification(c,ev){var x=card("cls"+c.summary,"Ocena według kryteriów wytycznych");
 if(c.kind==="dka"&&c.severity)x.append(h("span",{cls:"sev",text:"DKA: postać "+c.severity}));if(c.kind==="hypo"&&c.level)x.append(h("span",{cls:"sev",text:"Hipoglikemia: poziom "+c.level}));
 x.append(h("p",{text:c.summary}),h.apply(null,["ul",{cls:"crit"}].concat(c.criteria.map(function(r){return h("li",{"data-met":r.met?"1":"0",text:r.text+": "+r.value});}))),evChips(c.evidence,ev),h("p",{cls:"note",text:c.note}));return x;}
function renderK(b,v){var k=v.case;if(!k){b.append(h("p",{cls:"muted",text:"Brak sprawy."}));return;}
 var mm=k.clinic.metrics,c=card("pat"+k.id,k.patient.name+", "+yearsPl(k.patient.age)+" · "+(mm?"cukrzyca typu 1 · CGM":"bez rozpoznanej cukrzycy"));c.append(mm?h("p",{cls:"muted",text:"Raport 14 dni (dane syntetyczne, profil "+k.patient.profile+")"}):h("p",{cls:"muted",text:"Pacjent nie jest w poradni: nie ma czujnika ani raportu CGM."}),mm?tir(mm):"",
  mm?h("p",{cls:"muted",text:"GMI "+String(mm.gmi).replace(".",",")+"% · CV "+String(mm.cv).replace(".",",")+"% · dane wystarczające: "+(mm.sufficient?"tak":"nie")}):"",h("p",{cls:"muted",text:"Wariant: "+k.variantLabel+". "+k.patient.story}),k.pathway?h("p",null,h("a",{id:"kPath",href:(String(location.pathname||"").slice(-5)===".html"?"sciezka.html":"/sciezka")+"?wariant="+k.pathway,text:"Ścieżka postępowania krok po kroku dla tego wariantu"})):"");b.append(c);
 if(k.location){var L=k.location,lc=card("loc"+k.id+"|"+L.text,"Miejsce pacjenta (symulacja, bez GPS)");lc.dataset.fresh=L.fresh?"1":"0";lc.append(h("p",{text:L.name+": "+L.text}),h("p",{cls:"muted",text:L.source+" "+L.who}));b.append(lc);}
 var p=card("plan"+k.id+":"+k.clinic.plan.version,"Plan opieki · wersja "+k.clinic.plan.version);p.append(h("p",{cls:"muted",text:k.clinic.plan.basis}),recList(k.clinic.plan.recs,v.evidence));b.append(p);
 if(k.clinic.discharge){var dd=k.clinic.discharge,d=card("dis"+k.id,dd.from==="ZRM"?"Karta z wyjazdu ZRM":"Karta informacyjna z SOR");
  d.append(h("p",{text:dd.story+(dd.from==="ZRM"?" Decyzja ZRM: "+dd.decision+".":(dd.decision?" Decyzja SOR: "+dd.decision+".":"")+" Wypisany "+tf.format(dd.discharged)+".")}),classification(dd.classification,v.evidence));b.append(d);}
 else if(k.clinic.dischargeStatus)b.append(h("p",{cls:"card muted",text:"Karta informacyjna z SOR: "+k.clinic.dischargeStatus+"."}));
 if(k.clinic.contact.length)b.append(h("p",{cls:"card",text:"Kontakt z rodziną: "+k.clinic.contact.map(function(x){return tf.format(x.at)+" "+(x.result==="ok"?"potwierdzony":"brak kontaktu");}).join(", ")+(k.progress.noContact?". Sprawa otwarta.":".")}));}
function renderE(b,v){var k=v.case;if(!k){b.append(h("p",{cls:"muted",text:"Brak sprawy."}));return;}
 var s=k.sor;var a=card("arr"+k.id,s.arrived?"Pacjent na SOR":"Zgłoszenie");a.append(h("p",{text:k.patient.name+", "+yearsPl(k.patient.age)+". "+k.patient.story}));
 if(s.arrived)a.append(h("p",{cls:"muted",text:"Przyjęty "+tf.format(s.arrived)+"."}));b.append(a);
 if(s.package){var pk=card("pkg"+k.id,"Karta przekazania z poradni");pk.append(h("p",{text:"Rozpoznanie: cukrzyca typu 1, CGM. Plan w poradni: wersja "+s.package.planVersion+"."}),tir(s.package.metrics));
  pk.append(h("p",{cls:"muted",text:"Sygnały dla triażu (decyzję o kategorii podejmuje osoba prowadząca triaż):"}));
  if(s.package.signals.length)s.package.signals.forEach(function(x){pk.append(h("p",{text:"• "+x.text}),evChips(x.evidence,v.evidence));});else pk.append(h("p",{text:"Brak sygnałów ostrzegawczych w raporcie."}));b.append(pk);}
 else if(s.arrived)b.append(h("p",{cls:"card muted",text:"Karta z poradni: "+(s.packageStatus||"brak")+"."}));
 if(s.triaged)b.append(h("p",{cls:"card",text:"Triaż "+tf.format(s.triaged)+(s.triageWithClinicData?" z kartą z poradni.":" bez danych z poradni.")}));
 if(s.classification)b.append(classification(s.classification,v.evidence));
 if(s.zrm&&s.zrm.criteria)b.append(criteriaCard("zrm"+k.id,"Karta ZRM: ocena na miejscu · "+(s.zrm.decisionText||"bez decyzji"),s.zrm.criteria,v.evidence));
 if(s.criteria&&(s.criteria.criteria.length||s.decision))b.append(criteriaCard("sorc"+k.id+(s.decision||""),"Decyzja SOR: "+(s.decisionText||"do podjęcia przez lekarza"),s.criteria,v.evidence));
 if(k.next.indexOf("assess")>=0){var f=card("labs"+k.id,"Wyniki badań (fikcyjne, można zmienić)");var g=h("div",{cls:"labs",id:"labs"});
  if(typed.id!==k.id)typed={id:k.id,v:{}};
  Object.keys(v.demoLabs).forEach(function(key){var val=key in typed.v?typed.v[key]:v.demoLabs[key];var inp=typeof val==="boolean"?h("input",{type:"checkbox","data-k":key}):h("input",{type:"number",step:"any","data-k":key,value:String(val)});if(typeof val==="boolean")inp.checked=val;
   inp.oninput=inp.onchange=function(){typed.v[key]=this.type==="checkbox"?this.checked:this.value;};
   g.append(h("label",null,v.labLabels[key],inp));});f.append(g);b.append(f);}}
// Criteria after glucagon (crew on the scene, SOR after observation): each one with its value and whether it is met.
function criteriaCard(key,title,c,ev){var x=card(key,title);x.append(h("p",{text:c.summary}));
 c.criteria.forEach(function(it){x.append(h("p",{cls:it.met?"":"muted",text:(it.met?"● ":"○ ")+it.text+": "+it.value}));});
 x.append(evChips(c.evidence,ev),h("p",{cls:"note",text:c.note}));return x;}
function renderRole(b,r,v){var k=v&&v.case;if(!k){b.append(h("p",{cls:"muted",text:"Brak sprawy."}));return;}
 if(!k.net.dispatched){b.append(h("p",{cls:"muted",text:"Brak zadań. Poradnia wysyła je po przejęciu wypisu z SOR."}));return;}
 if(r!=="N")b.append(h("p",{cls:"muted",text:"Pacjent: "+k.patient.name+(k.patient.age?", "+yearsPl(k.patient.age):"")}));
 if(!k.net.mine.length)b.append(h("p",{cls:"muted",text:"Brak zadań dla tej roli."}));
 k.net.mine.forEach(function(t){b.append(h("div",{cls:"task","data-s":t.status},h("b",{text:t.title+" → "+t.toName+(t.attempt>1?" (próba "+t.attempt+")":"")}),t.statusText,t.text?h("div",{cls:"muted",text:t.text}):null));});
 if(r==="N"&&k.net.confirmed)b.append(h("p",{cls:"note",text:"Potwierdzono "+tf.format(k.net.confirmed)+": wszystkie zadania wykonane według zgłoszeń wykonawców."}));}
// Each poll rebuilds the panels off-screen and swaps them in only when something changed, so a button is not
// replaced under a finger (a tap lands on the element it started on), typed lab values stay, and opened sources stay open.
var typed={id:null,v:{}};
function commit(box,tmp){var sig=tmp.innerHTML;if(sig!==undefined&&box._sig===sig)return;
 // Not while someone is typing in this panel: the next poll swaps it in.
 var f=document.activeElement;if(f&&f.tagName==="INPUT"&&box.contains&&box.contains(f))return;box._sig=sig;box.replaceChildren.apply(box,Array.prototype.slice.call(tmp.childNodes||tmp.kids));}
function into(id,fn){var tmp=document.createElement("div");fn.apply(null,[tmp].concat(Array.prototype.slice.call(arguments,2)));commit($(id),tmp);}
function acts(sys,v){var box=$("acts"+sys);var k=v&&v.case;var key=k?k.id+"|"+k.version+"|"+k.next.join(",")+"|"+(busy||auto||!online[sys])+"|"+(nextPick?nextPick.sys+nextPick.full:""):"";
 if(box._key===key)return;box._key=key;box.replaceChildren();if(!k)return;
 k.next.forEach(function(full){var parts=full.split(":"),step=parts[0],tid=parts[1];var t=tid&&k.net&&k.net.all.filter(function(x){return x.id===tid;})[0];
  var btn=h("button",{cls:step==="decline"?"ghost":"",text:(STEP[step]||step)+(t?": "+t.title+(sys==="N"?" ("+t.toName+")":""):""),"data-step":full});btn.disabled=busy||auto||!online[sys];if(nextPick&&nextPick.sys===sys&&nextPick.full===full)btn.classList.add("next");
  btn.onclick=function(){doStep(sys,step,tid?{task:tid}:step==="decide"?{result:"discharge"}:step==="guardian"?{result:"ok"}:undefined);};box.append(btn);
  if(step==="decide"){var ad=h("button",{cls:"ghost",text:"Decyzja: przyjęcie na oddział","data-step":"decide-admit"});ad.disabled=btn.disabled;ad.onclick=function(){doStep(sys,"decide",{result:"admit"});};box.append(ad);}
  if(step==="guardian"){var gn=h("button",{cls:"ghost",text:"Brak kontaktu z rodziną","data-step":"guardian-none"});gn.disabled=btn.disabled;gn.onclick=function(){doStep(sys,"guardian",{result:"none"});};box.append(gn);}
  if(step==="contact"){var no=h("button",{cls:"ghost",text:"Kontakt: brak kontaktu","data-step":"contact-none"});no.disabled=btn.disabled;no.onclick=function(){doStep(sys,"contact",{result:"none"});};box.append(no);}});}
function labsInput(v){var out={};var inputs=document.querySelectorAll("#labs input");if(!inputs.length)return v.demoLabs;
 inputs.forEach(function(i){var k=i.getAttribute("data-k");out[k]=i.type==="checkbox"?i.checked:Number(i.value);});return out;}
function body(sys,step,extra){var v=views[sys];var b={step:step,version:v.case.version,role:sys};
 if(step==="assess")b.labs=labsInput(v);if(step==="observe")b.findings=v.demoFindings;if(step==="contact")b.result="ok";for(var k in extra)b[k]=extra[k];return b;}
function doStep(sys,step,extra){busy=true;paint();var t0=performance.now();return api(sys,"/api/loop/step",body(sys,step,extra)).then(function(r){return r.json().then(function(j){lat.step=Math.round(performance.now()-t0);if(!r.ok)say(sys,j.error||"Nie udało się.");});})
 .catch(function(){say(sys,"Brak połączenia z serwerem. Krok nie został zapisany.");}).then(function(){busy=false;return poll();});}
function say(sys,text){var o=$("off"+sys);o.textContent=text;o.hidden=false;setTimeout(function(){if(online[sys])o.hidden=true;},readMs(text));}
var vFilled=false;function fillVariants(v){if(vFilled||!v||!v.variants)return;vFilled=true;var s=$("variant");["hypo","dka"].forEach(function(sc){var g=document.createElement("optgroup");g.label=sc==="hypo"?"Hipoglikemia":"Kwasica ketonowa";(v.variants[sc]||[]).forEach(function(x){var o=document.createElement("option");o.value=sc+":"+x.id;o.textContent=x.label;g.append(o);});s.append(g);});}
function chosen(){var p=String($("variant").value||"hypo:wf").split(":");return {sc:p[0]==="dka"?"dka":"hypo",v:p[1]||null};}
function start(scenario,variant){auto=false;seen={};busy=true;paint();var b={scenario:scenario,role:ONLY||"K"};if(variant)b.variant=variant;return api(ONLY||"K","/api/loop/start",b).catch(function(){say(ONLY||"K","Brak połączenia z serwerem. Nowa sprawa nie powstała.");}).then(function(){busy=false;return poll();});}
function fetchView(sys){var t0=performance.now();return api(sys,"/api/loop").then(function(r){if(!r.ok)throw new Error("http");return r.json();}).then(function(j){lat.view=Math.round(performance.now()-t0);views[sys]=j;online[sys]=true;lastOk[sys]=j.now;offset=j.now-Date.now();})
 .catch(function(){online[sys]=false;});}
function poll(){var list=ONLY?[ONLY]:ALL;return Promise.all(list.map(fetchView)).then(paint);}
function any(){return views[ONLY||"E"]||views.K||null;}
function paint(){var v=any();var k=v&&v.case;
 ALL.forEach(function(s){var o=$("off"+s);if(!online[s]){o.hidden=false;o.textContent="Brak połączenia z serwerem demo"+(lastOk[s]?" od "+tf.format(lastOk[s]):"")+". Pokazuję ostatni znany stan; to brak łączności, nie utrata danych pacjenta. Przyciski są wyłączone.";}});
 if(v){$("siteK").textContent=v.sites.K;$("siteE").textContent=v.sites.E;}
 if(views.K)into("bodyK",renderK,views.K);if(views.E)into("bodyE",renderE,views.E);acts("K",views.K);acts("E",views.E);NETR.forEach(function(r){if(views[r]){into("body"+r,renderRole,r,views[r]);acts(r,views[r]);}});
 $("goal").textContent=k?v.goal:"Rozpocznij sprawę, aby zobaczyć, jak oba systemy pracują na jeden cel.";
 var ms=$("ms");ms.replaceChildren();(k?k.progress.milestones:(v?v.milestones:[])).forEach(function(m){ms.append(h("li",{"data-done":m.done?"1":"0",text:m.label}));});
 var who=$("who");who.replaceChildren();if(k){who.append(k.progress.open?"Prowadzi teraz: ":"Pętla zamknięta · ostatnio prowadziła: ",h("b",{"data-o":k.owner,text:k.progress.ownerText}));if(k.progress.noGuardian)who.append(" · sprawa otwarta: brak kontaktu z rodziną");
  $("sysK").dataset.lead=k.owner==="K"?"1":"0";$("sysE").dataset.lead=k.owner==="E"?"1":"0";}
 $("bus").dataset.down=k&&k.linkDown?"1":"0";$("link").textContent=k&&k.linkDown?"Przywróć łącze":"Symuluj awarię łącza";
 ["newHypo","newDka","newVariant","link"].forEach(function(id){$(id).disabled=busy||auto;});fillVariants(v);$("link").disabled=busy||auto||!k||!k.progress.open;
 $("auto").textContent=auto?"■ Zatrzymaj odtwarzanie":"▶ Odtwórz cały przebieg";
 var list=$("msgs");list.replaceChildren();(k?k.msgs:[]).forEach(function(m){list.append(h("li",{"data-s":m.status},h("b",{text:(m.from==="K"?"Poradnia → SOR":"SOR → poradnia")+" · "+m.title+(m.attempt>1?" (próba "+m.attempt+")":"")}),m.statusText));});
 var log=$("log");log.replaceChildren();(k?k.log.slice().reverse():[]).forEach(function(e){log.append(h("li",null,h("time",{text:tf.format(e.at)}),h("span",{cls:"w w"+e.who,text:NAMES[e.who]}),h("span",{text:e.what})));});
 paintEntries();draw();drawNet();drawHist();drawFlow();drawMap();narrate();}
var NS="http://www.w3.org/2000/svg";
function draw(){var v=any();var k=v&&v.case;var g=$("packets");if(!k){g.replaceChildren();return;}var now=Date.now()+offset;var d=v.demo;
 var nodes=[];k.msgs.forEach(function(m,i){var toE=m.from==="K";var y=toE?50:100;var f;
  if(m.status==="pending")f=Math.min(1,(now-m.sent)/(m.linkDown?d.timeout:d.delivery))*(m.linkDown?.55:1);else if(m.status==="failed")f=.55;else f=1;
  if(reduced.matches&&m.status==="pending")f=.5;
  var x=toE?10+180*f:190-180*f;var gg=document.createElementNS(NS,"g");gg.setAttribute("class","pk");gg.setAttribute("data-s",m.status);
  gg.setAttribute("transform","translate("+x.toFixed(1)+" "+(y+(m.status==="pending"||m.status==="failed"?0:(i%3-1)*9))+")");
  var c=document.createElementNS(NS,"circle");c.setAttribute("r","8");var t=document.createElementNS(NS,"text");t.textContent=m.status==="failed"?"✕":m.status==="accepted"?"✓":m.kind==="request"?"?":m.kind==="summary"?"K":"W";
  var tt=document.createElementNS(NS,"title");tt.textContent=m.title+": "+m.statusText;gg.append(tt,c,t);nodes.push(gg);});g.replaceChildren.apply(g,nodes);}
var HUB={x:320,y:232},R1=100,R2=190;
// Rings of the map: the clinic in the middle; supervision and trained carer teams close to it; POZ points and volunteers further out.
var ANG={Q:[-135,-45,0],Z:[150,30],W:[110,180],N:[-90]};
var KIND={visit:"informacja",training:"szkolenie",support:"wsparcie"};
var SHORT={pending:"wysłane",failed:"nie dostarczono",delivered:"dostarczone",overdue:"bez odpowiedzi",taken:"w toku",done:"wykonane",declined:"odrzucone",withdrawn:"przekazane dalej"};
var ICON={Q:"M-6 0H6M0-6V6",Z:"M-7 7c0-4 2-6 4-6s4 2 4 6M-3-3a2.6 2.6 0 1 0 .01 0M3 7c0-3 1.5-5 3.5-5M5-3.5a2.2 2.2 0 1 0 .01 0",W:"M0 6C-7 1-7-4-3.5-5.5-1.8-6.2-.5-5 0-4c.5-1 1.8-2.2 3.5-1.5C7-4 7 1 0 6Z",N:"M0-7 6-4.5V0c0 4-3 6.5-6 7.5C-3 6.5-6 4-6 0v-4.5Z",K:"M-8 0h4l2.5-6 4 12 2.5-6h3"};
var replayAt=null,flt={active:false,done:false};
function at(deg,r){var a=deg*Math.PI/180;return {x:+(HUB.x+r*Math.cos(a)).toFixed(1),y:+(HUB.y+r*Math.sin(a)).toFixed(1)};}
function layout(v){var n=v.network,pos={};var pts=n.points.slice().sort(function(a,b){return a.id<b.id?-1:1;});
 var put=function(id,role,i,r,o){var p=at(ANG[role][i%ANG[role].length],r);o.x=p.x;o.y=p.y;o.role=role;pos[id]=o;};
 pts.forEach(function(p,i){put(p.id,"Q",i,R2,{name:p.name.replace("Nocna i świąteczna opieka","Nocna opieka"),sub:p.openNow===false?"zamknięta teraz":p.openNow?"otwarta":""});});
 n.teams.forEach(function(p,i){put(p.id,"Z",i,R1,{name:p.name.replace("Zespół opiekunów: ","Zespół: ").replace(" (fikcyjny)",""),sub:"przeszkoleni opiekunowie"});});
 n.volunteers.forEach(function(p,i){put(p.id,"W",i,R2,{name:p.name.replace(" (fikcyjna)","").replace(" (fikcyjny)",""),sub:"bez danych medycznych"});});
 put(n.supervisor.id,"N",0,R1,{name:"Nadzór",sub:"eskalacja"});return pos;}
// Where a task stood at a past moment, by the same rules as the server (lib/care-loop.mjs taskStatus) and its recorded times.
function statusAt(t,T,d){if(t.withdrawn!=null&&t.withdrawn<=T)return "withdrawn";if(t.done!=null&&t.done<=T)return "done";if(t.declined!=null&&t.declined<=T)return "declined";
 if(t.taken!=null&&t.taken<=T)return "taken";if(t.linkDown)return T>=t.sent+d.timeout?"failed":"pending";if(T<t.sent+d.delivery)return "pending";
 return T>=t.sent+d.delivery+d.taskWindow?"overdue":"delivered";}
function svg(tag,attrs){var e=document.createElementNS(NS,tag);for(var a in attrs)if(attrs[a]!=null&&attrs[a]!=="")e.setAttribute(a,attrs[a]);return e;}
function drawNet(){var v=views.K||views.N||any();if(!v||!v.network)return;var k=v.case;var pos=layout(v);var now=Date.now()+offset;var d=v.demo;
 var T=replayAt!=null?replayAt:now;var live=replayAt==null;
 var all=(k&&k.net?k.net.all:[]).filter(function(t){return t.sent<=T;}).map(function(t){var o={};for(var x in t)o[x]=t[x];if(!live)o.status=statusAt(t,T,d);return o;});
 var latest={};all.forEach(function(t){latest[t.to]=t;});
 var rings=[svg("circle",{class:"ring",cx:HUB.x,cy:HUB.y,r:R1}),svg("circle",{class:"ring",cx:HUB.x,cy:HUB.y,r:R2})];
 [["krąg 1 · nadzór i zespoły opiekunów",14],["krąg 2 · punkty POZ i wolontariusze",28]].forEach(function(x){var t=svg("text",{class:"ringl",x:4,y:x[1],style:"text-anchor:start"});t.textContent=x[0];rings.push(t);});
 var edges=[],nodes=[],pk=[];var need=all.some(function(t){return t.status==="overdue"||t.status==="declined"||t.status==="failed";});
 Object.keys(pos).forEach(function(id){var p=pos[id];var t=latest[id];var st=t?t.status:"";
  var active=p.role==="N"?(need||all.length>0):!!t&&st!=="withdrawn";var dim=(flt.active&&!active)||(flt.done&&st==="done")?"1":"";
  edges.push(svg("line",{class:"edge",x1:HUB.x,y1:HUB.y,x2:p.x,y2:p.y,"data-s":st,"data-dim":dim}));
  var g=svg("g",{class:"nd",transform:"translate("+p.x+" "+p.y+")","data-s":p.role==="N"?(need?"alert":""):st,"data-sup":p.role==="N"?"1":"","data-role":p.role,"data-dim":dim});
  var tt=svg("title",{});tt.textContent=p.name+(t?": "+t.title+", "+(SHORT[st]||st):"");g.append(tt,svg("circle",{class:"disc",r:"20"}),svg("path",{class:"ico",d:ICON[p.role]}),svg("circle",{class:"dot",cx:"14",cy:"-14",r:"5"}));
  var l=svg("text",{y:"34"});l.textContent=p.name;var s2=svg("text",{y:"46",class:"sub"});s2.textContent=st?((KIND[t.kind]||t.title)+": "+SHORT[st]):p.sub;g.append(l,s2);nodes.push(g);
  if(live&&t&&st==="pending"){var f=Math.min(1,(now-t.sent)/(t.linkDown?d.timeout:d.delivery))*(t.linkDown?.55:1);if(reduced.matches)f=.5;
   pk.push(svg("g",{class:"tk",transform:"translate("+(HUB.x+(p.x-HUB.x)*f).toFixed(1)+" "+(HUB.y+(p.y-HUB.y)*f).toFixed(1)+")"}));pk[pk.length-1].append(svg("circle",{r:"6"}));}});
 var hub=svg("g",{class:"nd","data-hub":"1",transform:"translate("+HUB.x+" "+HUB.y+")"});hub.append(svg("circle",{class:"disc",r:"32"}),svg("path",{class:"ico",d:ICON.K,transform:"translate(0 -6)"}));
 var hl=svg("text",{y:"14",style:"font-weight:800"});hl.textContent="Poradnia";hub.append(hl);nodes.push(hub);
 $("rings").replaceChildren.apply($("rings"),rings);$("edges").replaceChildren.apply($("edges"),edges);$("tasks").replaceChildren.apply($("tasks"),pk);$("nodes").replaceChildren.apply($("nodes"),nodes);}
// The history of the network: one chip per network event of the case, then "teraz". A chip replays the map at that moment.
var histKey="";
function drawHist(){var v=views.K||views.N||any();var k=v&&v.case;var ev=k?k.log.filter(function(e){return e.net;}):[];
 var key=ev.length+"|"+(k?k.id:"")+"|"+replayAt;if(key===histKey)return;histKey=key;
 var box=$("hist");var chips=ev.map(function(e,i){var b=h("button",{cls:"chip",type:"button","aria-pressed":replayAt===e.at?"true":"false",title:e.what},h("i",{text:String(i+1)}),h("time",{text:tf.format(e.at)}),h("span",{text:e.what}));
  b.onclick=function(){replayAt=replayAt===e.at?null:e.at;histKey="";paint();};return b;});
 var lv=h("button",{cls:"chip",type:"button","data-live":"1","aria-pressed":replayAt==null?"true":"false"},h("i",{text:"●"}),h("time",{text:"na żywo"}),h("span",{text:"Teraz"}));
 lv.onclick=function(){replayAt=null;histKey="";paint();};chips.push(lv);
 if(!ev.length)chips.unshift(h("p",{cls:"muted",text:"Brak połączeń. Pojawią się, gdy poradnia wyśle zadania do sieci opieki."}));
 box.replaceChildren.apply(box,chips);if(replayAt==null&&box.scrollTo)box.scrollTo({left:1e6});
 var r=$("replay");r.hidden=replayAt==null;r.textContent=replayAt==null?"":"Podgląd mapy z "+tf.format(replayAt)+". Przyciski działają na stanie bieżącym. Wybierz „Teraz”, aby wrócić.";}
$("fActive").onchange=function(){flt.active=!!this.checked;drawNet();};$("fDone").onchange=function(){flt.done=!!this.checked;drawNet();};
// ---- Sensor → system → detection, and the district map ----
var TRIP=5200,mapDrawn=false,PLACE={};
function along(pts,f){var seg=[],tot=0,i;for(i=1;i<pts.length;i++){var l=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);seg.push(l);tot+=l;}
 var left=Math.max(0,Math.min(1,f))*tot;for(i=0;i<seg.length;i++){if(left<=seg[i]||i===seg.length-1){var t=seg[i]?Math.min(1,left/seg[i]):0;return {x:pts[i].x+(pts[i+1].x-pts[i].x)*t,y:pts[i].y+(pts[i+1].y-pts[i].y)*t};}left-=seg[i];}return pts[pts.length-1];}
function pts2(p){return p.map(function(q){return q.x+","+q.y;}).join(" ");}
function drawBase(dm){var g=$("mBase"),out=[];
 dm.areas.forEach(function(a){out.push(svg("polygon",{class:a.kind==="park"?"m-park":"m-blocks",points:pts2(a.pts)}));if(a.label){var c=a.pts.reduce(function(s,q){return {x:s.x+q.x/a.pts.length,y:s.y+q.y/a.pts.length};},{x:0,y:0});var t=svg("text",{class:"m-lbl",x:c.x.toFixed(0),y:c.y.toFixed(0),"text-anchor":"middle"});t.textContent=a.label;out.push(t);}});
 out.push(svg("polyline",{class:"m-rail",points:pts2(dm.rail.pts)}));
 dm.roads.forEach(function(r){out.push(svg("polyline",{class:r.kind==="avenue"?"m-av":"m-st",points:pts2(r.pts)}));});
 var av=dm.roads[0],al=svg("text",{class:"m-lbl",x:"120",y:"143",transform:"rotate(22.3 120 143)"});al.textContent=av.label;out.push(al);
 var rl=svg("text",{class:"m-lbl",x:"40",y:"232",transform:"rotate(22.3 40 232)"});rl.textContent=dm.rail.label;out.push(rl);
 var st=dm.rail.station,sg=svg("rect",{x:st.x-14,y:st.y-7,width:"28",height:"14",rx:"4",fill:"#6b6497"});out.push(sg);var stl=svg("text",{class:"m-lbl",x:st.x-22,y:st.y-12,style:"text-anchor:end"});stl.textContent=st.name;out.push(stl);
 g.replaceChildren.apply(g,out);dm.places.forEach(function(p){PLACE[p.id]=p;});$("mapTitle").textContent="Mapa: "+dm.name;$("mapNote").textContent=dm.note;mapDrawn=true;}
var GLYPH={home:"⌂",public:"•",school:"S",clinic:"P",sor:"+",zrm:"Z",poz:"+",night:"N",team:"T",volunteer:"W",supervisor:"N"};
function drawFlow(){var kv=views.K;var k=kv&&kv.case;var flow=$("flow");if(!kv){return;}
 if(!mapDrawn&&kv.district)drawBase(kv.district);
 var s=k&&k.sensor,sc=k&&k.scene;var now=Date.now()+offset;
 // Pipeline
 var on={sensor:!!(s&&s.readings.length),phone:!!(s&&s.readings.length&&!s.lost),system:!!(s&&s.readings.length),detect:!!(s&&s.detected),sor:!!(sc&&sc.arrived),clinic:!!(k&&k.progress.milestones.filter(function(m){return m.id==="handback";})[0].done)};
 var sub={sensor:!k?"czeka na sprawę":s&&s.lost?"brak sygnału":"odczyt co 5 min",phone:s&&s.lost?"nic nie przychodzi":"przekazuje odczyty",
  system:s&&s.last?(s.stale?"ostatni odczyt nieaktualny":"ostatni: "+s.last.mgdl+" mg/dl"):"odbiera dane",detect:s&&s.detected?s.detected.text.split(":")[0]:"progi ATTD/ISPAD",
  sor:sc&&sc.arrived?"przyjęty "+tf.format(sc.arrived):sc&&sc.detected?sc.by.split(" (")[0]+" w drodze":"przyjęcie",clinic:on.clinic?"przejęła wypis, plan v2":"wypis i plan"};
 Array.prototype.forEach.call($("pipe").children||[],function(li){var id=li.getAttribute("data-st");li.setAttribute("data-on",on[id]?"1":"0");
  li.setAttribute("data-alarm",id==="detect"&&on.detect&&!on.sor?"1":"0");li.setAttribute("data-warn",(id==="sensor"||id==="phone")&&s&&s.lost?"1":"0");var sp=li.children&&li.children[1];if(sp)sp.textContent=sub[id];});
 // The illustration on top follows the same state.
 var net=!!(k&&k.net&&k.net.dispatched),closed=!!(k&&!k.progress.open),sor=on.sor,det=on.detect,zrmOn=det&&!sor&&k&&k.scenario==="hypo";
 var HN={sensor:[on.sensor,s&&s.lost],phone:[on.phone,s&&s.lost],hub:[on.system,false,det&&!sor],sor:[sor],clinic:[on.clinic||!!(k&&k.owner==="K"&&on.sensor)],net:[net],zrm:[zrmOn],home:[closed],vol:[net]};
 var HL={"sensor-phone":[on.phone,s&&s.lost],"phone-hub":[on.phone],"hub-sor":[sor||zrmOn],"hub-clinic":[on.system],"hub-net":[net],"sor-clinic":[!!(k&&k.msgs.some(function(m){return m.status==="pending";}))||(sor&&!on.clinic)],"zrm-sor":[zrmOn],"clinic-home":[closed||!!(k&&k.clinic&&k.clinic.contact&&k.clinic.contact.length)],"net-vol":[net]};
 Array.prototype.forEach.call(document.querySelectorAll("#hero [data-n]"),function(g){var x=HN[g.getAttribute("data-n")]||[];g.setAttribute("data-on",x[0]?"1":"0");g.setAttribute("data-warn",x[1]?"1":"0");g.setAttribute("data-alarm",x[2]?"1":"0");});
 Array.prototype.forEach.call(document.querySelectorAll("#hero [data-l]"),function(p){var x=HL[p.getAttribute("data-l")]||[];p.setAttribute("data-on",x[0]?"1":"0");p.setAttribute("data-warn",x[1]?"1":"0");});
 $("hero").setAttribute("data-live",on.phone?"1":"0");$("hpVal").textContent=s&&s.last?String(s.last.mgdl):"–";$("hpKind").textContent=s&&s.stale?"nieaktualny":s&&s.kind?({hypo2:"bardzo niska",hypo1:"niska",range:"w zakresie",hyper1:"wysoka",hyper2:"bardzo wysoka"})[s.kind]:"czeka";
 $("hpKind").setAttribute("data-k",s&&!s.stale&&s.kind?s.kind:"");
 $("hs-hub").textContent=det?s.detected.text.split(":")[0]:"GlukoCare: odbiór i rozpoznanie";$("hs-sor").textContent=sor?"pacjent przyjęty":zrmOn?"karetka w drodze":"Szpital Demo (fikcyjny)";
 $("hs-net").textContent=net?"zadania wysłane":"POZ, zespoły, nadzór";$("hs-home").textContent=closed?"pętla zamknięta":"powrót z planem";
 // Sensor card
 $("sNow").textContent=s&&s.last?s.last.mgdl+" mg/dl":"–";$("sval").setAttribute("data-stale",s&&s.stale?"1":"0");
 $("sChange").textContent=s&&s.last?(s.change!=null?(s.change>0?"+":s.change<0?"−":"±")+Math.abs(s.change)+" mg/dl w 5 min":"")+" · "+s.last.minute+". minuta zapisu":"";
 $("sKind").textContent=s&&s.kindText?s.kindText:"brak odczytu";$("sKind").setAttribute("data-k",s&&s.kind?s.kind:"");
 var det=$("sDet");var dk=k?(k.id+"|"+(s&&s.detected?s.detected.at:"")+"|"+(s&&s.stale)+"|"+(s&&s.lost)+"|"+Math.floor(now/1000)):"";
 if(det._k!==dk){det._k=dk;var parts=[];
  if(s&&s.lost)parts.push(h("p",{cls:"stalebox",text:(s.stale?"Odczyt nieaktualny: brak danych z czujnika od "+Math.round((now-s.last.at)/1000)+" s. ":"Brak sygnału czujnika. ")+"To utrata sygnału czujnika, nie awaria serwera; z nieaktualnych danych nie powstaje nowe rozpoznanie."}));
  if(s&&s.detected){var b=h("div",{cls:"det"},h("b",{text:"Rozpoznanie systemu "+tf.format(s.detected.at)+": "+s.detected.text}),document.createElement("br"),s.note);b.append(evChips(s.evidence,kv.evidence));parts.push(b);}
  det.replaceChildren.apply(det,parts);}
 var btn=$("sensorBtn");btn.textContent=s&&s.lost?"Przywróć sygnał czujnika":"Symuluj utratę sygnału czujnika";btn.disabled=busy||auto||!k||!k.progress.open||!online.K;
 drawSpark(s);drawRescue(k);}
function drawRescue(k){var rs=k&&k.rescue,box=$("rList");var key=rs?k.id+"|"+rs.asOf+"|"+(k.scene&&k.scene.detected?1:0):"none";if(box._k===key)return;box._k=key;
 var near=$("rNear");if(!rs){near.textContent="Rozpocznij sprawę, aby zobaczyć zapasy w pobliżu pacjenta.";near.setAttribute("data-k","");box.replaceChildren();$("rNote").textContent="";$("rEv").replaceChildren();return;}
 var parts=[];if(rs.local&&rs.local.status==="expired")parts.push("Glukagon na miejscu ("+rs.local.placeName+") jest przeterminowany.");
 parts.push(rs.nearest?"Najbliższy ważny glukagon: "+rs.nearest.name.toLowerCase()+" ("+rs.nearest.keeper+")"+(rs.nearest.status==="soon"?", termin za "+rs.nearest.daysLeft+" dni":"")+".":"Brak ważnego glukagonu w pobliżu.");
 near.textContent=parts.join(" ");near.setAttribute("data-k",rs.local&&rs.local.status==="expired"?"alarm":"ok");
 box.replaceChildren.apply(box,rs.items.map(function(i){return h("li",{"data-s":i.status,"data-near":rs.nearest&&rs.nearest.id===i.id?"1":"0"},h("i",{text:i.kind==="glucagon"?"G":"I"}),h("b",{text:i.name+" · "+i.placeName}),
  h("small",{text:i.statusText+" · ważny do "+i.expires+(i.status==="expired"?" ("+(-i.daysLeft)+" dni po terminie)":" ("+i.daysLeft+" dni)")}));}));
 $("rNote").textContent=rs.note+" Próg „kończy się termin”: "+rs.warnDays+" dni (parametr pokazu).";$("rEv").replaceChildren(evChips(rs.evidence,views.K.evidence));}
function drawSpark(s){var g=$("spark");var key=s?s.readings.length+"|"+(s.detected?1:0)+"|"+s.total:"none";if(g._k===key)return;g._k=key;var out=[];
 var W=320,H=150,L=28,R=6,T=6,B=20,lo=30,hi=450,n=s?s.total:16;var X=function(i){return L+(W-L-R)*i/(n-1);},Y=function(v){var l=Math.log(Math.min(hi,Math.max(lo,v)));return T+(H-T-B)*(1-(l-Math.log(lo))/(Math.log(hi)-Math.log(lo)));};
 [[lo,54,"#fca5a5"],[54,70,"#fde68a"],[70,180,"#86efac"],[180,250,"#fde68a"],[250,hi,"#fca5a5"]].forEach(function(b){out.push(svg("rect",{class:"band",x:L,y:Y(b[1]).toFixed(1),width:W-L-R,height:(Y(b[0])-Y(b[1])).toFixed(1),fill:b[2]}));});
 [54,70,180,250].forEach(function(v){var t=svg("text",{x:"2",y:(Y(v)+3).toFixed(1)});t.textContent=String(v);out.push(t);});
 var xl=svg("text",{x:L,y:H-4});xl.textContent="0 min";out.push(xl);var xr=svg("text",{x:W-R,y:H-4,"text-anchor":"end"});xr.textContent=((n-1)*5)+" min";out.push(xr);
 if(s&&s.readings.length){var runs=[],cur=[];s.readings.forEach(function(r,j){if(j&&r.i!==s.readings[j-1].i+1){runs.push(cur);cur=[];}cur.push(r);});runs.push(cur);
  runs.forEach(function(run){out.push(svg("polyline",{class:"sline",points:run.map(function(r){return X(r.i).toFixed(1)+","+Y(r.mgdl).toFixed(1);}).join(" ")}));});
  var l=s.readings[s.readings.length-1];out.push(svg("circle",{class:"sdot",cx:X(l.i).toFixed(1),cy:Y(l.mgdl).toFixed(1),r:"4"}));
  if(s.detected){var di=s.readings.filter(function(r){return r.at===s.detected.at;})[0];if(di)out.push(svg("line",{class:"sdet",x1:X(di.i).toFixed(1),x2:X(di.i).toFixed(1),y1:T,y2:H-B}));}}
 g.replaceChildren.apply(g,out);}
function drawMap(){var kv=views.K;if(!kv||!mapDrawn)return;var k=kv.case,now=Date.now()+offset,d=kv.demo,dm=kv.district;var links=[],places=[],mv=[];
 var C=PLACE.poradnia,S=PLACE.sor;var latest={};(k&&k.net?k.net.all:[]).forEach(function(t){latest[t.to]=t;});
 // Clinic ⇄ SOR line and the tasks of the network, from the clinic to each participant.
 links.push(svg("line",{class:"mmsg",x1:C.x,y1:C.y,x2:S.x,y2:S.y}));
 Object.keys(latest).forEach(function(id){var p=PLACE[id];if(!p)return;links.push(svg("line",{class:"mlink",x1:C.x,y1:C.y,x2:p.x,y2:p.y,"data-s":latest[id].status}));
  if(latest[id].status==="pending"){var f=Math.min(1,(now-latest[id].sent)/(latest[id].linkDown?d.timeout:d.delivery))*(latest[id].linkDown?.55:1);mv.push(svg("circle",{class:"pt",cx:(C.x+(p.x-C.x)*f).toFixed(1),cy:(C.y+(p.y-C.y)*f).toFixed(1),r:"7"}));}});
 dm.places.forEach(function(p){var t=latest[p.id];var g=svg("g",{class:"mp",transform:"translate("+p.x+" "+p.y+")","data-k":p.kind,"data-s":t?t.status:""});
  var tt=svg("title",{});tt.textContent=p.name+(t?": "+t.title+", "+t.statusText:"");g.append(tt,svg("circle",{class:"d",r:p.kind==="clinic"||p.kind==="sor"?"16":"11"}));
  var gl=svg("text",{y:"4",style:"stroke:none;fill:#0b0a18;font-size:12px"});gl.textContent=GLYPH[p.kind]||"";var big=p.kind==="clinic"||p.kind==="sor",edge=p.x>860?"end":p.x<140?"start":"middle",lb=svg("text",{y:p.y>570?(big?"-24":"-18"):big?"34":"28",x:edge==="end"?"14":edge==="start"?"-14":"0",style:"text-anchor:"+edge});lb.textContent=p.name;g.append(gl,lb);places.push(g);});
 if(k){var sc=k.scene,trip={by:dm.trips[k.scenario].by,route:sc.route||dm.trips[k.scenario].route},at=PLACE[sc.at],s=k.sensor;var pos=at;var moving=null;
  if(sc.arrived)pos=PLACE[sc.dest]||S;else if(sc.detected){var f=Math.min(.96,(now-sc.detected)/TRIP);moving=along(trip.route,f);mv.push(svg("polyline",{class:"route",points:pts2(trip.route)}));
   if(k.scenario==="dka")pos=moving;}
  if(k.progress&&!k.progress.open)pos=PLACE.dom;
  // Sensor readings travel from the patient to the clinic system as they arrive.
  if(s&&!sc.arrived)s.readings.forEach(function(r){var age=now-r.at;if(age<0||age>900)return;var f=age/900;mv.push(svg("circle",{class:"pt","data-s":"sensor",cx:(pos.x+(C.x-pos.x)*f).toFixed(1),cy:(pos.y+(C.y-pos.y)*f).toFixed(1),r:"6"}));});
  // Messages between the two systems, as on the bus above.
  k.msgs.forEach(function(m){if(m.status!=="pending"&&m.status!=="failed")return;var toE=m.from==="K",a=toE?C:S,b=toE?S:C;var f=m.status==="failed"?.55:Math.min(1,(now-m.sent)/(m.linkDown?d.timeout:d.delivery))*(m.linkDown?.55:1);
   mv.push(svg("circle",{class:"pt","data-s":m.status,cx:(a.x+(b.x-a.x)*f).toFixed(1),cy:(a.y+(b.y-a.y)*f).toFixed(1),r:"8"}));});
  if(moving&&k.scenario==="hypo"){var vg=svg("g",{class:"veh",transform:"translate("+moving.x.toFixed(1)+" "+moving.y.toFixed(1)+")"});var vt=svg("title",{});vt.textContent=trip.by;vg.append(vt,svg("rect",{x:"-20",y:"-11",width:"40",height:"22",rx:"6"}));var vx=svg("text",{y:"4"});vx.textContent="ZRM";vg.append(vx);mv.push(vg);}
  var rs=k.rescue;if(rs){rs.items.forEach(function(i){if(i.kind!=="glucagon")return;var p=PLACE[i.place];if(!p)return;var g=svg("g",{class:"mr","data-s":i.status,transform:"translate("+(p.x+16)+" "+(p.y-24)+")"});
    var tt=svg("title",{});tt.textContent=i.name+": "+i.statusText+", ważny do "+i.expires;var tx=svg("text",{y:"4"});tx.textContent=i.status==="expired"?"G✕":"G";g.append(tt,svg("rect",{x:"-13",y:"-9",width:"26",height:"18",rx:"5"}),tx);mv.push(g);});
   if(rs.nearest&&s&&s.detected&&!sc.arrived){var np=PLACE[rs.nearest.place];if(np)mv.push(svg("line",{class:"mnear",x1:pos.x.toFixed(1),y1:pos.y.toFixed(1),x2:np.x,y2:np.y}));}}
  var pg=svg("g",{class:"pat",transform:"translate("+pos.x.toFixed(1)+" "+pos.y.toFixed(1)+")"});if(s&&s.detected&&!sc.arrived)pg.append(svg("circle",{class:"ring",r:"14"}));
  var pt=svg("title",{});pt.textContent=k.patient.name;pg.append(pt,svg("circle",{r:"13"}));var px=svg("text",{y:"4"});px.textContent=k.patient.name.charAt(0);pg.append(px);mv.push(pg);}
 $("mLinks").replaceChildren.apply($("mLinks"),links);$("mPlaces").replaceChildren.apply($("mPlaces"),places);$("mMove").replaceChildren.apply($("mMove"),mv);}
// ---- Narrator: what is happening now, in plain words, for a doctor who sees the system for the first time ----
var PICK={scene:"zespół dojeżdża do szkoły; glukagon podał wcześniej opiekun według planu.",zrmAssess:"zapisuje glikemię kontrolną, świadomość (AVPU), parametry, wymioty i przyczynę; system pokaże kryteria transportu.",
 zrmDecide:"kierownik zespołu decyduje: transport na SOR albo pozostawienie z dorosłym.",observe:"po obserwacji zapisuje glikemię kontrolną, świadomość i przyjmowanie doustne; system pokaże kryteria przyjęcia.",
 decide:"lekarz decyduje: wypis do domu albo przyjęcie na oddział.",arrive:"przyjmuje pacjenta. System SOR sam zapyta poradnię o kartę.",triage:"lekarz wykonuje triaż, mając kartę z poradni.",assess:"wpisuje wyniki badań; system porówna je z kryteriami wytycznych.",
 discharge:"wypisuje pacjenta i wysyła kartę informacyjną do poradni.",guardian:"szpital dzwoni do rodziny: wypis jest możliwy tylko wtedy, gdy jest komu przekazać pacjenta.",read:"odczytuje kartę z SOR.",accept:"przejmuje dalsze prowadzenie; plan przeliczy się do wersji 2.",
 dispatch:"wysyła zadania do punktu POZ, zespołu opiekunów i wolontariusza.",take:"przyjmuje zadanie.",done:"zgłasza wykonanie zadania.",escalate:"przekazuje zadanie bez odpowiedzi następnej osobie.",
 confirm:"potwierdza, że sieć wykonała zadania.",contact:"potwierdza kontakt z rodziną.",close:"zamyka pętlę opieki.",resend:"wysyła ponownie wiadomość, która nie doszła.",link:"przywraca łącze między systemami."};
function sceneLine(){var kc=views.K&&views.K.case,cx=kc&&kc.context,g=kc&&kc.circumstances&&kc.circumstances.glucagon;
 return "zespół dojeżdża"+(cx&&cx.placeName?": "+cx.placeName.toLowerCase():"")+"; "+(g==="given"?"glukagon podał wcześniej opiekun według planu.":g==="expired"?"glukagon na miejscu był przeterminowany, nikt go nie podał.":"nikt na miejscu nie mógł podać glukagonu.");}
function describe(p){var x=p[2]||{};if(p[1]==="scene")return NAMES[p[0]]+": "+sceneLine();if(p[1]==="entry")return x.entry.type==="glucose"?"Poradnia: wpis pomiaru z glukometru ("+x.entry.mgdl+" mg/dl); system oceni go według progów.":"Poradnia: rodzic wpisuje posiłek; system przeliczy go na WW i WBT, bez dawki insuliny.";
 return NAMES[p[0]]+": "+(PICK[p[1]]||STEP[p[1]]||p[1]);}
function release(){if(goOn){var g=goOn;goOn=null;g();}}
var STORY_NODE=[null,"sensor","zrm","sor","sor","clinic","net","home"],FOCUS_R={sensor:84,hub:51,sor:48,clinic:48,net:48,home:46};
function txt(id,t){var e=$(id);if(e.textContent!==t)e.textContent=t;}
function sec(ms){var t=Math.max(0,ms)/1000,m=Math.floor(t/60),r=t-m*60;return m+":"+(r<10?"0":"")+r.toFixed(1).replace(".",",");}
function pl(x){return String(x).replace(".",",");}
function story(){var kv=views.K,ev=views.E,kk=kv&&kv.case,ec=ev&&ev.case,av=any(),k=kk||ec||(av&&av.case);
 if(!k)return {n:0,t:"Wybierz scenariusz albo odtwórz cały przebieg",x:"Dwa systemy, poradnia i SOR, prowadzą jednego fikcyjnego pacjenta. Każdy krok to prawdziwe wywołanie serwera demo, nie nagranie. Wybierz tempo: czas rzeczywisty albo krok po kroku z objaśnieniem."};
 var ms={};k.progress.milestones.forEach(function(m){ms[m.id]=m.done;});
 var name=k.patient.name.split(" ")[0],hypo=(kk||ec||{}).scenario!=="dka",cxs=kk&&kk.circumstances||{},gl=cxs.glucagon,adultP=!!(kk&&kk.context&&kk.context.adult),s=kk&&kk.sensor,every=av&&av.demo?pl((av.demo.sensorEvery/1000).toFixed(1)):"0,7";
 var mv=views.M&&views.M.case,z=mv&&mv.zrm,sor=ec&&ec.sor;
 if(!k.progress.open)return {n:7,t:"Pętla zamknięta: "+name+" jest w domu z nowym planem",x:"Poradnia potwierdziła kontakt z rodziną, a nadzór potwierdził wykonanie zadań przez sieć opieki. Sam kontakt nie jest dowodem udzielenia pomocy, dlatego potrzebne są oba potwierdzenia."};
 if(ms.network)return {n:7,t:"Kontakt z rodziną i zamknięcie pętli",x:"Nadzór potwierdził, że sieć wykonała zadania. Zostaje kontakt poradni z rodziną; bez kontaktu sprawa zostaje otwarta."};
 if(ms.handback)return {n:6,t:"Sieć opieki: punkt POZ, zespół opiekunów, wolontariusz",x:k.net&&k.net.dispatched?"Poradnia wysłała zadania. Każde ma osobne stany: wysłane, dostarczone, przyjęte, wykonane. Gdy nikt nie odpowie na czas, nadzór przekazuje zadanie następnej osobie.":"Poradnia przejęła prowadzenie; plan opieki przeliczył się do wersji 2 z zaleceniem po epizodzie"+(hypo&&cxs.cause==="exercise"?(kk.context&&kk.context.setting==="school"?", także o dniach z WF":", także o dniach z wysiłkiem"):"")+". Teraz rozsyła zadania do sieci opieki."};
 if(k.progress.noGuardian)return {n:5,t:"Na oddziale: brak kontaktu z rodziną, wypis niemożliwy",x:"Szpital nie nawiązał kontaktu z rodziną, więc nie ma komu przekazać "+(adultP?"pacjenta":"dziecka")+". "+(adultP?"Pacjent zostaje":"Dziecko zostaje")+" na oddziale, karta nie jedzie do poradni, a sprawa zostaje otwarta. Gdy rodzina oddzwoni, szpital zapisze kontakt i dopiero wtedy wypisze."};
 if(ms.decided){var zrmCard=k.msgs.some(function(m){return m.kind==="zrm";});return {n:5,t:zrmCard?"ZRM zostawił pacjenta "+(adultP?"z bliską osobą":"z dorosłym")+"; karta jedzie do poradni":"SOR wysyła kartę do poradni",x:(zrmCard?"Pacjent nie trafia na SOR. ":"")+"Dopóki poradnia nie odczyta karty i nie przejmie prowadzenia, prowadzi "+(zrmCard?"ZRM":"SOR")+". Dostarczenie to jeszcze nie odczyt, a odczyt to jeszcze nie przejęcie."};}
 if(ms.arrived){var cl=sor&&sor.classification,cr=sor&&sor.criteria;return {n:4,t:"SOR: ocena i decyzja"+(cl?": "+(cl.kind==="dka"?(cl.dka?"kwasica ketonowa, postać "+cl.severity:"kryteria kwasicy niespełnione"):"hipoglikemia poziomu "+cl.level):""),
  x:(cr&&cr.criteria.length?cr.summary+" ":cl?cl.summary+" ":"Triaż wykonany"+(sor&&sor.triageWithClinicData===false?" bez danych z poradni. ":" z kartą z poradni. "))+"System porównuje wyniki z kryteriami "+(hypo?"ATTD i ISPED":"ISPAD 2022")+" i pokazuje źródło. Decyzję o wypisie albo przyjęciu podejmuje lekarz; system nie podaje dawek ani zleceń."};}
 if(ms.zrm){return {n:3,t:sor&&sor.arrived?"SOR przyjął pacjenta i pyta poradnię o kartę":hypo?"ZRM wiezie pacjenta na SOR":"Rodzice wiozą dziecko na SOR",x:sor&&sor.arrived?"System SOR sam wysłał zapytanie, a GlukoCare sam odsyła kartę przekazania z raportem CGM z danych, które pacjent udostępnił poradni. Działa też, gdy poradnia jest zamknięta. Nikt nie dzwoni i nie szuka dokumentów.":hypo?"Kierownik zespołu zdecydował o transporcie. SOR dostanie od zespołu kartę z oceną na miejscu, a od poradni kartę z raportem CGM.":"W tym scenariuszu nie jedzie karetka. Poradnia wyśle kartę, gdy SOR zapyta przy przyjęciu."};}
 if(ms.detected){var d=s&&s.detected;return {n:2,t:z&&z.assessed?"ZRM: ocena na miejscu":z&&z.arrived?"ZRM na miejscu":"System rozpoznał: "+(hypo?"hipoglikemia poziomu 2":"bardzo wysoka glikemia"),
  x:z&&z.criteria?z.criteria.summary+" Decyzję podejmuje kierownik zespołu.":z&&z.arrived?(gl==="given"?"Glukagon podał opiekun według planu. ":gl==="expired"?"Glukagon na miejscu był przeterminowany, więc nikt go nie podał. ":"Nikt na miejscu nie mógł podać glukagonu. ")+"Zespół mierzy glikemię kontrolną, ocenia świadomość (AVPU), parametry życiowe, wymioty i przyczynę epizodu.":(d?"Odczyt "+d.mgdl+" mg/dl ":"Odczyt ")+(hypo?"spadł poniżej 54 mg/dl (konsensus ATTD 2019). Alarm powstaje w systemie w chwili, gdy przychodzi odczyt. "+(gl==="given"?"Opiekun podaje glukagon według planu, dyspozytor 112 wysyła ZRM.":"Dyspozytor 112 wysyła ZRM.")+"":"przekroczył 250 mg/dl. Czujnik nie rozpozna kwasicy, więc system wskazuje: sprawdź ketony. W scenariuszu rodzice wiozą pacjenta na SOR.")};}
 return {n:1,t:"Czujnik mierzy glukozę co 5 minut",x:"Czujnik na ramieniu wysyła odczyt do telefonu, a telefon do GlukoCare. "+(s&&s.last?"Teraz: "+s.last.mgdl+" mg/dl, "+(s.kindText||"").toLowerCase()+".":"Czekam na pierwszy odczyt.")+" W pokazie 5 minut zapisu mija w "+every+" s."};}
// The explanation of the stage: when its title changes, the clock of reading starts again (a new reading of the
// sensor in the same stage does not restart it). "Odtwórz cały przebieg" in real time takes no step before the
// explanation has been on screen for readMs of its text (lib/read-time.mjs, one rule on every page).
var nKey="",nAt=0,nLen="";
function reading(){narrate();return Date.now()<nAt+readMs(nLen);}
function narrate(){var st=story(),v=any(),k=v&&v.case,kk=views.K&&views.K.case;
 var nk=st.n+"|"+st.t;nLen=st.t+" "+st.x;if(nk!==nKey){nKey=nk;nAt=Date.now();$("narr").setAttribute("data-read-ms",String(readMs(nLen)));}
 txt("nStep",st.n?"Krok "+st.n+" z 7":"Start");txt("nTitle",st.t);txt("nText",st.x);
 Array.prototype.forEach.call($("nBar").children||[],function(b,i){var done7=!!(k&&!k.progress.open),on=i<st.n-1||(done7&&i===6)?"1":"0",now=i===st.n-1&&!done7?"1":"0";if(b.getAttribute("data-on")!==on)b.setAttribute("data-on",on);if(b.getAttribute("data-now")!==now)b.setAttribute("data-now",now);});
 var w=[];if(k&&k.linkDown)w.push("Awaria łącza między systemami: wiadomości nie dochodzą i są oznaczone na czerwono. Nic nie znika; po przywróceniu łącza trzeba je wysłać ponownie.");
 if(kk&&kk.sensor&&kk.sensor.lost)w.push("Utrata sygnału czujnika: ostatni odczyt z czasem staje się nieaktualny. To nie jest awaria serwera.");
 if(k&&(k.progress.noContact||k.progress.noGuardian))w.push("Brak kontaktu z rodziną: sprawa zostaje otwarta.");
 if(!online[ONLY||"K"])w.push("Brak połączenia z serwerem demo: pokazuję ostatni znany stan.");
 $("nWarn").hidden=!w.length;txt("nWarn",w.join(" "));
 $("nNextText").hidden=!nextPick;txt("nNextText",nextPick?"Następny krok: "+nextPick.text:"");$("nNext").hidden=!(nextPick&&goOn);
 $("mLive").setAttribute("aria-pressed",mode==="live"?"true":"false");$("mStep").setAttribute("aria-pressed",mode==="step"?"true":"false");
 ["fGlu","fDx","fMeal"].forEach(function(id){var on=nextPick&&nextPick.entry===$(id).getAttribute("data-type")?"1":"0";if($(id).getAttribute("data-next")!==on)$(id).setAttribute("data-next",on);if(on==="1")$("eMore").open=true;});
 // The clock of the case: from its start, stopped when the loop closed. Real time, not a demo parameter.
 var now=Date.now()+offset;if(k&&k.log&&k.log.length){var t0=k.log[0].at,t1=k.progress.open?now:k.log[k.log.length-1].at;txt("nClock","⏱ "+sec(t1-t0)+" od początku sprawy");}else txt("nClock","");
 var d=v&&v.demo,parts=[];if(lat.view!=null)parts.push("serwer odpowiada w "+lat.view+" ms");if(lat.step!=null)parts.push("ostatni krok zapisany w "+lat.step+" ms");
 if(d)parts.push(mode==="live"?"przesyłka między systemami w pokazie: "+pl((d.delivery/1000).toFixed(1))+" s (parametr pokazu, wydłużona, żeby było widać ruch)":"pokaz czeka na „Dalej” przed każdym krokiem");
 txt("nLat",parts.join(" · "));
 // What the same moment would be in reality: the sensor's own minute (one reading every 5 minutes) and, while the
 // ambulance is on the way, the statutory arrival times (art. 24 ustawy o PRM). Both shown as reference, not simulated.
 var kc=views.K&&views.K.case,ks=kc&&kc.sensor,real=[];
 if(ks&&ks.last)real.push("W rzeczywistości: "+ks.last.minute+". minuta zapisu czujnika (odczyt co 5 min; w pokazie co "+pl(((d&&d.sensorEvery||700)/1000).toFixed(1))+" s)");
 if(kc&&kc.scene&&kc.scene.detected&&!kc.scene.arrived&&kc.scenario==="hypo")real.push("karetka w mieście: mediana dojazdu do 8 min, maks. 15 min od przyjęcia zgłoszenia (art. 24 ustawy o PRM)");
 txt("nReal",real.length?real.join(" · "):"W rzeczywistości: czujnik mierzy co 5 min, a karetka w mieście dojeżdża w medianie do 8 min (art. 24 ustawy o PRM).");
 // The illustration marks where the case is now.
 var f=$("hfocus"),ft=$("hfocusT"),node=STORY_NODE[st.n],g=node&&document.querySelector('#hero [data-n="'+node+'"]'),m=g&&/translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute("transform")||"");
 if(m&&f){var r=FOCUS_R[node]||50;f.setAttribute("cx",m[1]);f.setAttribute("cy",m[2]);f.setAttribute("r",String(r));f.setAttribute("visibility","visible");ft.setAttribute("x",m[1]);ft.setAttribute("y",String(+m[2]-r-8));ft.setAttribute("visibility","visible");}
 else if(f){f.setAttribute("visibility","hidden");ft.setAttribute("visibility","hidden");}}
$("mLive").onclick=function(){mode="live";release();narrate();};$("mStep").onclick=function(){mode="step";narrate();};$("nNext").onclick=release;
// ---- Manual entries in the clinic system ----
var PRESETS=[["Kanapka",30,3,10,8],["Jabłko",20,3,0,0],["Obiad",60,6,25,15],["Pizza, 2 kawałki",70,4,24,22]];
function el(f,n){return f.elements.namedItem(n);}
PRESETS.forEach(function(p){var b=h("button",{type:"button",cls:"ghost",text:p[0]});b.onclick=function(){var f=$("fMeal");el(f,"name").value=p[0];el(f,"carbsG").value=p[1];el(f,"fiberG").value=p[2];el(f,"proteinG").value=p[3];el(f,"fatG").value=p[4];};$("presets").append(b);});
function dxKind(kind){var f=$("fDx");Array.prototype.forEach.call(f.querySelectorAll('input[name="kind"]'),function(r){r.checked=r.value===kind;});
 Array.prototype.forEach.call(f.querySelectorAll("[data-dx]"),function(x){x.hidden=x.getAttribute("data-dx")!==kind;});}
Array.prototype.forEach.call($("fDx").querySelectorAll('input[name="kind"]'),function(r){r.onchange=function(){dxKind(this.value);};});
function dxFill(){var v=views.K;var k=v&&v.case;if(!k||!v.demoLabs)return;var f=$("fDx"),L=v.demoLabs;dxKind(k.scenario);el(f,"glucoseMgdl").value=L.glucoseMgdl;
 if(k.scenario==="dka"){el(f,"ph").value=L.ph;el(f,"bicarbonate").value=L.bicarbonate;el(f,"ketonesMmol").value=L.ketonesMmol;}else el(f,"neededAssistance").checked=!!L.neededAssistance;}
$("dxFill").onclick=dxFill;
function entryFrom(f){var type=f.getAttribute("data-type"),e={type:type},N=function(n){return Number(el(f,n).value);};
 if(type==="glucose"){e.mgdl=N("mgdl");e.minutesAgo=N("minutesAgo")||0;}
 else if(type==="diagnosis"){var kind=f.querySelector('input[name="kind"]:checked').value;e.kind=kind;e.glucoseMgdl=N("glucoseMgdl");if(kind==="hypo")e.neededAssistance=el(f,"neededAssistance").checked;else{e.ph=N("ph");e.bicarbonate=N("bicarbonate");e.ketonesMmol=N("ketonesMmol");}}
 else{e.name=el(f,"name").value.trim().slice(0,40);e.carbsG=N("carbsG");e.fiberG=N("fiberG")||0;e.proteinG=N("proteinG")||0;e.fatG=N("fatG")||0;}return e;}
function noteX(t){var o=$("offX");o.textContent=t;o.hidden=false;}
["fGlu","fDx","fMeal"].forEach(function(id){$(id).onsubmit=function(ev){ev.preventDefault();var v=views.K;if(!v||!v.case){noteX("Najpierw rozpocznij sprawę.");return;}
 var t0=performance.now(),form=this;busy=true;paint();
 api("K","/api/loop/step",{step:"entry",version:v.case.version,role:"K",entry:entryFrom(form)}).then(function(r){return r.json().then(function(j){lat.step=Math.round(performance.now()-t0);
   if(!r.ok){noteX(j.error||"Nie udało się zapisać wpisu.");return;}$("offX").hidden=true;if(j.case&&j.case.entries&&j.case.entries[0])lastEntry={id:j.case.entries[0].id,ms:lat.step};});})
  .catch(function(){noteX("Brak połączenia z serwerem. Wpis nie został zapisany.");}).then(function(){busy=false;return poll();});};});
function renderEntries(b,v){var k=v&&v.case;if(!k){b.append(h("li",{cls:"muted",text:"Rozpocznij sprawę, aby dodać wpis."}));return;}
 var list=k.entries||[];if(!list.length){b.append(h("li",{cls:"muted",text:"Brak wpisów. Wpisz pomiar, rozpoznanie albo posiłek powyżej."}));return;}
 list.forEach(function(e){var r=e.result,i=e.input,li=h("li",{"data-type":e.type});
  if(e.type==="glucose")li.append(h("b",{text:tf.format(e.at)+" · Glukometr: "+r.mgdl+" mg/dl"}),h("span",{cls:"res","data-k":r.kind,text:r.kindText}),
   h("div",{cls:r.fresh?"":"old",text:r.fresh?"Pomiar bieżący, zmierzony "+tf.format(r.measured)+".":"Stary odczyt: zmierzony "+tf.format(r.measured)+", "+r.minutesAgo+" min przed wpisem. Nie opisuje stanu obecnego."}));
  else if(e.type==="meal")li.append(h("b",{text:tf.format(e.at)+" · Posiłek: "+(i.name||"bez nazwy")}),h("div",{cls:"muted",text:pl(i.carbsG)+" g węglowodanów (w tym "+pl(i.fiberG||0)+" g błonnika), "+pl(i.proteinG||0)+" g białka, "+pl(i.fatG||0)+" g tłuszczu"}),
   h("span",{cls:"res",text:pl(r.ww.value)+" WW · "+pl(r.wbt.value)+" WBT · "+r.kcal+" kcal"}),h("div",{cls:"note",text:r.note}));
  else li.append(h("b",{text:tf.format(e.at)+" · Rozpoznanie do sprawdzenia: "+(i.kind==="dka"?"kwasica ketonowa":"hipoglikemia")}),classification(r,v.evidence));
  if(e.type!=="diagnosis")li.append(evChips(r.evidence,v.evidence));
  if(lastEntry&&lastEntry.id===e.id)li.append(h("div",{cls:"lat",text:"Zapisano i oceniono w "+lastEntry.ms+" ms (zmierzone w tej przeglądarce)."}));b.append(li);});}
function paintEntries(){var v=views.K,k=v&&v.case;if(!v)return;into("elist",renderEntries,v);
 if(k&&k.id!==formCase){formCase=k.id;el($("fGlu"),"mgdl").value=k.scenario==="dka"?270:48;dxFill();}
 var can=!!(k&&k.progress.open)&&online.K&&!busy&&!auto;Array.prototype.forEach.call(document.querySelectorAll("#entries form button:not([type=button])"),function(b){b.disabled=!can;});}
$("sensorBtn").onclick=function(){var v=views.K;if(!v||!v.case)return;doStep("K","sensor",{down:!(v.case.sensor&&v.case.sensor.lost)});};
function frame(){draw();drawNet();drawFlow();drawMap();narrate();requestAnimationFrame(frame);}
function wait(ms){return new Promise(function(r){setTimeout(r,ms);});}
function autopilot(){if(auto){auto=false;release();nextPick=null;paint();return;}auto=true;approved=null;paint();var first=true;
 (function loop(){if(!auto)return;Promise.all(ALL.concat(["M"]).map(fetchView)).then(paint).then(function(){var ev=views.E;var k=ev&&ev.case;
  // "Odtwórz" is the one main button: with no case, or after a finished one, it starts the chosen variant itself.
  var fresh=first;first=false;
  if(!k||(fresh&&!k.progress.open)){var ch=chosen();return start(ch.sc,ch.v).then(function(){auto=true;paint();return wait(900).then(loop);});}
  if(!k.progress.open){auto=false;paint();return;}
  var nx=function(r){return views[r]&&views[r].case&&views[r].case.next?views[r].case.next:[];};var en=nx("E"),kn=nx("K"),mn=nx("M"),pick=null;
  var kc=views.K&&views.K.case,has=function(t){return !!(kc&&kc.entries&&kc.entries.some(function(e){return e.type===t;}));};
  var lastContact=kc&&kc.clinic&&kc.clinic.contact.length?kc.clinic.contact[kc.clinic.contact.length-1].result:null;
  // The autopilot leaves the first visit to its point unanswered, so the supervisor's escalation is shown too.
  var ok=function(r,s){var p=s.split(":");if(r!=="Q"||p[0]!=="take")return p[0]!=="decline";var t=views.Q.case.net.mine.filter(function(x){return x.id===p[1];})[0];return !t||t.attempt>1;};
  if(k.linkDown&&k.progress.failed)pick=["K","link",{down:false}];
  else if(en.indexOf("resend")>=0)pick=["E","resend"];
  else if(kn.indexOf("resend")>=0)pick=["K","resend"];
  // While the patient is on the way, someone confirms the alarm with a glucometer; the clinic system rates the entry.
  else if(kc&&kc.sensor&&kc.sensor.detected&&!has("glucose")&&!(k.sor&&k.sor.arrived))pick=["K","entry",{entry:{type:"glucose",mgdl:kc.scenario==="dka"?270:48,minutesAgo:0}}];
  // The crew: it reaches the school a trip after the alarm, records its findings, and decides the way its criteria point.
  else if(mn.length&&mn[0]==="scene"&&!(kc&&kc.sensor&&kc.sensor.detected&&Date.now()+offset-kc.sensor.detected.at>=TRIP))pick=null;
  else if(mn.length&&mn[0]!=="resend")pick=["M",mn[0],mn[0]==="zrmAssess"?{findings:views.M.case.demoFindings}:mn[0]==="zrmDecide"?{result:views.M.case.zrm.criteria.pointsTo}:null];
  else if(mn.indexOf("resend")>=0)pick=["M","resend"];
  // The SOR doctor decides the way the criteria point; for ketoacidosis the classification of the labs is the basis.
  // Nobody safe at home: the hospital calls the family once, as the variant says; with nobody reached the show stops there.
  else if(en[0]==="guardian"){if(k.sor.guardian&&k.sor.guardian.last){auto=false;release();nextPick=null;paint();return;}pick=["E","guardian",{result:ev.demoGuardian||"ok"}];}
  else if(en[0]==="decide")pick=["E","decide",{result:k.sor.criteria&&k.sor.criteria.pointsTo?k.sor.criteria.pointsTo:k.sor.classification&&k.sor.classification.dka?"admit":"discharge"}];
  else if(en[0]==="observe")pick=["E","observe",{findings:ev.demoFindings}];
  // The ride to the SOR: a trip after the alarm (parents) or half a trip after the crew decided to transport.
  else if(en[0]==="arrive"&&!(function(){var z=views.M&&views.M.case&&views.M.case.zrm;if(z&&z.decided)return Date.now()+offset-z.decided>=TRIP/2;var s=views.K&&views.K.case&&views.K.case.sensor;return s&&s.detected&&Date.now()+offset-s.detected.at>=TRIP;})())pick=null;
  else if(en.length&&!(en[0]==="triage"&&k.progress.pending))pick=["E",en[0]];
  // Back home, the family enters a meal; the system describes it in exchanges, with no insulin dose.
  else if(lastContact==="ok"&&!has("meal"))pick=["K","entry",{entry:{type:"meal",name:"Obiad w domu (przykład)",carbsG:60,fiberG:6,proteinG:25,fatG:15}}];
  else{var order=[["K",kn],["N",nx("N")],["Z",nx("Z")],["W",nx("W")],["Q",nx("Q")]];
   for(var i=0;i<order.length&&!pick;i++){var r=order[i][0];var c=order[i][1].filter(function(s){return ok(r,s);})[0];if(c){var p=c.split(":");pick=[r,p[0],p[1]?{task:p[1]}:null];}}}
  if(!pick||(mode==="live"&&reading()))return wait(500).then(loop);
  // The page does not scroll by itself: the narrator says where the action is, and the person scrolls when they choose.
  // Step by step: say what comes next and wait for “Dalej”. The state is read again afterwards, and the step is taken
  // only if it is still the one that was shown, so a pause never sends a step that no longer fits.
  var pk=pick[0]+"|"+pick[1]+"|"+JSON.stringify(pick[2]||null);
  if(mode==="step"&&approved!==pk){nextPick={sys:pick[0],full:pick[1]+(pick[2]&&pick[2].task?":"+pick[2].task:""),text:describe(pick),entry:pick[1]==="entry"?pick[2].entry.type:null};
   return new Promise(function(res){goOn=res;paint();}).then(function(){nextPick=null;if(auto)approved=pk;paint();return loop();});}
  approved=null;nextPick=null;
  busy=true;paint();var t0=performance.now();var b={step:pick[1],version:k.version,role:pick[0]};if(pick[1]==="assess")b.labs=ev.demoLabs;if(pick[1]==="contact")b.result="ok";if(pick[2])for(var x in pick[2])b[x]=pick[2][x];
  return api(pick[0],"/api/loop/step",b).then(function(r){lat.step=Math.round(performance.now()-t0);if(r.ok&&pick[1]==="entry")return r.json().then(function(j){if(j.case&&j.case.entries&&j.case.entries[0])lastEntry={id:j.case.entries[0].id,ms:lat.step};});}).catch(function(){}).then(function(){busy=false;return wait(1300).then(loop);});});})();}
$("newHypo").onclick=function(){$("barMore").open=false;start("hypo");};$("newDka").onclick=function(){$("barMore").open=false;start("dka");};$("newVariant").onclick=function(){$("barMore").open=false;var ch=chosen();start(ch.sc,ch.v);};$("auto").onclick=autopilot;
document.addEventListener("click",function(e){var m=$("barMore");if(m.open&&!m.contains(e.target))m.open=false;});document.addEventListener("keydown",function(e){var m=$("barMore");if(e.key==="Escape"&&m.open){m.open=false;m.querySelector("summary").focus();}});
$("link").onclick=function(){var s=ONLY||"K";var v=views[s];if(!v||!v.case)return;doStep(s,"link",{down:!v.case.linkDown});};
poll();setInterval(function(){if(!busy&&!document.hidden)poll();},800);
// ?start=1: a new hypoglycaemia case, played by the autopilot at once.
if(!ONLY&&new URL(location.href).searchParams.get("start")==="1"){start("hypo").then(function(){if(!auto)autopilot();});}if(!reduced.matches)requestAnimationFrame(frame);
})();
</script>
</body></html>`;
