/**
 * reader-art.mjs — realistyczna ilustracja SVG ogólnego, ręcznego czytnika CGM.
 *
 * - Urządzenie OGÓLNE: autorski projekt bez marki, logo i nazwy produktu; kształt
 *   nie odwzorowuje urządzenia żadnego producenta.
 * - Pokazuje wyłącznie dane fikcyjne z symulacji. To ilustracja do pulpitu demo,
 *   a NIE interfejs wyrobu medycznego; nie służy do podejmowania decyzji.
 *
 * Kontrakt dla skryptu strony (id elementów SVG):
 *   rdScreen  rect   tło ekranu (strona może zabarwić)
 *   rdBar     rect   pasek statusu u góry ekranu (strona ustawia fill)
 *   rdClock   text   zegar, domyślnie "10:21"
 *   rdV       text   wartość glukozy (domyślnie "–")
 *   rdU       text   jednostka "mg/dl"
 *   rdA       g      pozycja strzałki trendu; wewnątrz rdAr (strona ustawia
 *                    rdAr transform="rotate(DEG)"; 0 = poziomo w prawo, -45 = rośnie,
 *                    45 = spada); strzałka narysowana w prawo, środek w (0,0)
 *   rdT       text   wiek odczytu, np. "teraz" / "8 min temu"
 *   rdS       text   status, np. "w zakresie" / "niski" / "brak sygnału"
 *   rdGraph   g      pole wykresu 3 h: data-x=86 data-y=282 data-w=228 data-h=112,
 *                    oś Y data-min=40 .. data-max=400 mg/dl (góra = max),
 *                    oś X data-hours=3 (prawa krawędź = teraz)
 *   rdG       polyline punkty wykresu (strona zapisuje atrybut points)
 *
 * Ciągi nie zawierają backticków ani sekwencji dolar-klamra (wstawiane do String.raw),
 * brak zewnętrznych URL i fontów innych niż system-ui. Id gradientów z prefiksem rd.
 */

// Geometria pola wykresu (współrzędne viewBox).
// Box: x=86 y=282 w=228 h=112; y(v) = 282 + 112 * (1 - (v - 40) / 360)
// 70 mg/dl -> y = 384.67 ; 180 mg/dl -> y = 338.44

