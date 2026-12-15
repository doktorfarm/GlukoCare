// The page /jak-to-dziala: the story of the clinic ⇄ SOR system told as single screens, one idea per screen, before the
// working system (/przychodnia-sor) opens. Everything here is a drawing on fictional data: the page calls no server,
// stores nothing and sends nothing. The working system stays one tap away on every screen ("Pomiń").
// Screens: swipe, arrow keys, the buttons or the dots; #ekran-N opens screen N. Each screen plays a short sequence:
// every element with data-at="n" appears at tick n (one tick ≈ 1.1 s), then the sequence holds and starts again.
// Reduced motion: every screen shows its final state at once, without movement.
// The script avoids backticks and dollar-brace so it can live in this template literal unchanged.

export const STORY_SCRIPT_MARK = "<script>\n/* story */";

/** Screen titles in order, also used by the tests. */
export const STORY_SCREENS = Object.freeze([
  "Jak działa GlukoCare",
  "Czujnik na ramieniu",
  "Telefon przekazuje odczyt",
  "Świeży czy stary odczyt",
  "Rozpoznanie: hipo czy hiper",
  "Alarm trafia do ludzi",
  "Ratunek: gdzie jest glukagon",
  "Na mapie dzielnicy",
  "SOR ⇄ przychodnia",
  "Sieć opieki",
  "Wpis ręczny i wytyczne",
  "Teraz zobacz to na żywo",
]);

const S = STORY_SCREENS;

