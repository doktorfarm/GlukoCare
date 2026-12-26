// Source of the landing page script (/start). scripts/build-landing.mjs bundles it with Three.js and GSAP into
// lib/landing-scene.mjs, which the page inlines (the strict CSP allows no script from elsewhere).
//
// What it does:
// - The opening is one Three.js scene: two LCD monitors (clinic, SOR) and the CGM reader in front. A GSAP timeline,
//   scrubbed by the scroll (ScrollTrigger), flies the camera reader → clinic → SOR → wide, and moves ONE fictional case
//   state forward. All three screens are painted from that one state in the same frame, so they never disagree: the
//   same rule the dashboards follow with the server's case version.
// - "Każda minuta się liczy": a watch dial (10 minutes) whose hand, ticks and digital counter follow the scroll.
// - Sections, figures and the model bars come in with GSAP.
// - No WebGL, or prefers-reduced-motion: the HTML devices stay (html.nogl), the clock and texts are static.
// Fictional data only; no network, no storage.

import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshPhysicalMaterial, MeshBasicMaterial,
  PlaneGeometry, CylinderGeometry, CircleGeometry, SphereGeometry, BoxGeometry, CanvasTexture, SRGBColorSpace,
  ACESFilmicToneMapping, PMREMGenerator, Vector3, CatmullRomCurve3, TubeGeometry, Sprite, SpriteMaterial,
  PointLight, DirectionalLight, Color, MathUtils
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { readMs } from "../lib/read-time.mjs";

gsap.registerPlugin(ScrollTrigger);
const root = document.documentElement;
root.classList.add("js");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (id) => document.getElementById(id);
const FONT = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', Inter, 'Helvetica Neue', system-ui, sans-serif";

// ---------------------------------------------------------------- the one case state (fictional)
const S = { g: 96, phase: 0, min: 0 };
const HIST0 = [118, 116, 117, 113, 112, 110, 108, 106, 104, 101, 99, 98, 96];
function hist() { const h = HIST0.slice(); if (S.g < 96) { const n = 6; for (let i = 1; i <= n; i++) h.push(96 + (S.g - 96) * i / n); } return h.slice(-18); }
const fmtMin = (m) => { const t = Math.round(m * 60); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };
const clockAt = (m) => { const t = 10 * 60 + 21 + Math.floor(m); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };
const OWNER = ["—", "czeka na potwierdzenie", "opiekun w szkole", "opiekun w szkole", "opiekun w szkole"];
const LOG = ["Pomiar co 5 minut, glikemia w zakresie.", "Alarm: hipoglikemia poziomu 2, wysłany do rodzica i opiekuna.", "Opiekun potwierdził alarm i przejął sprawę.",
  "Karta z poradni wysłana na SOR.", "Sprawa otwarta do potwierdzenia pomocy."];

