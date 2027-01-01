// @ts-check
// The page script of GlukoCare: one classic script for every view (patient, A, B, desk, researcher). Source of truth;
// client/build.mjs copies it into lib/client-script.mjs, which worker/index.js puts into the page. Run the build after
// editing; tests/client.mjs fails when the copy is out of date. The leading comment lines are not copied, so the page
// stays as before. Type-checked with `npm run typecheck` (client/tsconfig.json).
// Every element the script asks for is in the page. What kind it is (button, input, canvas, details) only the markup
// knows, so el() is deliberately untyped; everything computed around it is checked.
/** @type {(id: string) => any} */
const el=id=>document.getElementById(id);
const view=new URL(location.href).searchParams.get("widok");
// Inside the presenter page /razem each view sits in a frame with ?osadzony=1; the page then drops its own header, tabs
// and the cards that do not belong to the alert flow (CSS on html[data-embedded]). Nothing else changes.
const EMBEDDED=new URL(location.href).searchParams.get("osadzony")==="1";
if(EMBEDDED)document.documentElement.dataset.embedded="true";
// In the mock-up's phone frame only the phone's own screen shows (2026-12-30: the patient's device there is Ola's screen).
if(new URL(location.href).searchParams.get("ekran")==="1")document.documentElement.dataset.screen="1";
// The parent who watches (2026-12-29, second UX audit point 5) is apart from the carer who acts: the same case and the
// same carer A account on the server, but this phone only shows it; the same person can switch to act as carer A.
const observer=view==="rodzic";
const role=view==="opiekun"||observer?"A":view==="rezerwowy"?"B":view==="dyzur"?"D":view==="badacz"?"R":null;
const carer=role!==null;
const viewHeader={"X-GlukoCare-View":role??"P"};
el(observer?"parentTab":role==="A"?"carer":role==="B"?"backup":role==="D"?"desk":role==="R"?"researcher":"patient").setAttribute("aria-current","page");
// Every view sees the alert, the case and the reading first; the calculators and the help nearby stay folded until
// opened (2026-12-22: fewer options at once). Only the desk opens them, because it prepares the ZRM hand-over there.
const tools=/** @type {HTMLDetailsElement|null} */ (el("toolsBox"));
// Links to places on this page (the menu's "Ten telefon", "Panel pokazu") scroll there without touching the address:
// on GitHub Pages the address's #hash names the view, so a #historyCard there would reload the page as the patient.
// "Narzędzia" also opens the folded tools.
if(typeof document.addEventListener==="function")document.addEventListener("click",e=>{
 const a=/** @type {any} */ (e.target)?.closest?.('a[href^="#"]');if(!a)return;
 const id=a.getAttribute("href").slice(1),target=id==="top"?document.body:el(id);if(!target)return;
 e.preventDefault();if(id==="toolsBox"&&tools)tools.open=true;
 const menu=/** @type {any} */ (document.getElementById("navMore"));if(menu)menu.open=false;
 target.scrollIntoView({behavior:reduced?.matches?"auto":"smooth",block:"start"});});
if(role==="D"&&tools)tools.open=true;
// The demo room, the scenarios, the simulator controls and the role switch live in the demo panel below the app
// (2026-12-29 UX audit: the phone shows what the person would see; the show's tools sit apart). Each view names itself
// at the top, so a parent does not read "Jeden alert. Kto zareaguje?" over their child's reading.
const ROLE_TOP=/** @type {Record<string, [string, string, string]>} */ ({
 P:["Moja glikemia","Twój odczyt z czujnika i to, kto reaguje na alarm. Nie musisz niczego potwierdzać.","Telefon pacjenta"],
 A:["Zgłoszenie","Alarm przychodzi najpierw do Ciebie. Przejmij go i zapisz, czy udało się skontaktować.","Telefon opiekuna A (rodzic)"],
 B:["Zgłoszenie","Alarm trafia do Ciebie, gdy opiekun A nie zareaguje.","Telefon opiekuna B (zastępczy)"],
 D:["Dyżur","Sprawy, w których opiekunowie nie potwierdzili kontaktu.","Dyżur GlukoCare, całodobowy (fikcyjny)"],
 R:["Badanie","Metryki pod pseudonimem, bez odczytów na żywo.","Widok badacza"]});
if(document.documentElement?.dataset)document.documentElement.dataset.role=observer?"O":role??"P";
{const [t,x,n]=observer?["Moje dziecko","Podgląd sprawy dziecka. Nic nie musisz potwierdzać.","Telefon rodzica (podgląd)"]:ROLE_TOP[role??"P"];el("introTitle").textContent=t;el("introText").textContent=x;el("roleName").textContent=role?n:"Moja glikemia";}
// The demo panel is a mode of its own, opened on request (second UX audit point 7): the phone shows only the app until
// the person asks for the panel ("Panel pokazu"); the choice is kept in this browser. Inside /razem and the mock-up the
// frames keep their own small part of it.
const DEMO_KEY="glukocare-demo";
/** @param {boolean} on */
function demoMode(on){const de=document.documentElement;if(!de?.dataset)return;if(on)de.dataset.demo="1";else delete de.dataset.demo;
 try{if(on)localStorage.setItem(DEMO_KEY,"1");else localStorage.removeItem(DEMO_KEY);}catch{/* private mode: only this page */}}
{let on=false;try{on=localStorage.getItem(DEMO_KEY)==="1";}catch{/* none */}
 if(on||location.hash==="#demoPanel"||new URL(location.href).searchParams.get("pokaz")==="1")demoMode(true);}
for(const a of document.querySelectorAll?.('a[href="#demoPanel"]')??[])a.addEventListener("click",(/** @type {Event} */ e)=>{e.preventDefault();demoMode(true);el("demoPanel")?.scrollIntoView?.({block:"start"});document.getElementById("navMore")?.removeAttribute("open");});
el("demoClose")?.addEventListener?.("click",()=>{demoMode(false);scrollTo?.(0,0);});
let model=/** @type {LiveState|null} */ (null),reading="",busy=false,online=false;
// Demo of a lost server on this device only: until outageUntil the live requests (state, actions, messages, ZRM) fail
// as they would with no network, so the page takes its ordinary offline path. The server and the other views go on.
// SERVER_LOSS_MS is a demo parameter, not a clinical time. lastServerAt is the server time of the last answer seen.
const SERVER_LOSS_MS=8000;
let outageUntil=0,lastServerAt=/** @type {number|null} */ (null);
const outage=()=>Date.now()<outageUntil;
/** @type {(url: string, opts?: RequestInit) => Promise<Response>} */
const liveFetch=(url,opts)=>outage()?Promise.reject(new TypeError("Symulowany brak serwera (demo)")):fetch(url,opts);
let frame=/** @type {number|null} */ (null),activeRun=/** @type {string|null|undefined} */ (null),drawIndex=-1;
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const SVG_NS="http://www.w3.org/2000/svg";
const tz=new Intl.DateTimeFormat("pl-PL",{timeStyle:"medium",timeZone:"Europe/Warsaw"});
const auditTime=new Intl.DateTimeFormat("pl-PL",{dateStyle:"short",timeStyle:"medium",timeZone:"Europe/Warsaw"});
const dur=new Intl.NumberFormat("pl-PL",{maximumFractionDigits:1});
const presets={goQuick:["quick","Szybka reakcja"],goDelivery:["delivery","Alert nie dotarł"],goContact:["no_contact","Przejęty bez kontaktu"],goSensor:["sensor_loss","Utrata danych z sensora"],goDesk:["desk","Eskalacja do dyżuru"],goDeskFail:["desk_fail","Dyżur bez kontaktu"],goUnknown:["unknown","Brak potwierdzenia dostawy"]};
const labels=Object.fromEntries(Object.values(presets));
let lastTimeline="";
/** @type {Record<string, [string, string]>} */
const deskCopy={
 waiting:["Sprawa czeka na dyżur GlukoCare","Opiekunowie nie potwierdzili kontaktu. Nikt z dyżuru jeszcze nie przejął sprawy."],
 owned:["Dyżur GlukoCare przejął sprawę","Nie odnotowano jeszcze próby kontaktu."],
 attempted:["Dyżur GlukoCare zapisał próbę kontaktu","Nie potwierdzono jeszcze wyniku."],
 confirmed:["Kontakt potwierdzony przez dyżur GlukoCare","Kończymy obieg alertu. To nie jest potwierdzenie udzielenia pomocy."],
 unresolved:["Dyżur GlukoCare nie nawiązał kontaktu","Sprawa pozostaje otwarta. Nie wysłano jej do służb."],
 unattended:["Dyżur GlukoCare nie przejął sprawy","Sprawa pozostaje otwarta. Nikt nie potwierdził kontaktu."],
 no_result:["Brak wyniku od dyżuru GlukoCare","Sprawa pozostaje otwarta. Nie można uznać, że doszło do kontaktu."]
};
/** @type {Record<string, string>} */
const deskAction={waiting:"desk-accept",owned:"desk-attempt",attempted:"desk-confirm"};
/** @type {Record<string, string>} */
const actionLabels={start:"Uruchom symulację",accept:"Przejmuję alert",contact:"Potwierdź kontakt demo",
 "desk-accept":"Przejmuję sprawę", "desk-attempt":"Zapisz próbę kontaktu", "desk-confirm":"Potwierdź kontakt demo",
 "safety-confirm":"Potwierdzam kontakt (pętla bezpieczeństwa)"};
