// Light pastel look for every page that was drawn dark ("Do wszystkiego", 2026-12-19).
// The pages keep their own markup, logic and colour roles; this module turns a dark page light when it is served:
//  1. every colour in the page (styles, style="" attributes, SVG attributes, colours in its scripts) is mapped to the
//     light side by its role: a dark surface becomes a pale tint of the same hue, light text becomes dark text,
//     strong accents (alarm red, amber, green) keep their colour so the states stay as distinct as before;
//  2. a hand-made layer (soft blue waves, white glass cards, pastel sphere gradient) goes on top.
// A page that is already light (no "color-scheme:dark") is returned unchanged, and so is a page already turned:
// running it twice changes nothing. Look only: no state, rule or text is changed here.
import { oneLook, blueShift, typeScale, VIOLET_PAGES, ONE_FONT } from "./one-look.mjs";

/** @param {number} x @param {number} a @param {number} b */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// sRGB <-> OKLab (Björn Ottosson's formulas).
/** @param {number} c */
const toLin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
/** @param {number} c */
const toGam = c => c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
/** @param {number} r @param {number} g @param {number} b @returns {number[]} */
function rgbToOklch(r, g, b) {
  const R = toLin(r / 255), G = toLin(g / 255), B = toLin(b / 255);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, Bb), (Math.atan2(Bb, A) * 180 / Math.PI + 360) % 360];
}
/** @param {number} L @param {number} C @param {number} h @returns {number[]} */
function oklchToRgbRaw(L, C, h) {
  const A = C * Math.cos(h * Math.PI / 180), B = C * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ];
}
// Out of gamut: keep lightness and hue, lower the chroma until it fits.
/** @param {number} L @param {number} C @param {number} h @returns {number[]} */
function oklchToRgb(L, C, h) {
  let lo = 0, hi = C, rgb = oklchToRgbRaw(L, C, h);
  const inside = (/** @type {number[]} */ v) => v.every(x => x >= -1e-4 && x <= 1 + 1e-4);
  if (!inside(rgb)) {
    for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (inside(oklchToRgbRaw(L, mid, h))) lo = mid; else hi = mid; }
    rgb = oklchToRgbRaw(L, lo, h);
  }
  return rgb.map(x => Math.round(clamp(toGam(clamp(x, 0, 1)), 0, 1) * 255));
}

// Lightness of a dark-theme colour → lightness on the light theme (monotone, falling).
const KNOTS = [[0, 0.99], [0.1, 0.985], [0.2, 0.96], [0.3, 0.915], [0.45, 0.8], [0.6, 0.6], [0.75, 0.46], [0.9, 0.31], [1, 0.22]];
/** @param {number} L */
function flipL(L) {
  for (let i = 1; i < KNOTS.length; i++) {
    const [x0, y0] = KNOTS[i - 1], [x1, y1] = KNOTS[i];
    if (L <= x1) return y0 + (y1 - y0) * (L - x0) / (x1 - x0);
  }
  return KNOTS[KNOTS.length - 1][1];
}
const NEUTRAL_HUE = 258; // grey-violet surfaces of the dark theme become a cool, faintly blue white
// The light look (2026-12-30 warm cream; 2026-12-31 the owner chose a cool clinical blue-white from a reference: light
// grey page, white cards, navy ink, one strong blue) turns the same surfaces into a cool white and the ink into navy.
// The name WARM_* stays for the light look as a whole.
const WARM_HUE = 255;
let hueNow = NEUTRAL_HUE;

/** @typedef {"text"|"surface"|"shadow"} Role */
/**
 * @param {number[]} rgb @param {Role} role @param {number} [alpha]
 * @param {boolean} [onStrong] the same rule paints a strong colour behind it
 * @param {string} [prop] the CSS property or attribute it belongs to
 * @returns {[number[], number]}
 */
export function mapColor(rgb, role, alpha = 1, onStrong = false, prop = "") {
  const [L, C, h] = rgbToOklch(rgb[0], rgb[1], rgb[2]);
  const neutral = C < 0.07;
  if (role === "shadow") {
    if (L < 0.45) return [oklchToRgb(0.36, 0.06, hueNow), +(alpha * 0.32).toFixed(3)];
    return [oklchToRgb(Math.min(L, 0.8), C, h), +(alpha * 0.45).toFixed(3)];
  }
  if (role === "text") {
    if (L <= 0.55) return [rgb, alpha];
    // White text on a strong coloured fill of the same rule (a button, a badge) stays white.
    if (onStrong && L > 0.97 && C < 0.03) return [rgb, alpha];
    if (neutral) return [oklchToRgb(flipL(L), hueNow === WARM_HUE ? 0.02 : 0.045, hueNow + 4), alpha];
    return [oklchToRgb(clamp(flipL(L), 0.3, 0.45), C, h), alpha];
  }
  // surface: background, border, fill, stroke, gradients, canvas paint
  // A white background (a pressed segment, a light chip, a sphere's soft shine) stays white: white on the pale
  // page is the look. White ink (an arrow, a line drawn in fill or stroke) turns dark like text.
  if (neutral && L > 0.93 && alpha >= 0.25 && /^background/.test(prop)) return [[255, 255, 255], alpha];
  // Warm look: a greyish navy surface of the dark theme turns warm white too, not faint lavender.
  if (neutral && hueNow === WARM_HUE && L <= 0.6 && h >= 215 && h <= 320) return [oklchToRgb(flipL(L), 0.008, WARM_HUE), alpha];
  if (neutral) return [oklchToRgb(flipL(L), clamp(C, 0.012, 0.035), L > 0.6 || C < 0.02 ? hueNow : h), alpha];
  if (L < 0.5) {
    const L2 = flipL(L);
    // Warm look (2026-12-31 "mdłe"): the navy and violet panels of the dark theme were theme, not state; as pale
    // lavender they washed every screen out. They become warm white. Red, amber and green panels keep a clearer tint,
    // so a state reads at a glance.
    if (hueNow === WARM_HUE) {
      if (h >= 215 && h <= 320) return [oklchToRgb(Math.max(L2, 0.975), 0.008, WARM_HUE), alpha];
      return [oklchToRgb(Math.min(L2, 0.95), Math.min(C, L2 > 0.9 ? 0.065 : 0.11), h), alpha];
    }
    return [oklchToRgb(L2, Math.min(C, L2 > 0.9 ? 0.05 : 0.09), h), alpha];
  }
  // Warm look: bright accents drawn to glow on black (sky blue, mint, pink, yellow dots, chart lines, icon strokes) are
  // too light on cream (1.6–2.3:1). They are deepened to the same hue at a lightness that reads on the light page.
  if (hueNow === WARM_HUE && L > 0.68 && !(h > 285 && h < 345)) return [oklchToRgb(0.62, Math.min(C * 1.05, 0.2), h), alpha];
  return [rgb, alpha];
}