// ---------------------------------------------------------------- 2D painting of the three screens (dark high-tech look, 2026-12-22)
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function bg(c, w, h) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#0d1428"); g.addColorStop(1, "#070b16"); c.fillStyle = g; c.fillRect(0, 0, w, h); }
function txt(c, s, x, y, size, color, weight, align) { c.font = (weight || 600) + " " + size + "px " + FONT; c.fillStyle = color; c.textAlign = align || "left"; c.textBaseline = "alphabetic"; c.fillText(s, x, y); }
function card(c, x, y, w, h, label, value, color) {
  rr(c, x, y, w, h, 22); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "rgba(24,34,60,.98)"); g.addColorStop(1, "rgba(16,24,44,.98)"); c.fillStyle = g; c.fill();
  c.strokeStyle = "rgba(120,150,220,.28)"; c.lineWidth = 2; c.stroke(); txt(c, label, x + 26, y + 46, 26, "#93a1c4", 600); txt(c, value, x + 26, y + h - 34, value.length > 9 ? 40 : 54, color, 700);
}
function header(c, color, title, sub) {
  c.fillStyle = color; c.beginPath(); c.arc(62, 70, 9, 0, 7); c.fill(); txt(c, title, 84, 80, 26, color, 700);
  txt(c, "Osoba, 12 lat", 52, 150, 60, "#e8eefc", 700); txt(c, sub, 52, 200, 28, "#93a1c4", 500);
}
const lowC = (g) => g < 70 ? "#fb7185" : "#34d399";
const arrow = (g) => S.g < 92 ? " ↘" : " →";
function chart(c, x, y, w, h, vals) {
  rr(c, x, y, w, h, 22); c.fillStyle = "rgba(10,16,32,.9)"; c.fill(); c.strokeStyle = "rgba(120,150,220,.24)"; c.lineWidth = 2; c.stroke();
  txt(c, "Ostatnie 3 godziny", x + 26, y + 46, 26, "#93a1c4", 600);
  const lo = 40, hi = 220, px = x + 26, pw = w - 52, py = y + 70, ph = h - 96, Y = (v) => py + ph * (hi - v) / (hi - lo);
  c.fillStyle = "rgba(52,211,153,.14)"; c.fillRect(px, Y(180), pw, Y(70) - Y(180));
  c.beginPath(); vals.forEach((v, i) => { const X = px + pw * i / (vals.length - 1); i ? c.lineTo(X, Y(v)) : c.moveTo(X, Y(v)); }); c.strokeStyle = "#7aa2ff"; c.lineWidth = 6; c.lineJoin = "round"; c.stroke();
  const last = vals[vals.length - 1]; c.fillStyle = lowC(last); c.beginPath(); c.arc(px + pw, Y(last), 11, 0, 7); c.fill();
}
function paintClinic(c, w, h) {
  bg(c, w, h); header(c, "#2dd4bf", "PORADNIA DIABETOLOGICZNA", "Szkoła we Wrzeszczu. Czujnik co 5 minut.");
  const cw = (w - 104 - 3 * 24) / 4, g = Math.round(S.g);
  card(c, 52, 240, cw, 170, "Glukoza", g + arrow(g), lowC(g));
  card(c, 52 + (cw + 24), 240, cw, 170, "Alarm", S.phase >= 1 ? "poziom 2" : "brak", S.phase >= 1 ? "#fbbf24" : "#93a1c4");
  card(c, 52 + 2 * (cw + 24), 240, cw, 170, "Ma sprawę", S.phase >= 2 ? "opiekun" : S.phase === 1 ? "czeka" : "—", S.phase >= 2 ? "#e8eefc" : "#fbbf24");
  card(c, 52 + 3 * (cw + 24), 240, cw, 170, "Glukagon", S.phase >= 2 ? "ważny" : "—", "#34d399");
  chart(c, 52, 436, w - 104, 380, hist());
  txt(c, clockAt(S.min) + "  " + LOG[S.phase], 52, h - 52, 30, "#b7c2de", 600);
}
function paintSor(c, w, h) {
  bg(c, w, h); header(c, "#fb7185", "SOR, SZPITAL DEMO", S.phase >= 3 ? "Przyjazd zapowiada zespół ZRM." : "Brak zgłoszenia.");
  const cw = (w - 104 - 3 * 24) / 4, on = S.phase >= 3;
  card(c, 52, 240, cw, 170, "Przyjęcie", on ? "w drodze" : "—", "#fbbf24");
  card(c, 52 + (cw + 24), 240, cw, 170, "Karta z poradni", on ? "jest" : "—", "#34d399");
  card(c, 52 + 2 * (cw + 24), 240, cw, 170, "Triaż", on ? "z kartą" : "—", "#e8eefc");
  card(c, 52 + 3 * (cw + 24), 240, cw, 170, "Kryteria", "ISPAD", "#e8eefc");
  const rows = [["Ostatni odczyt", on ? Math.round(S.g) + " mg/dl, " + Math.max(1, Math.round(S.min - 5)) + " min temu" : "—"], ["Plan opieki", on ? "z karty poradni" : "—"], ["Decyzja", "lekarz SOR"]];
  rows.forEach((r, i) => { const y = 448 + i * 112; rr(c, 52, y, w - 104, 88, 18); c.fillStyle = "rgba(120,150,220,.09)"; c.fill(); txt(c, r[0], 80, y + 56, 30, "#93a1c4", 500); txt(c, r[1], w - 80, y + 56, 32, "#e8eefc", 700, "right"); });
  txt(c, clockAt(S.min) + "  " + (on ? "Karta przyszła z poradni. Decyzje podejmuje lekarz." : "SOR nie ma jeszcze tej sprawy."), 52, h - 52, 30, "#b7c2de", 600);
}
function paintReader(c, w, h) {
  const g = Math.round(S.g), low = g < 70; bg(c, w, h);
  c.fillStyle = low ? "#fb7185" : "#34d399"; c.fillRect(0, 0, w, 14);
  txt(c, clockAt(S.min), 30, 62, 28, "#93a1c4", 600); txt(c, "●●●", w - 30, 62, 22, "#93a1c4", 600, "right");
  txt(c, String(g), w / 2 - 30, 300, 190, "#e8eefc", 700, "center"); txt(c, "mg/dl", w / 2 - 30, 350, 30, "#93a1c4", 500, "center");
  c.save(); c.translate(w - 78, 232); c.rotate(S.g < 92 ? Math.PI / 4 : 0); c.fillStyle = "#e8eefc"; c.beginPath(); c.arc(0, 0, 42, 0, 7); c.fillStyle = "rgba(120,150,220,.16)"; c.fill();
  c.fillStyle = "#e8eefc"; c.beginPath(); c.moveTo(26, 0); c.lineTo(-6, -20); c.lineTo(-6, -8); c.lineTo(-24, -8); c.lineTo(-24, 8); c.lineTo(-6, 8); c.lineTo(-6, 20); c.closePath(); c.fill(); c.restore();
  txt(c, low ? "hipoglikemia" : "w zakresie", w / 2, 420, 40, low ? "#fb7185" : "#34d399", 700, "center"); txt(c, "teraz", w / 2, 462, 28, "#93a1c4", 500, "center");
  const vals = hist(), px = 30, pw = w - 60, py = 510, ph = 160, lo = 40, hi = 220, Y = (v) => py + ph * (hi - v) / (hi - lo);
  c.fillStyle = "rgba(52,211,153,.14)"; c.fillRect(px, Y(180), pw, Y(70) - Y(180));
  c.beginPath(); vals.forEach((v, i) => { const X = px + pw * i / (vals.length - 1); i ? c.lineTo(X, Y(v)) : c.moveTo(X, Y(v)); }); c.strokeStyle = "#7aa2ff"; c.lineWidth = 5; c.stroke();
}