/** @type {Record<string, [string, string]>} */
const copy={
 idle:["Gotowi do testu",carer?"Uruchom symulację w widoku pacjenta.":"Zobacz, jak fikcyjny odczyt trafia do opiekuna."],
 monitoring:["Symulacja trwa","Serwer przekazuje fikcyjne odczyty do widoków demonstracyjnych."],
 sensor_stale:["Brak nowych danych","Ostatni odczyt nie jest bieżący. Demo nie generuje alertu na podstawie starego odczytu."],
 alert:["Czekamy na opiekuna A",role==="A"?"Niski odczyt demo. Przejmij alert, aby pacjent zobaczył, że reagujesz.":"Niski odczyt demo. Opiekun A ma pierwszą możliwość przejęcia alertu."],
 backup:["Czekamy na opiekuna B",role==="B"?"Opiekun A nie zareagował. Teraz możesz przejąć alert.":"Opiekun A nie zareagował. Alert czeka na opiekuna B."],
 unclaimed:["Nikt nie przejął alertu","Czas scenariusza minął. Nie potwierdzono żadnego kontaktu."],
 no_contact:["Nie nawiązano kontaktu","Sprawa pozostaje otwarta. Demo nie wysłało zgłoszenia."],
 accepted:["Opiekun przejął alert","Alert został przejęty. Kontakt nie jest jeszcze potwierdzony."],
 contacted:["Kontakt potwierdzony","Symulowany kontakt został zapisany i jest widoczny we wszystkich widokach."]
};
function scannerState(){
 const mode=!online?"lost":model?.deskPhase==="confirmed"||model?.safety?.closedAt!=null?"ack":(/** @type {Record<string, string>} */ ({monitoring:"scan",sensor_stale:"stale",alert:"alert",backup:"alert",unclaimed:"unclaimed",no_contact:"no_contact",accepted:"ack",contacted:"ack"})[/** @type {string} */ (model?.phase)]||"idle");
 const node=el("scanner");
 if(node.dataset.signal===mode)return;
 node.dataset.signal=mode;
 el("signalText").textContent=/** @type {Record<string, string>} */ ({lost:"Brak połączenia z serwerem",stale:"Brak nowych danych z sensora",scan:"Odczyt z czujnika demo",alert:"Alert zapisany na serwerze",ack:"Potwierdzenie zapisane",unclaimed:"Brak reakcji na alert",no_contact:"Brak kontaktu",idle:"Gotowy do symulacji"})[mode];
}
function controls(){
 scannerState();
 const phase=online?(model?.phase||"idle"):"lost";
 const graphPhase=phase==="backup"?"alert":phase;
 const graph=el("flowGraph");
 const graphKey=phase+(model?.failedA?":A":"")+(model?.deliveryA||"")+":"+(model?.deskPhase||"")+":"+(model?.safety?(model.safety.closedAt!=null?"loop-closed":"loop"):"");
 if(graph.dataset.key!==graphKey){
  graph.dataset.key=graphKey;graph.dataset.result=phase;graph.dataset.flow=graphPhase;
  el("flowText").textContent=/** @type {Record<string, string>} */ ({idle:"Uruchom symulację, aby zobaczyć przepływ.",monitoring:"Sensor demo przekazuje odczyt do serwera.",sensor_stale:"Nie docierają nowe odczyty. Ostatnia próbka zachowała swój czas.",alert:"Alert jest widoczny we wszystkich widokach.",backup:model?.deliveryA==="failed"?"Potwierdzony błąd dostawy do A. System próbuje u B.":model?.deliveryA==="unknown"?"Brak potwierdzenia dostawy do A. System próbuje u B.":model?.failedA?"Opiekun A nie nawiązał kontaktu. Teraz alert czeka na B.":"Brak reakcji opiekuna A. Teraz alert czeka na opiekuna B.",no_contact:"Nie potwierdzono kontaktu. Sprawa pozostaje otwarta.",unclaimed:"Żaden opiekun nie przejął alertu.",accepted:"Opiekun przejął alert. Kontakt nie jest jeszcze potwierdzony.",contacted:"Potwierdzenie kontaktu jest już widoczne u pacjenta.",lost:"Brak połączenia. Schemat nie pokazuje aktualnego stanu."})[phase];
  if(online&&model?.deskPhase==="confirmed")el("flowText").textContent="Dyżur GlukoCare potwierdził kontakt. To nie jest potwierdzenie udzielenia pomocy.";
  else if(online&&model?.safety)el("flowText").textContent=model.safety.closedAt!=null?"Kontakt potwierdzony w pętli bezpieczeństwa. To nie jest potwierdzenie udzielenia pomocy.":"Sprawa otwarta. Pętla bezpieczeństwa ponawia powiadomienia, aż ktoś potwierdzi kontakt (symulacja).";
 }
 const p=model?.phase;const playing=Boolean(model?.scenario);
 el("showcase").hidden=carer;
 // A running scenario from "Więcej scenariuszy" keeps that list open, so its marked button stays in view.
 if(["sensor_loss","desk_fail","unknown"].includes(String(model?.scenario))&&!el("moreScenarios").open)el("moreScenarios").open=true;
 for(const [id,[mode]] of Object.entries(presets)){el(id).disabled=busy||!online;const on=String(model?.scenario===mode);if(typeof el(id).setAttribute==="function"&&el(id).getAttribute?.("aria-pressed")!==on)el(id).setAttribute("aria-pressed",on);}
 const loopOpen=Boolean(model?.safety&&model.safety.closedAt==null);
 const action=playing?null:loopOpen&&["A","B","D"].includes(/** @type {string} */ (role))&&!(role==="D"&&model?.deskPhase==="no_result"&&model?.deskAttempt!=null)?"safety-confirm":role==="D"?(deskAction[/** @type {string} */ (model?.deskPhase)]||(model?.deskPhase==="no_result"&&model?.deskAttempt!=null?"desk-confirm":null)):carer?(model?.target===role?"accept":p==="accepted"&&model?.acceptedBy===role?"contact":null):p==="idle"?"start":null;
 // The patient's main screen has no "start" (second UX audit point 2): the simulation starts in the demo panel.
 const ds=el("demoStart");if(ds){ds.hidden=carer||!(p==="idle"||p==null)||playing;ds.disabled=busy||!online;}
 const b=el("primary"); b.hidden=!action||(action==="start"&&!carer);if(action){b.dataset.action=action;b.textContent=actionLabels[action]+(action==="desk-confirm"&&model?.deskPhase==="no_result"?" (po terminie)":"");}
 const timer=el("demoTimer");
 const seconds=model?.deskSeconds??model?.familySeconds??model?.secondsLeft??(loopOpen?model?.safety?.nextSeconds:null);
 timer.hidden=!online||seconds==null;
 if(!timer.hidden)timer.textContent=(model?.deskSeconds==null&&model?.familySeconds==null&&model?.secondsLeft==null?"Następna runda pętli bezpieczeństwa za ":model?.deskSeconds!=null?"Czas na następny krok dyżuru: ":model?.familySeconds!=null?"Czas na zapis wyniku kontaktu: ":/** @type {LiveState} */ (model).target==="A"?"Do przekazania opiekunowi B: ":"Do końca oczekiwania: ")+seconds+" s (demo)";
 el("testHint").hidden=true;
 const failed=el("failedContact");failed.hidden=action!=="contact"&&action!=="desk-confirm";
 const lose=el("sensorLoss");lose.hidden=carer||playing||p!=="monitoring"||model?.sensorLost!=null;lose.disabled=busy||!online;
 const cut=el("serverLoss");cut.hidden=!outage()&&(!online||!p||p==="idle");cut.disabled=busy&&!outage();
 cut.textContent=outage()?"Przywróć połączenie z serwerem":"Symuluj brak serwera ("+SERVER_LOSS_MS/1000+" s)";
 const r=el("restart"); r.hidden=carer||!p||p==="idle";r.textContent=playing?"Uruchom tryb ręczny":"Uruchom od nowa";b.disabled=r.disabled=failed.disabled=busy||!online;
 pilot(p,playing);
}
// The patient's own controls (lib/patient-trend.mjs): which way the fictional reading goes, and "Widzę alarm".
// At idle a trend starts the manual run with it; during a manual run it changes the reading from the next sample on.
// One case for every screen (2026-12-29, stage 3): a run linked to the dashboards' case shows that case's next step in
// this phone's words; its reading comes from the case's sensor, so the patient's trend controls step aside.
const LINK_STAGES=/** @type {Record<string, string>} */ ({watch:"Czujnik działa",onway:"Alarm z czujnika",scene:"Ratownicy na miejscu",transport:"Karetka jedzie na SOR",hospital:"Na SOR",home:"W domu",closed:"Sprawa zamknięta"});
/** @param {LiveState} v */
function linkCard(v){
 const card=el("caseLink");if(!card)return;
 card.hidden=!v.linked;if(!v.linked)return;
 el("linkStage").textContent=LINK_STAGES[v.linked.stage]??"Dalsze kroki";
 el("linkText").textContent=v.linked.text;
 el("linkVariant").textContent="Ta sama sprawa co na pulpitach poradni, SOR i ZRM: "+v.linked.variant.toLowerCase()+"."+(v.linked.open?" Sprawa otwarta.":"");
}
// One parent's phone (2026-12-29, owner: "na makiecie jest inny telefon rodzica… sam wygląd"): the carers' phones (A, B)
// show the case the way the mock-up's parent phone did: reading, what is happening, who reacts with the buttons, and the
// steps of the case. The mock-up now shows this very page in its frame, so there is one look. Read-only for the case;
// the buttons are the alert's own (take over, contact, no contact), and contact is never told as help.
const FAM_STEPS=/** @type {Record<string, [string, string][]>} */ ({hypo:[["onway","Alarm z czujnika"],["scene","Ratownicy na miejscu"],["transport","Karetka jedzie na SOR"],["hospital","Na SOR"],["home","W domu"],["closed","Sprawa zamknięta"]],
 dka:[["onway","Bardzo wysoka glikemia"],["hospital","Na SOR"],["home","W domu"],["closed","Sprawa zamknięta"]]});
const FAM_TONE=/** @type {Record<string, string>} */ ({watch:"",onway:"bad",scene:"warn",transport:"warn",hospital:"info",home:"ok",closed:"ok"});
const famRole=role==="A"||role==="B";
// The patient's phone is the child's screen of the mock-up (2026-12-30, owner's screenshot "Tak wygląda tel pacjenta":
// "Odczyt z symulatora", "Serwer online", sample counts and the desk's words on a child's phone): the reading with its
// line, one sentence of what is happening, the alarm's steps, and nothing to confirm. The show's tools stay in the panel.
const kid=!role&&!observer;
// Who the fictional patient is (2026-12-30, owner: "Ola 9 lat"): the phone's own alarm test is Ola's; a case from the
// dashboards keeps its own age there, so only the name is shown then, and an adult patient is just "Pacjent".
const KID_NAME="Ola, 9 lat";
if(famRole||kid){const de=document.documentElement;if(de?.dataset){de.dataset.fam="1";if(kid)de.dataset.kid="1";}}
if(famRole){const slot=el("famActs");if(typeof slot?.append==="function")slot.append(el("demoTimer"),el("actions"));}
const ALARM_PHASES=["alert","backup","accepted","contacted","no_contact","unclaimed"];
/** The family alarm's steps, the same as the iOS app's FamilyRules.steps: delivery to A, B and the desk, and contact, each a
 *  line of its own; contact is never called help. @param {LiveState|null} v @returns {[string, string][]|null} */
function alarmSteps(v){
 const ph=String(v?.phase??""),dp=v?.deskPhase??null;
 if(!ALARM_PHASES.includes(ph)&&!dp)return null;
 const closed=ph==="contacted"||dp==="confirmed"||(!!v?.safetyConfirmed&&v?.safety?.closedAt!=null),byFamily=ph==="contacted",tookA=v?.acceptedBy==="A";
 const reachedB=!!v?.backupAt||ph==="backup"||v?.acceptedBy==="B"||!!dp,reachedDesk=!!dp;
 /** @param {boolean} done @param {boolean} now @param {boolean} [skip] */
 const mark=(done,now,skip=false)=>skip?"skip":done?"done":now?"now":"todo";
 return [["Niski odczyt z czujnika","done"],["Alarm u opiekuna A",mark(ph!=="alert",ph==="alert")],
  ["Alarm u opiekuna B",mark(reachedB&&ph!=="backup",ph==="backup",!reachedB&&(tookA||byFamily))],
  ["Dyżur GlukoCare",mark(dp==="confirmed"||closed&&reachedDesk,reachedDesk&&dp!=="confirmed",!reachedDesk&&(ph==="accepted"||byFamily))],
  ["Kontakt potwierdzony",mark(closed,false)]];
}
/** The child's sentence: what is happening, in words a child reads; the rest comes from the family alarm's own words.
 *  @param {LiveState|null} v */
