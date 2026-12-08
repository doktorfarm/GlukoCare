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
const role=view==="opiekun"?"A":view==="rezerwowy"?"B":view==="dyzur"?"D":view==="badacz"?"R":null;
const carer=role!==null;
const viewHeader={"X-GlukoCare-View":role??"P"};
el(role==="A"?"carer":role==="B"?"backup":role==="D"?"desk":role==="R"?"researcher":"patient").setAttribute("aria-current","page");
let model=null,reading="",busy=false,online=false;
let frame=null,activeRun=null,drawIndex=-1;
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const SVG_NS="http://www.w3.org/2000/svg";
const tz=new Intl.DateTimeFormat("pl-PL",{timeStyle:"medium",timeZone:"Europe/Warsaw"});
const auditTime=new Intl.DateTimeFormat("pl-PL",{dateStyle:"short",timeStyle:"medium",timeZone:"Europe/Warsaw"});
const dur=new Intl.NumberFormat("pl-PL",{maximumFractionDigits:1});
const presets={goQuick:["quick","Szybka reakcja"],goDelivery:["delivery","Alert nie dotarł"],goContact:["no_contact","Przejęty bez kontaktu"],goSensor:["sensor_loss","Utrata danych z sensora"],goDesk:["desk","Eskalacja do dyżuru"],goDeskFail:["desk_fail","Dyżur bez kontaktu"],goUnknown:["unknown","Brak potwierdzenia dostawy"]};
const labels=Object.fromEntries(Object.values(presets));
let lastTimeline="";
const deskCopy={
 waiting:["Sprawa czeka na dyżur demo","Opiekunowie nie potwierdzili kontaktu. Nikt z dyżuru jeszcze nie przejął sprawy."],
 owned:["Dyżur demo przejął sprawę","Nie odnotowano jeszcze próby kontaktu."],
 attempted:["Dyżur demo zapisał próbę kontaktu","Nie potwierdzono jeszcze wyniku."],
 confirmed:["Kontakt potwierdzony przez dyżur demo","Kończymy obieg alertu. To nie jest potwierdzenie udzielenia pomocy."],
 unresolved:["Dyżur demo nie nawiązał kontaktu","Sprawa pozostaje otwarta. Nie wysłano jej do służb."],
 unattended:["Dyżur demo nie przejął sprawy","Sprawa pozostaje otwarta. Nikt nie potwierdził kontaktu."],
 no_result:["Brak wyniku od dyżuru demo","Sprawa pozostaje otwarta. Nie można uznać, że doszło do kontaktu."]
};
const deskAction={waiting:"desk-accept",owned:"desk-attempt",attempted:"desk-confirm"};
const actionLabels={start:"Uruchom symulację",accept:"Przejmuję alert",contact:"Potwierdź kontakt demo",
 "desk-accept":"Przejmuję sprawę", "desk-attempt":"Zapisz próbę kontaktu", "desk-confirm":"Potwierdź kontakt demo"};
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
 const mode=!online?"lost":model?.deskPhase==="confirmed"?"ack":({monitoring:"scan",sensor_stale:"stale",alert:"alert",backup:"alert",unclaimed:"unclaimed",no_contact:"no_contact",accepted:"ack",contacted:"ack"}[model?.phase]||"idle");
 const node=el("scanner");
 if(node.dataset.signal===mode)return;
 node.dataset.signal=mode;
 el("signalText").textContent={lost:"Brak połączenia z serwerem",stale:"Brak nowych danych z sensora",scan:"Odczyt z czujnika demo",alert:"Alert zapisany na serwerze",ack:"Potwierdzenie zapisane",unclaimed:"Brak reakcji na alert",no_contact:"Brak kontaktu",idle:"Gotowy do symulacji"}[mode];
}
function controls(){
 scannerState();
 const phase=online?(model?.phase||"idle"):"lost";
 const graphPhase=phase==="backup"?"alert":phase;
 const graph=el("flowGraph");
 const graphKey=phase+(model?.failedA?":A":"")+(model?.deliveryA||"")+":"+(model?.deskPhase||"");
 if(graph.dataset.key!==graphKey){
  graph.dataset.key=graphKey;graph.dataset.result=phase;graph.dataset.flow=graphPhase;
  el("flowText").textContent={idle:"Uruchom symulację, aby zobaczyć przepływ.",monitoring:"Sensor demo przekazuje odczyt do serwera.",sensor_stale:"Nie docierają nowe odczyty. Ostatnia próbka zachowała swój czas.",alert:"Alert jest widoczny we wszystkich widokach.",backup:model?.deliveryA==="failed"?"Potwierdzony błąd dostawy do A. System próbuje u B.":model?.deliveryA==="unknown"?"Brak potwierdzenia dostawy do A. System próbuje u B.":model?.failedA?"Opiekun A nie nawiązał kontaktu. Teraz alert czeka na B.":"Brak reakcji opiekuna A. Teraz alert czeka na opiekuna B.",no_contact:"Nie potwierdzono kontaktu. Sprawa pozostaje otwarta.",unclaimed:"Żaden opiekun nie przejął alertu.",accepted:"Opiekun przejął alert. Kontakt nie jest jeszcze potwierdzony.",contacted:"Potwierdzenie kontaktu jest już widoczne u pacjenta.",lost:"Brak połączenia. Schemat nie pokazuje aktualnego stanu."}[phase];
  if(online&&model?.deskPhase==="confirmed")el("flowText").textContent="Dyżur demo potwierdził kontakt. To nie jest potwierdzenie udzielenia pomocy.";
 }
 const p=model?.phase;const playing=Boolean(model?.scenario);
 el("showcase").hidden=carer;
 for(const id of Object.keys(presets))el(id).disabled=busy||!online;
 const action=playing?null:role==="D"?(deskAction[model?.deskPhase]||(model?.deskPhase==="no_result"&&model?.deskAttempt!=null?"desk-confirm":null)):carer?(model?.target===role?"accept":p==="accepted"&&model?.acceptedBy===role?"contact":null):p==="idle"?"start":null;
 const b=el("primary"); b.hidden=!action;if(action){b.dataset.action=action;b.textContent=actionLabels[action]+(action==="desk-confirm"&&model?.deskPhase==="no_result"?" (po terminie)":"");}
 const timer=el("demoTimer");
 const seconds=model?.deskSeconds??model?.familySeconds??model?.secondsLeft;
 timer.hidden=!online||seconds==null;
 if(!timer.hidden)timer.textContent=(model?.deskSeconds!=null?"Czas na następny krok dyżuru: ":model?.familySeconds!=null?"Czas na zapis wyniku kontaktu: ":model.target==="A"?"Do przekazania opiekunowi B: ":"Do końca oczekiwania: ")+seconds+" s (demo)";
 el("testHint").hidden=carer||p!=="idle";
 const failed=el("failedContact");failed.hidden=action!=="contact"&&action!=="desk-confirm";
 const lose=el("sensorLoss");lose.hidden=carer||playing||p!=="monitoring"||model?.sensorLost!=null;lose.disabled=busy||!online;
 const r=el("restart"); r.hidden=carer||!p||p==="idle";r.textContent=playing?"Uruchom tryb ręczny":"Uruchom od nowa";b.disabled=r.disabled=failed.disabled=busy||!online;
}
function makeTrend(vals,total){
 const pts=vals.map((y,i)=>[34+i*(352/Math.max(1,total-1)),19+(110-y)*1.8]);
 const delta=pts.slice(1).map((p,i)=>p[1]-pts[i][1]);
 const slope=pts.map((_,i)=>{
   if(i===0)return delta[0]??0;
   if(i===pts.length-1)return delta.at(-1)??0;
   const a=delta[i-1],b=delta[i];
   return a*b>0?2*a*b/(a+b):0;
 });
 const segments=pts.slice(1).map((end,i)=>{
   const start=pts[i], dx=end[0]-start[0], min=Math.min(start[1],end[1]), max=Math.max(start[1],end[1]);
   const clamp=y=>Math.min(max,Math.max(min,y));
   return [start,[start[0]+dx/3,clamp(start[1]+slope[i]/3)],[end[0]-dx/3,clamp(end[1]-slope[i+1]/3)],end];
 });
 const line=pts.length?"M"+pts[0].join(" ")+segments.map(s=>" C"+s.slice(1).map(p=>p.join(" ")).join(" ")).join(""):"";
 return {pts,segments,line};
}
function plot(v){
 const vals=v.samples;
 const signature=(v.run||"")+":"+vals.join(",");
 if(signature===reading)return;
 reading=signature;
 if(frame!==null){cancelAnimationFrame(frame);frame=null;}
 if(activeRun!==v.run){activeRun=v.run;drawIndex=-1;}
 const {pts,segments,line}=makeTrend(vals,v.totalSamples||23);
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
 function show(x,y){
  el("trendReveal").setAttribute("width",String(Math.max(0,x-30)+.15));
  point.setAttribute("cx",x);point.setAttribute("cy",y);
 }
 if(!last){drawIndex=-1;el("trendReveal").setAttribute("width","0");return;}
 const end=pts.length-1,start=drawIndex;
 if(reduced.matches||start<0||end<=start||end-start>2||document.hidden){drawIndex=end;show(...last);return;}
 const begin=performance.now();
 function step(now){
  const progress=Math.min(1,Math.max(0,(now-begin)/220)), idx=start+(end-start)*progress;
  if(progress===1){drawIndex=end;show(...last);frame=null;return;}
  const i=Math.floor(idx),t=idx-i,u=1-t;
  const [a,b,c,d]=segments[i];
  show(a[0]+(d[0]-a[0])*t,u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]);
  frame=requestAnimationFrame(step);
 }
 frame=requestAnimationFrame(step);
}
function ownership(v){
 const p=v.phase,d=v.deskPhase;
 if(!p||["idle","monitoring","sensor_stale"].includes(p))return null;
 if(p==="contacted")return ["closed","Sprawa zamknięta: kontakt potwierdzony przez opiekuna "+(v.acceptedBy||"A")];
 if(d==="confirmed")return ["closed","Sprawa zamknięta: kontakt potwierdzony przez dyżur demo"+(v.deskLate?" (po terminie)":"")];
 if(d==="owned"||d==="attempted")return ["open","Sprawa otwarta · prowadzi: dyżur demo"];
 if(d==="no_result")return ["open","Sprawa otwarta · dyżur nie podał wyniku w terminie"];
 if(d==="waiting")return ["open","Sprawa otwarta · czeka na dyżur demo"];
 if(d==="unresolved")return ["open","Sprawa otwarta · dyżur nie nawiązał kontaktu"];
 if(p==="accepted")return ["open","Sprawa otwarta · prowadzi: opiekun "+(v.acceptedBy||"A")];
 if(p==="alert")return ["open","Sprawa otwarta · czeka na opiekuna A"];
 if(p==="backup")return ["open","Sprawa otwarta · czeka na opiekuna B"];
 return ["open","Sprawa otwarta · nikt jej nie prowadzi"];
}
function stages(v){
 const p=v.phase,d=v.deskPhase;
 if(!p||["idle","monitoring","sensor_stale"].includes(p))return null;
 const names=d?["Alert","Przejęcie","Dyżur","Kontakt"]:["Alert","Przejęcie","Kontakt"];
 const closed=p==="contacted"||d==="confirmed";
 const now=closed?names.length:d?2:p==="accepted"?1:(p==="no_contact"||p==="unclaimed")?names.length-1:0;
 const tookOver=Boolean(v.acceptedBy||v.accepted||v.firstAccepted||v.failedA||v.failedB||v.timedA||v.timedB);
 return names.map((name,i)=>[name,i<now?(name==="Przejęcie"&&!tookOver?"missed":"done"):i===now?"now":""]);
}
function render(v){
 model=v;
 const variant=v.scenario||"";
 const copyKey=[v.phase,v.acceptedBy,v.failedA,v.timedA,v.deliveryA,v.deskPhase,v.deskLate,v.deskAttempt,v.sensorLost,variant].join(":");
 if(el("statusCard").dataset.copyKey!==copyKey){
   el("statusCard").dataset.copyKey=copyKey;el("statusCard").dataset.phase=v.phase;
   const [heading,detail]=copy[v.phase]||copy.idle;
   el("headline").textContent=v.phase==="accepted"&&v.acceptedBy?"Opiekun "+v.acceptedBy+" przejął alert":
     v.phase==="backup"&&v.deliveryA==="failed"?"Alert nie dotarł do A":
     v.phase==="backup"&&v.deliveryA==="unknown"?"Nie potwierdzono dostarczenia do A":heading;
   el("detail").textContent=v.phase==="backup"&&v.deliveryA==="failed"?"Kanał zgłosił błąd dostawy. W symulacji od razu próbujemy u B.":
     v.phase==="backup"&&v.deliveryA==="unknown"?"Nie wiemy, czy A otrzymał alert. System próbuje u B.":
     v.phase==="monitoring"&&v.sensorLost?"Brak nowej próbki z sensora. Czekamy, zanim uznamy odczyt za nieaktualny.":
     v.phase==="alert"&&v.deliveryA?"Trwa próba dostarczenia alertu. Odbiór nie jest jeszcze potwierdzony.":
     v.phase==="accepted"&&v.acceptedBy===role&&carer&&!variant?"Zapisz wynik próby kontaktu.":
     v.phase==="backup"&&v.failedA?"Opiekun A nie nawiązał kontaktu. Alert czeka teraz na B.":
     v.phase==="backup"&&v.timedA?"Opiekun A nie zapisał wyniku po przejęciu. Sprawa jest teraz u B.":detail;
   if(v.deskPhase){
     [el("headline").textContent,el("detail").textContent]=deskCopy[v.deskPhase];
     if(v.deskLate)el("headline").textContent+=" (po terminie)";
     if(v.deskPhase==="no_result"&&v.deskAttempt)el("detail").textContent="Termin minął. Dyżur może jeszcze zapisać wynik, ale zostanie oznaczony jako spóźniony. Do tego czasu sprawa pozostaje otwarta.";
   }else if(role==="D"&&!["idle","contacted"].includes(v.phase)){
     el("headline").textContent="Kolejka dyżuru jest pusta";
     el("detail").textContent="Dyżur demo dostaje sprawę dopiero wtedy, gdy opiekunowie A i B nie potwierdzą kontaktu w swoim czasie.";
   }
 }
 el("statusCard").dataset.desk=v.deskPhase||"";
 const sm=v.summary,mNode=el("metrics");
 mNode.hidden=!sm?.percent;
 if(sm?.percent){
   const p=x=>Math.round(x)+"%";
   mNode.textContent="Z odczytów demo: w zakresie 70–180 mg/dL "+p(sm.percent.inRange)+", poniżej 70: "+p(sm.percent.below)+", powyżej 180: "+p(sm.percent.above)+
     ". Aktywność sensora "+p(sm.activePercent)+"."+
     (sm.sufficient?" CV "+p(sm.cvPercent)+", GMI "+sm.gmiPercent.toFixed(1)+"%.":" Za mało danych do oceny ("+sm.insufficientBecause.join(", ")+"), więc bez CV i GMI.");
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
      const li=document.createElement("li"), time=document.createElement("time"), message=document.createElement("span"), who=document.createElement("strong");
      time.textContent="+"+dur.format(event.offset/1000)+" s";
      time.setAttribute("datetime",new Date(event.at).toISOString());
      who.textContent=event.actor+": ";
      message.append(who,event.label);li.append(time,message);return li;
   }));
 }
 const stale=!!v.sensorStale;
 el("readingCard").dataset.stale=String(stale);
 el("readingLabel").textContent=stale?"Ostatni dostępny odczyt":"Odczyt z symulatora";
 el("sampleClock").hidden=!stale;
 if(stale&&v.sampleObservedAt)el("sampleClock").textContent="Godzina ostatniej próbki: "+tz.format(v.sampleObservedAt);
 for(const id of ["sensorLost","received","backupAt","accepted","contacted","firstAccepted","failedA","failedB","timedA","timedB","deskStart","deskTaken","deskAttempt","deskMissed","deskEnded"]){
   const value=v[id];
   el(id).textContent=value?tz.format(value)+(id==="accepted"||id==="contacted"?" · "+dur.format((value-v.received)/1000)+" s":""):"—";
 }
 el("backupRow").hidden=!v.backupAt;
 for(const id of ["sensorLost","firstAccepted","failedA","failedB","timedA","timedB","deskStart","deskTaken","deskAttempt","deskMissed","deskEnded"])el(id+"Row").hidden=!v[id];
 el("deskEndedLabel").textContent=(v.deskPhase==="confirmed"?"Dyżur: kontakt potwierdzony":"Dyżur: brak kontaktu")+(v.deskLate?" (po terminie)":"");
 el("acceptedLabel").textContent=v.acceptedBy?"Przejęcie · Opiekun "+v.acceptedBy:"Przejęcie alertu";
 setWave(waveState(v,online));
 plot(v);if(stale)el("sampleInfo").textContent="Trend zatrzymany";controls();
}
// Decorative wave behind the reading card. Its colour and motion come only from the real state:
// open alert, someone owns it, flow closed, sensor data stale, server unreachable. It never implies an outcome.
const WAVE={idle:[139,92,246,.3,.6,9],monitoring:[167,139,250,.5,1,11],owned:[192,132,252,.5,.8,10],alert:[251,113,133,.6,1.8,15],closed:[94,234,212,.35,.4,6],stale:[148,143,170,.35,0,3],lost:[148,143,170,.25,0,3]};
function waveState(v,ok){
 if(!ok)return "lost";
 if(v?.sensorStale)return "stale";
 const desk=v?.deskPhase;
 if(desk)return desk==="confirmed"?"closed":desk==="owned"||desk==="attempted"?"owned":"alert";
 const phase=v?.phase;
 return phase==="contacted"?"closed":phase==="accepted"?"owned":["alert","backup","unclaimed","no_contact"].includes(phase)?"alert":phase==="monitoring"?"monitoring":"idle";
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
function waveFrame(t){
 waveRaf=0;
 const speed=(WAVE[el("readingCard").dataset.wave]||WAVE.idle)[4],moving=speed>0&&!reduced.matches&&!document.hidden;
 if(moving&&waveLast)waveT+=Math.min(.1,(t-waveLast)/1000)*speed;
 waveLast=moving?t:0;
 drawWave();
 if(moving)waveRaf=requestAnimationFrame(waveFrame);
}
function kickWave(){if(waveCtx&&!waveRaf)waveRaf=requestAnimationFrame(waveFrame);}
function setWave(state){
 if(el("readingCard").dataset.wave===state)return;
 el("readingCard").dataset.wave=state;kickWave();
}
if(waveCtx){addEventListener("resize",kickWave);document.addEventListener("visibilitychange",kickWave);reduced.addEventListener?.("change",kickWave);kickWave();}
function network(ok){
 online=ok;setWave(waveState(model,ok));el("networkBadge").textContent=ok?"Serwer online":"Brak łączności";el("network").hidden=ok;
 if(!ok)el("network").textContent="Widoczne dane mogą być nieaktualne. Ponawiam połączenie.";
 controls();
}
async function request(action,scenario){
 /** @type {RequestInit & {headers: Record<string, string>}} */
 const opts={cache:"no-store",signal:AbortSignal.timeout(4500),headers:{...viewHeader}};
 if(action){opts.method="POST";opts.headers["Content-Type"]="application/json";opts.body=JSON.stringify({run:model?.run??null,role,scenario});}
 const res=await fetch("/api/"+(action||"state"),opts);
 if(res.status===409)return request();
 if(!res.ok)throw Error(String(res.status));
 return res.json();
}
let polling=false;
async function sync(action,scenario){
 if(role==="R")return; // the researcher view never reads the live simulation
 if(action&&busy)return;
 if(action){busy=true;controls();}else{if(busy||polling)return;polling=true;}
 try{const v=await request(action,scenario);if(!action&&busy)return; if(!model || v.now>=model.now){network(true);render(v);if(action==="start"){nextPoll=0;if(scenario)el("statusCard").scrollIntoView?.({block:"start",behavior:reduced.matches?"auto":"smooth"});}}}
 catch{if(action||!busy)network(false);}
 finally{if(action){busy=false;controls();}else{polling=false;}}
}
el("primary").onclick=()=>sync(el("primary").dataset.action);
el("restart").onclick=()=>sync("start");
el("sensorLoss").onclick=()=>sync("sensor-loss");
function showResearch(d){
 el("researchId").textContent=d.pseudonym?"Pseudonim uczestnika: "+d.pseudonym:"Pseudonim powstanie przy pierwszym eksporcie.";
 el("audit").replaceChildren(...(d.audit.length?d.audit:[null]).map(a=>{
   const li=document.createElement("li");
   li.textContent=!a?"Brak wpisów.":auditTime.format(a.at)+" · "+(a.action==="pseudonym"?"System: nadano pseudonim":
     a.action==="read"?"Badacz: odczyt zestawu syntetycznego 14 dni"+(a.timeZone==="UTC"?" (UTC)":a.timeZone?" (czas polski)":""):
     "Badacz: eksport "+a.format.toUpperCase()+(a.dataset?" (zestaw syntetyczny 14 dni)":a.sufficient?"":" (za mało danych do oceny)"));
   return li;
 }));
}
// AGP chart as SVG markup: 5–95 and 25–75 bands in one hue, median line, 70 and 180 mg/dL guides.
// Only numbers from the server go into the markup.
const AGP={w:320,h:150,l:30,r:8,t:8,b:20,lo:40,hi:400}; // the sensor range, so no band is clipped
const agpX=i=>AGP.l+i*(AGP.w-AGP.l-AGP.r)/96, agpY=g=>AGP.t+(AGP.hi-Math.min(AGP.hi,Math.max(AGP.lo,g)))*(AGP.h-AGP.t-AGP.b)/(AGP.hi-AGP.lo);
const hhmm=m=>String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
function agpRuns(agp){const runs=[];let cur=null;agp.forEach((b,i)=>{if(b){if(!cur)runs.push(cur=[]);cur.push([i,b]);}else cur=null;});return runs;}
function agpSvg(agp,label){
 const f=n=>Math.round(n*10)/10, mid=i=>agpX(i+.5);
 const band=(lo,hi)=>agpRuns(agp).map(run=>"M"+run.map(([i,b])=>f(mid(i))+","+f(agpY(b[hi]))).join("L")+"L"+run.slice().reverse().map(([i,b])=>f(mid(i))+","+f(agpY(b[lo]))).join("L")+"Z").join("");
 const line=agpRuns(agp).map(run=>"M"+run.map(([i,b])=>f(mid(i))+","+f(agpY(b[2]))).join("L")).join("");
 const guide=(g,t,cls="agp-guide")=>'<line class="'+cls+'" x1="'+AGP.l+'" x2="'+(AGP.w-AGP.r)+'" y1="'+f(agpY(g))+'" y2="'+f(agpY(g))+'"/><text class="agp-axis" x="'+(AGP.l-4)+'" y="'+f(agpY(g)+4)+'" text-anchor="end">'+t+'</text>';
 const ticks=[0,6,12,18,24].map(h=>'<text class="agp-axis" x="'+f(agpX(h*4))+'" y="'+(AGP.h-5)+'" text-anchor="'+(h===0?"start":h===24?"end":"middle")+'">'+String(h).padStart(2,"0")+':00</text>').join("");
 return '<svg class="agp" viewBox="0 0 '+AGP.w+' '+AGP.h+'" role="img" aria-label="'+label+'">'+
   '<path class="agp-outer" d="'+band(0,4)+'"/><path class="agp-inner" d="'+band(1,3)+'"/>'+guide(300,"300","agp-grid")+guide(70,"70")+guide(180,"180")+
   '<path class="agp-median" d="'+line+'"/><line class="agp-cursor" id="agpCursor" x1="0" x2="0" y1="'+AGP.t+'" y2="'+(AGP.h-AGP.b)+'" visibility="hidden"/>'+ticks+'</svg>';
}
function agpReadout(agp,i){
 const b=agp[i], when=hhmm(i*15)+"–"+hhmm(i*15+15);
 return b?when+" · mediana "+b[2]+" · 25–75: "+b[1]+"–"+b[3]+" · 5–95: "+b[0]+"–"+b[4]+" mg/dL":when+" · za mało odczytów w tym przedziale";
}
function agpTable(agp){
 const rows=[];for(let h=0;h<24;h++){const b=agp[h*4];rows.push("<tr><td>"+hhmm(h*60)+"</td>"+(b?b.map(v=>"<td>"+v+"</td>").join(""):'<td colspan="5">za mało odczytów</td>')+"</tr>");}
 return '<details class="agp-table"><summary>Tabela wartości (pełne godziny)</summary><table><thead><tr><th>Godzina</th><th>5.</th><th>25.</th><th>Mediana</th><th>75.</th><th>95.</th></tr></thead><tbody>'+rows.join("")+"</tbody></table></details>";
}
const AGP_ZONE_NOTE={"Europe/Warsaw":"czas polski, z uwzględnieniem czasu letniego","UTC":"czas UTC"};
let agpZone="Europe/Warsaw",agpZoneShown="Europe/Warsaw";
function agpFigure(agp,id){
 const fig=document.createElement("figure");fig.className="agp-figure";
 fig.innerHTML='<p class="agp-key"><span class="k"><i class="k-outer"></i>5.–95. percentyl</span><span class="k"><i class="k-inner"></i>25.–75. percentyl</span><span class="k"><i class="k-median"></i>mediana</span><span class="k"><i class="k-guide"></i>70 i 180 mg/dL</span></p>'+
   agpSvg(agp,"AGP "+id+" (dane syntetyczne): percentyle glukozy według pory dnia z 14 dni")+'<p class="agp-readout" aria-live="polite">Dotknij wykresu, aby zobaczyć wartości dla pory dnia ('+AGP_ZONE_NOTE[agpZoneShown]+').</p>'+agpTable(agp);
 const show=e=>{
   const svg=fig.querySelector("svg"),box=svg.getBoundingClientRect(),x=(e.clientX-box.left)*AGP.w/box.width;
   const i=Math.max(0,Math.min(95,Math.floor((x-AGP.l)/((AGP.w-AGP.l-AGP.r)/96))));
   const c=fig.querySelector(".agp-cursor");c.setAttribute("x1",String(agpX(i+.5)));c.setAttribute("x2",String(agpX(i+.5)));c.setAttribute("visibility","visible");
   fig.querySelector(".agp-readout").textContent=agpReadout(agp,i);
 };
 // Mouse hover and a tap on a phone both show the values for that time of day.
 fig.addEventListener?.("pointermove",e=>{if(/** @type {Element} */ (e.target).closest?.("svg"))show(e);});
 fig.addEventListener?.("pointerdown",e=>{if(/** @type {Element} */ (e.target).closest?.("svg"))show(e);});
 fig.addEventListener?.("pointerleave",()=>fig.querySelector(".agp-cursor").setAttribute("visibility","hidden"));
 return fig;
}
// Stacked bar of the five disjoint bands; widths are the cohort metrics themselves, nothing is rounded into them.
const TIR_BANDS=[["veryLow","t-vlow","<54"],["low","t-low","54–69"],["inRange","t-in","70–180"],["high","t-high","181–250"],["veryHigh","t-vhigh",">250"]];
function tirBar(pc){
 const f=x=>dur.format(Math.round(x*10)/10)+"%";
 const label="Odsetek odczytów (mg/dL): "+TIR_BANDS.map(([k,,name])=>name+" "+f(pc[k])).join(", ");
 return '<div class="tir" role="img" aria-label="'+label.replace(/</g,"&lt;").replace(/>/g,"&gt;")+'">'+
  TIR_BANDS.filter(([k])=>pc[k]>0).map(([k,cls])=>'<i class="'+cls+'" style="flex:'+pc[k]+' 1 0"></i>').join("")+'</div>';
}
function showCohort(d){
 agpZoneShown=Object.hasOwn(AGP_ZONE_NOTE,d.timeZone)?d.timeZone:"UTC"; // label what the server computed, not what was asked
 const p=x=>dur.format(Math.round(x*10)/10)+"%";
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
async function exportAs(format,dataset){
 // The cohort export shows its result under the cohort, the simulation export under its own buttons.
 const ids=dataset?{msg:"cohortMsg",out:"cohortOut",link:"cohortDownload"}:{msg:"researchMsg",out:"exportOut",link:"exportDownload"};
 const msg=el(ids.msg);msg.hidden=true;
 try{
   const r=await fetch("/api/research/export",{method:"POST",headers:{...viewHeader,"Content-Type":"application/json"},body:JSON.stringify(dataset?{role,format,dataset}:{role,format})});
   const d=await r.json();
   if(!r.ok){msg.hidden=false;msg.textContent=d.error||"Eksport nie został wykonany.";return;}
   el(ids.out).hidden=false;el(ids.out).textContent=d.body;showResearch(d);
   const link=el(ids.link);
   try{link.href=URL.createObjectURL(new Blob([d.body],{type:d.contentType}));link.download=d.filename;link.hidden=false;}catch{link.hidden=true;}
 }catch{msg.hidden=false;msg.textContent="Brak połączenia z serwerem demo. Eksport nie został wykonany.";}
}
el("fhirLink").href="/api/demo/fhir?widok="+({A:"opiekun",B:"rezerwowy",D:"dyzur",R:"badacz"}[role]||"pacjent");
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
function calcLines(type,r){
 const n=x=>num1.format(x);
 if(type==="a1c")return [["Szacowane HbA1c (eA1c)",n(r.eA1c.value)+" % ("+r.eA1c.mmolMol+" mmol/mol)"],["GMI",n(r.gmi.value)+" %"]];
 if(type==="meal")return [["Wymienniki węglowodanowe",n(r.ww.value)+" WW ("+n(r.ww.grams)+" g)"],["Wymienniki białkowo-tłuszczowe",n(r.wbt.value)+" WBT ("+r.wbt.kcal+" kcal)"],["Energia posiłku",r.kcal+" kcal"]];
 if(type==="bmi")return [["BMI",n(r.bmi.value)+" kg/m²"],...(r.who?[["Centyl (WHO 2007)",n(r.who.centile)+" (z = "+n(r.who.z)+")"]]:[]),["Kategoria",r.category]];
 if(type==="egfr")return [["eGFR",r.value+" "+r.unit],["Metoda",r.method],["Kategoria",r.stage]];
 if(type==="kidney")return [["Kategorie",r.g+" "+r.a],["Ryzyko wg KDIGO",r.risk]];
 return [["HOMA-IR",n(r.value)]];
}
el("calcGo").onclick=async()=>{
 const type=calcType;
 el("calcMsg").hidden=true;el("calcOut").replaceChildren();el("calcSrc").textContent="";el("calcEv").replaceChildren();
 try{
  const res=await fetch("/api/calc/"+type,{method:"POST",cache:"no-store",headers:{...viewHeader,"Content-Type":"application/json"},body:JSON.stringify(calcInput())});
  const d=await res.json().catch(()=>null);
  if(type!==calcType)return;
  if(!res.ok){el("calcMsg").hidden=false;el("calcMsg").textContent=d?.error||"Nie udało się obliczyć.";return;}
  const r=d.result;
  el("calcOut").replaceChildren(...calcLines(type,r).map(([k,v])=>{const li=document.createElement("li");const s=document.createElement("strong");s.textContent=v;li.append(k+": ",s);return li;}));
  const src=r.source||r.eA1c?.source||r.bmi?.source;
  el("calcSrc").textContent=(d.offline?"Policzone na tym urządzeniu, bez połączenia z serwerem. ":"")+[r.note,r.who?.source||src].filter(Boolean).join(" Źródło: ");
  el("calcEv").replaceChildren(...(d.evidence||[]).map(e=>{const li=document.createElement("li");li.textContent="Podstawa: "+e.title+" · "+e.kind+" · pewność "+e.certainty+" ("+e.certaintyText+"), sprawdzono "+e.checked+".";return li;}));
 }catch{el("calcMsg").hidden=false;el("calcMsg").textContent="Brak połączenia z serwerem.";}
};
if(role==="R")el("calcCard").hidden=true;else calcForm();
// The evidence register is read when the card is first opened.
let evLoaded=false;
el("evDetails").ontoggle=()=>{if(!el("evDetails").open||evLoaded)return;evLoaded=true;
 fetch("/api/evidence",{headers:viewHeader}).then(r=>r.ok?r.json():Promise.reject()).then(d=>{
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
let installPrompt=null;
const standalone=matchMedia("(display-mode: standalone)").matches||nav.standalone===true;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;el("installCard").hidden=false;el("installBtn").hidden=false;});
addEventListener("appinstalled",()=>{installPrompt=null;el("installCard").hidden=true;});
el("installBtn").onclick=async()=>{if(!installPrompt)return;const p=installPrompt;installPrompt=null;el("installBtn").hidden=true;await p.prompt();};
if(!standalone&&!globalThis.glukoWorker&&/iPhone|iPad|iPod/.test(nav.userAgent||"")){el("installCard").hidden=false;
 el("installText").textContent="Na iPhonie: w Safari stuknij Udostępnij, potem „Do ekranu początkowego”. Bez połączenia działają tylko kalkulatory; odczyty, alerty, wiadomości i ZRM wymagają sieci.";}
// Messages: the server decides what each view may see and write; the page shows it and says what each state means.
const chatTime=new Intl.DateTimeFormat("pl-PL",{timeStyle:"short",timeZone:"Europe/Warsaw"});
let chatChannel=null,chatData=null,chatList=[],chatBusy=false;
const chatJson=(path,body)=>fetch(path,{method:body?"POST":"GET",cache:"no-store",headers:body?{...viewHeader,"Content-Type":"application/json"}:viewHeader,
 body:body?JSON.stringify({...body,role}):undefined}).then(async r=>{const d=await r.json().catch(()=>null);if(!r.ok)throw Error(d?.error||"Nie udało się.");return d;});
function chatState(m){
 if(m.status==="blocked")return "Nie wysłano: "+m.reasons.join(", ")+". Takich danych nie udostępniamy w grupie.";
 if(m.status==="review")return "Czeka na moderatora ("+m.reasons.join(", ")+"). Nikt poza moderatorem jej nie widzi.";
 if(m.status==="rejected")return "Moderator nie dopuścił wiadomości.";
 return "Zapisana "+chatTime.format(m.at)+(m.readBy.length?" · przeczytali: "+m.readBy.join(", "):"");
}
function chatShowError(text){el("chatMsg").hidden=!text;el("chatMsg").textContent=text||"";}
function renderChatTabs(){
 el("chatTabs").replaceChildren(...chatList.map(c=>{const b=document.createElement("button");b.className="secondary";b.id="chat-"+c.id;
  b.setAttribute("aria-pressed",String(c.id===chatChannel));b.append(c.name);
  const extra=c.pending?c.pending:c.unread;if(extra){const n=document.createElement("span");n.className="n";n.textContent=String(extra);b.append(n);}
  b.onclick=()=>{chatChannel=c.id;chatShowError("");renderChatTabs();loadChannel();};return b;}));
}
function renderChannel(v){
 chatData=v;
 el("chatNote").hidden=!v.note;el("chatNote").textContent=v.note||"";
 el("chatCompose").hidden=!v.canWrite;
 const parent=v.moderated&&(role==="A"||role==="B");
 el("chatConsent").hidden=!parent;
 if(parent){const on=v.consent?.granted===true;
  el("chatConsentText").textContent=on?"Zgoda na grupę: tak ("+v.consent.byName+")":"Zgoda na grupę: brak";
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
 if(v.count!=null&&!v.messages.length&&v.role==="peek")el("chatNote").textContent=v.note+" Wiadomości: "+v.count+".";
 const last=Math.max(0,...v.messages.filter(m=>m.status==="delivered").map(m=>m.id));
 const seen=chatList.find(c=>c.id===v.id);
 if(v.role==="member"&&seen?.unread)chatJson("/api/chat/"+v.id+"/read",{upTo:last}).then(()=>loadChat(false)).catch(()=>{});
}
function chatSelf(){return role??"P";}
function loadChannel(){
 const id=chatChannel;if(!id)return Promise.resolve();
 return chatJson("/api/chat/"+id).then(v=>{if(id===chatChannel)renderChannel(v);}).catch(e=>chatShowError(e.message));
}
function loadChat(withChannel=true){
 return chatJson("/api/chat").then(d=>{chatList=d.channels;if(!chatList.some(c=>c.id===chatChannel))chatChannel=chatList[0]?.id??null;
  renderChatTabs();if(withChannel)return loadChannel();}).catch(()=>{});
}
async function chatAct(path,body){
 if(chatBusy)return;chatBusy=true;chatShowError("");
 try{const d=await chatJson(path,body);if(d.channel.id===chatChannel)renderChannel(d.channel);await loadChat(false);return d;}
 catch(e){chatShowError(e.message);}finally{chatBusy=false;}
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
const ZRM_ACTIONS={prepare:["/api/zrm/prepare","Przygotuj zgłoszenie (symulacja)"],handover:["/api/zrm/handover","Przekaż dyspozytorowi (symulacja)"],"dispatcher-accept":["/api/zrm/dispatcher-accept","Pokaz: dyspozytor przyjął"]};
function svgEl(tag,attrs,text){const e=document.createElementNS(SVG_NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!=null)e.textContent=text;return e;}
function renderPlaces(d){
 el("zrmPlaces").replaceChildren(...d.positions.map(p=>{const b=document.createElement("button");b.className="secondary";b.id="place-"+p.id;b.textContent=p.name;
  b.setAttribute("aria-pressed",String(p.id===zrmPlace));b.onclick=()=>{zrmPlace=p.id;loadPlaces();};return b;}));
 const X=v=>5+v*9,Y=v=>95-v*9,nodes=[];
 // Labels of points near the right edge go to their left, so they stay inside the map.
 const label=(p,dy,t)=>svgEl("text",p.x>6.5?{x:X(p.x)-3,y:Y(p.y)+dy,"text-anchor":"end"}:{x:X(p.x)+3,y:Y(p.y)+dy},t);
 for(let i=0;i<=10;i+=2)nodes.push(svgEl("line",{class:"grid",x1:X(i),y1:Y(0),x2:X(i),y2:Y(10)}),svgEl("line",{class:"grid",x1:X(0),y1:Y(i),x2:X(10),y2:Y(i)}));
 for(const p of d.zrm)nodes.push(svgEl("rect",{class:"zrm",x:X(p.x)-2,y:Y(p.y)-2,width:4,height:4}),label(p,1,p.name));
 for(const p of d.clinics)nodes.push(svgEl("circle",{class:"clinic",cx:X(p.x),cy:Y(p.y),r:1.8}),label(p,1,p.short||p.name));
 nodes.push(svgEl("circle",{class:"me",cx:X(d.position.x),cy:Y(d.position.y),r:2.4}),label(d.position,d.position.y<3?-3:5,d.position.name));
 el("zrmMap").replaceChildren(...nodes);
 const li=t=>{const e=document.createElement("li");e.textContent=t;return e;};
 el("zrmStations").replaceChildren(...d.zrm.map(p=>li(p.name+" · "+kmFmt.format(p.km)+" km")));
 el("zrmClinics").replaceChildren(...d.clinics.map(p=>li(p.name+" · "+kmFmt.format(p.km)+" km · "+(p.openNow?"otwarta teraz":"zamknięta teraz")+" ("+p.hours+")")));
 el("zrmNote").textContent=d.note+" "+d.town+".";
}
function loadPlaces(){const want=zrmPlace;return fetch("/api/places?miejsce="+encodeURIComponent(want),{headers:viewHeader}).then(r=>r.ok?r.json():null).then(d=>{if(d&&want===zrmPlace)renderPlaces(d);}).catch(()=>{});}
function renderZrm(z){
 el("zrmCase").hidden=!z.open;el("zrmCase").dataset.phase=z.phase;
 if(!z.open)return;
 el("zrmTitle").textContent=z.title;
 el("zrmText").textContent=z.text+(z.secondsLeft!=null?" Zostało "+z.secondsLeft+" s.":"");
 const r=z.report,items=[];
 if(r){
  items.push("Pacjentka: "+r.patient);
  items.push(r.lastReading?"Ostatni odczyt: "+r.lastReading.value+" "+r.lastReading.unit+", sprzed "+r.lastReading.ageSeconds+" s"+(r.lastReading.stale?" (nieaktualny)":""):"Ostatni odczyt: brak");
  for(const a of r.attempts)items.push(clock.format(a.at)+" · "+a.who+": "+a.what);
  items.push("Miejsce: "+r.position.name+" · najbliższa stacja: "+r.nearestZrm.name+", "+kmFmt.format(r.nearestZrm.km)+" km w linii prostej");
  items.push(r.note);
 }else items.push(z.disclaimer);
 el("zrmReport").replaceChildren(...items.map(t=>{const e=document.createElement("li");e.textContent=t;return e;}));
 el("zrmActions").replaceChildren(...z.actions.map(a=>{const [path,label]=ZRM_ACTIONS[a];const b=document.createElement("button");b.className=a==="dispatcher-accept"?"secondary":"primary";b.id="zrm-"+a;b.textContent=label;
  b.onclick=()=>zrmAct(path,z.run);return b;}));
}
function loadZrm(){
 const id=++zrmAsked;
 return fetch("/api/zrm",{cache:"no-store",headers:viewHeader}).then(r=>r.ok?r.json():null).then(z=>{if(z&&id>zrmSeen){zrmSeen=id;renderZrm(z);}}).catch(()=>{});
}
async function zrmAct(path,run){
 if(zrmBusy)return;zrmBusy=true;el("zrmMsg").hidden=true;
 try{
  const res=await fetch(path,{method:"POST",cache:"no-store",headers:{...viewHeader,"Content-Type":"application/json"},body:JSON.stringify({run,role,place:zrmPlace})});
  const d=await res.json().catch(()=>null);
  if(!res.ok){el("zrmMsg").hidden=false;el("zrmMsg").textContent=d?.error||"Nie udało się.";}
  else{zrmSeen=++zrmAsked;renderZrm(d);}
 }catch{el("zrmMsg").hidden=false;el("zrmMsg").textContent="Brak połączenia z serwerem.";}
 finally{zrmBusy=false;}
}
if(role==="R")el("zrmCard").hidden=true;else{loadPlaces();loadZrm();setInterval(()=>{if(!document.hidden&&!zrmBusy)loadZrm();},1000);}
if(role==="R")el("chatCard").hidden=true;else{loadChat();setInterval(()=>{if(!document.hidden&&!chatBusy)loadChat();},3000);}