// ---------------------------------------------------------------- the 3D scene
let three = null;
function makeScreen(w, h, paint) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c = cv.getContext("2d");
  const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
  return { tex, redraw() { paint(c, w, h); tex.needsUpdate = true; } };
}
function glowTexture(color) {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128; const c = cv.getContext("2d"), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.25, color); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; return t;
}
function monitor(screen, mats) {
  const m = new Group(), W = 3.2, H = 1.92;
  const body = new Mesh(new RoundedBoxGeometry(W, H, .09, 4, .045), mats.metal); m.add(body);
  const chin = new Mesh(new RoundedBoxGeometry(W, .16, .09, 3, .03), mats.metal); chin.position.y = -H / 2 - .07; m.add(chin);
  const scr = new Mesh(new PlaneGeometry(W - .14, H - .14), new MeshBasicMaterial({ map: screen.tex, toneMapped: false })); scr.position.z = .047; m.add(scr);
  const glass = new Mesh(new PlaneGeometry(W - .14, H - .14), mats.glass); glass.position.z = .05; m.add(glass);
  const led = new Mesh(new SphereGeometry(.012, 12, 8), new MeshBasicMaterial({ color: 0x34d399 })); led.position.set(W / 2 - .12, -H / 2 - .07, .05); m.add(led);
  const neck = new Mesh(new BoxGeometry(.32, .62, .06), mats.metal); neck.position.set(0, -H / 2 - .45, -.08); m.add(neck);
  const foot = new Mesh(new CylinderGeometry(.62, .66, .04, 48), mats.metal); foot.scale.z = .45; foot.position.set(0, -H / 2 - .77, -.05); m.add(foot);
  return m;
}
function reader(screen, mats) {
  const r = new Group(), W = .66, H = 1.18;
  r.add(new Mesh(new RoundedBoxGeometry(W, H, .13, 6, .09), mats.graphite));
  const scr = new Mesh(new PlaneGeometry(.54, .78), new MeshBasicMaterial({ map: screen.tex, toneMapped: false })); scr.position.set(0, .14, .066); r.add(scr);
  const glass = new Mesh(new PlaneGeometry(.56, .8), mats.glass); glass.position.set(0, .14, .068); r.add(glass);
  const btn = new Mesh(new CylinderGeometry(.085, .085, .02, 48), mats.metal); btn.rotation.x = Math.PI / 2; btn.position.set(0, -.39, .066); r.add(btn);
  return r;
}
function initScene() {
  const canvas = $("gl"); if (!canvas) return null;
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); } catch { return null; }
  if (!renderer.getContext()) return null;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene(), pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  const cam = new PerspectiveCamera(32, 1, .1, 100);
  const mats = {
    metal: new MeshPhysicalMaterial({ color: 0x2c313c, metalness: .85, roughness: .32, clearcoat: .8, clearcoatRoughness: .2 }),
    graphite: new MeshPhysicalMaterial({ color: 0x1b1f28, metalness: .5, roughness: .3, clearcoat: 1, clearcoatRoughness: .12 }),
    glass: new MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .04, transparent: true, opacity: .06, clearcoat: 1, envMapIntensity: 1.2 })
  };
  const scK = makeScreen(1600, 960, paintClinic), scE = makeScreen(1600, 960, paintSor), scR = makeScreen(540, 780, paintReader);
  const K = monitor(scK, mats), E = monitor(scE, mats), R = reader(scR, mats);
  K.position.set(-2.05, .55, 0); K.rotation.y = .38; E.position.set(2.05, .55, 0); E.rotation.y = -.38; R.position.set(0, .05, 1.5); R.rotation.set(-.08, 0, 0);
  scene.add(K, E, R);
  // The floor is a soft pool of light that fades out, not a disc: a hard-edged disc read as a grey platform on a phone.
  const floorCv = document.createElement("canvas"); floorCv.width = floorCv.height = 256; { const c = floorCv.getContext("2d"), g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(91,140,255,.32)"); g.addColorStop(.45, "rgba(120,100,255,.12)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }
  const floorTex = new CanvasTexture(floorCv); floorTex.colorSpace = SRGBColorSpace;
  const floor = new Mesh(new CircleGeometry(9, 96), new MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false, toneMapped: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.2; scene.add(floor);
  const halo = new Sprite(new SpriteMaterial({ map: glowTexture("rgba(91,140,255,.7)"), transparent: true, depthWrite: false, opacity: .45 })); halo.scale.set(9, 2.2, 1); halo.position.set(0, -1.15, .3); scene.add(halo);
  const key = new DirectionalLight(0xffffff, 1.4); key.position.set(3, 5, 6); scene.add(key);
  const blue = new PointLight(0x9fc4ff, 10, 12); blue.position.set(-4, 2, 3); const pink = new PointLight(0xf3b5ea, 8, 12); pink.position.set(4, 1.5, 3); scene.add(blue, pink);
  // Wires: reader → clinic (the alarm), clinic → SOR (the card). A pink pulse travels along the active one.
  const wireA = new CatmullRomCurve3([new Vector3(0, .35, 1.42), new Vector3(-.9, 1.4, 1.1), new Vector3(-1.9, 1.2, .25)]);
  const wireB = new CatmullRomCurve3([new Vector3(-1.4, 1.45, .2), new Vector3(0, 2.25, .4), new Vector3(1.4, 1.45, .2)]);
  const wireMat = () => new MeshBasicMaterial({ color: 0x8f7cf7, transparent: true, opacity: 0, depthWrite: false });
  const tubeA = new Mesh(new TubeGeometry(wireA, 80, .006, 6), wireMat()), tubeB = new Mesh(new TubeGeometry(wireB, 80, .006, 6), wireMat()); scene.add(tubeA, tubeB);
  const pulseTex = glowTexture("rgba(255,122,217,.9)"), pulses = [];
  for (let i = 0; i < 7; i++) { const s = new Sprite(new SpriteMaterial({ map: pulseTex, transparent: true, depthWrite: false, opacity: 0 })); s.scale.setScalar(.22 - i * .025); scene.add(s); pulses.push(s); }
  return { renderer, scene, cam, K, E, R, scK, scE, scR, tubeA, tubeB, wireA, wireB, pulses, canvas };
}

