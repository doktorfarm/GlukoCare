// The page /pulpit: the same clinic ⇄ SOR case as /przychodnia-sor, shown as four desktop dashboards in a light theme,
// one per role: the clinic (view K), the emergency department (E), the ambulance crew (M, read-only) and the child of the
// case (C, read-only and deliberately simple). Each dashboard asks the server with its own view header, so each shows
// only what that role may see (worker/index.js decides). Large numbers first, details below; nothing scrolls by itself
// and every card keeps its size while the case changes. Fictional data only; no doses, nothing leaves the demo.
// ?rola=poradnia|sor|zrm|pacjent opens one dashboard; ?start=1 shows a "Zacznij pokaz" card; the case starts and plays only after that button.
// The script avoids backticks and dollar-brace so it can live in this template literal unchanged.

import { READER_SVG, READER_CSS } from "./reader-art.mjs";
import { mapArt, MAP_ART_CSS } from "./map-art.mjs";
import { DISTRICT } from "./district.mjs";
import { yearsPl } from "./care-loop.mjs";
import { siteNav, NAV_WORKER, SITE_NAV_CSS } from "./site-nav.mjs";
import { READ_TIME_JS } from "./read-time.mjs";
import { ASSISTANT_KB, answerFor } from "./assistant.mjs";
import { EARLY_LOGIC } from "./early-alarm.mjs";
import { SOUND_CONTROLS, SOUND_CSS, SOUND_LOGIC } from "./alert-sound.mjs";

const AI_KB = JSON.stringify(ASSISTANT_KB);
const AI_ANSWER = answerFor.toString();

export const DESK_SCRIPT_MARK = "<script>\n/* desk */";

