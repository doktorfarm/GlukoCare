// @ts-check
// The animated sphere of "Sfera AI" (canvas 2D): soft blobs inside a glass ball, an iridescent rim and, on alarm, a pulse
// and ripples. Shared by /sfera (lib/sphere-page.mjs) and the Pokaz card "Sfera pacjenta" (lib/desk.mjs), so both draw
// the very same sphere. Each page says which palette to show; the colours follow lib/sphere.mjs (calm, alarm, sensor,
// after) and lib/early-alarm.mjs (watch = yellow "Uwaga: spadek istotny"). Decoration only: no rule lives here.
// Self-contained, because the pages embed it as source.

/**
 * @param {any} cv the canvas element (no DOM types in this project's type check)
 * @param {() => {tone: string, dim?: boolean, skip?: boolean}} look the palette to show now; dim: greyed (an old state,
 *   not a live one); skip: not on screen now, so nothing is drawn (the colours still follow)
 * @param {any} reduced a MediaQueryList for prefers-reduced-motion: no movement, drawn once per call of the returned redraw
 * @returns {() => void} redraw (needed only with reduced motion; otherwise the sphere animates by itself)
 */
export function sphereArt(cv, look, reduced) {
  var PAL = /** @type {Record<string, any>} */ ({
    calm: { c0: [255, 255, 255], c1: [224, 233, 255], glow: [150, 182, 255], speed: .35, pulse: 0, blobs: [[124, 170, 255], [255, 172, 214], [172, 152, 255], [120, 214, 255], [255, 214, 178]] },
    after: { c0: [255, 255, 255], c1: [232, 226, 255], glow: [146, 132, 255], speed: .3, pulse: 0, blobs: [[150, 140, 255], [120, 222, 190], [124, 170, 255], [204, 172, 255], [255, 255, 255]] },
    watch: { c0: [255, 248, 200], c1: [196, 134, 0], glow: [255, 200, 40], speed: .8, pulse: .45, blobs: [[255, 214, 10], [255, 176, 30], [255, 238, 140], [255, 150, 0], [255, 255, 255]] },
    alarm: { c0: [150, 0, 20], c1: [24, 0, 4], glow: [255, 40, 60], speed: 1.3, pulse: 1, blobs: [[255, 30, 50], [255, 214, 10], [255, 96, 0], [255, 30, 50], [255, 255, 255]] },
    sensor: { c0: [110, 70, 0], c1: [20, 12, 0], glow: [255, 176, 32], speed: .6, pulse: .4, blobs: [[255, 176, 32], [255, 230, 120], [214, 128, 0], [255, 176, 32], [255, 255, 255]] }
  });
  var cur = JSON.parse(JSON.stringify(PAL.calm));
  var w = /** @type {any} */ (globalThis), ctx = cv.getContext("2d"), T = 0, last = 0;
  function mix(/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ k) { for (var i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * k; }
  function rgba(/** @type {number[]} */ c, /** @type {number} */ a) { return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + a + ")"; }
  function frame(/** @type {number} */ ts) {
    var dt = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts;
    var l = look(), target = PAL[l.tone] || PAL.calm, off = !!l.dim, k = reduced.matches ? 1 : Math.min(1, dt * 3.5);
    mix(cur.c0, target.c0, k); mix(cur.c1, target.c1, k); mix(cur.glow, target.glow, k);
    for (var i = 0; i < 5; i++) mix(cur.blobs[i], target.blobs[i], k);
    cur.speed += (target.speed - cur.speed) * k; cur.pulse += (target.pulse - cur.pulse) * k;
    if (!reduced.matches && !off) T += dt * cur.speed;
    if (!l.skip) draw(off ? .35 : 1);
    if (!reduced.matches) w.requestAnimationFrame(frame);
  }
  function draw(/** @type {number} */ sat) {
    var W = cv.width, c = W / 2, t = T, beat = cur.pulse * (reduced.matches ? 0 : Math.max(0, Math.sin(t * 5.2))), R = W * .36 * (1 + .05 * beat);
    ctx.clearRect(0, 0, W, W);
    function g(/** @type {number[]} */ col, /** @type {number} */ a) { if (sat < 1) { var m = (col[0] + col[1] + col[2]) / 3; col = [m + (col[0] - m) * sat, m + (col[1] - m) * sat, m + (col[2] - m) * sat]; } return rgba(col, a); }
    var og = ctx.createRadialGradient(c, c, R * .6, c, c, R * 1.5); og.addColorStop(0, g(cur.glow, .35 + .25 * beat)); og.addColorStop(1, g(cur.glow, 0)); ctx.fillStyle = og; ctx.fillRect(0, 0, W, W);
    if (cur.pulse > .05 && !reduced.matches) { for (var r = 0; r < 3; r++) { var ph = ((t * .9 + r / 3) % 1); ctx.beginPath(); ctx.arc(c, c, R * (1 + ph * .5), 0, Math.PI * 2); ctx.strokeStyle = g(cur.glow, (1 - ph) * .55 * cur.pulse); ctx.lineWidth = W * .008; ctx.stroke(); } }
    ctx.save(); ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.clip();
    var base = ctx.createRadialGradient(c - R * .3, c - R * .35, R * .1, c, c, R); base.addColorStop(0, g(cur.c0, 1)); base.addColorStop(1, g(cur.c1, 1)); ctx.fillStyle = base; ctx.fillRect(0, 0, W, W);
    for (var i = 0; i < 5; i++) {
      var a = t * (.6 + i * .23) + i * 1.7, rr = R * (.34 + .1 * Math.sin(t * .7 + i)), x = c + Math.cos(a) * R * .42, y = c + Math.sin(a * 1.13) * R * .38;
      var bg = ctx.createRadialGradient(x, y, 0, x, y, rr * 2.2); bg.addColorStop(0, g(cur.blobs[i], .8)); bg.addColorStop(.45, g(cur.blobs[i], .4)); bg.addColorStop(1, g(cur.blobs[i], 0));
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, rr * 2.2, 0, Math.PI * 2); ctx.fill();
    }
    var hl = ctx.createRadialGradient(c - R * .38, c - R * .42, 0, c - R * .38, c - R * .42, R * .55); hl.addColorStop(0, "rgba(255,255,255,.85)"); hl.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = hl; ctx.fillRect(0, 0, W, W);
    var sh = ctx.createRadialGradient(c, c, R * .75, c, c, R); sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(255,255,255,.35)"); ctx.fillStyle = sh; ctx.fillRect(0, 0, W, W);
    ctx.restore();
    ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.lineWidth = W * .012;
    if (ctx.createConicGradient) { var cg = ctx.createConicGradient(t * .8, c, c); for (var j = 0; j <= 5; j++) cg.addColorStop(j / 5, g(cur.blobs[j % 5], .9)); ctx.strokeStyle = cg; } else ctx.strokeStyle = g(cur.glow, .9);
    ctx.stroke();
  }
  if (reduced.addEventListener) reduced.addEventListener("change", function () { last = 0; w.requestAnimationFrame(frame); });
  w.requestAnimationFrame(frame);
  return function () { if (reduced.matches) w.requestAnimationFrame(frame); };
}

export const SPHERE_ART_JS = sphereArt.toString() + ";";
if (/<\/script|<!--/i.test(SPHERE_ART_JS)) throw new Error("sphere-art: source must not contain </script or <!--");