export const STORY_PAGE = String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>GlukoCare • Jak to działa</title>
<style>
:root{color-scheme:dark;--text:#f3f1ff;--muted:#b9b3d9;--edge:#a78bfa33;--k:#5eead4;--e:#fb7185;--ok:#86efac;--warn:#fde68a;--bad:#fca5a5;--accent:#a78bfa;--org:#fdba74;--blue:#93c5fd}
*{box-sizing:border-box}html,body{height:100%}html{background:#0b0a18}
body{margin:0;color:var(--text);font-family:system-ui,-apple-system,sans-serif;background:radial-gradient(ellipse at 15% -10%,#0f766e40,transparent 55%),radial-gradient(ellipse at 85% -10%,#be123c38,transparent 55%),#0b0a18;
 display:flex;flex-direction:column;min-height:100dvh;overflow:hidden}
a{color:#c4b5fd}button,.btn{font:inherit;font-weight:750;border:0;border-radius:14px;padding:12px 18px;min-height:48px;cursor:pointer;background:#7c4ddb;color:#fff;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:8px}
button.ghost,.btn.ghost{background:#ffffff12;color:var(--text);border:1px solid var(--edge)}button:disabled{opacity:.35;cursor:default}
button:focus-visible,a:focus-visible{outline:3px solid #e879f9;outline-offset:2px}
.top{display:flex;align-items:center;gap:10px;padding:max(10px,env(safe-area-inset-top)) 16px 6px}
.top .brand{font-weight:800;letter-spacing:-.01em;white-space:nowrap}.top .brand b{background:linear-gradient(90deg,var(--k),var(--accent),var(--e));-webkit-background-clip:text;background-clip:text;color:transparent}
.top .sp{flex:1}.top a{font-size:.875rem;font-weight:700;text-decoration:none;padding:8px 12px;border-radius:12px;border:1px solid var(--edge);white-space:nowrap}
.top a.enter{color:#fff;border:0;padding:10px 16px;background:linear-gradient(90deg,#0d9488,#7c3aed 55%,#e11d48);box-shadow:0 0 0 1px #ffffff33,0 6px 22px -6px #a78bfa;font-weight:800}.top a.enter .short{display:none}
@media(max-width:640px){.top a.enter .long{display:none}.top a.enter .short{display:inline}.top .brand{font-size:.875rem}}
.dots{display:flex;gap:6px;justify-content:center;padding:4px 16px 0}
.dots button{min-height:0;width:10px;height:10px;padding:0;border-radius:5px;background:#ffffff2a;transition:all .3s}
.dots button[aria-current="step"]{width:28px;background:var(--k)}.dots button[data-seen="1"]:not([aria-current]){background:#5eead477}
.deck{flex:1;position:relative;min-height:0;touch-action:pan-y}
.slide{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:8px 18px;opacity:0;visibility:hidden;transform:translateX(40px);transition:opacity .45s,transform .45s,visibility 0s .45s}
.slide[data-on="1"]{opacity:1;visibility:visible;transform:none;transition:opacity .45s,transform .45s}
.slide[data-dir="back"]{transform:translateX(-40px)}
.stage{width:100%;max-width:880px;flex:0 1 auto;min-height:0;display:flex;justify-content:center}
.stage svg{width:100%;height:auto;max-height:calc(100dvh - 330px);min-height:200px;display:block}
.txt{max-width:720px;text-align:center}
.kick{display:inline-block;font-size:.75rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--k);margin-bottom:6px}
.txt h2{margin:0 0 8px;font-size:clamp(1.45rem,4.6vw,2.3rem);line-height:1.15;letter-spacing:-.02em}
.txt p{margin:0;font-size:clamp(1rem,2.6vw,1.2rem);line-height:1.5;color:#e4e0fb}.txt p+p{margin-top:8px}
.txt .small{font-size:.875rem;color:var(--muted)}
.nav{display:flex;align-items:center;gap:12px;padding:8px 16px max(14px,env(safe-area-inset-bottom));max-width:880px;width:100%;margin:0 auto}
.nav .count{flex:1;white-space:nowrap;text-align:center;font-variant-numeric:tabular-nums;color:var(--muted);font-weight:700}
.nav #next{min-width:132px}
/* drawing */
svg text{font-family:system-ui,-apple-system,sans-serif}
.lbl{fill:var(--text);font-size:22px;font-weight:750;text-anchor:middle}.sub{fill:var(--muted);font-size:17px;text-anchor:middle}
.big{fill:var(--text);font-size:76px;font-weight:850;text-anchor:middle;font-variant-numeric:tabular-nums;letter-spacing:-2px}
.disc{fill:#16132b;stroke:#4c4672;stroke-width:3}.ic{fill:none;stroke:#d8d2f5;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.line{fill:none;stroke:#4c4672;stroke-width:4;stroke-linecap:round}
.flow{fill:none;stroke:var(--k);stroke-width:4;stroke-linecap:round;stroke-dasharray:4 14;animation:flow 1s linear infinite}
.flow.e{stroke:var(--e)}.flow.n{stroke:var(--accent)}.flow.o{stroke:var(--org)}
@keyframes flow{to{stroke-dashoffset:-36}}
[data-at]{opacity:0;transition:opacity .5s,transform .5s}[data-at][data-show="1"]{opacity:1}
.arm{fill:#3b2f5c}.skin{fill:#c9a98f}.sen{fill:#eef0f4;stroke:#0b0a18;stroke-width:4}.sen2{fill:none;stroke:#94a3b8;stroke-width:3}
.wave{fill:none;stroke:var(--k);stroke-width:4;stroke-linecap:round;animation:wave 1.6s infinite;opacity:0}.wave.w2{animation-delay:.25s}.wave.w3{animation-delay:.5s}
@keyframes wave{0%{opacity:0}30%{opacity:1}100%{opacity:0}}
.phone{fill:#0b0a18;stroke:#b9b3d9;stroke-width:4}.scr{fill:#16132b}
.pk{fill:var(--k);filter:drop-shadow(0 0 6px #5eead4)}.pk.m1{animation:pk 2.2s linear infinite}.pk.m2{animation:pk 2.2s linear infinite .73s}.pk.m3{animation:pk 2.2s linear infinite 1.46s}
@keyframes pk{from{transform:translateX(0);opacity:0}10%{opacity:1}90%{opacity:1}to{transform:translateX(200px);opacity:0}}
.card{fill:#16132bdd;stroke:#4c4672;stroke-width:2.5}.card.good{stroke:var(--ok);fill:#14532d55}.card.old{stroke:var(--warn);fill:#42200655}.card.bad{stroke:var(--bad);fill:#7f1d1d55}
.strike{stroke:var(--bad);stroke-width:4;stroke-linecap:round}
.zone text{font-size:17px;text-anchor:middle;font-weight:700}
.needle{transition:transform 1s cubic-bezier(.4,1.3,.5,1)}
.st{fill:#16132b;stroke:#4c4672;stroke-width:2.5}.st[data-show="1"]{stroke-width:3}
.ring{fill:none;stroke:var(--bad);stroke-width:4;animation:ring 1.4s infinite;transform-box:fill-box;transform-origin:center}
@keyframes ring{from{transform:scale(1);opacity:1}to{transform:scale(2.6);opacity:0}}
.m-park{fill:#14532d;opacity:.55}.m-blk{fill:#2a2550;opacity:.85}.m-av{stroke:#4c4672;stroke-width:16;stroke-linecap:round;fill:none}.m-st{stroke:#3a3560;stroke-width:7;stroke-linecap:round;fill:none}
.m-rail{stroke:#6b6497;stroke-width:4;stroke-dasharray:16 9;fill:none}.m-lbl{fill:#8c86b3;font-size:20px;font-style:italic}
.pl circle{stroke:#0b0a18;stroke-width:3}.pl text{fill:var(--text);font-size:22px;font-weight:750;text-anchor:middle;paint-order:stroke;stroke:#0e0c1f;stroke-width:6px}
.route{fill:none;stroke:#fdba74aa;stroke-width:6;stroke-dasharray:2 12;stroke-linecap:round}
.veh{transition:transform 1.05s linear}
.tick{fill:none;stroke:var(--ok);stroke-width:5;stroke-linecap:round;stroke-linejoin:round}
.cross{fill:none;stroke:var(--bad);stroke-width:5;stroke-linecap:round}
@media(min-width:900px){.stage svg{max-height:calc(100dvh - 300px)}}
@media(max-width:600px){.slide{padding:4px 6px;gap:8px}.stage svg{max-height:none}.txt{padding:0 8px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}.wave{opacity:.8}.pk{display:none}}
</style></head>
<body>
<div class="top"><span class="brand">GlukoCare · <b>Jak to działa</b></span><span class="sp"></span><a href="/przychodnia-sor" id="skip" class="enter"><span class="long">Wejdź do systemu i zobacz, co się dzieje pod spodem</span><span class="short">Wejdź do systemu</span> ▶</a></div>
<nav class="dots" id="dots" aria-label="Ekrany"></nav>
<main class="deck" id="deck" aria-roledescription="pokaz slajdów" aria-label="Jak działa GlukoCare, ekran po ekranie">

<section class="slide" aria-roledescription="ekran" aria-label="${S[0]}" data-ticks="7">
<div class="stage"><svg viewBox="0 0 640 300" role="img" aria-label="Sześć kroków: czujnik, telefon, system, rozpoznanie, SOR i przychodnia, sieć opieki">
<path class="line" d="M60 120 H580"/><path class="flow" d="M60 120 H580"/>
<g class="pop" data-at="1" transform="translate(60 120)"><circle class="disc" r="34" style="stroke:var(--k)"/><circle r="15" fill="#eef0f4" stroke="#0b0a18" stroke-width="3"/><text class="sub" y="64">czujnik</text></g>
<g class="pop" data-at="2" transform="translate(164 120)"><circle class="disc" r="34" style="stroke:var(--k)"/><rect x="-11" y="-18" width="22" height="36" rx="4" fill="none" stroke="#d8d2f5" stroke-width="2.5"/><text class="sub" y="64">telefon</text></g>
<g class="pop" data-at="3" transform="translate(268 120)"><circle class="disc" r="34" style="stroke:var(--accent)"/><path class="ic" transform="scale(1.6) translate(-12 -12)" d="M12 2l8.7 5v10L12 22l-8.7-5V7z M6 12h3l2-4 3 8 2-4h2"/><text class="sub" y="64">system</text></g>
<g class="pop" data-at="4" transform="translate(372 120)"><circle class="disc" r="34" style="stroke:var(--bad)"/><text y="9" text-anchor="middle" font-size="26" font-weight="800" fill="#fca5a5">!</text><text class="sub" y="64">rozpoznanie</text></g>
<g class="pop" data-at="5" transform="translate(476 120)"><circle class="disc" r="34" style="stroke:var(--e)"/><path class="ic" transform="scale(1.5) translate(-12 -12)" d="M4 21V8l8-5 8 5v13H4z M12 6.5v6 M9 9.5h6"/><text class="sub" y="64">SOR</text></g>
<g class="pop" data-at="6" transform="translate(580 120)"><circle class="disc" r="34" style="stroke:var(--accent)"/><path class="ic" transform="scale(1.5) translate(-12 -12)" d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M2 21c0-4 3-6 6-6s6 2 6 6 M16 11a3 3 0 1 0 0-6 M18 15c2 1 4 3 4 6"/><text class="sub" y="64">sieć opieki</text></g>
<text class="sub" x="320" y="262" data-at="6">fikcyjny pacjent · fikcyjna dzielnica · nic nie wychodzi poza pokaz</text>
</svg></div>
<div class="txt"><span class="kick">10 kroków · jeden ekran na krok</span><h2>${S[0]}</h2><p>Od czujnika na ramieniu dziecka do pomocy na SOR i powrotu do domu z planem. Jeden ekran, jedna myśl.</p><p class="small">Przesuń palcem, użyj strzałek albo przycisku „Dalej”. Działający system czeka na końcu.</p></div>
</section>

<section class="slide" aria-roledescription="ekran" aria-label="${S[1]}" data-ticks="10" data-trace="1">
<div class="stage"><svg viewBox="0 0 640 330" role="img" aria-label="Czujnik na ramieniu wysyła odczyty glukozy">
<g transform="translate(205 175) scale(.95)"><path class="arm" d="M-190 -62 C-90 -84 70 -84 160 -54 C176 -46 176 46 160 54 C70 84 -90 84 -190 62 Z"/><path class="skin" d="M-182 -50 C-90 -70 64 -70 150 -44 C162 -38 162 38 150 44 C64 70 -90 70 -182 50 Z" opacity=".92"/>
<circle class="sen" r="50"/><circle class="sen2" r="33"/><circle r="9" fill="#64748b"/>
<path class="wave" d="M66 -26 a40 40 0 0 1 0 52"/><path class="wave w2" d="M84 -42 a62 62 0 0 1 0 84"/><path class="wave w3" d="M102 -58 a84 84 0 0 1 0 116"/></g>
<text class="big" x="500" y="150" id="s1v">112</text><text class="sub" x="500" y="182">mg/dl</text><text class="lbl" x="500" y="222" id="s1t" style="fill:var(--ok)">w zakresie</text>
<polyline id="s1line" fill="none" stroke="#f3f1ff" stroke-width="3.5" stroke-linejoin="round" points=""/>
<text class="sub" x="200" y="316">czujnik CGM, odczyt co 5 minut</text>
</svg></div>
<div class="txt"><span class="kick">Krok 1 · czujnik</span><h2>${S[1]}</h2><p>Mały czujnik pod skórą mierzy glukozę co 5 minut, dzień i noc. W pokazie czas jest przyspieszony, a odczyty są fikcyjne.</p></div>
</section>

<section class="slide" aria-roledescription="ekran" aria-label="${S[2]}" data-ticks="6">
<div class="stage"><svg viewBox="0 0 640 340" role="img" aria-label="Odczyt leci z czujnika do telefonu, a z telefonu do systemu">
<g transform="translate(90 160)"><circle class="sen" r="44"/><circle class="sen2" r="29"/><circle r="8" fill="#64748b"/><text class="sub" y="78">czujnik</text></g>
<path class="line" d="M140 160 H330"/><circle class="pk m1" cx="140" cy="160" r="9"/><circle class="pk m2" cx="140" cy="160" r="9"/><circle class="pk m3" cx="140" cy="160" r="9"/>
<g transform="translate(410 160)"><rect class="phone" x="-70" y="-130" width="140" height="260" rx="20"/><rect class="scr" x="-58" y="-110" width="116" height="214" rx="10"/>
<text x="0" y="-62" text-anchor="middle" font-size="15" fill="#b9b3d9">GlukoCare</text>
<text x="0" y="-4" text-anchor="middle" font-size="54" font-weight="850" fill="#f3f1ff">48</text><text x="0" y="20" text-anchor="middle" font-size="15" fill="#b9b3d9">mg/dl ↓</text>
<text x="0" y="58" text-anchor="middle" font-size="16" font-weight="700" fill="#86efac" data-at="2">✓ 1 min temu</text>
<text x="0" y="84" text-anchor="middle" font-size="14" fill="#b9b3d9" data-at="3">wysyła dalej</text></g>
<path class="line" d="M490 160 H600" data-at="3"/><path class="flow" d="M490 160 H600" data-at="3"/>
<g data-at="4" class="pop" transform="translate(610 160)"><circle class="disc" r="26" style="stroke:var(--accent)"/><path class="ic" transform="translate(-12 -12)" d="M12 2l8.7 5v10L12 22l-8.7-5V7z M6 12h3l2-4 3 8 2-4h2"/></g>
</svg></div>
<div class="txt"><span class="kick">Krok 2 · telefon</span><h2>${S[2]}</h2><p>Telefon dziecka odbiera odczyt z czujnika i od razu przekazuje go do systemu poradni. Każdy odczyt ma swoją godzinę.</p></div>
</section>

<section class="slide" aria-roledescription="ekran" aria-label="${S[3]}" data-ticks="6">
<div class="stage"><svg viewBox="0 0 640 360" role="img" aria-label="Świeży odczyt sprzed 2 minut i stary odczyt sprzed 40 minut">
<g data-at="1" class="pop"><rect class="card good" x="20" y="20" width="285" height="210" rx="22"/>
<text class="lbl" x="162" y="62" style="fill:var(--ok)">ŚWIEŻY</text><text x="162" y="130" text-anchor="middle" font-size="62" font-weight="850" fill="#f3f1ff">48</text>
<text class="sub" x="162" y="162">mg/dl · 2 min temu</text><text class="lbl" x="162" y="205" style="font-size:18px">system ocenia i działa</text></g>
<g data-at="2" class="pop"><rect class="card old" x="335" y="20" width="285" height="210" rx="22"/>
<text class="lbl" x="477" y="62" style="fill:var(--warn)">STARY</text><text x="477" y="130" text-anchor="middle" font-size="62" font-weight="850" fill="#8f89b3">48</text>
<line class="strike" x1="420" y1="112" x2="534" y2="112"/>
<text class="sub" x="477" y="162">mg/dl · 40 min temu</text><text class="lbl" x="477" y="205" style="font-size:18px">„sprawdź glukometrem”</text></g>
<g data-at="4"><rect class="card" x="20" y="256" width="600" height="86" rx="20"/>
<text class="lbl" x="320" y="292" style="font-size:19px">Serwer chwilowo nie odpowiada ≠ czujnik zgubił sygnał</text>
<text class="sub" x="320" y="322" style="font-size:16px">telefon trzyma ostatni odczyt i mówi, czego brakuje</text></g>
</svg></div>
<div class="txt"><span class="kick">Krok 3 · świeżość danych</span><h2>${S[3]}</h2><p>System zawsze pokazuje, jak stary jest odczyt. Stary odczyt nie udaje świeżego: jest przekreślony i prosi o pomiar glukometrem.</p><p class="small">Granice czasu w pokazie są parametrami demonstracji, nie zasadą kliniczną.</p></div>
</section>

<section class="slide" aria-roledescription="ekran" aria-label="${S[4]}" data-ticks="7" data-gauge="1">
<div class="stage"><svg viewBox="0 0 640 330" role="img" aria-label="Skala glukozy z progami 54, 70, 180 i 250 mg/dl; wskazówka na 48 mg/dl">
<g class="zone">
<rect x="20" y="130" width="62" height="56" rx="10" fill="#be123c"/><text x="51" y="240" fill="#fca5a5">&lt;54</text><text x="51" y="116" fill="#fca5a5">hipo 2</text>
<rect x="86" y="130" width="52" height="56" fill="#fb7185"/><text x="112" y="240" fill="#fecdd3">54–69</text><text x="112" y="116" fill="#fecdd3">hipo 1</text>
<rect x="142" y="130" width="293" height="56" fill="#22c55e"/><text x="288" y="240" fill="#bbf7d0">70–180</text><text x="288" y="116" fill="#bbf7d0">zakres docelowy</text>
<rect x="439" y="130" width="90" height="56" fill="#fbbf24"/><text x="484" y="240" fill="#fde68a">181–250</text><text x="484" y="116" fill="#fde68a">hiper 1</text>
<rect x="533" y="130" width="87" height="56" rx="10" fill="#f97316"/><text x="576" y="240" fill="#fed7aa">&gt;250</text><text x="576" y="116" fill="#fed7aa">hiper 2</text></g>
<g class="needle" id="needle" style="transform:translateX(229px)"><line x1="28" y1="124" x2="28" y2="192" stroke="#f3f1ff" stroke-width="5"/><path d="M28 192 l-13 22 h26 z" fill="#f3f1ff"/></g>
<text class="lbl" x="320" y="58" id="gText" style="font-size:30px">112 mg/dl · w zakresie</text>
<g data-at="5"><rect class="card bad" x="120" y="258" width="400" height="64" rx="18"/><text class="lbl" x="320" y="299" style="fill:#fecaca;font-size:24px">Hipoglikemia, poziom 2</text></g>
</svg></div>
<div class="txt"><span class="kick">Krok 4 · rozpoznanie</span><h2>${S[4]}</h2><p>System porównuje odczyt z progami konsensusu ATTD 2019: poniżej 70 to hipoglikemia, powyżej 180 hiperglikemia. Pokazuje, który próg przekroczono.</p><p class="small">To podpowiedź, nie rozpoznanie lekarza. Poziomu 3 (potrzebna pomoc innej osoby) ani kwasicy czujnik nie rozpozna: ocenia je człowiek.</p></div>
</section>

<section class="slide" aria-roledescription="ekran" aria-label="${S[5]}" data-ticks="9">
<div class="stage"><svg viewBox="0 0 640 360" role="img" aria-label="Alarm do opiekuna A: dostarczony, ale nieprzejęty; system przekazuje go opiekunowi B, który go przejmuje">
<g transform="translate(70 180)"><circle class="disc" r="44" style="stroke:var(--bad)"/><circle class="ring" r="44"/><text y="12" text-anchor="middle" font-size="34" font-weight="850" fill="#fca5a5">!</text><text class="sub" y="74">alarm</text></g>
<path class="line" d="M118 150 C200 80 260 70 330 70"/><path class="flow e" d="M118 150 C200 80 260 70 330 70" data-at="1"/>
<g transform="translate(372 70)"><circle class="disc" r="36"/><text y="9" text-anchor="middle" font-size="26" font-weight="850" fill="#f3f1ff">A</text></g>
<g data-at="1"><rect class="st" x="420" y="38" width="200" height="30" rx="15" style="stroke:var(--warn)"/><text x="520" y="59" text-anchor="middle" font-size="16" font-weight="700" fill="#fde68a">dostarczono</text></g>
<g data-at="3"><rect class="st" x="420" y="74" width="200" height="30" rx="15" style="stroke:var(--bad)"/><text x="520" y="95" text-anchor="middle" font-size="16" font-weight="700" fill="#fca5a5">brak przejęcia</text></g>
<path class="line" d="M118 210 C200 280 260 290 330 290" data-at="4"/><path class="flow e" d="M118 210 C200 280 260 290 330 290" data-at="4"/>
<g transform="translate(372 290)" data-at="4"><circle class="disc" r="36"/><text y="9" text-anchor="middle" font-size="26" font-weight="850" fill="#f3f1ff">B</text></g>
<g data-at="5"><rect class="st" x="420" y="258" width="200" height="30" rx="15" style="stroke:var(--warn)"/><text x="520" y="279" text-anchor="middle" font-size="16" font-weight="700" fill="#fde68a">dostarczono</text></g>
<g data-at="6"><rect class="st" x="420" y="294" width="200" height="30" rx="15" style="stroke:var(--ok);fill:#14532d"/><text x="520" y="315" text-anchor="middle" font-size="16" font-weight="800" fill="#bbf7d0">✓ przejęte przez B</text></g>
<text class="sub" x="372" y="190" data-at="7">spóźniona odpowiedź A nie zabiera sprawy B</text>
</svg></div>
<div class="txt"><span class="kick">Krok 5 · ludzie</span><h2>${S[5]}</h2><p>Liczy się przejęcie alarmu, nie samo dostarczenie. Gdy opiekun A nie przejmie, system idzie dalej: do B, potem do fikcyjnego dyżuru.</p><p class="small">Dostarczono, odczytano, przejęto i kontakt to cztery różne rzeczy. Bez wyniku sprawa zostaje otwarta.</p></div>
</section>

<section class="slide" aria-roledescription="ekran" aria-label="${S[6]}" data-ticks="8">
<div class="stage"><svg viewBox="0 0 640 360" role="img" aria-label="Glukagon w szkole jest przeterminowany; najbliższy ważny jest w torbie zespołu opiekunów; w domu też jest ważny">
<g transform="translate(110 120)"><circle class="disc" r="40"/><text y="8" text-anchor="middle" font-size="22" font-weight="800" fill="#f3f1ff">S</text><text class="sub" y="66">szkoła: gabinet</text>
<circle class="ring" r="40" data-at="1"/></g>
<g data-at="2" class="pop"><rect class="card bad" x="30" y="200" width="160" height="104" rx="18"/><text x="110" y="238" text-anchor="middle" font-size="26" font-weight="850" fill="#fca5a5">G ✕</text><text x="110" y="266" text-anchor="middle" font-size="16" font-weight="700" fill="#fecaca">przeterminowany</text><text class="sub" x="110" y="290" style="font-size:14px">6 dni po terminie</text></g>
<g transform="translate(330 120)"><circle class="disc" r="40" style="stroke:var(--blue)"/><path class="ic" transform="scale(1.4) translate(-12 -12)" d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M2 21c0-4 3-6 6-6s6 2 6 6 M16 11a3 3 0 1 0 0-6 M18 15c2 1 4 3 4 6"/><text class="sub" y="66">zespół: szkoła</text></g>
<g data-at="3" class="pop"><rect class="card old" x="250" y="200" width="160" height="104" rx="18" style="stroke:var(--ok)"/><text x="330" y="238" text-anchor="middle" font-size="26" font-weight="850" fill="#86efac">G ✓</text><text x="330" y="266" text-anchor="middle" font-size="16" font-weight="700" fill="#bbf7d0">ważny</text><text class="sub" x="330" y="290" style="font-size:14px" fill="#fde68a">termin za 18 dni</text></g>
<g transform="translate(540 120)"><circle class="disc" r="40"/><path class="ic" transform="scale(1.4) translate(-12 -12)" d="M3 11l9-8 9 8 M5 10v11h14V10 M10 21v-6h4v6"/><text class="sub" y="66">dom</text></g>
<g data-at="3" class="pop"><rect class="card good" x="460" y="200" width="160" height="104" rx="18"/><text x="540" y="238" text-anchor="middle" font-size="26" font-weight="850" fill="#86efac">G ✓</text><text x="540" y="266" text-anchor="middle" font-size="16" font-weight="700" fill="#bbf7d0">ważny</text><text class="sub" x="540" y="290" style="font-size:14px">insulina w lodówce</text></g>
<path class="line" d="M154 110 H284" data-at="4"/><path class="flow" d="M154 110 H284" data-at="4"/><text x="220" y="94" text-anchor="middle" font-size="16" font-weight="800" fill="#86efac" data-at="4">najbliższy ważny</text>
<g data-at="6"><rect class="card" x="120" y="318" width="400" height="38" rx="14" style="stroke:var(--warn)"/><text x="320" y="343" text-anchor="middle" font-size="16" font-weight="800" fill="#fde68a">zadanie: wymień glukagon w szkole · bez dawek</text></g>
</svg></div>
<div class="txt"><span class="kick">Krok 6 · ratunek</span><h2>${S[6]}</h2><p>Przy ciężkiej hipoglikemii glukagon powinien być pod ręką w domu i w szkole. System wie, gdzie leży, i pilnuje dat ważności: przeterminowany nie jest podpowiadany, a najbliższy ważny tak.</p><p class="small">System nie podaje dawek. Kto i jak podaje lek, wynika z planu opieki dziecka ustalonego z zespołem diabetologicznym. Daty są fikcyjne.</p></div>
</section>

<section class="slide" aria-roledescription="ekran" aria-label="${S[7]}" data-ticks="9" data-route="1">
<div class="stage"><svg viewBox="0 0 1000 620" role="img" aria-label="Schemat dzielnicy wzorowany na Wrzeszczu: karetka jedzie ze stacji do szkoły i na SOR">
<rect width="1000" height="620" rx="24" fill="#0e0c1f"/>
<path class="m-park" d="M20 300 L150 260 L260 330 L250 470 L120 560 L20 540 Z"/><path class="m-blk" d="M150 170 L330 150 L345 240 L170 270 Z"/><path class="m-blk" d="M380 120 L560 95 L575 175 L395 205 Z"/><path class="m-blk" d="M600 300 L760 280 L775 345 L615 365 Z"/><path class="m-blk" d="M330 420 L520 400 L530 470 L345 495 Z"/>
<path class="m-av" d="M30 120 L980 510"/><path class="m-st" d="M300 140 L470 190 L640 140 L820 180"/><path class="m-st" d="M640 140 L650 380"/><path class="m-st" d="M820 180 L880 445"/><path class="m-st" d="M250 207 L240 290"/><path class="m-st" d="M520 318 L470 190 L445 60"/>
<path class="m-rail" d="M30 200 L980 590"/><text class="m-lbl" x="90" y="420">park</text><text class="m-lbl" x="700" y="560">linia SKM</text>
<path class="route" d="M880 445 L820 180 L640 140 L470 190 L640 140 L820 180" data-at="2"/>
<g class="pl"><circle cx="470" cy="190" r="16" fill="#f3f1ff"/><text x="470" y="236">Szkoła</text></g>
<g class="pl"><circle cx="820" cy="180" r="18" fill="#fb7185"/><text x="820" y="140">SOR</text></g>
<g class="pl"><circle cx="880" cy="445" r="16" fill="#fdba74"/><text x="880" y="488">Stacja ZRM</text></g>
<g class="pl"><circle cx="650" cy="380" r="18" fill="#5eead4"/><text x="650" y="424">Poradnia</text></g>
<g class="pl"><circle cx="240" cy="290" r="14" fill="#f3f1ff"/><text x="240" y="330">Dom</text></g>
<g data-at="1"><circle cx="470" cy="190" r="16" class="ring"/></g>
<path class="flow" d="M650 380 L820 180" data-at="4"/><text x="760" y="300" font-size="20" font-weight="700" fill="#5eead4" data-at="4">zapowiedź do SOR</text>
<g class="veh" id="veh" style="transform:translate(880px,445px)"><rect x="-26" y="-16" width="52" height="32" rx="8" fill="#fdba74" stroke="#0b0a18" stroke-width="3"/><text y="7" text-anchor="middle" font-size="16" font-weight="850" fill="#0b0a18">ZRM</text></g>
</svg></div>
<div class="txt"><span class="kick">Krok 7 · w terenie</span><h2>${S[7]}</h2><p>Dziecko jest w szkole. Karetkę wysyła dyspozytor (to jego decyzja, poza systemem). Poradnia od razu wysyła do SOR zapowiedź, więc SOR wie, kto jedzie.</p><p class="small">Schemat wzorowany na Wrzeszczu. Placówki i przejazd są fikcyjne, bez GPS i adresów.</p></div>
</section>

<section class="slide" aria-roledescription="ekran" aria-label="${S[8]}" data-ticks="8">
<div class="stage"><svg viewBox="0 0 640 340" role="img" aria-label="Przychodnia wysyła do SOR informacje o pacjencie, SOR odsyła kartę wypisu i plan">
<g transform="translate(110 170)"><circle class="disc" r="66" style="stroke:var(--k);fill:#0f3d3a"/><path class="ic" transform="scale(2.4) translate(-12 -12)" d="M6 3v6a4 4 0 0 0 8 0V3 M10 13v3a5 5 0 0 0 10 0v-2 M20 12a2 2 0 1 0 0 .01"/><text class="lbl" y="100">Przychodnia</text></g>
<g transform="translate(530 170)"><circle class="disc" r="66" style="stroke:var(--e);fill:#4c0519"/><path class="ic" transform="scale(2.4) translate(-12 -12)" d="M4 21V8l8-5 8 5v13H4z M10 21v-5h4v5 M12 6.5v6 M9 9.5h6"/><text class="lbl" y="100">SOR</text></g>
<path class="line" d="M190 130 H450"/><path class="flow" d="M190 130 H450" data-at="1"/>
<text x="320" y="112" text-anchor="middle" font-size="17" font-weight="700" fill="#5eead4" data-at="1">kim jest pacjent · co pokazał czujnik</text>
<path class="line" d="M450 210 H190"/><path class="flow e" d="M450 210 H190" data-at="4"/>
<text x="320" y="244" text-anchor="middle" font-size="17" font-weight="700" fill="#fda4af" data-at="4">co zrobiono · karta wypisu · plan</text>
<g data-at="6" class="pop"><rect class="card good" x="200" y="282" width="240" height="48" rx="16"/><text class="lbl" x="320" y="314" style="font-size:19px;fill:#bbf7d0">jeden cel: dom z planem</text></g>
</svg></div>
<div class="txt"><span class="kick">Krok 8 · dwa systemy</span><h2>${S[8]}</h2><p>Przychodnia i SOR to dwa osobne systemy. Każdy widzi tylko swoje dane i to, co do niego dotarło. Łączy je jeden cel: bezpieczny powrót dziecka do domu z planem.</p></div>
</section>

<section class="slide" aria-roledescription="ekran" aria-label="${S[9]}" data-ticks="9">
<div class="stage"><svg viewBox="0 0 640 360" role="img" aria-label="Przychodnia w środku, wokół punkt POZ, zespół opiekunów, wolontariusz i nadzór; jedno zadanie po terminie przekazuje nadzór">
<circle cx="320" cy="180" r="140" fill="none" stroke="#a78bfa40" stroke-width="2" stroke-dasharray="4 7"/>
<path class="line" d="M320 180 L320 48"/><path class="line" d="M320 180 L452 180"/><path class="line" d="M320 180 L320 312"/><path class="line" d="M320 180 L188 180"/>
<path class="flow n" d="M320 180 L320 48" data-at="1"/><path class="flow n" d="M320 180 L452 180" data-at="2"/><path class="flow n" d="M320 180 L320 312" data-at="3"/>
<g transform="translate(320 180)"><circle class="disc" r="46" style="stroke:var(--k);fill:#0f3d3a"/><text y="7" text-anchor="middle" font-size="17" font-weight="800" fill="#ccfbf1">poradnia</text></g>
<g transform="translate(320 48)"><circle class="disc" r="32"/><text y="6" text-anchor="middle" font-size="16" font-weight="800" fill="#f3f1ff">POZ</text><text class="sub" x="100" y="6" style="text-anchor:start;font-size:15px">wizyta kontrolna</text>
<g data-at="4"><circle r="32" fill="none" stroke="#fca5a5" stroke-width="5"/><text x="100" y="28" font-size="15" font-weight="700" fill="#fca5a5">po terminie</text></g>
<g data-at="7"><circle r="32" fill="none" stroke="#86efac" stroke-width="5"/><text x="100" y="50" font-size="15" font-weight="700" fill="#86efac">✓ wykonano po przekazaniu</text></g></g>
<g transform="translate(452 180)"><circle class="disc" r="32"/><path class="ic" transform="scale(1.3) translate(-12 -12)" d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M2 21c0-4 3-6 6-6s6 2 6 6 M16 11a3 3 0 1 0 0-6 M18 15c2 1 4 3 4 6"/><text class="sub" y="56">zespół opiekunów</text>
<g data-at="5"><circle r="32" fill="none" stroke="#86efac" stroke-width="5"/></g></g>
<g transform="translate(320 312)"><circle class="disc" r="32"/><path class="ic" transform="scale(1.3) translate(-12 -12)" d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/><text class="sub" x="48" y="6" style="text-anchor:start;font-size:15px">wolontariusz</text><text class="sub" x="48" y="26" style="text-anchor:start;font-size:13px">bez danych medycznych</text>
<g data-at="6"><circle r="32" fill="none" stroke="#86efac" stroke-width="5"/></g></g>
<g transform="translate(188 180)"><circle class="disc" r="32" style="stroke:var(--org)"/><text y="6" text-anchor="middle" font-size="15" font-weight="800" fill="#fdba74">nadzór</text>
<g data-at="5"><path class="flow o" d="M20 -26 L110 -118"/><text x="-40" y="-50" text-anchor="end" font-size="15" font-weight="700" fill="#fdba74">przekazuje dalej</text></g></g>
<g data-at="8" class="pop"><rect class="card good" x="10" y="10" width="210" height="46" rx="16"/><text x="115" y="39" text-anchor="middle" font-size="16" font-weight="800" fill="#bbf7d0">potwierdzone → zamknij</text></g>
</svg></div>
<div class="txt"><span class="kick">Krok 9 · po powrocie</span><h2>${S[9]}</h2><p>Poradnia rozsyła zadania: punkt POZ, zespół opiekunów, wolontariusz. Gdy coś utknie, nadzór przekazuje je dalej.</p><p class="small">Sprawa zamyka się dopiero po potwierdzeniu wykonania. Kontakt z rodziną nie jest dowodem udzielenia pomocy.</p></div>
</section>

<section class="slide" aria-roledescription="ekran" aria-label="${S[10]}" data-ticks="7">
<div class="stage"><svg viewBox="0 0 640 340" role="img" aria-label="Wpis z glukometru 48 mg/dl, system porównuje z progiem i pokazuje źródło; bez dawek insuliny">
<g transform="translate(120 170)"><rect x="-70" y="-110" width="140" height="210" rx="26" fill="#1e1b4b" stroke="#b9b3d9" stroke-width="4"/><rect x="-50" y="-88" width="100" height="70" rx="8" fill="#0b0a18"/>
<text y="-38" text-anchor="middle" font-size="40" font-weight="850" fill="#f3f1ff">48</text><circle cy="30" r="18" fill="#7c4ddb"/><path d="M-8 90 h16 v40 h-16 z" fill="#eef0f4"/><text class="sub" y="160" style="font-size:16px">glukometr</text></g>
<path class="line" d="M210 120 H300"/><path class="flow" d="M210 120 H300" data-at="1"/>
<g data-at="2" class="pop"><rect class="card bad" x="310" y="40" width="310" height="104" rx="18"/><text class="lbl" x="465" y="80" style="fill:#fecaca">&lt; 54 mg/dl: poziom 2</text><text class="sub" x="465" y="112">pomiar bieżący · zapisano godzinę</text></g>
<g data-at="3" class="pop"><rect class="card" x="310" y="160" width="310" height="64" rx="18"/><text x="465" y="198" text-anchor="middle" font-size="17" font-weight="700" fill="#c4b5fd">źródło: konsensus ATTD 2019</text></g>
<g data-at="4" class="pop"><rect class="card" x="310" y="240" width="310" height="80" rx="18" style="stroke:var(--warn)"/><text x="465" y="274" text-anchor="middle" font-size="17" font-weight="800" fill="#fde68a">bez dawek insuliny</text><text class="sub" x="465" y="302" style="font-size:15px">dawkę ustala zespół z rodziną</text></g>
</svg></div>
<div class="txt"><span class="kick">Krok 10 · wiedza</span><h2>${S[10]}</h2><p>Lekarz, pielęgniarka albo rodzic może wpisać pomiar z glukometru, wyniki do rozpoznania albo posiłek. System porównuje je z progami i kryteriami wytycznych i zawsze pokazuje źródło.</p></div>
</section>

<section class="slide" aria-roledescription="ekran" aria-label="${S[11]}" data-ticks="3">
<div class="stage" style="max-width:720px"><div style="display:grid;gap:12px;width:100%">
<a class="btn" id="goLive" href="/przychodnia-sor?start=1">▶ Odtwórz cały przebieg w działającym systemie</a>
<a class="btn ghost" id="goStep" href="/przychodnia-sor?start=1&amp;tempo=krok">Krok po kroku, z objaśnieniem przy każdym ruchu</a>
<a class="btn ghost" id="goSystem" href="/przychodnia-sor">Wejdź do systemu i zobacz, co się dzieje pod spodem</a>
<button class="ghost" id="again" type="button">↺ Obejrzyj opowieść od początku</button>
</div></div>
<div class="txt"><span class="kick">Koniec opowieści</span><h2>${S[11]}</h2><p>Teraz to samo dzieje się naprawdę: poradnia i SOR pracują w osobnych oknach, a każdy przycisk idzie przez serwer pokazu. Dalej wszystko na danych fikcyjnych.</p><p class="small"><a href="/" id="back">Wróć do widoków alertu (pacjent, A, B, dyżur)</a></p></div>
</section>
</main>
<div class="nav"><button class="ghost" id="prev" type="button" aria-label="Poprzedni ekran">◀ Wstecz</button><span class="count" id="count" aria-live="polite"></span><button id="next" type="button">Dalej ▶</button></div>
<script>
/* story */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var slides=[].slice.call(document.querySelectorAll(".slide")),n=slides.length,cur=-1,tick=0,timer=null,seen={};
var reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
var TRACE=[112,106,99,91,83,75,67,60,54,50,48];
var ROUTE=[[880,445],[820,180],[640,140],[470,190],[470,190],[640,140],[820,180],[820,180]];
function kind(v){return v<54?["hipoglikemia 2","#fca5a5"]:v<70?["hipoglikemia 1","#fda4af"]:v<=180?["w zakresie","#86efac"]:v<=250?["hiperglikemia 1","#fde68a"]:["hiperglikemia 2","#fdba74"];}
function gx(v){var pts=[[30,20],[54,82],[70,140],[180,437],[250,531],[330,620]];for(var i=1;i<pts.length;i++)if(v<=pts[i][0]){var a=pts[i-1],b=pts[i];return a[1]+(v-a[0])/(b[0]-a[0])*(b[1]-a[1]);}return 620;}
var dots=$("dots");
slides.forEach(function(s,i){var b=document.createElement("button");b.type="button";b.setAttribute("aria-label","Ekran "+(i+1)+": "+s.getAttribute("aria-label"));b.onclick=function(){go(i);};dots.append(b);});
function paint(){var s=slides[cur];if(!s)return;var max=+s.dataset.ticks||0,t=Math.min(tick,max);
 [].forEach.call(s.querySelectorAll("[data-at]"),function(e){e.dataset.show=(+e.dataset.at<=t)?"1":"0";});
 if(s.dataset.trace){var k=Math.min(t,TRACE.length-1),v=TRACE[k],kd=kind(v);$("s1v").textContent=String(v);$("s1t").textContent=kd[0];$("s1t").style.fill=kd[1];
  var pts=[];for(var i=0;i<=k;i++)pts.push((410+i*18)+","+(310-(TRACE[i]-40)*0.8));$("s1line").setAttribute("points",pts.join(" "));}
 if(s.dataset.gauge){var gv=t<1?112:TRACE[Math.min(TRACE.length-1,Math.round((t-1)/3*(TRACE.length-1)))];var gk=kind(gv);
  $("needle").style.transform="translateX("+(gx(gv)-28)+"px)";$("gText").textContent=gv+" mg/dl · "+gk[0];$("gText").style.fill=gk[1];}
 if(s.dataset.route){var r=ROUTE[Math.max(0,Math.min(ROUTE.length-1,t-1))];$("veh").style.transform="translate("+r[0]+"px,"+r[1]+"px)";}}
function run(){clearInterval(timer);timer=null;var s=slides[cur],max=+s.dataset.ticks||0;
 if(reduced){tick=max;paint();return;}
 tick=0;paint();timer=setInterval(function(){tick++;if(tick>max+3)tick=0;paint();},1100);}
function go(i,from){if(i<0||i>=n||i===cur)return;cur=i;seen[i]=1;
 slides.forEach(function(s,j){s.dataset.on=j===i?"1":"0";s.dataset.dir=(j<i)?"back":"";s.setAttribute("aria-hidden",j===i?"false":"true");if("inert" in s)s.inert=j!==i;});
 [].forEach.call(dots.children,function(b,j){if(j===i)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current");b.dataset.seen=seen[j]?"1":"0";});
 $("count").textContent=(i+1)+" / "+n;$("prev").disabled=i===0;$("next").textContent=i===n-1?"Otwórz system ▶":"Dalej ▶";$("next").dataset.last=i===n-1?"1":"0";
 if(from!=="hash"&&history.replaceState)history.replaceState(null,"","#ekran-"+(i+1));run();}
$("prev").onclick=function(){go(cur-1);};
$("next").onclick=function(){if(cur===n-1){location.href=$("goSystem").getAttribute("href");return;}go(cur+1);};
$("again").onclick=function(){go(0);};
document.addEventListener("keydown",function(e){if(e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==="ArrowRight"||e.key==="PageDown"){e.preventDefault();go(cur+1);}else if(e.key==="ArrowLeft"||e.key==="PageUp"){e.preventDefault();go(cur-1);}else if(e.key==="Home")go(0);else if(e.key==="End")go(n-1);});
var x0=null,y0=null;var deck=$("deck");
deck.addEventListener("pointerdown",function(e){x0=e.clientX;y0=e.clientY;});
deck.addEventListener("pointerup",function(e){if(x0==null)return;var dx=e.clientX-x0,dy=e.clientY-y0;x0=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3)go(cur+(dx<0?1:-1));});
deck.addEventListener("pointercancel",function(){x0=null;});
function fromHash(){var m=/^#ekran-(\d+)$/.exec(location.hash);return m?Math.max(0,Math.min(n-1,(+m[1])-1)):0;}
addEventListener("hashchange",function(){go(fromHash(),"hash");});
document.addEventListener("visibilitychange",function(){if(document.hidden){clearInterval(timer);timer=null;}else if(cur>=0)run();});
go(fromHash(),"hash");
})();
</script>
</body></html>`;