function kidWords(v){
 const vals=v?.samples??[],ph=String(v?.phase??""),lv=v?.level?.key??"";
 if(!online)return "Brak połączenia z serwerem. Widzisz ostatni znany odczyt.";
 if(v?.sensorStale)return "Brak nowych danych z czujnika. Ostatni odczyt nie jest bieżący.";
 if(!vals.length)return "Czekam na odczyt z czujnika.";
 const last=vals[vals.length-1];
 if(ALARM_PHASES.includes(ph)||v?.deskPhase)return (last<70?"Niski odczyt. ":last>180?"Wysoki odczyt. ":"")+(ph==="alert"?"GlukoCare powiadamia bliskich. Nie musisz niczego potwierdzać.":v?.family?.text??"");
 return last<70||last>180||/low|high|urgent|severe/.test(lv)?"Odczyt poza zakresem. GlukoCare obserwuje czujnik.":"Czujnik działa. Nic nie musisz robić.";
}
/** @param {string} id @param {string} text */
const famText=(id,text)=>{const n=el(id);if(n&&n.textContent!==text)n.textContent=text;};
/** @param {LiveState|null} v */
function famPhone(v){
 const box=el("famPhone");if(!box)return;box.hidden=!famRole&&!kid;if(!famRole&&!kid)return;
 const k=v?.linked??null,r=k?.reading??null,vals=v?.samples??[],idle=!k&&(!v?.phase||v.phase==="idle");
 famText("famPill",kid?(k?.adult?"Pacjent":k?"Ola":KID_NAME):observer?"Rodzic · podgląd":role==="B"?"Opiekun B":"Opiekun A");
 el("famActs").hidden=observer;const sw=el("famSwitch");if(sw)sw.hidden=!observer;
 if(kid)famText("famWho","");else famText("famWho",k?(k.adult?(k.name?k.name+" · bliska Ci osoba":"Bliska Ci osoba")+" (dane fikcyjne)":(k.name?k.name+" · Twoje dziecko":"Twoje dziecko")+" (dane fikcyjne)"):KID_NAME+" · Twoje dziecko (dane fikcyjne)");
 el("famLost").hidden=online;
 const mg=r?r.mgdl:vals.at(-1),past=k?.stage==="home"||k?.stage==="closed",onSite=k?.stage==="scene"||k?.stage==="transport"||k?.stage==="hospital";
 famText("famMg",mg!=null?String(mg):"–");
 // Empty first screen (nothing sent yet, no case): say why there are dashes and where to start. Not when framed (the
 // mock-up page has its own "Teraz" line), not when the server is lost (that is a different state, said above).
 const fe=el("famEmpty");if(fe)fe.hidden=!(online&&mg==null&&!k&&idle&&!EMBEDDED);el("famGlu").dataset.low=String(mg!=null&&mg<70);
 el("famGlu").dataset.old=String(!online||mg==null||!!v?.sensorStale||past||onSite);
 const lv=v?.level,kindText=r?.kindText??lv?.text??"";famText("famKind",kindText);
 el("famKind").dataset.k=r?.kind?(/2/.test(r.kind)?"bad":r.kind==="range"?"ok":"warn"):lv?(lv.key==="in_range"?"ok":/very|urgent|severe/.test(lv.key)?"bad":"warn"):"";
 famText("famSrc",!online?"ostatni odczyt z serwera, może być nieaktualny":mg==null?"brak odczytu z czujnika":past?"ostatni odczyt z czasu epizodu":onSite?"odczyt z czasu alarmu; teraz glikemię mierzą "+(k?.stage==="hospital"?"lekarze SOR":"ratownicy"):v?.sensorStale?"stary odczyt: brak nowych danych z czujnika":"z czujnika, świeży odczyt");
 const msg=el("famMsg");
 if(kid){famText("famMsgText",k?k.text:kidWords(v));famText("famMsgNote","");
  famText("famFoot","Nie musisz niczego potwierdzać. Telefon niczego nie wysyła i nie podaje dawek. Dane fikcyjne.");
  if(online&&mg!=null&&!v?.sensorStale&&!past&&!onSite)famText("famSrc","Pomiar: "+tz.format(v?.sampleObservedAt??v?.now??Date.now())+" · czujnik (dane fikcyjne)");}
 else famText("famMsgText",k?k.text:idle?"Brak sprawy. Gdy czujnik wykryje zagrożenie, zobaczysz tu, co się dzieje i kto się nim zajmuje.":el("headline").textContent+". "+el("detail").textContent);
 if(!kid)famText("famMsgNote",k&&k.open&&k.stage!=="watch"?"Sprawa otwarta, dopóki poradnia nie potwierdzi wyniku.":"");
 msg.dataset.tone=k?FAM_TONE[k.stage]??"":v?.family?.tone??"";
 famText("famFam",v?.family?.text??"Brak alarmu.");el("famReact").dataset.tone=v?.family?.tone??"";
 spark(k?[]:vals);
 famSphere(v,k,past,onSite);
 const list=k?FAM_STEPS[k.scenario==="dka"?"dka":"hypo"]:null,ol=el("famSteps"),alarm=k?null:alarmSteps(v),stepBox=el("famStepBox");
 if(stepBox)stepBox.hidden=!list&&!alarm;famText("famStepsHead",alarm?"Przebieg alarmu":"Przebieg sprawy");
 if(alarm){const key="alarm:"+alarm.map(s=>s[1]).join();
  if(ol.dataset.key!==key){ol.dataset.key=key;ol.replaceChildren(...alarm.map(([label,m])=>{const li=document.createElement("li");li.dataset.s=m;li.append(document.createElement("i"),label);return li;}));}}
 if(list&&k){let at=-1;list.forEach((s,i)=>{if(s[0]===k.stage)at=i;});if(k.stage==="watch")at=-1;
  const key=list.map(s=>s[0]).join()+":"+k.stage+":"+k.stayed;
  if(ol.dataset.key!==key){ol.dataset.key=key;ol.replaceChildren(...list.map((s,i)=>{const li=document.createElement("li"),skip=k.stayed&&(s[0]==="transport"||s[0]==="hospital");
   li.dataset.s=skip?"skip":i<at||(i===at&&k.stage==="closed")?"done":i===at?"now":"todo";li.append(document.createElement("i"),skip?s[1]+" (nie było potrzeby)":s[1]);return li;}));}}
}
// Sfera on the child's and the family's phones (2027-01-01: "a w telefonach rodzica i dziecka nie ma"): the same
// animated sphere and the same early alarm as in Pokaz. Yellow "Uwaga" and red "Alarm" come from the case's forecast
// before any family alarm; once the family alarm runs it is red until contact, then calm ("after"); contact is not help.
// Greyed when the value is old: server lost, stale sensor, or the episode is over.
/** @type {{tone:string, dim:boolean}} */
const famLook={tone:"calm",dim:true};let famRedraw=/** @type {null|(()=>void)} */ (null);
/** @param {LiveState|null} v @param {LiveState["linked"]|null} k @param {boolean} past @param {boolean} onSite */
function famSphere(v,k,past,onSite){
 const sp=k?.sphere??null,ph=String(v?.phase??""),dp=v?.deskPhase??null;
 const closed=ph==="contacted"||dp==="confirmed"||(!!v?.safetyConfirmed&&v?.safety?.closedAt!=null);
 const open=!closed&&(ALARM_PHASES.includes(ph)||!!dp);
 famLook.tone=closed?"after":open?"alarm":sp?sp.tone:"calm";
 famLook.dim=!online||!sp||!!v?.sensorStale||past||onSite;
 const cv=el("famOrb");if(cv&&!famRedraw&&typeof sphereArt==="function"&&cv.getContext)famRedraw=sphereArt(cv,()=>({tone:famLook.tone,dim:famLook.dim,skip:document.hidden||!cv.offsetParent}),matchMedia("(prefers-reduced-motion: reduce)"));
 if(famRedraw)famRedraw();
 // The words of the early alarm, only before the family alarm and only on a fresh value.
 const show=!!sp&&!open&&!closed&&!past&&!onSite&&online&&(sp.level==="watch"||sp.level==="alarm");
 const box=el("famEarly");if(!box)return;box.hidden=!show;if(!show)return;
 box.dataset.tone=sp.tone;famText("famEarlyT",sp.title+".");
 famText("famEarlyD",sp.forecast!=null&&sp.early?"Prognoza za 30 min: "+sp.forecast+" mg/dl (to prognoza, nie pomiar). "+(kid?"GlukoCare patrzy na czujnik.":"Alarm do bliskich ruszy, jeśli odczyt spadnie poniżej 54."):"");
}
/** The reading's line on the family phones, with the 70 and 54 lines, as in the mock-up. @param {number[]} vals */
function spark(vals){
 const svg=el("famSpark");if(!svg)return;svg.toggleAttribute?.("hidden",vals.length<2);if(vals.length<2)return;
 const lo=Math.min(45,...vals),hi=Math.max(100,...vals)+10,y=(/** @type {number} */ g)=>(4+(hi-g)/(hi-lo)*72).toFixed(1),n=vals.length-1;
 el("famLine").setAttribute("points",vals.map((g,i)=>(i/n*300).toFixed(1)+","+y(g)).join(" "));
 for(const [id,g] of /** @type {[string, number][]} */ ([["famL70",70],["famL54",54]])){const l=el(id);l.setAttribute("y1",y(g));l.setAttribute("y2",y(g));}
 const dot=el("famDot");dot.setAttribute("cx","300");dot.setAttribute("cy",y(vals[n]));
}
/** @param {string|undefined} p @param {boolean} playing */
function pilot(p,playing){
 const card=el("pilotCard");card.hidden=carer||!!model?.linked;if(carer||model?.linked)return;
 const canStart=p==="idle"||p==null,canSteer=!playing&&!!model?.steerable;
 for(const [key] of TREND_KEYS){
  const btn=el("trend-"+key);btn.disabled=busy||!online||!(canStart||canSteer);
  const on=String(!canStart&&!playing&&model?.trend===key);
  if(btn.getAttribute?.("aria-pressed")!==on)btn.setAttribute?.("aria-pressed",on);
 }
 el("pilotNote").textContent=!online?"Brak połączenia z serwerem. Kierunek zmienisz, gdy serwer wróci.":
  playing?"Trwa gotowy scenariusz: kierunek jest w nim ustalony. „Uruchom tryb ręczny”, aby sterować odczytem.":
  canStart?"Dotknij kierunku: symulacja ruszy, a opiekunowie A, B i dyżur zobaczą te same liczby. W trakcie możesz zmienić kierunek.":
  canSteer?"Zmień kierunek w każdej chwili. Nowy kierunek obowiązuje od następnej próbki; próbki już wysłane zostają.":
  model?.sensorLost!=null?"Czujnik odłączony: nie ma nowych odczytów, więc kierunku nie zmienisz. „Uruchom od nowa”, aby zacząć jeszcze raz.":
  "Seria odczytów demo się skończyła. „Uruchom od nowa”, aby wybrać kierunek jeszcze raz.";
 const open=!playing&&model?.received!=null&&p!=="contacted"&&model?.deskPhase!=="confirmed"&&model?.safety?.closedAt==null;
 const seen=el("patientSeen");seen.hidden=!open||model?.patientSeen!=null;seen.disabled=busy||!online;
}
const TREND_KEYS=/** @type {const} */ ([["fall_fast"],["fall_slow"],["steady"],["rise"]]);
// The vertical scale: 110 at the top and 55 at the bottom (1.8 px per mg/dL) as long as the readings fit, wider when
// the patient sends them higher or lower, so a rising line never leaves the chart.
/** @param {number[]} vals */
function scaleOf(vals){
 const hi=Math.max(110,Math.ceil(Math.max(...vals,0)/10)*10),lo=Math.min(55,Math.floor(Math.min(...vals,999)));
 return {hi,lo,k:99/(hi-lo)};
}
/** @param {number[]} vals @param {number} total */
function makeTrend(vals,total){
 const {hi,k}=scaleOf(vals);
 const pts=vals.map((y,i)=>/** @type {[number, number]} */ ([34+i*(352/Math.max(1,total-1)),19+(hi-y)*k]));
 const delta=pts.slice(1).map((p,i)=>p[1]-pts[i][1]);
 const slope=pts.map((_,i)=>{
   if(i===0)return delta[0]??0;
   if(i===pts.length-1)return delta.at(-1)??0;
   const a=delta[i-1],b=delta[i];
   return a*b>0?2*a*b/(a+b):0;
 });
 const segments=pts.slice(1).map((end,i)=>{
   const start=pts[i], dx=end[0]-start[0], min=Math.min(start[1],end[1]), max=Math.max(start[1],end[1]);
   const clamp=/** @param {number} y */ y=>Math.min(max,Math.max(min,y));
   return [start,[start[0]+dx/3,clamp(start[1]+slope[i]/3)],[end[0]-dx/3,clamp(end[1]-slope[i+1]/3)],end];
 });
 const line=pts.length?"M"+pts[0].join(" ")+segments.map(s=>" C"+s.slice(1).map(p=>p.join(" ")).join(" ")).join(""):"";
 return {pts,segments,line};
}
/** Axis labels and the 70 mg/dL guide for the current scale. @param {number[]} vals @param {number} total @param {number} ms */
function axes(vals,total,ms){
 const {hi,lo,k}=scaleOf(vals),y=/** @param {number} g */ g=>19+(hi-g)*k;
 const five=/** @param {number} n */ n=>Math.round(n/5)*5,mid=five((hi+lo+5)/2);
 for(const [id,g] of /** @type {const} */ ([["yTop",hi],["yMid",mid],["yLow",five(lo+5)]])){el(id).textContent=String(g);el(id).setAttribute("y",String(Math.round(y(g)+4)));el(id).setAttribute("x",g>=100?"1":"8");}
 const low=el("lowLine"),show=vals.length>0&&70<=hi&&70>=lo;low.setAttribute("visibility",show?"visible":"hidden");
 if(show){low.setAttribute("y1",String(y(70)));low.setAttribute("y2",String(y(70)));}
 const end=Math.round((total-1)*ms/1000);el("xEnd").textContent=(total===23?8:end)+" s";el("xMid").textContent=(total===23?4:Math.round(end/2))+" s";
}
/** @param {LiveState} v */
function plot(v){
 const vals=v.samples;
 const signature=(v.run||"")+":"+vals.join(",");
 if(signature===reading)return;
 reading=signature;
 if(frame!==null){cancelAnimationFrame(frame);frame=null;}
 if(activeRun!==v.run){activeRun=v.run;drawIndex=-1;}
 const {pts,segments,line}=makeTrend(vals,v.totalSamples||23);
 axes(vals,v.totalSamples||23,v.sampleMs||400);
 const last=pts.at(-1),first=pts[0];
 el("history").setAttribute("d",line);
 el("trendFill").setAttribute("d",last?line+" L"+last[0]+" 132 L"+first[0]+" 132 Z":"");
 const markers=el("sampleMarkers");markers.replaceChildren(...pts.map(([x,y])=>{
  const c=document.createElementNS(SVG_NS,"circle");
  c.setAttribute("class","sample-marker");c.setAttribute("cx",String(x));c.setAttribute("cy",String(y));c.setAttribute("r","2");
  return c;
 }));
 const point=el("point");
 point.setAttribute("visibility",last?"visible":"hidden");
 el("value").textContent=vals.at(-1)??"—";
 el("sampleInfo").textContent=vals.length===v.totalSamples?"Koniec serii · "+vals.length+" próbek":"Próbka demo co 0,4 s"+(vals.length?" · "+vals.length:"");
 el("trendChart").setAttribute("aria-label",last?"Wykres symulacji: "+vals.length+" próbek. Ostatnia: "+vals.at(-1)+" mg/dL.":"Wykres symulacji. Brak próbek.");
 /** @param {number} x @param {number} y */
 function show(x,y){
  el("trendReveal").setAttribute("width",String(Math.max(0,x-30)+.15));
  point.setAttribute("cx",String(x));point.setAttribute("cy",String(y));
 }
 if(!last){drawIndex=-1;el("trendReveal").setAttribute("width","0");return;}
 const end=pts.length-1,start=drawIndex;
 if(reduced.matches||start<0||end<=start||end-start>2||document.hidden){drawIndex=end;show(...last);return;}
 const begin=performance.now();
 /** @param {number} now */
 function step(now){
  const progress=Math.min(1,Math.max(0,(now-begin)/220)), idx=start+(end-start)*progress;
  if(progress===1){drawIndex=end;show(.../** @type {[number, number]} */ (last));frame=null;return;}
  const i=Math.floor(idx),t=idx-i,u=1-t;
  const [a,b,c,d]=segments[i];
  show(a[0]+(d[0]-a[0])*t,u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]);
  frame=requestAnimationFrame(step);
 }
 frame=requestAnimationFrame(step);
}
/** @param {LiveState} v */
function ownership(v){
 const p=v.phase,d=v.deskPhase;
 if(!p||["idle","monitoring","sensor_stale"].includes(p))return null;
 if(p==="contacted")return ["closed","Sprawa zamknięta: kontakt potwierdzony przez opiekuna "+(v.acceptedBy||"A")];
 if(d==="confirmed")return ["closed","Sprawa zamknięta: kontakt potwierdzony przez dyżur GlukoCare"+(v.deskLate?" (po terminie)":"")];
 if(d==="owned"||d==="attempted")return ["open","Sprawa otwarta · prowadzi: dyżur GlukoCare"];
 if(d==="no_result")return ["open","Sprawa otwarta · dyżur nie podał wyniku w terminie"];
 if(d==="waiting")return ["open","Sprawa otwarta · czeka na dyżur GlukoCare"];
 if(d==="unresolved")return ["open","Sprawa otwarta · dyżur nie nawiązał kontaktu"];
 if(p==="accepted")return ["open","Sprawa otwarta · prowadzi: opiekun "+(v.acceptedBy||"A")];
 if(p==="alert")return ["open","Sprawa otwarta · czeka na opiekuna A"];
 if(p==="backup")return ["open","Sprawa otwarta · czeka na opiekuna B"];
 return ["open","Sprawa otwarta · nikt jej nie prowadzi"];
}
/** @param {LiveState} v */
function stages(v){
 const p=v.phase,d=v.deskPhase;
 if(!p||["idle","monitoring","sensor_stale"].includes(p))return null;
 const names=d?["Alert","Przejęcie","Dyżur","Kontakt"]:["Alert","Przejęcie","Kontakt"];
 const closed=p==="contacted"||d==="confirmed";
 const now=closed?names.length:d?2:p==="accepted"?1:(p==="no_contact"||p==="unclaimed")?names.length-1:0;
 const tookOver=Boolean(v.acceptedBy||v.accepted||v.firstAccepted||v.failedA||v.failedB||v.timedA||v.timedB);
 return names.map((name,i)=>[name,i<now?(name==="Przejęcie"&&!tookOver?"missed":"done"):i===now?"now":""]);
}
/** @param {LiveState} v */
function render(v){
 model=v;
 // No "Gotowi do testu" card on the patient's own screen at rest (second UX audit point 2): the reading comes first.
 el("statusCard").hidden=!carer&&(!v.phase||v.phase==="idle");
 linkCard(v);
 const variant=v.scenario||"";
 const steady=v.phase==="monitoring"&&!variant&&v.alertAt==null&&v.trend!=null&&v.level?v.level.key:"";
 const copyKey=[v.phase,v.acceptedBy,v.failedA,v.timedA,v.deliveryA,v.deskPhase,v.deskLate,v.deskAttempt,v.sensorLost,v.safetyConfirmed,variant,steady].join(":");
 if(el("statusCard").dataset.copyKey!==copyKey){
   el("statusCard").dataset.copyKey=copyKey;el("statusCard").dataset.phase=v.phase;
   const [heading,detail]=copy[v.phase]||copy.idle;
   el("headline").textContent=v.phase==="accepted"&&v.acceptedBy?"Opiekun "+v.acceptedBy+" przejął alert":
     v.phase==="backup"&&v.deliveryA==="failed"?"Alert nie dotarł do A":
     v.phase==="backup"&&v.deliveryA==="unknown"?"Nie potwierdzono dostarczenia do A":heading;
   el("detail").textContent=v.phase==="backup"&&v.deliveryA==="failed"?"Kanał zgłosił błąd dostawy. W symulacji od razu próbujemy u B.":
     v.phase==="backup"&&v.deliveryA==="unknown"?"Nie wiemy, czy A otrzymał alert. System próbuje u B.":
     v.phase==="monitoring"&&v.sensorLost?"Brak nowej próbki z sensora. Czekamy, zanim uznamy odczyt za nieaktualny.":
     steady==="high"||steady==="very_high"?"Wysoki odczyt demo. W tym pokazie alarm do opiekunów powstaje tylko przy niskim odczycie, więc nikt nie jest wzywany.":
     steady==="in_range"?"Odczyt w zakresie. Alarm nie powstaje, opiekunowie widzą tylko bieżące liczby.":
     steady==="low"||steady==="very_low"?"Odczyt poniżej 70 mg/dL. Jeśli zostanie niski przez 3 próbki, serwer zapisze alarm.":
     v.phase==="alert"&&v.deliveryA?"Trwa próba dostarczenia alertu. Odbiór nie jest jeszcze potwierdzony.":
     v.phase==="accepted"&&v.acceptedBy===role&&carer&&!variant?"Zapisz wynik próby kontaktu.":
     v.phase==="backup"&&v.failedA?"Opiekun A nie nawiązał kontaktu. Alert czeka teraz na B.":
     v.phase==="backup"&&v.timedA?"Opiekun A nie zapisał wyniku po przejęciu. Sprawa jest teraz u B.":detail;
   if(v.deskPhase){
     [el("headline").textContent,el("detail").textContent]=deskCopy[v.deskPhase];
     if(v.deskLate)el("headline").textContent+=" (po terminie)";
     if(v.deskPhase==="no_result"&&v.deskAttempt)el("detail").textContent="Termin minął. Dyżur może jeszcze zapisać wynik, ale zostanie oznaczony jako spóźniony. Do tego czasu sprawa pozostaje otwarta.";
     if(v.safetyConfirmed&&v.safety?.closedAt!=null){
       el("headline").textContent="Kontakt potwierdzony w pętli bezpieczeństwa";
       el("detail").textContent=v.safety.closedBy+" potwierdził kontakt. Pętla zatrzymana. To nie jest potwierdzenie udzielenia pomocy.";
     }
   }else if(role==="D"&&!["idle","contacted"].includes(v.phase)){
     el("headline").textContent="Kolejka dyżuru jest pusta";
     el("detail").textContent="Dyżur GlukoCare dostaje sprawę dopiero wtedy, gdy opiekunowie A i B nie potwierdzą kontaktu w swoim czasie.";
   }
 }
 el("statusCard").dataset.desk=v.deskPhase||"";
 const seenNode=el("patientSeenInfo");seenNode.hidden=!v.patientSeen;
 if(v.patientSeen)seenNode.textContent=(role?"Pacjent potwierdził na telefonie, że widzi alarm":"Potwierdziłeś na telefonie, że widzisz alarm")+" ("+tz.format(v.patientSeen)+"). To nie jest kontakt z opiekunem i nie zamyka sprawy.";
 const back=v.received!=null&&v.level?.key==="in_range"&&v.phase!=="contacted"&&v.deskPhase!=="confirmed"&&v.safety?.closedAt==null;
 el("recoverNote").hidden=!back;
 const arrow=el("arrow");arrow.hidden=!v.direction;if(v.direction){arrow.textContent=v.direction.arrow;arrow.setAttribute("title",v.direction.label);arrow.setAttribute("aria-label","Kierunek: "+v.direction.label);}
 const level=el("level");level.hidden=!v.level;if(v.level){level.textContent=v.level.text;level.dataset.level=v.level.key;}
 // The same reading inside the patient's controls, so the effect of a tap is seen without scrolling.
 const now=el("pilotNow"),last=v.samples?.at(-1);now.hidden=last==null||carer;
 if(last!=null)now.textContent="Teraz: "+last+" mg/dL"+(v.direction?" "+v.direction.arrow:"")+(v.level?" · "+v.level.text:"")+(v.sensorStale?" · ostatni dostępny odczyt":"");
 now.dataset.level=v.level?.key??"";
 const loop=el("safety");loop.hidden=!v.safety;
 if(v.safety){loop.dataset.state=v.safety.closedAt!=null?"closed":"open";loop.textContent=v.safety.text;}
 const sm=v.summary,mNode=el("metrics");
 mNode.hidden=!sm?.percent;
 {const mc=el("metricsCard");if(mc)mc.hidden=mNode.hidden;}
 if(sm?.percent){
   const p=/** @param {number} x */ x=>Math.round(x)+"%";
   mNode.textContent="Z odczytów demo: w zakresie 70–180 mg/dL "+p(sm.percent.inRange)+", poniżej 70: "+p(sm.percent.below)+", powyżej 180: "+p(sm.percent.above)+
     ". Aktywność sensora "+p(sm.activePercent)+"."+
     (sm.sufficient?" CV "+p(/** @type {number} */ (sm.cvPercent))+", GMI "+/** @type {number} */ (sm.gmiPercent).toFixed(1)+"%.":" Za mało danych do oceny ("+sm.insufficientBecause.join(", ")+"), więc bez CV i GMI.");
 }
 const own=ownership(v),ownNode=el("owner");
 ownNode.hidden=!own;if(own){ownNode.dataset.state=own[0];ownNode.textContent=own[1];}
 const steps=stages(v),stageNode=el("stages"),stageKey=JSON.stringify(steps);
 stageNode.hidden=!steps;
 if(steps&&stageNode.dataset.key!==stageKey){
   stageNode.dataset.key=stageKey;
   stageNode.replaceChildren(...steps.map(([name,state])=>{
     const li=document.createElement("li");li.textContent=name;li.setAttribute("data-state",state);
     if(state==="now")li.setAttribute("aria-current","step");
     return li;
   }));
 }
 el("scenarioTag").hidden=!variant;
 if(variant)el("scenarioTag").textContent=labels[variant]+(v.scenarioComplete?" · koniec pokazu":" · odtwarzanie demo");
 el("lateA").hidden=!(v.lateA&&role==="A");
 el("manualTimeline").hidden=!!variant;el("showTimeline").hidden=!variant;
 const tKey=(v.run||"")+":"+(v.timeline?.length||0);
 if(tKey!==lastTimeline){
   lastTimeline=tKey;
   el("timeline").replaceChildren(...(v.timeline||[]).map(event=>{
      // One event: the clock time and who on the first line, what happened under it (2026-12-29: "+0 sSystem:" ran
      // together). The offset from the start stays as a small note for the demo.
      const li=document.createElement("li"), time=document.createElement("time"), message=document.createElement("span"), who=document.createElement("strong"), off=document.createElement("small");
      time.textContent=tz.format(event.at);
      time.setAttribute("datetime",new Date(event.at).toISOString());
      who.textContent=event.actor;off.textContent="+"+dur.format(event.offset/1000)+" s";
      message.textContent=event.label;li.append(time,who,off,message);return li;
   }));
 }
 readingLabels(v);
 el("caseCard").hidden=role==="R"||!v.run;
 if(caseRun!==null&&v.run!==caseRun){caseRun=null;el("caseOut").hidden=true;el("casePrint").hidden=true;el("caseShow").textContent="Pokaż przebieg sprawy";}
 for(const id of /** @type {const} */ (["sensorLost","received","backupAt","accepted","contacted","firstAccepted","failedA","failedB","timedA","timedB","deskStart","deskTaken","deskAttempt","deskMissed","deskEnded"])){
   const value=v[id];
   el(id).textContent=value?tz.format(value)+(id==="accepted"||id==="contacted"?" · "+dur.format((value-/** @type {number} */ (v.received))/1000)+" s":""):"—";
 }
 el("backupRow").hidden=!v.backupAt;
 for(const id of /** @type {const} */ (["sensorLost","firstAccepted","failedA","failedB","timedA","timedB","deskStart","deskTaken","deskAttempt","deskMissed","deskEnded"]))el(id+"Row").hidden=!v[id];
 el("deskEndedLabel").textContent=(v.deskPhase==="confirmed"?"Dyżur: kontakt potwierdzony":"Dyżur: brak kontaktu")+(v.deskLate?" (po terminie)":"");
 el("acceptedLabel").textContent=v.acceptedBy?"Przejęcie · Opiekun "+v.acceptedBy:"Przejęcie alertu";
 setWave(waveState(v,online));
 plot(v);if(v.sensorStale)el("sampleInfo").textContent="Trend zatrzymany";controls();famPhone(v);
}
// Decorative wave behind the reading card. Its colour and motion come only from the real state:
// open alert, someone owns it, flow closed, sensor data stale, server unreachable. It never implies an outcome.
/** @type {Record<string, number[]>} */
const WAVE={idle:[139,92,246,.3,.6,9],monitoring:[167,139,250,.5,1,11],owned:[192,132,252,.5,.8,10],alert:[251,113,133,.6,1.8,15],closed:[94,234,212,.35,.4,6],stale:[148,143,170,.35,0,3],lost:[148,143,170,.25,0,3]};
/** @param {LiveState|null} v @param {boolean} ok */
function waveState(v,ok){
 if(!ok)return "lost";
 if(v?.sensorStale)return "stale";
 const desk=v?.deskPhase;
 if(v?.safety?.closedAt!=null)return "closed";
 if(desk)return desk==="confirmed"?"closed":desk==="owned"||desk==="attempted"?"owned":"alert";
 const phase=v?.phase;
 return phase==="contacted"?"closed":phase==="accepted"?"owned":/** @type {(string|undefined)[]} */ (["alert","backup","unclaimed","no_contact"]).includes(phase)?"alert":phase==="monitoring"?"monitoring":"idle";
}
const waveCanvas=el("wave"),waveCtx=waveCanvas.getContext?.("2d");
let waveRaf=0,waveT=0,waveLast=0;
function drawWave(){
 const [r,g,b,a,,amp]=WAVE[el("readingCard").dataset.wave]||WAVE.idle;
 const dpr=Math.min(2,globalThis.devicePixelRatio||1),w=waveCanvas.clientWidth,h=waveCanvas.clientHeight;
 if(!w||!h)return;
 if(waveCanvas.width!==Math.round(w*dpr)||waveCanvas.height!==Math.round(h*dpr)){waveCanvas.width=Math.round(w*dpr);waveCanvas.height=Math.round(h*dpr);}
 waveCtx.setTransform(dpr,0,0,dpr,0,0);waveCtx.clearRect(0,0,w,h);
 for(let k=2;k>=0;k--){
   waveCtx.beginPath();
   for(let x=0;x<=w+6;x+=6){const y=h*(.7-k*.06)+Math.sin(x/(90+k*40)+waveT*(1+k*.35)+k*1.7)*amp*(1-k*.2);x?waveCtx.lineTo(x,y):waveCtx.moveTo(x,y);}
   waveCtx.lineTo(w,h);waveCtx.lineTo(0,h);waveCtx.closePath();
   waveCtx.fillStyle="rgba("+r+","+g+","+b+","+(a*(.22-k*.06))+")";waveCtx.fill();
 }
}
/** @param {number} t */
function waveFrame(t){
 waveRaf=0;
 const speed=(WAVE[el("readingCard").dataset.wave]||WAVE.idle)[4],moving=speed>0&&!reduced.matches&&!document.hidden;
 if(moving&&waveLast)waveT+=Math.min(.1,(t-waveLast)/1000)*speed;
 waveLast=moving?t:0;
 drawWave();
 if(moving)waveRaf=requestAnimationFrame(waveFrame);
}
function kickWave(){if(waveCtx&&!waveRaf)waveRaf=requestAnimationFrame(waveFrame);}
/** @param {string} state */
function setWave(state){
 if(el("readingCard").dataset.wave===state)return;
 el("readingCard").dataset.wave=state;kickWave();
}
if(waveCtx){addEventListener("resize",kickWave);document.addEventListener("visibilitychange",kickWave);reduced.addEventListener?.("change",kickWave);kickWave();}
// What the reading card says about its own age. Stale sensor data (the server says no new samples) and a lost server
// (this page cannot ask) are different things and read differently: with no server the last reading is kept, marked
// as possibly old, with the time of the last answer, and nothing claims the sensor stopped.
/** @param {LiveState|null} v */
function readingLabels(v){
 const stale=!!v?.sensorStale,lost=!online&&!!v?.samples?.length;
 el("readingCard").dataset.stale=String(stale);
 el("readingCard").dataset.server=lost?"lost":"ok";
 el("readingLabel").textContent=lost?"Ostatni odczyt z serwera (może być nieaktualny)":stale?"Ostatni dostępny odczyt":"Odczyt z symulatora";
 // One plain state for the reading (2026-12-29 UX audit, UX-06), in words, a sign and a colour: a fresh reading, the
 // last one available, no data from the sensor, no server, an open alarm, or contact confirmed (never "help given").
 const ph=v?.phase,dp=v?.deskPhase,has=!!v?.samples?.length;
 const rs=lost?["server","⚠ Brak połączenia z serwerem"]:stale?["sensor","⚠ Brak nowych danych z sensora"]:
  (ph==="contacted"||dp==="confirmed")?["contact","✓ Kontakt potwierdzony · to nie jest potwierdzenie pomocy"]:
  (["alert","backup","accepted","no_contact","unclaimed"].includes(String(ph))||["waiting","owned","attempted","unresolved","unattended","no_result"].includes(String(dp)))?["alarm","● Alarm aktywny · sprawa otwarta"]:
  has?["current","Aktualny odczyt"]:["none","Brak odczytu"];
 const rsNode=el("readState");if(rsNode){rsNode.dataset.state=rs[0];rsNode.textContent=rs[1];}
 el("sampleClock").hidden=!stale&&!lost;
 if(lost)el("sampleClock").textContent="Ostatnia odpowiedź serwera: "+(lastServerAt?tz.format(lastServerAt):"—")+". To brak połączenia z serwerem, nie utrata danych z sensora."+(stale?" Już wcześniej nie docierały nowe próbki.":"");
 else if(stale&&v?.sampleObservedAt)el("sampleClock").textContent="Godzina ostatniej próbki: "+tz.format(v.sampleObservedAt);
}
/** @param {boolean} ok */
function network(ok){
 online=ok;setWave(waveState(model,ok));el("networkBadge").textContent=ok?"Serwer online":"Brak łączności";el("network").hidden=ok;
 if(!ok)el("network").textContent=(outage()?"Symulowany brak serwera na tym urządzeniu (demo). Serwer i pozostałe widoki działają dalej. ":"")+"Widoczne dane mogą być nieaktualne. Ponawiam połączenie.";
 readingLabels(model);controls();famPhone(model);
}
/** Starts the demo outage on this device, or ends it early; either way the next poll asks the server at once. */
function toggleServerLoss(){
 outageUntil=outage()?0:Date.now()+SERVER_LOSS_MS;nextPoll=0;
 if(outage())network(false);else{controls();sync();}
}
/** @param {string} [action] @param {string} [scenario] @param {string} [trend] @returns {Promise<LiveState>} */
async function request(action,scenario,trend){
 /** @type {RequestInit & {headers: Record<string, string>}} */
 const opts={cache:"no-store",signal:AbortSignal.timeout(4500),headers:{...viewHeader}};
 if(action){opts.method="POST";opts.headers["Content-Type"]="application/json";opts.body=JSON.stringify({run:model?.run??null,role,scenario,trend});}
 const res=await liveFetch("/api/"+(action||"state"),opts);
 if(outage())throw new TypeError("Symulowany brak serwera (demo)"); // an answer that lands after the cut is not shown
 if(res.status===409){if(action==="trend"||action==="patient-seen")throw Error("409T");return request();}
 if(!res.ok)throw Error(String(res.status));
 return res.json();
}
let polling=false;
/** @param {string} [action] @param {string} [scenario] @param {string} [trend] */
async function sync(action,scenario,trend){
 if(role==="R")return; // the researcher view never reads the live simulation
 if(action&&busy)return;
 if(action){busy=true;controls();}else{if(busy||polling)return;polling=true;}
 try{const v=await request(action,scenario,trend);if(!action&&busy)return; if(!model || v.now>=model.now){lastServerAt=v.now;network(true);render(v);if(action==="start"){nextPoll=0;if(scenario)el("statusCard").scrollIntoView?.({block:"start",behavior:reduced.matches?"auto":"smooth"});}}}
 catch(e){if(action&&e instanceof Error&&e.message==="409T")pilotMessage("Ten krok nie jest już dostępny: stan symulacji się zmienił.");else if(action||!busy)network(false);}
 finally{if(action){busy=false;controls();}else{polling=false;}}
}
el("primary").onclick=()=>sync(el("primary").dataset.action);
if(el("demoStart"))el("demoStart").onclick=()=>sync("start");
el("restart").onclick=()=>sync("start",undefined,model?.scenario?undefined:model?.trend??undefined);
for(const [key] of TREND_KEYS)el("trend-"+key).onclick=()=>{
 pilotMessage("");
 const p=model?.phase;
 return p==="idle"||p==null?sync("start",undefined,key):sync("trend",undefined,key);
};
el("patientSeen").onclick=()=>sync("patient-seen");
/** @param {string} text */
function pilotMessage(text){const m=el("pilotMsg");m.hidden=!text;m.textContent=text;}
el("sensorLoss").onclick=()=>sync("sensor-loss");
/** @param {ResearchAnswer} d */
function showResearch(d){
 el("researchId").textContent=d.pseudonym?"Pseudonim uczestnika: "+d.pseudonym:"Pseudonim powstanie przy pierwszym eksporcie.";
 el("audit").replaceChildren(...(d.audit.length?d.audit:[null]).map(a=>{
   const li=document.createElement("li");
   li.textContent=!a?"Brak wpisów.":auditTime.format(a.at)+" · "+(a.action==="pseudonym"?"System: nadano pseudonim":
     a.action==="read"?"Badacz: odczyt zestawu syntetycznego 14 dni"+(a.timeZone==="UTC"?" (UTC)":a.timeZone?" (czas polski)":""):
     "Badacz: eksport "+/** @type {string} */ (a.format).toUpperCase()+(a.dataset?" (zestaw syntetyczny 14 dni)":a.sufficient?"":" (za mało danych do oceny)"));
   return li;
 }));
}
// AGP chart as SVG markup: 5–95 and 25–75 bands in one hue, median line, 70 and 180 mg/dL guides.
// Only numbers from the server go into the markup.
const AGP={w:320,h:150,l:30,r:8,t:8,b:20,lo:40,hi:400}; // the sensor range, so no band is clipped
const agpX=/** @param {number} i */ i=>AGP.l+i*(AGP.w-AGP.l-AGP.r)/96, agpY=/** @param {number} g */ g=>AGP.t+(AGP.hi-Math.min(AGP.hi,Math.max(AGP.lo,g)))*(AGP.h-AGP.t-AGP.b)/(AGP.hi-AGP.lo);
/** @param {number} m */
const hhmm=m=>String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
/** @typedef {CohortMember["agp"]} Agp */
/** @param {Agp} agp */
function agpRuns(agp){const runs=/** @type {[number, number[]][][]} */ ([]);let cur=/** @type {[number, number[]][]|null} */ (null);agp.forEach((b,i)=>{if(b){if(!cur)runs.push(cur=[]);cur.push([i,b]);}else cur=null;});return runs;}
/** @param {Agp} agp @param {string} label */
function agpSvg(agp,label){
 const f=/** @param {number} n */ n=>Math.round(n*10)/10, mid=/** @param {number} i */ i=>agpX(i+.5);
 /** @param {number} lo @param {number} hi */
 const band=(lo,hi)=>agpRuns(agp).map(run=>"M"+run.map(([i,b])=>f(mid(i))+","+f(agpY(b[hi]))).join("L")+"L"+run.slice().reverse().map(([i,b])=>f(mid(i))+","+f(agpY(b[lo]))).join("L")+"Z").join("");
 const line=agpRuns(agp).map(run=>"M"+run.map(([i,b])=>f(mid(i))+","+f(agpY(b[2]))).join("L")).join("");
 /** @param {number} g @param {string} t @param {string} [cls] */
 const guide=(g,t,cls="agp-guide")=>'<line class="'+cls+'" x1="'+AGP.l+'" x2="'+(AGP.w-AGP.r)+'" y1="'+f(agpY(g))+'" y2="'+f(agpY(g))+'"/><text class="agp-axis" x="'+(AGP.l-4)+'" y="'+f(agpY(g)+4)+'" text-anchor="end">'+t+'</text>';
 const ticks=[0,6,12,18,24].map(h=>'<text class="agp-axis" x="'+f(agpX(h*4))+'" y="'+(AGP.h-5)+'" text-anchor="'+(h===0?"start":h===24?"end":"middle")+'">'+String(h).padStart(2,"0")+':00</text>').join("");
 return '<svg class="agp" viewBox="0 0 '+AGP.w+' '+AGP.h+'" role="img" aria-label="'+label+'">'+
   '<path class="agp-outer" d="'+band(0,4)+'"/><path class="agp-inner" d="'+band(1,3)+'"/>'+guide(300,"300","agp-grid")+guide(70,"70")+guide(180,"180")+
   '<path class="agp-median" d="'+line+'"/><line class="agp-cursor" id="agpCursor" x1="0" x2="0" y1="'+AGP.t+'" y2="'+(AGP.h-AGP.b)+'" visibility="hidden"/>'+ticks+'</svg>';
}
/** @param {Agp} agp @param {number} i */
function agpReadout(agp,i){
 const b=agp[i], when=hhmm(i*15)+"–"+hhmm(i*15+15);
 return b?when+" · mediana "+b[2]+" · 25–75: "+b[1]+"–"+b[3]+" · 5–95: "+b[0]+"–"+b[4]+" mg/dL":when+" · za mało odczytów w tym przedziale";
}
/** @param {Agp} agp */
function agpTable(agp){
 const rows=[];for(let h=0;h<24;h++){const b=agp[h*4];rows.push("<tr><td>"+hhmm(h*60)+"</td>"+(b?b.map(v=>"<td>"+v+"</td>").join(""):'<td colspan="5">za mało odczytów</td>')+"</tr>");}
 return '<details class="agp-table"><summary>Tabela wartości (pełne godziny)</summary><table><thead><tr><th>Godzina</th><th>5.</th><th>25.</th><th>Mediana</th><th>75.</th><th>95.</th></tr></thead><tbody>'+rows.join("")+"</tbody></table></details>";
}
/** @type {Record<string, string>} */
const AGP_ZONE_NOTE={"Europe/Warsaw":"czas polski, z uwzględnieniem czasu letniego","UTC":"czas UTC"};
let agpZone="Europe/Warsaw",agpZoneShown="Europe/Warsaw";
/** @param {Agp} agp @param {string} id */
function agpFigure(agp,id){
 const fig=document.createElement("figure");fig.className="agp-figure";
 fig.innerHTML='<p class="agp-key"><span class="k"><i class="k-outer"></i>5.–95. percentyl</span><span class="k"><i class="k-inner"></i>25.–75. percentyl</span><span class="k"><i class="k-median"></i>mediana</span><span class="k"><i class="k-guide"></i>70 i 180 mg/dL</span></p>'+
   agpSvg(agp,"AGP "+id+" (dane syntetyczne): percentyle glukozy według pory dnia z 14 dni")+'<p class="agp-readout" aria-live="polite">Dotknij wykresu, aby zobaczyć wartości dla pory dnia ('+AGP_ZONE_NOTE[agpZoneShown]+').</p>'+agpTable(agp);
 /** @param {PointerEvent} e */
 const show=e=>{
   const svg=/** @type {SVGSVGElement} */ (fig.querySelector("svg")),box=svg.getBoundingClientRect(),x=(e.clientX-box.left)*AGP.w/box.width;
   const i=Math.max(0,Math.min(95,Math.floor((x-AGP.l)/((AGP.w-AGP.l-AGP.r)/96))));
   const c=/** @type {Element} */ (fig.querySelector(".agp-cursor"));c.setAttribute("x1",String(agpX(i+.5)));c.setAttribute("x2",String(agpX(i+.5)));c.setAttribute("visibility","visible");
   /** @type {Element} */ (fig.querySelector(".agp-readout")).textContent=agpReadout(agp,i);
 };
 // Mouse hover and a tap on a phone both show the values for that time of day.
 fig.addEventListener?.("pointermove",e=>{if(/** @type {Element} */ (e.target).closest?.("svg"))show(e);});
 fig.addEventListener?.("pointerdown",e=>{if(/** @type {Element} */ (e.target).closest?.("svg"))show(e);});
 fig.addEventListener?.("pointerleave",()=>/** @type {Element} */ (fig.querySelector(".agp-cursor")).setAttribute("visibility","hidden"));
 return fig;
}
// Stacked bar of the five disjoint bands; widths are the cohort metrics themselves, nothing is rounded into them.
/** @type {[keyof Percentages, string, string][]} */
const TIR_BANDS=[["veryLow","t-vlow","<54"],["low","t-low","54–69"],["inRange","t-in","70–180"],["high","t-high","181–250"],["veryHigh","t-vhigh",">250"]];
/** @param {Percentages} pc */
function tirBar(pc){
 const f=/** @param {number} x */ x=>dur.format(Math.round(x*10)/10)+"%";
 const label="Odsetek odczytów (mg/dL): "+TIR_BANDS.map(([k,,name])=>name+" "+f(pc[k])).join(", ");
 return '<div class="tir" role="img" aria-label="'+label.replace(/</g,"&lt;").replace(/>/g,"&gt;")+'">'+
  TIR_BANDS.filter(([k])=>pc[k]>0).map(([k,cls])=>'<i class="'+cls+'" style="flex:'+pc[k]+' 1 0"></i>').join("")+'</div>';
}
/** @param {CohortAnswer} d */
function showCohort(d){
 agpZoneShown=Object.hasOwn(AGP_ZONE_NOTE,d.timeZone)?d.timeZone:"UTC"; // label what the server computed, not what was asked
 const p=/** @param {number} x */ x=>dur.format(Math.round(x*10)/10)+"%";
 el("cohort").replaceChildren(...d.participants.map(({id,label,metrics:m,agp})=>{
   const li=document.createElement("li");
   li.textContent=id+" · "+label+": w zakresie "+p(m.percent.inRange)+", poniżej "+p(m.percent.below)+" (<54: "+p(m.percent.veryLow)+"), powyżej "+p(m.percent.above)+
     " (>250: "+p(m.percent.veryHigh)+"), aktywność sensora "+p(m.activePercent)+". "+
     (m.sufficient?"CV "+p(m.cvPercent)+", GMI "+dur.format(Math.round(m.gmiPercent*10)/10)+"%.":"Za mało danych do oceny ("+m.insufficientBecause.join(", ")+"), bez CV i GMI.");
   if(m.percent){const bar=document.createElement("div");bar.className="tir-wrap";bar.innerHTML=tirBar(m.percent);li.append(bar);}
   if(Array.isArray(agp))li.append(agpFigure(agp,id));
   return li;
 }));
}
/** @param {string} format @param {string} [dataset] */
async function exportAs(format,dataset){
 // The cohort export shows its result under the cohort, the simulation export under its own buttons.
 const ids=dataset?{msg:"cohortMsg",out:"cohortOut",link:"cohortDownload"}:{msg:"researchMsg",out:"exportOut",link:"exportDownload"};
 const msg=el(ids.msg);msg.hidden=true;
 try{
   const r=await fetch("/api/research/export",{method:"POST",headers:{...viewHeader,"Content-Type":"application/json"},body:JSON.stringify(dataset?{role,format,dataset}:{role,format})});
   /** @type {ExportAnswer} */
   const d=await r.json();
   if(!r.ok){msg.hidden=false;msg.textContent=d.error||"Eksport nie został wykonany.";return;}
   el(ids.out).hidden=false;el(ids.out).textContent=d.body;showResearch(d);
   const link=el(ids.link);
   try{link.href=URL.createObjectURL(new Blob([d.body],{type:d.contentType}));link.download=d.filename;link.hidden=false;}catch{link.hidden=true;}
 }catch{msg.hidden=false;msg.textContent="Brak połączenia z serwerem demo. Eksport nie został wykonany.";}
}
el("fhirLink").href="/api/demo/fhir?widok="+(/** @type {Record<string, string>} */ ({A:"opiekun",B:"rezerwowy",D:"dyzur",R:"badacz"})[/** @type {string} */ (role)]||"pacjent");
if(role==="R"){
 el("research").hidden=false;
 // Only pseudonymised metrics in this view: the live cards and the FHIR preview with raw readings stay hidden.
 for(const id of ["showcase","statusCard","scanner","readingCard","flowGraph","fhirNote"])el(id).hidden=true;
 el("exportCsv").onclick=()=>exportAs("csv");el("exportFhir").onclick=()=>exportAs("fhir");
 el("exportCohort").onclick=()=>exportAs("csv","synthetic-14d");
 loadCohort();
 for(const [id,zone] of [["zoneWarsaw","Europe/Warsaw"],["zoneUtc","UTC"]])el(id).onclick=()=>{
   if(agpZone===zone)return;
   agpZone=zone;el("zoneWarsaw").setAttribute("aria-pressed",String(zone==="Europe/Warsaw"));el("zoneUtc").setAttribute("aria-pressed",String(zone==="UTC"));
   return loadCohort();
 };
}
// Read the cohort first: the server logs that read, so the audit list fetched next already shows it.
function loadCohort(){
 el("cohortMsg").hidden=true;
 return fetch("/api/research/synthetic?strefa="+encodeURIComponent(agpZone),{headers:viewHeader}).then(async r=>{
   const d=await r.json().catch(()=>null);
   if(r.ok)showCohort(d);else{el("cohort").replaceChildren();el("cohortMsg").hidden=false;el("cohortMsg").textContent=d?.error||"Nie udało się wczytać zestawu.";}
 }).catch(()=>{}).finally(()=>fetch("/api/research",{headers:viewHeader}).then(r=>r.ok?r.json():null).then(d=>d&&showResearch(d)).catch(()=>{}));
}
el("serverLoss").onclick=toggleServerLoss;
// Case history (GET /api/demo/report): read on request, not polled; a new run hides the old one.
let caseRun=/** @type {string|null} */ (null);
async function showCase(){
 const msg=el("caseMsg");msg.hidden=true;
 try{
  const r=await liveFetch("/api/demo/report",{cache:"no-store",headers:viewHeader});
  const d=/** @type {CaseReportAnswer} */ (await r.json());
  if(!r.ok)throw Error(/** @type {{error?: string}} */ (/** @type {unknown} */ (d)).error||"Nie udało się.");
  caseRun=d.run;
  const st=el("caseStatus");st.textContent=d.status;st.dataset.state=d.state==="closed"?"closed":"open";
  el("caseMeta").textContent=(d.scenario?(labels[d.scenario]||(d.scenario==="manual"?"Tryb ręczny":d.scenario))+" · ":"")+"stan na "+auditTime.format(d.generatedAt);
  el("caseRows").replaceChildren(...d.rows.map(row=>{const li=document.createElement("li"),t=document.createElement("time"),span=document.createElement("span"),who=document.createElement("strong");
   t.textContent=tz.format(row.at);t.setAttribute("datetime",new Date(row.at).toISOString());who.textContent=row.actor+": ";span.append(who,row.text);li.append(t,span);return li;}));
  el("caseNotes").replaceChildren(...d.notes.map(n=>{const li=document.createElement("li");li.textContent=n;return li;}));
  el("caseOut").hidden=false;el("casePrint").hidden=false;el("caseShow").textContent="Odśwież przebieg sprawy";
 }catch(e){msg.hidden=false;msg.textContent=e instanceof TypeError?"Brak połączenia z serwerem. Przebieg sprawy nie został odczytany.":/** @type {Error} */ (e).message;}
}
el("caseShow").onclick=showCase;
// Shared demo room (/api/room): accounts that join with the host's code see the host's simulation. Joining or leaving
// changes whose simulation this page shows, so the page then loads again from scratch.
let roomRole=/** @type {string|null} */ (null);
/** @param {RoomAnswer} d */
function showRoom(d){
 const changed=roomRole!==null&&(roomRole==="member")!==(d.role==="member");
 roomRole=d.role;
 el("roomNote").textContent=d.note;
 const code=el("roomCodeShow");code.hidden=!d.code;
 if(d.code)code.textContent=(d.role==="host"?"Twój pokój: ":"Pokój: ")+d.code+" · jeszcze "+d.minutesLeft+" min (demo)";
 el("roomJoinBox").hidden=d.role!=="none";el("roomCreate").hidden=d.role==="member";el("roomMore").hidden=d.role==="member";
 el("roomCreate").textContent=d.role==="host"?"Nowy kod":"Utwórz pokój";
 el("roomLeave").hidden=d.role==="none";el("roomLeave").textContent=d.role==="host"?"Zamknij pokój":"Opuść pokój";
 if(changed)location.reload();
}
/** @param {string} [action] @param {Record<string, unknown>} [body] */
async function roomCall(action,body){
 const msg=el("roomMsg");msg.hidden=true;
 try{
  const r=await liveFetch("/api/room"+(action?"/"+action:""),action?{method:"POST",cache:"no-store",headers:{...viewHeader,"Content-Type":"application/json"},body:JSON.stringify(body||{})}:{cache:"no-store",headers:viewHeader});
  const d=await r.json();
  if(!r.ok)throw Error(d?.error||"Nie udało się.");
  showRoom(/** @type {RoomAnswer} */ (d));
 }catch(e){if(action||!(e instanceof TypeError)){msg.hidden=false;msg.textContent=e instanceof TypeError?"Brak połączenia z serwerem.":/** @type {Error} */ (e).message;}}
}
el("roomCreate").onclick=()=>roomCall("create");
el("roomJoin").onclick=()=>roomCall("join",{code:el("roomCodeInput").value});
el("roomLeave").onclick=()=>roomCall("leave");
el("casePrint").onclick=()=>globalThis.print?.();
el("failedContact").onclick=()=>sync(role==="D"?"desk-fail":"failed-contact");
for(const [id,[mode]] of Object.entries(presets))el(id).onclick=()=>sync("start",mode);
addEventListener("focus",()=>sync());document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync();});
let nextPoll=0;
function pollingDelay(){
 return model?.run && (model.scenario ? !model.scenarioComplete : !model.sensorStale && model.samples.length < model.totalSamples) ? 400 : 1000;
}
async function tick(){
 if(document.hidden||Date.now()<nextPoll)return;
 nextPoll=Date.now()+pollingDelay();
 await sync();
}
// Calculators: forms built from this table; the server computes, the page only shows the answer.
/** @type {Record<string, [string, Array<[string, string, (string[] | null)?, boolean?]>]>} */
const CALC_FORMS={
 a1c:["HbA1c ze średniej",[["meanGlucose","Średnia glikemia"],["unit","Jednostka",["mg/dL","mmol/L"]]]],
 meal:["Wymienniki WW/WBT",[["carbsG","Węglowodany ogółem (g)"],["fiberG","w tym błonnik (g)"],["proteinG","Białko (g)"],["fatG","Tłuszcz (g)"]]],
 bmi:["BMI i centyle",[["weightKg","Masa ciała (kg)"],["heightCm","Wzrost (cm)"],["ageYears","Wiek (lata, puste = dorosły)"],["sex","Płeć",["","K","M"]]]],
 egfr:["eGFR",[["creatinine","Kreatynina"],["unit","Jednostka",["mg/dL","µmol/L"]],["ageYears","Wiek (lata)"],["sex","Płeć",["","K","M"]],["heightCm","Wzrost (cm, dzieci)"]]],
 kidney:["Ryzyko nerkowe",[["egfrValue","eGFR"],["uacr","Albumina/kreatynina w moczu"],["uacrUnit","Jednostka",["mg/g","mg/mmol"]]]],
 homa:["HOMA-IR",[["glucose","Glukoza na czczo"],["unit","Jednostka",["mg/dL","mmol/L"]],["insulin","Insulina na czczo (µU/ml)"],["onInsulin","Przyjmuje insulinę",null,true]]]
};
let calcType="a1c";
function calcForm(){
 el("calcTabs").replaceChildren(...Object.entries(CALC_FORMS).map(([k,[name]])=>{const b=document.createElement("button");b.className="secondary";b.textContent=name;b.id="calc-"+k;b.setAttribute("aria-pressed",String(k===calcType));b.onclick=()=>{calcType=k;calcForm();};return b;}));
 el("calcFields").replaceChildren(...CALC_FORMS[calcType][1].map(([key,label,options,check])=>{
  const l=document.createElement("label");let f;
  if(check){l.className="check";f=document.createElement("input");f.type="checkbox";}
  else if(options){f=document.createElement("select");for(const o of options){const opt=document.createElement("option");opt.value=o;opt.textContent=o||"—";f.append(opt);}}
  else{f=document.createElement("input");f.inputMode="decimal";f.autocomplete="off";}
  f.id="cf-"+key;f.dataset.key=key;l.append(check?f:label,check?label:f);return l;}));
 el("calcOut").replaceChildren();el("calcSrc").textContent="";el("calcMsg").hidden=true;
}
function calcInput(){
 /** @type {Record<string, string|number|boolean>} */
 const input={};
 for(const f of el("calcFields").querySelectorAll("[data-key]")){
  if(f.type==="checkbox"){input[f.dataset.key]=f.checked;continue;}
  if(f.value.trim()==="")continue;
  input[f.dataset.key]=f.tagName==="SELECT"?f.value:f.value.trim();
 }
 if(calcType==="bmi"&&input.ageYears!=null){input.ageMonths=Number(String(input.ageYears).replace(",","."))*12;delete input.ageYears;}
 return input;
}
const num1=new Intl.NumberFormat("pl-PL",{maximumFractionDigits:2});
/** @param {string} type @param {CalcAnswer["result"]} result @returns {[string, string][]} */
function calcLines(type,result){
 const n=/** @param {number} x */ x=>num1.format(x);
 if(type==="a1c"){const r=/** @type {CalcResults["a1c"]} */ (result);return [["Szacowane HbA1c (eA1c)",n(r.eA1c.value)+" % ("+r.eA1c.mmolMol+" mmol/mol)"],["GMI",n(r.gmi.value)+" %"]];}
 if(type==="meal"){const r=/** @type {CalcResults["meal"]} */ (result);return [["Wymienniki węglowodanowe",n(r.ww.value)+" WW ("+n(r.ww.grams)+" g)"],["Wymienniki białkowo-tłuszczowe",n(r.wbt.value)+" WBT ("+r.wbt.kcal+" kcal)"],["Energia posiłku",r.kcal+" kcal"]];}
 if(type==="bmi"){const r=/** @type {CalcResults["bmi"]} */ (result);return [["BMI",n(r.bmi.value)+" kg/m²"],...(r.who?[/** @type {[string, string]} */ (["Centyl (WHO 2007)",n(r.who.centile)+" (z = "+n(r.who.z)+")"])]:[]),["Kategoria",/** @type {string} */ (r.category)]];}
 if(type==="egfr"){const r=/** @type {CalcResults["egfr"]} */ (result);return [["eGFR",r.value+" "+r.unit],["Metoda",r.method],["Kategoria",r.stage]];}
 if(type==="kidney"){const r=/** @type {CalcResults["kidney"]} */ (result);return [["Kategorie",r.g+" "+r.a],["Ryzyko wg KDIGO",r.risk]];}
 const r=/** @type {CalcResults["homa"]} */ (result);
 return [["HOMA-IR",n(r.value)]];
}
el("calcGo").onclick=async()=>{
 const type=calcType;
 el("calcMsg").hidden=true;el("calcOut").replaceChildren();el("calcSrc").textContent="";el("calcEv").replaceChildren();
 try{
  const res=await fetch("/api/calc/"+type,{method:"POST",cache:"no-store",headers:{...viewHeader,"Content-Type":"application/json"},body:JSON.stringify(calcInput())});
  /** @type {(CalcAnswer & {error?: string})|null} */
  const d=await res.json().catch(()=>null);
  if(type!==calcType)return;
  if(!res.ok){el("calcMsg").hidden=false;el("calcMsg").textContent=d?.error||"Nie udało się obliczyć.";return;}
  // A 200 without JSON leaves d null: ans.result then throws and the catch below reports the connection.
  const ans=/** @type {CalcAnswer} */ (d);
  const r=/** @type {CalcAnswer["result"] & CalcCommon} */ (ans.result);
  el("calcOut").replaceChildren(...calcLines(type,r).map(([k,v])=>{const li=document.createElement("li");const s=document.createElement("strong");s.textContent=v;li.append(k+": ",s);return li;}));
  const src=r.source||r.eA1c?.source||r.bmi?.source;
  el("calcSrc").textContent=(ans.offline?"Policzone na tym urządzeniu, bez połączenia z serwerem. ":"")+[r.note,r.who?.source||src].filter(Boolean).join(" Źródło: ");
  el("calcEv").replaceChildren(...(ans.evidence||[]).map(e=>{const li=document.createElement("li");li.textContent="Podstawa: "+e.title+" · "+e.kind+" · pewność "+e.certainty+" ("+e.certaintyText+"), sprawdzono "+e.checked+".";return li;}));
 }catch{el("calcMsg").hidden=false;el("calcMsg").textContent="Brak połączenia z serwerem.";}
};
if(role==="R")el("calcCard").hidden=true;else calcForm();
// The evidence register is read when the card is first opened.
let evLoaded=false;
el("evDetails").ontoggle=()=>{if(!el("evDetails").open||evLoaded)return;evLoaded=true;
 fetch("/api/evidence",{headers:viewHeader}).then(r=>r.ok?r.json():Promise.reject()).then(/** @param {EvidenceAnswer} d */ d=>{
  el("evNote").textContent=d.note+" Stan rejestru: "+d.asOf+". Pewność: PT pełny tekst, S streszczenie lub wyszukiwanie, M do sprawdzenia.";
  el("evList").replaceChildren(...d.entries.map(e=>{const li=document.createElement("li"),t=document.createElement("strong"),st=document.createElement("span"),m=document.createElement("span");
   t.textContent=e.title;st.textContent=e.statement;m.className="ev-meta";
   m.textContent=" "+e.citation+(e.doi?", doi:"+e.doi:"")+(e.pmc?", "+e.pmc:"")+" · "+e.kindText+(e.grade?" · poziom "+e.grade:"")+" · pewność "+e.certainty+" · sprawdzono "+e.checked+" · przegląd do "+e.due;
   li.append(t,st,m);
   if(e.overdue){const o=document.createElement("span");o.className="ev-overdue";o.textContent=" · przegląd po terminie";li.append(o);}
   return li;}));
 }).catch(()=>{evLoaded=false;el("evNote").textContent="Nie udało się wczytać rejestru. Spróbuj ponownie po zamknięciu i otwarciu.";});
};
// Installable app. The hosted copy runs the server inside the page (window.glukoWorker), so it registers nothing.
/** @type {Partial<Navigator> & {standalone?: boolean}} */
const nav=globalThis.navigator||{};
if(nav.serviceWorker&&!globalThis.glukoWorker)nav.serviceWorker.register("/sw.js").catch(()=>{});
let installPrompt=/** @type {BeforeInstallPromptEvent|null} */ (null);
const standalone=matchMedia("(display-mode: standalone)").matches||nav.standalone===true;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=/** @type {BeforeInstallPromptEvent} */ (e);el("installCard").hidden=false;el("installBtn").hidden=false;});
addEventListener("appinstalled",()=>{installPrompt=null;el("installCard").hidden=true;});
el("installBtn").onclick=async()=>{if(!installPrompt)return;const p=installPrompt;installPrompt=null;el("installBtn").hidden=true;await p.prompt();};
if(!standalone&&!globalThis.glukoWorker&&/iPhone|iPad|iPod/.test(nav.userAgent||"")){el("installCard").hidden=false;
 el("installText").textContent="Na iPhonie: w Safari stuknij Udostępnij, potem „Do ekranu początkowego”. Bez połączenia działają tylko kalkulatory; odczyty, alerty, wiadomości i ZRM wymagają sieci.";}
