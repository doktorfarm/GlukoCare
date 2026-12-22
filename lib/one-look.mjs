// One look for every page (2026-12-22, owner: "różnią się schematy z główną stroną… rośnie to się wszystko").
// The pages were written at different times and each brought its own palette: the phone app, the clinic ⇄ SOR view
// and /razem were violet on an indigo night, the rest blue on a navy night, and fonts, headings and cards differed.
// Instead of rewriting eleven style sheets, the served page passes through oneLook():
//  1. on the three pages drawn violet (phone app, clinic ⇄ SOR, /razem) violet and indigo colours (HSL hue 240–300)
//     turn to the site's blue at the same lightness and saturation, in the whole page (styles, inline SVG, canvas
//     colours in scripts); state colours (red, amber, green, teal) and pink (hue above 300) stay as written. The other pages
//     keep their violet where it means something: the Centrum role on the dashboards, the "after" tone of Sfera AI;
//  2. ONE_LOOK goes last in the styles: one font, the night background of the main page and the top bar, one size
//     scale for page headings.
// The main page (/start, its 3D scene) is the reference and is left as drawn. New pages get the same treatment by
// being served through lib/pastel.mjs (themed, lookPage, lookLight). Clinical rules and states are not touched.

/** The site's palette, taken from the main page and the shared top bar. */
export const TOKENS = Object.freeze({ bg: "#070b16", text: "#e8eefc", muted: "#97a4c6", accent: "#5b8cff", button: "#3567e0" });
export const ONE_FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif';
/** Hue the violet range is turned to: the hue of TOKENS.accent. */
const BLUE_HUE = 222;

/** @param {number} r @param {number} g @param {number} b @returns {[number,number,number]} hue 0–360, s, l 0–1 */
function toHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
/** @param {number} h @param {number} s @param {number} l @returns {[number,number,number]} */
function fromHsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
/** The colour turned to the site's blue when it is violet or indigo, else null. @param {number} r @param {number} g @param {number} b */
export function toBlue(r, g, b) {
  const [h, s, l] = toHsl(r, g, b);
  if (h < 240 || h > 300 || s < 0.1) return null;
  return fromHsl(BLUE_HUE, s, l);
}
const hex2 = (/** @type {number} */ v) => v.toString(16).padStart(2, "0");

/** Every violet hex (#rgb, #rrggbb, #rrggbbaa) and rgb()/rgba() in the text, turned blue. @param {string} text */
export function blueShift(text) {
  return text
    .replace(/#([0-9a-f]{6})([0-9a-f]{2})?(?![0-9a-z_-])|#([0-9a-f]{3})(?![0-9a-z_-])/gi, (m, six, alpha, three) => {
      const h = six || three.split("").map((/** @type {string} */ c) => c + c).join("");
      const out = toBlue(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16));
      return out ? "#" + out.map(hex2).join("") + (alpha || "") : m;
    })
    .replace(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(,\s*[\d.]+\s*)?\)/g, (m, r, g, b, a) => {
      const out = toBlue(+r, +g, +b);
      return out ? (a ? "rgba(" : "rgb(") + out.join(",") + (a ? a.replace(/\s+/g, "") : "") + ")" : m;
    });
}

/** The last style rules of every page but the main one. */
export const ONE_LOOK = String.raw`
/* GlukoCare jeden schemat: font, tło i nagłówki jak na stronie głównej. */
html{background:${TOKENS.bg}}body{font-family:${ONE_FONT}}
body>main h1,body>header h1,body>main>header h1{letter-spacing:-.02em}
`;
/** Page-specific rules of the one look: the second logo of the phone app goes (the top bar carries it), its line
 * "Prywatne demo" moves into the page's lead like on the other pages. */
const PAGE = /** @type {Record<string,string>} */ ({
  phone: String.raw`main>header{display:none}.intro::before{content:"Prototyp · dane fikcyjne";display:inline-block;margin:0 0 10px;padding:4px 10px;border-radius:999px;border:1px solid rgba(91,140,255,.35);background:rgba(91,140,255,.12);color:#a9c2ff;font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase}`,
});
/** Pages left as drawn: the main page is the reference. */
const AS_DRAWN = new Set(["landing"]);
/** Pages drawn violet, turned blue. */
export const VIOLET_PAGES = Object.freeze(["phone", "tech", "all"]);

/** The page in the one look. Running it twice changes nothing. @param {string} key @param {string} html */
export function oneLook(key, html) {
  if (AS_DRAWN.has(key) || html.includes("GlukoCare jeden schemat")) return html;
  const out = VIOLET_PAGES.includes(key) ? blueShift(html) : html, layer = ONE_LOOK + (PAGE[key] || ""), at = out.lastIndexOf("</style>");
  return at >= 0 ? out.slice(0, at) + layer + out.slice(at) : out.replace("</head>", "<style>" + layer + "</style></head>");
}