export const DESK_PAGE = String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GlukoCare • Pokaz: jedna sprawa, wszystkie role</title>
<style>${READER_CSS}
${SOUND_CSS}
.sfera{--sf:var(--ok);--sf2:var(--ok2);border-color:color-mix(in srgb,var(--sf) 45%,transparent)}.sfera[data-tone="watch"]{--sf:var(--warn);--sf2:var(--warn2)}.sfera[data-tone="alarm"]{--sf:var(--bad);--sf2:var(--bad2);background:linear-gradient(120deg,var(--bad2),var(--card) 60%)}.sfera[data-tone="sensor"]{--sf:var(--muted);--sf2:rgba(140,160,200,.14)}
.sfrow{display:flex;flex-wrap:wrap;align-items:center;gap:16px 22px}.sforb{flex:none;width:76px;height:76px;border-radius:50%;position:relative;background:radial-gradient(circle at 35% 30%,#fff 0,color-mix(in srgb,var(--sf) 55%,#fff) 30%,var(--sf) 70%,color-mix(in srgb,var(--sf) 60%,#000) 100%);box-shadow:0 0 0 6px var(--sf2),0 0 34px color-mix(in srgb,var(--sf) 55%,transparent);transition:background .5s,box-shadow .5s}
.sforb i{position:absolute;inset:-6px;border-radius:50%;border:2px solid var(--sf);opacity:0}.sfera[data-tone="alarm"] .sforb i{animation:sfring 1.2s ease-out infinite}.sfera[data-tone="watch"] .sforb i{animation:sfring 2.4s ease-out infinite}@keyframes sfring{0%{transform:scale(1);opacity:.8}100%{transform:scale(1.5);opacity:0}}
.sftxt{flex:1 1 320px;min-width:0}.sftxt h2{margin:0 0 4px}.sft{margin:0;font-size:1.35rem;font-weight:780;color:var(--sf);line-height:1.2}.sfd{margin:4px 0 0;color:var(--text);line-height:1.45}
.sfscale{flex:1 1 100%;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;list-style:none;margin:0;padding:0}.sfscale li{border-radius:10px;padding:7px 9px;background:rgba(140,170,255,.07);border:1px solid var(--line);font-size:.8125rem;font-weight:700;color:var(--muted)}.sfscale small{display:block;font-weight:600;font-size:.75rem}
.sfera[data-level="calm"] .sfscale [data-l="calm"],.sfera[data-level="watch"] .sfscale [data-l="watch"],.sfera[data-level="alarm"] .sfscale [data-l="alarm"],.sfera[data-level="low"] .sfscale [data-l="low"]{background:var(--sf2);border-color:var(--sf);color:var(--text)}
.sfmore{margin-top:10px}.sfmore summary{cursor:pointer;font-size:.8125rem;color:var(--muted);font-weight:700}.sfmore .snd{margin-top:8px}
@media(max-width:700px){.sfscale{grid-template-columns:repeat(2,minmax(0,1fr))}.sforb{width:48px;height:48px;align-self:flex-start}.sftxt{flex:1 1 0}.sft{font-size:1.15rem}}
@media(prefers-reduced-motion:reduce){.sforb i{animation:none!important}}
${SITE_NAV_CSS}
${MAP_ART_CSS}

:root{color-scheme:dark;--bg:#040814;--card:rgba(16,26,52,.66);--text:#e8eefc;--muted:#8d9bbd;--line:rgba(140,170,255,.14);--blue:#4d8dff;--blue2:rgba(77,141,255,.16);--ok:#34d399;--ok2:rgba(52,211,153,.14);--warn:#fbbf24;--warn2:rgba(251,191,36,.14);--bad:#fb7185;--bad2:rgba(251,113,133,.16);--k:#2dd4bf;--e:#fb7185;--m:#fb923c;--c:#a78bfa;--glow:0 0 0 1px rgba(120,160,255,.10),0 10px 40px rgba(20,60,200,.18)}
*{box-sizing:border-box}html{background:var(--bg)}
body{margin:0;min-height:100dvh;color:var(--text);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;font-size:15px;
 background:radial-gradient(1200px 600px at 50% -10%,rgba(40,90,255,.22),transparent 60%),radial-gradient(900px 500px at 100% 30%,rgba(140,80,255,.10),transparent 60%),
 linear-gradient(rgba(120,150,255,.035) 1px,transparent 1px) 0 0/40px 40px,linear-gradient(90deg,rgba(120,150,255,.035) 1px,transparent 1px) 0 0/40px 40px,var(--bg)}
a{color:#8fb4ff}button{font:inherit;font-weight:700;border:0;border-radius:12px;padding:10px 16px;min-height:42px;cursor:pointer;background:linear-gradient(180deg,#4d8dff,#2f62e6);color:#fff;box-shadow:0 0 24px rgba(77,141,255,.45)}
button.ghost{background:rgba(255,255,255,.04);color:var(--text);border:1px solid var(--line);box-shadow:none}button:disabled{opacity:.4;cursor:default}
button:focus-visible,a:focus-visible{outline:3px solid #93b4ff;outline-offset:2px}
.top{position:relative;z-index:6;background:rgba(4,8,20,.78);border-bottom:1px solid var(--line)}
.pop{position:fixed;inset:0;z-index:80;display:grid;place-items:center;box-sizing:border-box;padding:20px;background:rgba(2,4,12,.35);pointer-events:none}.pop[hidden]{display:none}
.popc{pointer-events:auto;box-sizing:border-box;width:min(560px,100%);max-height:calc(100dvh - 40px);overflow:auto;background:#0d1326;border:1px solid rgba(124,141,181,.45);border-radius:20px;padding:22px 24px 18px;box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 0 1px rgba(77,141,255,.15);animation:popin .25s ease-out}
.popc h2{margin:4px 0 8px;font-size:1.35rem;line-height:1.25}.popc p{margin:0 0 10px;line-height:1.45}.popw{font-size:.78rem;letter-spacing:.12em;text-transform:uppercase;color:#7cc4ff;font-weight:700}
.popy{background:rgba(251,191,36,.08);border-left:3px solid #fbbf24;padding:8px 12px;border-radius:8px}.popd{color:var(--muted);font-size:.88rem}
.popb{height:4px;border-radius:2px;background:rgba(255,255,255,.08);overflow:hidden;margin:6px 0 14px}@media(max-width:600px){.pop{padding:12px}.popc{padding:16px 16px 14px;border-radius:16px;max-height:calc(100dvh - 24px)}.popc h2{font-size:1.12rem}.popc p{font-size:.92rem}}
/* The window of a step on a phone does not cover the dashboard: upright it is a sheet at the bottom, held sideways a
   panel on the right, so the case moving underneath (pipe, stage strip, who leads) stays in view. */
@media(max-width:600px) and (min-height:501px){.pop{place-items:end center;padding:0 8px 8px;background:linear-gradient(to top,rgba(2,4,12,.55),rgba(2,4,12,0) 60%)}.popc{max-height:56dvh;border-radius:20px 20px 16px 16px}}
@media(max-height:500px){.pop{place-items:center end;padding:64px 8px 8px;background:linear-gradient(to left,rgba(2,4,12,.55),rgba(2,4,12,0) 60%)}.popc{width:min(440px,52vw);max-height:calc(100dvh - 72px);padding:14px 16px 12px}}@media(max-width:600px),(max-height:500px){#popOk{position:sticky;bottom:0;width:100%;box-shadow:0 -14px 14px #0d1326,0 12px 0 #0d1326}}.popb i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#4d8dff,#a78bfa);transform-origin:left}
@keyframes popin{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}@keyframes popt{from{transform:scaleX(1)}to{transform:scaleX(0)}}
.stick{position:sticky;top:56px;z-index:5;background:rgba(4,8,20,.92);backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
#next{flex:0 0 auto}
.bar{max-width:1480px;margin:0 auto;display:flex;align-items:center;gap:14px;padding:10px 24px;flex-wrap:wrap}
.logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:1.1rem;letter-spacing:-.01em;white-space:nowrap}.logo i{width:30px;height:30px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#bfe0ff,#4d8dff 45%,#1a2f8a 75%);box-shadow:0 0 18px #4d8dff;display:inline-block}
.logo small{font-weight:500;color:var(--muted);font-size:.8rem}
.tabs{display:flex;gap:4px;background:rgba(255,255,255,.03);border:1px solid var(--line);border-radius:14px;padding:4px}
.tabs button{background:transparent;color:var(--muted);min-height:38px;padding:8px 16px;border-radius:10px;display:flex;gap:8px;align-items:center;box-shadow:none}
.tabs button i{width:9px;height:9px;border-radius:50%;background:var(--r);box-shadow:0 0 10px var(--r)}.tabs button[aria-selected="true"]{background:rgba(77,141,255,.16);color:#fff;box-shadow:inset 0 0 0 1px rgba(120,160,255,.35)}
.tabs [data-r="S"]{--r:#7cc4ff}.tabs [data-r="K"]{--r:var(--k)}.tabs [data-r="E"]{--r:var(--e)}.tabs [data-r="M"]{--r:var(--m)}.tabs [data-r="C"]{--r:var(--c)}.tabs [data-r="X"]{--r:#fbbf24}
#auto{min-width:196px}.lead{min-width:230px;text-align:right}.sp{flex:1}.ctl{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.ctl a{font-size:.875rem;font-weight:600;text-decoration:none}.vsel{display:flex;gap:6px;align-items:center;font-size:.875rem;color:#cbd5e1}.vsel select{min-height:40px;max-width:260px;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#e2e8f0;padding:6px 8px;font:inherit}
.flow{max-width:1480px;margin:0 auto;padding:6px 24px 10px;display:flex;gap:12px;align-items:center}
.steps{flex:1;min-height:31px;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;list-style:none;margin:0;padding:0}
.steps li{font-size:.75rem;line-height:1.25;color:var(--muted);padding:5px 8px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid var(--line);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;min-height:calc(2.5em + 12px);overflow-wrap:anywhere}
.steps li[data-skip="1"]{opacity:.45;text-decoration:line-through;text-decoration-color:rgba(255,255,255,.35)}.steps li[data-done="1"]{background:var(--ok2);border-color:rgba(52,211,153,.45);color:#a7f3d0;font-weight:650}.steps li[data-now="1"]{background:var(--blue2);border-color:#4d8dff;color:#dbe7ff;font-weight:700;box-shadow:0 0 16px rgba(77,141,255,.45)}
.lead{font-size:.8125rem;color:var(--muted);white-space:nowrap}.lead b{padding:3px 10px;border-radius:999px;color:#04131a;background:var(--k);box-shadow:0 0 14px var(--k)}.lead b[data-o="E"]{background:var(--e);box-shadow:0 0 14px var(--e)}
main{max-width:1480px;margin:0 auto;padding:14px 24px 40px;min-height:calc(100vh - 170px)}
.dash{display:none}.dash[data-on="1"]{display:block}
.dhead{display:flex;align-items:flex-end;gap:16px;margin:4px 0 14px;flex-wrap:wrap}.dhead h1{margin:0;font-size:1.6rem;letter-spacing:-.02em}.dhead p{margin:2px 0 0;color:var(--muted);font-size:.9rem}
.dhead .acts{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;min-height:42px}
.who{text-shadow:0 0 12px var(--r);display:inline-flex;align-items:center;gap:8px;font-size:.75rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--r)}.who i{width:10px;height:10px;border-radius:50%;background:var(--r)}
.dash[data-r="S"]{--r:#7cc4ff}.dash[data-r="K"]{--r:var(--k)}.dash[data-r="E"]{--r:var(--e)}.dash[data-r="M"]{--r:var(--m)}.dash[data-r="C"]{--r:var(--c)}.dash[data-r="X"]{--r:#fbbf24}
.grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px}
.card{background:linear-gradient(180deg,rgba(24,38,76,.72),rgba(12,20,42,.72));border-radius:20px;padding:18px 20px;box-shadow:var(--glow);border:1px solid var(--line);min-width:0;backdrop-filter:blur(6px)}
.card h2{margin:0 0 10px;font-size:.8125rem;font-weight:700;color:var(--muted);display:flex;align-items:center;gap:8px}.card h2 .ico{width:28px;height:28px;border-radius:9px;background:rgba(77,141,255,.14);color:#9cc0ff;box-shadow:inset 0 0 0 1px rgba(120,160,255,.25);display:grid;place-items:center;font-size:.9rem}
.s3{grid-column:span 3}.s4{grid-column:span 4}.s5{grid-column:span 5}.s6{grid-column:span 6}.s7{grid-column:span 7}.s8{grid-column:span 8}.s12{grid-column:span 12}
@media(max-width:1100px){.s3{grid-column:span 6}.s4,.s5,.s7,.s8{grid-column:span 12}.s6{grid-column:span 12}}
.kpi{min-height:168px;display:flex;flex-direction:column}.kpi .num{font-size:3rem;font-weight:780;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums}.kpi .num small{font-size:.95rem;font-weight:600;color:var(--muted);margin-left:6px;letter-spacing:0}
.kpi .num.txt{font-size:1.45rem;line-height:1.2;letter-spacing:-.01em}.kpi .sub{margin-top:auto;padding-top:10px;font-size:.8125rem;color:var(--muted);line-height:1.4}
.chip{display:inline-block;padding:4px 10px;border-radius:999px;font-size:.75rem;font-weight:700;background:rgba(255,255,255,.06);color:#c3cde6}.chip.ok{background:var(--ok2);color:var(--ok)}.chip.warn{background:var(--warn2);color:var(--warn)}.chip.bad{background:var(--bad2);color:var(--bad)}.chip.blue{background:var(--blue2);color:#a9c6ff}
.stale{text-decoration:line-through 3px #fb7185;color:#64748b}
.chart{width:100%;height:auto;display:block}.chart text{fill:#6f7fa6;font-size:11px}.chart .ln{fill:none;stroke:#6aa8ff;stroke-width:3;stroke-linejoin:round;stroke-linecap:round;filter:drop-shadow(0 0 6px #4d8dff)}.chart .area{fill:url(#ga)}.chart .dot{fill:#bfe0ff;stroke:#4d8dff;stroke-width:4;filter:drop-shadow(0 0 8px #4d8dff)}
.chart .det{stroke:var(--bad);stroke-width:2;stroke-dasharray:4 4}.chart .grid line{stroke:#eef1f6}
.list{list-style:none;margin:0;padding:0;display:grid;gap:8px}.list li{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid var(--line);font-size:.875rem;line-height:1.35}
.list li small{grid-column:1/-1;color:var(--muted);font-size:.78rem}.list .empty{display:block;color:var(--muted);background:transparent;border:1px dashed var(--line);text-align:center}
.recs li{grid-template-columns:auto 1fr}.recs li small{display:block;margin-top:4px}.hist{max-height:540px;overflow:auto}.recs li .chip{align-self:start}
.tir{display:flex;height:12px;border-radius:6px;overflow:hidden;margin-top:12px;background:rgba(255,255,255,.06)}.tir span{display:block;height:100%}
.crit{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px;font-size:.875rem}.crit li{padding-left:24px;position:relative}.crit li::before{content:"○";position:absolute;left:4px;color:#64748b}.crit li[data-met="1"]::before{content:"●";color:var(--ok)}
.map{width:100%;height:auto;display:block;border-radius:14px;background:#070d1f}
.m-park{fill:rgba(52,211,153,.10)}.m-blk{fill:rgba(120,150,255,.07)}.m-av{stroke:rgba(120,160,255,.22);stroke-width:16;stroke-linecap:round;fill:none}.m-st{stroke:rgba(120,160,255,.12);stroke-width:8;stroke-linecap:round;fill:none}.m-rail{stroke:rgba(160,180,220,.3);stroke-width:3;stroke-dasharray:14 8;fill:none}
.pl circle{stroke:#040814;stroke-width:3;filter:drop-shadow(0 0 8px currentColor)}.pl text{fill:#cfd9f2;font-size:15px;font-weight:650;text-anchor:middle;paint-order:stroke;stroke:#070d1f;stroke-width:5px}
.pl .minor{font-size:12px;font-weight:500;fill:#7d8bb0}.route{fill:none;stroke:#fb923c;stroke-width:6;stroke-dasharray:2 12;stroke-linecap:round;filter:drop-shadow(0 0 6px #fb923c);animation:dash 1s linear infinite}@keyframes dash{to{stroke-dashoffset:-28}}.veh rect{fill:#ea580c}.veh text{fill:#fff;font-size:13px;font-weight:800;text-anchor:middle}
.pat circle{fill:var(--c);stroke:#040814;stroke-width:4}.pat text{fill:#fff;font-size:14px;font-weight:800;text-anchor:middle}.pat .ring{fill:none;stroke:var(--bad);stroke-width:4;animation:ring 1.4s infinite}
@keyframes ring{from{r:16;opacity:1}to{r:44;opacity:0}}
.gk rect{stroke:#040814;stroke-width:2}.gk text{font-size:12px;font-weight:800;fill:#fff;text-anchor:middle}.gk[data-s="ok"] rect{fill:#059669}.gk[data-s="soon"] rect{fill:#d97706}.gk[data-s="expired"] rect{fill:var(--bad)}
.flowsvg{width:100%;height:auto;display:block}
.src rect,.out rect{fill:rgba(16,28,60,.85);stroke:rgba(120,160,255,.28);stroke-width:1.2}.src[data-on="1"] rect,.out[data-on="1"] rect{stroke:var(--fc,#4d8dff);filter:drop-shadow(0 0 10px var(--fc,#4d8dff))}
.src text,.out text{fill:#e8eefc}.src .t2,.out .t2{fill:#8d9bbd;font-size:13px}.src .t1{font-size:15px;font-weight:700}.src .v{font-size:20px;font-weight:800;text-anchor:end}.out .t1{font-size:13px;font-weight:800;letter-spacing:.08em}.out .v{font-size:26px;font-weight:800}
.fl{fill:none;stroke:rgba(120,160,255,.13);stroke-width:2}.fl[data-on="1"]{stroke:var(--fc,#4d8dff);stroke-width:2.5;stroke-dasharray:6 10;animation:dash 1.2s linear infinite;filter:drop-shadow(0 0 5px var(--fc,#4d8dff))}
.pk{fill:#fff;filter:drop-shadow(0 0 6px #9cc0ff)}
.core .r1{fill:none;stroke:#6aa8ff;stroke-width:2;opacity:.75;transform-origin:700px 230px;animation:spin 14s linear infinite}.core .r2{fill:none;stroke:#a78bfa;stroke-width:1.5;opacity:.6;transform-origin:700px 230px;animation:spin 9s linear infinite reverse}
.core .r3{fill:none;stroke:#7cc4ff;stroke-width:1;opacity:.45;stroke-dasharray:2 6;transform-origin:700px 230px;animation:spin 30s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}.core text{text-anchor:middle;fill:#fff}.core .ct{font-size:22px;font-weight:800;letter-spacing:-.01em}.core .cs{font-size:12px;fill:#a9c6ff}
.core .pulse{fill:url(#coreG);transform-origin:700px 230px;animation:breathe 3s ease-in-out infinite}@keyframes breathe{50%{transform:scale(1.06);opacity:.85}}
.colh{fill:#6f7fa6;font-size:12px;font-weight:800;letter-spacing:.14em}
.net{width:100%;height:auto;display:block}.ed{fill:none;stroke:rgba(140,170,255,.12);stroke-width:1.5}.ed[data-s="ok"]{stroke:#34d399}.ed[data-s="go"]{stroke:#4d8dff}.ed[data-s="wait"]{stroke:#fbbf24}.ed[data-s="bad"]{stroke:#fb7185}
.ed[data-s]{stroke-width:2.5;filter:drop-shadow(0 0 5px currentColor);opacity:.9}.ed[data-s="go"],.ed[data-s="wait"]{stroke-dasharray:5 8;animation:dash 1.2s linear infinite}
.nd circle{stroke:#040814;stroke-width:2}.nd .halo{opacity:.18;stroke:none}.nd text{fill:#cfd9f2;font-size:13px;font-weight:600;text-anchor:middle;paint-order:stroke;stroke:#060b1a;stroke-width:4px}.nd .big{font-size:15px;font-weight:800;fill:#fff}
.legend{display:flex;gap:14px;flex-wrap:wrap;font-size:.75rem;color:var(--muted);margin-top:8px}.legend i{display:inline-block;width:18px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle}
.hist li{grid-template-columns:auto auto 1fr}.hist time{color:var(--muted);font-variant-numeric:tabular-nums;font-size:.78rem}
.wk{font-size:.7rem;font-weight:800;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.07)}.wK{color:var(--k)}.wE{color:var(--e)}.wQ,.wZ,.wW,.wN{color:#9cc0ff}
.star{fill:#cfe0ff;animation:tw 4s ease-in-out infinite}@keyframes tw{0%,100%{opacity:.15}50%{opacity:.85}}
.core .rip{fill:none;stroke:#7cb4ff;stroke-width:2;transform-box:fill-box;transform-origin:center;animation:rip 3.6s cubic-bezier(.2,.6,.3,1) infinite;opacity:0}
@keyframes rip{0%{transform:scale(.55);opacity:.7}100%{transform:scale(1.7);opacity:0}}
.core .orb{fill:none;stroke:rgba(140,190,255,.16);stroke-width:1}.core .sd{fill:#dbe9ff;filter:drop-shadow(0 0 4px #6aa8ff)}
.core .shell{fill:url(#shellG);stroke:rgba(170,210,255,.55);stroke-width:1.5}.core[data-alarm="1"] .rip{stroke:#fb7185}.core[data-alarm="1"] .shell{stroke:rgba(251,113,133,.7)}
.pk{filter:drop-shadow(0 0 6px currentColor)}.pkt{opacity:.45}
.nd .halo{transform-box:fill-box;transform-origin:center;animation:breathe2 3.2s ease-in-out infinite}@keyframes breathe2{50%{transform:scale(1.18);opacity:.28}}
.nd[data-hot="1"] .core2{animation:hot 1.6s ease-in-out infinite}@keyframes hot{50%{filter:drop-shadow(0 0 18px currentColor) brightness(1.3)}}
.ep{fill:#fff;filter:drop-shadow(0 0 5px currentColor)}
.num,.kpi .num.txt{transition:text-shadow .6s}.bump{animation:bump 1.1s ease-out}@keyframes bump{0%{text-shadow:0 0 0 transparent}20%{text-shadow:0 0 22px #8fb4ff,0 0 4px #fff}100%{text-shadow:0 0 0 transparent}}
.dash .card.kpi.bumpc{animation:cardglow 1.1s ease-out}@keyframes cardglow{20%{box-shadow:0 0 0 1px rgba(140,180,255,.5),0 0 36px rgba(77,141,255,.45)}}
.dash[data-on="1"]{animation:enter .5s cubic-bezier(.2,.7,.2,1)}@keyframes enter{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.dash[data-on="1"] .card{animation:enter .55s cubic-bezier(.2,.7,.2,1) backwards}.dash[data-on="1"] .card:nth-child(2){animation-delay:.04s}.dash[data-on="1"] .card:nth-child(3){animation-delay:.08s}.dash[data-on="1"] .card:nth-child(4){animation-delay:.12s}.dash[data-on="1"] .card:nth-child(n+5){animation-delay:.16s}
.chart .dotr{fill:none;stroke:#8fc1ff;stroke-width:2;transform-box:fill-box;transform-origin:center;animation:rip 2s ease-out infinite}
.veh{filter:drop-shadow(0 0 10px #fb923c)}
.pcard{position:relative;z-index:0}.ring2{position:relative}.ring2::before{content:"";position:absolute;inset:-26px;border-radius:50%;background:conic-gradient(from 0deg,transparent 0 55%,var(--pc,#334155) 75%,transparent 95%);filter:blur(8px);opacity:.75;animation:spin 5s linear infinite;z-index:-1}
.ring2::after{content:"";position:absolute;inset:-14px;border-radius:50%;border:2px solid var(--pc,#334155);opacity:0;animation:rip 2.8s ease-out infinite}
.hist{display:grid;grid-template-columns:1fr 1fr;max-height:330px}@media(max-width:1100px){.hist{grid-template-columns:1fr}}
.fun{width:100%;height:auto;display:block}.fun .fw{fill:url(#funG);stroke:rgba(140,180,255,.35);stroke-width:1.2}.fun .slot{fill:rgba(255,255,255,.04);stroke:rgba(140,170,255,.18)}
.fun .cell circle{stroke:#040814;stroke-width:2}.fun .cell text{fill:#04101f;font-size:13px;font-weight:800;text-anchor:middle}.fun .cell.pop{transform-box:fill-box;transform-origin:center;animation:pop .7s cubic-bezier(.3,1.6,.5,1)}
@keyframes pop{0%{transform:scale(0);opacity:0}100%{transform:scale(1);opacity:1}}.fun .fall{filter:drop-shadow(0 0 6px currentColor)}.fun .al{fill:none;stroke:#fb7185;stroke-width:3;transform-box:fill-box;transform-origin:center;animation:rip 1.6s ease-out infinite}
.fun .ftxt{fill:#8d9bbd;font-size:13px;text-anchor:middle}.fun .fbig{fill:#fff;font-size:30px;font-weight:800;text-anchor:middle}
.cube{animation:float 4.5s ease-in-out infinite}@keyframes float{50%{transform:translateY(-7px)}}.cube .ft{fill:url(#cTop)}.cube .fl2{fill:url(#cLeft)}.cube .fr{fill:url(#cRight)}.cube .edge{fill:none;stroke:rgba(210,225,255,.75);stroke-width:1.2;stroke-linejoin:round}
.core[data-alarm="1"] .cube .ft{fill:url(#cTopA)}.plat{fill:none;stroke:rgba(120,170,255,.35);stroke-width:1.2}.plat0{fill:url(#platG);stroke:rgba(150,190,255,.6)}
.beamc{fill:url(#beamG);mix-blend-mode:screen}.core .sat text{text-anchor:start;fill:#dbe7ff;font-size:13px;font-weight:700}.sat circle{fill:#9cc7ff;filter:drop-shadow(0 0 6px #6aa8ff)}.sat rect{fill:rgba(12,22,50,.85);stroke:rgba(140,180,255,.35)}
.core .rip2{fill:none;stroke:#7cb4ff;stroke-width:1.5;transform-box:fill-box;transform-origin:center;animation:rip 3.6s cubic-bezier(.2,.6,.3,1) infinite;opacity:0}.core[data-alarm="1"] .rip2{stroke:#fb7185}
main{position:relative;overflow-x:clip}main::before{content:"";position:absolute;left:50%;top:-40px;width:900px;height:520px;margin-left:-450px;pointer-events:none;background:radial-gradient(closest-side,rgba(90,130,255,.30),transparent 75%);clip-path:polygon(42% 0,58% 0,100% 100%,0 100%);opacity:0;z-index:0}
main.beam::before{animation:beam 1.2s ease-out}@keyframes beam{0%{opacity:0}25%{opacity:1}100%{opacity:0}}
.dash[data-on="1"] .card{animation:enter3d .7s cubic-bezier(.2,.7,.2,1) backwards}@keyframes enter3d{from{opacity:0;transform:perspective(900px) rotateX(14deg) translateY(26px) scale(.97)}to{opacity:1;transform:none}}
.dhead h1 .w{display:inline-block;animation:word .7s cubic-bezier(.2,.7,.2,1) backwards}@keyframes word{from{opacity:0;transform:translateY(14px);filter:blur(6px)}to{opacity:1;transform:none;filter:none}}
.desk{padding:6px 0 0;background:radial-gradient(1100px 260px at 50% 100%,rgba(120,150,220,.10),transparent 70%)}
.desk .lcd{position:relative;max-width:1360px;margin:0 auto;padding:20px 20px 0;border-radius:20px 20px 6px 6px;background:linear-gradient(180deg,#2b2f37 0,#17191e 7%,#0e0f12 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 1px 0 0 rgba(255,255,255,.06),inset -1px 0 0 rgba(255,255,255,.04),0 2px 0 #050608,0 40px 70px -20px rgba(0,0,0,.75)}
.desk .scr{position:relative;border-radius:5px;padding:18px 20px 22px;background:#040814;box-shadow:0 0 0 2px #000,0 0 0 3px #22252b,inset 0 0 60px rgba(0,0,0,.55)}
.dash[data-on="1"] .desk .lcd{animation:swing 1s cubic-bezier(.2,.7,.2,1) backwards;transform-origin:50% 100%}@keyframes swing{from{opacity:0;transform:perspective(1800px) rotateY(-16deg) rotateX(8deg) translateY(30px)}to{opacity:1;transform:none}}
.desk .glare{position:absolute;left:20px;right:20px;top:20px;bottom:0;pointer-events:none;border-radius:5px;background:linear-gradient(112deg,rgba(255,255,255,.075) 0%,rgba(255,255,255,.025) 24%,transparent 38%,transparent 78%,rgba(255,255,255,.03) 100%);z-index:4}
.desk .chin{display:flex;align-items:center;justify-content:center;gap:12px;height:40px;color:#596173;font-size:.72rem;letter-spacing:.04em}
.desk .chin .led{position:absolute;right:34px;width:6px;height:6px;border-radius:50%;background:#34d399;box-shadow:0 0 6px #34d399,0 0 14px rgba(52,211,153,.5)}
.desk .lcd>.chin{position:relative}
.desk .stand{display:flex;flex-direction:column;align-items:center;margin-top:-1px}
.desk .neck{display:block;width:150px;height:78px;background:linear-gradient(90deg,#15171b 0,#3b4049 38%,#4a505b 50%,#2a2e35 64%,#121418 100%);clip-path:polygon(22% 0,78% 0,92% 100%,8% 100%)}
.desk .foot{display:block;width:460px;max-width:70%;height:18px;border-radius:6px 6px 50% 50%/6px 6px 100% 100%;background:linear-gradient(180deg,#4a505b,#1c1f24 60%,#0d0e11);box-shadow:0 22px 34px rgba(0,0,0,.65),inset 0 1px 0 rgba(255,255,255,.25)}
@media (max-width:760px){.desk .lcd{padding:8px 8px 0;border-radius:12px}.desk .scr{padding:12px}.desk .glare{left:8px;right:8px;top:8px}.desk .neck{height:40px;width:90px}}
#xPipe{background:radial-gradient(900px 300px at 50% 50%,#0c0a18,#000 70%);border-radius:14px}
#xPipe .pn rect.bx{fill:#0a0a10;stroke:rgba(255,255,255,.09)}#xPipe .pn[data-s="done"] rect.bx{stroke:rgba(150,130,255,.55);filter:none}
#xPipe .pn[data-s="now"] rect.bx{animation:hit 1.8s cubic-bezier(.2,.7,.3,1) infinite}@keyframes hit{0%{stroke:#ff8be0;filter:drop-shadow(0 0 16px #ff5fd2);fill:#1a0f22}55%,100%{stroke:rgba(255,139,224,.35);filter:none;fill:#0a0a10}}
#xPipe .wire{stroke:rgba(170,150,255,.18);stroke-width:1.6}#xPipe .wire[data-s="done"]{stroke:#8b7cff;opacity:.6;filter:drop-shadow(0 0 3px #8b7cff)}#xPipe .wire[data-s="now"]{stroke:rgba(255,139,224,.35)}
#xPipe .comet{fill:#fff;filter:drop-shadow(0 0 6px #ff7ad9) drop-shadow(0 0 14px #c04dff)}#xPipe .comett{fill:#ff7ad9;opacity:.55}
#xPipe .pn .barf{fill:var(--nc)}
#auto[data-on="1"]{position:relative;background:#0b0b14;box-shadow:0 0 22px rgba(192,77,255,.35);isolation:isolate}
#auto[data-on="1"]::before{content:"";position:absolute;inset:-2px;border-radius:14px;padding:2px;background:conic-gradient(from var(--ga,0deg),#ff7ad9,#8b7cff,#4dd0ff,#ffd36e,#ff7ad9);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:ga 2.4s linear infinite;z-index:-1}
@property --ga{syntax:"<angle>";inherits:false;initial-value:0deg}@keyframes ga{to{--ga:360deg}}
.hero{padding:0;overflow:hidden;position:relative}.hero canvas{display:block;width:100%;height:auto;aspect-ratio:1400/340}
.hero .hcap{position:absolute;left:28px;top:22px;max-width:46ch;pointer-events:none}.hero .hcap b{display:block;font-size:1.35rem;letter-spacing:-.01em;line-height:1.25}.hero .hcap span{display:block;color:var(--muted);font-size:.875rem;margin-top:6px;line-height:1.45}
.ring2{overflow:visible}.ring2 .blobs{position:absolute;inset:0;border-radius:50%;overflow:hidden;z-index:0;background:radial-gradient(circle at 50% 55%,#0a1230,#050a1c)}
.ring2 .blobs i{position:absolute;width:75%;height:75%;border-radius:50%;filter:blur(18px);mix-blend-mode:screen;opacity:.85;animation:blob 9s ease-in-out infinite}
.ring2 .blobs i:nth-child(1){left:-5%;top:5%;background:radial-gradient(circle,var(--pc,#64748b),transparent 65%)}.ring2 .blobs i:nth-child(2){right:-8%;top:20%;background:radial-gradient(circle,#7c5cff,transparent 65%);animation-duration:11s;animation-direction:reverse}
.ring2 .blobs i:nth-child(3){left:20%;bottom:-10%;background:radial-gradient(circle,#38bdf8,transparent 65%);animation-duration:13s}
@keyframes blob{0%,100%{transform:translate(0,0) scale(1)}33%{transform:translate(18%,-12%) scale(1.15)}66%{transform:translate(-14%,14%) scale(.9)}}
.ring2>div:last-child{position:relative;z-index:1}.ring2 b{color:#fff;text-shadow:0 2px 18px rgba(0,0,0,.55)}.ring2 small{color:#d6def5!important}
.ring2 .gloss{position:absolute;left:16%;top:9%;width:46%;height:26%;border-radius:50%;background:linear-gradient(180deg,rgba(255,255,255,.35),rgba(255,255,255,0));z-index:1;pointer-events:none}
.ring2{border-width:3px!important;border-color:rgba(230,240,255,.85)!important;animation:wob 6s ease-in-out infinite}@keyframes wob{0%,100%{border-radius:50%}25%{border-radius:48% 52% 51% 49%/52% 48% 52% 48%}50%{border-radius:52% 48% 49% 51%/48% 52% 48% 52%}75%{border-radius:49% 51% 52% 48%/51% 49% 51% 49%}}
.pipe{width:100%;height:auto;display:block}.pn rect.bx{fill:rgba(14,24,52,.92);stroke:rgba(130,160,230,.22);stroke-width:1.2}.pn text{fill:#e8eefc}.pn .pt1{font-size:14px;font-weight:700}.pn .pt2{font-size:12.5px;fill:#8d9bbd}.pn .pv{font-size:24px;font-weight:800}
.pn .bar{fill:rgba(255,255,255,.07)}.pn .barf{fill:var(--nc,#4d8dff);transition:width .9s cubic-bezier(.2,.7,.2,1)}.pn .ix{font-size:11px;font-weight:800;fill:#6f7fa6}
.pn[data-s="done"] rect.bx{stroke:#34d399;filter:drop-shadow(0 0 10px rgba(52,211,153,.55))}.pn[data-s="info"] rect.bx{stroke:var(--nc);filter:drop-shadow(0 0 10px var(--nc))}
.pn[data-s="now"] rect.bx{stroke:#7cb4ff;animation:nowg 1.6s ease-in-out infinite}@keyframes nowg{50%{filter:drop-shadow(0 0 16px #4d8dff);stroke:#bcd6ff}}.pn[data-s="idle"]{opacity:.55}
.pn.flash rect.bx{animation:flash 1.2s ease-out}@keyframes flash{0%{fill:rgba(77,141,255,.45)}100%{fill:rgba(14,24,52,.92)}}
.wire{fill:none;stroke:rgba(130,160,230,.16);stroke-width:2.5}.wire[data-s="done"]{stroke:#34d399;opacity:.75;filter:drop-shadow(0 0 4px #34d399)}.wire[data-s="now"]{stroke:rgba(124,180,255,.45)}
.comet{fill:#fff;filter:drop-shadow(0 0 8px #7cb4ff) drop-shadow(0 0 16px #4d8dff)}.comett{fill:#7cb4ff;opacity:.5}
.banner{padding:14px 18px;border-radius:16px;background:var(--warn2);color:#fde68a;border:1px solid rgba(251,191,36,.3);font-weight:600;margin-bottom:16px}
.sum h2{gap:8px;white-space:nowrap}.sum h2 .chip{overflow:hidden;text-overflow:ellipsis;min-width:0}.sum h2 button{margin-left:auto;flex-shrink:0;min-height:34px;padding:6px 14px;font-size:.85rem}.sum .note{height:3.6em;overflow:auto}.sumtxt{height:190px;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:10px 14px;background:rgba(0,0,0,.18);font-size:.9rem;line-height:1.5}.sumtxt p{margin:0 0 6px}.sumtxt .empty{color:var(--muted)}.sum[data-old="1"] .sumtxt{opacity:.6}
.note{font-size:.78rem;color:var(--muted);line-height:1.45;margin:10px 0 0}
.zmtxt{margin:0 0 12px;font-size:.95rem;line-height:1.4}.zm{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:16px}
.zmscr{background:#01040a;border:1px solid rgba(52,211,153,.22);border-radius:14px;padding:12px 14px;box-shadow:inset 0 0 30px rgba(0,0,0,.6)}
.zmrow{display:grid;grid-template-columns:1.3fr repeat(4,minmax(0,1fr));gap:10px}.zv{min-width:0}.zv span{display:block;font-size:.72rem;font-weight:800;letter-spacing:.04em}.zv span i{font-style:normal;font-weight:600;opacity:.7}
.zv b{display:block;font-size:2.3rem;font-weight:780;line-height:1.05;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.zv small{display:block;font-size:.72rem;color:var(--muted);line-height:1.3}
.zv.glu{color:#fbbf24}.zv.glu b{font-size:2.9rem}.zv.hr{color:#34d399}.zv.sp{color:#7dd3fc}.zv.bp{color:#f0abfc}.zv.rr{color:#fde68a}
.zv[data-old="1"] b{opacity:.45;text-decoration:line-through 2px rgba(255,255,255,.35)}
.ecg{display:block;width:100%;height:56px;margin:8px 0 4px}.ecg path{fill:none;stroke:#34d399;stroke-width:2;vector-effect:non-scaling-stroke}
.zmon[data-stage="transport"] .ecgm{animation:ecg 2.4s linear infinite}@keyframes ecg{from{transform:translateX(0)}to{transform:translateX(-300px)}}
.zmon[data-off="1"] .ecgm{animation:none}.zmon[data-off="1"] .zmscr{border-color:rgba(251,191,36,.5)}
.zmv{display:block;color:var(--muted);font-size:.78rem;line-height:1.4}
.zmtrack{display:flex;flex-direction:column;gap:8px;min-width:0}.zmtrack svg{width:100%;height:auto;max-height:240px;background:rgba(0,0,0,.2);border:1px solid var(--line);border-radius:14px}
.zmtrack .rd{fill:none;stroke:rgba(140,170,255,.16);stroke-width:6;stroke-linecap:round}.zmtrack .leg{fill:none;stroke:#fb923c;stroke-width:6;stroke-dasharray:14 10;stroke-linecap:round}
.zmtrack .pl circle{stroke:#040814;stroke-width:3}.zmtrack .pl text{fill:#e8eefc;font-size:26px;font-weight:700;text-anchor:middle}
.zmtrack .amb rect{fill:#fb923c;stroke:#fff;stroke-width:3}.zmtrack .amb text{fill:#1a0d02;font-size:22px;font-weight:800;text-anchor:middle}
.zmeta{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:center}.zmeta b{display:block;font-size:1.6rem;font-variant-numeric:tabular-nums}.zmeta small{color:var(--muted);font-size:.75rem}
.zmbar{height:8px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden}.zmbar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#fb923c,#fb7185)}
.zml{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:16px}.zml h3{margin:0 0 8px;font-size:.8rem;color:var(--muted)}.zml li[data-alert="1"]{border-color:rgba(251,113,133,.45)}
@media(max-width:1100px){.zm,.zml{grid-template-columns:minmax(0,1fr)}}@media(max-width:600px){.zmrow{grid-template-columns:repeat(2,minmax(0,1fr))}.zv.glu{grid-column:1/-1}.zv b{font-size:1.9rem}}
.pt{display:grid;grid-template-columns:minmax(0,360px) minmax(0,560px);justify-content:center;align-items:center;gap:48px;min-height:calc(100dvh - 220px)}.rdwrap{margin:0}.rdwrap svg{width:100%;height:auto;display:block}.rdwrap figcaption{color:var(--muted);font-size:.8rem;text-align:center;margin-top:-8px;line-height:1.4}@media (max-width:900px){.pt{grid-template-columns:minmax(0,1fr)}.rdwrap{max-width:300px;margin:0 auto}}
.pcard{background:linear-gradient(180deg,rgba(24,38,76,.8),rgba(12,20,42,.8));border:1px solid var(--line);border-radius:32px;padding:40px 48px;box-shadow:var(--glow);text-align:center;max-width:560px;width:100%}
.ring2{width:260px;height:260px;border-radius:50%;margin:8px auto 24px;display:grid;place-items:center;background:radial-gradient(circle at 50% 40%,#13204a,#070d1f);border:14px solid var(--pc,#334155);box-shadow:0 0 50px var(--pc,transparent),inset 0 0 30px var(--pc,transparent);transition:border-color .6s,box-shadow .6s}
.ring2 b{font-size:4.6rem;font-weight:800;letter-spacing:-.04em;line-height:1}.ring2 small{display:block;color:var(--muted);font-weight:600;margin-top:4px}
.pcard h1{margin:0 0 10px;font-size:1.6rem;line-height:1.25;letter-spacing:-.01em}.pcard p{margin:0;color:var(--muted);font-size:1rem;line-height:1.5}
.pdots{display:flex;justify-content:center;gap:8px;margin-top:22px}.pdots i{width:44px;height:6px;border-radius:3px;background:rgba(255,255,255,.1)}.pdots i[data-on="1"]{background:var(--c);box-shadow:0 0 10px var(--c)}
.off{display:none;margin:0 0 12px;padding:10px 14px;border-radius:12px;background:var(--warn2);color:#fde68a;font-weight:600}.off[data-on="1"]{display:block}
.tempo{display:inline-flex;gap:2px;padding:3px;border-radius:13px;border:1px solid var(--line);background:rgba(255,255,255,.03)}.tempo button{min-height:34px;padding:6px 12px;border:0;font-size:.85rem;color:var(--muted);background:transparent}.tempo button[aria-pressed="true"]{background:rgba(77,141,255,.18);color:#fff}
#next{background:linear-gradient(180deg,#ff7ad9,#c04dff);box-shadow:0 0 22px rgba(255,122,217,.45)}
.pipewrap{overflow-x:auto;border-radius:14px}@media(min-width:601px) and (max-width:760px){.pipewrap .pipe{min-width:880px}}
.narr{max-width:1480px;margin:0 auto;padding:0 24px 10px;color:#dbe7ff;font-size:.95rem;line-height:1.45}

/* Simpler role screens (2026-12-22): one control row, the rest under "Więcej"; no case = one line instead of empty cards;
   what is true now in a box under the name; secondary cards folded; no monitor stand. */
.opts{position:relative}.opts>summary{list-style:none;cursor:pointer;display:flex;align-items:center;min-height:42px;padding:8px 14px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.04);font-weight:700;font-size:.9rem}
.opts>summary::-webkit-details-marker{display:none}.opts>summary::after{content:"▾";margin-left:6px;color:var(--muted)}
.optm{position:absolute;right:0;top:calc(100% + 6px);z-index:30;display:grid;gap:6px;min-width:260px;padding:10px;border-radius:14px;background:#0d1326;border:1px solid var(--line);box-shadow:0 18px 40px rgba(0,0,0,.35)}
.optm a{padding:8px 4px}
.dash .none{display:none;margin:8px 0 4px;padding:28px 20px;border:1px dashed var(--line);border-radius:18px;text-align:center;color:var(--muted);font-size:1rem}
.dash[data-empty="1"] .none{display:block}.dash[data-empty="1"] .grid{display:none}
.dash[data-empty="0"] .dhead>div:first-child{flex:1 1 420px}
.dash[data-empty="0"] .dhead p{margin-top:8px;padding:10px 14px;border-radius:12px;background:rgba(77,141,255,.10);border-left:4px solid var(--blue);color:var(--text);font-size:1rem;line-height:1.4;max-width:900px}
.dash[data-empty="0"] .dhead p::before{content:"Teraz";display:block;font-size:.7rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-bottom:2px}
.dash[data-empty] .dhead p.fam{margin-top:8px;padding:8px 12px;border-radius:12px;font-size:.92rem;line-height:1.4;color:var(--text);background:rgba(251,113,133,.12);border-left:4px solid #fb7185;max-width:900px}.dash[data-empty] .dhead p.fam::before{content:"Bliscy";display:block;font-size:.7rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-bottom:2px}.dash[data-empty] .dhead p.fam[data-tone="ok"]{background:rgba(52,211,153,.12);border-left-color:#34d399}.dash[data-empty] .dhead p.fam[data-tone="info"]{background:rgba(77,141,255,.12);border-left-color:#4d8dff}
/* The monitor frames read as a grey box with a glare band and a grey strip in the light look (laptop review 2026-12-22):
   the screens are plain now, the role colour stays in the header. */
.desk{padding:0;background:none}.desk .stand,.desk .glare,.desk .chin{display:none}
.desk .lcd{max-width:none;margin:0;padding:0;border-radius:0;background:none;box-shadow:none;animation:none!important}
.desk .scr{padding:0;border-radius:0;background:none;box-shadow:none}
/* Stage chips: two lines exactly; the third line no longer shows in the bottom padding. */
.steps li{padding:5px 8px 0;height:calc(2.5em + 7px);min-height:0}
.card h2{flex-wrap:wrap}
@media(max-width:760px){.vchips{flex:1 1 100%}.vchips button{flex:1 1 calc(50% - 6px)}.steps li{height:auto;padding:5px 8px}.optm{position:static;margin-top:6px;min-width:0}.opts{flex:1 1 100%}.ctl .vsel{flex:1 1 100%;min-width:0}.ctl .vsel select{flex:1;min-width:0;width:100%;max-width:none}}
.aiq{display:inline-flex;align-items:center;gap:8px;min-height:36px;padding:4px 14px 4px 6px;border-radius:999px;border:1px solid var(--line);background:rgba(255,255,255,.06);color:var(--text);font-size:.85rem;font-weight:650;text-decoration:none;align-self:center}
/*pastel:keep*/.aiq i,.aitag{background:radial-gradient(circle at 34% 30%,#fff 0 12%,#c4f1e4 30%,#b4cfff 58%,#efb5ea)}.aitag{color:#2a2f7a}/*pastel:end*/
.aiq i{width:24px;height:24px;border-radius:42% 58% 63% 37%/45% 41% 59% 55%;box-shadow:0 0 10px rgba(150,140,255,.45);animation:aiq 6s ease-in-out infinite}
@keyframes aiq{50%{border-radius:58% 42% 37% 63%/55% 59% 41% 45%;transform:rotate(20deg)}}
.aitag{display:inline-grid;place-items:center;min-width:30px;height:22px;padding:0 6px;border-radius:999px;color:#2a2f7a;font-size:.7rem;font-weight:850;letter-spacing:.06em}
.dhead .aiq{margin-left:auto;cursor:pointer;font-family:inherit}.aiq[aria-expanded="true"]{border-color:#b4cfff}
.aibox{margin:0 0 14px;padding:14px 16px;border-radius:20px;border:1px solid var(--line);background:rgba(255,255,255,.05);display:grid;gap:10px;max-width:760px;margin-left:auto}
.aibox[hidden]{display:none}.aihd{display:flex;align-items:center;justify-content:space-between;gap:10px}.aihd b{font-size:1rem}
.aix{min-height:32px;min-width:32px;padding:0 10px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--text);font-size:1.1rem;cursor:pointer}
.ailog{list-style:none;margin:0;padding:0;display:grid;gap:8px;max-height:260px;overflow-y:auto}
.ailog li{padding:9px 12px;border-radius:14px;font-size:.92rem;line-height:1.42;background:rgba(255,255,255,.06)}.ailog li.me{justify-self:end;background:#1d4ed8;color:#fff}
.ailog li[data-tone="alarm"]{background:#b00020;color:#fff;font-weight:650}.ailog li[data-tone="refuse"]{background:rgba(255,183,3,.12);border:1px solid rgba(255,183,3,.4)}
.aichips{display:flex;flex-wrap:wrap;gap:6px}.aichips button{min-height:34px;padding:4px 12px;border-radius:999px;font-size:.84rem}
.aiform{display:flex;gap:8px}.aiform input{flex:1;min-width:0;min-height:42px;border-radius:12px;border:1px solid var(--line);background:rgba(0,0,0,.25);color:var(--text);font:16px inherit;padding:0 12px}
.ainote{margin:0;color:var(--muted);font-size:.78rem;line-height:1.4}
.vchips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.vchips button{min-height:38px;padding:6px 12px;font-size:.86rem;border-radius:999px}
.vchips button[aria-pressed="true"]{background:rgba(77,141,255,.18);color:var(--text);box-shadow:inset 0 0 0 2px var(--blue)}
.vother{font-size:.82rem;color:var(--muted);max-width:220px}.optm .vsel{display:grid;gap:4px;font-size:.8rem}.optm .vsel select{max-width:none;width:100%}
details.more{padding:0}details.more>summary{list-style:none;cursor:pointer;display:flex;gap:10px;align-items:center;padding:16px 20px;font-weight:700;color:var(--muted)}details.more>summary::-webkit-details-marker{display:none}details.more[open]>summary{color:var(--text);border-bottom:1px solid var(--line)}details.more>.grid{padding:16px}
@media(max-width:760px){.bar{padding:8px 14px;gap:8px}.tabs{max-width:100%;overflow-x:auto;scrollbar-width:none}.tabs button{flex:0 0 auto;padding:8px 12px}.ctl button{flex:1 1 auto}.flow{padding:4px 14px 8px;flex-wrap:wrap}.steps{display:flex;overflow-x:auto;scrollbar-width:none}.steps li{flex:0 0 auto;max-width:none;display:block;white-space:nowrap;min-height:0}.lead{min-width:0;text-align:left}main{padding:12px 14px 30px}.narr{padding:0 14px 8px}.hero .hcap{position:static;padding:16px 16px 0}.hero canvas{aspect-ratio:1400/500}}
/* Phone (2026-12-23, checked in WebKit on iPhone 13/SE): the controls took 62% of the screen upright and the whole screen sideways, so the dashboard itself was out of view. Upright: scenarios in one sideways row, play + Więcej side by side. Sideways: one row. */
@media(max-width:600px) and (min-height:501px){.vchips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.vchips::-webkit-scrollbar{display:none}.vchips button{flex:0 0 auto;min-height:36px;padding:5px 12px}.tabs button{min-height:36px;padding:6px 10px}.ctl{gap:6px}.ctl #auto{flex:1 1 0;min-width:0;min-height:40px;padding:8px 12px;white-space:nowrap}.ctl{min-width:0;max-width:100%}.ctl #auto{overflow:hidden;text-overflow:ellipsis}.ctl .tempo{order:3;flex:1 1 100%;min-width:0}.ctl .tempo button{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vchips{min-width:0}.opts{flex:0 0 auto}.opts[open]{flex:1 1 100%}.opts>summary{min-height:40px}}
@media(max-height:500px){.bar{flex-wrap:wrap;align-items:center;padding:4px 12px;gap:4px 8px}.bar .sp{display:none}.ctl{display:contents}.tabs{order:1;flex:1 1 180px;min-width:0;overflow-x:auto;scrollbar-width:none;padding:3px}.tabs button{flex:0 0 auto;min-height:34px;padding:5px 10px}#auto{order:2;flex:0 1 auto;min-width:0;max-width:34%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-height:36px;padding:6px 12px}.opts{order:3;flex:0 0 auto;max-width:22%}.opts>summary{min-height:36px;padding:6px 12px}.vchips{order:4;flex:1 1 120px;min-width:0;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.vchips::-webkit-scrollbar,.tabs::-webkit-scrollbar{display:none}.vchips button{flex:0 0 auto;min-height:34px;padding:5px 11px}.tempo{order:5;flex:0 1 auto;min-width:0;max-width:42%}.tempo button{min-height:30px;padding:4px 9px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.optm{position:absolute;right:0;max-height:calc(100dvh - 130px);overflow:auto;min-width:240px}.flow{padding:3px 12px 5px}.steps li{padding:4px 8px}}
footer{max-width:1480px;margin:0 auto;padding:0 24px 30px;color:var(--muted);font-size:.78rem;line-height:1.5}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
/*custom layout (Poradnia)*/
.dash:not(.cust) [data-hid]{display:none}.dash.cust [data-hid]{opacity:.45}
[data-w].wide{grid-column:1/-1}
.dhead .kcust{min-height:42px}.kcust[aria-pressed="true"]{border-color:var(--blue);color:var(--blue)}
.custbar{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:0 0 14px;padding:10px 14px;border:1px dashed var(--blue);border-radius:12px;background:rgba(77,141,255,.08)}.custbar[hidden]{display:none}.custbar p{flex:1 1 280px;margin:0;font-size:.9rem;line-height:1.4}
.ctool{display:none}.dash.cust .ctool{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 10px;font-size:.8rem;font-weight:600}
details.more>summary .ctool{margin:0 0 0 auto}
.dash.cust [data-w]{outline:2px dashed rgba(77,141,255,.5);outline-offset:3px}.dash.cust [data-fix]{outline-color:rgba(148,163,184,.55)}
.ctool button{font:inherit;padding:4px 10px;min-height:32px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--text);cursor:pointer}
.ctool .lock,.ctool .keep{color:var(--muted)}
.dash.cust[data-empty="1"] .grid{display:grid}.dash.cust[data-empty="1"] .none{display:none}
/* Framed in the mock-up page /makieta (?osadzony=1): the device shows the dashboard itself. No site bar, controls, case
   strip, footer or step windows (the page around tells the steps); tabs only for the roles listed in ?karty=; the SOR
   monitor drops its drawn frame (it is a tablet now) and the patient's screen drops the drawn reader (it is a phone). */
html[data-embedded] :is(.gcn,.stick,footer,.ctl,.bar .sp,.pop){display:none!important}
html[data-embedded]:not([data-tabs]) .top{display:none}
html[data-embedded] .tabs button:not([data-show]){display:none}html[data-embedded] .tabs #tM{order:-1}
html[data-embedded] .bar{padding:8px 12px}html[data-embedded] main{padding:10px 12px 18px;min-height:0}
html[data-embedded] .desk{padding:0;background:none}html[data-embedded] .desk .lcd{padding:0;border-radius:0;background:none;box-shadow:none;animation:none}
html[data-embedded] .scr{padding:0;background:none;box-shadow:none}html[data-embedded] :is(.chin,.stand,.glare){display:none}
html[data-embedded] .rdwrap{display:none}html[data-embedded] .pt{grid-template-columns:minmax(0,1fr);min-height:calc(100dvh - 30px);gap:0}
html[data-intro] :is(#auto,.tempo,#opts,.stick){display:none}html[data-intro] .ctl{row-gap:8px}
/*pastel:keep*/.showin{margin:0 0 18px;padding:clamp(18px,3vw,30px);border-radius:20px;background:#fff;border:1px solid #dbe2ee;box-shadow:0 12px 32px rgba(23,43,77,.10);color:#1b2b4b}.showin[hidden]{display:none}.showk{margin:0 0 6px;font-size:.75rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#2457d6}.showin h2{margin:0 0 8px;font-size:clamp(1.4rem,3vw,2rem);letter-spacing:-.02em}.showx{margin:0 0 16px;max-width:62ch;line-height:1.5;color:#4a5875}.showa{display:flex;flex-wrap:wrap;gap:12px 16px;align-items:center}.showgo{min-height:52px;padding:12px 28px;border:0;border-radius:14px;background:#2563eb;color:#fff;font:inherit;font-size:1.125rem;font-weight:800;cursor:pointer;box-shadow:0 10px 24px rgba(37,99,235,.32)}.showgo:hover{background:#1d4ed8}.showgo:focus-visible{outline:3px solid #1b2b4b;outline-offset:3px}.showv{color:#4a5875;font-size:.9375rem}/*pastel:end*/
</style>
<script>if(/[?&]osadzony=1(&|$)/.test(location.search))document.documentElement.dataset.embedded="1";</script></head>
<body>
${siteNav(NAV_WORKER, "show")}
<div class="top"><div class="bar">
<div class="tabs" role="tablist" aria-label="Pulpit"><button role="tab" data-r="S" id="tS" title="Przebieg sprawy: wszystkie role naraz"><i></i>Przebieg</button><button role="tab" data-r="K" id="tK"><i></i>Poradnia</button><button role="tab" data-r="E" id="tE"><i></i>SOR</button><button role="tab" data-r="M" id="tM"><i></i>ZRM</button><button role="tab" data-r="C" id="tC" title="Czytnik pacjenta: to, co widzi pacjent w trakcie sprawy"><i></i>Czytnik</button></div>
<span class="sp"></span>
<div class="ctl"><span class="vchips" id="vChips" role="group" aria-label="Scenariusz"><button class="ghost" data-v="hypo:wf" aria-pressed="false">Szkoła po WF</button><button class="ghost" data-v="hypo:night" aria-pressed="false">Noc po treningu</button><button class="ghost" data-v="hypo:senior" aria-pressed="false">Osoba starsza sama</button><button class="ghost" data-v="dka:sick" aria-pressed="false">Kwasica w chorobie</button><span class="vother" id="vOther" hidden></span></span><button id="auto">▶ Odtwórz przebieg</button><span class="tempo" role="group" aria-label="Tempo pokazu"><button class="ghost" id="tempoLive" aria-pressed="true">Na żywo</button><button class="ghost" id="tempoStep" aria-pressed="false">Krok po kroku</button></span><details class="opts" id="opts"><summary>Więcej</summary><div class="optm"><label class="vsel">Wszystkie scenariusze (18) <select id="variant"></select></label><button class="ghost" id="newVariant">Rozpocznij wariant bez odtwarzania</button><button class="ghost" id="newHypo">Nowa sprawa: hipoglikemia</button><button class="ghost" id="newDka">Nowa sprawa: kwasica</button><a id="pathLink" href="/sciezka" title="Drzewo decyzji tego wariantu: czasy, powroty, zakończenia">Ścieżka krok po kroku</a></div></details></div>
</div></div>
<div class="stick"><div class="flow"><ol class="steps" id="steps"></ol><span class="lead" id="lead"></span><button id="next" hidden>Dalej ▶</button></div>
<p class="narr" id="narr" aria-live="polite" hidden></p></div>
<div class="pop" id="pop" hidden><div class="popc" role="dialog" aria-modal="false" aria-labelledby="popT" aria-describedby="popX"><p class="popw" id="popW"></p><h2 id="popT"></h2><p id="popX"></p><p class="popy" id="popY" hidden><b>Dlaczego: </b><span id="popYs"></span></p><p class="popd" id="popD"></p><div class="popb"><i id="popBar"></i></div><button id="popOk">Rozumiem</button></div></div>
<main>
<section class="showin" id="showIntro" hidden aria-labelledby="showInT"><p class="showk">Pokaz · dane fikcyjne · nic nie jest wysyłane</p><h2 id="showInT">Jedna sprawa od alarmu do zamknięcia</h2><p class="showx">Zobaczysz, jak alarm z czujnika przechodzi przez opiekunów, zespół karetki, SOR i poradnię. Pokaz rusza dopiero po naciśnięciu przycisku. W każdej chwili możesz go zatrzymać.</p><div class="showa"><button class="showgo" id="showGo" type="button">▶ Zacznij pokaz</button><span class="showv">Sytuacja: <b id="showVar">Szkoła po WF</b>. Inną wybierzesz u góry.</span></div></section>
<p class="off" id="off" role="status">Brak połączenia z serwerem pokazu. Pulpity pokazują ostatni znany stan; dane z czujnika nie zniknęły.</p>

<section class="dash" data-r="S" id="dS" aria-label="Przebieg sprawy">
<div class="dhead"><div><span class="who"><i></i>Przebieg sprawy · wszystkie role naraz</span><h1 id="sTitle">Jedna sprawa, siedem stacji</h1><p id="sSub">Odtwórz przebieg albo rozpocznij sprawę, aby zobaczyć, gdzie jest sprawa i kto ją prowadzi.</p><p class="fam" id="sFam" role="status" hidden></p></div></div>
<p class="banner" id="xBan" hidden></p>
<div class="grid">
<div class="card s12 sfera" id="sfCard" data-tone="calm" data-level="none" aria-labelledby="sfH"><div class="sfrow"><div class="sforb" id="sfOrb" aria-hidden="true"><i></i></div><div class="sftxt"><h2 id="sfH"><span class="ico">◍</span>Sfera pacjenta · wczesny alarm</h2><p class="sft" id="sfT" role="status">Sfera czeka na odczyty</p><p class="sfd" id="sfD">Sfera nie czeka na odczyt poniżej 54: liczy tempo spadku i prognozę za 30 minut.</p></div>
<ol class="sfscale" aria-label="Poziomy Sfery"><li data-l="calm">Spokój<small>prognoza co najmniej 70</small></li><li data-l="watch">Uwaga: spadek istotny<small>prognoza za 30 min &lt; 70</small></li><li data-l="alarm">Alarm: spadek alarmujący<small>prognoza &lt; 54 albo odczyt &lt; 70</small></li><li data-l="low">Bardzo niska glikemia<small>odczyt &lt; 54: rusza sprawa</small></li></ol></div>
<details class="sfmore"><summary>Dźwięk i głos Sfery · skąd ta reguła</summary>${SOUND_CONTROLS}<p class="note">Prognoza za 30 min = obecny odczyt + 2 × zmiana z ostatnich 15 min. To reguła porównawcza z badania hipo30 (podobna do alarmu „niedługo niski” w czytnikach CGM). Progi 70 i 54 mg/dl według ATTD 2019. Prognoza to nie pomiar. Alarm do opiekunów A → B → dyżur i krok 112 ruszają jak dotąd, przy odczycie poniżej 54.</p></details></div>
<div class="card s12"><h2><span class="ico">⟿</span><span id="xHead">Droga sprawy przez siedem stacji</span></h2><div class="pipewrap"><svg class="pipe" id="xPipe" viewBox="0 0 1400 490" role="img" aria-label="Siedem stacji sprawy połączonych liniami; świecący impuls pokazuje, gdzie sprawa jest teraz"></svg></div>
<p class="note">Zielone: zrobione i potwierdzone. Różowy impuls: tu sprawa jest teraz. Żółte i czerwone: informacja z systemu, na przykład przeterminowany glukagon. Karetkę wysyła dyspozytor 112, poza systemem; system nie podaje dawek.</p></div>
<div class="card kpi s3"><h2><span class="ico">◉</span>Glukoza z czujnika</h2><div class="num" id="sG">–</div><div class="sub" id="sGs">czujnik → GlukoCare, z placówek widzi poradnia</div></div>
<div class="card kpi s3"><h2><span class="ico">⇄</span>Wiadomości poradnia ⇄ SOR</h2><div class="num" id="sM">–</div><div class="sub" id="sMs">przejęte / wysłane; wysłanie to nie dostarczenie</div></div>
<div class="card kpi s3"><h2><span class="ico">⌂</span>Zadania sieci opieki</h2><div class="num" id="sT">–</div><div class="sub" id="sTs">wykonane / wszystkie</div></div>
<div class="card kpi s3"><h2><span class="ico">⏱</span>Czas sprawy (pokaz)</h2><div class="num" id="sC">–</div><div class="sub" id="sCs">czasy przyspieszone, parametry demonstracji</div></div>
<details class="card s12 more" id="sMore"><summary><span class="ico">+</span>Szczegóły systemu: przepływ danych, sieć powiązań, progi, glukagon, historia</summary>
<div class="grid">
<div class="card hero s12"><canvas id="chaos" width="1400" height="340" role="img" aria-label="Splątane wiadomości wpadają w system GlukoCare i wychodzą jako uporządkowane drogi do poradni, SOR, ZRM, szkoły, opiekunów i pacjenta"></canvas>
<p class="hcap"><b>Dziś telefony, kartki i SMS-y. Z GlukoCare jedna sprawa i jasne drogi.</b><span>Każda rola dostaje swoją część sprawy: tyle, ile może zobaczyć, i wtedy, kiedy jest potrzebna.</span></p></div>
<div class="card s12"><h2><span class="ico">⟿</span>Przepływ danych: źródła → rdzeń GlukoCare → role</h2><svg class="flowsvg" id="sFlow" viewBox="0 0 1400 470" role="img" aria-label="Przepływ danych od źródeł przez rdzeń systemu do pulpitów ról"></svg>
<p class="note">Rdzeń nie leczy: liczy metryki i progi według wytycznych (ATTD 2019, ISPAD 2022), pilnuje, kto co może zobaczyć, i trzyma sprawę otwartą do potwierdzonego wyniku. Bez dawek i zleceń.</p></div>
<div class="card s7"><h2><span class="ico">⁂</span>Sieć powiązań w tej sprawie</h2><svg class="net" id="sNet" viewBox="0 0 900 540" role="img" aria-label="Graf powiązań: poradnia, SOR, ZRM, pacjent i sieć opieki"></svg>
<div class="legend"><span><i style="background:#34d399"></i>potwierdzone</span><span><i style="background:#4d8dff"></i>w toku</span><span><i style="background:#fbbf24"></i>czeka na odbiór</span><span><i style="background:#fb7185"></i>błąd, odmowa lub po terminie</span><span><i style="background:rgba(140,170,255,.3)"></i>jeszcze nic</span></div></div>
<div class="card s5"><h2><span class="ico">⏬</span>Każdy odczyt przechodzi przez progi</h2><svg class="fun" id="sFun" viewBox="0 0 520 400" role="img" aria-label="Lejek: odczyty czujnika spadają do siatki i dostają kolor według progów ATTD 2019"></svg>
<div class="legend" id="sFunL"></div><p class="note">Progi konsensusu ATTD 2019: &lt;54, &lt;70, &gt;180, &gt;250 mg/dl. Kolor nadaje serwer; strona nie ma własnych reguł.</p></div>
<div class="card s6"><h2><span class="ico">G</span>Glukagon i insulina: gdzie są i do kiedy ważne</h2><ul class="list" id="xPrep"></ul></div>
<div class="card s6"><h2><span class="ico">⇄</span>Połączenia w tej sprawie</h2><ul class="list" id="xLinks"></ul></div>
<div class="card s12"><h2><span class="ico">≡</span>Historia zdarzeń</h2><ul class="list hist" id="sHist"></ul></div>
</div></details>
</div></section>

<section class="dash" data-r="K" id="dK" aria-label="Pulpit poradni" data-empty="1">
<div class="desk"><div class="lcd"><div class="scr">
<div class="dhead"><div><span class="who"><i></i>Poradnia diabetologiczna</span><h1 id="kTitle">Pacjent</h1><p id="kSub">Gabinet czeka na sprawę.</p><p class="fam" id="kFam" role="status" hidden></p></div><button type="button" class="aiq" data-ai="Kto prowadzi sprawę?" aria-expanded="false" title="Pomoc AI na tym pulpicie: odpowiada z gotowych reguł o tym, jak działa sprawa; nie stawia rozpoznań, nie podaje dawek i niczego nie wysyła"><i aria-hidden="true"></i>Zapytaj AI: „Kto prowadzi sprawę?”</button><button class="ghost kcust" id="kCust" type="button" aria-pressed="false" title="Ukryj, przestaw albo poszerz karty tego pulpitu; ustawienia zostają w tej przeglądarce">Dostosuj</button><div class="acts" id="aK"></div></div>
<div class="custbar" id="kCustBar" hidden><p>Tryb „Dostosuj”: ukryj, przestaw albo poszerz karty. Karty z kłódką są stałe ze względów bezpieczeństwa, a ukryte zapasy wracają same przy przeterminowanym leku. Układ zapisuje się tylko w tej przeglądarce.</p><button class="ghost" id="kReset" type="button">Przywróć domyślny</button></div>
<p class="none">Brak sprawy. Wybierz wariant u góry i naciśnij „▶ Odtwórz przebieg”.</p>
<div class="grid">
<div class="card kpi s3" data-w="glu" data-fix="1"><h2><span class="ico">◉</span><span id="kGl">Glukoza teraz (czujnik)</span></h2><div class="num" id="kG">–</div><div class="sub" id="kGs">brak odczytu</div></div>
<div class="card kpi s3" data-w="alarm" data-fix="1"><h2><span class="ico">!</span>Rozpoznanie systemu</h2><div class="num txt" id="kD">brak alarmu</div><div class="sub" id="kDs">progi konsensusu ATTD 2019</div></div>
<div class="card kpi s3" data-w="tir"><h2><span class="ico">◔</span>Czas w zakresie, 14 dni</h2><div class="num" id="kT">–</div><div class="tir" id="kTb"></div><div class="sub" id="kTs">raport CGM</div></div>
<div class="card kpi s3" data-w="kit"><h2><span class="ico">G</span>Zapasy ratunkowe</h2><div class="num txt" id="kR">–</div><div class="sub" id="kRs">glukagon i insulina, daty ważności</div></div>
<div class="card s8" data-w="chart"><h2><span class="ico">∿</span>Odczyty czujnika · <span id="kCh">co 5 min (w pokazie przyspieszone)</span></h2><svg class="chart" id="kChart" viewBox="0 0 760 250" role="img" aria-label="Wykres odczytów czujnika"></svg></div>
<div class="card s4" data-w="msgs"><h2><span class="ico">⇄</span>Wiadomości z SOR</h2><ul class="list" id="kMsgs"></ul></div>
<details class="card s12 more" id="kMore" data-w="more"><summary><span class="ico">+</span>Plan, rekomendacje i zadania sieci opieki <span class="chip" id="kMoreN"></span></summary><div class="grid">
<div class="card s6"><h2><span class="ico">✓</span>Plan i rekomendacje <span class="chip" id="kPv"></span></h2><ul class="list recs" id="kRecs"></ul></div>
<div class="card s6"><h2><span class="ico">⌂</span>Sieć opieki: zadania</h2><ul class="list" id="kNet"></ul></div>
</div></details>
</div><i class="glare" aria-hidden="true"></i></div><div class="chin"><span>Poradnia diabetologiczna · gabinet 2</span><i class="led" aria-hidden="true"></i></div></div><div class="stand" aria-hidden="true"><i class="neck"></i><i class="foot"></i></div></div></section>

<section class="dash" data-r="E" id="dE" aria-label="Pulpit SOR" data-empty="1">
<div class="desk"><div class="lcd"><div class="scr">
<div class="dhead"><div><span class="who"><i></i>SOR, Szpital Demo</span><h1 id="eTitle">Pacjent</h1><p id="eSub">Brak zapowiedzianego pacjenta.</p><p class="fam" id="eFam" role="status" hidden></p></div><button type="button" class="aiq" data-ai="Co dostaje SOR przy przekazaniu?" aria-expanded="false" title="Pomoc AI na tym pulpicie: odpowiada z gotowych reguł o tym, jak działa sprawa; nie stawia rozpoznań, nie podaje dawek i niczego nie wysyła"><i aria-hidden="true"></i>Zapytaj AI: „Co dostaje SOR przy przekazaniu?”</button><div class="acts" id="aE"></div></div>
<p class="none">Brak sprawy. Wybierz wariant u góry i naciśnij „▶ Odtwórz przebieg”.</p>
<div class="grid">
<div class="card kpi s3"><h2><span class="ico">→</span>Przyjęcie</h2><div class="num txt" id="eA">czeka</div><div class="sub" id="eAs">pacjent jeszcze nie dotarł</div></div>
<div class="card kpi s3"><h2><span class="ico">⇄</span>Karta z poradni</h2><div class="num txt" id="eP">–</div><div class="sub" id="ePs">SOR prosi o kartę przy przyjęciu</div></div>
<div class="card kpi s3"><h2><span class="ico">≡</span>Triaż</h2><div class="num txt" id="eT">–</div><div class="sub" id="eTs">z danymi poradni albo bez nich</div></div>
<div class="card kpi s3"><h2><span class="ico">!</span>Ocena według wytycznych</h2><div class="num txt" id="eC">–</div><div class="sub" id="eCs">ISPAD / ATTD, z kryteriami</div></div>
<div class="card s12 zmon" id="eMon" data-stage="none" data-off="0"><h2><span class="ico">♥</span>Monitor ZRM: dane z karetki i dojazd <span class="chip warn">dane fikcyjne</span> <span class="chip" id="eMonSt">–</span></h2>
<p class="zmtxt" id="eMonTxt">Brak zgłoszenia ZRM w tej sprawie.</p>
<div class="zm"><div class="zmscr" aria-label="Monitor: ostatnie dane przekazane przez zespół ZRM"><div class="zmrow">
<div class="zv glu"><span>GLU <i>mg/dl</i></span><b id="eMonG">–</b><small id="eMonGs">glikemia kontrolna zespołu</small></div>
<div class="zv hr"><span>HR <i>/min</i></span><b id="eMonHr">–</b></div><div class="zv sp"><span>SpO₂ <i>%</i></span><b id="eMonSp">–</b></div>
<div class="zv bp"><span>NIBP <i>mmHg</i></span><b id="eMonBp">–</b></div><div class="zv rr"><span>RR <i>/min</i></span><b id="eMonRr">–</b></div></div>
<svg class="ecg" viewBox="0 0 600 56" aria-hidden="true" preserveAspectRatio="none"><g class="ecgm"><path id="eMonWave" d="M0 30H600"/></g></svg>
<small class="zmv" id="eMonV">Dane z karetki pojawią się z decyzją zespołu o transporcie na SOR.</small></div>
<div class="zmtrack"><svg id="eMonMap" viewBox="0 0 1000 620" role="img" aria-label="Karetka na schemacie dzielnicy: droga z miejsca zdarzenia na SOR (symulacja, bez GPS)"></svg>
<div class="zmeta"><div><b id="eMonEta">–</b><small id="eMonEtas">przyjazd na SOR</small></div><div class="zmbar"><i id="eMonBar"></i></div></div></div></div>
<div class="zml"><div><h3>Podano przed SOR</h3><ul class="list" id="eMonGiven"><li class="empty">Po decyzji o transporcie.</li></ul></div><div><h3>Stan według zespołu</h3><ul class="list" id="eMonState"><li class="empty">Po decyzji o transporcie.</li></ul></div><div><h3>Przebieg</h3><ul class="list" id="eMonEv"><li class="empty">Czeka na alarm.</li></ul></div></div>
<p class="note" id="eMonNote">Zespół przekazuje SOR dane od decyzji o transporcie. Wcześniej SOR widzi tylko etap; miejsce pacjenta widzą wyłącznie zespół i poradnia. System nie zapisuje leków ani dawek.</p></div>
<div class="card s7"><h2><span class="ico">⇢</span>Decyzja: wypis albo przyjęcie</h2><div id="eD"></div></div>
<div class="card s5"><h2><span class="ico">✓</span>Kryteria</h2><div id="eCr"></div></div>
<div class="card s12 sum" id="eSum"><h2><span class="ico">✎</span><span class="aitag">AI</span>Podsumowanie sprawy dla SOR <span class="chip warn">dane fikcyjne</span> <span class="chip" id="eSumSrc">nie przygotowano</span><button class="ghost" id="eSumBtn" type="button">Przygotuj podsumowanie</button></h2>
<div class="sumtxt" id="eSumTxt" aria-live="polite"><p class="empty">Krótka karta przekazania z przebiegu sprawy: glikemie i trend z karty poradni, czasy kroków, kto prowadzi, transport. Bez dawek i zleceń.</p></div><p class="note" id="eSumNote">Tekst z AI jest oznaczony i wymaga weryfikacji przez lekarza. Bez klucza AI na serwerze pokazywany jest szablon złożony z tych samych zapisów.</p></div>
<details class="card s12 more" id="eMore"><summary><span class="ico">+</span>Karta z poradni i karta ZRM</summary><div class="grid">
<div class="card s6"><h2><span class="ico">▤</span>Karta przekazania z poradni</h2><div id="ePk"></div></div>
<div class="card s6"><h2><span class="ico">✚</span>Karta ZRM: ocena na miejscu</h2><div id="eZ"></div></div>

</div></details>
</div><i class="glare" aria-hidden="true"></i></div><div class="chin"><span>SOR · stanowisko triażu</span><i class="led" aria-hidden="true"></i></div></div><div class="stand" aria-hidden="true"><i class="neck"></i><i class="foot"></i></div></div></section>

<section class="dash" data-r="M" id="dM" aria-label="Pulpit ZRM" data-empty="1">
<div class="dhead"><div><span class="who"><i></i>Zespół ratownictwa medycznego (fikcyjny)</span><h1 id="mTitle">Brak zgłoszenia</h1><p id="mSub">Wyjazd zleca dyspozytor medyczny, poza tym systemem. Zespół zapisuje tu ocenę na miejscu i swoją decyzję.</p><p class="fam" id="mFam" role="status" hidden></p></div><button type="button" class="aiq" data-ai="Dlaczego karetka czasem nie jedzie?" aria-expanded="false" title="Pomoc AI na tym pulpicie: odpowiada z gotowych reguł o tym, jak działa sprawa; nie stawia rozpoznań, nie podaje dawek i niczego nie wysyła"><i aria-hidden="true"></i>Zapytaj AI: „Dlaczego karetka czasem nie jedzie?”</button><div class="acts" id="aM"></div></div>
<p class="banner" id="mBan" hidden></p>
<p class="none" id="mNone">Brak sprawy. Wybierz wariant u góry i naciśnij „▶ Odtwórz przebieg”.</p>
<div class="grid">
<div class="card kpi s3"><h2><span class="ico">◎</span>Status</h2><div class="num txt" id="mS">czeka</div><div class="sub" id="mSs">brak zgłoszenia</div></div>
<div class="card kpi s3"><h2><span class="ico">⌖</span>Miejsce</h2><div class="num txt" id="mP">–</div><div class="sub" id="mPs">schemat dzielnicy, bez GPS</div></div>
<div class="card kpi s3"><h2><span class="ico">◉</span>Ostatnia glukoza</h2><div class="num" id="mG">–</div><div class="sub" id="mGs">z czujnika pacjenta</div></div>
<div class="card kpi s3"><h2><span class="ico">G</span>Najbliższy ważny glukagon</h2><div class="num txt" id="mR">–</div><div class="sub" id="mRs">przeterminowany nie jest podpowiadany</div></div>
<div class="card s8"><h2><span class="ico">⌗</span>Mapa: Wrzeszcz (schemat)</h2><svg class="map" id="mMap" viewBox="0 0 1000 620" role="img" aria-label="Schemat dzielnicy z trasą karetki"><g id="mArtL">${mapArt(DISTRICT)}</g></svg></div>
<div class="card s4"><h2><span class="ico">i</span>Do wiadomości zespołu</h2><ul class="list" id="mInfo"></ul><p class="note" id="mNote"></p></div>
<div class="card s12"><h2><span class="ico">✚</span>Ocena na miejscu i decyzja o transporcie</h2><div id="mCr"></div></div>
</div></section>

<section class="dash" data-r="C" id="dC" aria-label="Widok pacjenta">
<div class="pt"><figure class="rdwrap">${READER_SVG}<figcaption>Czytnik pacjenta (ogólny model, bez marki). Pokazuje tylko to, co przyszło z czujnika; historia to odczyty zebrane od otwarcia tego ekranu.</figcaption></figure><div class="pcard"><span class="who" style="--r:var(--c)"><i></i>Twój widok</span><div class="ring2" id="cRing"><span class="blobs" aria-hidden="true"><i></i><i></i><i></i></span><span class="gloss" aria-hidden="true"></span><div><b id="cG">–</b><small id="cU">mg/dl</small></div></div>
<h1 id="cTitle">Czujnik czeka na sprawę</h1><p id="cText">Tu zobaczysz swoją glikemię i to, kto się Tobą zajmuje.</p><div class="pdots" id="cDots"><i></i><i></i><i></i><i></i></div></div></div>
</section>
</main>
<footer>Symulacja na fikcyjnych danych. Każdy pulpit pyta serwer osobno i widzi tylko to, co jego roli wolno. Wysłanie nie oznacza dostarczenia, a kontakt z rodziną nie jest dowodem udzielenia pomocy. Bez dawek i zleceń; wyjazd karetki zleca dyspozytor poza systemem. Czasy w pokazie są przyspieszone (parametry demonstracji).</footer>
<script>
/* desk */
(function(){
"use strict";
${READ_TIME_JS}
${yearsPl.toString()}
${EARLY_LOGIC}
${SOUND_LOGIC}
var $=function(id){return document.getElementById(id);};
var q=new URL(location.href).searchParams;
var ROLES={centrum:"S",szkola:"S",poradnia:"K",sor:"E",zrm:"M",pacjent:"C"},ALL=["K","E","M","C","Q","Z","W","N"],READ=["K","E","M","C"];
// The second choice of a decision step: the person picks either way; the system only shows where the criteria point.
var ALT={zrmDecide:["stay","Zostaje na miejscu z dorosłym"],decide:["admit","Przyjęcie na oddział"],guardian:["none","Brak kontaktu z rodziną"]},FIRST={zrmDecide:"transport",decide:"discharge",guardian:"ok"};
var EMB=q.get("osadzony")==="1",TABS=EMB?String(q.get("karty")||"").split(",").filter(function(r){return /^[SKEMC]$/.test(r);}):[],follow=EMB&&TABS.length>1;
var cur=ROLES[q.get("rola")]||"S",views={},online=true,busy=false,auto=false,offset=0,TRIP=5200,stepMode=q.get("tempo")==="krok",nextGo=null;
var reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
var tf=new Intl.DateTimeFormat("pl-PL",{timeStyle:"medium",timeZone:"Europe/Warsaw"});
var STEP={scene:"Zespół na miejscu",zrmAssess:"Zapisz ocenę po glukagonie",zrmDecide:"Transport na SOR",observe:"Zapisz ocenę po obserwacji",decide:"Wypis do domu",arrive:"Przyjmij pacjenta",triage:"Wykonaj triaż",assess:"Zapisz wyniki i oceń",discharge:"Wypisz i wyślij kartę",guardian:"Kontakt z rodziną: jest komu przekazać",resend:"Wyślij ponownie",
 read:"Odczytaj kartę z SOR",accept:"Przejmij dalsze prowadzenie",contact:"Kontakt z rodziną: potwierdzony",dispatch:"Wyślij zadania do sieci opieki",close:"Zamknij pętlę opieki",confirm:"Potwierdź wykonanie zadań"};
function h(tag,attrs){var n=document.createElement(tag);if(attrs)for(var k in attrs){if(k==="text")n.textContent=attrs[k];else if(k==="cls")n.className=attrs[k];else n.setAttribute(k,attrs[k]);}
 for(var i=2;i<arguments.length;i++){var c=arguments[i];if(c==null||c===false)continue;n.append(c);}return n;}
function svg(tag,attrs){var n=document.createElementNS("http://www.w3.org/2000/svg",tag);for(var k in attrs)n.setAttribute(k,attrs[k]);return n;}
function txt(id,t){var e=$(id);if(e&&e.textContent!==t)e.textContent=t;}
function api(v,path,body){return fetch(path,body?{method:"POST",headers:{"X-GlukoCare-View":v,"Content-Type":"application/json"},body:JSON.stringify(body)}:{headers:{"X-GlukoCare-View":v}});}
function fetchView(v){return api(v,"/api/loop").then(function(r){if(!r.ok)throw new Error("http");return r.json();}).then(function(j){views[v]=j;online=true;offset=j.now-Date.now();}).catch(function(){online=false;});}
// All devices are painted from one moment of the case: the views are fetched together, and if a step landed between
// two of the requests (their cases carry different versions) the set is fetched again before anything is painted.
function fetchSet(list,n){return Promise.all(list.map(fetchView)).then(function(){var seen={},k=0;list.forEach(function(v){var c=views[v]&&views[v].case;if(c&&!seen[c.version]){seen[c.version]=1;k++;}});if(k>1&&(n||0)<3)return fetchSet(list,(n||0)+1);});}
function poll(){return fetchSet(auto?ALL:READ).then(paint);}
function pl(x){return String(x).replace(".",",");}
function kindChip(k){return k==="hypo2"||k==="hyper2"?"bad":k==="hypo1"||k==="hyper1"?"warn":k==="range"?"ok":"";}
function keyed(el,key,fn){if(el._k===key)return;el._k=key;fn();}
// What is true now, in plain words: the subtitle never runs ahead of the case (no "brought by ZRM" while it is on the way).
function storyNow(){var k=views.K&&views.K.case,e=views.E&&views.E.case,mz=views.M&&views.M.case&&views.M.case.zrm;if(!k)return "";var hypo=k.scenario==="hypo",det=!!(k.sensor&&k.sensor.detected),sr=e&&e.sor;
 var cx=k.circumstances||{},pl=k.scene&&k.scene.atName?k.scene.atName:"";
 if(!k.progress.open)return "Sprawa zamknięta: zadania po epizodzie potwierdzone.";
 if(mz&&mz.decision==="stay")return "ZRM zostawił pacjenta na miejscu ("+pl.toLowerCase()+") z dorosłym, który go obserwuje. Karta z wyjazdu trafia do poradni.";
 if(sr&&sr.discharged)return sr.decision==="admit"?"Po leczeniu na oddziale wypis do domu. Poradnia prowadzi dalej.":"Wypis z SOR do domu po obserwacji. Poradnia prowadzi dalej i wysyła zadania.";
 var who=k.context&&k.context.adult?"pacjenta":"dziecka";
 if(noGuardian())return "Na oddziale: szpital nie nawiązał kontaktu z rodziną, nie ma komu przekazać "+who+". Wypis niemożliwy, sprawa otwarta.";
 if(sr&&sr.decision==="admit")return "Przyjęty na oddział decyzją lekarza SOR. Wypis po leczeniu"+(sr.guardian?" i po kontakcie z rodziną (nie ma komu przekazać "+who+")":"")+".";
 if(sr&&sr.decision)return "Decyzja lekarza SOR: "+sr.decisionText+".";
 if(sr&&sr.arrived)return hypo?"Na SOR, przywieziony przez ZRM. Ocena i obserwacja.":"Na SOR, przywieziony przez rodziców.";
 if(mz&&mz.decision==="transport")return "ZRM wiezie pacjenta na SOR: spełnione kryterium transportu.";
 if(mz&&mz.assessed)return "ZRM ocenił pacjenta. Decyzja o transporcie należy do kierownika zespołu.";
 if(mz&&mz.arrived)return cx.glucagon==="given"?"ZRM na miejscu. Glukagon podano przed przyjazdem według planu. Zespół ocenia pacjenta.":cx.glucagon==="expired"?"ZRM na miejscu. Glukagon był przeterminowany i nie został podany; zespół leczy według własnych procedur.":"ZRM na miejscu. Nikt nie mógł podać glukagonu; zespół leczy według własnych procedur.";
 if(det&&hypo)return cx.adult===false?"Alarm z czujnika: "+pl.toLowerCase()+", bez dorosłego obok. Aplikacja udostępnia ratownikom miejsce (symulacja), karetkę wysyła dyspozytor 112.":cx.glucagon==="expired"?"Alarm z czujnika. Glukagon na miejscu jest przeterminowany; karetkę wysyła dyspozytor 112.":"Alarm z czujnika ("+String(k.variantLabel||"").toLowerCase()+"). Dorosły podaje glukagon według planu, karetkę wysyła dyspozytor 112.";
 if(det)return cx.pump?"Hiperglikemia po awarii pompy. Rodzice jadą z pacjentem na SOR.":"Hiperglikemia w domu. Rodzice jadą z pacjentem na SOR.";
 return "Miejsce: "+pl.toLowerCase()+". Czujnik przesyła odczyty co 5 minut.";}
// After the patient is home the last sensor value belongs to the episode: it is never shown as today's fresh reading.
// In hospital and nobody of the family reached: the patient is not discharged and the case stays open.
// Admitted and not yet discharged: the patient is on a ward, which the SOR system still speaks for in the demo.
// The demo trace ends at the alarm: once the crew or the SOR is with the patient, that value is the alarm's, not today's;
// the glucose is measured on the spot from then on. Returns who measures, or "".
function measuredBy(s){var z=views.M&&views.M.case&&views.M.case.zrm,e=views.E&&views.E.case;if(!s||!s.ended||!s.detected)return "";return e&&e.sor&&e.sor.arrived?"SOR":z&&z.arrived?"ZRM":"";}
function onWard(){var e=views.E&&views.E.case;return !!(e&&e.sor&&e.sor.decision==="admit"&&!e.sor.discharged);}
function noGuardian(){var e=views.E&&views.E.case,g=e&&e.sor&&e.sor.guardian;return !!(g&&g.last&&g.last.result==="none"&&!e.sor.discharged);}
function pastEpisode(){var k=views.K&&views.K.case,e=views.E&&views.E.case,mz=views.M&&views.M.case&&views.M.case.zrm;return !!(k&&(!k.progress.open||(e&&e.sor.discharged)||(mz&&mz.decision==="stay")));}
// ---- Tabs ----
function show(r){cur=r;if(r==="S")kickChaos();var mn=document.querySelector("main");if(!reduced){mn.classList.remove("beam");void mn.offsetWidth;mn.classList.add("beam");}["S","K","E","M","C"].forEach(function(x){$("d"+x).dataset.on=x===r?"1":"0";$("t"+x).setAttribute("aria-selected",x===r?"true":"false");});
 var u=new URL(location.href);u.searchParams.set("rola",Object.keys(ROLES).filter(function(k){return ROLES[k]===r;})[0]);u.searchParams.delete("start");if(history.replaceState)history.replaceState(null,"",u.pathname+u.search);}
["S","K","E","M","C"].forEach(function(r){$("t"+r).onclick=function(){follow=false;show(r);};});
// ---- Common strip ----
function paintFlow(){var v=views.K,k=v&&v.case,ms=k?k.progress.milestones:(v?v.milestones:[]);var first=-1;ms.forEach(function(m,i){if(!m.done&&first<0)first=i;});
 keyed($("steps"),JSON.stringify(ms.map(function(m){return (m.done?1:0)+(m.skipped?2:0);})),function(){$("steps").replaceChildren.apply($("steps"),ms.map(function(m,i){return h("li",{"data-done":m.done?"1":"0","data-skip":m.skipped?"1":"0","data-now":k&&i===first&&k.progress.open?"1":"0",title:m.label+(m.skipped?" (nie dotyczy tej sprawy)":""),text:(i+1)+". "+m.label});}));
  // On a phone the strip scrolls sideways: bring the stage that is on now (or the last one done) into view, so the
  // strip does not keep showing stage 1 while the case is at stage 5 or closed.
  var ol=$("steps"),on=ol.querySelector('[data-now="1"]')||[].slice.call(ol.querySelectorAll('[data-done="1"]')).pop();
  if(on&&ol.scrollWidth>ol.clientWidth+1){var x=ol.scrollLeft+on.getBoundingClientRect().left-ol.getBoundingClientRect().left-12;if(ol.scrollTo)ol.scrollTo({left:Math.max(0,x),behavior:"smooth"});else ol.scrollLeft=Math.max(0,x);}});
 var l=$("lead");if(k){keyed(l,k.owner+(k.progress.open?"o":"c")+(onWard()?"w":"")+(noGuardian()?"g":""),function(){l.replaceChildren(k.progress.open?"Prowadzi: ":"Sprawa: ",h("b",{"data-o":k.owner,text:k.progress.open?(k.owner==="E"?(onWard()?"Oddział szpitala":"SOR"):k.owner==="M"?"ZRM":"Poradnia"):"Pętla zamknięta"}),noGuardian()?" · sprawa otwarta":"");});}else txt("lead","");
 $("off").dataset.on=online?"0":"1";$("auto").textContent=auto?"■ Zatrzymaj":"▶ Odtwórz przebieg";$("auto").dataset.on=auto?"1":"0";$("newHypo").disabled=busy;$("newDka").disabled=busy;$("newVariant").disabled=busy;fillVariants(views.K);
 $("tempoLive").setAttribute("aria-pressed",stepMode?"false":"true");$("tempoStep").setAttribute("aria-pressed",stepMode?"true":"false");$("next").hidden=!(stepMode&&auto);$("next").disabled=!nextGo;
 var nr=$("narr");nr.hidden=!stepMode;if(stepMode){if(!k)txt("narr","Krok po kroku: naciśnij „Odtwórz przebieg”, a potem „Dalej”, aby przejść sprawę etap po etapie.");else{var at=first<0?ms.length:first;txt("narr",k.progress.open?"Etap "+Math.min(at+1,ms.length)+" z "+ms.length+(ms[at]?": "+ms[at].label+". ":". ")+(!auto?"Naciśnij „Odtwórz przebieg”, aby iść dalej.":nextGo?"Naciśnij „Dalej”, aby przejść do następnego kroku.":"System wykonuje krok…"):"Wszystkie etapy za nami. Pętla opieki zamknięta.");}}}
// ---- Actions for K and E ----
function acts(r){var box=$("a"+r),v=views[r],k=v&&v.case,next=k&&k.next?k.next.filter(function(s){return STEP[s.split(":")[0]];}):[];
 keyed(box,next.join(",")+"|"+busy+"|"+auto,function(){var out=[];next.forEach(function(s,i){var st=s.split(":")[0];var b=h("button",{cls:i?"ghost":"",text:STEP[st],"data-step":s});b.disabled=busy||auto||!online;b.onclick=function(){doStep(r,s,FIRST[st]);};out.push(b);
  if(ALT[st]){var a2=h("button",{cls:"ghost",text:ALT[st][1],"data-step":st+"-"+ALT[st][0]});a2.disabled=b.disabled;a2.onclick=function(){doStep(r,s,ALT[st][0]);};out.push(a2);}});box.replaceChildren.apply(box,out);});}
function doStep(r,s,result){var v=views[r],k=v&&v.case;if(!k)return Promise.resolve();var p=s.split(":");var b={step:p[0],version:k.version,role:r};if(p[1])b.task=p[1];
 if(p[0]==="assess")b.labs=v.demoLabs;if(p[0]==="contact")b.result="ok";if(result)b.result=result;
 if(p[0]==="observe")b.findings=v.demoFindings;if(p[0]==="zrmAssess")b.findings=k.demoFindings;busy=true;paint();
 return api(r,"/api/loop/step",b).catch(function(){}).then(function(){busy=false;return poll();});}
// ---- Clinic ----
function emp(id,on){var d=$(id),x=on?"1":"0";if(d&&d.dataset.empty!==x)d.dataset.empty=x;}
function paintK(){var v=views.K,k=v&&v.case;emp("dK",!k);if(!k){var kc0=$("kR").closest("[data-w]");if(kc0.hasAttribute("data-alert")){kc0.removeAttribute("data-alert");applyLayout();}txt("kTitle","Pacjent");txt("kSub","Gabinet czeka na sprawę.");return;}
 txt("kTitle",k.patient.name+", "+yearsPl(k.patient.age));txt("kSub",storyNow());
 var s=k.sensor,l=s&&s.last,past=pastEpisode();var g=$("kG");keyed(g,l?l.mgdl+"|"+s.stale+past:"none",function(){g.replaceChildren(l?String(l.mgdl):"–",h("small",{text:"mg/dl"}));g.className="num"+(s&&(s.stale||past)?" stale":"");});
 txt("kGl",past?"Ostatni odczyt z epizodu":"Glukoza teraz (czujnik)");
 txt("kGs",!l?"brak odczytu":past?"zapis z czasu epizodu; pokaz nie odtwarza odczytów po powrocie":s.lost?(s.stale?"stary odczyt: brak danych z czujnika (to nie awaria serwera)":"brak sygnału czujnika"):"świeży odczyt · "+l.minute+". minuta zapisu"+(s.change!=null?" · "+(s.change>0?"+":"")+s.change+" mg/dl w 5 min":""));
 txt("kD",s&&s.detected?s.detected.text.split(":")[0]:"brak alarmu");txt("kDs",s&&s.detected?"z czujnika, wykryto "+tf.format(s.detected.at)+" · "+(s.kindText||""):"progi konsensusu ATTD 2019");
 var m=k.clinic.metrics,p=m&&m.percent;keyed($("kT"),p?String(p.inRange):"none",function(){$("kT").replaceChildren(p?pl(p.inRange.toFixed(0)):"–",h("small",{text:"%"}));
  $("kTb").replaceChildren.apply($("kTb"),p?[["veryLow","#b91c1c"],["low","#f87171"],["inRange","#22c55e"],["high","#fbbf24"],["veryHigh","#f97316"]].map(function(x){return h("span",{style:"width:"+p[x[0]]+"%;background:"+x[1]});}):[]);});
 txt("kTs",p?"cel >70% · poniżej zakresu "+pl(p.below.toFixed(1))+"% · GMI "+pl(m.gmi)+"%":"raport CGM");
 var rs=k.rescue;if(rs){var ex=rs.items.filter(function(i){return i.status==="expired";}).length,so=rs.items.filter(function(i){return i.status==="soon";}).length;
  txt("kR",ex?ex+" przeterminowany":"wszystkie ważne");var kc=$("kR").closest("[data-w]");if(!!ex!==kc.hasAttribute("data-alert")){if(ex)kc.setAttribute("data-alert","1");else kc.removeAttribute("data-alert");applyLayout();}$("kR").style.color=ex?"var(--bad-ink,var(--bad))":"var(--ok-ink,var(--ok))";txt("kRs",(so?so+" kończy się termin · ":"")+(rs.nearest?"najbliższy ważny: "+rs.nearest.keeper:"brak ważnego glukagonu w pobliżu"));}
 drawChart(s);
 var msgs=$("kMsgs");keyed(msgs,JSON.stringify(k.msgs.map(function(x){return x.id+x.status;})),function(){msgs.replaceChildren.apply(msgs,k.msgs.length?k.msgs.slice().reverse().map(function(x){
  var c=x.status==="accepted"?"ok":x.status==="failed"?"bad":x.status==="pending"?"blue":"warn";return h("li",null,h("b",{text:x.title}),h("span",{cls:"chip "+c,text:x.status==="accepted"?"przejęta":x.status==="read"?"odczytana":x.status==="delivered"?"dostarczona":x.status==="failed"?"nie dostarczono":"w drodze"}),h("small",{text:(x.from==="K"?"poradnia → SOR":x.from==="M"?"ZRM → poradnia":"SOR → poradnia")+" · "+tf.format(x.sent)+" · "+x.statusText}));}):[h("li",{cls:"empty",text:"Brak wiadomości. SOR zapyta o kartę przy przyjęciu."})]);});
 var pv=k.clinic.plan;txt("kPv","wersja "+pv.version);var nTasks=k.net&&k.net.all?k.net.all.length:0;txt("kMoreN",pv.recs.length+" "+(pv.recs.length===1?"rekomendacja":pv.recs.length>1&&pv.recs.length<5?"rekomendacje":"rekomendacji")+(nTasks?" · zadania: "+nTasks:""));var rc=$("kRecs");keyed(rc,pv.version+"|"+pv.recs.length,function(){rc.replaceChildren.apply(rc,pv.recs.slice(0,4).map(function(r){return h("li",null,h("span",{cls:"chip "+(r.priority==="pilne"?"bad":r.priority==="ważne"?"warn":"blue"),text:r.priority}),h("span",null,h("b",{text:r.finding}),h("small",{text:"Do rozważenia: "+r.consider})));}));});
 var tasks=k.net&&k.net.all?k.net.all:[];var nt=$("kNet");keyed(nt,JSON.stringify(tasks.map(function(t){return t.id+t.status;})),function(){nt.replaceChildren.apply(nt,tasks.length?tasks.map(function(t){
  var c=t.status==="done"?"ok":t.status==="overdue"||t.status==="declined"||t.status==="failed"?"bad":t.status==="taken"?"blue":"warn";return h("li",null,h("b",{text:t.title+" · "+t.toName}),h("span",{cls:"chip "+c,text:t.statusText}));}):[h("li",{cls:"empty",text:"Zadania dla POZ, zespołów i wolontariuszy pojawią się po przejęciu wypisu."})]);});}
function drawChart(s){var g=$("kChart");keyed(g,s?s.readings.length+"|"+(s.detected?1:0):"none",function(){var W=760,H=250,L=40,R=12,T=12,B=26,lo=30,hi=s&&s.readings.length?Math.max(270,Math.ceil((Math.max.apply(null,s.readings.map(function(r){return r.mgdl;}))+30)/10)*10):420,n=s?s.total:16,out=[];
 var X=function(i){return L+(W-L-R)*i/(n-1);},Y=function(v){return T+(H-T-B)*(1-(Math.min(hi,Math.max(lo,v))-lo)/(hi-lo));};
 var defs=svg("defs",{}),gr=svg("linearGradient",{id:"ga",x1:"0",y1:"0",x2:"0",y2:"1"});gr.append(svg("stop",{offset:"0","stop-color":"#4d8dff","stop-opacity":".35"}),svg("stop",{offset:"1","stop-color":"#4d8dff","stop-opacity":"0"}));defs.append(gr);out.push(defs);
 out.push(svg("rect",{x:L,y:Y(180),width:W-L-R,height:Y(70)-Y(180),fill:"rgba(52,211,153,.10)",rx:"6"}));
 [54,70,180,250].forEach(function(v){out.push(svg("line",{x1:L,x2:W-R,y1:Y(v),y2:Y(v),stroke:v===54||v===250?"rgba(251,113,133,.45)":"rgba(140,170,255,.18)","stroke-dasharray":"4 4"}));var t=svg("text",{x:"4",y:Y(v)+4});t.textContent=String(v);out.push(t);});
 var t0=svg("text",{x:L,y:H-6});t0.textContent="0 min";out.push(t0);var t1=svg("text",{x:W-R,y:H-6,"text-anchor":"end"});t1.textContent=((n-1)*5)+" min (czas rzeczywisty zapisu)";out.push(t1);
 if(s&&s.readings.length){var pts=s.readings.map(function(r){return X(r.i).toFixed(1)+","+Y(r.mgdl).toFixed(1);});var f=s.readings[0],l=s.readings[s.readings.length-1];
  out.push(svg("polygon",{class:"area",points:X(f.i)+","+Y(lo)+" "+pts.join(" ")+" "+X(l.i)+","+Y(lo)}));out.push(svg("polyline",{class:"ln",points:pts.join(" ")}));
  if(s.detected){var d=s.readings.filter(function(r){return r.at===s.detected.at;})[0];if(d)out.push(svg("line",{class:"det",x1:X(d.i),x2:X(d.i),y1:T,y2:H-B}));}
  out.push(svg("circle",{class:"dotr",cx:X(l.i),cy:Y(l.mgdl),r:"9"}),svg("circle",{class:"dot",cx:X(l.i),cy:Y(l.mgdl),r:"7"}));}
 g.replaceChildren.apply(g,out);});}
// ---- SOR ----
// SOR card: its own view gets the crew's card only with the patient, so a crew that left the patient at home is read
// from the crew's view on this desk; the card then says the patient is not coming instead of "w drodze".
function paintE(){var v=views.E,k=v&&v.case;emp("dE",!k);if(!k){txt("eTitle","Pacjent");txt("eSub","Brak zapowiedzianego pacjenta.");return;}var sr=k.sor;
 txt("eTitle",k.patient.name+", "+yearsPl(k.patient.age));txt("eSub",storyNow());
 var mz=views.M&&views.M.case&&views.M.case.zrm,left=!sr.arrived&&!!(mz&&mz.decision==="stay");txt("eA",sr.arrived?"przyjęty "+tf.format(sr.arrived):left?"nie przyjeżdża":"w drodze");txt("eAs",sr.arrived?"SOR zapytał poradnię o kartę":left?"zespół ZRM zostawił pacjenta na miejscu":sr.monitor&&sr.monitor.stage==="transport"?"karetka w drodze: dane i dojazd w monitorze ZRM":"zapowiedź z poradni; czas dojazdu zależy od ZRM");
 txt("eP",sr.package?"jest":sr.packageStatus||"–");txt("ePs",sr.packageStatus||"SOR prosi o kartę przy przyjęciu");
 txt("eT",sr.triaged?(sr.triageWithClinicData?"z kartą poradni":"bez karty poradni"):sr.arrived?"do wykonania":"–");txt("eTs",sr.triaged?tf.format(sr.triaged):"z danymi poradni albo bez nich");
 var c=sr.classification;txt("eC",!c?"–":c.kind==="dka"?(c.dka?"DKA, postać "+c.severity:"bez kryteriów DKA"):(c.level?"hipoglikemia, poziom "+c.level:"bez hipoglikemii"));txt("eCs",c?"kryteria poniżej · rozpoznanie stawia lekarz":"ISPAD / ATTD, z kryteriami");
 keyed($("ePk"),sr.package?"p"+sr.package.signals.length:"none"+(sr.packageStatus||""),function(){var p=sr.package;if(!p){$("ePk").replaceChildren(h("ul",{cls:"list"},h("li",{cls:"empty",text:sr.packageStatus?"Karta: "+sr.packageStatus+".":"Karta przyjdzie po zapytaniu przy przyjęciu."})));return;}
  var pc=p.metrics.percent,ul=h("ul",{cls:"list"},h("li",null,h("b",{text:"Czas w zakresie (14 dni)"}),h("span",{cls:"chip ok",text:pl(pc.inRange.toFixed(0))+"%"})),h("li",null,h("b",{text:"Poniżej 54 mg/dl"}),h("span",{cls:"chip bad",text:pl(pc.veryLow.toFixed(1))+"%"})),
   h("li",null,h("b",{text:"GMI"}),h("span",{cls:"chip",text:pl(p.metrics.gmi)+"%"})));(p.signals||[]).forEach(function(x){ul.append(h("li",null,h("b",{text:x.text||String(x)}),h("span",{cls:"chip warn",text:"sygnał"})));});$("ePk").replaceChildren(ul);});
 keyed($("eCr"),c?"c"+c.criteria.length:"none",function(){$("eCr").replaceChildren(c?h("div",null,h("b",{text:c.summary}),h.apply(null,["ul",{cls:"crit"}].concat(c.criteria.map(function(x){return h("li",{"data-met":x.met?"1":"0",text:x.text+": "+x.value});})))):h("ul",{cls:"list"},h("li",{cls:"empty",text:"Wyniki pojawią się po ocenie."})));});
 var z=sr.zrm;keyed($("eZ"),z?"z"+z.decision+(z.criteria?z.criteria.criteria.filter(function(x){return x.met;}).length:""):"none"+k.scenario,function(){$("eZ").replaceChildren(z&&z.criteria?critBox(z.criteria,"Decyzja zespołu: "+(z.decisionText||"–")+"."):
  h("ul",{cls:"list"},h("li",{cls:"empty",text:k.scenario==="dka"?"W tej sprawie nie jechała karetka: przywieźli rodzice.":"Karta zespołu przyjdzie razem z pacjentem."})));});
 var dc=sr.criteria;keyed($("eD"),(dc?dc.summary:"none")+"|"+(sr.decision||""),function(){$("eD").replaceChildren(dc?critBox(dc,sr.decision?"Decyzja lekarza: "+sr.decisionText+".":"Decyzję podejmuje lekarz: wypis do domu albo przyjęcie na oddział."):
  h("ul",{cls:"list"},h("li",{cls:"empty",text:"Po ocenie i obserwacji system pokaże kryteria przyjęcia. Decyzja należy do lekarza."})));});}
// ---- SOR: "Monitor ZRM" (lib/sor-monitor.mjs, view E sor.monitor) ----
// The crew's data from the transport decision on, the ambulance on the drawn map. While the server does not answer the
// values stay as last received and the ambulance stops where it was last known: a server loss is not a loss of the crew's data.
var WAVE=(function(){var d="M0 30",x=0;while(x<600){d+="H"+(x+40)+"L"+(x+46)+" 24L"+(x+52)+" 30H"+(x+62)+"L"+(x+66)+" 36L"+(x+71)+" 6L"+(x+76)+" 44L"+(x+81)+" 30H"+(x+96)+"Q"+(x+106)+" 18 "+(x+116)+" 30";x+=150;}return d+"H600";})();
function monMs(ms){var s=Math.ceil(ms/1000);return s<=0?"za chwilę":"za ~"+s+" s";}
function paintMon(){var v=views.E,k=v&&v.case,m=k&&k.sor&&k.sor.monitor,card=$("eMon");if(!card)return;
 var st=m?m.stage:"none";if(card.dataset.stage!==st)card.dataset.stage=st;var off=online?"0":"1";if(card.dataset.off!==off)card.dataset.off=off;
 var d=m&&m.data,tr=m&&m.track;
 txt("eMonSt",!m?"–":st==="transport"?"karetka w drodze na SOR":st==="handed"?"przekazany":st==="stay"?"nie przyjeżdża":st==="scene"?"zespół na miejscu":st==="assessed"?"zespół ocenił":st==="dispatched"?"zespół jedzie do pacjenta":st==="noCrew"?"bez karetki":"brak zgłoszenia");
 txt("eMonTxt",(m?m.stageText:"Brak zgłoszenia ZRM w tej sprawie.")+(!online&&d?" Brak połączenia z serwerem: pokazuję ostatnie dane, karetka zatrzymana w ostatnim znanym miejscu.":""));
 var g=d&&d.glucose,cg=g&&g.crew;txt("eMonG",cg?String(cg.mgdl):"–");$("eMonG").parentNode.dataset.old=cg&&cg.old?"1":"0";
 txt("eMonGs",!g?"glikemia kontrolna zespołu":(cg?cg.text+" · "+tf.format(cg.at):"zespół nie zapisał pomiaru")+(g.alarm?" · alarm: "+g.alarm.mgdl+" mg/dl o "+tf.format(g.alarm.at)+" (nie bieżący)":"")+(g.change!=null?" · zmiana "+(g.change>0?"+":"")+g.change:""));
 var vt=d&&d.vitals;txt("eMonHr",vt?String(vt.hr):"–");txt("eMonSp",vt?String(vt.spo2):"–");txt("eMonBp",vt?vt.sys+"/"+vt.dia:"–");txt("eMonRr",vt?String(vt.rr):"–");
 ["eMonHr","eMonSp","eMonBp","eMonRr"].forEach(function(id){$(id).parentNode.dataset.old=vt&&vt.old?"1":"0";});
 var w=$("eMonWave"),wd=vt?WAVE:"M0 30H600";if(w.getAttribute("d")!==wd)w.setAttribute("d",wd);
 txt("eMonV",vt?"Parametry: "+vt.crew+" · pomiar "+tf.format(vt.at)+(vt.old?" · stary pomiar":"")+". "+vt.note:"Dane z karetki pojawią się z decyzją zespołu o transporcie na SOR.");
 keyed($("eMonGiven"),d?JSON.stringify(d.given):"none"+st,function(){$("eMonGiven").replaceChildren.apply($("eMonGiven"),d?d.given.map(function(x){return h("li",null,h("b",{text:x.what}),
  h("span",{cls:"chip "+(x.status==="given"?"ok":x.status==="card"?"":"warn"),text:x.status==="given"?"podany":x.status==="card"?"karta ZRM":"nie podano"}),h("small",{text:x.text+(x.window?" · między alarmem "+tf.format(x.window.from)+" a przyjazdem zespołu "+tf.format(x.window.to)+"; dokładnej godziny system nie zna":"")}));}):
  [h("li",{cls:"empty",text:st==="stay"?"Pacjent nie przyjeżdża: dane zostają w karcie dla poradni.":"Po decyzji o transporcie."})]);});
 keyed($("eMonState"),d?JSON.stringify(d.state):"none"+st,function(){$("eMonState").replaceChildren.apply($("eMonState"),d?d.state.map(function(x){return h("li",{"data-alert":x.alert?"1":"0"},h("b",{text:x.label}),h("span",{cls:"chip"+(x.alert?" bad":""),text:x.value}));}):
  [h("li",{cls:"empty",text:st==="stay"?"Brak danych: pacjent nie przyjeżdża.":"Po decyzji o transporcie."})]);});
 var ev=m?m.events:[];keyed($("eMonEv"),JSON.stringify(ev),function(){$("eMonEv").replaceChildren.apply($("eMonEv"),ev.length?ev.map(function(x){return h("li",null,h("b",{text:x.text}),h("span",{cls:"chip",text:tf.format(x.at)}));}):[h("li",{cls:"empty",text:m&&m.involved===false?"Bez karetki w tej sprawie.":"Czeka na alarm."})]);});
 drawMon(v,m);}
function drawMon(v,m){var g=$("eMonMap"),tr=m&&m.track,dm=v&&v.district;if(!g||!dm)return;
 if(!g._base){g._base=1;var base=[];dm.roads.forEach(function(r){base.push(svg("polyline",{class:"rd",points:r.pts.map(function(p){return p.x+","+p.y;}).join(" ")}));});var lay=svg("g",{id:"eMonLay"});base.push(lay);g.replaceChildren.apply(g,base);}
 var lay=$("eMonLay"),out=[],now=Date.now()+offset,f=0,eta=null;
 if(tr&&tr.leg){f=online?Math.min(1,Math.max(0,(now-tr.since)/tr.durationMs)):tr.fraction;eta=online?Math.max(0,tr.since+tr.durationMs-now):tr.etaMs;}else if(tr&&tr.phase==="handed")f=1;
 var leg=tr&&tr.leg;if(leg){out.push(svg("polyline",{class:"leg",points:leg.map(function(p){return p.x+","+p.y;}).join(" ")}));}
 var P={};dm.places.forEach(function(p){P[p.id]=p;});var dest=null;dm.places.forEach(function(p){if(p.kind==="sor"&&(!leg||(p.x===leg[leg.length-1].x&&p.y===leg[leg.length-1].y)))dest=dest||p;});
 dm.places.filter(function(p){return p.kind==="sor";}).forEach(function(p){var gg=svg("g",{class:"pl",transform:"translate("+p.x+" "+p.y+")"});var t=svg("text",{y:"-22"});t.textContent=p===dest?"SOR (cel)":"SOR";gg.append(svg("circle",{r:p===dest?"14":"9",fill:p===dest?"#fb7185":"#64748b"}),t);out.push(gg);});
 if(leg){var a=along(leg,f);var vg=svg("g",{class:"amb",transform:"translate("+a.x.toFixed(1)+" "+a.y.toFixed(1)+")"});var vt=svg("text",{y:"8"});vt.textContent="ZRM";vg.append(svg("rect",{x:"-34",y:"-18",width:"68",height:"36",rx:"9"}),vt);out.push(vg);}
 lay.replaceChildren.apply(lay,out);
 txt("eMonEta",tr&&tr.phase==="handed"?"na SOR":leg?(f>=1?"na podjeździe":monMs(eta||0)):"–");
 txt("eMonEtas",tr&&tr.phase==="handed"?"przekazany "+tf.format(views.E.case.sor.arrived):leg?(online?"przyjazd w tempie pokazu; prawdziwy czas podaje zespół":"brak połączenia: ostatnia znana pozycja"):m&&m.stage==="dispatched"?"karetka jedzie do pacjenta; śledzenie od decyzji o transporcie":"przyjazd na SOR");
 var b=$("eMonBar"),bw=Math.round(f*100)+"%";if(b.style.width!==bw)b.style.width=bw;}
// Criteria after glucagon (the crew on the scene, the SOR after observation): which ones are met, where they point, the sources.
function critBox(c,head){return h("div",null,h("b",{text:c.summary}),c.criteria.length?h.apply(null,["ul",{cls:"crit"}].concat(c.criteria.map(function(x){return h("li",{"data-met":x.met?"1":"0",text:x.text+": "+x.value});}))):null,
 head?h("p",{cls:"note",text:head}):null,h("p",{cls:"note",text:c.note}));}
// ---- SOR: case summary (POST /api/loop/summary, on a button press only) ----
var sumRes=null,sumBusy=false,SUM0=$("eSumTxt").textContent,NOTE0=$("eSumNote").textContent;
function paintSum(){var k=views.E&&views.E.case,b=$("eSumBtn");if(!b)return;b.disabled=!k||sumBusy;txt("eSumBtn",sumBusy?"Przygotowuję…":sumRes?"Przygotuj ponownie":"Przygotuj podsumowanie");
 if(sumRes&&(!k||sumRes.caseId!==k.id)){sumRes=null;keyed($("eSumTxt"),"none",function(){$("eSumTxt").replaceChildren(h("p",{cls:"empty",text:SUM0}));});txt("eSumNote",NOTE0);}
 var old=!!(sumRes&&k&&sumRes.caseVersion!==k.version);var card=$("eSum");if(card.dataset.old!==(old?"1":"0"))card.dataset.old=old?"1":"0";
 if(!sumRes){txt("eSumSrc","nie przygotowano");if($("eSumSrc").className!=="chip")$("eSumSrc").className="chip";return;}
 txt("eSumSrc",sumRes.source==="ai"?"wygenerowane przez AI, do weryfikacji przez lekarza":"szablon, bez AI");var sc="chip"+(sumRes.source==="ai"?" blue":"");if($("eSumSrc").className!==sc)$("eSumSrc").className=sc;
 txt("eSumNote",(old?"Sprawa zmieniła się od przygotowania tego podsumowania (stan z "+tf.format(sumRes.generatedAt)+"). ":"Stan z "+tf.format(sumRes.generatedAt)+". ")+sumRes.label+(sumRes.why?" "+sumRes.why:"")+" "+sumRes.notes.join(" "));
 keyed($("eSumTxt"),sumRes.caseVersion+"|"+sumRes.generatedAt,function(){$("eSumTxt").replaceChildren.apply($("eSumTxt"),sumRes.text.split(/\n+/).filter(Boolean).map(function(l){return h("p",{text:l});}));});}
$("eSumBtn").onclick=function(){var k=views.E&&views.E.case;if(!k||sumBusy)return;sumBusy=true;paintSum();var id=k.id;
 api("E","/api/loop/summary",{role:"E"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.error||"http");return j;});})
 .then(function(j){j.caseId=id;sumRes=j;}).catch(function(e){txt("eSumNote","Nie udało się przygotować podsumowania: "+(e&&e.message||"brak połączenia")+". Spróbuj ponownie.");})
 .then(function(){sumBusy=false;paintSum();});};
// ---- ZRM ----
function paintM(){var v=views.M,k=v&&v.case;var ban=$("mBan");var noCall=!!k&&k.involved&&!k.detected&&!(k.zrm&&k.zrm.arrived);emp("dM",!k||noCall);txt("mNone",noCall?"Brak zgłoszenia dla zespołu. Wyjazd zleca dyspozytor medyczny, poza tym systemem.":"Brak sprawy. Wybierz wariant u góry i naciśnij „▶ Odtwórz przebieg”.");
 if(!k){txt("mTitle","Brak zgłoszenia");ban.hidden=true;return;}
 ban.hidden=k.involved;if(!k.involved)txt("mBan","W tej sprawie ZRM nie jedzie: "+k.by.charAt(0).toLowerCase()+k.by.slice(1)+". Pulpit pokazuje tylko, że nic nie czeka na zespół.");
 var z=k.zrm,st=!k.involved?"nie dotyczy":!k.detected&&!(z&&z.arrived)?"czeka":z&&z.decision==="stay"?"zostaje na miejscu":k.arrived?"przekazano na SOR":z&&z.decision==="transport"?"transport na SOR":z&&z.assessed?"decyzja":z&&z.arrived?"ocena na miejscu":"w drodze";
 txt("mTitle",k.involved&&k.detected?k.patient.name+", "+yearsPl(k.patient.age):"Brak zgłoszenia");txt("mSub",k.involved&&k.detected?storyNow():"Wyjazd zleca dyspozytor medyczny, poza tym systemem. Pulpit tylko pokazuje dane.");
 txt("mS",st);txt("mSs",z&&z.decision==="stay"?(k.context&&k.context.adult?"pacjent z bliską osobą":"dziecko z dorosłym")+" · karta do poradni: "+(z.card?z.card.statusText:"–"):k.arrived?"przyjęcie "+tf.format(k.arrived)+" · "+k.destination:z&&z.arrived?"na miejscu od "+tf.format(z.arrived):k.detected?"cel: "+k.atName:"brak zgłoszenia");
 txt("mP",k.arrived?"SOR":k.atName);txt("mPs","schemat dzielnicy, bez GPS i adresów");
 var r=k.reading;keyed($("mG"),r?r.mgdl+"|"+r.stale:"none",function(){$("mG").replaceChildren(r?String(r.mgdl):"–",h("small",{text:"mg/dl"}));$("mG").className="num"+(r&&r.stale?" stale":"");});
 txt("mGs",r?(r.stale?"stary odczyt":"świeży odczyt")+" · "+(r.kindText||""):"z czujnika pacjenta");
 var n=k.rescue.nearest;txt("mR",n?n.keeper:"brak");txt("mRs",(k.rescue.local&&k.rescue.local.status==="expired"?"glukagon na miejscu przeterminowany · ":"")+(n?n.statusText+" · termin "+n.expires:"przeterminowany nie jest podpowiadany"));
 var info=$("mInfo"),loc=k.location;keyed(info,k.id+"|"+(k.detected?1:0)+(k.arrived?1:0)+"|"+(loc?loc.text:""),function(){info.replaceChildren(
  loc?h("li",{id:"mLoc","data-fresh":loc.fresh?"1":"0"},h("b",{text:"Miejsce: "+loc.name}),h("span",{cls:"chip"+(loc.fresh?" blue":" warn"),text:loc.ended!=null?"udostępnianie zakończone":loc.fresh?"udostępniane teraz":"ostatnie znane"}),h("small",{text:loc.text+" "+loc.source+" "+loc.who})):h("li",{id:"mLoc",cls:"empty",text:k.involved?"Miejsce pacjenta pojawi się po alarmie (symulacja, bez GPS).":"W tej sprawie zespół nie jedzie."}),
  h("li",null,h("b",{text:"Cel"}),h("span",{cls:"chip blue",text:"SOR"}),h("small",{text:k.destination+" · przyjazd zapowiada zespół"})),
  (k.arrival.blocked?h("li",{id:"mBlocked"},h("b",{text:"Dojazd"}),h("span",{cls:"chip warn",text:"karetka nie dojedzie"}),h("small",{text:k.arrival.blocked+" Zespół: "+k.by+"."})):h("li",null,h("b",{text:"Czas dojazdu w mieście"}),h("span",{cls:"chip",text:"≤ "+k.arrival.medianMin+" min mediana"}),h("small",{text:"maks. "+k.arrival.maxMin+" min · "+k.arrival.source})))
  ,h("li",null,h("b",{text:"Leki"}),h("span",{cls:"chip warn",text:"bez dawek"}),h("small",{text:"System pokazuje tylko, gdzie jest ważny glukagon. Postępowanie należy do zespołu."})));});
 txt("mNote","Zespół widzi miejsce, ostatni odczyt i zapasy w pobliżu; nie widzi planu leczenia ani wiadomości poradni i SOR.");
 keyed($("mCr"),k.id+"|"+(z?(z.arrived?1:0)+"|"+(z.criteria?z.criteria.summary:"")+"|"+(z.decision||""):"none"),function(){$("mCr").replaceChildren(!z?h("ul",{cls:"list"},h("li",{cls:"empty",text:"W tej sprawie zespół nie jedzie."})):z.criteria?critBox(z.criteria,z.decision?"Decyzja zespołu: "+z.decisionText+".":"Decyzja należy do kierownika zespołu: transport na SOR albo pozostawienie z dorosłym."):
  h("ul",{cls:"list"},h("li",null,h("b",{text:"Do oceny na miejscu"}),h("span",{cls:"chip blue",text:z.arrived?"teraz":"po przyjeździe"}),h("small",{text:"glikemia kontrolna, świadomość (AVPU), parametry życiowe, jedzenie i picie, wymioty, drgawki, uraz, przyczyna, czy dorosły zostanie"})),
   h("li",null,h("b",{text:"Po decyzji"}),h("span",{cls:"chip",text:"bez dawek"}),h("small",{text:"Pomiar glikemii co 15 min do ustąpienia hipoglikemii; po ciężkim epizodzie obserwacja do 36 h (ISPED 2024)."}))));});
 drawMap(v,k);}
function drawMap(v,k){var g=$("mMap"),dm=v.district;if(!g._base){g._base=1;var base=[$("mArtL")];
  var C={clinic:"#2dd4bf",sor:"#fb7185",zrm:"#fb923c",home:"#a78bfa",school:"#a78bfa"};dm.places.forEach(function(p){var col=C[p.kind]||"#64748b";var gg=svg("g",{class:"pl",transform:"translate("+p.x+" "+p.y+")",color:col});var t=svg("text",{y:C[p.kind]?"-20":"-14",class:C[p.kind]?"":"minor"});t.textContent=p.name;gg.append(svg("circle",{r:C[p.kind]?"11":"6",fill:col}),t);base.push(gg);});
  var layer=svg("g",{id:"mMove"});base.push(layer);g.replaceChildren.apply(g,base);}
 var mv=[],P={};dm.places.forEach(function(p){P[p.id]=p;});
 k.rescue.items.forEach(function(i){if(i.kind!=="glucagon")return;var p=P[i.place];if(!p)return;var gg=svg("g",{class:"gk","data-s":i.status,transform:"translate("+(p.x+20)+" "+(p.y+14)+")"});var t=svg("text",{y:"4"});t.textContent=i.status==="expired"?"G✕":"G";gg.append(svg("rect",{x:"-14",y:"-10",width:"28",height:"20",rx:"6"}),t);mv.push(gg);});
 var at=P[k.at],now=Date.now()+offset,pos=at;
 if(k.involved&&k.detected&&!k.arrived&&!(k.zrm&&k.zrm.arrived)){mv.push(svg("polyline",{class:"route",points:k.route.map(function(p){return p.x+","+p.y;}).join(" ")}));var f=Math.min(.96,(now-k.detected)/TRIP),q2=along(k.route,f);
  var vg=svg("g",{class:"veh",transform:"translate("+q2.x.toFixed(1)+" "+q2.y.toFixed(1)+")"});var vt=svg("text",{y:"5"});vt.textContent="ZRM";vg.append(svg("rect",{x:"-24",y:"-14",width:"48",height:"28",rx:"8"}),vt);mv.push(vg);}
 if(k.arrived)pos=P[k.dest||"sor"]||P.sor;if(!k.open)pos=P.dom;
 var pg=svg("g",{class:"pat",transform:"translate("+pos.x+" "+pos.y+")"});if(k.detected&&!k.arrived)pg.append(svg("circle",{class:"ring",r:"16"}));var pt=svg("text",{y:"5"});pt.textContent=k.patient.name.charAt(0);pg.append(svg("circle",{r:"15"}),pt);mv.push(pg);
 $("mMove").replaceChildren.apply($("mMove"),mv);}
function along(pts,f){var L=[],tot=0;for(var i=1;i<pts.length;i++){var d=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);L.push(d);tot+=d;}var want=tot*f;
 for(var j=0;j<L.length;j++){if(want<=L[j]){var t=L[j]?want/L[j]:0;return {x:pts[j].x+(pts[j+1].x-pts[j].x)*t,y:pts[j].y+(pts[j+1].y-pts[j].y)*t};}want-=L[j];}return pts[pts.length-1];}
// ---- Centre: data flow and the network graph ----
var SRC=[["sensor","Czujnik CGM","odczyt co 5 min","#4d8dff"],["entry","Wpis ręczny","glukometr, posiłek","#7cc4ff"],["report","Raport CGM 14 dni","metryki ATTD","#2dd4bf"],["sor","Karta z SOR","epizod i wyniki","#fb7185"],["rescue","Zapasy ratunkowe","miejsca i daty ważności","#fbbf24"]];
var OUT=[["K","PORADNIA","#2dd4bf"],["E","SOR","#fb7185"],["M","ZRM","#fb923c"],["C","PACJENT","#a78bfa"]];
function flowBase(){var g=$("sFlow"),o=[],cx=700,cy=230;
 var defs=svg("defs",{}),rg=svg("radialGradient",{id:"coreG"});rg.append(svg("stop",{offset:"0","stop-color":"#e6f1ff"}),svg("stop",{offset:".25","stop-color":"#6aa8ff"}),svg("stop",{offset:".6","stop-color":"#2f62e6","stop-opacity":".55"}),svg("stop",{offset:"1","stop-color":"#1a2f8a","stop-opacity":"0"}));defs.append(rg);o.push(defs);
 var h1=svg("text",{class:"colh",x:"40",y:"24"});h1.textContent="ŹRÓDŁA DANYCH";var h2=svg("text",{class:"colh",x:cx,y:"24","text-anchor":"middle"});h2.textContent="RDZEŃ GLUKOCARE";var h3=svg("text",{class:"colh",x:"1080",y:"24"});h3.textContent="PULPITY RÓL";o.push(h1,h2,h3);
 SRC.forEach(function(x,i){var y=50+i*84;var d="M320 "+(y+30)+" C480 "+(y+30)+" 520 "+cy+" "+(cx-95)+" "+cy;o.push(svg("path",{class:"fl",id:"fs_"+x[0],d:d,style:"--fc:"+x[3]}));});
 OUT.forEach(function(x,i){var y=44+i*106;var d="M"+(cx+95)+" "+cy+" C880 "+cy+" 930 "+(y+44)+" 1080 "+(y+44);o.push(svg("path",{class:"fl",id:"fo_"+x[0],d:d,style:"--fc:"+x[2]}));});
 SRC.forEach(function(x,i){var y=50+i*84;var gg=svg("g",{class:"src",id:"sb_"+x[0],style:"--fc:"+x[3]});gg.append(svg("rect",{x:"40",y:y,width:"280",height:"60",rx:"14"}),svg("circle",{cx:"62",cy:y+30,r:"6",fill:x[3]}));
  var t1=svg("text",{class:"t1",x:"78",y:y+26});t1.textContent=x[1];var t2=svg("text",{class:"t2",x:"78",y:y+46,id:"st_"+x[0]});t2.textContent=x[2];var v=svg("text",{class:"v",x:"306",y:y+29,id:"sv_"+x[0]});gg.append(t1,t2,v);o.push(gg);});
 var sg=svg("radialGradient",{id:"shellG",cx:".38",cy:".34"});sg.append(svg("stop",{offset:"0","stop-color":"#9cc7ff","stop-opacity":".55"}),svg("stop",{offset:".55","stop-color":"#1d3a9e","stop-opacity":".55"}),svg("stop",{offset:"1","stop-color":"#060c24","stop-opacity":".85"}));defs.append(sg);
 var stars=svg("g",{});var seed=7;var rnd=function(){seed=(seed*16807)%2147483647;return seed/2147483647;};for(var si=0;si<90;si++){var st=svg("circle",{class:"star",cx:(rnd()*1400).toFixed(0),cy:(rnd()*470).toFixed(0),r:(rnd()*1.3+.3).toFixed(2)});st.style.animationDelay=(-rnd()*4).toFixed(2)+"s";st.style.animationDuration=(3+rnd()*4).toFixed(2)+"s";stars.append(st);}o.splice(1,0,stars);
 var gd=function(id,stops,attrs){var g2=svg(attrs&&attrs.r?"radialGradient":"linearGradient",Object.assign({id:id},attrs||{x1:"0",y1:"0",x2:"0",y2:"1"}));stops.forEach(function(st){g2.append(svg("stop",{offset:st[0],"stop-color":st[1],"stop-opacity":st[2]==null?"1":st[2]}));});defs.append(g2);};
 gd("cTop",[["0","#c9dcff"],["1","#6f8cff"]]);gd("cTopA",[["0","#ffd1da"],["1","#fb7185"]]);gd("cLeft",[["0","#4f5fe0"],["1","#1e2a8a"]]);gd("cRight",[["0","#3846c2"],["1","#121a5e"]]);
 gd("platG",[["0","#6aa8ff",".55"],["1","#1a2f8a","0"]],{r:".5",cx:".5",cy:".5"});gd("beamG",[["0","#9cc7ff",".0"],["1","#9cc7ff",".35"]]);
 var core=svg("g",{class:"core",id:"sCoreG"});core.append(svg("circle",{class:"pulse",cx:cx,cy:cy,r:"150"}));
 var py=cy+58;
 for(var ri=0;ri<3;ri++){var rp=svg("ellipse",{class:"rip2",cx:cx,cy:py,rx:"90",ry:"26"});rp.style.animationDelay=(ri*1.2)+"s";core.append(rp);}
 [[150,44],[118,34],[86,25]].forEach(function(e,i){core.append(svg("ellipse",{class:i===2?"plat plat0":"plat",cx:cx,cy:py,rx:e[0],ry:e[1]}));});
 core.append(svg("polygon",{class:"beamc",points:(cx-34)+","+(py-6)+" "+(cx+34)+","+(py-6)+" "+(cx+20)+","+(cy-40)+" "+(cx-20)+","+(cy-40)}));
 var satB=svg("g",{id:"satB"});core.append(satB);
 // An isometric cube: the case, floating above its platform.
 var S=40,c0x=cx,c0y=cy-8,cube=svg("g",{class:"cube"});var P=function(x,y){return (c0x+x).toFixed(1)+","+(c0y+y).toFixed(1);};
 var top=[P(0,-S),P(S*.87,-S/2),P(0,0),P(-S*.87,-S/2)].join(" "),left=[P(-S*.87,-S/2),P(0,0),P(0,S),P(-S*.87,S/2)].join(" "),right=[P(0,0),P(S*.87,-S/2),P(S*.87,S/2),P(0,S)].join(" ");
 cube.append(svg("polygon",{class:"fl2",points:left}),svg("polygon",{class:"fr",points:right}),svg("polygon",{class:"ft",points:top}),svg("polygon",{class:"edge",points:top}),svg("polyline",{class:"edge",points:[P(-S*.87,-S/2),P(-S*.87,S/2),P(0,S),P(S*.87,S/2),P(S*.87,-S/2)].join(" ")}),svg("line",{class:"edge",x1:c0x,y1:c0y,x2:c0x,y2:c0y+S}));
 core.append(cube);var satF=svg("g",{id:"satF"});core.append(satF);
 // Labels orbiting the cube: what the core applies. Behind the cube when on the far side.
 ["ATTD 2019","ISPAD 2022","Uprawnienia ról","Pętla opieki"].forEach(function(t,i){var g2=svg("g",{class:"sat"});var w=t.length*7.4+26;g2.append(svg("rect",{x:(-w/2).toFixed(0),y:"-13",width:w.toFixed(0),height:"26",rx:"13"}),svg("circle",{cx:(-w/2+13).toFixed(0),cy:"0",r:"3.5"}));var tt=svg("text",{x:(-w/2+22).toFixed(0),y:"4.5"});tt.textContent=t;g2.append(tt);g2._a=i*Math.PI/2;satF.append(g2);});
 var ct=svg("text",{class:"ct",x:cx,y:cy+186});ct.textContent="GlukoCare";var cs=svg("text",{class:"cs",x:cx,y:cy+206,id:"sCore"});cs.textContent="czeka na dane";core.append(ct,cs);o.push(core);
 OUT.forEach(function(x,i){var y=44+i*106;var gg=svg("g",{class:"out",id:"ob_"+x[0],style:"--fc:"+x[2],tabindex:"0",role:"button","aria-label":"Otwórz pulpit "+x[1]});gg.append(svg("rect",{x:"1080",y:y,width:"290",height:"88",rx:"16"}),svg("rect",{x:"1080",y:y+16,width:"4",height:"56",rx:"2",fill:x[2],stroke:"none"}));
  var t1=svg("text",{class:"t1",x:"1100",y:y+26,fill:x[2]});t1.textContent=x[1];t1.style.fill=x[2];var v=svg("text",{class:"v",x:"1100",y:y+58,id:"ov_"+x[0]});v.textContent="–";var t2=svg("text",{class:"t2",x:"1100",y:y+78,id:"ot_"+x[0]});gg.append(t1,v,t2);
  gg.onclick=function(){show(x[0]);};gg.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();show(x[0]);}};o.push(gg);});
 o.push(svg("g",{id:"sPk"}));g.replaceChildren.apply(g,o);g._base=1;}
function setOn(id,on){var e=$(id);if(e&&e.dataset.on!==(on?"1":"0"))e.dataset.on=on?"1":"0";}
function paintS(){var vk=views.K,k=vk&&vk.case,ke=views.E&&views.E.case,km=views.M&&views.M.case,kc=views.C&&views.C.case;if(!$("sFlow")._base)flowBase();
 var s=k&&k.sensor,l=s&&s.last;
 var past=pastEpisode(),g=$("sG");keyed(g,l?l.mgdl+"|"+s.stale+past:"none",function(){g.replaceChildren(l?String(l.mgdl):"–",h("small",{text:"mg/dl"}));g.className="num"+(s&&(s.stale||past)?" stale":"");});
 txt("sGs",!l?"czujnik → GlukoCare, z placówek widzi poradnia":past?"ostatni odczyt z epizodu, nie bieżący":measuredBy(s)?"odczyt z chwili alarmu, nie bieżący; glikemię mierzy teraz "+measuredBy(s):(s.lost?"brak sygnału czujnika (to nie awaria serwera)":s.detected?"wykryto: "+s.detected.text.split(" (")[0]+(s.detected.kind==="hypo2"?" · ciężką (poziom 3) ocenia człowiek":""):"świeży odczyt, bez alarmu"));
 var ms=k?k.msgs:[],acc=ms.filter(function(m){return m.status==="accepted";}).length,fail=ms.filter(function(m){return m.status==="failed";}).length;
 keyed($("sM"),acc+"/"+ms.length,function(){$("sM").replaceChildren(String(acc),h("small",{text:"/ "+ms.length}));});txt("sMs",fail?fail+" nie dostarczono: system ponawia, sprawa otwarta":"przejęte / wysłane; wysłanie to nie dostarczenie");
 var ts=k&&k.net?k.net.all:[],dn=ts.filter(function(t){return t.status==="done";}).length;keyed($("sT"),dn+"/"+ts.length,function(){$("sT").replaceChildren(String(dn),h("small",{text:"/ "+ts.length}));});
 txt("sTs",!ts.length?"pojawią się po przejęciu wypisu":ts.some(function(t){return t.status==="overdue"||t.status==="declined";})?"po terminie lub odmowa: nadzór przekazuje dalej":"wykonane / wszystkie");
 var now=Date.now()+offset;if(k&&k.log&&k.log.length){var t0=k.log[0].at,t1=k.progress.open?now:k.log[k.log.length-1].at;keyed($("sC"),String(Math.floor((t1-t0)/1000)),function(){$("sC").replaceChildren(String(Math.floor((t1-t0)/1000)),h("small",{text:"s"}));});txt("sCs",k.progress.open?"sprawa otwarta · czasy przyspieszone (demo)":"pętla zamknięta · czasy przyspieszone (demo)");}
 else{txt("sC","–");}
 txt("sTitle",k?k.patient.name+", "+yearsPl(k.patient.age)+" · "+(!(k.sensor&&k.sensor.detected)?String(k.variantLabel||"").toLowerCase():k.scenario==="dka"?"podejrzenie kwasicy":"hipoglikemia"):"Jedna sprawa, siedem stacji");txt("sSub",k?storyNow():"Odtwórz przebieg albo rozpocznij sprawę, aby zobaczyć, gdzie jest sprawa i kto ją prowadzi.");
 // sources
 var on={sensor:!!(l&&!s.lost),entry:!!(k&&k.entries&&k.entries.length),report:!!k,sor:!!(k&&ms.some(function(m){return m.kind==="discharge";})),rescue:!!(k&&k.rescue)};
 SRC.forEach(function(x){setOn("fs_"+x[0],on[x[0]]);setOn("sb_"+x[0],on[x[0]]);});
 txt("sv_sensor",l?String(l.mgdl):"–");txt("st_sensor",!l?"odczyt co 5 min":past?"zapis z epizodu":measuredBy(s)?"z alarmu, nie bieżący":s.lost?"brak sygnału":s.stale?"stary odczyt":"świeży · "+l.minute+". min zapisu");
 txt("sv_entry",k&&k.entries?String(k.entries.length):"0");txt("st_entry",on.entry?k.entries[0].title:"glukometr, posiłek");
 var p=k&&k.clinic.metrics&&k.clinic.metrics.percent;txt("sv_report",p?pl(p.inRange.toFixed(0))+"%":"–");txt("st_report",p?"czas w zakresie, GMI "+pl(k.clinic.metrics.gmi)+"%":k&&!k.clinic.metrics?"brak raportu: pacjent spoza poradni":"metryki ATTD");
 var dc=ms.filter(function(m){return m.kind==="discharge";}).slice(-1)[0];txt("sv_sor",dc?(dc.status==="accepted"?"✓":"…"):"–");txt("st_sor",dc?dc.statusText:"epizod i wyniki");
 var rs=k&&k.rescue,ex=rs?rs.items.filter(function(i){return i.status==="expired";}).length:0;txt("sv_rescue",rs?String(rs.items.length):"–");txt("st_rescue",rs?(ex?ex+" przeterminowany, do wymiany":"wszystkie ważne"):"miejsca i daty ważności");
 $("sCoreG").dataset.alarm=k&&s&&s.detected&&k.progress.open?"1":"0";txt("sCore",!k?"czeka na dane":s&&s.detected&&k.progress.open?"alarm: "+(k.scenario==="dka"?"hiperglikemia":"hipoglikemia"):k.progress.open?"sprawa otwarta":"pętla zamknięta");
 // outputs
 var oo={K:!!k,E:!!(ke&&(ke.sor.arrived||ke.sor.packageStatus)),M:!!(km&&km.involved&&km.detected),C:!!kc};
 OUT.forEach(function(x){setOn("fo_"+x[0],oo[x[0]]);setOn("ob_"+x[0],oo[x[0]]);});
 var act={K:oo.K,E:oo.E,M:oo.M,C:oo.C,X:!!(k&&k.scenario==="hypo"),Z:!!(k&&k.net&&k.net.all.some(function(t){return t.to.indexOf("zespol")===0;}))};if(JSON.stringify(act)!==JSON.stringify(CH.act)){CH.act=act;if(reduced&&cur==="S")chaosDraw(4000);}
 txt("ov_K",k?(k.owner==="K"&&k.progress.open?"prowadzi":k.progress.open?"czeka na wypis":"plan w. "+k.clinic.plan.version):"–");txt("ot_K",k?"pełne dane: czujnik, plan, sieć":"rozpocznij sprawę");
 txt("ov_E",!ke?"–":ke.sor.discharged?"wypisany":ke.sor.arrived?"na SOR":"zapowiedź");txt("ot_E",!ke?"":ke.sor.package?"karta z poradni: jest":ke.sor.packageStatus||"bez surowych danych z czujnika");
 var kz=km&&km.zrm;txt("ov_M",!km?"–":!km.involved?"nie dotyczy":!km.detected?"czeka":kz&&kz.decision==="stay"?"zostaje":km.arrived?"przekazano":kz&&kz.decision==="transport"?"transport":kz&&kz.arrived?"ocena":"w drodze");txt("ot_M",km?"ocena po glukagonie, decyzja o transporcie":"");
 txt("ov_C",kc&&kc.reading?kc.reading.mgdl+" mg/dl"+(kc.stage==="home"||kc.stage==="closed"?" (epizod)":""):"–");txt("ot_C",kc?(kc.stage==="watch"?"wszystko pod kontrolą":kc.stage==="onway"?"alarm przekazany":kc.stage==="hospital"?"w szpitalu":"w domu"):"");
 // packets travelling along active lines
 keyed($("sPk"),reduced+"|"+SRC.map(function(x){return on[x[0]]?1:0;}).join("")+OUT.map(function(x){return oo[x[0]]?1:0;}).join(""),function(){var pk=[];if(!reduced){
  SRC.concat(OUT).forEach(function(x,i){var id=(i<SRC.length?"fs_":"fo_")+x[0];var isOn=i<SRC.length?on[x[0]]:oo[x[0]];if(!isOn)return;var col=i<SRC.length?x[3]:x[2];
   for(var j=0;j<4;j++){var b0=-(j*0.75+i*.21);for(var t=0;t<4;t++){var c=svg("circle",{class:t?"pk pkt":"pk",r:(t?3.2-t*.7:3.6).toFixed(1),fill:t?col:"#fff",color:col});
    var am=svg("animateMotion",{dur:"3s",repeatCount:"indefinite",begin:(b0-t*0.05).toFixed(2)+"s",calcMode:"spline",keyPoints:"0;1",keyTimes:"0;1",keySplines:".45 0 .55 1"});var mp=svg("mpath",{});mp.setAttribute("href","#"+id);am.append(mp);c.append(am);pk.push(c);}}});}
  $("sPk").replaceChildren.apply($("sPk"),pk);});
 drawNet(vk,k,km,kc);drawFun(k);
 var hl=$("sHist"),lg=k?k.log.slice(-9).reverse():[];keyed(hl,k?k.id+lg.length+(lg[0]?lg[0].at:""):"none",function(){var NM={K:"Poradnia",E:"SOR",Q:"POZ",Z:"Zespół",W:"Wolontariusz",N:"Nadzór"};
  hl.replaceChildren.apply(hl,lg.length?lg.map(function(e){return h("li",null,h("time",{text:tf.format(e.at)}),h("span",{cls:"wk w"+e.who,text:NM[e.who]||e.who}),h("span",{text:e.what}));}):[h("li",{cls:"empty",text:"Zdarzenia pojawią się po rozpoczęciu sprawy."})]);});}
function drawNet(vk,k,km,kc){var g=$("sNet");if(!vk||!vk.network)return;var nw=vk.network,N=[],E=[];
 var add=function(id,label,x,y,r,col,big){N.push({id:id,label:label,x:x,y:y,r:r,col:col,big:big});};
 var nm=function(x){return x.name.replace(/ \(fikcyjn[ayi]\)/,"").replace(/^Zespół opiekunów: /,"Zespół: ");};
 add("K","Poradnia",450,280,30,"#2dd4bf",1);add("E","SOR",770,110,26,"#fb7185",1);add("M","ZRM",770,430,22,"#fb923c",1);add("C",k?k.patient.name.split(" ")[0]:"Pacjent",140,100,22,"#a78bfa",1);add("N","Nadzór",620,470,16,"#7cc4ff");
 nw.points.slice(0,4).forEach(function(x,i){add(x.id,nm(x),110,230+i*80,11,"#38bdf8");});
 nw.teams.forEach(function(x,i){add(x.id,nm(x),290+i*170,480-i*0,13,"#60a5fa");});
 nw.volunteers.forEach(function(x,i){add(x.id,nm(x),380+i*170,80,10,"#c4b5fd");});
 var st=function(t){return t.status==="done"?"ok":t.status==="taken"?"go":t.status==="overdue"||t.status==="declined"||t.status==="failed"?"bad":t.status==="withdrawn"?"":"wait";};
 var msS=function(kind){var m=k?k.msgs.filter(function(x){return x.kind===kind;}).slice(-1)[0]:null;return !m?"":m.status==="accepted"?"ok":m.status==="failed"?"bad":m.status==="pending"?"wait":"go";};
 var sk=k&&k.sensor;E.push(["C","K",sk&&sk.last?(sk.lost?"bad":sk.detected?"go":"ok"):""]);
 var reqS=msS("request"),sumS=msS("summary"),disS=msS("discharge");E.push(["K","E",disS||sumS||reqS]);
 E.push(["C","M",km&&km.involved&&km.detected?(km.arrived?"ok":"go"):""]);E.push(["M","E",km&&km.involved&&km.arrived?"ok":""]);
 E.push(["K","N",k&&k.net&&k.net.dispatched?(k.net.confirmed?"ok":"go"):""]);
 var ids={};N.forEach(function(n){ids[n.id]=n;});
 (k&&k.net?k.net.all:[]).forEach(function(t){if(ids[t.to])E.push(["K",t.to,st(t)]);});
 N.forEach(function(n){if(n.id.length>1&&!E.some(function(e){return e[1]===n.id;}))E.push(["K",n.id,""]);});
 keyed(g,JSON.stringify(E)+N.length,function(){var o=[];
  var seed=11,rnd=function(){seed=(seed*16807)%2147483647;return seed/2147483647;};for(var si=0;si<60;si++){var st=svg("circle",{class:"star",cx:(rnd()*900).toFixed(0),cy:(rnd()*540).toFixed(0),r:(rnd()*1.2+.3).toFixed(2)});st.style.animationDelay=(-rnd()*4).toFixed(2)+"s";o.push(st);}var nE=0,hot={};
  E.forEach(function(e){var a=ids[e[0]],b=ids[e[1]];if(!a||!b)return;var mx=(a.x+b.x)/2,my=(a.y+b.y)/2,dx=b.x-a.x,dy=b.y-a.y,c=.18;if(e[2]==="go"||e[2]==="wait"){hot[e[0]]=1;hot[e[1]]=1;}o.push(svg("path",{class:"ed",id:"ne"+(nE++),d:"M"+a.x.toFixed(0)+" "+a.y.toFixed(0)+" Q"+(mx-dy*c).toFixed(0)+" "+(my+dx*c).toFixed(0)+" "+b.x.toFixed(0)+" "+b.y.toFixed(0),"data-s":e[2]||null}));});
  var parts=[];o.forEach(function(p){if(p.getAttribute("class")!=="ed")return;var st2=p.getAttribute("data-s");if(!st2||st2==="null"){p.removeAttribute("data-s");return;}var col={ok:"#34d399",go:"#4d8dff",wait:"#fbbf24",bad:"#fb7185"}[st2];p.setAttribute("color",col);
   if(reduced||st2==="bad")return;var n=st2==="ok"?1:3,dur=st2==="ok"?4.5:2.2;for(var j=0;j<n;j++){var c=svg("circle",{class:"ep",r:st2==="ok"?"2.6":"3.4",color:col});var am=svg("animateMotion",{dur:dur+"s",repeatCount:"indefinite",begin:(-j*dur/n).toFixed(2)+"s",calcMode:"spline",keyPoints:"0;1",keyTimes:"0;1",keySplines:".4 0 .6 1"});var mp=svg("mpath",{});mp.setAttribute("href","#"+p.id);am.append(mp);c.append(am);parts.push(c);}});
  o.push.apply(o,parts);N.forEach(function(n,ni){var gg=svg("g",{class:"nd",transform:"translate("+n.x.toFixed(0)+" "+n.y.toFixed(0)+")","data-hot":hot[n.id]?"1":"0",color:n.col});var hl=svg("circle",{class:"halo",r:String(n.r*2.1),fill:n.col});hl.style.animationDelay=(-ni*.37).toFixed(2)+"s";gg.append(hl,svg("circle",{class:"core2",r:String(n.r),fill:n.col,style:"filter:drop-shadow(0 0 10px "+n.col+")"}));
   var t=svg("text",{class:n.big?"big":"",y:String(n.r+18)});t.textContent=n.label;gg.append(t);o.push(gg);});
  g.replaceChildren.apply(g,o);});}
// ---- Orbiting labels around the cube (transform only, one animation frame loop) ----
function orbit(t){var f=$("satF"),b=$("satB");if(f&&b&&(cur==="S"||!f._init)){f._init=1;var sats=Array.prototype.slice.call(f.children).concat(Array.prototype.slice.call(b.children));
 sats.forEach(function(g2){var a=g2._a+t/5200,x=700+175*Math.cos(a),y=288+52*Math.sin(a),z=Math.sin(a),sc=.82+.18*(z+1)/2;g2.setAttribute("transform","translate("+x.toFixed(1)+" "+y.toFixed(1)+") scale("+sc.toFixed(3)+")");g2.style.opacity=(.45+.55*(z+1)/2).toFixed(2);
  var want=z<0?b:f;if(g2.parentNode!==want)want.append(g2);});}
 if(!reduced)requestAnimationFrame(orbit);}
// ---- Funnel: every reading drops through the thresholds into its cell ----
var KC={hypo2:"#fb7185",hypo1:"#fbbf24",range:"#34d399",hyper1:"#f59e0b",hyper2:"#f97316"},KN={hypo2:"bardzo niski",hypo1:"niski",range:"w zakresie",hyper1:"wysoki",hyper2:"bardzo wysoki"};
function drawFun(k){var g=$("sFun"),s=k&&k.sensor,n=s?s.total:16,cols=8,rows=Math.ceil(n/cols),R=24,gx=60,gy=250,dx=(520-2*gx)/(cols-1),dy=62;
 if(!g._base){g._base=1;var defs=svg("defs",{}),fg=svg("linearGradient",{id:"funG",x1:"0",y1:"0",x2:"0",y2:"1"});fg.append(svg("stop",{offset:"0","stop-color":"#4d8dff","stop-opacity":".28"}),svg("stop",{offset:"1","stop-color":"#4d8dff","stop-opacity":".04"}));defs.append(fg);
  var t1=svg("text",{class:"ftxt",x:"260",y:"22"});t1.textContent="odczyt z czujnika";var big=svg("text",{class:"fbig",x:"260",y:"60",id:"funV"});big.textContent="–";
  g.append(defs,t1,big,svg("path",{class:"fw",d:"M80 78 C160 78 220 120 238 180 L282 180 C300 120 360 78 440 78 Z"}),svg("path",{id:"funP",d:"M260 70 L260 182",fill:"none",stroke:"none"}),svg("g",{id:"funC"}),svg("g",{id:"funFx"}));
  var t2=svg("text",{class:"ftxt",x:"260",y:"212"});t2.textContent="progi ATTD 2019 → kolor";g.append(t2);}
 var rs=s?s.readings:[],key=(k?k.id:"none")+"|"+rs.length+"|"+n;if(g._k===key)return;var prev=g._k&&g._k.split("|")[0]===(k?k.id:"none")?+g._k.split("|")[1]:-1;g._k=key;
 var out=[];for(var i=0;i<n;i++){var cx2=gx+dx*(i%cols),cy2=gy+R+dy*Math.floor(i/cols);var r=rs.filter(function(x){return x.i===i;})[0];
  if(!r){out.push(svg("circle",{class:"slot",cx:cx2,cy:cy2,r:String(R-6)}));continue;}
  var cg=svg("g",{class:"cell"+(prev>=0&&i>=prev?" pop":"")});var col=KC[r.kind]||"#94a3b8";cg.append(svg("circle",{cx:cx2,cy:cy2,r:String(R),fill:col,style:"filter:drop-shadow(0 0 10px "+col+")"}));var tx=svg("text",{x:cx2,y:cy2+4.5});tx.textContent=String(r.mgdl);cg.append(tx);
  if(s.detected&&r.at===s.detected.at)cg.append(svg("circle",{class:"al",cx:cx2,cy:cy2,r:String(R+6)}));out.push(cg);}
 $("funC").replaceChildren.apply($("funC"),out);var l=rs[rs.length-1];txt("funV",l?l.mgdl+" mg/dl":"–");$("funV").style.fill=l?(KC[l.kind]||"#fff"):"#fff";
 if(!reduced&&prev>=0&&rs.length>prev&&l){var fx=$("funFx"),col2=KC[l.kind]||"#9cc7ff";for(var j=0;j<6;j++){var c=svg("circle",{class:"fall",r:(4-j*.45).toFixed(1),fill:j?col2:"#fff",color:col2,opacity:"0"});
   var am=svg("animateMotion",{dur:".7s",begin:"indefinite",fill:"freeze",calcMode:"spline",keyPoints:"0;1",keyTimes:"0;1",keySplines:".5 0 .9 .6"});var mp=svg("mpath",{});mp.setAttribute("href","#funP");am.append(mp);c.append(am);fx.append(c);
   (function(c,am,d){setTimeout(function(){c.setAttribute("opacity","1");try{am.beginElement();}catch(e){}setTimeout(function(){c.remove();},800);},d);})(c,am,j*45);}}
 var cnt={};rs.forEach(function(x){if(x.kind)cnt[x.kind]=(cnt[x.kind]||0)+1;});var lg=$("sFunL");keyed(lg,JSON.stringify(cnt),function(){lg.replaceChildren.apply(lg,["hypo2","hypo1","range","hyper1","hyper2"].filter(function(x){return cnt[x];}).map(function(x){return h("span",null,h("i",{style:"background:"+KC[x]}),KN[x]+": "+cnt[x]);}));});}
// ---- Numbers count up to their new value; titles arrive word by word ----
function countTo(el,from,to){if(reduced||from===to||!isFinite(from)||!isFinite(to)||Math.abs(to-from)>2000)return;var tn=el.firstChild;if(!tn||tn.nodeType!==3)return;var t0=performance.now(),D=700;el._anim=1;
 (function step(t){var p=Math.min(1,(t-t0)/D),e=1-Math.pow(1-p,3),v=Math.round(from+(to-from)*e);tn.nodeValue=String(v);if(p<1)requestAnimationFrame(step);else{tn.nodeValue=String(to);setTimeout(function(){el._anim=0;},0);}})(t0);}
function words(el){if(reduced||!el)return;var t=el.textContent;if(el._w===t)return;el._w=t;el.replaceChildren.apply(el,t.split(" ").map(function(w,i){var sp=h("span",{cls:"w",text:w});sp.style.animationDelay=(i*.06).toFixed(2)+"s";return i?[" ",sp]:[sp];}).reduce(function(a,b){return a.concat(b);},[]));el._w=el.textContent;}
// ---- Chaos to system: tangled messages enter one case and leave as ordered lanes (canvas, drawn only while it is on screen) ----
var CH={vis:true,act:{},lines:null,noise:null,raf:0};
var LANES=[["K","Poradnia","#2dd4bf"],["E","SOR","#fb7185"],["M","ZRM","#fb923c"],["X","Szkoła","#fbbf24"],["Z","Opiekunowie","#60a5fa"],["C","Pacjent","#a78bfa"]];
var NOISE=["telefon do mamy","kartka w dzienniku","SMS do wychowawczyni","e-mail z poradni","faks ze szpitala","pytanie na korytarzu","zdjęcie wyniku","notatka na lodówce"];
function chaosInit(){var seed=7,rnd=function(){seed=(seed*16807)%2147483647;return seed/2147483647;},cols=["#ffffff","#a78bfa","#7c5cff","#7cc4ff"];CH.lines=[];
 for(var i=0;i<46;i++)CH.lines.push({y0:150+rnd()*190,y1:118+rnd()*144,c1x:140+rnd()*240,c1y:-60+rnd()*460,c2x:380+rnd()*250,c2y:-60+rnd()*460,ph:rnd()*6.28,sp:.25+rnd()*.5,amp:12+rnd()*34,col:cols[i%4],w:.6+rnd()*1.2});
 CH.noise=NOISE.map(function(t,i){return {t:t,x:30+(i%4)*150+rnd()*40,y:170+Math.floor(i/4)*80+rnd()*40,ph:rnd()*6.28};});CH.font=getComputedStyle(document.body).fontFamily;}
function bz(a,b,c,d,t){var u=1-t;return u*u*u*a+3*u*u*t*b+3*u*t*t*c+t*t*t*d;}
function chaosDraw(ms){var cv=$("chaos");if(!cv||!cv.getContext)return;var ctx=cv.getContext("2d");if(!ctx)return;if(!CH.lines)chaosInit();
 var dpr=Math.min(2,window.devicePixelRatio||1),W=1400,H=340,s=ms/1000,any=LANES.some(function(l){return CH.act[l[0]];});if(cv._dpr!==dpr){cv._dpr=dpr;cv.width=W*dpr;cv.height=H*dpr;}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1;ctx.clearRect(0,0,W,H);
 var gr=ctx.createRadialGradient(745,180,10,745,180,330);gr.addColorStop(0,"rgba(124,92,255,.26)");gr.addColorStop(1,"rgba(124,92,255,0)");ctx.fillStyle=gr;ctx.fillRect(0,0,W,H);
 ctx.globalCompositeOperation="lighter";ctx.lineCap="round";
 CH.lines.forEach(function(l,i){var w1=Math.sin(s*l.sp+l.ph)*l.amp,w2=Math.cos(s*l.sp*1.3+l.ph)*l.amp,c1y=l.c1y+w1,c2y=l.c2y+w2;
  ctx.beginPath();ctx.moveTo(-10,l.y0);ctx.bezierCurveTo(l.c1x,c1y,l.c2x,c2y,700,l.y1);ctx.strokeStyle=l.col;ctx.globalAlpha=.06;ctx.lineWidth=l.w*6;ctx.stroke();ctx.globalAlpha=.5;ctx.lineWidth=l.w;ctx.stroke();
  if(i%3===0){var p=(s*.18*l.sp*3+l.ph)%1,x=bz(-10,l.c1x,l.c2x,700,p),y=bz(l.y0,c1y,c2y,l.y1,p);ctx.globalAlpha=.9*Math.sin(p*Math.PI);ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(x,y,1.8,0,6.283);ctx.fill();ctx.globalAlpha=.25*Math.sin(p*Math.PI);ctx.beginPath();ctx.arc(x,y,6,0,6.283);ctx.fillStyle=l.col;ctx.fill();}});
 var vg=ctx.createRadialGradient(250,95,20,250,95,330);vg.addColorStop(0,"rgba(4,8,20,.88)");vg.addColorStop(1,"rgba(4,8,20,0)");ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1;ctx.fillStyle=vg;ctx.fillRect(0,0,640,260);ctx.globalCompositeOperation="lighter";
 // the intake edge glows where the lines meet the case
 var ig=ctx.createLinearGradient(680,0,712,0);ig.addColorStop(0,"rgba(167,139,250,0)");ig.addColorStop(1,"rgba(220,210,255,.55)");ctx.globalAlpha=.6+.25*Math.sin(s*2.2);ctx.fillStyle=ig;ctx.fillRect(680,110,24,160);
 // lanes out of the case
 LANES.forEach(function(ln,i){var y=112+i*26,on=!!CH.act[ln[0]];ctx.strokeStyle=ln[2];ctx.globalAlpha=on?.18:.05;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(790,y);ctx.lineTo(1400,y);ctx.stroke();ctx.globalAlpha=on?.85:.22;ctx.lineWidth=1.4;ctx.stroke();
  if(!on)return;for(var j=0;j<3;j++){var x=790+((s*.32+j/3+i*.11)%1)*680,g2=ctx.createLinearGradient(x-90,0,x,0);g2.addColorStop(0,"rgba(255,255,255,0)");g2.addColorStop(1,"#ffffff");ctx.globalAlpha=.9;ctx.strokeStyle=g2;ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(x-90,y);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle=ln[2];ctx.globalAlpha=.5;ctx.beginPath();ctx.arc(x,y,5,0,6.283);ctx.fill();}});
 // the case itself: a dark slab with lit edges
 ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1;
 ctx.beginPath();ctx.moveTo(760,70);ctx.lineTo(790,52);ctx.lineTo(790,282);ctx.lineTo(760,300);ctx.closePath();var sg=ctx.createLinearGradient(760,0,790,0);sg.addColorStop(0,"#0a1030");sg.addColorStop(1,"#05081a");ctx.fillStyle=sg;ctx.fill();
 var fg=ctx.createLinearGradient(0,70,0,300);fg.addColorStop(0,"#1a2350");fg.addColorStop(1,"#070b1e");ctx.fillStyle=fg;ctx.fillRect(700,70,60,230);
 ctx.beginPath();ctx.moveTo(700,70);ctx.lineTo(730,52);ctx.lineTo(790,52);ctx.lineTo(760,70);ctx.closePath();ctx.fillStyle="#2a3672";ctx.fill();
 ctx.strokeStyle="rgba(196,181,253,.75)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(700,300);ctx.lineTo(700,70);ctx.lineTo(730,52);ctx.lineTo(790,52);ctx.lineTo(790,282);ctx.lineTo(760,300);ctx.closePath();ctx.moveTo(700,70);ctx.lineTo(760,70);ctx.lineTo(790,52);ctx.moveTo(760,70);ctx.lineTo(760,300);ctx.stroke();
 var sh=(s*.12)%1;ctx.globalAlpha=.35;var shg=ctx.createLinearGradient(0,70+sh*230-30,0,70+sh*230+30);shg.addColorStop(0,"rgba(255,255,255,0)");shg.addColorStop(.5,"rgba(200,210,255,.6)");shg.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=shg;ctx.fillRect(701,71,58,228);ctx.globalAlpha=1;
 ctx.font="700 13px "+CH.font;ctx.textAlign="center";ctx.fillStyle="#dbe3ff";ctx.fillText("jedna sprawa",745,324);
 // floating notes of the old way, and lane names
 ctx.font="600 12.5px "+CH.font;CH.noise.forEach(function(n){var a=.35+.3*Math.sin(s*.7+n.ph);ctx.globalAlpha=any?a*.7:a;ctx.fillStyle="#c9c2ff";ctx.textAlign="left";ctx.fillText(n.t,n.x+Math.sin(s*.4+n.ph)*10,n.y+Math.cos(s*.5+n.ph)*6);});
 ctx.font="700 13px "+CH.font;ctx.textAlign="right";LANES.forEach(function(ln,i){var on=!!CH.act[ln[0]];ctx.globalAlpha=on?1:.45;ctx.fillStyle=on?ln[2]:"#8d9bbd";ctx.fillText(ln[1]+(on?"":" · czeka"),1384,112+i*26-6);});ctx.globalAlpha=1;}
function chaosLoop(t){CH.raf=0;if(cur!=="S"||!CH.vis||document.hidden)return;chaosDraw(t);CH.raf=requestAnimationFrame(chaosLoop);}
function kickChaos(){if(reduced){setTimeout(function(){chaosDraw(4000);},30);return;}if(!CH.raf)CH.raf=requestAnimationFrame(chaosLoop);}
if(window.IntersectionObserver&&$("chaos"))new IntersectionObserver(function(es){CH.vis=es[es.length-1].isIntersecting;if(CH.vis&&cur==="S")kickChaos();}).observe($("chaos"));
// Opening the folded details draws the picture at once, even below the fold, so it is never an empty box.
if($("sMore"))$("sMore").addEventListener("toggle",function(){if(this.open&&cur==="S"){chaosDraw(4000);kickChaos();}});
document.addEventListener("visibilitychange",function(){if(!document.hidden&&cur==="S")kickChaos();});
// ---- School in Wrzeszcz: the case travels card to card; a light pulse runs into the card where it is now ----
var XN,XW=260,XH=150,XQ=window.matchMedia?matchMedia("(max-width:600px)"):null;
// On a phone the seven stations stand in one column (a 1400-wide row was cut off at the screen edge); wider screens keep
// the two-row road. Changing width (turning the phone) redraws the road.
function xLayout(g){var tall=!!(XQ&&XQ.matches);XN=tall?[0,1,2,3,4,5,6].map(function(i){return[20,16+i*186];}):[[40,40],[380,40],[720,40],[1060,40],[1060,300],[720,300],[380,300]];
 g.setAttribute("viewBox",tall?"0 0 300 "+(16+6*186+XH+16):"0 0 1400 490");g.dataset.lay=tall?"col":"row";}
if(XQ){var xRe=function(){var g=$("xPipe");if(g&&g._base){g._base=0;paintX();}};if(XQ.addEventListener)XQ.addEventListener("change",xRe);else if(XQ.addListener)XQ.addListener(xRe);}
function xBase(){var g=$("xPipe"),o=[];xLayout(g);var defs=svg("defs",{});o.push(defs);
 for(var j=1;j<XN.length;j++){var a=XN[j-1],b=XN[j],d;if(a[0]===b[0]&&b[1]>a[1]+XH){var xm=a[0]+XW/2,ya=a[1]+XH,yb2=b[1];d="M"+xm+" "+ya+" C"+(xm-22)+" "+(ya+12)+" "+(xm+22)+" "+(yb2-12)+" "+xm+" "+yb2;}
  else if(a[1]===b[1]&&b[0]>a[0]){var x1=a[0]+XW,x2=b[0],y=a[1]+XH/2;d="M"+x1+" "+y+" C"+(x1+40)+" "+(y-34)+" "+(x2-40)+" "+(y+34)+" "+x2+" "+y;}
  else if(a[1]===b[1]){var x1b=a[0],x2b=b[0]+XW,yb=a[1]+XH/2;d="M"+x1b+" "+yb+" C"+(x1b-40)+" "+(yb-34)+" "+(x2b+40)+" "+(yb+34)+" "+x2b+" "+yb;}
  else{var xr=a[0]+XW,y1=a[1]+XH/2,y2=b[1]+XH/2;d="M"+xr+" "+y1+" C"+(xr+70)+" "+y1+" "+(xr+70)+" "+y2+" "+xr+" "+y2;}
  o.push(svg("path",{class:"wire",id:"xw"+j,d:d}));}
 o.push(svg("g",{id:"xC"}));
 XN.forEach(function(p,i){var gg=svg("g",{class:"pn",id:"xn"+i,"data-s":"idle",transform:"translate("+p[0]+" "+p[1]+")"});gg.append(svg("rect",{class:"bx",width:String(XW),height:String(XH),rx:"16"}));
  var ix=svg("text",{class:"ix",x:"18",y:"26"});ix.textContent=String(i+1);var t1=svg("text",{class:"pt1",x:"40",y:"27",id:"xt"+i});var v=svg("text",{class:"pv",x:"18",y:"74",id:"xv"+i});v.textContent="–";var t2=svg("text",{class:"pt2",x:"18",y:"100",id:"xs"+i});
  gg.append(ix,t1,v,t2,svg("rect",{class:"bar",x:"18",y:"122",width:String(XW-36),height:"6",rx:"3"}),svg("rect",{class:"barf",x:"18",y:"122",width:"0",height:"6",rx:"3",id:"xb"+i}));o.push(gg);});
 g.replaceChildren.apply(g,o);g._base=1;}
function paintX(){var g=$("xPipe");if(!g)return;if(!g._base)xBase();var vk=views.K,k=vk&&vk.case,e=views.E&&views.E.case,m=views.M&&views.M.case;
 var school=!!(k&&k.scenario==="hypo"),s=k&&k.sensor,l=s&&s.last,first=k?k.patient.name.split(" ")[0]:"pacjenta",cx=k&&k.context||{},place=cx.placeName||"Miejsce zdarzenia";txt("xHead",k?"Droga sprawy: "+place.toLowerCase()+" (fikcyjne)":"Droga sprawy przez siedem stacji");
 var ban=$("xBan");
 if(k&&!school){ban.hidden=false;ban.textContent="Droga przez stacje pokazuje hipoglikemię z wyjazdem karetki. Teraz otwarta jest inna sprawa (podejrzenie kwasicy w domu), więc karetka i zadania na miejscu zdarzenia w niej nie biorą udziału.";}else ban.hidden=true;
 var loc=school&&k.rescue?k.rescue.local:null,nr=school&&k.rescue?k.rescue.nearest:null,det=!!(s&&s.detected);
 var dis=k?k.msgs.filter(function(x){return x.kind==="discharge"||x.kind==="zrm";}).slice(-1)[0]:null,z=m&&m.zrm,zc=z&&z.criteria,zMet=zc?zc.criteria.filter(function(x){return x.met;}).length:0,stay=!!(z&&z.decision==="stay"),tr=k&&k.net?k.net.all.filter(function(t){return t.kind==="training";}).slice(-1)[0]:null;
 var TS={done:"wykonane",taken:"w toku",overdue:"po terminie",declined:"odmowa",withdrawn:"wycofane",failed:"nie dostarczono"};
 var c=e&&e.sor.classification;
 var N=[
  {t:"Czujnik: "+first,v:l?l.mgdl+" mg/dl":"–",s:!school?"czeka na sprawę":pastEpisode()?"ostatni odczyt z epizodu":measuredBy(s)?"z alarmu; mierzy "+measuredBy(s):s.lost?"brak sygnału czujnika":s.stale?"stary odczyt":"świeży odczyt co 5 min",d:!!l,p:s&&s.total?s.readings.length/s.total:0},
  {t:"Alarm",v:det?(s.detected.kind==="hypo2"?"poziom 2":"alarm"):school?"czuwa":"–",s:det?"czujnik, wykryto "+tf.format(s.detected.at):"progi ATTD 2019",d:det},
  // Glucagon: where a kit in date is, until the crew records that the carer gave it (by the care plan; never a dose).
  z&&z.findings&&z.findings.glucagonGiven?{t:"Glukagon",v:"podany",s:"przez opiekuna, według planu",d:true}:
  z&&z.findings&&z.findings.glucagonGiven===false?{t:"Glukagon",v:"nie podano",s:k&&k.circumstances&&k.circumstances.glucagon==="expired"?"glukagon na miejscu był przeterminowany":"nikt na miejscu nie mógł go podać",info:"#fb7185"}:
  // Before the crew's findings, the variant says what happened at the scene: a carer who gave the child's own kit is not
  // shown an expired school kit (that read as a contradiction); a missing or expired kit points to the nearest one in date.
  k&&k.circumstances&&k.circumstances.glucagon==="given"&&det?{t:"Glukagon",v:"podany",s:"opiekun podał zestaw "+(cx.adult?"pacjenta":"dziecka")+", według planu",d:true}:
  k&&k.circumstances&&k.circumstances.glucagon==="given"?{t:"Glukagon",v:cx.adult?"przy pacjencie":"przy dziecku",s:"zestaw "+(cx.adult?"pacjenta":"dziecka")+" u opiekuna, w terminie"}:
  {t:"Glukagon",v:loc?(loc.status==="expired"?"po terminie":loc.status==="soon"?"kończy się":"ważny"):"–",s:nr?"najbliższy ważny: "+nr.keeper:loc?loc.keeper+" · "+loc.expires:"miejsca i daty ważności",info:det&&loc?(loc.status==="expired"?"#fb7185":loc.status==="soon"?"#fbbf24":"#34d399"):null},
  {t:"ZRM: ocena i decyzja",v:!school||!m?"–":!m.detected&&!(z&&z.arrived)?"czeka":stay?"zostaje":z&&z.decision==="transport"?(m.arrived?"na SOR":"transport"):z&&z.assessed?"decyzja":z&&z.arrived?"ocena":"w drodze",
   s:zc?(zMet?"kryteria transportu: "+zMet:"żadne kryterium transportu"):z&&z.arrived?"glikemia, AVPU, parametry":"wyjazd zleca dyspozytor 112",d:!!(school&&z&&z.decided),now:!!(school&&m&&m.detected&&!(z&&z.decided))},
  noGuardian()?{t:"SOR: ocena i decyzja",v:"na oddziale",s:"brak kontaktu z rodziną: bez wypisu",info:"#fbbf24"}:
  stay?{t:"SOR",v:"nie dotyczy",s:cx.adult?"pacjent został z bliską osobą":"dziecko zostało z dorosłym",d:true}:
  {t:"SOR: ocena i decyzja",v:!k||!e?"–":e.sor.discharged?(e.sor.decision==="admit"?"po oddziale":"wypis"):e.sor.decision?(e.sor.decision==="admit"?"na oddział":"wypis"):c&&c.level?"poziom "+c.level:e.sor.triaged?"po triażu":e.sor.arrived?"przyjęty":"czeka",
   s:e&&e.sor.criteria&&e.sor.criteria.criteria.length?(e.sor.criteria.pointsTo==="admit"?"kryteria wskazują przyjęcie":"kryteria: wypis po obserwacji"):e&&e.sor.package?"karta z poradni: jest":e&&e.sor.packageStatus?e.sor.packageStatus:"czeka na pacjenta",d:!!(k&&e&&e.sor.discharged),now:!!(k&&e&&e.sor.arrived&&!e.sor.discharged)},
  {t:"Poradnia",v:!k||!dis?"–":dis.status==="accepted"?"plan w. "+k.clinic.plan.version:"karta w drodze",s:dis?(dis.kind==="zrm"?"karta ZRM: ":"")+dis.statusText:"karta po epizodzie",d:!!(k&&dis&&dis.status==="accepted"),now:!!(k&&dis&&dis.status!=="accepted")},
  {t:cx.setting==="school"?"Szkoła":"Opiekunowie",v:school&&tr?TS[tr.status]||"wysłane":"–",s:tr?"ćwiczenie: "+tr.toName.replace("Zespół opiekunów: ","zespół ").replace(" (fikcyjny)",""):cx.setting==="school"?"ćwiczenie: glukagon w szkole":"ćwiczenie z opiekunami",d:!!(school&&tr&&tr.status==="done"),now:!!(school&&tr&&tr.status!=="done")}];
 N[0].now=school&&!l;N[1].now=school&&!!l&&!det;
 var nowAt=-1;N.forEach(function(n,i){n.st=n.info?"info":n.d?"done":"idle";if(n.st==="idle"&&n.now&&nowAt<0){n.st="now";nowAt=i;}});
 N.forEach(function(n,i){var gg=$("xn"+i);if(gg.dataset.s!==n.st)gg.dataset.s=n.st;gg.style.setProperty("--nc",n.info||(n.st==="done"?"#34d399":"#4d8dff"));txt("xt"+i,n.t);
  var ve=$("xv"+i);if(ve.textContent!==n.v){var had=ve.textContent!=="–"||n.v!=="–";ve.textContent=n.v;if(had&&!reduced){gg.classList.remove("flash");void gg.getBBox();gg.classList.add("flash");}}
  ve.style.fill=n.info||"";txt("xs"+i,n.s.length>36?n.s.slice(0,35)+"…":n.s);var p=n.st==="done"||n.st==="info"?1:n.st==="now"?Math.max(.35,n.p||.5):0;$("xb"+i).setAttribute("width",String(Math.round((XW-36)*p)));
  if(i>0){var w=$("xw"+i),ws=n.st==="done"||n.st==="info"?"done":n.st==="now"?"now":"";if((w.getAttribute("data-s")||"")!==ws){if(ws)w.setAttribute("data-s",ws);else w.removeAttribute("data-s");}}});
 keyed($("xC"),reduced+"|"+nowAt,function(){var out=[],t0=g.getCurrentTime?g.getCurrentTime():0;if(!reduced&&nowAt>0){for(var j=0;j<1;j++)for(var t=0;t<8;t++){var cc=svg("circle",{class:t?"comett":"comet",r:(t?4.2-t*.45:5).toFixed(1)});
   var am=svg("animateMotion",{dur:"1.8s",repeatCount:"indefinite",begin:(t0-t*.035).toFixed(3)+"s",calcMode:"spline",keyPoints:"0;1",keyTimes:"0;1",keySplines:".5 0 .5 1"});var mp=svg("mpath",{});mp.setAttribute("href","#xw"+nowAt);am.append(mp);cc.append(am);out.push(cc);}}
  $("xC").replaceChildren.apply($("xC"),out);
  /* the card lights up each time the pulse arrives: restart its animation on the same clock as the pulse (offset by the trip) */
  var nn=$("xn"+nowAt);if(nn){var bx=nn.querySelector("rect.bx");bx.style.animation="none";void bx.getBBox();bx.style.animation="";bx.style.animationDelay="1.8s";}});
 var pr=$("xPrep"),items=school&&k.rescue?k.rescue.items.slice().sort(function(a,b){return a.distance-b.distance;}):[];keyed(pr,JSON.stringify(items.map(function(i){return i.id+i.status;}))+(tr?tr.status:""),function(){
  var li=items.map(function(i){return h("li",null,h("b",{text:i.name+" · "+i.placeName}),h("span",{cls:"chip "+(i.status==="expired"?"bad":i.status==="soon"?"warn":"ok"),text:i.statusText}),h("small",{text:i.keeper+" · termin "+i.expires}));});
  if(school)li.push(h("li",null,h("b",{text:cx.setting==="school"?"Plan opieki w szkole":"Plan opieki"}),h("span",{cls:"chip blue",text:"z poradnią"}),h("small",{text:"Kto i jak podaje lek, wynika z planu ustalonego z zespołem diabetologicznym. System nie podaje dawek."})));
  if(tr)li.push(h("li",null,h("b",{text:tr.title+" · "+tr.toName}),h("span",{cls:"chip "+(tr.status==="done"?"ok":tr.status==="taken"?"blue":tr.status==="overdue"||tr.status==="declined"||tr.status==="failed"?"bad":"warn"),text:tr.statusText})));
  pr.replaceChildren.apply(pr,li.length?li:[h("li",{cls:"empty",text:"Po rozpoczęciu sprawy zobaczysz zapasy glukagonu w miejscu zdarzenia i w pobliżu, z datami ważności."})]);});
 var lk=$("xLinks"),ms=school?k.msgs:[],ts=school&&k.net?k.net.all:[];keyed(lk,JSON.stringify([!!l,s&&s.lost,m&&m.detected,m&&m.arrived,z&&z.arrived,z&&z.decision,ms.map(function(x){return x.id+x.status;}),ts.map(function(t){return t.id+t.status;})]),function(){var li=[];
  if(school){li.push(h("li",null,h("b",{text:"Czujnik → GlukoCare"}),h("span",{cls:"chip "+(s.lost?"bad":l?"ok":"warn"),text:s.lost?"brak sygnału":l?"odczyty płyną":"czeka"}),h("small",{text:"w rzeczywistości co 5 min; w pokazie przyspieszone"})));
   if(m&&m.detected)li.push(h("li",null,h("b",{text:place+(stay?" → karetka → zostaje "+(cx.adult?"z bliską osobą":"z dorosłym"):" → karetka → SOR")}),h("span",{cls:"chip "+(m.arrived||stay?"ok":"blue"),text:stay?"pozostawienie na miejscu":m.arrived?"przekazano na SOR":z&&z.arrived?"zespół na miejscu":"w drodze"}),h("small",{text:"wyjazd zleca dyspozytor poza systemem · ustawa o PRM: w mieście mediana do 8 min, maks. 15"})));
   ms.forEach(function(x){var cl=x.status==="accepted"?"ok":x.status==="failed"?"bad":x.status==="pending"?"blue":"warn";li.push(h("li",null,h("b",{text:x.title}),h("span",{cls:"chip "+cl,text:x.status==="accepted"?"przejęta":x.status==="read"?"odczytana":x.status==="delivered"?"dostarczona":x.status==="failed"?"nie dostarczono":"w drodze"}),h("small",{text:(x.from==="K"?"poradnia → SOR":x.from==="M"?"ZRM → poradnia":"SOR → poradnia")+" · "+x.statusText})));});
   ts.forEach(function(t){var cl=t.status==="done"?"ok":t.status==="taken"?"blue":t.status==="overdue"||t.status==="declined"||t.status==="failed"?"bad":"warn";li.push(h("li",null,h("b",{text:t.title+" · "+t.toName}),h("span",{cls:"chip "+cl,text:t.statusText})));});}
  lk.replaceChildren.apply(lk,li.length?li:[h("li",{cls:"empty",text:"Połączenia pojawią się, gdy sprawa ruszy: czujnik, karetka, karty między SOR a poradnią, zadania dla sieci opieki."})]);});}
// ---- Patient ----
function paintC(){var v=views.C,k=v&&v.case;var STG=["watch","onway","hospital","home"],AS={scene:"onway",transport:"onway"};
 if(!k){txt("cG","–");txt("cTitle","Czujnik czeka na sprawę");txt("cText","Tu zobaczysz swoją glikemię i to, kto się Tobą zajmuje.");$("cRing").style.setProperty("--pc","#334155");return;}
 var r=k.reading,past=k.stage==="home"||k.stage==="closed";txt("cG",r?String(r.mgdl):"–");$("cG").className=r&&(r.stale||past)?"stale":"";txt("cU",past?"mg/dl · zapis z epizodu":"mg/dl");
 $("cRing").style.setProperty("--pc",!r||past?"#334155":r.kind==="hypo2"||r.kind==="hyper2"?"#ef4444":r.kind==="hypo1"||r.kind==="hyper1"?"#f59e0b":"#22c55e");
 txt("cTitle",k.stage==="watch"?"Wszystko pod kontrolą":k.stage==="onway"?"Alarm przekazany":k.stage==="scene"?"Ratownicy są przy Tobie":k.stage==="transport"?"Jedziesz do szpitala":k.stage==="hospital"?"Jesteś w szpitalu":k.stage==="home"&&k.open?"Jesteś pod opieką":"Jesteś w domu");txt("cText",k.stageText+(past?" Liczba w kole to ostatni zapis z czasu epizodu; pokaz nie odtwarza odczytów po powrocie.":r&&r.stale?" Ostatni odczyt jest stary: zmierz glikemię glukometrem.":""));
 var idx=k.stage==="closed"?3:STG.indexOf(AS[k.stage]||k.stage);Array.prototype.forEach.call($("cDots").children,function(d,i){d.dataset.on=i<=idx?"1":"0";});}
// ---- Reader: the child's own device shows the same value the C view gets; history = readings seen on this screen ----
var RD={hist:[],id:null};
function paintReader(){var k=views.C&&views.C.case,r=k&&k.reading,g=$("rdGraph");if(!g)return;
 if(!k){RD.hist=[];RD.id=null;txt("rdV","–");txt("rdS","czeka na sprawę");txt("rdT","");$("rdG").setAttribute("points","");return;}
 if(RD.id!==k.id){RD.id=k.id;RD.hist=[];}var past=k.stage==="home"||k.stage==="closed";
 if(r&&!past&&(!RD.hist.length||RD.hist[RD.hist.length-1].at!==r.at))RD.hist.push({at:r.at,v:r.mgdl});if(RD.hist.length>36)RD.hist.shift();
 txt("rdV",r?String(r.mgdl):"–");txt("rdClock",new Intl.DateTimeFormat("pl-PL",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Warsaw"}).format(Date.now()+offset));
 txt("rdS",!r?"brak odczytu":past?"zapis z epizodu":r.stale?"stary odczyt":KN[r.kind]||"");txt("rdT",!r?"":past?"nie bieżący":r.stale?"zmierz glukometrem":"teraz");
 $("rdBar").setAttribute("fill",!r||past||r.stale?"#64748b":KC[r.kind]||"#34d399");
 var h2=RD.hist,d=h2.length>1?h2[h2.length-1].v-h2[h2.length-2].v:0,ang=Math.abs(d)<8?0:Math.abs(d)<16?(d>0?-45:45):(d>0?-90:90);$("rdAr").setAttribute("transform","rotate("+(past||!r||r.stale?0:ang)+")");$("rdA").style.opacity=past||!r||r.stale?".25":"1";
 var x=+g.dataset.x,y=+g.dataset.y,w=+g.dataset.w,hh=+g.dataset.h,mn=+g.dataset.min,mx=+g.dataset.max,n=Math.max(h2.length-1,1);
 $("rdG").setAttribute("points",h2.map(function(p,i){return (x+w*(h2.length===1?1:i/n)).toFixed(1)+","+(y+hh*(1-(Math.min(mx,Math.max(mn,p.v))-mn)/(mx-mn))).toFixed(1);}).join(" "));}
// ---- Windows that pop up by themselves: what happens now, who decides and why ----
// Each event of the case gets one window, centred, closing by itself or on "Rozumiem". It stays as long as its text
// needs to be read (readMs, lib/read-time.mjs: the same rule on every page), not a fixed time for every window.
// The autopilot waits while one is open. Events already past when a case is first seen do not pop up again.
var POPQ=[],POPSEEN={},POPCASE=null,popTimer=null,popOpen=false;
function popEvents(){var k=views.K&&views.K.case;if(!k)return [];var out=[],cx=k.context||{},child=cx.adult?"pacjenta":"dziecko",Child=cx.adult?"Pacjent":"Dziecko",gl=k.circumstances&&k.circumstances.glucagon,
  m=views.M&&views.M.case,z=m&&m.zrm,zc=z&&z.criteria,e=views.E&&views.E.case,sr=e&&e.sor,det=k.sensor&&k.sensor.detected,dis=k.msgs?k.msgs.filter(function(x){return x.kind==="discharge"||x.kind==="zrm";}).slice(-1)[0]:null,place=cx.placeName?cx.placeName.toLowerCase():"";
 var add=function(id,w,t,x,y,d){out.push({id:id,w:w,t:t,x:x,y:y||"",d:d||""});};
 var ea=k.sensor&&k.sensor.earlyAt;if(ea)add("early","Krok 0 · Sfera pacjenta","Wczesny alarm: glukoza spada szybko","Odczyt "+ea.mgdl+" mg/dl, zmiana z 15 min: "+ea.change15+" mg/dl. Prognoza z trendu za 30 min: "+ea.forecast+" mg/dl, poniżej 54. Sfera pacjenta przechodzi w alarm, zanim odczyt spadnie poniżej 54.",
  "prognoza = obecny odczyt + 2 × zmiana z 15 min: reguła porównawcza z badania hipo30, jak alarm „niedługo niski” w czytnikach CGM. Progi 70 i 54 mg/dl: ATTD 2019.","To prognoza, nie pomiar. Alarm do opiekunów i krok 112 ruszają przy odczycie poniżej 54, jak dotąd.");
 if(det&&k.scenario==="hypo")add("det","Krok 1 · czujnik","Alarm: bardzo niska glikemia",(place?"Miejsce: "+place+". ":"")+"Czujnik przesłał "+det.mgdl+" mg/dl do GlukoCare. Alarm dostają pacjent i opiekunowie, nie poradnia. "+(gl==="given"?"Dorosły na miejscu podaje glukagon według planu i dzwoni pod 112.":gl==="expired"?"Glukagon na miejscu jest przeterminowany; dorosły dzwoni pod 112.":"Nikt na miejscu nie może podać glukagonu; ktoś dzwoni pod 112."),
  "odczyt poniżej 54 mg/dl to hipoglikemia poziomu 2 (ATTD 2019). Ciężką (poziom 3) ocenia człowiek, nie czujnik.","Karetkę wysyła dyspozytor 112, poza systemem. System niczego nie wysyła.");
 if(det&&k.scenario==="dka")add("det","Krok 1 · czujnik","ZRM nie jedzie: "+(cx.adult?"bliska osoba wiezie pacjenta":"dorosły wiezie dziecko")+" na SOR","Czujnik pokazuje bardzo wysoką glikemię ("+det.mgdl+" mg/dl). "+(cx.adult?"Bliska osoba jedzie z pacjentem":"Dorosły jedzie z dzieckiem")+" na SOR, a poradnia wysyła tam kartę.",
  "w tym wariancie "+(cx.adult?"pacjent jest przytomny i ktoś może go zawieźć":"dziecko jest przytomne i dorosły może je zawieźć")+", więc nikt nie wzywa karetki. Gdyby stan się pogorszył, karetkę wzywa się przez 112; decyduje człowiek.","System nie wysyła karetki i nie podaje dawek.");
 if(z&&z.arrived)add("zrm","Krok 2 · ZRM","Ratownicy na miejscu",gl==="given"?"Glukagon podano przed przyjazdem. Zespół mierzy glikemię kontrolną, ocenia świadomość (AVPU), parametry, wymioty i przyczynę.":"Zespół leczy według własnych procedur i ocenia "+child+": glikemia, świadomość (AVPU), parametry.","","Decyzję o transporcie podejmuje kierownik zespołu.");
 if(z&&z.decided)add("zrmd","Krok 2 · decyzja ZRM",z.decision==="transport"?"ZRM wiezie "+child+" na SOR":"ZRM nie jedzie na SOR: "+child+" zostaje na miejscu",z.decision==="transport"?"Zespół przekaże SOR, co zbadał. GlukoCare sam wyśle SOR kartę przekazania z danymi, które pacjent udostępnił poradni.":Child+" zostaje "+(cx.adult?"z bliską osobą, która go obserwuje":"z dorosłym, który je obserwuje")+". Karta z wyjazdu trafia do poradni.",
  zc?(z.decision==="stay"?"żadne kryterium transportu nie jest spełnione: glikemia kontrolna co najmniej 70 mg/dl, przytomność prawidłowa, przyczyna znana, "+(cx.adult?"pacjent je i pije, jest przy nim bliska osoba.":"dziecko je i pije, zostaje przy nim dorosły."):zc.summary):"","Kryteria tylko wskazują kierunek; decyduje kierownik zespołu.");
 if(sr&&sr.arrived)add("sor","Krok 3 · SOR","SOR przyjmuje "+child,"System SOR sam zapytał poradnię o kartę. Triaż odbywa się z danymi poradni albo bez nich, jeśli karta nie dotarła; to jest zapisane.","","Przyjęcie na SOR przejmuje prowadzenie sprawy.");
 if(sr&&sr.decided)add("sord","Krok 4 · decyzja SOR",sr.decision==="admit"?"Przyjęcie na oddział":"Wypis do domu po obserwacji",sr.decision==="admit"?Child+" zostaje w szpitalu na leczeniu i obserwacji.":"Szpital wyśle kartę informacyjną do poradni.",k.scenario==="dka"&&sr.classification?sr.classification.summary:sr.criteria?sr.criteria.summary:"","Kryteria tylko wskazują kierunek; decyduje lekarz.");
 if(sr&&sr.guardian&&sr.guardian.last)add("g"+sr.guardian.last.at,"Szpital · kontakt z rodziną",sr.guardian.last.result==="ok"?"Jest komu przekazać "+child:"Brak kontaktu z rodziną: wypis niemożliwy",sr.guardian.last.result==="ok"?"Rodzina oddzwoniła. Dopiero teraz szpital może wypisać "+child+".":Child+" zostaje na oddziale pod opieką personelu, a sprawa zostaje otwarta. Pokaz zatrzymuje się tutaj.",
  sr.guardian.last.result==="ok"?"":"nie ma komu przekazać "+(cx.adult?"pacjenta":"dziecka")+" przy wypisie. Szpital próbuje dalej.","Kontakt nie jest dowodem udzielenia pomocy.");
 if(dis&&dis.status==="accepted")add("back","Krok 5 · poradnia","Poradnia przejmuje dalsze prowadzenie","Karta dotarła, została odczytana i przejęta: to trzy osobne kroki. Plan opieki przeliczony z uwzględnieniem epizodu.","","Teraz poradnia wysyła zadania do sieci opieki.");
 if(!k.progress.open)add("end","Koniec","Pętla zamknięta","Poradnia potwierdziła kontakt z rodziną, a nadzór potwierdził wykonanie zadań przez sieć opieki.","sam kontakt nie jest dowodem udzielenia pomocy, dlatego potrzebne są oba potwierdzenia.","");
 return out;}
function popCheck(){var k=views.K&&views.K.case;if(!k)return;var evs=popEvents();
 if(POPCASE!==k.id){POPCASE=k.id;POPSEEN={};POPQ=[];var fresh=!k.sensor||!(k.sensor.detected||k.sensor.earlyAt);evs.forEach(function(ev){if(!fresh)POPSEEN[ev.id]=1;});if(!fresh)return;}
 evs.forEach(function(ev){if(!POPSEEN[ev.id]){POPSEEN[ev.id]=1;POPQ.push(ev);}});if(!popOpen)popNext();}
function popNext(){var ev=POPQ.shift();if(!ev){popOpen=false;$("pop").hidden=true;return;}popOpen=true;txt("popW",ev.w);txt("popT",ev.t);txt("popX",ev.x);$("popY").hidden=!ev.y;txt("popYs",ev.y);txt("popD",ev.d);$("popD").hidden=!ev.d;
 var ms=readMs([ev.w,ev.t,ev.x,ev.y?"Dlaczego: "+ev.y:"",ev.d].join(" "));$("pop").setAttribute("data-ms",String(ms));
 if(EMB&&window.parent!==window)window.parent.postMessage({type:"glukocare-step",w:ev.w,t:ev.t,x:ev.x,ms:ms},location.origin);
 var b=$("popBar");b.style.animation="none";void b.offsetWidth;b.style.animation=reduced?"none":"popt "+ms+"ms linear forwards";$("pop").hidden=false;clearTimeout(popTimer);popTimer=setTimeout(popNext,ms);}
$("popOk").onclick=function(){clearTimeout(popTimer);popNext();};document.addEventListener("keydown",function(ev){if(ev.key==="Escape"&&popOpen){clearTimeout(popTimer);popNext();}});
// Who took the family alarm of the same case (2026-12-29, one case for every screen): read-only, from the server.
function paintFam(){[["s","K"],["k","K"],["e","E"],["m","M"]].forEach(function(d){var n=$(d[0]+"Fam");if(!n)return;var f=views[d[1]]&&views[d[1]].case&&views[d[1]].family;n.hidden=!f;if(f){n.textContent=f.text;n.setAttribute("data-tone",f.tone||"");}});}
// Sfera pacjenta (lib/early-alarm.mjs): the level comes from the server; the page only draws it and plays its cue.
// After the episode the last reading is not today's: the sphere says so instead of staying red on an old value.
var sfPrev=null,SND=null;
function sfNow(){var k=views.K&&views.K.case,s=k&&k.sensor;return s&&s.early&&!pastEpisode()&&!measuredBy(s)?s.early:null;}
function paintSfera(){var card=$("sfCard");if(!card)return;if(!SND&&$("sndOn"))SND=soundSetup({page:"pokaz",repeatMs:ALERT_REPEAT_MS,repeats:ALERT_REPEATS,onEnable:function(){var e=sfNow();sfPrev=e;return e?earlyCue(null,e,BYSTANDER_CALL):null;}});
 var k=views.K&&views.K.case,s=k&&k.sensor,e=sfNow(),past=!!(s&&s.last&&!e&&(pastEpisode()||measuredBy(s)));
 var lvl=e?e.level:past?"past":"none",tone=e?e.tone:"calm";if(card.dataset.tone!==tone)card.dataset.tone=tone;if(card.dataset.level!==lvl)card.dataset.level=lvl;
 txt("sfT",e?e.title:past?"Po alarmie: odczyt z epizodu, nie bieżący":k&&!s?"Brak czujnika w tej sprawie":"Sfera czeka na odczyty");
 txt("sfD",e?e.detail:past?"Glikemię mierzą teraz ludzie (ZRM albo SOR). Sfera nie pokazuje starego odczytu jako bieżącego.":k&&!s?"Bez czujnika Sfera nie ma czego liczyć; rozpoznanie stawia człowiek.":"Sfera nie czeka na odczyt poniżej 54: liczy tempo spadku i prognozę za 30 minut.");
 var cue=e?earlyCue(sfPrev,e,BYSTANDER_CALL):null;if(e||past)sfPrev=e||{level:"past"};if(cue&&SND)SND.play(cue);}
function paint(){syncVariant();paintFam();paintChips();popCheck();paintSfera();paintReader();paintFlow();paintS();paintK();paintE();paintMon();paintM();paintC();paintX();paintSum();acts("K");acts("E");acts("M");if(EMB)embedded();}
// ---- Framed in the mock-up page /makieta (lib/mockup.mjs) ----
// The tablet follows the case: the ambulance crew until the SOR admits the patient (no crew in ketoacidosis: the SOR), unless the viewer
// picked a tab. The page around gets what is true now and each step window's words (same origin only), and it can
// start the chosen scenario or stop: this frame is then the one that plays the case, with the same autopilot.
function embedded(){var k=views.K&&views.K.case,e=views.E&&views.E.case;
 if(follow&&k){var want=(e&&e.sor&&e.sor.arrived)||k.scenario!=="hypo"?"E":"M";if(TABS.indexOf(want)>=0&&cur!==want)show(want);}
 var ms=k?k.progress.milestones:[],done=ms.filter(function(m){return m.done;}).length,first=ms.filter(function(m){return !m.done;})[0];
 var msg={type:"glukocare-desk",story:k?storyNow():"",open:k?k.progress.open:null,owner:k?k.owner:null,variant:k?k.scenario+":"+(k.variant||""):null,variantLabel:k?k.variantLabel||"":"",
  done:done,total:ms.length,next:first?first.label:"",auto:auto,online:online,view:cur};
 var key=JSON.stringify(msg);if(key!==embedded.last&&window.parent!==window){embedded.last=key;window.parent.postMessage(msg,location.origin);}}
if(EMB){TABS.forEach(function(r){$("t"+r).setAttribute("data-show","1");});if(TABS.length>1)document.documentElement.setAttribute("data-tabs","1");
 window.addEventListener("message",function(ev){if(ev.origin!==location.origin||ev.source!==window.parent)return;var d=ev.data||{};
  // A new case of the chosen scenario (the list under "Więcej" may not be filled yet, so the case itself is asked
  // for), then the same autopilot as "▶ Odtwórz przebieg"; a loop still running from before ends (apGen).
  if(d.type==="glukocare-play"){var p=/^(hypo|dka):([a-z0-9]+)$/.exec(String(d.variant||""))||[null,"hypo",null];follow=TABS.length>1;auto=false;apGen++;
   start(p[1],p[2]).then(function(){if(!auto)autopilot();});}
  else if(d.type==="glukocare-stop"){if(auto){auto=false;paint();}}});}
// ---- New case and the autopilot (the same buttons a person would press, through the same API) ----
function wait(ms){return new Promise(function(r){setTimeout(r,ms);});}
var vFilled=false;function fillVariants(v){if(vFilled||!v||!v.variants)return;vFilled=true;var s=$("variant");["hypo","dka"].forEach(function(sc){var g=document.createElement("optgroup");g.label=sc==="hypo"?"Hipoglikemia":"Kwasica ketonowa";(v.variants[sc]||[]).forEach(function(x){var o=document.createElement("option");o.value=sc+":"+x.id;o.textContent=x.label;if(x.path)o.dataset.path=x.path;g.append(o);});s.append(g);});pathLink();}
// Poradnia layout ("Dostosuj"): order, hidden and wide cards, kept in this browser only. Safety cards are fixed.
var KEY_LAYOUT="glukocare.pulpit.poradnia.uklad",FIXED={glu:1,alarm:1},NOHIDE={msgs:1};
var WNAME={glu:"Glukoza teraz",alarm:"Rozpoznanie systemu",tir:"Czas w zakresie",kit:"Zapasy ratunkowe",chart:"Odczyty czujnika",msgs:"Wiadomości z SOR",more:"Plan i sieć opieki"};
function kCards(){return Array.prototype.slice.call(document.querySelectorAll("#dK .card[data-w]"));}
var KDEF=kCards().map(function(c){return c.getAttribute("data-w");}),custOn=false;
function layoutFrom(o){var ok=function(a){return Array.isArray(a)?a.filter(function(x,i){return KDEF.indexOf(x)>=0&&a.indexOf(x)===i;}):[];};
 if(!o||typeof o!=="object")o={};var order=ok(o.order);KDEF.forEach(function(x){if(order.indexOf(x)<0)order.push(x);});
 return {order:KDEF.filter(function(x){return FIXED[x];}).concat(order.filter(function(x){return !FIXED[x];})),
  hidden:ok(o.hidden).filter(function(x){return !FIXED[x]&&!NOHIDE[x];}),wide:ok(o.wide)};}
function loadLayout(){var o=null;try{o=JSON.parse(localStorage.getItem(KEY_LAYOUT)||"null");}catch(e){o=null;}return layoutFrom(o);}
var lay=loadLayout();
function saveLayout(){try{localStorage.setItem(KEY_LAYOUT,JSON.stringify(lay));}catch(e){}}
function cbtn(act,w,label,aria){return h("button",{type:"button","data-act":act,"data-for":w,"aria-label":aria||label,text:label});}
function ctool(c){var w=c.getAttribute("data-w"),t=c.querySelector(".ctool");
 if(!t){t=h("span",{cls:"ctool"});if(c.tagName==="DETAILS")c.querySelector("summary").append(t);else c.prepend(t);}
 var name=WNAME[w]||w,mov=lay.order.filter(function(x){return !FIXED[x];}),i=mov.indexOf(w),hid=lay.hidden.indexOf(w)>=0,wide=lay.wide.indexOf(w)>=0;
 if(FIXED[w]){t.replaceChildren(h("span",{cls:"lock",text:"🔒 stała karta, bezpieczeństwo"}));return;}
 t.replaceChildren(i>0?cbtn("up",w,"↑","Wyżej: "+name):"",i<mov.length-1?cbtn("down",w,"↓","Niżej: "+name):"",
  cbtn("wide",w,wide?"Węższa":"Szersza",(wide?"Węższa: ":"Szersza: ")+name),
  NOHIDE[w]?h("span",{cls:"keep",text:"nie do ukrycia"}):cbtn(hid?"show":"hide",w,hid?"Pokaż":"Ukryj",(hid?"Pokaż: ":"Ukryj: ")+name));}
function applyLayout(){kCards().forEach(function(c){var w=c.getAttribute("data-w");c.style.order=String(lay.order.indexOf(w));
  if(lay.hidden.indexOf(w)>=0&&!c.hasAttribute("data-alert"))c.setAttribute("data-hid","1");else c.removeAttribute("data-hid");
  c.classList.toggle("wide",lay.wide.indexOf(w)>=0);ctool(c);});
 $("dK").classList.toggle("cust",custOn);$("kCustBar").hidden=!custOn;$("kCust").setAttribute("aria-pressed",String(custOn));txt("kCust",custOn?"Gotowe":"Dostosuj");}
function toggleIn(a,w){var i=a.indexOf(w);if(i>=0)a.splice(i,1);else a.push(w);}
$("kCust").addEventListener("click",function(){custOn=!custOn;applyLayout();});
$("kReset").addEventListener("click",function(){lay=layoutFrom(null);try{localStorage.removeItem(KEY_LAYOUT);}catch(e){}applyLayout();});
$("dK").addEventListener("click",function(ev){var b=ev.target&&ev.target.closest?ev.target.closest(".ctool [data-act]"):null;if(!b)return;ev.preventDefault();ev.stopPropagation();
 var w=b.getAttribute("data-for"),act=b.getAttribute("data-act");if(FIXED[w])return;
 if(act==="hide"){if(!NOHIDE[w]&&lay.hidden.indexOf(w)<0)lay.hidden.push(w);}else if(act==="show")toggleIn(lay.hidden,w);else if(act==="wide")toggleIn(lay.wide,w);
 else if(act==="up"||act==="down"){var i=lay.order.indexOf(w),j=i+(act==="up"?-1:1);if(j>=0&&j<lay.order.length&&!FIXED[lay.order[j]]){lay.order[i]=lay.order[j];lay.order[j]=w;}}
 saveLayout();applyLayout();var again=document.querySelector('#dK [data-w="'+w+'"] .ctool [data-act="'+act+'"]')||document.querySelector('#dK [data-w="'+w+'"] .ctool button');if(again)again.focus();});
applyLayout();
// ---- "Zapytaj AI" on the clinic, SOR and ZRM dashboards (2026-12-25) ----
// The owner: the communicator adds nothing on the main page, it belongs on the clinic pages. So it answers here, next to
// the work, instead of sending the visitor away. Rule-based answers from lib/assistant.mjs (no model, no key, nothing
// sent): it explains how the case works and never gives a dose, a diagnosis or a call.
var AI_KB=${AI_KB},answerFor=${AI_ANSWER};
var AI_CHIPS={K:["Kto prowadzi sprawę?","Czym różni się odbiór od kontaktu?","Co gdy nie ma kontaktu?"],E:["Co dostaje SOR przy przekazaniu?","Co gdy rodzic jest nieosiągalny?","Kto prowadzi sprawę?"],M:["Dlaczego karetka czasem nie jedzie?","Gdzie jest glukagon w mieście?","Co gdy nie ma kontaktu?"]};
function aiAsk(box,text){var log=box.querySelector(".ailog"),a=answerFor(String(text).slice(0,300),AI_KB);
 var me=document.createElement("li");me.className="me";me.textContent=text;var li=document.createElement("li");li.dataset.tone=a.tone;li.dataset.id=a.id;li.textContent=a.text;
 log.append(me,li);log.scrollTop=log.scrollHeight;}
function aiBox(btn){var head=btn.parentNode,box=head.nextElementSibling,r=btn.closest(".dash").dataset.r;
 if(box&&box.classList.contains("aibox"))return box;
 box=document.createElement("div");box.className="aibox";box.id="ai"+r;box.hidden=true;box.setAttribute("role","region");box.setAttribute("aria-label","Zapytaj AI");
 box.innerHTML='<div class="aihd"><b>Zapytaj AI</b><button type="button" class="aix" aria-label="Zamknij pomoc AI">×</button></div><ul class="ailog" aria-live="polite"></ul><div class="aichips" role="group" aria-label="Podpowiedzi"></div>'+
  '<form class="aiform" autocomplete="off"><input type="text" maxlength="300" aria-label="Twoje pytanie" placeholder="Zadaj pytanie o tę sprawę"><button type="submit">Zapytaj</button></form>'+
  '<p class="ainote">Odpowiedzi z gotowych reguł, bez modelu językowego. Nie stawia rozpoznań, nie podaje dawek i niczego nie wysyła. W nagłym stanie dzwoń 112.</p>';
 head.parentNode.insertBefore(box,head.nextSibling);btn.setAttribute("aria-controls",box.id);
 (AI_CHIPS[r]||[]).forEach(function(c){var b=document.createElement("button");b.type="button";b.className="ghost";b.textContent=c;b.onclick=function(){aiAsk(box,c);};box.querySelector(".aichips").append(b);});
 box.querySelector(".aix").onclick=function(){box.hidden=true;btn.setAttribute("aria-expanded","false");btn.focus();};
 box.querySelector("form").onsubmit=function(e){e.preventDefault();var inp=box.querySelector("input"),t=inp.value.trim();if(t){aiAsk(box,t);inp.value="";}};
 return box;}
function aiOpen(btn,text){var box=aiBox(btn);box.hidden=false;btn.setAttribute("aria-expanded","true");if(!box.querySelector(".ailog li"))aiAsk(box,text||btn.dataset.ai);}
Array.prototype.forEach.call(document.querySelectorAll("button.aiq"),function(b){b.onclick=function(){var box=aiBox(b);if(!box.hidden){box.hidden=true;b.setAttribute("aria-expanded","false");}else aiOpen(b);};});
// Old links to the Komunikator (/komunikator?pytanie=…) land on the clinic with their question answered here.
if(q.get("pytanie")){var aiB=document.querySelector('[data-r="'+cur+'"] button.aiq')||document.querySelector('[data-r="K"] button.aiq');if(aiB)aiOpen(aiB,q.get("pytanie"));}
function pathLink(){var s=$("variant"),o=s.options[s.selectedIndex],a=$("pathLink");if(!a)return;var base=String(location.pathname||"").slice(-5)===".html"?"sciezka.html":"/sciezka";a.href=base+(o&&o.dataset.path?"?wariant="+o.dataset.path:"?scenariusz="+(String(s.value).split(":")[0]==="dka"?"dka":"hypo"));}
function sameVariant(k){var ch=chosen();return k.scenario===ch.sc&&(!ch.v||k.variant===ch.v);}
// The list follows the case on the screen (started here, from "Więcej" or on another device), once per new case.
var shownCase=null;function syncVariant(){var k=views.K&&views.K.case,s=$("variant");if(!k||k.id===shownCase||!s.options.length)return;shownCase=k.id;var val=k.scenario+":"+k.variant;
 for(var i=0;i<s.options.length;i++)if(s.options[i].value===val){if(s.value!==val){s.value=val;pathLink();}break;}}
// Four scenarios up front (2026-12-22: the list of 18 was too long); the rest are in the full list under "Więcej".
function paintChips(){var s=$("variant"),v=s.value,hit=false,b=document.querySelectorAll("#vChips button");for(var i=0;i<b.length;i++){var on=b[i].getAttribute("data-v")===v;if(on)hit=true;if(b[i].getAttribute("aria-pressed")!==String(on))b[i].setAttribute("aria-pressed",String(on));}
 var o=s.options[s.selectedIndex],ot=$("vOther");ot.hidden=hit||!o;if(!hit&&o)txt("vOther","Inny: "+o.textContent);}
function chosen(){var p=String($("variant").value||"hypo:wf").split(":");return {sc:p[0]==="dka"?"dka":"hypo",v:p[1]||null};}
function start(sc,variant){auto=false;busy=true;paint();var b={scenario:sc,role:"K"};if(variant)b.variant=variant;return api("K","/api/loop/start",b).catch(function(){}).then(function(){busy=false;return poll();});}
var apGen=0;function autopilot(){if(auto){auto=false;paint();return;}auto=true;paint();var fresh=true,g=++apGen;
 (function loop(){if(!auto||g!==apGen)return;fetchSet(ALL).then(paint).then(function(){if(!auto||g!==apGen)return;// paused while the views were read (slow network, CI 2026-12-23): no step
  var k=views.E&&views.E.case,first=fresh;fresh=false;
  // One button plays what the list shows: no case, a finished case or another variant chosen = a new case of the chosen variant.
  if(!k||(first&&(!k.progress.open||!sameVariant(k)))){var ch=chosen();return start(ch.sc,ch.v).then(function(){auto=true;return wait(900).then(loop);});}
  if(!k.progress.open){auto=false;paint();return;}
  if(popOpen)return wait(300).then(loop);// the show waits while a window says what happens
  var nx=function(r){return views[r]&&views[r].case&&views[r].case.next?views[r].case.next:[];},en=nx("E"),kn=nx("K"),mn=nx("M"),pick=null,kc=views.K&&views.K.case;
  var ok=function(r,s){var p=s.split(":");if(r!=="Q"||p[0]!=="take")return p[0]!=="decline";var t=views.Q.case.net.mine.filter(function(x){return x.id===p[1];})[0];return !t||t.attempt>1;};
  if(k.linkDown&&k.progress.failed)pick=["K","link",{down:false}];else if(en.indexOf("resend")>=0)pick=["E","resend"];else if(kn.indexOf("resend")>=0)pick=["K","resend"];
  // The crew reaches the school a trip after the alarm, records its findings and decides the way its criteria point;
  // the ride to the SOR takes half a trip. Without a crew (ketoacidosis) the parents' ride takes a trip.
  else if(mn[0]==="scene"&&!(kc&&kc.sensor&&kc.sensor.detected&&Date.now()+offset-kc.sensor.detected.at>=TRIP))pick=null;
  else if(mn.length&&mn[0]!=="resend")pick=["M",mn[0],mn[0]==="zrmAssess"?{findings:views.M.case.demoFindings}:mn[0]==="zrmDecide"?{result:views.M.case.zrm.criteria.pointsTo}:null];
  else if(mn.indexOf("resend")>=0)pick=["M","resend"];
  else if(en[0]==="arrive"&&!(function(){var z=views.M&&views.M.case&&views.M.case.zrm;if(z&&z.decided)return Date.now()+offset-z.decided>=TRIP/2;return kc&&kc.sensor&&kc.sensor.detected&&Date.now()+offset-kc.sensor.detected.at>=TRIP;})())pick=null;
  // The SOR doctor decides the way the criteria point; for ketoacidosis the classification of the labs is the basis.
  else if(en[0]==="observe")pick=["E","observe",{findings:views.E.demoFindings}];
  else if(en[0]==="guardian"){if(k.sor&&k.sor.guardian&&k.sor.guardian.last){auto=false;paint();return;}pick=["E","guardian",{result:views.E.demoGuardian||"ok"}];}
  else if(en[0]==="decide")pick=["E","decide",{result:k.sor.criteria&&k.sor.criteria.pointsTo?k.sor.criteria.pointsTo:k.sor.classification&&k.sor.classification.dka?"admit":"discharge"}];
  else if(en.length&&!(en[0]==="triage"&&k.progress.pending))pick=["E",en[0]];
  else{var order=[["K",kn],["N",nx("N")],["Z",nx("Z")],["W",nx("W")],["Q",nx("Q")]];for(var i=0;i<order.length&&!pick;i++){var r=order[i][0];var c=order[i][1].filter(function(s){return s.split(":")[0]!=="entry"&&ok(r,s);})[0];if(c){var p=c.split(":");pick=[r,p[0],p[1]?{task:p[1]}:null];}}}
  if(!pick)return wait(500).then(loop);
  var b={step:pick[1],version:k.version,role:pick[0]};if(pick[1]==="assess")b.labs=views.E.demoLabs;if(pick[1]==="contact")b.result="ok";if(pick[2])for(var x in pick[2])b[x]=pick[2][x];
  if(!auto)return;busy=true;paint();return api(pick[0],"/api/loop/step",b).catch(function(){}).then(function(){busy=false;return pace().then(loop);});});})();}
// "Krok po kroku": after each step the autopilot waits for "Dalej"; "Na żywo" moves on by itself.
function pace(){if(!stepMode)return wait(1300);return fetchSet(ALL).then(paint).then(function(){return new Promise(function(r){nextGo=r;paint();});});}
function go(){var r=nextGo;nextGo=null;paint();if(r)r();}
function setTempo(on){stepMode=on;var u=new URL(location.href);if(on)u.searchParams.set("tempo","krok");else u.searchParams.delete("tempo");if(history.replaceState)history.replaceState(null,"",u.pathname+u.search);if(!on)go();paint();}
$("opts").addEventListener("click",function(e){var t=e.target;if(t&&t.closest&&t.closest(".optm button,.optm a"))this.open=false;});
$("newHypo").onclick=function(){start("hypo");};$("newDka").onclick=function(){start("dka");};$("newVariant").onclick=function(){var ch=chosen();start(ch.sc,ch.v);};$("variant").onchange=function(){pathLink();paintChips();};(function(){var b=document.querySelectorAll("#vChips button");for(var i=0;i<b.length;i++)b[i].onclick=function(){var s=$("variant"),v=this.getAttribute("data-v");for(var j=0;j<s.options.length;j++)if(s.options[j].value===v){s.value=v;pathLink();paintChips();break;}};})();$("auto").onclick=function(){if(auto)go();autopilot();};
$("next").onclick=go;$("tempoLive").onclick=function(){setTempo(false);};$("tempoStep").onclick=function(){setTempo(true);};
if(!reduced&&window.MutationObserver){var mo=new MutationObserver(function(ms){var seen=[];ms.forEach(function(m){var el=m.target.nodeType===1?m.target:m.target.parentNode;while(el&&!(el.classList&&el.classList.contains("num")))el=el.parentNode;if(el&&seen.indexOf(el)<0)seen.push(el);});
 seen.forEach(function(el){if(el._anim)return;var nv=parseFloat(el.firstChild&&el.firstChild.nodeType===3?el.firstChild.nodeValue:"");if(!el._seen){el._seen=1;el._v=nv;return;}if(isFinite(el._v)&&isFinite(nv)&&/^\d+$/.test(el.firstChild.nodeValue))countTo(el,el._v,nv);el._v=nv;el.classList.remove("bump");var cd=el.closest(".card");if(cd)cd.classList.remove("bumpc");void el.offsetWidth;el.classList.add("bump");if(cd)cd.classList.add("bumpc");});});
 Array.prototype.forEach.call(document.querySelectorAll(".num"),function(n){mo.observe(n,{childList:true,characterData:true,subtree:true});});}
if(!reduced&&window.MutationObserver){var mo2=new MutationObserver(function(ms){ms.forEach(function(m){var el=m.target.nodeType===1?m.target:m.target.parentNode;while(el&&el.tagName!=="H1")el=el.parentNode;if(el&&el.textContent!==el._w)words(el);});});
 Array.prototype.forEach.call(document.querySelectorAll(".dhead h1,.pcard h1"),function(n){mo2.observe(n,{childList:true,characterData:true,subtree:true});words(n);});}
if(!reduced)requestAnimationFrame(orbit);else setTimeout(function(){orbit(0);},50);
show(cur);poll();setInterval(function(){if(!busy&&!document.hidden)poll();},800);
if(!reduced)setInterval(function(){if(views.M&&views.M.case&&cur==="M")drawMap(views.M,views.M.case);},120);
setInterval(function(){var m=views.E&&views.E.case&&views.E.case.sor&&views.E.case.sor.monitor;if(cur==="E"&&m&&m.stage==="transport"&&!document.hidden)drawMon(views.E,m);},reduced?1000:150);
// ?start=1 (Pokaz in the menu, the Start page buttons): nothing plays by itself. A clear "Zacznij pokaz" card waits
// for the person (owner 2026-12-31: "po kliknięciu w pokaz nie od razu załączał się pokaz, tylko wyraźnie zacznij").
// While the card waits, the play/tempo/more controls and the steps strip step aside: "Zacznij pokaz" is the only start
// button, and on a phone the card is no longer pushed half a screen down. Scenario chips stay (the card points to them).
if(q.get("start")==="1"){var si=$("showIntro"),de=document.documentElement,hideIntro=function(){si.hidden=true;delete de.dataset.intro;};si.hidden=false;de.dataset.intro="1";
 var pv=document.querySelector('#vChips button[aria-pressed="true"]');if(pv)$("showVar").textContent=pv.textContent;
 $("showGo").onclick=function(){hideIntro();var ch=chosen();start(ch.sc,ch.v).then(function(){if(!auto)autopilot();});};
 $("auto").addEventListener("click",hideIntro);Array.prototype.forEach.call(document.querySelectorAll("#vChips button"),function(b){b.addEventListener("click",function(){$("showVar").textContent=b.textContent;});});
 setTimeout(function(){try{$("showGo").focus({preventScroll:true});}catch(e){}},60);}
})();
</script>
</body></html>`;
