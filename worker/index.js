import {cgmMetrics,agpProfile} from "../lib/cgm-metrics.mjs";
import {SYNTHETIC_PROFILES,SYNTHETIC_START,SYNTHETIC_DAYS,syntheticReadings} from "../lib/synthetic-cgm.mjs";
import {WHO_BMI_FIRST_MONTH,WHO_BMI_MALE,WHO_BMI_FEMALE} from "../lib/who-bmi.mjs";
import {CALCULATORS,CalcError} from "../lib/diabetes-calc.mjs";
import {evidenceFor,evidenceList} from "../lib/evidence.mjs";
import {ZrmError,POSITIONS,positionOf,nearest,zrmView,zrmPrepare,zrmHandOver,zrmAccept} from "../lib/zrm.mjs";
import {SW_SOURCE} from "../lib/sw-source.mjs";
import {ICON_192,ICON_512} from "../lib/pwa-icons.mjs";
import {ChatError,emptyChat,overview,channelView,send,markRead,setConsent,decide,BANNER} from "../lib/chat.mjs";
const headers = {"Cache-Control":"no-store", "X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const json = (body,status=200)=>Response.json(body,{status,headers});
const error=(message,status)=>json({error:message},status);
const DELAY=6400;
const DEMO_WINDOW=10000;
const FAMILY_CONTACT_WINDOW=12000;
const DESK_WINDOW=20000;
const STALE_AFTER=2000;
const ZRM_WINDOW=15000;
const values=[109,108,106,103,100,98,95,92,89,85,82,78,74,70,66,62,59,57,56,55,55,56,57];
const interval=400;
const catalog={
  quick:[
    [0,"System","Uruchomiono fikcyjny sensor"],
    [6400,"System","Alert zapisany na serwerze",{phase:"alert",received:true}],
    [7100,"System","Telefon A potwierdził odbiór alertu"],
    [8900,"Opiekun A","Przejmuje alert",{phase:"accepted",acceptedBy:"A",accepted:true}],
    [11300,"Opiekun A","Potwierdza kontakt",{phase:"contacted",contacted:true}]
  ],
  delivery:[
    [0,"System","Uruchomiono fikcyjny sensor"],
    [6400,"System","Próba dostarczenia alertu do A",{phase:"alert",received:true,deliveryA:"pending"}],
    [7700,"System","Potwierdzony błąd dostawy do A",{phase:"backup",deliveryA:"failed",backupAt:true}],
    [8500,"System","Telefon B potwierdził odbiór alertu"],
    [10300,"Opiekun B","Przejmuje alert",{phase:"accepted",acceptedBy:"B",accepted:true}],
    [12800,"System","A wraca online i otwiera spóźniony alert. Sprawa nadal należy do B.",{lateA:true}],
    [15400,"Opiekun B","Potwierdza kontakt",{phase:"contacted",contacted:true}]
  ],
  unknown:[
    [0,"System","Uruchomiono fikcyjny sensor"],
    [6400,"System","Kanał przyjął alert dla A do wysłania. To nie jest potwierdzenie odbioru.",{phase:"alert",received:true,deliveryA:"pending"}],
    [9500,"System","Nie potwierdzono dostarczenia do A. Wysłano próbę do B.",{phase:"backup",deliveryA:"unknown",backupAt:true}],
    [10500,"System","Telefon B potwierdził odbiór alertu"],
    [13000,"Opiekun B","Przejmuje alert",{phase:"accepted",acceptedBy:"B",accepted:true}],
    [15400,"Opiekun B","Potwierdza kontakt",{phase:"contacted",contacted:true}]
  ],
  no_contact:[
    [0,"System","Uruchomiono fikcyjny sensor"],
    [6400,"System","Alert zapisany na serwerze",{phase:"alert",received:true}],
    [7200,"System","Telefon A potwierdził odbiór alertu"],
    [8900,"Opiekun A","Przejmuje alert",{phase:"accepted",acceptedBy:"A",accepted:true}],
    [11300,"Opiekun A","Nie nawiązano kontaktu. Sprawa wraca do kolejki B.",{phase:"backup",acceptedBy:null,accepted:null,failedA:true,backupAt:true}],
    [13700,"Opiekun B","Przejmuje alert",{phase:"accepted",acceptedBy:"B",accepted:true}],
    [16100,"Opiekun B","Nie nawiązano kontaktu. Sprawa pozostaje otwarta.",{phase:"no_contact",failedB:true}]
  ],
  desk:[
    [0,"System","Uruchomiono fikcyjny sensor"],
    [6400,"System","Alert zapisany na serwerze",{phase:"alert",received:true}],
    [7200,"System","Telefon A potwierdził odbiór alertu"],
    [8900,"Opiekun A","Przejmuje alert",{phase:"accepted",acceptedBy:"A",accepted:true}],
    [11300,"Opiekun A","Nie nawiązano kontaktu. Sprawa wraca do kolejki B.",{phase:"backup",acceptedBy:null,accepted:null,failedA:true,backupAt:true}],
    [13700,"Opiekun B","Przejmuje alert",{phase:"accepted",acceptedBy:"B",accepted:true}],
    [16100,"Opiekun B","Nie nawiązano kontaktu. Sprawa trafia do kolejki dyżuru demo.",{phase:"no_contact",failedB:true,deskPhase:"waiting",deskStart:true}],
    [18500,"Dyżur demo","Przejmuje sprawę",{deskPhase:"owned",deskTaken:true}],
    [21300,"Dyżur demo","Zapisuje próbę kontaktu",{deskPhase:"attempted",deskAttempt:true}],
    [24100,"Dyżur demo","Potwierdza kontakt. To nie jest potwierdzenie udzielenia pomocy.",{deskPhase:"confirmed",deskEnded:true}]
  ],
  desk_fail:[
    [0,"System","Uruchomiono fikcyjny sensor"],
    [6400,"System","Alert zapisany na serwerze",{phase:"alert",received:true}],
    [7200,"System","Telefon A potwierdził odbiór alertu"],
    [8900,"Opiekun A","Przejmuje alert",{phase:"accepted",acceptedBy:"A",accepted:true}],
    [11300,"Opiekun A","Nie nawiązano kontaktu. Sprawa wraca do kolejki B.",{phase:"backup",acceptedBy:null,accepted:null,failedA:true,backupAt:true}],
    [13700,"Opiekun B","Przejmuje alert",{phase:"accepted",acceptedBy:"B",accepted:true}],
    [16100,"Opiekun B","Nie nawiązano kontaktu. Sprawa trafia do kolejki dyżuru demo.",{phase:"no_contact",failedB:true,deskPhase:"waiting",deskStart:true}],
    [18500,"Dyżur demo","Przejmuje sprawę",{deskPhase:"owned",deskTaken:true}],
    [21300,"Dyżur demo","Zapisuje próbę kontaktu",{deskPhase:"attempted",deskAttempt:true}],
    [24100,"Dyżur demo","Nie nawiązano kontaktu. Sprawa pozostaje otwarta.",{deskPhase:"unresolved",deskEnded:true}]
  ],
  sensor_loss:[
    [0,"System","Uruchomiono fikcyjny sensor"],
    [2800,"Sensor demo","Ostatnia odebrana próbka"],
    [4800,"System","Brak nowych danych. Trend zatrzymany; nie utworzono alertu z nieaktualnych danych.",{phase:"sensor_stale",sensorStale:true}]
  ]
};
function scripted(row,now,since,index){
  const scenario=row.scenario, events=catalog[scenario], timeline=[];
  const maxIndex=scenario==="sensor_loss"?Math.min(index,7):index;
  const state={run:row.run,scenario,now,started:row.started,phase:"monitoring",received:null,accepted:null,contacted:null,
    acceptedBy:null,deskPhase:null,samples:values.slice(0,maxIndex+1),sampleMs:interval,totalSamples:values.length,
    sampleObservedAt:row.started+maxIndex*interval,timeline,scenarioComplete:since>=events.at(-1)[0]};
  for(const [offset,actor,label,patch] of events){
    if(offset>since)break;
    const at=row.started+offset;
    timeline.push({at,offset,actor,label});
    for(const [key,value] of Object.entries(patch??{})){
      state[key]=value===true&&["received","accepted","contacted","backupAt","failedA","failedB","deskStart","deskTaken","deskAttempt","deskEnded"].includes(key)?at:value;
    }
  }
  return state;
}
// Summary of the synthetic readings, computed with lib/cgm-metrics.mjs. Coverage runs until now (capped at the
// end of the stream), so a lost sensor lowers sensor activity instead of being hidden.
function summarize(state,now){
  if(!state.samples?.length||state.started==null)return state;
  const end=Math.max(state.sampleObservedAt+interval,Math.min(now,state.started+state.totalSamples*interval));
  const readings=state.samples.map((value,i)=>({t:state.started+i*interval,value}));
  state.summary=cgmMetrics(readings,{start:state.started,end,intervalMin:interval/60000});
  return state;
}
function response(row,now){return summarize(stateOf(row,now),now);}
function stateOf(row,now){
  if(!row) return {phase:"idle",samples:[],sampleMs:interval,totalSamples:values.length,now};
  const lostIndex=row.sensor_lost==null?values.length-1:Math.floor((row.sensor_lost-row.started)/interval);
  const since=Math.max(0,now-row.started), index=Math.min(values.length-1,lostIndex,Math.floor(since/interval));
  if(Object.hasOwn(catalog,row.scenario))return scripted(row,now,since,index);
  const backupStarts=row.received===null?null:(row.failed_a??row.timed_a??(row.received+DEMO_WINDOW));
  const acceptedBy=row.accepted===null?null:(row.accepted_by||"A");
  const target=backupStarts===null||acceptedBy||row.failed_b!==null?null:
    now<backupStarts ? "A" : now<backupStarts+DEMO_WINDOW ? "B" : null;
  const sensorStale=row.sensor_lost!=null&&now>=row.sensor_lost+STALE_AFTER;
  const phase=row.received===null&&sensorStale?"sensor_stale":row.contacted!==null?"contacted":(row.failed_b!==null||row.timed_b!==null)?"no_contact":
    acceptedBy?"accepted":backupStarts===null?"monitoring":target==="A"?"alert":target==="B"?"backup":(row.failed_a!==null||row.timed_a!==null)?"no_contact":"unclaimed";
  const backupAt=backupStarts!==null&&now>=backupStarts&&acceptedBy!=="A"?backupStarts:null;
  const deskStart=phase==="no_contact"||phase==="unclaimed"?(row.failed_b??row.timed_b??(backupStarts+DEMO_WINDOW)):null;
  const deskDeadline=deskStart===null?null:(row.desk_attempt??row.desk_taken??deskStart)+DESK_WINDOW;
  const deskPhase=deskStart===null?null:row.desk_result==="confirmed"?"confirmed":row.desk_result==="failed"?"unresolved":
    row.desk_taken===null?(now<deskDeadline?"waiting":"unattended"):
    now>=deskDeadline?"no_result":row.desk_attempt===null?"owned":"attempted";
  const deskLate=row.desk_ended!=null&&row.desk_attempt!=null&&row.desk_ended>=row.desk_attempt+DESK_WINDOW;
  const deskMissed=deskPhase==="no_result"||deskLate?deskDeadline:null;
  const familyDeadline=phase==="accepted"?row.accepted+FAMILY_CONTACT_WINDOW:null;
  return {sensorLost:row.sensor_lost??null,sensorStale,deskPhase,deskLate,deskMissed,deskStart,deskTaken:row.desk_taken,deskAttempt:row.desk_attempt,deskEnded:row.desk_ended,
    timedA:row.timed_a,timedB:row.timed_b,familySeconds:familyDeadline===null?null:Math.max(0,Math.ceil((familyDeadline-now)/1000)),
    deskSeconds:["waiting","owned","attempted"].includes(deskPhase)?Math.max(0,Math.ceil((deskDeadline-now)/1000)):null,
    run:row.run,now,started:row.started,sampleObservedAt:row.started+index*interval,samples:values.slice(0,index+1),sampleMs:interval,totalSamples:values.length,
    alertAt:row.received===null?null:row.started+DELAY,received:row.received,
    accepted:row.accepted,contacted:row.contacted,acceptedBy,phase,target,backupAt,failedA:row.failed_a,firstAccepted:row.failed_a_accepted,failedB:row.failed_b,
    secondsLeft:target?Math.max(0,Math.ceil((backupStarts+(target==="A"?0:DEMO_WINDOW)-now)/1000)):null
  };
}
// FHIR R4 preview following the HL7 CGM IG 1.0.0 profiles (http://hl7.org/fhir/uv/cgm), on synthetic data only.
// Codes and profile ids are copied from the IG source (input/fsh/profiles.fsh). The Patient is fictional and has no
// identifiers. This is a collection for preview, not the IG's $submit-cgm-bundle transaction.
const CGM_IG="http://hl7.org/fhir/uv/cgm/StructureDefinition/";
const FHIR_BASE="https://glukocare.demo/fhir/";
const loinc=(code,display)=>({coding:[{system:"http://loinc.org",code,display}]});
const pct=v=>({value:Math.round(v*100)/100,unit:"%",system:"http://unitsofmeasure.org",code:"%"});
// With {pseudonym}, builds the research export instead: the Patient carries only the pseudonym, there are no raw
// readings, and every id is a fresh random UUID, so nothing links the export to the run or to the preview above.
function fhirBundle(state,{pseudonym}={}){
  if(!state.samples?.length||state.started==null)return {resourceType:"Bundle",type:"collection",entry:[]};
  const research=pseudonym!=null;
  const tag={tag:[{system:"urn:glukocare:demo",code:"synthetic",display:"Synthetic observation – not for clinical use"}]};
  const idOf=suffix=>research?crypto.randomUUID():state.run+"-"+suffix;
  const pid=research?crypto.randomUUID():"demo-"+state.run, subject={reference:"Patient/"+pid};
  const entry=(resource)=>({fullUrl:FHIR_BASE+resource.resourceType+"/"+resource.id,resource});
  const out=[entry(research?{resourceType:"Patient",id:pid,meta:tag,identifier:[{system:"urn:glukocare:demo:pseudonym",value:pseudonym}]}:
    {resourceType:"Patient",id:pid,meta:tag,name:[{text:"Pacjent fikcyjny (demo)"}]})];
  if(!research)state.samples.forEach((value,i)=>out.push(entry({
    resourceType:"Observation",id:state.run+"-"+i,status:"final",meta:{...tag,profile:[CGM_IG+"cgm-sensor-reading-mass-per-volume"]},
    code:loinc("99504-3","Glucose [Mass/volume] in Interstitial fluid"),subject,
    effectiveDateTime:new Date(state.started+i*interval).toISOString(),
    valueQuantity:{value,unit:"mg/dl",system:"http://unitsofmeasure.org",code:"mg/dL"}
  })));
  const m=state.summary, day=t=>new Date(t).toISOString().slice(0,10);
  const period={start:day(m.start),end:day(m.end-1)};
  const summary=(id,profile,code,extra)=>({resourceType:"Observation",id:idOf(id),status:"final",
    meta:{...tag,profile:[CGM_IG+profile]},code,subject,effectivePeriod:period,...extra});
  const members=[
    summary("mean","cgm-summary-mean-glucose-mass-per-volume",loinc("97507-8","Glucose [Mass/volume] in Serum or Plasma by Continuous glucose monitoring"),
      {valueQuantity:{value:Math.round(m.mean*10)/10,unit:"mg/dl",system:"http://unitsofmeasure.org",code:"mg/dL"}}),
    summary("tir","cgm-summary-times-in-ranges",loinc("106793-3","Continuous glucose monitoring time in ranges panel"),{component:[
      // Slice-to-code pairs exactly as in the IG source.
      {code:loinc("104642-4"),valueQuantity:pct(m.percent.veryLow)},
      {code:loinc("104641-6"),valueQuantity:pct(m.percent.low)},
      {code:loinc("97510-2","Continuous glucose monitoring time in range"),valueQuantity:pct(m.percent.inRange)},
      {code:loinc("104640-8"),valueQuantity:pct(m.percent.high)},
      {code:loinc("104639-0"),valueQuantity:pct(m.percent.veryHigh)}]}),
    summary("gmi","cgm-summary-gmi",loinc("97506-0","Glucose management indicator by Continuous glucose monitoring"),{valueQuantity:pct(m.gmiPercent)}),
    summary("cv","cgm-summary-coefficient-of-variation",loinc("104638-2","Coefficient of variation of glucose by Continuous glucose monitoring"),{valueQuantity:pct(m.cvPercent)}),
    summary("days","cgm-summary-days-of-wear",loinc("104636-6","Continuous glucose monitoring duration of use"),
      {valueQuantity:{value:Math.round(m.days*100)/100,unit:"days",system:"http://unitsofmeasure.org",code:"d"}}),
    summary("active","cgm-summary-sensor-active-percentage",loinc("104637-4","Continuous glucose monitoring sensor wear time active"),{valueQuantity:pct(m.activePercent)})
  ];
  const note=[{text:"Definicje metryk: "+m.definitions+"."+(m.sufficient?"":" Dane niewystarczające do oceny: "+m.insufficientBecause.join("; ")+".")}];
  out.push(entry(summary("summary","cgm-summary",loinc("107931-8","Continuous glucose monitoring summary panel - Reporting Period"),
    {hasMember:members.map(r=>({reference:"Observation/"+r.id})),note})));
  for(const r of members)out.push(entry(r));
  return {resourceType:"Bundle",type:"collection",timestamp:new Date(state.now).toISOString(),entry:out};
}
// Research export (demo). Roles here are views chosen in the page, not authentication: a real study needs
// real accounts and access control (docs/badania/bramki.md). Exports hold only summary metrics under a pseudonym.
const PSEUDO_ALPHABET="0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32: no I, L, O, U
function newPseudonym(){
  const b=crypto.getRandomValues(new Uint8Array(8));
  const c=[...b].map(x=>PSEUDO_ALPHABET[x%32]).join("");
  return "GC-"+c.slice(0,4)+"-"+c.slice(4);
}
const CSV_COLUMNS=["pseudonym","synthetic","definitions","period_start","period_end","readings","expected_readings","sensor_active_percent","sufficient","insufficient_because",
  "pct_very_low","pct_low","pct_in_range","pct_tight_range","pct_high","pct_very_high","mean_mg_dl","sd_mg_dl","cv_percent","gmi_percent"];
const csvCell=v=>{const t=v==null?"":String(v);return /[",;\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;};
function researchCsvRow(m,pseudonym){
  const r2=x=>x==null?null:Math.round(x*100)/100, day=t=>new Date(t).toISOString().slice(0,10), p=m.percent;
  return [pseudonym,"true",m.definitions,day(m.start),day(m.end-1),m.readings,m.expectedReadings,r2(m.activePercent),m.sufficient?"true":"false",m.insufficientBecause.join("; "),
    r2(p?.veryLow),r2(p?.low),r2(p?.inRange),r2(p?.tightRange),r2(p?.high),r2(p?.veryHigh),r2(m.mean),r2(m.sd),r2(m.cvPercent),r2(m.gmiPercent)].map(csvCell).join(",")+"\r\n";
}
// Time zones offered for the AGP time of day. Which one a study uses is a protocol decision; the demo shows Polish time
// (with summer time) by default, and UTC for comparison. Metrics do not depend on the zone.
const AGP_ZONES={"Europe/Warsaw":"czas polski","UTC":"UTC"};
const DEFAULT_AGP_ZONE="Europe/Warsaw";
// The fixed 14-day synthetic cohort (lib/synthetic-cgm.mjs), computed once per zone: same seeds, same numbers.
const cohortCache=new Map();
function syntheticCohort(timeZone=DEFAULT_AGP_ZONE){
  if(!cohortCache.has(timeZone)){
    const start=SYNTHETIC_START,end=start+SYNTHETIC_DAYS*86400000;
    const r0=v=>v==null?null:Math.round(v);
    cohortCache.set(timeZone,SYNTHETIC_PROFILES.map(p=>{
      const readings=syntheticReadings(p);
      // AGP as [p5,p25,p50,p75,p95] per 15-minute bin of local time of day, or null for a sparse bin.
      const agp=agpProfile(readings,{timeZone}).map(b=>b.p50==null?null:[b.p5,b.p25,b.p50,b.p75,b.p95].map(r0));
      return {id:p.id,label:p.label,metrics:cgmMetrics(readings,{start,end}),agp};
    }));
  }
  return cohortCache.get(timeZone);
}
function researchCsv(m,pseudonym){return CSV_COLUMNS.join(",")+"\r\n"+researchCsvRow(m,pseudonym);}
async function researchRow(db,owner){return db.prepare("SELECT * FROM research WHERE owner=?").bind(owner).first();}
const auditView=row=>row?{pseudonym:row.pseudonym,audit:JSON.parse(row.audit).slice(-20).reverse()}:{pseudonym:null,audit:[]};
// Access policy: which view may read or change what. In the demo the user picks the view (X-GlukoCare-View header,
// or ?widok= on a plain link), so this is data minimisation, not security. With real accounts the role must come from
// the login session; viewOf changes and this table stays.
const VIEW_CODES={pacjent:"P",opiekun:"A",rezerwowy:"B",dyzur:"D",badacz:"R"};
const ACCESS={live:["P","A","B","D"],zrm:["P","A","B","D"],research:["R"],calc:["P","A","B","D"],chat:["P","A","B","D"]};
function viewOf(request,u){
  const header=request.headers.get("X-GlukoCare-View");
  if(header!=null)return Object.values(VIEW_CODES).includes(header)?header:null;
  return Object.hasOwn(VIEW_CODES,u.searchParams.get("widok"))?VIEW_CODES[u.searchParams.get("widok")]:null;
}
function denied(view,area){
  if(!view)return error("Brak widoku w żądaniu.",400);
  if(ACCESS[area].includes(view))return null;
  if(area==="calc")return error("Kalkulatory są w widokach pacjenta, opiekunów i dyżuru.",403);
  if(area==="zrm")return error("Symulacja ZRM i mapa placówek są w widokach pacjenta, opiekunów i dyżuru.",403);
  if(area==="chat")return error("Wiadomości są w widokach pacjenta, opiekunów i zespołu.",403);
  return error(area==="research"?"Dane badawcze są dostępne tylko w widoku badacza.":
    "Widok badacza nie ma dostępu do odczytów ani historii zdarzeń, tylko do eksportu metryk pod pseudonimem.",403);
}
// Append-only access log. The write succeeds only if nobody changed the list since we read it;
// a read is retried a few times, and data is never served if its log entry could not be written.
async function appendAudit(db,owner,entry,now,attempts){
  await db.prepare("INSERT INTO research(owner,pseudonym,created,audit) VALUES(?,?,?,?) ON CONFLICT(owner) DO NOTHING")
    .bind(owner,newPseudonym(),now,JSON.stringify([{at:now,role:"system",action:"pseudonym"}])).run();
  for(let i=0;i<attempts;i++){
    const before=await researchRow(db,owner);
    const appended=await db.prepare("UPDATE research SET audit=? WHERE owner=? AND audit=?")
      .bind(JSON.stringify([...JSON.parse(before.audit),entry]),owner,before.audit).run();
    if(appended.meta.changes)return before;
  }
  return null;
}
// Dose-free calculators (lib/diabetes-calc.mjs). Stateless: nothing is stored, so they work without the database.
const WHO_BMI={male:WHO_BMI_MALE,female:WHO_BMI_FEMALE,firstMonth:WHO_BMI_FIRST_MONTH};
async function calculate(request,u,view){
  const name=u.pathname.slice("/api/calc/".length);
  if(!Object.hasOwn(CALCULATORS,name))return error("Nie ma takiego kalkulatora.",404);
  if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
  const no=denied(view,"calc");if(no)return no;
  if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
    return error("Niedozwolone źródło żądania.",403);
  const raw=await request.text();
  if(raw.length>600)return error("Nieprawidłowe żądanie.",400);
  let input; try { input=JSON.parse(raw); } catch { return error("Nieprawidłowe żądanie.",400); }
  if(!input||typeof input!=="object"||Array.isArray(input))return error("Nieprawidłowe żądanie.",400);
  try { return json({calculator:name,result:CALCULATORS[name](input,WHO_BMI),evidence:evidenceFor(name)}); }
  catch(e){ if(e instanceof CalcError)return error(e.message,400); throw e; }
}
// Messaging (lib/chat.mjs). The state is one JSON row per account; every change is a conditional UPDATE on the row as
// read, retried a few times, so two sends at once both land and a late request cannot overwrite a newer state.
async function chatState(db,owner){
  const row=await db.prepare("SELECT * FROM chat WHERE owner=?").bind(owner).first();
  return row?{raw:row.state,state:JSON.parse(row.state)}:{raw:null,state:emptyChat()};
}
async function chatChange(db,owner,change){
  await db.prepare("INSERT INTO chat(owner,state) VALUES(?,?) ON CONFLICT(owner) DO NOTHING").bind(owner,JSON.stringify(emptyChat())).run();
  for(let i=0;i<4;i++){
    const {raw,state}=await chatState(db,owner);
    const out=change(state);
    if(out.state===state)return out;
    const done=await db.prepare("UPDATE chat SET state=? WHERE owner=? AND state=?").bind(JSON.stringify(out.state),owner,raw).run();
    if(done.meta.changes)return out;
  }
  return null;
}
async function chat(request,u,view,db,owner,now){
  const no=denied(view,"chat");if(no)return no;
  const parts=u.pathname.split("/").slice(3); // after /api/chat
  if(request.method==="GET"){
    const {state}=await chatState(db,owner);
    if(parts.length===0)return json({banner:BANNER,channels:overview(state,view)});
    if(parts.length===1)return json(channelView(state,parts[0],view));
    return error("Brak takiego adresu.",404);
  }
  if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
  if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
    return error("Niedozwolone źródło żądania.",403);
  const raw=await request.text();
  if(raw.length>1500)return error("Nieprawidłowe żądanie.",400);
  let args; try { args=JSON.parse(raw); } catch { return error("Nieprawidłowe żądanie.",400); }
  if(!args||typeof args!=="object")return error("Nieprawidłowe żądanie.",400);
  if((args.role??null)!==(view==="P"?null:view))return error("Rola w żądaniu nie zgadza się z widokiem.",403);
  const route=parts.join("/");
  const change=
    parts.length===2&&parts[1]==="send"?s=>{const r=send(s,{channel:parts[0],text:args.text,who:view,now});return {state:r.state,message:r.message};}:
    parts.length===2&&parts[1]==="read"?s=>markRead(s,{channel:parts[0],upTo:args.upTo,who:view}):
    route==="consent"?s=>({state:setConsent(s,{granted:args.granted,who:view,now})}):
    route==="decide"?s=>({state:decide(s,{id:args.id,decision:args.decision,who:view,now})}):null;
  if(!change)return error("Brak takiego adresu.",404);
  const out=await chatChange(db,owner,change);
  if(!out)return error("Nie udało się zapisać zmiany. Spróbuj ponownie.",409);
  const channel=parts.length===2?parts[0]:route==="consent"||route==="decide"?"grupa":null;
  return json({message:out.message,channel:channelView(out.state,channel,view)});
}
// Simulated ZRM step and nearest facilities (lib/zrm.mjs). The case is bound to the demo run and readable by every live
// view; only the desk acts. Opening hours use Polish time.
const warsawParts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Warsaw",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
const WEEKDAYS={Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6,Sun:7};
function warsawClock(t){const p=Object.fromEntries(warsawParts.formatToParts(t).map(x=>[x.type,x.value]));return {weekday:WEEKDAYS[p.weekday],minute:Number(p.hour)*60+Number(p.minute)};}
async function zrm(request,u,view,db,owner,now,state){
  const no=denied(view,"zrm");if(no)return no;
  if(u.pathname==="/api/places"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    const where=u.searchParams.has("x")?{x:u.searchParams.get("x"),y:u.searchParams.get("y")}:(u.searchParams.get("miejsce")??"dom");
    return json({...nearest(positionOf(where),warsawClock(now)),positions:Object.entries(POSITIONS).map(([id,p])=>({id,...p}))});
  }
  const row=await db.prepare("SELECT * FROM zrm WHERE owner=?").bind(owner).first();
  const kase=row?JSON.parse(row.state):null;
  const ctx={run:state.run??null,deskPhase:state.deskPhase??null,now,window:ZRM_WINDOW};
  if(u.pathname==="/api/zrm"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return json({run:ctx.run,...zrmView(kase,ctx,view)});
  }
  const step={"/api/zrm/prepare":"prepare","/api/zrm/handover":"handover","/api/zrm/dispatcher-accept":"accept"}[u.pathname];
  if(!step)return error("Brak takiego adresu.",404);
  if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
  if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
    return error("Niedozwolone źródło żądania.",403);
  const raw=await request.text();
  if(raw.length>300)return error("Nieprawidłowe żądanie.",400);
  let args; try { args=JSON.parse(raw); } catch { return error("Nieprawidłowe żądanie.",400); }
  if(!args||typeof args!=="object")return error("Nieprawidłowe żądanie.",400);
  if((args.role??null)!==(view==="P"?null:view))return error("Rola w żądaniu nie zgadza się z widokiem.",403);
  if(!ctx.run||args.run!==ctx.run)return error("Symulacja zmieniła się. Odśwież widok.",409);
  const next=step==="prepare"?zrmPrepare(kase,ctx,{who:view,place:args.place,state}):
    step==="handover"?zrmHandOver(kase,ctx,{who:view}):zrmAccept(kase,ctx,{who:view});
  await db.prepare("INSERT INTO zrm(owner,state) VALUES(?,?) ON CONFLICT(owner) DO NOTHING").bind(owner,"null").run();
  const done=await db.prepare("UPDATE zrm SET state=? WHERE owner=? AND state=?").bind(JSON.stringify(next),owner,row?row.state:"null").run();
  if(!done.meta.changes)return error("Ktoś właśnie zmienił zgłoszenie. Odśwież widok.",409);
  return json({run:ctx.run,...zrmView(next,ctx,view)});
}
// Installable app (PWA). These files hold no account data, so they are served before the login check: the browser
// fetches the manifest and icons without credentials. The service worker's own rules are in pwa/sw.js.
const MANIFEST=JSON.stringify({name:"GlukoCare (demo, dane fikcyjne)",short_name:"GlukoCare",lang:"pl",dir:"ltr",
  description:"Demonstracja opieki przy cukrzycy na fikcyjnych danych. Nie jest wyrobem medycznym.",
  start_url:"/",scope:"/",display:"standalone",background_color:"#0b0a18",theme_color:"#0b0a18",
  icons:[{src:"/icon-192.png",sizes:"192x192",type:"image/png",purpose:"any"},{src:"/icon-512.png",sizes:"512x512",type:"image/png",purpose:"any"},
    {src:"/icon-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"}]});
const png=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
const PWA_FILES={
  "/manifest.webmanifest":()=>new Response(MANIFEST,{headers:{...headers,"Cache-Control":"no-cache","Content-Type":"application/manifest+json; charset=utf-8"}}),
  "/sw.js":()=>new Response(SW_SOURCE,{headers:{...headers,"Cache-Control":"no-cache","Content-Type":"text/javascript; charset=utf-8",
    "Content-Security-Policy":"default-src 'none'; connect-src 'self'"}}),
  "/icon-192.png":()=>new Response(png(ICON_192),{headers:{...headers,"Cache-Control":"public, max-age=86400","Content-Type":"image/png"}}),
  "/icon-512.png":()=>new Response(png(ICON_512),{headers:{...headers,"Cache-Control":"public, max-age=86400","Content-Type":"image/png"}}),
};
async function handle(request,env){
  const u=new URL(request.url);
  if(Object.hasOwn(PWA_FILES,u.pathname)){
    if(request.method!=="GET"&&request.method!=="HEAD")return error("Nieobsługiwana metoda.",405);
    return PWA_FILES[u.pathname]();
  }
  const owner=request.headers.get("oai-authenticated-user-id");
  if(!owner) return error("Zaloguj się do prywatnego demo.",401);
  if(u.pathname==="/"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(page,{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'"}});
  }
  const view=viewOf(request,u);
  if(u.pathname.startsWith("/api/calc/"))return calculate(request,u,view);
  // The evidence register (lib/evidence.mjs): where thresholds and formulas come from. No account data; every view.
  if(u.pathname==="/api/evidence"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    if(!view)return error("Brak widoku w żądaniu.",400);
    return json(evidenceList(new Date(Date.now()).toISOString().slice(0,10)));
  }
  if(!env.DB) return error("Baza demo niedostępna.",503);
  const now=Date.now();
  const db=env.DB.withSession?env.DB.withSession("first-primary"):env.DB;
  const get=()=>db.prepare("SELECT * FROM demo WHERE owner = ?").bind(owner).first();
  async function advanced(){
    let row=await get();
    if(row?.scenario!=="manual")return row;
    if(row.accepted!==null&&row.contacted===null&&row.failed_b===null&&row.timed_b===null&&now>=row.accepted+FAMILY_CONTACT_WINDOW){
      const expiry=row.accepted+FAMILY_CONTACT_WINDOW;
      const isA=(row.accepted_by||"A")==="A";
      const set=isA?"timed_a=?,failed_a_accepted=accepted,accepted=NULL,accepted_by=NULL":"timed_b=?";
      await db.prepare("UPDATE demo SET "+set+" WHERE owner=? AND run=? AND accepted=? AND contacted IS NULL AND failed_b IS NULL AND timed_b IS NULL")
        .bind(expiry,owner,row.run,row.accepted).run();
      row=await get();
    }
    return row;
  }
  if(u.pathname==="/api/places"||u.pathname==="/api/zrm"||u.pathname.startsWith("/api/zrm/")){
    try { return await zrm(request,u,view,db,owner,now,response(await advanced(),now)); }
    catch(e){ if(e instanceof ZrmError)return error(e.message,e.status); throw e; }
  }
  if(u.pathname==="/api/chat"||u.pathname.startsWith("/api/chat/")){
    try { return await chat(request,u,view,db,owner,now); }
    catch(e){ if(e instanceof ChatError)return error(e.message,e.status); throw e; }
  }
  if(u.pathname==="/api/demo/fhir" && request.method==="GET"){
    const no=denied(view,"live");if(no)return no;
    return Response.json(fhirBundle(response(await get(),now)),{
      headers:{...headers,"Content-Type":"application/fhir+json; charset=utf-8"}
    });
  }
  if(u.pathname==="/api/state" && request.method==="GET"){
    const no=denied(view,"live");if(no)return no;
    let row=await advanced();
    if(row && row.scenario==="manual" && row.received===null && row.sensor_lost==null && now>=row.started+DELAY){
      await db.prepare("UPDATE demo SET received=? WHERE owner=? AND run=? AND received IS NULL AND sensor_lost IS NULL")
        .bind(now,owner,row.run).run();
      row=await get();
    }
    return json(response(row,now));
  }
  if(u.pathname.startsWith("/api/research")){const no=denied(view,"research");if(no)return no;}
  if(u.pathname==="/api/research" && request.method==="GET")return json(auditView(await researchRow(db,owner)));
  if(u.pathname==="/api/research/synthetic" && request.method==="GET"){
    const timeZone=u.searchParams.get("strefa")??DEFAULT_AGP_ZONE;
    if(!Object.hasOwn(AGP_ZONES,timeZone))return error("Nieznana strefa czasowa. Dostępne: "+Object.keys(AGP_ZONES).join(", ")+".",400);
    if(!await appendAudit(db,owner,{at:now,role:"R",action:"read",dataset:"synthetic-14d",timeZone},now,3))
      return error("Nie udało się zapisać odczytu w dzienniku. Dane nie zostały udostępnione.",409);
    return json({dataset:"synthetic-14d",days:SYNTHETIC_DAYS,agpBinMin:15,timeZone,participants:syntheticCohort(timeZone).map(({id,label,agp,metrics:{readings,expectedReadings,activePercent,sufficient,insufficientBecause,percent,mean,cvPercent,gmiPercent,definitions}})=>
      ({id,label,agp,metrics:{readings,expectedReadings,activePercent,sufficient,insufficientBecause,percent,mean,cvPercent,gmiPercent,definitions}}))});
  }
  if(u.pathname==="/api/research/export"){
    if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
    if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
      return error("Niedozwolone źródło żądania.",403);
    const raw=await request.text();
    if(raw.length>150)return error("Nieprawidłowe żądanie.",400);
    let args; try { args=JSON.parse(raw); } catch { return error("Nieprawidłowe żądanie.",400); }
    if(args?.role!=="R")return error("Eksport do badania jest dostępny w widoku badacza.",403);
    if(args.format!=="csv"&&args.format!=="fhir")return error("Nieznany format eksportu.",400);
    const cohort=args.dataset==="synthetic-14d";
    if(args.dataset!=null&&!cohort)return error("Nieznany zestaw danych.",400);
    if(cohort&&args.format!=="csv")return error("Zestaw syntetyczny eksportujemy jako CSV.",400);
    const state=cohort?null:response(await advanced(),now);
    if(!cohort&&!state.summary)return error("Brak odczytów do eksportu. Uruchom symulację.",409);
    const entry=cohort?{at:now,role:"R",action:"export",format:"csv",dataset:"synthetic-14d",participants:syntheticCohort().length}:
      {at:now,role:"R",action:"export",format:args.format,definitions:state.summary.definitions,sufficient:state.summary.sufficient};
    const before=await appendAudit(db,owner,entry,now,1);
    if(!before)return error("Dziennik zmienił się w tej chwili. Spróbuj ponownie.",409);
    const body=cohort?CSV_COLUMNS.join(",")+"\r\n"+syntheticCohort().map(p=>researchCsvRow(p.metrics,p.id)).join(""):
      args.format==="csv"?researchCsv(state.summary,before.pseudonym):JSON.stringify(fhirBundle(state,{pseudonym:before.pseudonym}),null,2);
    return json({format:args.format,filename:cohort?"glukocare-syntetyczny-14-dni.csv":"glukocare-"+before.pseudonym+(args.format==="csv"?".csv":".fhir.json"),
      contentType:args.format==="csv"?"text/csv; charset=utf-8":"application/fhir+json; charset=utf-8",body,...auditView(await researchRow(db,owner))});
  }
  const action=u.pathname.split("/").pop();
  if(u.pathname!=="/api/"+action || !["start","sensor-loss","accept","contact","failed-contact","desk-accept","desk-attempt","desk-confirm","desk-fail"].includes(action))return error("Brak takiego adresu.",404);
  if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
  if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
    return error("Niedozwolone źródło żądania.",403);
  const raw=await request.text();
  if(raw.length>150)return error("Nieprawidłowe żądanie.",400);
  let args; try { args=JSON.parse(raw); } catch { return error("Nieprawidłowe żądanie.",400); }
  {const no=denied(view,"live");if(no)return no;}
  if((args?.role??null)!==(view==="P"?null:view))return error("Rola w żądaniu nie zgadza się z widokiem.",403);
  if(action==="start"){
    const run=crypto.randomUUID();
    const scenario=args?.scenario??"manual";
    if(typeof scenario!=="string"||(scenario!=="manual"&&!Object.hasOwn(catalog,scenario)))return error("Nieznany scenariusz demo.",400);
    await db.prepare("INSERT INTO demo(owner,run,started,scenario) VALUES(?,?,?,?) ON CONFLICT(owner) DO UPDATE SET run=excluded.run,started=excluded.started,scenario=excluded.scenario,received=NULL,accepted=NULL,contacted=NULL,accepted_by=NULL,failed_a=NULL,failed_a_accepted=NULL,failed_b=NULL,timed_a=NULL,timed_b=NULL,desk_taken=NULL,desk_attempt=NULL,desk_result=NULL,desk_ended=NULL,sensor_lost=NULL")
      .bind(owner,run,now,scenario).run();
  } else {
    if(typeof args?.run!=="string" || !/^[0-9a-f-]{36}$/.test(args.run)) return error("Brak identyfikatora symulacji.",400);
    const role=args.role;
    const row=await advanced();
    if(!row||row.run!==args.run||row.scenario!=="manual")return error("Stan już się zmienił lub krok nie jest dostępny.",409);
    let updated;
    if(action==="sensor-loss"){
      if(role!=null)return error("Utratę sensora symuluje widok pacjenta.",403);
      updated=await db.prepare("UPDATE demo SET sensor_lost=? WHERE owner=? AND run=? AND scenario='manual' AND received IS NULL AND sensor_lost IS NULL AND ?<started+?")
        .bind(now,owner,args.run,now,DELAY).run();
    }else if(action.startsWith("desk-")){
      if(role!=="D")return error("Przełącz na fikcyjny Dyżur.",403);
      const state=response(row,now);
      const gate=({ "desk-accept":"waiting","desk-attempt":"owned","desk-confirm":"attempted","desk-fail":"attempted" })[action];
      const lateResult=(action==="desk-confirm"||action==="desk-fail")&&state.deskPhase==="no_result"&&row.desk_attempt!=null;
      if(state.deskPhase!==gate&&!lateResult)return error("Ten krok nie jest już dostępny.",409);
      const old=action==="desk-accept"?"desk_taken IS NULL":action==="desk-attempt"?"desk_taken IS NOT NULL AND desk_attempt IS NULL":"desk_attempt IS NOT NULL";
      const set=action==="desk-accept"?"desk_taken=?":action==="desk-attempt"?"desk_attempt=?":
        action==="desk-confirm"?"desk_ended=?,desk_result='confirmed'":"desk_ended=?,desk_result='failed'";
      updated=await db.prepare("UPDATE demo SET "+set+" WHERE owner=? AND run=? AND scenario='manual' AND contacted IS NULL AND desk_result IS NULL AND "+old)
        .bind(now,owner,args.run).run();
    }else{
      if(role!=="A"&&role!=="B")return error("Wybierz widok opiekuna A lub B.",400);
      const state=response(row,now);
      if(action==="accept"){
        if(state.target!==role)return error("Ten opiekun nie jest już wskazany.",409);
        updated=await db.prepare("UPDATE demo SET accepted=?,accepted_by=? WHERE owner=? AND run=? AND scenario='manual' AND accepted IS NULL AND desk_taken IS NULL AND timed_b IS NULL AND failed_b IS NULL AND timed_a IS ? AND failed_a IS ?")
          .bind(now,role,owner,args.run,row.timed_a,row.failed_a).run();
      }else{
        const eligible=" WHERE owner=? AND run=? AND scenario='manual' AND accepted IS NOT NULL AND contacted IS NULL AND failed_b IS NULL AND timed_b IS NULL AND ?-accepted<? AND COALESCE(accepted_by,'A')=?";
        const sql=action==="contact"?"UPDATE demo SET contacted=?":role==="A"
          ?"UPDATE demo SET failed_a=?,failed_a_accepted=accepted,accepted=NULL,accepted_by=NULL"
          :"UPDATE demo SET failed_b=?";
        updated=await db.prepare(sql+eligible).bind(now,owner,args.run,now,FAMILY_CONTACT_WINDOW,role).run();
      }
    }
    if(!updated.meta.changes)return error("Stan już się zmienił lub krok nie jest dostępny.",409);
  }
  return json(response(await get(),now));
}
export default {async fetch(request,env){try{return await handle(request,env);}catch{return error("Serwer demo jest chwilowo niedostępny.",503);}}};
const page=String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#0b0a18"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon-192.png" type="image/png"><link rel="apple-touch-icon" href="/icon-192.png">
<title>GlukoCare • Na żywo</title>
<style>
:root{color-scheme:light;--text:#142746;--muted:#52647e;--blue:#1355ce;--line:#dbe5f5;--red:#a62e40}*{box-sizing:border-box}body{margin:0;color:var(--text);background:radial-gradient(ellipse at 70% 0,#e2e8ff,transparent 58%),linear-gradient(150deg,#f6faff,#edf4ff 70%);font-family:system-ui,-apple-system,sans-serif;min-height:100dvh}main{max-width:570px;margin:auto;padding:28px 20px 30px}header,.row,.tabs,.pipeline,header>span{display:flex;align-items:center}header,.row{justify-content:space-between;gap:12px}header>span{gap:9px;font-weight:800;letter-spacing:-.03em}.logo{width:34px;height:34px;padding:7px;border-radius:12px;background:linear-gradient(140deg,#397afa,#4237ce);color:white}.badge,.pill{font-size:.875rem;display:inline-flex;align-items:center;gap:6px;border-radius:999px;background:#dfe9ff;color:#254684;padding:7px 11px;font-weight:680}.intro{margin:28px 0 18px}.intro h1{font-size:clamp(2rem,7vw,2.85rem);letter-spacing:-.055em;line-height:1.04;margin:0 0 9px}.intro p,.sub,footer{margin:0;color:var(--muted);line-height:1.5}.tabs{gap:4px;padding:4px;background:#e2ebfb;border-radius:15px;margin-bottom:14px}.tabs a{text-align:center;flex:1;padding:11px 6px;border-radius:12px;color:#294672;font-weight:700;text-decoration:none}.tabs a[aria-current="page"]{background:#fff;box-shadow:0 2px 6px #19366a19;color:#154cb4}.pipeline{list-style:none;padding:0;gap:6px;margin:0 0 12px}.pipeline li{flex:1;text-align:center;border-radius:9px;background:#e2ebfa;padding:7px 3px;color:#415c84;font-size:.875rem;font-weight:650}.pipeline .on{background:#d6e5ff;color:#1a448b}.card{background:#fff;border:1px solid #e1e9fa;border-radius:22px;padding:18px;box-shadow:0 11px 30px #2547780e;margin-bottom:12px}.label{margin:0;font-size:.875rem;color:var(--muted);font-weight:700}.value{margin-top:5px;font-weight:780;line-height:1;font-size:3rem;letter-spacing:-.055em;font-variant-numeric:tabular-nums}.value small{font-size:1rem;color:var(--muted);letter-spacing:0;font-weight:600}.chart{width:100%;height:auto;max-height:132px;margin:9px 0 0;display:block;overflow:visible}.chart line{stroke:#e2eaf7}.chart path{stroke:#2165e7;stroke-width:3;fill:none;stroke-linecap:round;stroke-linejoin:round}.chart circle{fill:#fff;stroke:#2165e7;stroke-width:3}.chart .new{stroke-dasharray:1;stroke-dashoffset:0;animation:draw .33s ease-out both}@keyframes draw{from{stroke-dashoffset:1}}.alertcard[data-phase="alert"]{border-color:#f1c7ce;background:#fff7f8}.alertcard[data-phase="alert"] h2{color:var(--red)}h2{font-size:1.2rem;margin:0 0 4px;line-height:1.2}.actions{display:flex;gap:8px;align-items:stretch;flex-direction:column;margin-top:12px}.actions:empty{display:none}button{border:0;border-radius:13px;font:inherit;font-weight:730;padding:12px 15px;min-height:48px;cursor:pointer;background:var(--blue);color:white}button.secondary{background:#e8f0ff;color:#194884}button:disabled{opacity:.55;cursor:default}a:focus-visible,button:focus-visible{outline:3px solid #415ff2;outline-offset:3px}.steps{display:grid;gap:8px;margin:14px 0 0;padding:13px 0 0;list-style:none;border-top:1px solid var(--line);font-size:.875rem}.steps li{display:flex;justify-content:space-between;gap:12px;color:var(--muted)}.steps strong{color:var(--text)}.steps time{font-variant-numeric:tabular-nums}.network{margin:9px 0;color:#8f2d3e;font-weight:640}[hidden]{display:none!important}footer{font-size:.875rem;margin:14px 2px 0}@media(prefers-reduced-motion:reduce){*{animation:none!important}}

.alertcard{transition:background-color .28s,border-color .28s}.lablink{color:#234da0;text-underline-offset:2px}.scanner{display:grid;align-items:center;margin:0 0 11px}.scanner strong,.scanner small{display:block}.scanner small{font-size:.875rem;line-height:1.28}
@media(prefers-reduced-motion:reduce){.scanner:is([data-signal="scan"],[data-signal="alert"]) .equalizer i{transform:scaleY(var(--high))}.scanner *, .pipeline li, .alertcard, .value{transition:none!important}}

:root{--blue:#5042bc}.tabs a[aria-current="page"]{color:#4935ac}
.scanner{grid-template-columns:minmax(0,1fr) clamp(92px,26vw,124px);gap:0;min-height:110px;padding:4px 14px 4px 17px;border-radius:20px;border:1px solid #e6dff7;background:radial-gradient(ellipse at 87% 45%,#f0e9ff 0,transparent 58%),linear-gradient(130deg,#fff,#fbfaff);color:var(--text);box-shadow:0 10px 24px #4e398411}
.scanner strong{font-size:1.26rem;margin:5px 0 3px;letter-spacing:-.03em}.scanner .scanner-kicker{display:block;color:#544591;font-size:.81rem;font-weight:760;letter-spacing:.065em}.scanner small,.scanner[data-signal="scan"] small,.scanner[data-signal="alert"] small{color:#52647e}.scanner[data-signal="alert"]{background:radial-gradient(ellipse at 87% 45%,#fbe7f0 0,transparent 60%),#fff;border-color:#f1cad5}.scanner[data-signal="alert"] small{color:#a62e40}
.radial-eq{width:100%;height:auto;overflow:visible}.eq-grid{fill:none;stroke:#cdc1eb;stroke-width:.7}.radial-bar{stroke:#704add;stroke-width:3.1;stroke-linecap:round;transform-box:view-box;transform-origin:60px 31px;transform:scaleY(var(--lo));transition:stroke .35s ease,transform .28s ease}.eq-core{fill:#fff;stroke:#e1d6fa}.eq-wave{fill:none;stroke:#5841bd;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}.scanner:is([data-signal="scan"],[data-signal="alert"]) .radial-bar{animation:radial-beat var(--rate) ease-in-out var(--lag) infinite alternate}.scanner[data-signal="alert"] .radial-bar{stroke:#bd4668}.scanner[data-signal="ack"] .radial-bar{transform:scaleY(.5);stroke:#534ec2}.scanner[data-signal="lost"] .radial-bar{stroke:#7d7893;opacity:.5}
.flow-card h2{margin:4px 0 0}.flow-svg{width:100%;height:auto;display:block;margin:4px 0 0;overflow:visible}.flow-svg text{fill:#2f3c5a;font:600 16px system-ui,sans-serif}.flow-line,.flow-move{fill:none;stroke:#ddd6ed;stroke-width:1.5;stroke-linecap:round;transition:stroke .34s ease}.flow-move{stroke:#694bd6;stroke-width:2.5;stroke-dasharray:13 87;opacity:0}.flow-line.reply,.flow-move.reply{opacity:0}.node-body{fill:#fff;stroke:#bbb0d7;stroke-width:1.3;transition:stroke .35s ease}.node-glow{fill:url(#nodeGlow);opacity:0;transition:opacity .35s ease}.node-icon{stroke:#5f4a9d;fill:none;stroke-width:1.45;stroke-linecap:round;stroke-linejoin:round}
.flow-card:is([data-flow="monitoring"],[data-flow="alert"],[data-flow="accepted"],[data-flow="contacted"]) .feed,.flow-card:is([data-flow="alert"],[data-flow="accepted"],[data-flow="contacted"]) .out{stroke:#8060e1}
.flow-card:is([data-flow="accepted"],[data-flow="contacted"]) .reply{opacity:1;stroke:#5c47c4;stroke-dasharray:5 6}
.flow-card[data-flow="monitoring"] .flow-move.feed,.flow-card[data-flow="alert"] .flow-move.out,.flow-card[data-flow="accepted"] .flow-move.reply{opacity:1;animation:travel 1.65s linear infinite}
.flow-card:not([data-flow="idle"],[data-flow="lost"]) :is(.sensor-node,.server-node) .node-glow,.flow-card:is([data-flow="alert"],[data-flow="accepted"],[data-flow="contacted"]) :is(.patient-node,.care-node) .node-glow{opacity:1}
.flow-card:not([data-flow="idle"],[data-flow="lost"]) :is(.sensor-node,.server-node) .node-body,.flow-card:is([data-flow="alert"],[data-flow="accepted"],[data-flow="contacted"]) :is(.patient-node,.care-node) .node-body{stroke:#7453d4}
.chart path{stroke:#6949d3}.chart circle{stroke:#6949d3}.chart line{stroke:#ece6f6}
@keyframes radial-beat{from{transform:scaleY(var(--lo))}to{transform:scaleY(var(--hi))}}
@keyframes travel{to{stroke-dashoffset:-100}}
@media(prefers-reduced-motion:reduce){.radial-bar,.node-body,.node-glow,.flow-line{transition:none!important}.flow-move{display:none}.scanner:is([data-signal="scan"],[data-signal="alert"]) .radial-bar{transform:scaleY(var(--hi))}}
.chart{max-height:180px}.chart .axis{fill:#4c5c76;font:600 13px system-ui,sans-serif}.chart .trend-fill{fill:url(#trendArea);stroke:none}.chart .sample-marker{stroke-width:1.55}.trend-meta{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;margin:6px 0 0;color:var(--muted);font-size:.875rem;line-height:1.3}
.alertcard:is([data-phase="backup"],[data-phase="unclaimed"],[data-phase="no_contact"]){border-color:#f1c7ce;background:#fff7f8}.alertcard:is([data-phase="backup"],[data-phase="unclaimed"],[data-phase="no_contact"]) h2{color:var(--red)}.demo-timer{margin:8px 0 0;font-weight:690;color:#563680;font-variant-numeric:tabular-nums}.testHint{font-size:.875rem;line-height:1.4;margin:13px 0 0;color:var(--muted)}.tabs a{min-width:0;line-height:1.15;padding-inline:4px;font-size:clamp(.875rem,3.8vw,1rem)}
.showcase h2{margin-top:5px}.preset-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:12px}.preset-grid button:last-child:nth-child(odd){grid-column:1/-1}.preset-grid button{background:#eee9ff;color:#40278e;text-align:left;padding:9px 10px}.preset-grid button:focus-visible,.preset-variant:focus-visible{outline-offset:2px}.preset-variant{margin:5px 0 0;padding:5px 0;color:#453394;background:transparent;text-align:left;text-decoration:underline;text-underline-offset:2px;font-size:.875rem;min-height:44px}.scenario-tag,.notice{font-size:.875rem;line-height:1.45;margin:8px 0 0;color:#4b527a}.notice{font-weight:680}.scenario-tag{color:#563680}.timeline{list-style:none;padding:0;margin:6px 0 0;display:grid;gap:8px}.timeline li{display:grid;grid-template-columns:4.15rem minmax(0,1fr);gap:9px;border-bottom:1px solid #e8ebf3;padding:6px 0;color:#364863;font-size:.875rem;line-height:1.4}.timeline time{color:#55408f;font-variant-numeric:tabular-nums}.timeline strong{font-weight:710}#showTimeline{margin-top:14px}#showTimeline h3{margin:0;font-size:1rem}.reading-card[data-stale="true"] .value{color:#52647e}.reading-card[data-stale="true"] #history,.reading-card[data-stale="true"] #point{stroke:#787391}.alertcard[data-phase="sensor_stale"]{border-color:#e2c47e;background:#fffaf0}.scanner[data-signal="stale"] .radial-bar{stroke:#7d7893;opacity:.5}.flow-card[data-flow="sensor_stale"] .node-glow{opacity:0}
.owner{display:inline-flex;align-items:center;gap:6px;margin:10px 0 0;padding:6px 11px;border-radius:999px;font-size:.875rem;font-weight:720;line-height:1.3;background:#fdecef;color:#8f2d3e}.owner[data-state="closed"]{background:#e4f4ea;color:#1d6b3c}#stages{margin:14px 0 0;align-items:stretch}#stages li{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;column-gap:3px;line-height:1.2}#stages li[data-state="done"]{background:#e4f4ea;color:#1d6b3c}#stages li[data-state="done"]::before{content:"✓ "}#stages li[data-state="now"]{background:#5042bc;color:#fff}#stages li[data-state="missed"]{background:#f1f2f6;color:#5b6577}#stages li[data-state="missed"]::before{content:"✕ "}.tabs{align-items:stretch}.tabs a{display:flex;align-items:center;justify-content:center;min-height:44px}.alertcard[data-desk="confirmed"]{border-color:#e1e9fa;background:#fff}.alertcard[data-desk="confirmed"] h2{color:var(--text)}
.research h3{margin:16px 0 6px;font-size:1rem}.export-out{margin:10px 0 0;max-height:220px;overflow:auto;font-size:.75rem;background:#f4f6fb;border-radius:12px;padding:10px;white-space:pre}.cohort{margin:0 0 4px;padding-left:18px;font-size:.875rem;line-height:1.45;color:#33405e}.cohort li{margin:0 0 14px}.agp-figure{margin:8px 0 0}.agp{width:100%;height:auto;display:block;touch-action:pan-y}.agp-outer{fill:#6949d3;fill-opacity:.16;stroke:none}.agp-inner{fill:#6949d3;fill-opacity:.38;stroke:none}.agp-median{fill:none;stroke:#4a2fb8;stroke-width:2;stroke-linejoin:round}.agp-guide{stroke:#9aa6bd;stroke-width:1;stroke-dasharray:3 3}.agp-cursor{stroke:#33405e;stroke-width:1}.agp-axis{fill:#52647e;font:600 10px system-ui,sans-serif}.agp-key{margin:0 0 4px;font-size:.75rem;color:#52647e;display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px}.agp-key .k{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;margin-right:6px}.agp-key i{display:inline-block;width:14px;height:8px;border-radius:2px}.agp-grid{stroke:#e3e8f1;stroke-width:1}.k-guide{height:0!important;border-top:1px dashed #9aa6bd;border-radius:0!important}.k-outer{background:#6949d329}.k-inner{background:#6949d361}.k-median{height:2px!important;background:#4a2fb8}.agp-readout{margin:4px 0 0;font-size:.8125rem;color:#33405e;min-height:2.6em}.agp-table summary{font-size:.8125rem;color:#234da0;cursor:pointer}.agp-table table{width:100%;border-collapse:collapse;font-size:.75rem;margin-top:4px}.agp-table td,.agp-table th{padding:2px 4px;text-align:right;border-bottom:1px solid #e6ebf4}.agp-table td:first-child,.agp-table th:first-child{text-align:left}.audit{margin:0;padding-left:20px;font-size:.875rem;line-height:1.5;color:#4a5578}#exportDownload,#cohortDownload{display:inline-block;margin-top:8px}#exportDownload[hidden],#cohortDownload[hidden]{display:none}.metrics{margin:10px 0 0;font-size:.875rem;line-height:1.45;color:#4a5578}
/* Dark theme (GlukoCare Studio). Overrides the light rules above; logic and markup ids are unchanged. */
:root{color-scheme:dark;--text:#ece9fb;--muted:#aca6cc;--blue:#7c4ddb;--line:#2e2950;--red:#ff8fa3;--panel:#16132bcc;--panel-solid:#16132b;--edge:#a78bfa2e;--accent:#a78bfa;--magenta:#e879f9}
html{background:#0b0a18}
body{color:var(--text);background-color:transparent;background:radial-gradient(ellipse at 85% -10%,#5b21b655,transparent 55%),radial-gradient(ellipse at 0 100%,#a21caf33,transparent 50%),#0b0a18}
.card,.scanner{background:var(--panel);border:1px solid var(--edge);box-shadow:0 18px 40px #0007,inset 0 1px 0 #ffffff0d;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
.intro h1{background:linear-gradient(100deg,#f5f3ff 30%,#e9b6ff);-webkit-background-clip:text;background-clip:text;color:transparent}
.intro p,.sub,.label,.trend-meta,.scanner small,.scanner[data-signal="scan"] small,.scenario-tag,.notice,.metrics,.audit,.cohort,.agp-readout,.agp-key,.timeline li,.steps,.steps li,footer{color:var(--muted)}
h2,h3,.value,.steps strong,.scanner strong,.timeline strong{color:var(--text)}
.label,.scanner .scanner-kicker{color:#c4b5fd}
.logo{background:linear-gradient(140deg,#8b5cf6,#d946ef);box-shadow:0 0 18px #c026d366}
.badge,.pill{background:#a78bfa1f;color:#ddd6fe;border:1px solid var(--edge)}
.tabs{background:#16132b99;border:1px solid var(--edge)}
.tabs a{color:#bdb6dd}
.tabs a[aria-current="page"]{background:linear-gradient(140deg,#7c3aed,#c026d3);color:#fff;box-shadow:0 4px 16px #a21caf55}
button{background:linear-gradient(140deg,#7c3aed,#b324c8);color:#fff}
button.secondary{background:#a78bfa1f;color:#e4dcff;border:1px solid var(--edge)}
a:focus-visible,button:focus-visible{outline-color:#e879f9}
.lablink,.agp-table summary{color:#c4b5fd}
.network{color:var(--red)}
.pipeline li,#stages li{background:#ffffff0d;color:#aca6cc}
.pipeline .on{background:#7c3aed40;color:#ede9fe}
#stages li[data-state="now"]{background:linear-gradient(140deg,#7c3aed,#b324c8);color:#fff}
#stages li[data-state="done"]{background:#2dd4bf1f;color:#99f6e4}
#stages li[data-state="missed"]{background:#ffffff0a;color:#8a84a8}
.owner{background:#f43f5e24;color:#fecdd3}
.owner[data-state="closed"]{background:#2dd4bf1f;color:#99f6e4}
.alertcard[data-phase="alert"],.alertcard:is([data-phase="backup"],[data-phase="unclaimed"],[data-phase="no_contact"]){border-color:#f43f5e66;background:linear-gradient(160deg,#4c0519aa,var(--panel) 70%)}
.alertcard[data-phase="sensor_stale"]{border-color:#fbbf2466;background:linear-gradient(160deg,#4a3410aa,var(--panel) 70%)}
.alertcard[data-desk="confirmed"]{border-color:var(--edge);background:var(--panel)}
.scanner{background:radial-gradient(ellipse at 87% 45%,#7c3aed33 0,transparent 60%),var(--panel)}
.scanner[data-signal="alert"]{background:radial-gradient(ellipse at 87% 45%,#e11d4833 0,transparent 60%),var(--panel);border-color:#f43f5e66}
.scanner[data-signal="alert"] small{color:var(--red)}
.eq-grid{stroke:#a78bfa44}.radial-bar{stroke:#a78bfa}.eq-core{fill:#1d1838;stroke:#a78bfa55}.eq-wave{stroke:#e9d5ff}
.scanner[data-signal="alert"] .radial-bar{stroke:#fb7185}.scanner[data-signal="ack"] .radial-bar{stroke:#c4b5fd}
.flow-svg text{fill:#d6d1f0}.flow-line{stroke:#ffffff1f}.flow-move{stroke:#e879f9}.node-body{fill:#1d1838;stroke:#a78bfa66}.node-icon{stroke:#ddd6fe}
.flow-card:is([data-flow="monitoring"],[data-flow="alert"],[data-flow="accepted"],[data-flow="contacted"]) .feed,.flow-card:is([data-flow="alert"],[data-flow="accepted"],[data-flow="contacted"]) .out{stroke:#c084fc}
.flow-card:is([data-flow="accepted"],[data-flow="contacted"]) .reply{stroke:#e879f9}
.chart line{stroke:#ffffff14}.chart path{stroke:#c4b5fd}.chart circle{fill:#16132b;stroke:#e879f9}.chart .axis{fill:#aca6cc}
.reading-card[data-stale="true"] .value{color:#9b95b8}
.reading-card[data-stale="true"] #history,.reading-card[data-stale="true"] #point{stroke:#8a84a8}
.demo-timer{color:#d8b4fe}
.preset-grid button{background:#a78bfa14;color:#ede9fe;border:1px solid var(--edge);display:flex;flex-direction:column;gap:3px;align-items:flex-start}
.preset-grid button:hover{background:#a78bfa26}
.preset-grid button small{font-weight:500;font-size:.8125rem;line-height:1.35;color:var(--muted)}
.preset-variant{color:#d8b4fe}
.timeline li{border-bottom-color:#ffffff12}.timeline time{color:#d8b4fe}
.steps li{border-color:#ffffff12}
.export-out{background:#0b0a18;color:#ddd6fe;border:1px solid var(--edge)}
.agp-outer{fill:#a78bfa;fill-opacity:.2}.agp-inner{fill:#a78bfa;fill-opacity:.45}.agp-median{stroke:#f0abfc}.agp-grid{stroke:#ffffff14}.agp-guide{stroke:#8a84a8}.agp-cursor{stroke:#ece9fb}.agp-axis{fill:#aca6cc}
.k-outer{background:#a78bfa33}.k-inner{background:#a78bfa73}.k-median{background:#f0abfc}.k-guide{border-top-color:#8a84a8}
.agp-table td,.agp-table th{border-bottom-color:#ffffff12}
/* Reading card wave: decorative, colour follows the real state set in data-wave. */
.reading-card{position:relative;overflow:hidden;isolation:isolate}
.reading-card>.wave{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:.9}
.reading-card[data-wave="alert"]{border-color:#f43f5e66}
.reading-card[data-wave="stale"],.reading-card[data-wave="lost"]{border-color:#8a84a855}
/* TIR stacked bar per synthetic participant. */
.agp-figure{max-width:560px}
.tir{display:flex;gap:2px;height:12px;margin:6px 0 2px;border-radius:4px;overflow:hidden;max-width:420px}
.tir i{display:block;min-width:0}
.t-vlow,.tk-vlow{background:#b4233f}.t-low,.tk-low{background:#fb7185}.t-in,.tk-in{background:#34d399}.t-high,.tk-high{background:#fbbf24}.t-vhigh,.tk-vhigh{background:#f97316}
.zone{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0 10px;font-size:.875rem;color:var(--muted)}.zone button{min-height:40px;padding:8px 14px}.zone button[aria-pressed="true"]{background:linear-gradient(140deg,#7c3aed,#b324c8);color:#fff;border-color:transparent}
.tir-key{display:flex;flex-wrap:wrap;gap:4px 12px;margin:0 0 8px;padding:0;list-style:none;font-size:.75rem;color:var(--muted)}
.tir-key li{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}.tir-key i{width:10px;height:10px;border-radius:2px;display:inline-block}
/* Wide screens: two columns, researcher panel and header full width. */
@media(min-width:1024px){main{max-width:1180px}.cohort{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 22px;padding-left:0;list-style:none}.cohort li{background:#ffffff08;border:1px solid var(--edge);border-radius:16px;padding:12px}.cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 14px;align-items:start}}
/* Calculators card. */
.calc-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 12px}.calc-tabs button{min-height:40px;padding:8px 12px}.calc-tabs button[aria-pressed="true"]{background:linear-gradient(140deg,#7c3aed,#b324c8);color:#fff;border-color:transparent}
.calc-fields{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:0 0 12px}
.calc-fields label{display:flex;flex-direction:column;gap:4px;font-size:.8125rem;color:var(--muted)}
.calc-fields input,.calc-fields select{min-height:44px;padding:8px 10px;border-radius:10px;border:1px solid var(--edge);background:#0b0a18;color:var(--text);font:inherit}
.calc-fields label.check{flex-direction:row;align-items:center;gap:8px}.calc-fields label.check input{min-height:auto;width:20px;height:20px}
.calc-out{margin:12px 0 0;padding:0;list-style:none}.calc-out li{padding:6px 0;border-top:1px solid var(--edge)}.calc-out strong{font-size:1.25rem;color:var(--text)}
.calc-src{font-size:.75rem;color:var(--muted);margin:8px 0 0}
.calc-ev{list-style:none;margin:6px 0 0;padding:0;font-size:.75rem;color:var(--muted)}.calc-ev li{padding:2px 0}
.ev summary{cursor:pointer;font-weight:700;min-height:44px;display:flex;align-items:center}.ev-list{list-style:none;margin:6px 0 0;padding:0;font-size:.8125rem}.ev-list li{padding:8px 0;border-top:1px solid var(--edge)}.ev-list strong,.ev-list .ev-meta{display:block}.ev-list .ev-meta{color:var(--muted);font-size:.75rem}.ev-overdue{color:#fbbf24;font-weight:700}
/* ZRM and facilities card. */
.zrm-case{margin:4px 0 12px;padding:12px;border-radius:14px;border:1px solid #fbbf2480;background:#fbbf2410}.zrm-case h3{margin:0 0 4px;font-size:1rem}
.zrm-case[data-phase="no_confirmation"]{border-color:#fb718580;background:#fb718514}
.zrm-report{list-style:none;margin:8px 0 0;padding:0;font-size:.875rem}.zrm-report li{padding:4px 0;border-top:1px solid var(--edge)}
.zrm-map{display:block;width:100%;max-width:420px;aspect-ratio:1;margin:8px 0;border-radius:14px;background:#0b0a18;border:1px solid var(--edge)}
.zrm-map .grid{stroke:#a78bfa1f;stroke-width:.3}.zrm-map .zrm{fill:#fb7185}.zrm-map .clinic{fill:#60a5fa}.zrm-map .me{fill:#fbbf24;stroke:#fff;stroke-width:.6}.zrm-map text{fill:#ece9fb;font-size:3.2px}
.zrm-list{margin:4px 0 10px;padding-left:20px;font-size:.875rem}.zrm-list li{padding:3px 0}
#zrmCard h3{font-size:.9375rem;margin:12px 0 2px}
/* Messages card. */
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.chat-banner{margin:4px 0 10px;padding:8px 12px;border-radius:12px;background:#fb718514;border:1px solid #fb718540;font-size:.8125rem;color:#fecdd3}
.chat-tabs button{display:inline-flex;align-items:center;gap:6px}.chat-tabs .n{min-width:20px;padding:0 6px;border-radius:999px;background:#fb7185;color:#1a0b14;font-size:.75rem;text-align:center}
.chat-list{list-style:none;margin:8px 0;padding:0;display:flex;flex-direction:column;gap:8px;max-height:360px;overflow:auto}
.chat-list li{padding:8px 12px;border-radius:14px;background:#ffffff0a;border:1px solid var(--edge);max-width:88%}
.chat-list li.mine{align-self:flex-end;background:#7c3aed2e}
.chat-list li[data-status="blocked"],.chat-list li[data-status="rejected"]{border-color:#fb718580;background:#fb718514}
.chat-list li[data-status="review"]{border-color:#fbbf2480;background:#fbbf2414}
.chat-who{font-size:.75rem;color:var(--muted);margin:0 0 2px}.chat-state{font-size:.75rem;color:var(--muted);margin:4px 0 0}
.chat-compose{display:flex;gap:8px;align-items:flex-end}.chat-compose textarea{flex:1;min-height:48px;max-height:140px;padding:10px;border-radius:12px;border:1px solid var(--edge);background:#0b0a18;color:var(--text);font:inherit;resize:vertical}
.chat-mod{display:flex;gap:6px;margin-top:6px}.chat-mod button{min-height:40px;padding:6px 12px}
.chat-consent{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:6px 0 10px;font-size:.875rem;color:var(--muted)}
</style></head>
<body><main><header><span><svg class="logo" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M2 12h5l3-7 4 14 3-7h5" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>GlukoCare</span><strong class="badge">Prywatne demo</strong></header>
<section class="intro"><h1>Jeden alert.<br>Kto zareaguje?</h1><p>Przełączaj widoki na jednym telefonie albo otwórz je na różnych urządzeniach, na tym samym koncie.</p></section>
<nav class="tabs" aria-label="Wybór widoku"><a id="patient" href="/?widok=pacjent">Pacjent</a><a id="carer" href="/?widok=opiekun">Opiekun A</a><a id="backup" href="/?widok=rezerwowy">Opiekun B</a><a id="desk" href="/?widok=dyzur">Dyżur demo</a><a id="researcher" href="/?widok=badacz">Badacz</a></nav>
<section class="card research" id="research" aria-label="Eksport do badania" hidden><p class="label">BADACZ · DANE FIKCYJNE</p><h2>Eksport do badania</h2>
<p class="sub" id="researchId">Pseudonim powstanie przy pierwszym eksporcie.</p>
<p class="sub">Eksport zawiera tylko metryki podsumowania pod pseudonimem: bez imienia, identyfikatora konta i surowych odczytów. Każdy eksport i każde wczytanie zestawu syntetycznego trafia do dziennika dostępu. Ten widok nie ma dostępu do odczytów ani osi zdarzeń. Widoki w demo nie są logowaniem — prawdziwe badanie wymaga kont i kontroli dostępu.</p>
<div class="actions"><button id="exportCsv">CSV tej symulacji</button><button id="exportFhir" class="secondary">FHIR tej symulacji</button></div>
<p class="notice" id="researchMsg" role="status" hidden></p><a class="lablink" id="exportDownload" hidden>Pobierz plik</a><pre class="export-out" id="exportOut" hidden></pre>
<h3>Zestaw syntetyczny: 14 dni, 4 fikcyjne osoby</h3>
<p class="sub">Krzywe wygenerowane programowo do pokazu metryk na pełnym okresie. Nie pochodzą od prawdziwych osób i nie modelują fizjologii.</p>
<div class="zone" role="group" aria-label="Pora dnia na wykresach AGP"><span>Pora dnia:</span><button type="button" class="secondary" id="zoneWarsaw" aria-pressed="true">Czas polski</button><button type="button" class="secondary" id="zoneUtc" aria-pressed="false">UTC</button></div>
<ul class="tir-key" aria-label="Legenda pasków: odsetek odczytów w zakresach mg/dL"><li><i class="tk-vlow"></i>&lt;54</li><li><i class="tk-low"></i>54–69</li><li><i class="tk-in"></i>70–180</li><li><i class="tk-high"></i>181–250</li><li><i class="tk-vhigh"></i>&gt;250</li></ul>
<ul class="cohort" id="cohort"><li>Wczytywanie…</li></ul>
<div class="actions"><button id="exportCohort" class="secondary">Eksport CSV zestawu</button></div>
<p class="notice" id="cohortMsg" role="status" hidden></p><a class="lablink" id="cohortDownload" hidden>Pobierz plik</a><pre class="export-out" id="cohortOut" hidden></pre>
<h3>Dziennik dostępu</h3><ol class="audit" id="audit"></ol></section>
<div class="cols"><div class="col">
<section class="card showcase" id="showcase" aria-label="Tryb pokazu" hidden>
<p class="label">TRYB POKAZU</p><h2>Wybierz gotowy scenariusz</h2>
<p class="sub">Uruchamia się jednym kliknięciem. Wszystkie reakcje poniżej są odgrywane, nie wykonują prawdziwych połączeń ani powiadomień.</p>
<div class="preset-grid">
<button id="goQuick">Szybka reakcja<small>A odbiera alert, przejmuje go i potwierdza kontakt.</small></button><button id="goDelivery">Alert nie dotarł<small>Błąd dostawy do A. Alert przejmuje B; spóźniony A tylko podgląda sprawę.</small></button>
<button id="goContact">Przejęty bez kontaktu<small>A, potem B przejmują alert bez kontaktu. Sprawa zostaje otwarta.</small></button><button id="goSensor">Utrata danych z sensora<small>Brak nowych próbek: trend stoi, alert nie powstaje z nieaktualnych danych.</small></button>
<button id="goDesk">Eskalacja do dyżuru<small>A i B bez kontaktu. Dyżur demo przejmuje sprawę, zapisuje próbę i potwierdza kontakt.</small></button>
<button id="goDeskFail">Dyżur bez kontaktu<small>A, B i dyżur bez kontaktu. Sprawa zostaje otwarta; dyżur może przygotować zgłoszenie do ZRM (symulacja).</small></button>
</div><button class="preset-variant" id="goUnknown">Sprawdź też brak potwierdzenia dostawy</button></section>



<section class="card alertcard" id="statusCard"><div aria-live="polite"><h2 id="headline">Łączenie z serwerem</h2><p class="sub" id="detail">Pobieranie stanu symulacji.</p><p class="owner" id="owner" hidden></p></div>
<ol class="pipeline" id="stages" aria-label="Etapy obiegu alertu" hidden></ol>
<p class="scenario-tag" id="scenarioTag" hidden></p>
<p class="notice" id="lateA" hidden>Spóźniony alert: sprawa jest już u opiekuna B. Nie możesz jej przejąć.</p>
<p class="demo-timer" id="demoTimer" hidden></p><p class="network" id="network" role="status" hidden></p><div class="actions" id="actions"><button id="primary" hidden></button><button id="sensorLoss" class="secondary" hidden>Symuluj utratę sensora</button><button id="failedContact" class="secondary" hidden>Nie udało się skontaktować</button><button id="restart" class="secondary" hidden>Uruchom od nowa</button></div>
<div id="showTimeline" hidden><h3>Oś zdarzeń</h3><ol class="timeline" id="timeline"></ol></div>
<ul class="steps" id="manualTimeline" aria-label="Historia zdarzenia"><li id="sensorLostRow" hidden><strong>Ostatnie dane z sensora (demo)</strong><time id="sensorLost">—</time></li><li><strong>Alert zapisany na serwerze</strong><time id="received">—</time></li><li id="firstAcceptedRow" hidden><strong>Przejęcie · Opiekun A</strong><time id="firstAccepted">—</time></li><li id="failedARow" hidden><strong>Brak kontaktu · Opiekun A</strong><time id="failedA">—</time></li><li id="timedARow" hidden><strong>A: brak wyniku po przejęciu</strong><time id="timedA">—</time></li><li id="backupRow" hidden><strong>Przekazanie do opiekuna B</strong><time id="backupAt">—</time></li><li><strong id="acceptedLabel">Przejęcie alertu</strong><time id="accepted">—</time></li><li id="failedBRow" hidden><strong>Brak kontaktu · Opiekun B</strong><time id="failedB">—</time></li><li id="timedBRow" hidden><strong>B: brak wyniku po przejęciu</strong><time id="timedB">—</time></li><li><strong>Kontakt potwierdzony · opiekun</strong><time id="contacted">—</time></li><li id="deskStartRow" hidden><strong>Dodano do kolejki dyżuru demo</strong><time id="deskStart">—</time></li><li id="deskTakenRow" hidden><strong>Dyżur przejął sprawę</strong><time id="deskTaken">—</time></li><li id="deskAttemptRow" hidden><strong>Dyżur zapisał próbę kontaktu</strong><time id="deskAttempt">—</time></li><li id="deskMissedRow" hidden><strong>Dyżur: brak wyniku w terminie</strong><time id="deskMissed">—</time></li><li id="deskEndedRow" hidden><strong id="deskEndedLabel">Wynik dyżuru</strong><time id="deskEnded">—</time></li></ul><p class="testHint" id="testHint" hidden>Aby sprawdzić brak reakcji, uruchom demo i nie klikaj „Przejmuję alert”.</p></section>
<section class="scanner" id="scanner" data-signal="idle" aria-label="Skaner sygnału demonstracyjnego">
<div><span class="scanner-kicker">SYGNAŁ Z SYMULATORA</span><strong>Skaner CGM</strong><small id="signalText">Gotowy do symulacji</small></div>
<svg class="radial-eq" viewBox="0 0 120 120" aria-hidden="true">
<defs><radialGradient id="halo"><stop offset="0" stop-color="#7c3aed" stop-opacity=".45"/><stop offset=".58" stop-color="#5b21b6" stop-opacity=".25"/><stop offset="1" stop-color="#2e1065" stop-opacity="0"/></radialGradient></defs>
<circle cx="60" cy="60" r="58" fill="url(#halo)"/><circle class="eq-grid" cx="60" cy="60" r="49"/><circle class="eq-grid" cx="60" cy="60" r="39"/>
<g transform="rotate(0 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.34;--hi:0.68;--rate:720ms;--lag:-0ms"/></g><g transform="rotate(15 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.54;--hi:0.89;--rate:816ms;--lag:-131ms"/></g><g transform="rotate(30 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.34;--hi:0.99;--rate:912ms;--lag:-262ms"/></g><g transform="rotate(45 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.54;--hi:0.84;--rate:1008ms;--lag:-393ms"/></g><g transform="rotate(60 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.34;--hi:0.65;--rate:1104ms;--lag:-524ms"/></g><g transform="rotate(75 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.54;--hi:0.67;--rate:720ms;--lag:-655ms"/></g><g transform="rotate(90 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.35;--hi:0.88;--rate:816ms;--lag:-786ms"/></g><g transform="rotate(105 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.53;--hi:0.99;--rate:912ms;--lag:-917ms"/></g><g transform="rotate(120 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.35;--hi:0.86;--rate:1008ms;--lag:-1048ms"/></g><g transform="rotate(135 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.53;--hi:0.66;--rate:1104ms;--lag:-1179ms"/></g><g transform="rotate(150 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.36;--hi:0.66;--rate:720ms;--lag:-1310ms"/></g><g transform="rotate(165 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.52;--hi:0.86;--rate:816ms;--lag:-1441ms"/></g><g transform="rotate(180 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.36;--hi:0.99;--rate:912ms;--lag:-1572ms"/></g><g transform="rotate(195 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.51;--hi:0.87;--rate:1008ms;--lag:-1703ms"/></g><g transform="rotate(210 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.37;--hi:0.67;--rate:1104ms;--lag:-1834ms"/></g><g transform="rotate(225 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.50;--hi:0.66;--rate:720ms;--lag:-1965ms"/></g><g transform="rotate(240 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.38;--hi:0.85;--rate:816ms;--lag:-2096ms"/></g><g transform="rotate(255 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.49;--hi:0.99;--rate:912ms;--lag:-2227ms"/></g><g transform="rotate(270 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.39;--hi:0.89;--rate:1008ms;--lag:-2358ms"/></g><g transform="rotate(285 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.48;--hi:0.68;--rate:1104ms;--lag:-2489ms"/></g><g transform="rotate(300 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.40;--hi:0.65;--rate:720ms;--lag:-2620ms"/></g><g transform="rotate(315 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.47;--hi:0.83;--rate:816ms;--lag:-2751ms"/></g><g transform="rotate(330 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.41;--hi:0.99;--rate:912ms;--lag:-2882ms"/></g><g transform="rotate(345 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.46;--hi:0.90;--rate:1008ms;--lag:-3013ms"/></g>
<rect class="eq-core" x="42" y="42" width="36" height="36" rx="13"/><path class="eq-wave" d="M47 61h6l4-7 5 13 4-6h7"/>
</svg></section>
</div><div class="col">
<section class="card reading-card" id="readingCard" aria-label="Odczyt demonstracyjny" data-wave="idle"><canvas class="wave" id="wave" aria-hidden="true"></canvas><div class="row"><div><p class="label" id="readingLabel">Odczyt z symulatora</p><div class="value"><span id="value">—</span> <small>mg/dL</small></div></div><span class="pill" id="networkBadge">Łączenie…</span></div>
<svg id="trendChart" class="chart" viewBox="0 0 400 155" role="img" aria-label="Wykres fikcyjnych odczytów">
<defs><clipPath id="reveal"><rect id="trendReveal" x="30" y="0" width="0" height="135"/></clipPath><linearGradient id="trendArea" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#c084fc" stop-opacity=".34"/><stop offset="1" stop-color="#7c3aed" stop-opacity=".02"/></linearGradient></defs>
<line x1="33" x2="390" y1="19" y2="19"/><line x1="33" x2="390" y1="64" y2="64"/><line x1="33" x2="390" y1="109" y2="109"/>
<g class="axis"><text x="1" y="23">110</text><text x="8" y="68">85</text><text x="8" y="113">60</text><text x="34" y="145">0 s</text><text x="196" y="145">4 s</text><text x="360" y="145">8 s</text></g>
<g clip-path="url(#reveal)"><path id="trendFill" class="trend-fill"/><path id="history"/><g id="sampleMarkers"></g></g><circle id="point" r="4.3" visibility="hidden"/></svg>
<p class="trend-meta"><span id="sampleInfo">Nowa próbka demo co 0,4 s</span><span>Kropki to próbki</span></p><p class="notice" id="sampleClock" hidden></p>
<p class="metrics" id="metrics" aria-label="Podsumowanie odczytów demo" hidden></p>
</section>
<section class="card flow-card" id="flowGraph" data-flow="idle" aria-label="Schemat przepływu zdarzenia">
<div class="row"><div><p class="label">PRZEPŁYW ZDARZENIA</p><h2>Od sensora do reakcji</h2></div></div>
<svg class="flow-svg" viewBox="0 0 420 146" aria-hidden="true">
<defs><radialGradient id="nodeGlow"><stop offset="0" stop-color="#c084fc" stop-opacity=".7"/><stop offset="1" stop-color="#7c3aed" stop-opacity="0"/></radialGradient></defs>
<path class="flow-line feed" d="M61 70H157"/><path class="flow-line out" d="M194 70C250 70 247 37 318 37M194 70c56 0 53 43 124 43"/><path class="flow-line reply" d="M323 118c-77 0-84-30-135-39"/>
<path class="flow-move feed" pathLength="100" d="M61 70H157"/><path class="flow-move out" pathLength="100" d="M194 70C250 70 247 37 318 37"/><path class="flow-move out" pathLength="100" d="M194 70c56 0 53 43 124 43"/><path class="flow-move reply" pathLength="100" d="M323 118c-77 0-84-30-135-39"/>
<g class="flow-node sensor-node" transform="translate(46 70)"><circle class="node-glow" r="31"/><circle class="node-body" r="15"/><path class="node-icon" d="M-9 0h5l2-5 4 9 2-4h5"/><text x="0" y="35" text-anchor="middle">Sensor</text></g>
<g class="flow-node server-node" transform="translate(175 70)"><circle class="node-glow" r="31"/><circle class="node-body" r="15"/><path class="node-icon" d="M-7-7H7v5H-7zM-7 2H7v5H-7zM-4-4.5h.3M-4 4.5h.3"/><text x="0" y="35" text-anchor="middle">Serwer</text></g>
<g class="flow-node patient-node" transform="translate(334 37)"><circle class="node-glow" r="31"/><circle class="node-body" r="15"/><path class="node-icon" d="M-5-8H5V8H-5zM-1 5h2"/><text x="22" y="5">Pacjent</text></g>
<g class="flow-node care-node" transform="translate(334 113)"><circle class="node-glow" r="31"/><circle class="node-body" r="15"/><path class="node-icon" d="M-5-1l4 4 6-7"/><text x="22" y="5">Opiekun</text></g>
</svg>
<p class="sub" id="flowText">Uruchom symulację, aby zobaczyć przepływ.</p>
</section>
</div></div>
<section class="card calc" id="calcCard" aria-label="Kalkulatory"><p class="label">KALKULATORY · BEZ DAWEK</p><h2>Obliczenia przy cukrzycy</h2>
<p class="sub">Wynik opisuje stan lub posiłek. Aplikacja nie podaje dawek insuliny ani leków.</p>
<div class="calc-tabs" id="calcTabs" role="group" aria-label="Wybór kalkulatora"></div>
<div class="calc-fields" id="calcFields"></div>
<button id="calcGo" class="primary">Oblicz</button>
<div aria-live="polite"><p class="sub" id="calcMsg" hidden></p><ul class="calc-out" id="calcOut"></ul><p class="calc-src" id="calcSrc"></p><ul class="calc-ev" id="calcEv" aria-label="Na czym opiera się wynik"></ul></div>
</section>
<section class="card zrmcard" id="zrmCard" aria-label="ZRM i placówki"><p class="label">ZRM I PLACÓWKI · SYMULACJA</p><h2>Pomoc w okolicy</h2>
<p class="chat-banner">Fikcyjna mapa i placówki. Aplikacja niczego nie wysyła do ZRM i nie używa GPS. W nagłej sytuacji dzwoń pod 112.</p>
<div class="zrm-case" id="zrmCase" aria-live="polite" hidden><h3 id="zrmTitle"></h3><p class="sub" id="zrmText"></p><ul class="zrm-report" id="zrmReport"></ul><div class="chat-mod" id="zrmActions"></div><p class="sub" id="zrmMsg" role="alert" hidden></p></div>
<div class="calc-tabs" id="zrmPlaces" role="group" aria-label="Fikcyjne miejsce pacjentki"></div>
<svg class="zrm-map" id="zrmMap" viewBox="0 0 100 100" role="img" aria-label="Fikcyjna mapa: stacje ZRM, przychodnie i miejsce pacjentki"></svg>
<h3>Najbliższe stacje ZRM</h3><ol class="zrm-list" id="zrmStations"></ol>
<h3>Przychodnie i poradnie</h3><ol class="zrm-list" id="zrmClinics"></ol>
<p class="calc-src" id="zrmNote"></p>
</section>
<section class="card chat" id="chatCard" aria-label="Wiadomości"><p class="label">WIADOMOŚCI · OSOBY FIKCYJNE</p><h2>Wiadomości</h2>
<p class="chat-banner" id="chatBanner">Wiadomość to nie alarm. W nagłej sytuacji użyj alertu albo zadzwoń pod 112.</p>
<div class="calc-tabs chat-tabs" id="chatTabs" role="group" aria-label="Wybór rozmowy"></div>
<p class="sub" id="chatNote" hidden></p>
<div class="chat-consent" id="chatConsent" hidden><span id="chatConsentText"></span><button class="secondary" id="chatConsentBtn"></button></div>
<ul class="chat-list" id="chatList" aria-live="polite"></ul>
<div class="chat-compose" id="chatCompose" hidden><label class="sr" for="chatText">Treść wiadomości</label><textarea id="chatText" maxlength="500" rows="2" placeholder="Napisz wiadomość"></textarea><button class="primary" id="chatSend">Wyślij</button></div>
<p class="sub" id="chatMsg" role="alert" hidden></p>
</section>
<section class="card ev" id="evCard" aria-label="Na czym to się opiera"><details id="evDetails"><summary>Na czym to się opiera: źródła progów i wzorów</summary>
<p class="sub" id="evNote"></p><ul class="ev-list" id="evList"></ul></details></section>
<section class="card install" id="installCard" aria-label="Instalacja aplikacji" hidden><p class="label">APLIKACJA</p><h2>Dodaj do ekranu początkowego</h2>
<p class="sub" id="installText">Aplikacja otworzy się jak zwykła aplikacja. Bez połączenia działają tylko kalkulatory; odczyty, alerty, wiadomości i ZRM wymagają sieci.</p>
<button class="primary" id="installBtn" hidden>Zainstaluj</button></section>
<footer>Wyłącznie fikcyjne odczyty i czasy reakcji demo. Demo nie wysyła SMS-ów ani powiadomień i nie jest wyrobem do użytku medycznego. <span id="fhirNote"><a class="lablink" id="fhirLink" href="/api/demo/fhir" target="_blank" rel="noopener">Podgląd danych FHIR demo</a>.</span></footer></main>
<script>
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
  c.setAttribute("class","sample-marker");c.setAttribute("cx",x);c.setAttribute("cy",y);c.setAttribute("r",2);
  return c;
 }));
 const point=el("point");
 point.setAttribute("visibility",last?"visible":"hidden");
 el("value").textContent=vals.at(-1)??"—";
 el("sampleInfo").textContent=vals.length===v.totalSamples?"Koniec serii · "+vals.length+" próbek":"Próbka demo co 0,4 s"+(vals.length?" · "+vals.length:"");
 el("trendChart").setAttribute("aria-label",last?"Wykres symulacji: "+vals.length+" próbek. Ostatnia: "+vals.at(-1)+" mg/dL.":"Wykres symulacji. Brak próbek.");
 function show(x,y){
  el("trendReveal").setAttribute("width",Math.max(0,x-30)+.15);
  point.setAttribute("cx",x);point.setAttribute("cy",y);
 }
 if(!last){drawIndex=-1;el("trendReveal").setAttribute("width",0);return;}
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
 const opts={cache:"no-store",signal:AbortSignal.timeout(4500),headers:{...viewHeader}};
 if(action){opts.method="POST";opts.headers["Content-Type"]="application/json";opts.body=JSON.stringify({run:model?.run??null,role,scenario});}
 const res=await fetch("/api/"+(action||"state"),opts);
 if(res.status===409)return request();
 if(!res.ok)throw Error(res.status);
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
   const c=fig.querySelector(".agp-cursor");c.setAttribute("x1",agpX(i+.5));c.setAttribute("x2",agpX(i+.5));c.setAttribute("visibility","visible");
   fig.querySelector(".agp-readout").textContent=agpReadout(agp,i);
 };
 // Mouse hover and a tap on a phone both show the values for that time of day.
 fig.addEventListener?.("pointermove",e=>{if(e.target.closest?.("svg"))show(e);});
 fig.addEventListener?.("pointerdown",e=>{if(e.target.closest?.("svg"))show(e);});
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
</script></body></html>`;