// Camera stations: wide, reader, clinic, SOR, wide again (target, position).
// The device being told about sits right of centre, so the caption (bottom left) never covers its screen.
// The close-ups stand back far enough that the whole device (frame, stand) is in the picture (2026-12-22: the monitors
// were cut at the edges). On a portrait screen the caption sits under the picture: fx centres the device, pw steps back
// further for the wide shots, where both monitors must fit the narrow width.
const CAM = { px: 0, py: 1.6, pz: 13, tx: 0, ty: 2.6, tz: 0, fx: 0, pw: 1.2 };
const ST_CAM = [
  { px: 0, py: 1.6, pz: 13, tx: 0, ty: 2.6, tz: 0, fx: 0, pw: 1.2 },
  { px: -.25, py: .6, pz: 5.2, tx: -.6, ty: -.05, tz: 1.5, fx: .6, pw: 0 },
  { px: -2.0, py: 1.0, pz: 6.4, tx: -2.85, ty: .15, tz: 0, fx: .8, pw: .3 },
  { px: 1.0, py: 1.0, pz: 6.4, tx: 1.25, ty: .15, tz: 0, fx: .8, pw: .3 },
  { px: 0, py: 1.9, pz: 10.6, tx: 0, ty: .55, tz: 0, fx: 0, pw: 1.0 }
];
let lastPaint = "";
function repaint() {
  const key = Math.round(S.g) + "|" + S.phase + "|" + Math.floor(S.min);
  if (key === lastPaint) return; lastPaint = key;
  if (three) { three.scK.redraw(); three.scE.redraw(); three.scR.redraw(); } // one state, one frame: all screens agree
  const ch = document.querySelectorAll("#chap li"); ch.forEach((li, i) => li.classList.toggle("on", i === S.phase));
}
function frame(t) {
  if (!three) return;
  const { renderer, scene, cam, R, canvas, tubeA, tubeB, wireA, wireB, pulses } = three;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  const far = cam.aspect < 1 ? 1.95 + CAM.pw : cam.aspect < 1.4 ? 1.35 : 1, fx = cam.aspect < 1 ? CAM.fx : 0;
  cam.position.set(CAM.px * far + fx, CAM.py, CAM.tz + (CAM.pz - CAM.tz) * far); cam.lookAt(CAM.tx + fx, CAM.ty + (cam.aspect < 1 ? CAM.pw * .35 : 0), CAM.tz);
  if (!reduced) { R.position.y = .05 + Math.sin(t * 1.3) * .03; R.rotation.y = Math.sin(t * .6) * .08; }
  tubeA.material.opacity = S.phase >= 1 ? .55 : 0; tubeB.material.opacity = S.phase >= 3 ? .55 : 0;
  const wire = S.phase >= 3 ? wireB : S.phase >= 1 ? wireA : null;
  pulses.forEach((p, i) => { if (!wire) { p.material.opacity = 0; return; } const u = ((t * .45) % 1) - i * .018; p.material.opacity = u < 0 ? 0 : (1 - i * .13); if (u >= 0) p.position.copy(wire.getPointAt(Math.min(1, u))); });
  renderer.render(scene, cam);
}