/** @param {number} n */
const hex2 = n => n.toString(16).padStart(2, "0");
/** @param {number[]} rgb @param {number} a @param {number} len */
function fmtHex(rgb, a, len) {
  const base = "#" + rgb.map(hex2).join("");
  if (len === 4 || len === 8 || a < 1) return base + hex2(Math.round(clamp(a, 0, 1) * 255));
  return base;
}
/** @param {string} h @returns {[number[], number]} */
function parseHex(h) {
  const s = h.slice(1);
  const full = s.length <= 4 ? s.split("").map(c => c + c).join("") : s;
  const rgb = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
  const a = full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1;
  return [rgb, a];
}

const TEXT_PROPS = new Set(["color", "-webkit-text-fill-color", "caret-color", "textcolor"]);
const SHADOW_PROPS = new Set(["box-shadow", "text-shadow", "filter", "drop-shadow", "shadowcolor"]);
/** @param {string} prop @returns {Role} */
function roleOf(prop) {
  const p = (prop || "").toLowerCase();
  // A colour variable: its name says what it paints (--text, --muted, --dim are text; --glow, --shadow shadows).
  if (p.startsWith("--")) return /text|muted|ink|fg|dim|label/.test(p) ? "text" : /shadow|glow/.test(p) ? "shadow" : "surface";
  if (TEXT_PROPS.has(p)) return "text";
  if (SHADOW_PROPS.has(p)) return "shadow";
  return "surface";
}
// The property a colour belongs to: the nearest "name:" or name= before it, within the same declaration.
/** @param {string} text @param {number} i */
function propBefore(text, i) {
  const ctx = text.slice(Math.max(0, i - 160), i);
  const m = ctx.match(/([A-Za-z-]+)\s*(?::|=)\s*["'`]?[^:;={}"'`<>]*$/);
  if (!m) return "";
  // drop-shadow(...) inside filter: shadow
  if (/drop-shadow\([^)]*$/.test(ctx)) return "drop-shadow";
  return m[1];
}

/** A matched colour (#hex or rgb()/rgba()) as [r,g,b] and alpha. @param {string} m @returns {[number[], number]} */
function parseColor(m) {
  if (m[0] === "#") return parseHex(m);
  const n = (m.match(/[\d.]+/g) || []).map(Number);
  return [n.slice(0, 3), n.length > 3 ? n[3] : 1];
}
const COLOR_RE = /(?<![&\w])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*[\d.]+\s*)?\)/g;

/** Turns every colour in a piece of page text by its role. Text between SKIP_OPEN and SKIP_CLOSE (styles that are
 * light already, such as the shared top bar) is left as it is. @param {string} text */