export const READER_SVG = '<svg class="reader" viewBox="0 0 400 720" role="img" aria-label="Czytnik glukozy (ogólny, bez marki)" xmlns="http://www.w3.org/2000/svg">'
  + '<defs>'
  // cień rzucany
  + '<radialGradient id="rdCast" cx="0.5" cy="0.5" r="0.5">'
  + '<stop offset="0" stop-color="#000" stop-opacity="0.42"/>'
  + '<stop offset="0.55" stop-color="#000" stop-opacity="0.18"/>'
  + '<stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>'
  + '<radialGradient id="rdCastCore" cx="0.5" cy="0.5" r="0.5">'
  + '<stop offset="0" stop-color="#000" stop-opacity="0.55"/>'
  + '<stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>'
  // bok obudowy (płaszczyzna cienia / grubość)
  + '<linearGradient id="rdSide" x1="0" y1="0" x2="1" y2="0">'
  + '<stop offset="0" stop-color="#14171c"/><stop offset="0.5" stop-color="#262a31"/>'
  + '<stop offset="1" stop-color="#0d0f13"/></linearGradient>'
  // front obudowy: grafit soft-touch
  + '<linearGradient id="rdBody" x1="0" y1="0" x2="0.35" y2="1">'
  + '<stop offset="0" stop-color="#4a4f58"/><stop offset="0.45" stop-color="#33373e"/>'
  + '<stop offset="1" stop-color="#22252a"/></linearGradient>'
  + '<radialGradient id="rdSheen" cx="0.28" cy="0.18" r="0.75">'
  + '<stop offset="0" stop-color="#fff" stop-opacity="0.13"/>'
  + '<stop offset="0.6" stop-color="#fff" stop-opacity="0.02"/>'
  + '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
  // jasna krawędź od lewej-góry
  + '<linearGradient id="rdEdge" x1="0" y1="0" x2="1" y2="1">'
  + '<stop offset="0" stop-color="#fff" stop-opacity="0.55"/>'
  + '<stop offset="0.35" stop-color="#fff" stop-opacity="0.12"/>'
  + '<stop offset="0.7" stop-color="#fff" stop-opacity="0"/>'
  + '<stop offset="1" stop-color="#000" stop-opacity="0.35"/></linearGradient>'
  // ramka szyby
  + '<linearGradient id="rdBezel" x1="0" y1="0" x2="0" y2="1">'
  + '<stop offset="0" stop-color="#07080a"/><stop offset="1" stop-color="#121418"/></linearGradient>'
  + '<linearGradient id="rdBezelLip" x1="0" y1="0" x2="1" y2="1">'
  + '<stop offset="0" stop-color="#000" stop-opacity="0.7"/>'
  + '<stop offset="1" stop-color="#fff" stop-opacity="0.18"/></linearGradient>'
  // ekran LCD
  + '<linearGradient id="rdLcd" x1="0" y1="0" x2="0" y2="1">'
  + '<stop offset="0" stop-color="#101827"/><stop offset="1" stop-color="#0a0f1a"/></linearGradient>'
  // odbicie na szkle
  + '<linearGradient id="rdGlare" x1="0" y1="0" x2="1" y2="1">'
  + '<stop offset="0" stop-color="#fff" stop-opacity="0.16"/>'
  + '<stop offset="0.42" stop-color="#fff" stop-opacity="0.05"/>'
  + '<stop offset="0.43" stop-color="#fff" stop-opacity="0"/>'
  + '<stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
  // przycisk główny
  + '<radialGradient id="rdBtn" cx="0.4" cy="0.32" r="0.75">'
  + '<stop offset="0" stop-color="#4b5059"/><stop offset="0.7" stop-color="#2b2f35"/>'
  + '<stop offset="1" stop-color="#1c1f24"/></radialGradient>'
  + '<linearGradient id="rdBtnRing" x1="0" y1="0" x2="0" y2="1">'
  + '<stop offset="0" stop-color="#0b0c0f"/><stop offset="1" stop-color="#5a606a"/></linearGradient>'
  + '<linearGradient id="rdBtnHi" x1="0" y1="0" x2="0" y2="1">'
  + '<stop offset="0" stop-color="#fff" stop-opacity="0.35"/>'
  + '<stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
  // przycisk boczny
  + '<linearGradient id="rdSideBtn" x1="0" y1="0" x2="1" y2="0">'
  + '<stop offset="0" stop-color="#1a1d22"/><stop offset="0.6" stop-color="#3b4048"/>'
  + '<stop offset="1" stop-color="#16181c"/></linearGradient>'
  // gniazdo USB-C
  + '<linearGradient id="rdPort" x1="0" y1="0" x2="0" y2="1">'
  + '<stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#1d2026"/></linearGradient>'
  // dioda
  + '<radialGradient id="rdLed" cx="0.4" cy="0.35" r="0.6">'
  + '<stop offset="0" stop-color="#d9fff0"/><stop offset="0.45" stop-color="#3ee6a2"/>'
  + '<stop offset="1" stop-color="#0d7a52"/></radialGradient>'
  + '<radialGradient id="rdLedGlow" cx="0.5" cy="0.5" r="0.5">'
  + '<stop offset="0" stop-color="#3ee6a2" stop-opacity="0.6"/>'
  + '<stop offset="1" stop-color="#3ee6a2" stop-opacity="0"/></radialGradient>'
  // wypełnienie pod krzywą
  + '<linearGradient id="rdBand" x1="0" y1="0" x2="0" y2="1">'
  + '<stop offset="0" stop-color="#3ee6a2" stop-opacity="0.10"/>'
  + '<stop offset="1" stop-color="#3ee6a2" stop-opacity="0.05"/></linearGradient>'
  + '<clipPath id="rdClipScreen"><rect x="72" y="88" width="256" height="320" rx="10"/></clipPath>'
  + '<clipPath id="rdClipGraph"><rect x="86" y="282" width="228" height="112"/></clipPath>'
  + '</defs>'

  // ---- cień rzucany na powierzchnię
  + '<ellipse cx="206" cy="668" rx="190" ry="34" fill="url(#rdCast)"/>'
  + '<ellipse cx="204" cy="656" rx="150" ry="13" fill="url(#rdCastCore)"/>'

  // ---- grubość obudowy (bok widoczny od dołu i prawej)
  + '<rect x="44" y="36" width="320" height="610" rx="60" fill="url(#rdSide)"/>'
  + '<rect x="44" y="36" width="320" height="610" rx="60" fill="none" stroke="#000" stroke-opacity="0.5" stroke-width="1.2"/>'
  + '<rect x="43.5" y="35.5" width="321" height="611" rx="60.5" fill="none" stroke="#8a93a3" stroke-opacity="0.16" stroke-width="1"/>'

  // ---- front obudowy
  + '<rect x="40" y="26" width="320" height="608" rx="58" fill="url(#rdBody)"/>'
  + '<rect x="40" y="26" width="320" height="608" rx="58" fill="url(#rdSheen)"/>'
  // delikatna faza krawędzi
  + '<rect x="41" y="27" width="318" height="606" rx="57" fill="none" stroke="url(#rdEdge)" stroke-width="2"/>'
  + '<rect x="46" y="32" width="308" height="596" rx="52" fill="none" stroke="#000" stroke-opacity="0.18" stroke-width="1"/>'

  // ---- przycisk boczny (prawa krawędź)
  + '<rect x="358" y="150" width="9" height="62" rx="4" fill="url(#rdSideBtn)"/>'
  + '<rect x="359.5" y="152" width="2" height="58" rx="1" fill="#fff" fill-opacity="0.18"/>'

  // ---- dioda statusu (nad ekranem)
  + '<g class="rd-led-wrap">'
  + '<circle cx="200" cy="56" r="9" fill="url(#rdLedGlow)" class="rd-led-glow"/>'
  + '<circle cx="200" cy="56" r="3.6" fill="#0b0d10"/>'
  + '<circle cx="200" cy="56" r="2.7" fill="#163b2c" />'
  + '<circle cx="200" cy="56" r="2.7" fill="url(#rdLed)" class="rd-led"/>'
  + '</g>'
  + '<circle cx="176" cy="56" r="2" fill="#15171b"/><circle cx="176" cy="56.6" r="1.4" fill="#000" fill-opacity="0.6"/>'

  // ---- ramka szyby (wnęka)
  + '<rect x="58" y="72" width="284" height="350" rx="26" fill="url(#rdBezelLip)"/>'
  + '<rect x="60" y="74" width="280" height="346" rx="24" fill="url(#rdBezel)"/>'

  // ---- ekran LCD
  + '<g clip-path="url(#rdClipScreen)" class="rd-ui">'
  + '<rect id="rdScreen" x="72" y="88" width="256" height="320" fill="url(#rdLcd)"/>'
  + '<rect id="rdBar" x="72" y="88" width="256" height="5" fill="#2bb673"/>'
  // pasek stanu
  + '<text id="rdClock" x="86" y="113" class="rd-small">10:21</text>'
  // sygnał
  + '<g fill="#cfd6e3">'
  + '<rect x="262" y="107" width="3" height="5" rx="0.6"/>'
  + '<rect x="267" y="104" width="3" height="8" rx="0.6"/>'
  + '<rect x="272" y="101" width="3" height="11" rx="0.6"/>'
  + '<rect x="277" y="98" width="3" height="14" rx="0.6" fill-opacity="0.35"/>'
  + '</g>'
  // bateria
  + '<rect x="288" y="101" width="22" height="11" rx="2.5" fill="none" stroke="#cfd6e3" stroke-width="1.3"/>'
  + '<rect x="310.6" y="104.5" width="2" height="4" rx="0.8" fill="#cfd6e3"/>'
  + '<rect x="290.5" y="103.5" width="13" height="6" rx="1" fill="#57d996"/>'
  + '<line x1="86" y1="124" x2="314" y2="124" stroke="#fff" stroke-opacity="0.07"/>'
  // wartość + strzałka
  + '<text id="rdV" x="222" y="200" class="rd-value" text-anchor="end">–</text>'
  + '<g id="rdA" transform="translate(268 176)"><g id="rdAr" transform="rotate(0)">'
  + '<circle r="21" fill="#fff" fill-opacity="0.07"/>'
  + '<path d="M-12 -3.2 H4 V-10 L14 0 L4 10 V3.2 H-12 Z" fill="#eef3fb" stroke="#eef3fb" stroke-width="1.4" stroke-linejoin="round"/>'
  + '</g></g>'
  + '<text id="rdU" x="222" y="222" class="rd-unit" text-anchor="end">mg/dl</text>'
  // status i wiek odczytu
  + '<text id="rdS" x="200" y="250" class="rd-status" text-anchor="middle">w zakresie</text>'
  + '<text id="rdT" x="200" y="268" class="rd-small rd-dim" text-anchor="middle">teraz</text>'
  // wykres 3 h
  + '<g id="rdGraph" data-x="86" data-y="282" data-w="228" data-h="112" data-min="40" data-max="400" data-hours="3">'
  + '<rect x="86" y="282" width="228" height="112" rx="3" fill="#fff" fill-opacity="0.025"/>'
  + '<rect x="86" y="338.44" width="228" height="46.23" fill="url(#rdBand)"/>'
  + '<line x1="86" y1="338.44" x2="314" y2="338.44" stroke="#f2b84b" stroke-opacity="0.45" stroke-width="0.8" stroke-dasharray="3 3"/>'
  + '<line x1="86" y1="384.67" x2="314" y2="384.67" stroke="#ff6b6b" stroke-opacity="0.5" stroke-width="0.8" stroke-dasharray="3 3"/>'
  + '<line x1="162" y1="282" x2="162" y2="394" stroke="#fff" stroke-opacity="0.05"/>'
  + '<line x1="238" y1="282" x2="238" y2="394" stroke="#fff" stroke-opacity="0.05"/>'
  + '<text x="89" y="335" class="rd-tick">180</text>'
  + '<text x="89" y="381.5" class="rd-tick">70</text>'
  + '<g clip-path="url(#rdClipGraph)">'
  + '<polyline id="rdG" points="" fill="none" stroke="#eef3fb" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>'
  + '</g>'
  + '<text x="88" y="404" class="rd-tick">-3 h</text>'
  + '<text x="312" y="404" class="rd-tick" text-anchor="end">teraz</text>'
  + '</g>'
  + '</g>'
  // odbicie szkła
  + '<rect x="60" y="74" width="280" height="346" rx="24" fill="url(#rdGlare)" pointer-events="none"/>'
  + '<rect x="60.5" y="74.5" width="279" height="345" rx="23.5" fill="none" stroke="#fff" stroke-opacity="0.07" pointer-events="none"/>'

  // ---- przycisk główny (okrągły, z pierścieniem)
  + '<circle cx="200" cy="520" r="47" fill="#17191d"/>'
  + '<circle cx="200" cy="520" r="45" fill="url(#rdBtnRing)"/>'
  + '<circle cx="200" cy="520" r="41" fill="url(#rdBtn)"/>'
  + '<ellipse cx="200" cy="500" rx="28" ry="15" fill="url(#rdBtnHi)"/>'
  + '<circle cx="200" cy="520" r="41" fill="none" stroke="#000" stroke-opacity="0.35"/>'
  // dyskretny znacznik dotykowy
  + '<circle cx="200" cy="520" r="3" fill="#000" fill-opacity="0.35"/>'
  + '<circle cx="200" cy="520.8" r="2.4" fill="#fff" fill-opacity="0.09"/>'

  // ---- gniazdo USB-C na dolnej krawędzi
  + '<rect x="181" y="637" width="38" height="9" rx="4.5" fill="#0e1013"/>'
  + '<rect x="183" y="638.5" width="34" height="6" rx="3" fill="url(#rdPort)"/>'
  + '<rect x="189" y="640.7" width="22" height="1.6" rx="0.8" fill="#4b515b"/>'
  + '</svg>';