// ---------------------------------------------------------------- the opening timeline (scrubbed by scroll)
function opening() {
  const sec = $("top"); if (!sec) return;
  const tl = gsap.timeline({ defaults: { ease: "power2.inOut" }, paused: true });
  const cam = (i, d) => tl.to(CAM, { ...ST_CAM[i], duration: d });
  tl.to("#heroTxt", { opacity: 0, y: -80, scale: .94, duration: .6, ease: "power1.in" }, 0);
  cam(1, 1.4);
  tl.to(S, { g: 58, min: 2, duration: 1.2, ease: "none", onUpdate() { S.phase = S.g < 70 ? 1 : 0; repaint(); } }, .3);
  cam(2, 1.4);
  tl.to(S, { min: 4, duration: .6, ease: "none", onUpdate() { S.phase = S.min >= 3 ? 2 : 1; repaint(); } }, "-=.8");
  cam(3, 1.4); tl.to(three.R.position, { x: -1.7, z: .9, duration: 1.4 }, "<");
  tl.to(S, { min: 11, duration: .8, ease: "none", onUpdate() { S.phase = S.min >= 7 ? 3 : 2; repaint(); } }, "-=.9");
  cam(4, 1.3); tl.to(three.R.position, { x: 0, z: 1.5, duration: 1.3 }, "<");
  tl.to(S, { min: 12, duration: .4, ease: "none", onUpdate() { S.phase = S.min >= 11.5 ? 4 : 3; repaint(); } }, "-=.6");
  ScrollTrigger.create({ trigger: sec, start: "top top", end: "bottom bottom", scrub: .8, animation: tl });
}