export function flipColors(text) {
  return text.split(SKIP_OPEN).map((part, n) => {
    if (n === 0) return flipPart(part);
    const end = part.indexOf(SKIP_CLOSE);
    return end < 0 ? part : part.slice(0, end) + flipPart(part.slice(end));
  }).join(SKIP_OPEN);
}
export const SKIP_OPEN = "/*pastel:keep*/", SKIP_CLOSE = "/*pastel:end*/";
// A strong colour: an accent that mapColor keeps (alarm red, green, blue, violet button).
/** @param {string} m */
function strong(m) {
  const [rgb, a] = parseColor(m);
  const [L, C] = rgbToOklch(rgb[0], rgb[1], rgb[2]);
  return a > 0.6 && C >= 0.07 && L >= 0.45 && L <= 0.8;
}
// Does the CSS rule around position i paint a strong background? Then its white text stays white.
/** @param {string} text @param {number} i */
function strongBehind(text, i) {
  const open = text.lastIndexOf("{", i), close = text.indexOf("}", i);
  if (open < 0 || close < 0 || text.lastIndexOf("}", i) > open) return false;
  const block = text.slice(open + 1, close);
  const bg = block.match(/background(?:-color|-image)?\s*:[^;]*/g);
  return !!bg && bg.some(d => (d.match(COLOR_RE) || []).some(strong));
}
// Is the colour at i painting text? CSS color, an SVG <text> element's fill, or fill in a rule for text.
/** @param {string} text @param {number} i */
function isTextFill(text, i) {
  const tag = text.lastIndexOf("<", i);
  if (tag >= 0 && text.lastIndexOf(">", i) < tag && /^<(text|tspan)\b/.test(text.slice(tag, tag + 7))) return true;
  const open = text.lastIndexOf("{", i);
  if (open < 0 || text.lastIndexOf("}", i) > open) return false;
  const sel = text.slice(Math.max(text.lastIndexOf("}", open), text.lastIndexOf("{", open - 1)) + 1, open);
  return /(^|[\s>,.])(text|tspan)(\b|$)|\btext\s*$/.test(sel.trim());
}
// Text painted with a colour variable (color:var(--ok)): the variable holds the bright accent of the dark theme,
// which is too pale for text on white. Mix it with ink, so green stays green but readable; fills keep the variable.
const VAR_TEXT_RE = /(^|[;{\s"'`])(color|fill)\s*:\s*var\((--[\w-]+)([^()]*(?:\([^()]*\))?[^()]*)\)/g;
/** @param {string} text */
function inkVars(text) {
  return text.replace(VAR_TEXT_RE, (/** @type {string} */ m, /** @type {string} */ pre, /** @type {string} */ prop, /** @type {string} */ name, /** @type {string} */ rest, /** @type {number} */ i) => {
    const at = i + pre.length;
    if (prop === "fill" && !isTextFill(text, at)) return m;
    if (strongBehind(text, at) || /text|muted|ink|fg|dim|label/.test(name)) return m;
    // Warm look: mixed with a warm near-black, so red stays red and amber stays amber (navy ink turned them mauve).
    if (hueNow === WARM_HUE) return `${pre}${prop}:color-mix(in oklab,var(${name}${rest}) 55%,#0f1b3d)`;
    return `${pre}${prop}:color-mix(in oklab,var(${name}${rest}) 52%,#1b2a4e)`;
  });
}
/** @param {string} text */
function flipPart(text) {
  return inkVars(text).replace(COLOR_RE, (/** @type {string} */ m, /** @type {number} */ i, /** @type {string} */ all) => {
    const prop = propBefore(all, i).toLowerCase();
    let role = roleOf(prop);
    if (role === "surface" && /fill$/.test(prop) && isTextFill(all, i)) role = "text";
    const onStrong = role === "text" && strongBehind(all, i);
    const [rgb, a] = parseColor(m);
    // Warm look: the deep end of an accent gradient (a blue button fading to navy) stays deep. Turned pale, it put
    // white text on cream at one end of every such button (2.2:1).
    if (hueNow === WARM_HUE && role === "surface" && a > 0.6 && deepStop(rgb) && accentGradient(all, i)) return m;
    const [out, a2] = mapColor(rgb, role, a, onStrong, prop);
    if (m[0] === "#") return fmtHex(out, a2, m.length - 1);
    return /^rgba/.test(m) || a2 < 1 ? `rgba(${out.join(",")},${+a2.toFixed(3)})` : `rgb(${out.join(",")})`;
  });
}

/** A deep, coloured gradient stop (navy, deep violet). @param {number[]} rgb */
function deepStop(rgb) { const [L, C] = rgbToOklch(rgb[0], rgb[1], rgb[2]); return L >= 0.25 && L < 0.5 && C >= 0.07; }
/** Is position i inside a gradient that also holds a strong accent? @param {string} text @param {number} i */
function accentGradient(text, i) {
  const start = text.lastIndexOf("gradient(", i);
  if (start < 0 || i - start > 200) return false;
  let depth = 0, end = start + 8;
  for (; end < text.length && end - start < 400; end++) {
    if (text[end] === "(") depth++;
    else if (text[end] === ")" && --depth === 0) break;
  }
  if (end < i) return false;
  return (text.slice(start, end).match(COLOR_RE) || []).some(strong);
}

// The hand-made layer: shared look for every turned page. Per-page details follow in PASTEL_PAGES.
/** The colour of the browser bar and the installed app's frame (manifest theme_color). */
export const THEME_COLOR = "#f5f8ff";

export const PASTEL_BASE = String.raw`
/* GlukoCare jasny pastel: miękkie niebieskie fale, białe szklane karty, sfera niebiesko-liliowo-różowa.
   Tylko CSS (bez obrazków data:), bo strony mają CSP bez img-src. */
:root{--pastel-ink:#16264a;--pastel-muted:#56688a;--pastel-sky:#dcebff;--pastel-lilac:#ece4ff;--pastel-pink:#ffe3ef;--pastel-mint:#dff7ef;--pastel-line:#dfe7f6;--pastel-glass:rgba(255,255,255,.74);--pastel-sphere:linear-gradient(135deg,#bfe3ff 0%,#cfd2ff 45%,#f3cdf0 100%);--pastel-btn:linear-gradient(135deg,#5b8cff 0%,#7f74f2 55%,#c56fd8 100%)}
html{background-color:#f5f8ff;background-image:radial-gradient(ellipse 60% 45% at 12% 0%,rgba(191,227,255,.75),transparent 70%),radial-gradient(ellipse 50% 40% at 92% 6%,rgba(240,214,255,.7),transparent 70%),radial-gradient(130% 55% at 25% 118%,rgba(208,226,255,.85),transparent 62%),radial-gradient(110% 60% at 85% 122%,rgba(222,232,255,.9),transparent 64%);background-repeat:no-repeat;background-attachment:fixed}
body{background:transparent}
/* Ruch: szklane bańki płyną w górę, białe fale kołyszą się na dole, karty miękko się pojawiają (tylko przezroczystość, bez przesuwania: układ stoi w miejscu od pierwszej klatki). Tylko transform i opacity
   (tanie dla przeglądarki), warstwy pod treścią i bez kliknięć; „ogranicz ruch” w systemie wyłącza wszystko. */
body::before,body::after{content:"";position:fixed;left:0;right:0;pointer-events:none;z-index:-1}
body::before{top:0;height:200vh;background-image:radial-gradient(circle at 8% 22%,rgba(255,255,255,.95) 0 3px,rgba(186,210,255,.55) 9px,transparent 15px),radial-gradient(circle at 23% 64%,rgba(255,255,255,.9) 0 2px,rgba(200,190,255,.5) 6px,transparent 10px),radial-gradient(circle at 41% 38%,rgba(255,255,255,.9) 0 4px,rgba(190,225,255,.5) 13px,transparent 21px),radial-gradient(circle at 63% 80%,rgba(255,255,255,.9) 0 2px,rgba(240,200,250,.55) 7px,transparent 11px),radial-gradient(circle at 78% 30%,rgba(255,255,255,.95) 0 5px,rgba(186,210,255,.5) 16px,transparent 26px),radial-gradient(circle at 92% 58%,rgba(255,255,255,.9) 0 2px,rgba(196,240,226,.6) 7px,transparent 11px);background-size:100% 100vh;background-repeat:repeat-y;opacity:.85;animation:gcBubbles 70s linear infinite}
body::after{bottom:0;height:46vh;left:-10%;right:-10%;background-image:radial-gradient(140% 120% at 35% 140%,transparent 57%,rgba(255,255,255,.95) 58.2%,transparent 59.6%),radial-gradient(120% 110% at 78% 146%,transparent 57%,rgba(255,255,255,.8) 58%,transparent 59.2%),radial-gradient(130% 100% at 55% 150%,transparent 60%,rgba(214,228,255,.7) 61%,transparent 62.4%);background-repeat:no-repeat;animation:gcWaves 22s ease-in-out infinite alternate}
@keyframes gcBubbles{from{transform:translateY(0)}to{transform:translateY(-100vh)}}
@keyframes gcWaves{from{transform:translateX(-3%)}to{transform:translateX(3%)}}
@keyframes gcRise{from{opacity:0}}
.card,main section{animation:gcRise .5s cubic-bezier(.2,.8,.2,1) backwards}
.card:nth-child(2),main section:nth-child(2){animation-delay:.06s}.card:nth-child(3),main section:nth-child(3){animation-delay:.12s}.card:nth-child(n+4),main section:nth-child(n+4){animation-delay:.18s}
button:not(:disabled){transition:filter .2s,box-shadow .2s,transform .15s}button:not(:disabled):hover{filter:brightness(1.05) saturate(1.08)}button:not(:disabled):active{transform:scale(.98)}
@media(prefers-reduced-motion:reduce){body::before,body::after,.card,main section{animation:none}button{transition:none}}
@media print{body::before,body::after{display:none}}
::selection{background:#cfe0ff;color:#16264a}
`;

/** @param {string} html a whole page @param {string} [extra] page-specific CSS layer */
export function pastelPage(html, extra = "") {
  if (!/color-scheme:\s*dark/.test(html)) return html;
  let out = flipColors(html).replace(/color-scheme:\s*dark/g, "color-scheme:light")
    .replace(/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="' + THEME_COLOR + '">');
  // Last style rules of the page, so they win over every earlier rule of the same weight. Inside the last style
  // block, not a new one, so the page keeps its number of style blocks.
  const layer = PASTEL_BASE + extra;
  const at = out.lastIndexOf("</style>");
  out = at >= 0 ? out.slice(0, at) + layer + out.slice(at) : out.replace("</head>", "<style>" + layer + "</style></head>");
  return out;
}

// Which look the site is served in. 2026-12-22 the owner chose "Ciemny high-tech" over the pastel: the pages are
// served as they are drawn (dark), with DARK_BASE on top. The pastel mapping above stays, unused, so the look can be
// switched back by setting LOOK to "pastel".
/** @type {"dark"|"pastel"} */
export const LOOK = "dark";
/** Browser bar and installed-app frame colour of the dark look. */
export const DARK_THEME_COLOR = "#070b16";
export const DARK_BASE = String.raw`
/* GlukoCare ciemny high-tech: ciemne tło, chłodna poświata, mocne kolory stanów. */
::selection{background:rgba(91,140,255,.45);color:#fff}
`;
/** The page in the dark look: as drawn, with DARK_BASE as its last style rules. A light page (no color-scheme:dark)
 * is left alone; running it twice changes nothing. @param {string} html @param {string} [extra] */
export function darkPage(html, extra = "") {
  if (!/color-scheme:\s*dark/.test(html) || html.includes("GlukoCare ciemny high-tech")) return html;
  const out = html.replace(/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="' + DARK_THEME_COLOR + '">');
  const layer = DARK_BASE + extra, at = out.lastIndexOf("</style>");
  return at >= 0 ? out.slice(0, at) + layer + out.slice(at) : out.replace("</head>", "<style>" + layer + "</style></head>");
}
/** The page in the site's look. @param {string} key @param {string} html */
export function lookPage(key, html) {
  if (LOOK === "dark" && WARM_KEYS.has(key)) return warmPage(key, html);
  return LOOK === "dark" ? oneLook(key, darkPage(html, DARK_PAGES[key] || "")) : pastelPage(html, /** @type {Record<string,string>} */ (PASTEL_PAGES)[key] || "");
}

/** A page drawn light (sign-in, Sfera AI, Komunikator AI) in the dark look: its own hand-written dark layer
 * (DARK_PAGES) goes last in its styles and overrides the light surfaces and ink; spheres, scripts and markup stay as
 * written. @param {string} html @param {string} [extra] */
export function darkFromLight(html, extra = "") {
  if (/color-scheme:\s*dark/.test(html) || html.includes("GlukoCare ciemny high-tech")) return html;
  let out = html.replace(/color-scheme:\s*light/g, "color-scheme:dark");
  if (!/color-scheme:\s*dark/.test(out)) extra = ":root{color-scheme:dark}" + extra;
  const meta = '<meta name="theme-color" content="' + DARK_THEME_COLOR + '">';
  out = /<meta name="theme-color"/.test(out) ? out.replace(/<meta name="theme-color" content="[^"]*">/, meta) : out.replace(/(<meta charset="utf-8">)/, "$1" + meta);
  const layer = DARK_BASE + extra, at = out.lastIndexOf("</style>");
  return at >= 0 ? out.slice(0, at) + layer + out.slice(at) : out.replace("</head>", "<style>" + layer + "</style></head>");
}
/** A light page in the site's look, computed once. @param {string} key @param {string} html */
export function lookLight(key, html) {
  if (LOOK !== "dark") return html;
  if (WARM_KEYS.has(key)) return warmLight(key, html);
  if (!cache.has("light:" + key)) cache.set("light:" + key, oneLook(key, darkFromLight(html, DARK_PAGES[key] || "")));
  return /** @type {string} */ (cache.get("light:" + key));
}

/** @type {Map<string, string>} */
const cache = new Map();
/** The page in the site's look, computed once per page. The third argument is the pastel layer, used only when LOOK is
 * "pastel". @param {string} key @param {string} html @param {string} [extra] */
export function themed(key, html, extra = "") {
  if (!cache.has(key)) cache.set(key, LOOK === "dark" && WARM_KEYS.has(key) ? warmPage(key, html) : LOOK === "dark" ? oneLook(key, darkPage(html, DARK_PAGES[key] || "")) : pastelPage(html, extra));
  return /** @type {string} */ (cache.get(key));
}

/** Page-specific layers of the dark look, on top of DARK_BASE. The three pages drawn light get a full dark layer;
 * the spheres keep their iridescent colours (they glow on the dark), alarm and sensor palettes stay as written.
 * @type {Record<string,string>} */
export const DARK_PAGES = {
  // Chosen chips: white on #4d8dff read at 3.2:1; a deeper blue reads at about 5:1.
  city: String.raw`.chips button[aria-pressed="true"],.seg button[aria-pressed="true"]{background:#3567e0;border-color:#3567e0;color:#fff}`,
  gdansk: String.raw`.chips button[aria-pressed="true"],.seg button[aria-pressed="true"]{background:#3567e0;border-color:#3567e0;color:#fff}`,
  path: String.raw`.chips button[aria-pressed="true"],.seg button[aria-pressed="true"]{background:#3567e0;border-color:#3567e0;color:#fff}`,
  // The phone app: the compact layout of the role bar and scenario cards (PR 59) lived in the pastel layer; kept here.
  phone: String.raw`
.tabs{padding:3px;gap:2px}.tabs a{flex:1 1 auto;white-space:nowrap;font-size:clamp(.74rem,3.3vw,.92rem);min-height:38px;padding:6px 6px}
.preset-grid{gap:6px}.preset-grid button{padding:7px 9px;font-size:.88rem;min-height:0;border:1px solid transparent}
.preset-grid button small{font-size:.74rem;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.preset-grid button[aria-pressed="true"]{border-color:#8b7cff;box-shadow:0 0 0 2px rgba(139,124,255,.45),0 0 18px rgba(120,110,255,.35)}
.preset-grid button[aria-pressed="true"]::before{content:"▶ trwa";font-size:.68rem;font-weight:800;letter-spacing:.08em;color:#c3b4ff;text-transform:uppercase}
.tools>summary{background:var(--panel-solid);border-color:var(--edge);color:var(--text);box-shadow:0 10px 30px -14px #000}
.tools>summary:hover{border-color:var(--accent)}.tools>summary span{color:var(--text)}.tools>summary small{color:var(--muted)}
`,
  // Clinic ⇄ SOR: the teal and crimson glows ran into a hard green-to-maroon band on a phone; one calm glow instead.
  tech: String.raw`
body{background:radial-gradient(ellipse 120% 60% at 50% -10%,rgba(91,140,255,.16),transparent 60%),#0b0a18}
.narr{background:linear-gradient(180deg,rgba(24,30,58,.97),rgba(16,20,40,.97));border-color:rgba(167,139,250,.35);-webkit-backdrop-filter:none;backdrop-filter:none}
`,
  login: String.raw`
:root{--ink:#e8eefc;--muted:#93a1c4;--line:rgba(120,150,220,.2);--blue:#7aa2ff;--glass:rgba(18,26,46,.72)}
html{background:#070b16}.bg{background:radial-gradient(90% 70% at 85% 0%,rgba(91,140,255,.22),transparent 60%),radial-gradient(70% 60% at 0% 100%,rgba(155,110,255,.18),transparent 65%),#070b16}.bg svg{opacity:.08}
.intro .kick{background:rgba(91,140,255,.14)}
.map li{background:rgba(18,26,46,.6)}.map li.on{background:#141d33;box-shadow:0 0 0 1px rgba(122,162,255,.35),0 10px 30px rgba(0,0,0,.45)}
.stage::before{opacity:.28}
.phone{background:linear-gradient(145deg,#3a3f4c 0%,#15181f 30%,#2a2e38 55%,#0d0f14 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08),0 40px 80px -20px rgba(0,0,0,.7),0 0 60px -10px rgba(91,140,255,.25)}.phone::before,.phone::after{background:#2a2e38}
.screen{background:linear-gradient(180deg,#0c1222 0%,#0a0f1c 100%)}
.sbar{color:#e8eefc;background:linear-gradient(#0c1222 72%,rgba(12,18,34,0))}
.orb b{background:radial-gradient(circle at 35% 30%,#2a3558,#141c33 60%,#0c1222)}
.pill{color:#c3b4ff;background:rgba(139,108,255,.18)}.grp,.foot{color:#7f8db0}
.tile,.ent{border-color:rgba(120,150,220,.18)}.tile:hover{box-shadow:0 14px 30px -12px rgba(0,0,0,.6),0 0 0 1px rgba(122,162,255,.35)}
.ent i{border-color:#4a5677}.ent[aria-checked="true"]{background:#141d33}
.note{color:#ffd58a;background:rgba(255,176,32,.12)}.acc ul{color:#c7d2ec}
.gobar{background:linear-gradient(rgba(10,15,28,0),#0a0f1c 42%)}
.alt .gbtn{background:#141d33;color:var(--ink)}.alt input{background:rgba(10,15,28,.8)}.alt .mbtn{background:#3567e0;border-color:#3567e0}.alt .msg{background:rgba(91,140,255,.14)}
@media(max-width:860px){.screen{background:transparent}}
`,
  sphere: String.raw`
:root{color-scheme:dark;--text:#e8eefc;--muted:#97a4c6;--card:rgba(16,24,42,.74);--edge:rgba(120,150,220,.22);--accent:#5b8cff;--accent-ink:#fff;--screen:#0a0f1c;--chip:#16203a}
html[data-tone=after]{--text:#ece9fb;--muted:#a59fd0;--card:rgba(22,18,44,.74);--edge:rgba(150,120,255,.3);--accent:#8b6cff;--accent-ink:#fff;--screen:#0d0a1e;--chip:#1e1838}
body{background:#070b16}
.bg-calm{background:radial-gradient(ellipse 70% 55% at 22% 88%,rgba(91,140,255,.32) 0,rgba(91,140,255,.08) 40%,transparent 70%),radial-gradient(ellipse 60% 40% at 80% 30%,rgba(170,130,255,.2) 0,transparent 70%),linear-gradient(160deg,#070b16 0,#0a1020 60%,#0b1430 100%)}
.bg-after{background:radial-gradient(ellipse 70% 55% at 22% 88%,rgba(140,110,255,.32) 0,transparent 70%),radial-gradient(ellipse 60% 40% at 80% 30%,rgba(90,220,180,.16) 0,transparent 70%),linear-gradient(160deg,#08061a 0,#0e0a24 100%)}
.phone{box-shadow:0 40px 80px rgba(0,0,0,.6),0 0 60px -10px rgba(91,140,255,.3),inset 0 0 0 2px #4a4f5c}
html:not([data-tone=alarm]):not([data-tone=sensor]) button.primary{background:#3567e0}
`,
  ai: String.raw`
:root{--ink:#e8eefc;--muted:#97a4c6;--line:rgba(120,150,220,.2);--glass:rgba(16,24,42,.78)}
html{background:#070b16}
body{background:radial-gradient(ellipse 60% 45% at 10% 0%,rgba(91,140,255,.22),transparent 70%),radial-gradient(ellipse 55% 40% at 95% 8%,rgba(170,120,255,.2),transparent 70%),#070b16}
.sky svg,.sky svg+svg{opacity:.05}.sky .b{opacity:.35}
.hero h1{background:linear-gradient(120deg,#9fc0ff,#b9a8ff 55%,#f0a6e0);-webkit-background-clip:text;background-clip:text}
body.chat .hero{background:rgba(7,11,22,.86)}
.state[data-state="refuse"]{color:#ffc46b}
#log li.ai{border-color:rgba(120,150,220,.2);box-shadow:0 10px 30px rgba(0,0,0,.4)}
#log li.ai[data-tone="alarm"]{background:#1a0006;border-color:#ff3b5c;color:#ffd7de}
#log li.ai[data-tone="refuse"]{background:#1f1606;border-color:#7a5a1e}
#log li .links a{background:#16203a;color:#a9c2ff}#log li .links a:hover{background:#1e2b4d}
.dock{background:linear-gradient(160deg,#141a33 0%,#1b1638 50%,#101a33 100%);box-shadow:0 -10px 40px rgba(0,0,0,.5),0 0 0 1px rgba(120,150,220,.15)}
.dock::before{background:rgba(255,255,255,.25)}
.chips button{border-color:rgba(120,150,220,.25);background:rgba(22,32,58,.8);color:var(--ink)}.chips button:hover{background:rgba(30,43,77,.95)}
#q{border-color:rgba(120,150,220,.25);background:rgba(10,15,28,.85)}#q::placeholder{color:#7f8db0}
#send{background:#3567e0;color:#fff}.state:not([data-state="alarm"]):not([data-state="refuse"]){color:#a9c2ff}
.snd-note,.snd button{color:#a9c2ff}.note{color:#a59fd0}
`,
};

/** Page-specific layers, on top of PASTEL_BASE. */
const BTN = "background:var(--pastel-btn);color:#fff;border-color:transparent;box-shadow:0 8px 22px rgba(110,110,240,.28)";
export const PASTEL_PAGES = Object.freeze({
  phone: String.raw`
.tabs{padding:3px;gap:2px}.tabs a{flex:1 1 auto;white-space:nowrap;font-size:clamp(.74rem,3.3vw,.92rem);min-height:38px;padding:6px 6px}
.preset-grid{gap:6px}.preset-grid button{padding:7px 9px;font-size:.88rem;min-height:0;border:1px solid transparent}
.preset-grid button small{font-size:.74rem;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.preset-grid button[aria-pressed="true"]{background:#fff;color:#2b2f8a;border-color:#8b7cff;box-shadow:0 0 0 2px rgba(139,124,255,.35),0 6px 16px rgba(120,110,255,.18)}
.preset-grid button[aria-pressed="true"]::before{content:"▶ trwa";font-size:.68rem;font-weight:800;letter-spacing:.08em;color:#6a4fe0;text-transform:uppercase}
.intro h1{background:linear-gradient(100deg,#16264a 20%,#4b55c9 70%,#b45dc4);-webkit-background-clip:text;background-clip:text;color:transparent}
.logo{background:var(--pastel-sphere);color:#3b3f9e;box-shadow:0 6px 16px rgba(140,150,255,.35)}
.tabs a[aria-current="page"],#stages li[data-state="now"],.zone button[aria-pressed="true"],.calc-tabs button[aria-pressed="true"]{${BTN}}
button{${BTN}}button.secondary{background:#eef2ff;color:#2b3a7a;box-shadow:none}
.card,.scanner{background:var(--pastel-glass);border-color:#e3eafa;box-shadow:0 14px 34px rgba(60,90,160,.10),inset 0 1px 0 #fff}
`,
  desk: String.raw`
button{${BTN}}
#auto[data-on="1"]{background:#fff;color:#3b3f9e;box-shadow:0 8px 24px rgba(150,120,255,.28)}
.stale{color:#6b7894}
#kR{color:#b42344!important}
button:disabled{background:#e6ecf8;color:#55638a;box-shadow:none}
.ring2 .blobs{background:radial-gradient(circle at 38% 30%,#ffffff 0,#f3f8ff 22%,transparent 55%),var(--pastel-sphere)}
.ring2 .blobs i{mix-blend-mode:multiply;opacity:.55;filter:blur(22px)}
.ring2 .blobs i:nth-child(2){background:radial-gradient(circle,#c9b8ff,transparent 65%)}
.ring2 .blobs i:nth-child(3){background:radial-gradient(circle,#a9dcff,transparent 65%)}
`,
  // The landing page moves with its own scene and scroll reveals; the soft card entry would fight them.
  landing: ".card,main section{animation:none}",
  city: String.raw`
.chips button[aria-pressed="true"]{${BTN}}
svg text{paint-order:stroke;stroke:rgba(255,255,255,.9);stroke-width:3px;stroke-linejoin:round}
`,
  gdansk: String.raw`
.chips button[aria-pressed="true"]{${BTN}}
.land{fill:#f1f3f6}.dzs .dz{fill:#ffffff}.dzl .dz{stroke:#8d9bbd}.sea{fill:#cfe4fb;stroke:#8fb6e3}.seaname{fill:#4a78ad}
.dl{fill:#24365e;stroke:rgba(255,255,255,.92)}
`,
  path: String.raw`
.seg button[aria-pressed="true"]{${BTN}}
`,
  tech: String.raw`
button{${BTN}}
.skin{fill:#f4d9c6}.arm{fill:#e7defd}.sen{fill:#fff;stroke:#b9c3dc}
#mLive[aria-pressed="true"],.seg button[aria-pressed="true"]{background:#fff;color:#1e2a5a;box-shadow:0 2px 8px rgba(60,90,160,.15)}
`,
  all: ""
});

// ── Jasny, ciepły wygląd (2026-12-30) ────────────────────────────────────────────────────────────────────────────
// Owner: "jest ciemno, nieprzyjaźnie, smutno". The screens people (a child, a parent, a carer, a visitor) look at are
// served light and warm: cream background with soft peach and mint light, white rounded cards, warm dark ink, one
// friendly blue for buttons. The alarm keeps its strong red (mapColor keeps strong accents), so it still stands out.
// The professional control-room views (dashboards, clinic ⇄ SOR, all roles, the Gdańsk planner, the pathway tree)
// stay dark high-tech: they are drawn for a screen on a desk, the owner chose that look for them on 2026-12-22.
/** Pages served in the warm light look: Start, the phone app (every role), the three-device mock-up, sign-in and the
 * two AI pages (drawn light already). */
export const WARM_KEYS = new Set(["landing", "phone", "mock", "login", "sphere", "ai", "desk", "tech", "all", "path", "city", "gdansk"]);
/** Browser bar and installed-app frame colour of the warm look. */
export const WARM_THEME_COLOR = "#f3f5f9";

/** The shared top bar, light and warm. html .gcn wins over the bar's own (dark) rules wherever they sit in the page. */
export const WARM_NAV = String.raw`
html .gcn{background:#17213f;border-bottom-color:#0d1530;color:#fff;box-shadow:0 2px 12px rgba(13,21,48,.18)}
/* Logo and the "Zaloguj" dot in the site's blue, not lilac and pink (2026-12-31 review: the only violet left on blue pages). */
html .gcn-logo i{background:radial-gradient(circle at 35% 30%,#fff,#cfe0ff 30%,#6ea0ff 62%,#2563eb);box-shadow:0 0 10px rgba(140,170,255,.55)}
html .gcn-login::before{background:#6ea0ff}
html .gcn-l{color:#c6d0e6}html .gcn-l:hover{color:#fff}html .gcn-l[aria-current]{color:#fff;box-shadow:inset 0 -3px 0 #5b8cff}
html .gcn-tag{color:#b4c0da}
html .gcn-cta{background:#2563eb;color:#fff;box-shadow:0 6px 16px rgba(37,99,235,.35)}
html .gcn summary{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.28);color:#fff;box-shadow:none}
html .gcn summary:hover,html .gcn-more[open] summary{background:rgba(255,255,255,.16);border-color:rgba(255,255,255,.5)}html .gcn summary[data-here]{color:#fff;border-color:#5b8cff}
html .gcn-menu{background:#fff;border-color:#dbe2ee;color:#16213d;box-shadow:0 24px 60px rgba(13,21,48,.22)}
html .gcn-menu a:hover,html .gcn-menu a[aria-current]{background:#eef3ff}html .gcn-menu a[aria-current] b{color:#1d4ed8}
html .gcn-menu small,html .gcn-h,html .gcn-foot{color:#4b5873}html .gcn-foot,html .gcn-mob{border-color:#e3e8f0}
html .gcn a:focus-visible,html .gcn summary:focus-visible{outline-color:#8fb0ff}html .gcn-menu a:focus-visible{outline-color:#2563eb}
`;

export const WARM_BASE = String.raw`
/* GlukoCare jasny ciepły: kremowe tło z miękkim brzoskwiniowym i miętowym światłem, białe zaokrąglone karty,
   ciepły ciemny tekst, jeden przyjazny niebieski na przyciskach. Alarm zostaje mocno czerwony. Tylko CSS. */
:root{--warm-ink:#16213d;--warm-muted:#4b5873;--warm-line:#e3e8f0;--warm-card:#fff;--warm-btn:#2563eb;--warm-btn-soft:#eaf1ff}
html{background-color:#f3f5f9;background-image:none}
body{background:transparent;font-family:${ONE_FONT}}
.card{border-radius:22px;border-color:var(--warm-line);box-shadow:0 10px 30px rgba(20,35,70,.07),0 1px 0 rgba(255,255,255,.9) inset}
button{border-radius:14px}
button:not(:disabled){transition:filter .2s,box-shadow .2s,transform .15s}button:not(:disabled):active{transform:scale(.98)}
a:focus-visible,button:focus-visible{outline-color:#2563eb}
::selection{background:#d6e4ff;color:#16213d}
@media(prefers-reduced-motion:reduce){button{transition:none}}
`;

/** Crisper warm look (owner 2026-12-31: "kolorystyka jest straszna, brakuje wyrazistości, czasami jest mdłe").
 * Measured before: cards 1.02–1.22:1 against the page, chips and inputs without a visible edge (1.0–1.2:1), primary
 * buttons as a blue fading to pale blue under white text (down to 2.2:1), selected chips mid-blue under dark text, the
 * running "Zatrzymaj" white on cream, menu hints 4.1:1. Now: deeper warm ink, cards with an edge and a shadow, one deep
 * blue (white text 6.7:1) for every main button and selection, inputs and chips with an edge of at least 3:1, the stop
 * button red. State colours (alarm, warning, OK) keep their meaning and get stronger edges. CSS only. */
export const WARM_CRISP = String.raw`
/* GlukoCare wyrazisty: głębszy tekst, karty z krawędzią, jeden mocny niebieski, wyraźne wybory i stany. */
:root{--warm-ink:#16213d;--warm-muted:#4b5873;--warm-line:#d5dce8;--warm-edge:#8592ab;--warm-btn:#2563eb;--warm-btn-hover:#1d4ed8;--warm-btn-soft:#e8efff}
html{background-color:#f3f5f9}
body{color:var(--warm-ink)}
.card{background-color:#fff;border:1px solid var(--warm-line);box-shadow:0 1px 2px rgba(20,35,70,.08),0 10px 28px rgba(20,35,70,.09)}
/* Main actions: solid deep blue, white text. */
button.primary,.btn.main,.ctl>button:not(.ghost):not([data-on="1"]),.acts>button:not(.ghost),.popc button,button.play,#auto:not([data-on="1"]),.ef button{background:var(--warm-btn);background-image:none;color:#fff;border-color:var(--warm-btn);box-shadow:0 6px 16px rgba(37,99,235,.25)}
button.primary:not(:disabled):hover,.btn.main:hover,.ctl>button:not(.ghost):not([data-on="1"]):hover,.acts>button:not(.ghost):hover,button.play:hover,#auto:not([data-on="1"]):hover{background:var(--warm-btn-hover);filter:none}
/* A running scenario: the stop button is red with white text (it was white on cream). */
#auto[data-on="1"]{background:#c0233f;color:#fff}
.flow button{background:var(--warm-btn);background-image:none;color:#fff}
/* Secondary buttons, chips and menus: white with a visible warm edge. */
button.secondary,button.ghost,button.chip,button.choice,.btn:not(.main):not(.ghost),.chips>button,.vchips>button,.opts>summary,.barmore>summary,.emore>summary,button.aiq,.ctool button{background:#fff;background-image:none;border:1px solid #b3bfd3;color:var(--warm-ink)}
button.secondary:not(:disabled):hover,button.ghost:not(:disabled):hover,button.chip:hover,button.choice:hover,.chips>button:hover,.vchips>button:hover,.opts>summary:hover{border-color:var(--warm-edge);background:#f5f8ff}
/* What is chosen now: solid deep blue, white text. */
button[aria-pressed="true"]:not(#gc-z):not(.preset-grid *):not(.trend-pick *),:is(.chips,.vchips,.seg,.tempo,.cnum)>button[aria-pressed="true"],button.chip[aria-pressed="true"],button.ghost[aria-pressed="true"]{background:var(--warm-btn);background-image:none;border-color:var(--warm-btn);color:#fff}
button[aria-pressed="true"]:not(#gc-z):not(.preset-grid *):not(.trend-pick *) :is(time,small,span,b){color:inherit}
.seg{background:#fff;border:1px solid #b3bfd3}
.tabs [role=tab][aria-selected="true"],.tabs button[aria-selected="true"]{background:#fff;color:#14327f;box-shadow:inset 0 -3px 0 var(--warm-btn),0 2px 8px rgba(20,35,70,.1)}
.tabs [role=tab][aria-selected="false"],.tabs button[aria-selected="false"]{color:#3d4a63}
/* Fields: white with an edge of at least 3:1. */
:is(input:not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea):not(#gc-z){background-color:#fff;border:1px solid var(--warm-edge);color:var(--warm-ink)}
input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid var(--warm-btn);outline-offset:1px}
/* Not available yet: still readable (was 40–45 % and read as an empty spot), plainly not a live button. */
button:disabled:not(#gc-z),.btn[disabled]:not(#gc-z){opacity:.55;box-shadow:none}
`;

/** Page-specific layers of the warm look. */
export const WARM_PAGES = /** @type {Record<string,string>} */ ({
  phone: String.raw`
.tabs{padding:3px;gap:2px}.tabs a{flex:1 1 auto;white-space:nowrap;font-size:clamp(.74rem,3.3vw,.92rem);min-height:38px;padding:6px 6px}
.preset-grid{gap:6px}.preset-grid button{padding:7px 9px;font-size:.88rem;min-height:0;border:1px solid transparent}
.preset-grid button small{font-size:.74rem;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.preset-grid button[aria-pressed="true"]{background:#fff;color:#1e3f8f;border-color:#8fb0f5;box-shadow:0 0 0 2px rgba(37,99,235,.18),0 6px 16px rgba(37,99,235,.12)}
.preset-grid button[aria-pressed="true"]::before{content:"▶ trwa";font-size:.68rem;font-weight:800;letter-spacing:.08em;color:#2457c5;text-transform:uppercase}
:root{--red:#c0233f}
.alertcard[data-phase="alert"],.alertcard:is([data-phase="backup"],[data-phase="unclaimed"],[data-phase="no_contact"]){border:2px solid #e11d48;background:linear-gradient(160deg,#ffe4e8,#fff 70%);box-shadow:0 12px 30px rgba(225,29,72,.14)}
.famphone .fbrand i{background:radial-gradient(circle at 35% 30%,#fff,#bfe3ff 32%,#9aa6ff 62%,#e7a6e6)}
.famphone .fkind[data-k="bad"]{color:#c0233f}.famphone .fkind[data-k="warn"]{color:#9a5a00}.famphone .fkind[data-k="ok"]{color:#167a4a}
.famphone .fmsg[data-tone]{border-left-width:6px}
.famphone .fmsg[data-tone="ok"]{background:#e2f5ea;border-color:#1f9d5c}
.famphone .fmsg[data-tone="warn"]{background:#fff0d1;border-color:#c26a00}
.famphone .fmsg[data-tone="info"]{background:#fff;border-color:#c9d6f2;border-left-color:#2f62d8}
.famphone .fmsg[data-tone="bad"]{border:2px solid #d7193f;border-left-width:6px;background:#ffe3e8;box-shadow:0 10px 26px rgba(215,25,63,.16)}
.famphone .fmsg[data-tone="bad"]>b,.famphone .fmsg[data-tone="bad"] strong{color:#a3122f}
.intro h1{background:none;-webkit-background-clip:border-box;background-clip:border-box;color:var(--warm-ink)}
.famphone .fcard,.famphone .fmsg:not([data-tone]),.famphone .fmsg[data-tone=""]{background:#fff;border-color:var(--warm-line);box-shadow:0 8px 24px rgba(20,35,70,.06)}
.famphone .fpill{color:#2457c5;border-color:#b9cdf5;background:#f3f7ff}
.famphone .fswitch{background:#fff;border-color:#b9cdf5;color:#1e4fb8}
.intro::before{border-color:#c9d8f5!important;background:#eef3ff!important;color:#1f4fc1!important}
.card,.scanner{background:#fff;border-color:var(--warm-line)}
.tools>summary{background:#fff;border-color:var(--warm-line);color:var(--warm-ink);box-shadow:0 6px 18px rgba(20,35,70,.06)}
.tools>summary span{color:var(--warm-ink)}.tools>summary small{color:var(--warm-muted)}
`,
  // The landing page moves with its own scene and scroll reveals: no card entry, no card restyle.
  landing: String.raw`
.film{background:transparent;padding-top:clamp(12px,2vw,24px)}
.filmV{width:min(1240px,calc(100% - 24px));margin:0 auto;border-radius:clamp(18px,2.4vw,30px);box-shadow:0 24px 60px rgba(20,35,70,.18)}
.filmV::after{display:none}
.gl .hp::after{background:linear-gradient(rgba(243,245,249,0),rgba(243,245,249,.94))}
/* Strong fills keep white text (the flip turned their ink dark). */
.cnum button[aria-pressed="true"],.cacts .btn:not(.ghost){color:#fff}
.cave{color:#46526b}
/* Start in the same navy and blue as the rest (2026-12-31 review): no lilac light behind the page, no rainbow headline,
   the main buttons solid blue with white text, the film button white with a blue edge, chosen tabs blue. Pink stays
   only where it means "the case is here now", as on the dashboards. */
.aur i:nth-child(1){background:#bcd3ff;opacity:.32}.aur i:nth-child(2){display:none}
.grad{background:none;-webkit-background-clip:border-box;background-clip:border-box;color:#1d4ed8;-webkit-text-fill-color:#1d4ed8}
.btn.glow{background:#2563eb;color:#fff}.btn.glow:hover{background:#1d4ed8}.btn.glow::before,.btn.glow::after{display:none}
.btn.glow.filmGo{background:#fff;color:#16213d;box-shadow:inset 0 0 0 2px #2563eb}.btn.glow.filmGo:hover{background:#eef3ff}
.sTabs button[aria-selected="true"]{background:#2563eb;color:#fff}
.bar.m .fi,.agel .a1{background:#2563eb}
`,
  mock: "",
  // Dashboards: cards were 72 % see-through over the cream page (1.02:1); now solid white with an edge.
  desk: String.raw`.card,.pcard{background:#fff}:root{--bad-ink:#b3163a;--ok-ink:#11703f}
.card h2 .ico{background:#eef3ff;color:#1e4fb8;box-shadow:inset 0 0 0 1px #b9cbf3}
.pn[data-s="idle"]{opacity:.85}
.tabs [data-r="C"] i{background:#7c5cdb}.tabs button i{box-shadow:none}
/* Badges: an edge in their own colour, deep text, so "pilne", "podany", "bez dawek" read at a glance. */
.chip{background:#eef2f8;color:#2c3954;box-shadow:inset 0 0 0 1px #c9d2e2}
.chip.ok{background:#e2f5ea;color:#11703f;box-shadow:inset 0 0 0 1px #8fd1ad}.chip.warn{background:#fff0d1;color:#8a4b00;box-shadow:inset 0 0 0 1px #e8b65e}
.chip.bad{background:#ffe3e8;color:#a3122f;box-shadow:inset 0 0 0 1px #ee8fa1}.chip.blue{background:#e9f0ff;color:#1e4fb8;box-shadow:inset 0 0 0 1px #9fb8ef}
/* The case's road through seven stations: white stations with an edge, the road drawn, not a faint hint. */
#xPipe{background:#f7f9fc}
#xPipe .pn rect.bx,.pn rect.bx{fill:#fff;stroke:#c3cddd;stroke-width:1.4}#xPipe .pn .bar,.pn .bar{fill:#e6ebf3}.pn .ix{fill:#4b5873}
#xPipe .wire,.wire{stroke:#b7c2d4;stroke-width:3;opacity:1;filter:none}#xPipe .wire[data-s="now"],.wire[data-s="now"]{stroke:#c2185b}#xPipe .wire[data-s="done"],.wire[data-s="done"]{stroke:#1f9d5c}
#xPipe .pn[data-s="done"] rect.bx,.pn[data-s="done"] rect.bx{stroke:#1f9d5c;stroke-width:2}#xPipe .pn[data-s="now"] rect.bx,.pn[data-s="now"] rect.bx{stroke:#c2185b;stroke-width:2.4}.steps li[data-skip="1"]{opacity:.62}.zv[data-old="1"] b{opacity:.62}`,
  // Clinic ⇄ SOR: the play button keeps white text on a deep blue.
  tech: "#auto{background:#2563eb;color:#fff;border-color:#2563eb}.kind,.nstep{box-shadow:inset 0 0 0 1px #c3cddd}",
  path: ".phase{box-shadow:inset 0 0 0 1px #c3cddd;color:#2c3954}",
  // Sign-in was drawn light already: only its small blue label is deepened to read at 4.5:1.
  login: ".intro .kick{color:#1f56c9;box-shadow:inset 0 0 0 1px #b9cbf3}",
});

/** A page drawn dark, served in the warm light look: its colours turned by role (cream surfaces, warm ink, strong state
 * colours kept), then the type scale and WARM_BASE + WARM_NAV + the page's own layer last in its styles. A page that is
 * light already is left alone; running it twice changes nothing. @param {string} key @param {string} html */
export function warmPage(key, html) {
  if (!/color-scheme:\s*dark/.test(html) || html.includes("GlukoCare jasny ciepły")) return html;
  const src = VIOLET_PAGES.includes(key) ? blueShift(html) : html;
  let out;
  hueNow = WARM_HUE;
  try { out = flipColors(src); } finally { hueNow = NEUTRAL_HUE; }
  out = out.replace(/color-scheme:\s*dark/g, "color-scheme:light")
    .replace(/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="' + WARM_THEME_COLOR + '">');
  return withLayer(out, WARM_BASE + (key === "landing" ? "" : typeScale(key)) + WARM_NAV + (key === "landing" ? "" : WARM_CRISP) + (WARM_PAGES[key] || "") + WARM_PHONE_INTRO(key));
}
/** A page drawn light (sign-in, Sfera AI, Komunikator AI) in the warm look: as drawn, with the light top bar.
 * @param {string} key @param {string} html */
export function warmLight(key, html) {
  if (html.includes("GlukoCare jasny ciepły")) return html;
  const meta = '<meta name="theme-color" content="' + WARM_THEME_COLOR + '">';
  const out = /<meta name="theme-color"/.test(html) ? html.replace(/<meta name="theme-color" content="[^"]*">/, meta) : html.replace(/(<meta charset="utf-8">)/, "$1" + meta);
  return withLayer(out, "\n/* GlukoCare jasny ciepły */" + WARM_NAV + (key === "sphere" ? "" : WARM_CRISP) + typeScale(key) + (WARM_PAGES[key] || ""));
}
/** The phone app's "Prototyp · dane fikcyjne" line (the one look puts it before the title; the second logo goes). */
const WARM_PHONE_INTRO = (/** @type {string} */ key) => key === "phone" ? String.raw`main>header{display:none}.intro::before{content:"Prototyp · dane fikcyjne";display:inline-block;margin:0 0 10px;padding:4px 10px;border-radius:999px;border:1px solid;font-size:.75rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase}` : "";
/** @param {string} html @param {string} layer */
function withLayer(html, layer) {
  const at = html.lastIndexOf("</style>");
  return at >= 0 ? html.slice(0, at) + layer + html.slice(at) : html.replace("</head>", "<style>" + layer + "</style></head>");
}