// Messages: the server decides what each view may see and write; the page shows it and says what each state means.
const chatTime=new Intl.DateTimeFormat("pl-PL",{timeStyle:"short",timeZone:"Europe/Warsaw"});
let chatChannel=/** @type {string|null} */ (null),chatData=/** @type {ChatChannel|null} */ (null),chatList=/** @type {ChatTab[]} */ ([]),chatBusy=false;
// Each action the person takes counts up; a read that started before the last action is late and is not shown, so a slow
// poll cannot turn a consent or a moderator's decision back on screen (the next read shows the server's state).
let chatActs=0;
/** @param {string} path @param {object} [body] @returns {Promise<any>} JSON as the server sent it */
const chatJson=(path,body)=>liveFetch(path,{method:body?"POST":"GET",cache:"no-store",headers:body?{...viewHeader,"Content-Type":"application/json"}:viewHeader,
 body:body?JSON.stringify({...body,role}):undefined}).then(async r=>{const d=await r.json().catch(()=>null);if(!r.ok)throw Error(d?.error||"Nie udało się.");return d;});
/** @param {ChatMessageView} m */
function chatState(m){
 if(m.status==="blocked")return "Nie wysłano: "+m.reasons.join(", ")+". Takich danych nie udostępniamy w grupie.";
 if(m.status==="review")return "Czeka na moderatora ("+m.reasons.join(", ")+"). Nikt poza moderatorem jej nie widzi.";
 if(m.status==="rejected")return "Moderator nie dopuścił wiadomości.";
 return "Zapisana "+chatTime.format(m.at)+(m.readBy.length?" · przeczytali: "+m.readBy.join(", "):"");
}
/** @param {string} text */
function chatShowError(text){el("chatMsg").hidden=!text;el("chatMsg").textContent=text||"";}
function renderChatTabs(){
 el("chatTabs").replaceChildren(...chatList.map(c=>{const b=document.createElement("button");b.className="secondary";b.id="chat-"+c.id;
  b.setAttribute("aria-pressed",String(c.id===chatChannel));b.append(c.name);
  const extra=c.pending?c.pending:c.unread;if(extra){const n=document.createElement("span");n.className="n";n.textContent=String(extra);b.append(n);}
  b.onclick=()=>{chatChannel=c.id;chatShowError("");renderChatTabs();loadChannel();};return b;}));
}
/** @param {ChatChannel} v */
function renderChannel(v){
 chatData=v;
 el("chatNote").hidden=!v.note;el("chatNote").textContent=v.note||"";
 el("chatCompose").hidden=!v.canWrite;
 const parent=v.moderated&&(role==="A"||role==="B");
 el("chatConsent").hidden=!parent;
 if(parent){const on=v.consent?.granted===true;
  el("chatConsentText").textContent=on?"Zgoda na grupę: tak ("+/** @type {NonNullable<ChatChannel["consent"]>} */ (v.consent).byName+")":"Zgoda na grupę: brak";
  el("chatConsentBtn").textContent=on?"Wycofaj zgodę":"Wyrażam zgodę";el("chatConsentBtn").onclick=()=>chatAct("/api/chat/consent",{granted:!on});}
 el("chatList").replaceChildren(...v.messages.map(m=>{const li=document.createElement("li");li.dataset.status=m.status;if(m.from===chatSelf())li.className="mine";
  const who=document.createElement("p");who.className="chat-who";who.textContent=m.fromName;
  const text=document.createElement("p");text.textContent=m.text;
  const st=document.createElement("p");st.className="chat-state";st.textContent=chatState(m);
  li.append(who,text,st);
  if(v.role==="moderator"&&m.status==="review"){const box=document.createElement("div");box.className="chat-mod";
   for(const [d,label] of [["approve","Dopuść"],["reject","Odrzuć"]]){const b=document.createElement("button");b.className="secondary";b.textContent=label;b.onclick=()=>chatAct("/api/chat/decide",{id:m.id,decision:d});box.append(b);}
   li.append(box);}
  return li;}));
 el("chatList").scrollTop=1e9;
 const count=/** @type {{count?: number}} */ (v).count; // only a peek gets the count
 if(count!=null&&!v.messages.length&&v.role==="peek")el("chatNote").textContent=v.note+" Wiadomości: "+count+".";
 const last=Math.max(0,...v.messages.filter(m=>m.status==="delivered").map(m=>m.id));
 const seen=chatList.find(c=>c.id===v.id);
 if(v.role==="member"&&seen?.unread)chatJson("/api/chat/"+v.id+"/read",{upTo:last}).then(()=>loadChat(false)).catch(()=>{});
}
function chatSelf(){return role??"P";}
function loadChannel(){
 const id=chatChannel,acts=chatActs;if(!id)return Promise.resolve();
 return chatJson("/api/chat/"+id).then(/** @param {ChatChannel} v */ v=>{if(id===chatChannel&&acts===chatActs)renderChannel(v);}).catch(e=>chatShowError(e.message));
}
function loadChat(withChannel=true){
 const acts=chatActs;
 return chatJson("/api/chat").then(/** @param {{channels: ChatTab[]}} d */ d=>{if(acts!==chatActs)return;chatList=d.channels;if(!chatList.some(c=>c.id===chatChannel))chatChannel=chatList[0]?.id??null;
  renderChatTabs();if(withChannel)return loadChannel();}).catch(()=>{});
}
/** @param {string} path @param {object} body */
async function chatAct(path,body){
 if(chatBusy)return;chatBusy=true;chatShowError("");
 try{/** @type {{message?: unknown, channel: ChatChannel}} */
  const d=await chatJson(path,body);chatActs++;if(d.channel.id===chatChannel)renderChannel(d.channel);await loadChat(false);return d;}
 catch(e){chatShowError(/** @type {Error} */ (e).message);}finally{chatBusy=false;}
}
el("chatSend").onclick=async()=>{
 const text=el("chatText").value;if(!text.trim())return;
 const d=await chatAct("/api/chat/"+chatChannel+"/send",{text});
 if(d)el("chatText").value="";
};
if(role!=="R"){sync();setInterval(tick,100);}
// ZRM and facilities: the map and lists come from the server; the case is read every second while a run exists.
const kmFmt=new Intl.NumberFormat("pl-PL",{minimumFractionDigits:1,maximumFractionDigits:1});
const clock=new Intl.DateTimeFormat("pl-PL",{timeStyle:"medium",timeZone:"Europe/Warsaw"});
let zrmPlace="dom",zrmSeen=0,zrmAsked=0,zrmBusy=false;
/** @type {Record<string, [string, string]>} */
const ZRM_ACTIONS={prepare:["/api/zrm/prepare","Przygotuj zgłoszenie (symulacja)"],handover:["/api/zrm/handover","Przekaż dyspozytorowi (symulacja)"],"dispatcher-accept":["/api/zrm/dispatcher-accept","Pokaz: dyspozytor przyjął"]};
/** @param {string} tag @param {Record<string, string|number>} attrs @param {string} [text] */
function svgEl(tag,attrs,text){const e=document.createElementNS(SVG_NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!=null)e.textContent=text;return e;}
/** @param {PlacesAnswer} d */
function renderPlaces(d){
 el("zrmPlaces").replaceChildren(...d.positions.map(p=>{const b=document.createElement("button");b.className="secondary";b.id="place-"+p.id;b.textContent=p.name;
  b.setAttribute("aria-pressed",String(p.id===zrmPlace));b.onclick=()=>{zrmPlace=p.id;loadPlaces();};return b;}));
 const X=/** @param {number} v */ v=>5+v*9,Y=/** @param {number} v */ v=>95-v*9,nodes=/** @type {Element[]} */ ([]);
 // Labels of points near the right edge go to their left, so they stay inside the map.
 /** @param {{x: number, y: number}} p @param {number} dy @param {string} t */
 const label=(p,dy,t)=>svgEl("text",p.x>6.5?{x:X(p.x)-3,y:Y(p.y)+dy,"text-anchor":"end"}:{x:X(p.x)+3,y:Y(p.y)+dy},t);
 for(let i=0;i<=10;i+=2)nodes.push(svgEl("line",{class:"grid",x1:X(i),y1:Y(0),x2:X(i),y2:Y(10)}),svgEl("line",{class:"grid",x1:X(0),y1:Y(i),x2:X(10),y2:Y(i)}));
 for(const p of d.zrm)nodes.push(svgEl("rect",{class:"zrm",x:X(p.x)-2,y:Y(p.y)-2,width:4,height:4}),label(p,1,p.name));
 for(const p of d.clinics)nodes.push(svgEl("circle",{class:"clinic",cx:X(p.x),cy:Y(p.y),r:1.8}),label(p,1,p.short||p.name));
 nodes.push(svgEl("circle",{class:"me",cx:X(d.position.x),cy:Y(d.position.y),r:2.4}),label(d.position,d.position.y<3?-3:5,d.position.name));
 el("zrmMap").replaceChildren(...nodes);
 const li=/** @param {string} t */ t=>{const e=document.createElement("li");e.textContent=t;return e;};
 el("zrmStations").replaceChildren(...d.zrm.map(p=>li(p.name+" · "+kmFmt.format(p.km)+" km")));
 el("zrmClinics").replaceChildren(...d.clinics.map(p=>li(p.name+" · "+kmFmt.format(p.km)+" km · "+(p.openNow?"otwarta teraz":"zamknięta teraz")+" ("+p.hours+")")));
 el("zrmNote").textContent=d.note+" "+d.town+".";
}
function loadPlaces(){const want=zrmPlace;return fetch("/api/places?miejsce="+encodeURIComponent(want),{headers:viewHeader}).then(r=>r.ok?r.json():null).then(/** @param {PlacesAnswer|null} d */ d=>{if(d&&want===zrmPlace)renderPlaces(d);}).catch(()=>{});}
/** @param {ZrmAnswer} z */
function renderZrm(z){
 el("zrmCase").hidden=!z.open;el("zrmCase").dataset.phase=z.phase;
 if(!z.open)return;
 el("zrmTitle").textContent=z.title;
 el("zrmText").textContent=z.text+(z.secondsLeft!=null?" Zostało "+z.secondsLeft+" s.":"");
 const r=z.report,items=[];
 if(r){
  items.push("Pacjent: "+r.patient);
  items.push(r.lastReading?"Ostatni odczyt: "+r.lastReading.value+" "+r.lastReading.unit+", sprzed "+r.lastReading.ageSeconds+" s"+(r.lastReading.stale?" (nieaktualny)":""):"Ostatni odczyt: brak");
  for(const a of r.attempts)items.push(clock.format(a.at)+" · "+a.who+": "+a.what);
  items.push("Miejsce: "+r.position.name+" · najbliższa stacja: "+r.nearestZrm.name+", "+kmFmt.format(r.nearestZrm.km)+" km w linii prostej");
  items.push(r.note);
 }else items.push(z.disclaimer);
 el("zrmReport").replaceChildren(...items.map(t=>{const e=document.createElement("li");e.textContent=t;return e;}));
 // The buttons are rebuilt only when the offered steps change: the poll runs every second, and a button replaced under
 // a tap loses the tap (seen in WebKit).
 const acts=el("zrmActions"),key=(z.run??"")+"|"+z.actions.join(",");
 if(acts.dataset.key===key)return;acts.dataset.key=key;
 acts.replaceChildren(...z.actions.map(a=>{const [path,label]=ZRM_ACTIONS[a];const b=document.createElement("button");b.className=a==="dispatcher-accept"?"secondary":"primary";b.id="zrm-"+a;b.textContent=label;
  b.onclick=()=>zrmAct(path,z.run);return b;}));
}
function loadZrm(){
 const id=++zrmAsked;
 return liveFetch("/api/zrm",{cache:"no-store",headers:viewHeader}).then(r=>r.ok?r.json():null).then(/** @param {ZrmAnswer|null} z */ z=>{if(z&&id>zrmSeen){zrmSeen=id;renderZrm(z);}}).catch(()=>{});
}
/** @param {string} path @param {string|null} run */
async function zrmAct(path,run){
 if(zrmBusy)return;zrmBusy=true;el("zrmMsg").hidden=true;
 try{
  const res=await liveFetch(path,{method:"POST",cache:"no-store",headers:{...viewHeader,"Content-Type":"application/json"},body:JSON.stringify({run,role,place:zrmPlace})});
  /** @type {(ZrmAnswer & {error?: string})|null} */
  const d=await res.json().catch(()=>null);
  if(!res.ok){el("zrmMsg").hidden=false;el("zrmMsg").textContent=d?.error||"Nie udało się.";}
  else{zrmSeen=++zrmAsked;renderZrm(/** @type {ZrmAnswer} */ (d));} // null throws: reported as no connection
 }catch{el("zrmMsg").hidden=false;el("zrmMsg").textContent="Brak połączenia z serwerem.";}
 finally{zrmBusy=false;}
}
if(role==="R")el("zrmCard").hidden=true;else{loadPlaces();loadZrm();setInterval(()=>{if(!document.hidden&&!zrmBusy)loadZrm();},1000);}
if(role==="R")el("chatCard").hidden=true;else{loadChat();setInterval(()=>{if(!document.hidden&&!chatBusy)loadChat();},3000);}
// The room card last, so the live state is the first thing the page asks for.
if(role!=="R"){el("roomCard").hidden=false;roomCall();}