// ---------------------------------------------------------------- the watch: "Każda minuta się liczy"
function watch() {
  const sec = $("czas"), ticks = $("ticks"); if (!sec || !ticks) return;
  const NS = "http://www.w3.org/2000/svg", T = [];
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, major = i % 6 === 0, r1 = major ? 150 : 158, r2 = 170, l = document.createElementNS(NS, "line");
    l.setAttribute("x1", String(200 + Math.sin(a) * r1)); l.setAttribute("y1", String(200 - Math.cos(a) * r1)); l.setAttribute("x2", String(200 + Math.sin(a) * r2)); l.setAttribute("y2", String(200 - Math.cos(a) * r2));
    l.setAttribute("class", major ? "tk mj" : "tk"); ticks.append(l); T.push(l);
    if (major) { const n = document.createElementNS(NS, "text"); n.setAttribute("x", String(200 + Math.sin(a) * 128)); n.setAttribute("y", String(200 - Math.cos(a) * 128 + 7)); n.setAttribute("class", "num"); n.textContent = String(i / 6); ticks.append(n); }
  }
  const lis = [].slice.call(document.querySelectorAll("#steps li")), mins = lis.map((li) => +li.getAttribute("data-min")), dots = $("marks");
  mins.forEach((m) => { if (!(m >= 0)) return; const a = m / 10 * Math.PI * 2, c = document.createElementNS(NS, "circle"); c.setAttribute("cx", String(200 + Math.sin(a) * 186)); c.setAttribute("cy", String(200 - Math.cos(a) * 186)); c.setAttribute("r", "6"); c.setAttribute("class", "mk"); dots.append(c); });
  const marks = [].slice.call(dots.children), hand = $("hand"), arc = $("arc"), clock = $("clock"), lab = $("clockL"), C = 2 * Math.PI * 186;
  const W = { m: 0, end: 0 };
  function draw() {
    const m = W.m; hand.setAttribute("transform", "rotate(" + (m / 10 * 360).toFixed(2) + " 200 200)"); arc.setAttribute("stroke-dashoffset", String((C * (1 - m / 10)).toFixed(1)));
    const passed = Math.floor(m * 6 + 1e-6); T.forEach((l, i) => l.classList.toggle("on", i <= passed && m > 0));
    let at = 0; mins.forEach((x, i) => { if (x >= 0 && m >= x - 1e-6) at = i; }); if (W.end > .5) at = lis.length - 1;
    lis.forEach((li, i) => li.classList.toggle("on", i === at)); marks.forEach((d, i) => d.classList.toggle("on", m >= mins[i] - 1e-6));
    clock.textContent = fmtMin(m); lab.textContent = W.end > .5 ? "czeka na potwierdzenie" : "od alarmu";
  }
  if (reduced) { W.m = 8; draw(); lis.forEach((li) => li.classList.add("on")); return; }
  const tl = gsap.timeline({ paused: true }); tl.to(W, { m: 8, duration: 8, ease: "none", onUpdate: draw }).to(W, { end: 1, duration: 1.4, ease: "none", onUpdate: draw });
  ScrollTrigger.create({ trigger: sec, start: "top top", end: "bottom bottom", scrub: .5, animation: tl }); draw();
}