export const READER_CSS = [
  '.reader{display:block;width:100%;height:auto;max-width:360px;font-family:system-ui,sans-serif}',
  '.reader .rd-ui text{font-family:system-ui,sans-serif;fill:#eef3fb}',
  '.reader .rd-value{font-size:76px;font-weight:700;letter-spacing:-2px;font-variant-numeric:tabular-nums}',
  '.reader .rd-unit{font-size:14px;font-weight:500;fill:#9aa6ba}',
  '.reader .rd-status{font-size:17px;font-weight:600}',
  '.reader .rd-small{font-size:12.5px;font-weight:600;fill:#cfd6e3}',
  '.reader .rd-dim{fill:#8e9ab0;font-weight:500}',
  '.reader .rd-tick{font-size:9px;fill:#7d889c}',
  /* dioda: jedno mignięcie co kilka sekund = "odbieram dane z sensora" */
  '.reader .rd-led,.reader .rd-led-glow{opacity:0;animation:rd-rx 4s ease-out infinite}',
  '@keyframes rd-rx{0%,86%,100%{opacity:0}89%{opacity:1}95%{opacity:0.15}}',
  '@media (prefers-reduced-motion: reduce){.reader .rd-led,.reader .rd-led-glow{animation:none;opacity:0}}'
].join('\n');
