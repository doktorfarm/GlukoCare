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
/** One type scale for every screen (2026-12-22, owner: "czcionki są niedopasowane do strony do telefonu… tu chodzi o
 * dopasowanie wszystkiego do każdego ekranu"). Measured on 11 pages × 4 screens: page titles ran 20–56 px on a laptop
 * and 20–73 px on a phone held sideways (the phone sizes stopped at 600 px wide), section headings 13–28 px, form
 * fields 12–16 px (below 16 px iOS zooms the page when a field gets focus) and some notes 9–11 px.
 * Three screen classes, the same for every page: a phone (narrow, or held sideways: low), a tablet, a laptop. */
export const SCREENS = Object.freeze({
  phone: "(max-width:600px),(max-height:500px)",
  tablet: "(min-width:601px) and (max-width:1024px) and (min-height:501px)",
  laptop: "(min-width:1025px) and (min-height:501px)",
});
/** Sizes in px per screen: page title, section heading, subheading; fields and the smallest text are the same on all. */
export const TYPE = Object.freeze({
  phone: Object.freeze({ title: 26, section: 19, sub: 16 }),
  tablet: Object.freeze({ title: 32, section: 21, sub: 17 }),
  laptop: Object.freeze({ title: 36, section: 22, sub: 17 }),
  field: 16, minText: 12,
});
/** Kept for callers of the first version: the phone scale. */
export const PHONE_TYPE = Object.freeze({ ...TYPE.phone, field: TYPE.field, minText: TYPE.minText });
/** Pages whose h2 are small card labels (the dashboards), not section headings. */
const LABEL_H2 = new Set(["desk"]);
/** Page-only small print under 12 px (selectors too common to raise on every page). */
const TINY = /** @type {Record<string,string>} */ ({ tech: ".chip>time,.chip>span,li>small,h3>small", path: ".n>i" });
/** The type scale as CSS. Sizes only: no widths, paddings or grids, so layout rules stay where they are. */
export function typeScale(/** @type {string} */ key) {
  const fields = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]),select,textarea';
  const heads = (/** @type {{title:number,section:number,sub:number}} */ t) =>
    `body h1:not(.gcn h1){font-size:${t.title}px!important;line-height:1.15!important;letter-spacing:-.02em}` +
    (LABEL_H2.has(key) ? "" : `body h2:not(.gcn h2){font-size:${t.section}px!important;line-height:1.25!important}`) +
    `body h3:not(.gcn h3){font-size:${t.sub}px!important;line-height:1.3!important}`;
  const small = TYPE.minText + 1;
  return `@media ${SCREENS.phone}{${heads(TYPE.phone)}}@media ${SCREENS.tablet}{${heads(TYPE.tablet)}}@media ${SCREENS.laptop}{${heads(TYPE.laptop)}}` +
    // Touch screens: fields of 16 px, so iOS does not zoom the page while typing.
    `@media ${SCREENS.phone},${SCREENS.tablet}{body :is(${fields}){font-size:${TYPE.field}px!important}}` +
    // Small print that was under 12 px, on every screen: notes, hints, tags, the scenario lines of the phone app.
    `body :is(small,.tag,.note,.hint,.real,.prio,.wk){font-size:${small}px!important}` +
    (TINY[key] ? `body :is(${TINY[key]}){font-size:${small}px!important}` : "");
}
/** @deprecated name of the first version */
export const phoneType = typeScale;
/** Page-specific rules of the one look: the second logo of the phone app goes (the top bar carries it), its line
 * "Prywatne demo" moves into the page's lead like on the other pages. */
const PAGE = /** @type {Record<string,string>} */ ({
  phone: String.raw`main>header{display:none}.intro::before{content:"Prototyp · dane fikcyjne";display:inline-block;margin:0 0 10px;padding:4px 10px;border-radius:999px;border:1px solid rgba(91,140,255,.35);background:rgba(91,140,255,.12);color:#a9c2ff;font-size:.75rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase}`,
});
/** Pages left as drawn: the main page is the reference. */
const AS_DRAWN = new Set(["landing"]);
/** Pages drawn violet, turned blue. */
export const VIOLET_PAGES = Object.freeze(["phone", "tech", "all"]);

/** The page in the one look. Running it twice changes nothing. @param {string} key @param {string} html */
export function oneLook(key, html) {
  if (AS_DRAWN.has(key) || html.includes("GlukoCare jeden schemat")) return html;
  const out = VIOLET_PAGES.includes(key) ? blueShift(html) : html, layer = ONE_LOOK + typeScale(key) + (PAGE[key] || ""), at = out.lastIndexOf("</style>");
  return at >= 0 ? out.slice(0, at) + layer + out.slice(at) : out.replace("</head>", "<style>" + layer + "</style></head>");
}