// ---------------------------------------------------------------- texts, figures, bars
function reveals() {
  if (reduced) return;
  gsap.utils.toArray(".rv").forEach((el) => gsap.from(el, { y: 60, opacity: 0, duration: 1.2, ease: "expo.out", delay: parseFloat(getComputedStyle(el).getPropertyValue("--d")) || 0, scrollTrigger: { trigger: el, start: "top 90%", once: true } }));
  gsap.utils.toArray(".role").forEach((el, i) => gsap.from(el, { y: 50, opacity: 0, rotateX: -14, duration: 1.1, ease: "expo.out", delay: (i % 3) * .08, scrollTrigger: { trigger: el, start: "top 92%", once: true } }));
  gsap.utils.toArray("b[data-to]").forEach((b) => { const o = { v: 0 }, to = +b.getAttribute("data-to"); gsap.to(o, { v: to, duration: 1.6, ease: "power3.out", onUpdate() { b.textContent = String(Math.round(o.v)); }, scrollTrigger: { trigger: b, start: "top 92%", once: true } }); });
  gsap.utils.toArray(".bar .fi").forEach((f, i) => gsap.from(f, { scaleX: 0, transformOrigin: "left", duration: 1.6, ease: "expo.out", delay: .2 + i * .2, scrollTrigger: { trigger: f, start: "top 92%", once: true } }));
  // The film band comes first (2026-12-26): the headline animates when it comes into view, not unseen on load.
  const heroIn = { trigger: "#heroTxt", start: "top 85%", once: true };
  gsap.from(".hero .w", { yPercent: 60, opacity: 0, filter: "blur(12px)", duration: 1.3, ease: "expo.out", stagger: .12, delay: .1, scrollTrigger: heroIn });
  gsap.from(".hero .fade", { y: 24, opacity: 0, duration: 1.2, ease: "expo.out", stagger: .12, delay: .7, scrollTrigger: heroIn });
}
// ---------------------------------------------------------------- the case line (seven stations, a moving pulse)
function caseLine() {
  const ST = [["Czujnik i model", "okno 30 min", "Czujnik CGM mierzy stężenie glukozy co 5 minut. Model wypatruje spadku w najbliższych 30 minutach."],
    ["Rodzic i opiekun", "alarm", "Alarm trafia do rodzica i opiekuna w szkole. Bez potwierdzenia idzie do następnej osoby."],
    ["Glukagon", "najbliższy ważny", "Szkoła widzi plan opieki i najbliższy ważny glukagon; ten z gabinetu jest po terminie."],
    ["ZRM: ocena", "krok człowieka", "Karetkę wysyła dyspozytor 112. Po glukagonie zespół mierzy glikemię kontrolną, ocenia przytomność i parametry, i decyduje: transport na SOR albo dziecko zostaje z dorosłym.", 1],
    ["SOR: decyzja", "krok człowieka", "SOR dostaje kartę z poradni i od zespołu. Po obserwacji lekarz decyduje: wypis do domu albo przyjęcie na oddział.", 1],
    ["Poradnia", "nowy plan", "Poradnia dostaje kartę z SOR albo od zespołu, zmienia plan, także na dni z WF, i wysyła zadania."],
    ["Szkoła", "ćwiczenie", "Szkoła wymienia glukagon i ćwiczy z opiekunami, także postępowanie przy WF. Po potwierdzeniu sprawa się zamyka."]];
  const NS = "http://www.w3.org/2000/svg", svg = $("line"); if (!svg) return;
  const el = (t, a, p) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); if (p) p.append(n); return n; };
  const X0 = 70, X1 = 1130, Y = 70, defs = el("defs", {}, svg), lg = el("linearGradient", { id: "lg" }, defs);
  el("stop", { offset: "0", "stop-color": "#6cc4ff" }, lg); el("stop", { offset: ".5", "stop-color": "#a78bfa" }, lg); el("stop", { offset: "1", "stop-color": "#ff7ad9" }, lg);
  el("line", { class: "trk", x1: X0, y1: Y, x2: X1, y2: Y }, svg); const done = el("line", { class: "done", x1: X0, y1: Y, x2: X0, y2: Y }, svg);
  const xs = ST.map((s, i) => X0 + (X1 - X0) * i / (ST.length - 1));
  const gs = ST.map((s, i) => { const g = el("g", { class: "st" + (s[3] ? " out" : "") }, svg); el("circle", { cx: xs[i], cy: Y, r: 16 }, g); el("text", { x: xs[i], y: Y + 46 }, g).textContent = s[0]; el("text", { x: xs[i], y: Y + 66, class: "sub" }, g).textContent = s[1]; return g; });
  const tail = []; for (let j = 0; j < 8; j++) tail.push(el("circle", { class: "comet", r: (6 - j * .6).toFixed(1), cy: Y, cx: X0, opacity: (1 - j * .11).toFixed(2), fill: j ? "#ff7ad9" : "#fff" }, svg));
  const now = $("now"); let last = -1;
  const place = (x) => { tail.forEach((c, j) => c.setAttribute("cx", String(Math.max(X0, x - j * 9)))); done.setAttribute("x2", String(x)); let at = 0; xs.forEach((v, i) => { if (x >= v - 1) at = i; });
    gs.forEach((g, i) => g.classList.toggle("on", i <= at)); if (at !== last) { last = at; now.textContent = ""; const b = document.createElement("b"); b.textContent = (at + 1) + ". " + ST[at][0] + ". "; now.append(b, ST[at][2]); } };
  if (reduced) { place(X0); return; }
  const P = { x: X0 }, tl = gsap.timeline({ repeat: -1, onUpdate() { place(P.x); } });
  // Each station's explanation stays as long as it takes to read (readMs, the same rule on every page), then the comet moves on.
  const hold = (i) => readMs(ST[i][0] + " " + ST[i][2]) / 1000;
  xs.slice(1).forEach((x, i) => tl.to(P, { x, duration: 1.1, ease: "power2.inOut" }, "+=" + hold(i))); tl.to(P, { duration: hold(ST.length - 1) });
  place(X0);
}

// ---------------------------------------------------------------- the HTML devices (no WebGL): fill the reader
function fallbackReader() {
  const set = (id, v) => { const n = $(id); if (n) n.textContent = v; }; set("rdV", "58"); set("rdT", "teraz"); set("rdS", "niski");
  const ar = $("rdAr"); if (ar) ar.setAttribute("transform", "rotate(45)"); const bar = $("rdBar"); if (bar) bar.setAttribute("fill", "#d93a5b");
  const g = $("rdGraph"), pl = $("rdG"); if (g && pl) { const x = +g.getAttribute("data-x"), y = +g.getAttribute("data-y"), w = +g.getAttribute("data-w"), h = +g.getAttribute("data-h"), lo = +g.getAttribute("data-min"), hi = +g.getAttribute("data-max");
    const vs = [132, 130, 128, 131, 126, 122, 118, 110, 101, 92, 84, 76, 69, 63, 58]; pl.setAttribute("points", vs.map((v, i) => (x + w * i / (vs.length - 1)).toFixed(1) + "," + (y + h * (hi - v) / (hi - lo)).toFixed(1)).join(" ")); }
}

// ---------------------------------------------------------------- start
three = initScene();
if (three) {
  root.classList.add("gl"); root.dataset.gl = "1"; repaint(); lastPaint = ""; repaint();
  if (reduced) { frame(0); addEventListener("resize", () => frame(0)); }
  else {
    let on = true; new IntersectionObserver((es) => { on = es[0].isIntersecting; }).observe($("top"));
    gsap.ticker.add((time) => { if (on && !document.hidden) frame(time); });
    opening();
  }
} else { root.classList.add("nogl"); fallbackReader(); }
watch(); caseLine(); reveals();
addEventListener("load", () => ScrollTrigger.refresh());
window.__landing = { gl: !!three, state: S };
