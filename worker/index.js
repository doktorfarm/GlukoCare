import {cgmMetrics,agpProfile,DEFINITIONS} from "../lib/cgm-metrics.mjs";
import {SYNTHETIC_PROFILES,SYNTHETIC_START,SYNTHETIC_DAYS,syntheticReadings} from "../lib/synthetic-cgm.mjs";
import {WHO_BMI_FIRST_MONTH,WHO_BMI_MALE,WHO_BMI_FEMALE} from "../lib/who-bmi.mjs";
import {CALCULATORS,CalcError} from "../lib/diabetes-calc.mjs";
import {evidenceFor,evidenceList,evidenceBrief} from "../lib/evidence.mjs";
import {ZrmError,POSITIONS,positionOf,nearest,zrmView,zrmPrepare,zrmHandOver,zrmAccept} from "../lib/zrm.mjs";
import {SW_SOURCE} from "../lib/sw-source.mjs";
import {CLIENT_SCRIPT} from "../lib/client-script.mjs";
import {ICON_192,ICON_512} from "../lib/pwa-icons.mjs";
import {AccessUnavailable,accessOwner,validTeam,validAud} from "../lib/access.mjs";
import {ChatError,emptyChat,overview,channelView,send,markRead,setConsent,decide,BANNER} from "../lib/chat.mjs";
import {ALL_ROLES_PAGE} from "../lib/all-roles.mjs";
import {MOCKUP_PAGE} from "../lib/mockup.mjs";
import {LoopError,SYSTEMS,SITES,DEMO_LABS,GOAL,MSG_TITLES,STATUS_TEXT,MILESTONES,TEAMS,VOLUNTEERS,SUPERVISOR,TASK_TEXT,TASK_TITLES,TASK_STATUS_TEXT,contextOfCase,newCase,settle,act,progress,nextSteps,sensorState,SENSOR_KIND_TEXT,SENSOR_NOTES,SENSOR_TRACES,msgStatus,taskStatus,currentTasks,glucoseKind,ENTRY_TITLES,DECISION_TEXT,handoverCard,VARIANTS,variantOf,patientOf,demoFindingsOf,needsGuardian,lastGuardian} from "../lib/care-loop.mjs";
import {EbmError,cgmRecommendations,triageSignals,classifyDka,classifyHypo,episodeRecommendations,zrmCriteria,sorCriteria,contextRecommendations,AVPU,EPISODE_CAUSES} from "../lib/ebm.mjs";
import {TWO_SYSTEMS_PAGE} from "../lib/two-systems.mjs";
import {siteNav,NAV_WORKER,SITE_NAV_CSS} from "../lib/site-nav.mjs";
import {DESK_PAGE} from "../lib/desk.mjs";
import {LANDING_PAGE} from "../lib/landing.mjs";
import {rescueView} from "../lib/rescue.mjs";
import {CITY_PAGE} from "../lib/city-glucagon.mjs";
import {GDANSK_PAGE,GDANSK_SOURCES} from "../lib/gdansk-page.mjs";
import {LANDING_CITY} from "../lib/landing-city.mjs";
import {SITE_WORKER,siteHome,sitePage} from "../lib/city-site.mjs";
import {PATHWAY_PAGE} from "../lib/pathway-page.mjs";
import {SPHERE_PAGE} from "../lib/sphere-page.mjs";
import {earlyAlarm,firstEarly} from "../lib/early-alarm.mjs";
import {SPHERE_ART_JS} from "../lib/sphere-art.mjs";
import {LOGIN_PAGE} from "../lib/login.mjs";
import {PATH_OF_VARIANT} from "../lib/pathway.mjs";
import {DISTRICT} from "../lib/district.mjs";
import {caseReport} from "../lib/case-report.mjs";
import {summaryFacts,sorSummary} from "../lib/sor-summary.mjs";
import {sorMonitor} from "../lib/sor-monitor.mjs";
import {safetyLoop,safetyLine} from "../lib/safety-loop.mjs";
import {themed,lookLight,PASTEL_PAGES} from "../lib/pastel.mjs";
import {isTrend,parseLog,writeLog,seriesOf,alertIndex,directionOf,levelOf,TREND_SAMPLES,MAX_STEPS} from "../lib/patient-trend.mjs";
// Types are checked by `npm run typecheck` (worker/tsconfig.json); worker/env.d.ts describes the database rows.
/** @typedef {import("../lib/zrm.mjs").View} View */
/** @typedef {import("../lib/zrm.mjs").ZrmCase} ZrmCase */
/** @typedef {import("../lib/chat.mjs").Person} Person */
/** @typedef {import("../lib/chat.mjs").ChatState} ChatState */
/** @typedef {import("../lib/chat.mjs").Message} Message */
/** @typedef {import("../lib/care-loop.mjs").LoopCase} LoopCase */
/** @typedef {import("../lib/care-loop.mjs").System} System */
/** @typedef {System|"C"} LoopViewer  M: ambulance crew (its own steps on the scene), C: the child of the case (patient), who only reads */
const headers = {"Cache-Control":"no-store", "X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
/** @param {unknown} body @param {number} [status] */
const json = (body,status=200)=>Response.json(body,{status,headers});
/** @param {string} message @param {number} status */
const error=(message,status)=>json({error:message},status);
const DELAY=6400;
const DEMO_WINDOW=10000;
const FAMILY_CONTACT_WINDOW=12000;
const DESK_WINDOW=20000;
const STALE_AFTER=2000;
const ZRM_WINDOW=15000;
// Two-systems page: how long a message between the clinic and the SOR takes, and when one sent over a broken link counts
// as failed. Demo parameters only.
const LOOP_DELIVERY=1800;
const LOOP_TIMEOUT=5000;
// A care-network task nobody takes within this time is overdue and waits for the supervisor. Demo parameter only.
const LOOP_TASK_WINDOW=7000;
// The fictional sensor on that page: one replayed reading (5 minutes of the trace) every LOOP_SENSOR_EVERY ms, and a
// reading older than LOOP_SENSOR_STALE ms is shown as old. Demo parameters only; the thresholds are those of
// lib/cgm-metrics.mjs.
const LOOP_SENSOR_EVERY=700;
const LOOP_SENSOR_STALE=2500;
/** @param {number} now @returns {import("../lib/care-loop.mjs").Clock} */
const loopClock=now=>{const g=DEFINITIONS.thresholds["mg/dL"];return {now,delivery:LOOP_DELIVERY,timeout:LOOP_TIMEOUT,taskWindow:LOOP_TASK_WINDOW,
  sensorEvery:LOOP_SENSOR_EVERY,sensorStale:LOOP_SENSOR_STALE,glucose:{veryLow:g.veryLow,low:g.low,high:g.high,veryHigh:g.veryHigh},
  clinicOpen:nearest(positionOf("dom"),warsawClock(now)).clinics.find(p=>p.kind==="diab")?.openNow??null};};
// How long a shared demo room stays open (demo parameter, not a clinical time).
const ROOM_TTL=2*60*60*1000;
const ROOM_ALPHABET="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const values=[109,108,106,103,100,98,95,92,89,85,82,78,74,70,66,62,59,57,56,55,55,56,57];
const interval=400;
// A scenario step: [ms after start, actor, label, changes]. A change set to true means "at this step's time".
/** @type {Record<string, [number, string, string, Record<string, string|boolean|null>?][]>} */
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
    [16100,"Opiekun B","Nie nawiązano kontaktu. Sprawa trafia do kolejki dyżuru GlukoCare.",{phase:"no_contact",failedB:true,deskPhase:"waiting",deskStart:true}],
    [18500,"Dyżur GlukoCare","Przejmuje sprawę",{deskPhase:"owned",deskTaken:true}],
    [21300,"Dyżur GlukoCare","Zapisuje próbę kontaktu",{deskPhase:"attempted",deskAttempt:true}],
    [24100,"Dyżur GlukoCare","Potwierdza kontakt. To nie jest potwierdzenie udzielenia pomocy.",{deskPhase:"confirmed",deskEnded:true}]
  ],
  desk_fail:[
    [0,"System","Uruchomiono fikcyjny sensor"],
    [6400,"System","Alert zapisany na serwerze",{phase:"alert",received:true}],
    [7200,"System","Telefon A potwierdził odbiór alertu"],
    [8900,"Opiekun A","Przejmuje alert",{phase:"accepted",acceptedBy:"A",accepted:true}],
    [11300,"Opiekun A","Nie nawiązano kontaktu. Sprawa wraca do kolejki B.",{phase:"backup",acceptedBy:null,accepted:null,failedA:true,backupAt:true}],
    [13700,"Opiekun B","Przejmuje alert",{phase:"accepted",acceptedBy:"B",accepted:true}],
    [16100,"Opiekun B","Nie nawiązano kontaktu. Sprawa trafia do kolejki dyżuru GlukoCare.",{phase:"no_contact",failedB:true,deskPhase:"waiting",deskStart:true}],
    [18500,"Dyżur GlukoCare","Przejmuje sprawę",{deskPhase:"owned",deskTaken:true}],
    [21300,"Dyżur GlukoCare","Zapisuje próbę kontaktu",{deskPhase:"attempted",deskAttempt:true}],
    [24100,"Dyżur GlukoCare","Nie nawiązano kontaktu. Sprawa pozostaje otwarta.",{deskPhase:"unresolved",deskEnded:true}]
  ],
  sensor_loss:[
    [0,"System","Uruchomiono fikcyjny sensor"],
    [2800,"Sensor demo","Ostatnia odebrana próbka"],
    [4800,"System","Brak nowych danych. Trend zatrzymany; nie utworzono alertu z nieaktualnych danych.",{phase:"sensor_stale",sensorStale:true}]
  ]
};
/** @param {DemoRow} row @param {number} now @param {number} since @param {number} index @returns {LiveState} */
function scripted(row,now,since,index){
  const scenario=row.scenario, events=catalog[scenario], timeline=/** @type {NonNullable<LiveState["timeline"]>} */ ([]);
  const maxIndex=scenario==="sensor_loss"?Math.min(index,7):index;
  /** @type {LiveState} */
  const state={run:row.run,scenario,now,started:row.started,phase:"monitoring",received:null,accepted:null,contacted:null,
    acceptedBy:null,deskPhase:null,samples:values.slice(0,maxIndex+1),sampleMs:interval,totalSamples:values.length,
    sampleObservedAt:row.started+maxIndex*interval,timeline,scenarioComplete:since>=/** @type {typeof events[number]} */ (events.at(-1))[0]};
  for(const [offset,actor,label,patch] of events){
    if(offset>since)break;
    const at=row.started+offset;
    timeline.push({at,offset,actor,label});
    for(const [key,value] of Object.entries(patch??{})){
      /** @type {Record<string, unknown>} */ (state)[key]=value===true&&["received","accepted","contacted","backupAt","failedA","failedB","deskStart","deskTaken","deskAttempt","deskEnded"].includes(key)?at:value;
    }
  }
  return state;
}
// Summary of the synthetic readings, computed with lib/cgm-metrics.mjs. Coverage runs until now (capped at the
// end of the stream), so a lost sensor lowers sensor activity instead of being hidden.
/** @param {LiveState} state @param {number} now */
function summarize(state,now){
  if(!state.samples?.length||state.started==null)return state;
  const end=Math.max(/** @type {number} */ (state.sampleObservedAt)+interval,Math.min(now,state.started+state.totalSamples*interval));
  const readings=state.samples.map((value,i)=>({t:/** @type {number} */ (state.started)+i*interval,value}));
  state.summary=cgmMetrics(readings,{start:state.started,end,intervalMin:interval/60000});
  return state;
}
/** @param {DemoRow|null} row @param {number} now */
function response(row,now){return summarize(stateOf(row,now),now);}
/** @param {DemoRow|null} row @param {number} now @returns {LiveState} */
function stateOf(row,now){
  const state=caseState(row,now);
  const safety=safetyLoop(state,now);
  if(safety)state.safety={...safety,text:safetyLine(safety)};
  return state;
}
// When the server raises the alert of a manual run, in ms after its start: the fixed trace keeps DELAY; a run the
// patient steers raises it at the ALERT_RUN-th low sample in a row, or never when the reading stays at or above low.
/** @param {DemoRow} row @returns {number|null} */
function alertOffset(row){
  const steps=parseLog(row.trend_log);
  if(!steps.length)return DELAY;
  const i=alertIndex(seriesOf(steps,values),DEFINITIONS.thresholds["mg/dL"].low);
  return i===null?null:i*interval;
}
/** @param {DemoRow|null} row @param {number} now @returns {LiveState} */
function caseState(row,now){
  if(!row) return {phase:"idle",samples:[],sampleMs:interval,totalSamples:values.length,now};
  // A manual alert is raised by the server at started+DELAY whether or not anyone reads the state then (the sensor can
  // only be lost before that moment), so every later phase counts from it even if nobody had a tab open.
  const offset=alertOffset(row);
  if(row.scenario==="manual"&&row.received===null&&row.sensor_lost==null&&offset!=null&&now>=row.started+offset)row={...row,received:row.started+offset};
  const lostIndex=row.sensor_lost==null?values.length-1:Math.floor((row.sensor_lost-row.started)/interval);
  const since=Math.max(0,now-row.started), index=Math.min(values.length-1,lostIndex,Math.floor(since/interval));
  if(Object.hasOwn(catalog,row.scenario))return scripted(row,now,since,index);
  // The manual run: the fixed trace, or the series the patient steers (lib/patient-trend.mjs).
  const series=seriesOf(parseLog(row.trend_log),values);
  const sIndex=Math.min(series.length-1,row.sensor_lost==null?series.length-1:Math.floor((row.sensor_lost-row.started)/interval),Math.floor(since/interval));
  const samples=series.slice(0,sIndex+1),g=DEFINITIONS.thresholds["mg/dL"],steps=parseLog(row.trend_log);
  const backupStarts=row.received===null?null:(row.failed_a??row.timed_a??(row.received+DEMO_WINDOW));
  const acceptedBy=row.accepted===null?null:(row.accepted_by||"A");
  const target=backupStarts===null||acceptedBy||row.failed_b!==null?null:
    now<backupStarts ? "A" : now<backupStarts+DEMO_WINDOW ? "B" : null;
  const sensorStale=row.sensor_lost!=null&&now>=row.sensor_lost+STALE_AFTER;
  const phase=row.received===null&&sensorStale?"sensor_stale":row.contacted!==null?"contacted":(row.failed_b!==null||row.timed_b!==null)?"no_contact":
    acceptedBy?"accepted":backupStarts===null?"monitoring":target==="A"?"alert":target==="B"?"backup":(row.failed_a!==null||row.timed_a!==null)?"no_contact":"unclaimed";
  const backupAt=backupStarts!==null&&now>=backupStarts&&acceptedBy!=="A"?backupStarts:null;
  // These phases need a started backup (backupStarts set), and deskDeadline is set whenever deskPhase is.
  const deskStart=phase==="no_contact"||phase==="unclaimed"?(row.failed_b??row.timed_b??(/** @type {number} */ (backupStarts)+DEMO_WINDOW)):null;
  const deskDeadline=/** @type {number} */ (deskStart===null?null:(row.desk_attempt??row.desk_taken??deskStart)+DESK_WINDOW);
  const deskPhase=deskStart===null?null:row.desk_result==="confirmed"?"confirmed":row.desk_result==="failed"?"unresolved":
    row.desk_taken===null?(now<deskDeadline?"waiting":"unattended"):
    now>=deskDeadline?"no_result":row.desk_attempt===null?"owned":"attempted";
  const deskLate=row.desk_ended!=null&&row.desk_attempt!=null&&row.desk_ended>=row.desk_attempt+DESK_WINDOW;
  const deskMissed=deskPhase==="no_result"||deskLate?deskDeadline:null;
  const familyDeadline=phase==="accepted"?/** @type {number} */ (row.accepted)+FAMILY_CONTACT_WINDOW:null;
  return {sensorLost:row.sensor_lost??null,sensorStale,deskPhase,deskLate,deskMissed,deskStart,deskTaken:row.desk_taken,deskAttempt:row.desk_attempt,deskEnded:row.desk_ended,
    deskDeadline,safetyConfirmed:row.safety_confirmed??null,safetyBy:row.safety_by??null,
    timedA:row.timed_a,timedB:row.timed_b,familySeconds:familyDeadline===null?null:Math.max(0,Math.ceil((familyDeadline-now)/1000)),
    deskSeconds:/** @type {(string|null)[]} */ (["waiting","owned","attempted"]).includes(deskPhase)?Math.max(0,Math.ceil((deskDeadline-now)/1000)):null,
    run:row.run,now,started:row.started,sampleObservedAt:row.started+sIndex*interval,samples,sampleMs:interval,totalSamples:series.length,
    direction:directionOf(samples),level:levelOf(samples.at(-1),g),trend:steps.at(-1)?.trend??null,trendSteps:steps.length,
    steerable:row.sensor_lost==null&&sIndex<series.length-1&&steps.length<MAX_STEPS,patientSeen:row.patient_seen??null,
    alertAt:row.received===null?null:row.started+/** @type {number} */ (offset),received:row.received,
    accepted:row.accepted,contacted:row.contacted,acceptedBy,phase,target,backupAt,failedA:row.failed_a,firstAccepted:row.failed_a_accepted,failedB:row.failed_b,
    secondsLeft:target?Math.max(0,Math.ceil((/** @type {number} */ (backupStarts)+(target==="A"?0:DEMO_WINDOW)-now)/1000)):null
  };
}
// FHIR R4 preview following the HL7 CGM IG 1.0.0 profiles (http://hl7.org/fhir/uv/cgm), on synthetic data only.
// Codes and profile ids are copied from the IG source (input/fsh/profiles.fsh). The Patient is fictional and has no
// identifiers. This is a collection for preview, not the IG's $submit-cgm-bundle transaction.
const CGM_IG="http://hl7.org/fhir/uv/cgm/StructureDefinition/";
const FHIR_BASE="https://glukocare.demo/fhir/";
/** @param {string} code @param {string} [display] */
const loinc=(code,display)=>({coding:[{system:"http://loinc.org",code,display}]});
/** @param {number} v */
const pct=v=>({value:Math.round(v*100)/100,unit:"%",system:"http://unitsofmeasure.org",code:"%"});
// With {pseudonym}, builds the research export instead: the Patient carries only the pseudonym, there are no raw
// readings, and every id is a fresh random UUID, so nothing links the export to the run or to the preview above.
/** @param {LiveState} state @param {{pseudonym?: string}} [options] */
function fhirBundle(state,{pseudonym}={}){
  if(!state.samples?.length||state.started==null)return {resourceType:"Bundle",type:"collection",entry:[]};
  const research=pseudonym!=null;
  const tag={tag:[{system:"urn:glukocare:demo",code:"synthetic",display:"Synthetic observation – not for clinical use"}]};
  /** @param {string} suffix */
  const idOf=suffix=>research?crypto.randomUUID():state.run+"-"+suffix;
  const pid=research?crypto.randomUUID():"demo-"+state.run, subject={reference:"Patient/"+pid};
  /** @param {{resourceType: string, id: string} & Record<string, unknown>} resource */
  const entry=(resource)=>({fullUrl:FHIR_BASE+resource.resourceType+"/"+resource.id,resource});
  const out=[entry(research?{resourceType:"Patient",id:pid,meta:tag,identifier:[{system:"urn:glukocare:demo:pseudonym",value:pseudonym}]}:
    {resourceType:"Patient",id:pid,meta:tag,name:[{text:"Pacjent fikcyjny (demo)"}]})];
  if(!research)state.samples.forEach((value,i)=>out.push(entry({
    resourceType:"Observation",id:state.run+"-"+i,status:"final",meta:{...tag,profile:[CGM_IG+"cgm-sensor-reading-mass-per-volume"]},
    code:loinc("99504-3","Glucose [Mass/volume] in Interstitial fluid"),subject,
    effectiveDateTime:new Date(/** @type {number} */ (state.started)+i*interval).toISOString(),
    valueQuantity:{value,unit:"mg/dl",system:"http://unitsofmeasure.org",code:"mg/dL"}
  })));
  const m=/** @type {SummaryWithReadings} */ (state.summary), day=/** @param {number} t */ t=>new Date(t).toISOString().slice(0,10);
  const period={start:day(m.start),end:day(m.end-1)};
  /** @param {string} id @param {string} profile @param {ReturnType<typeof loinc>} code @param {object} extra */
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
/** @param {unknown} v */
const csvCell=v=>{const t=v==null?"":String(v);return /[",;\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;};
/** @param {NonNullable<LiveState["summary"]>} m @param {string} pseudonym */
function researchCsvRow(m,pseudonym){
  const r2=/** @param {number|null|undefined} x */ x=>x==null?null:Math.round(x*100)/100, day=/** @param {number} t */ t=>new Date(t).toISOString().slice(0,10), p=m.percent;
  return [pseudonym,"true",m.definitions,day(m.start),day(m.end-1),m.readings,m.expectedReadings,r2(m.activePercent),m.sufficient?"true":"false",m.insufficientBecause.join("; "),
    r2(p?.veryLow),r2(p?.low),r2(p?.inRange),r2(p?.tightRange),r2(p?.high),r2(p?.veryHigh),r2(m.mean),r2(m.sd),r2(m.cvPercent),r2(m.gmiPercent)].map(csvCell).join(",")+"\r\n";
}
// Time zones offered for the AGP time of day. Which one a study uses is a protocol decision; the demo shows Polish time
// (with summer time) by default, and UTC for comparison. Metrics do not depend on the zone.
const AGP_ZONES={"Europe/Warsaw":"czas polski","UTC":"UTC"};
const DEFAULT_AGP_ZONE="Europe/Warsaw";
// The fixed 14-day synthetic cohort (lib/synthetic-cgm.mjs), computed once per zone: same seeds, same numbers.
/** @type {Map<string, CohortMember[]>} */
const cohortCache=new Map();
/** @param {string} [timeZone] @returns {CohortMember[]} */
function syntheticCohort(timeZone=DEFAULT_AGP_ZONE){
  if(!cohortCache.has(timeZone)){
    const start=SYNTHETIC_START,end=start+SYNTHETIC_DAYS*86400000;
    const r0=/** @param {number|null|undefined} v */ v=>v==null?null:Math.round(v);
    cohortCache.set(timeZone,SYNTHETIC_PROFILES.map(p=>{
      const readings=syntheticReadings(p);
      // AGP as [p5,p25,p50,p75,p95] per 15-minute bin of local time of day, or null for a sparse bin.
      // A bin with a median has all five percentiles (agpProfile fills them together).
      const agp=agpProfile(readings,{timeZone}).map(b=>b.p50==null?null:/** @type {number[]} */ ([b.p5,b.p25,b.p50,b.p75,b.p95].map(r0)));
      return {id:p.id,label:p.label,metrics:cgmMetrics(readings,{start,end}),agp};
    }));
  }
  return /** @type {CohortMember[]} */ (cohortCache.get(timeZone));
}
/** @param {NonNullable<LiveState["summary"]>} m @param {string} pseudonym */
function researchCsv(m,pseudonym){return CSV_COLUMNS.join(",")+"\r\n"+researchCsvRow(m,pseudonym);}
/** @param {D1Database} db @param {string} owner */
async function researchRow(db,owner){return /** @type {ResearchRow|null} */ (await db.prepare("SELECT * FROM research WHERE owner=?").bind(owner).first());}
/** @param {ResearchRow|null} row */
const auditView=row=>row?{pseudonym:row.pseudonym,audit:JSON.parse(row.audit).slice(-20).reverse()}:{pseudonym:null,audit:[]};
// Access policy: which view may read or change what. In the demo the user picks the view (X-GlukoCare-View header,
// or ?widok= on a plain link), so this is data minimisation, not security. With real accounts the role must come from
// the login session; viewOf changes and this table stays.
/** @type {Record<string, View>} */
const VIEW_CODES={pacjent:"P",opiekun:"A",rezerwowy:"B",dyzur:"D",badacz:"R",poradnia:"K",przychodnia:"K",sor:"E",karetka:"M",dziecko:"C",punkt:"Q",poz:"Q",zespol:"Z",wolontariusz:"W",nadzor:"N"};
/** @type {Record<"live"|"zrm"|"research"|"calc"|"chat"|"loop", View[]>} */
const ACCESS={live:["P","A","B","D"],zrm:["P","A","B","D"],research:["R"],calc:["P","A","B","D"],chat:["P","A","B","D"],loop:["K","E","M","C","Q","Z","W","N"]};
/** @param {Request} request @param {URL} u @returns {View|null} */
function viewOf(request,u){
  const header=request.headers.get("X-GlukoCare-View");
  if(header!=null)return /** @type {string[]} */ (Object.values(VIEW_CODES)).includes(header)?/** @type {View} */ (header):null;
  return Object.hasOwn(VIEW_CODES,/** @type {string} */ (u.searchParams.get("widok")))?VIEW_CODES[/** @type {string} */ (u.searchParams.get("widok"))]:null;
}
/** @param {View|null} view @param {keyof typeof ACCESS} area */
function denied(view,area){
  if(!view)return error("Brak widoku w żądaniu.",400);
  if(ACCESS[area].includes(view))return null;
  if(area==="calc")return error("Kalkulatory są w widokach pacjenta, opiekunów i dyżuru.",403);
  if(area==="zrm")return error("Symulacja ZRM i mapa placówek są w widokach pacjenta, opiekunów i dyżuru.",403);
  if(area==="chat")return error("Wiadomości są w widokach pacjenta, opiekunów i zespołu.",403);
  if(area==="loop")return error("Sprawa przychodnia–SOR jest w widokach przychodni, SOR i sieci opieki.",403);
  if(view&&ACCESS.loop.includes(view))return error("Widoki przychodni, SOR i sieci opieki widzą tylko wspólną sprawę, nie odczyty alertu ani dane badawcze.",403);
  return error(area==="research"?"Dane badawcze są dostępne tylko w widoku badacza.":
    "Widok badacza nie ma dostępu do odczytów ani historii zdarzeń, tylko do eksportu metryk pod pseudonimem.",403);
}
// Append-only access log. The write succeeds only if nobody changed the list since we read it;
// a read is retried a few times, and data is never served if its log entry could not be written.
/** @param {D1Database} db @param {string} owner @param {object} entry @param {number} now @param {number} attempts */
async function appendAudit(db,owner,entry,now,attempts){
  await db.prepare("INSERT INTO research(owner,pseudonym,created,audit) VALUES(?,?,?,?) ON CONFLICT(owner) DO NOTHING")
    .bind(owner,newPseudonym(),now,JSON.stringify([{at:now,role:"system",action:"pseudonym"}])).run();
  for(let i=0;i<attempts;i++){
    const before=/** @type {ResearchRow} */ (await researchRow(db,owner)); // the INSERT above leaves a row
    const appended=await db.prepare("UPDATE research SET audit=? WHERE owner=? AND audit=?")
      .bind(JSON.stringify([...JSON.parse(before.audit),entry]),owner,before.audit).run();
    if(appended.meta.changes)return before;
  }
  return null;
}
// Dose-free calculators (lib/diabetes-calc.mjs). Stateless: nothing is stored, so they work without the database.
const WHO_BMI={male:WHO_BMI_MALE,female:WHO_BMI_FEMALE,firstMonth:WHO_BMI_FIRST_MONTH};
/** @param {Request} request @param {URL} u @param {View|null} view */
async function calculate(request,u,view){
  const name=/** @type {keyof typeof CALCULATORS} */ (u.pathname.slice("/api/calc/".length));
  if(!Object.hasOwn(CALCULATORS,name))return error("Nie ma takiego kalkulatora.",404);
  if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
  const no=denied(view,"calc");if(no)return no;
  if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
    return error("Niedozwolone źródło żądania.",403);
  const raw=await request.text();
  if(raw.length>600)return error("Nieprawidłowe żądanie.",400);
  /** @type {unknown} */
  let input; try { input=JSON.parse(raw); } catch { return error("Nieprawidłowe żądanie.",400); }
  if(!input||typeof input!=="object"||Array.isArray(input))return error("Nieprawidłowe żądanie.",400);
  try { return json({calculator:name,result:CALCULATORS[name](input,WHO_BMI),evidence:evidenceFor(name)}); }
  catch(e){ if(e instanceof CalcError)return error(e.message,400); throw e; }
}
// Messaging (lib/chat.mjs). The state is one JSON row per account; every change is a conditional UPDATE on the row as
// read, retried a few times, so two sends at once both land and a late request cannot overwrite a newer state.
/** @param {D1Database} db @param {string} owner @returns {Promise<{raw: string|null, state: ChatState}>} */
async function chatState(db,owner){
  const row=/** @type {StateRow|null} */ (await db.prepare("SELECT * FROM chat WHERE owner=?").bind(owner).first());
  return row?{raw:row.state,state:JSON.parse(row.state)}:{raw:null,state:emptyChat()};
}
/** @typedef {{state: ChatState, message?: Message}} ChatChange */
/** @param {D1Database} db @param {string} owner @param {(state: ChatState) => ChatChange} change @returns {Promise<ChatChange|null>} */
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
/** @param {Request} request @param {URL} u @param {View|null} view @param {D1Database} db @param {string} owner @param {number} now */
async function chat(request,u,view,db,owner,now){
  const no=denied(view,"chat");if(no)return no;
  const who=/** @type {Person} */ (view); // denied() lets only P, A, B and D through
  const parts=u.pathname.split("/").slice(3); // after /api/chat
  if(request.method==="GET"){
    const {state}=await chatState(db,owner);
    if(parts.length===0)return json({banner:BANNER,channels:overview(state,who)});
    if(parts.length===1)return json(channelView(state,parts[0],who));
    return error("Brak takiego adresu.",404);
  }
  if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
  if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
    return error("Niedozwolone źródło żądania.",403);
  const raw=await request.text();
  if(raw.length>1500)return error("Nieprawidłowe żądanie.",400);
  // Any JSON may arrive; each field is unknown until checked (a field of a number or string reads as undefined).
  /** @type {Record<string, unknown>|null} */
  let args; try { args=JSON.parse(raw); } catch { return error("Nieprawidłowe żądanie.",400); }
  if(!args||typeof args!=="object")return error("Nieprawidłowe żądanie.",400);
  if((args.role??null)!==(view==="P"?null:view))return error("Rola w żądaniu nie zgadza się z widokiem.",403);
  const route=parts.join("/");
  /** @type {((s: ChatState) => ChatChange)|null} */
  const change=
    parts.length===2&&parts[1]==="send"?s=>{const r=send(s,{channel:parts[0],text:args.text,who,now});return {state:r.state,message:r.message};}:
    parts.length===2&&parts[1]==="read"?s=>markRead(s,{channel:parts[0],upTo:args.upTo,who}):
    route==="consent"?s=>({state:setConsent(s,{granted:args.granted,who,now})}):
    route==="decide"?s=>({state:decide(s,{id:args.id,decision:args.decision,who,now})}):null;
  if(!change)return error("Brak takiego adresu.",404);
  const out=await chatChange(db,owner,change);
  if(!out)return error("Nie udało się zapisać zmiany. Spróbuj ponownie.",409);
  const channel=/** @type {string} */ (parts.length===2?parts[0]:route==="consent"||route==="decide"?"grupa":null); // change above was one of these
  return json({message:out.message,channel:channelView(out.state,channel,who)});
}
// Simulated ZRM step and nearest facilities (lib/zrm.mjs). The case is bound to the demo run and readable by every live
// view; only the desk acts. Opening hours use Polish time.
const warsawParts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Warsaw",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
/** @type {Record<string, number>} */
const WEEKDAYS={Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6,Sun:7};
/** @param {number} t */
function warsawClock(t){const p=Object.fromEntries(warsawParts.formatToParts(t).map(x=>[x.type,x.value]));return {weekday:WEEKDAYS[p.weekday],minute:Number(p.hour)*60+Number(p.minute)};}
// Shared demo room. Behind Cloudflare Access every signed-in account has its own simulation; a room lets the accounts of
// a demo (e.g. the patient's phone and A's phone, signed in as different people) share one. The host opens a room and
// gets a code; an account that joins with it reads and drives the host's demo, messages and ZRM case. Research data
// stays with each account. Codes are 8 characters from a 32-letter alphabet (40 bits); a room ends after ROOM_TTL.
/** @returns {string} */
function newRoomCode(){
  const bytes=crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes,b=>ROOM_ALPHABET[b%32]).join("");
}
/** "abcd-2345" or "ABCD 2345" → "ABCD2345", or null when it cannot be a code. @param {unknown} raw */
function roomCode(raw){
  if(typeof raw!=="string"||raw.length>20)return null;
  const code=raw.toUpperCase().replace(/[\s-]/g,"");
  return code.length===8&&[...code].every(c=>ROOM_ALPHABET.includes(c))?code:null;
}
/** @param {string} code */
const showCode=code=>code.slice(0,4)+"-"+code.slice(4);
/**
 * Whose simulation this account sees: the host's while it is in an open room, otherwise its own.
 * @param {D1Database} db @param {string} account @param {number} now
 * @returns {Promise<{owner: string, room: RoomRow|null, role: "host"|"member"|"none", left: RoomRow|null}>}
 */
async function roomOf(db,account,now){
  const hosted=/** @type {RoomRow|null} */ (await db.prepare("SELECT * FROM room WHERE host=?").bind(account).first());
  if(hosted&&hosted.expires>now)return {owner:account,room:hosted,role:"host",left:null};
  const member=/** @type {RoomMemberRow|null} */ (await db.prepare("SELECT * FROM room_member WHERE account=?").bind(account).first());
  if(!member?.code)return {owner:account,room:null,role:"none",left:null};
  const room=/** @type {RoomRow|null} */ (await db.prepare("SELECT * FROM room WHERE code=?").bind(member.code).first());
  if(!room||room.expires<=now)return {owner:account,room:null,role:"none",left:room??{host:"",code:member.code,created:0,expires:0}};
  return {owner:room.host,room,role:"member",left:null};
}
/** @param {Awaited<ReturnType<typeof roomOf>>} r @param {number} now */
function roomView(r,now){
  if(r.room)return {role:r.role,code:showCode(r.room.code),minutesLeft:Math.max(0,Math.ceil((r.room.expires-now)/60000)),
    note:r.role==="host"?"Osoby z tym kodem widzą Twoją symulację i mogą nią sterować. Dane badawcze zostają przy każdym koncie.":
      "Widzisz symulację gospodarza pokoju i możesz nią sterować. Twoje dane badawcze zostają na Twoim koncie."};
  return {role:"none",code:null,minutesLeft:null,note:r.left?"Pokój "+showCode(r.left.code)+" jest zamknięty albo wygasł. Widzisz znowu własną symulację.":
    "Każde konto ma własną symulację. Pokój pozwala kilku kontom oglądać jedną."};
}
/** @param {Request} request @param {URL} u @param {View|null} view @param {D1Database} db @param {string} account @param {number} now */
async function room(request,u,view,db,account,now){
  const no=denied(view,"live");if(no)return no;
  const current=await roomOf(db,account,now);
  if(u.pathname==="/api/room"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return json(roomView(current,now));
  }
  if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
  if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
    return error("Nieprawidłowe żądanie.",403);
  const raw=await request.text();
  if(raw.length>200)return error("Nieprawidłowe żądanie.",400);
  /** @type {Record<string, unknown>} */
  let args;
  try{const parsed=raw?JSON.parse(raw):{};if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw 0;args=parsed;}catch{return error("Nieprawidłowe żądanie.",400);}
  const action=u.pathname.slice("/api/room/".length);
  if(action==="create"){
    if(current.role==="member")return error("Najpierw opuść pokój, do którego należysz.",409);
    // A new code each time: an old code stops working at once.
    await db.prepare("INSERT INTO room(host,code,created,expires) VALUES(?,?,?,?) ON CONFLICT(host) DO UPDATE SET code=excluded.code,created=excluded.created,expires=excluded.expires")
      .bind(account,newRoomCode(),now,now+ROOM_TTL).run();
    return json(roomView(await roomOf(db,account,now),now));
  }
  if(action==="join"){
    const code=roomCode(args.code);
    if(!code)return error("Kod pokoju ma 8 znaków, np. ABCD-2345.",400);
    if(current.role==="host")return error("Masz otwarty własny pokój. Zamknij go, zanim dołączysz do innego.",409);
    const target=/** @type {RoomRow|null} */ (await db.prepare("SELECT * FROM room WHERE code=?").bind(code).first());
    if(!target||target.expires<=now)return error("Nie ma otwartego pokoju z tym kodem.",404);
    if(target.host===account)return error("To Twój pokój.",409);
    await db.prepare("INSERT INTO room_member(account,code,joined) VALUES(?,?,?) ON CONFLICT(account) DO UPDATE SET code=excluded.code,joined=excluded.joined")
      .bind(account,code,now).run();
    return json(roomView(await roomOf(db,account,now),now));
  }
  if(action==="leave"){
    if(current.role==="host")await db.prepare("UPDATE room SET expires=? WHERE host=?").bind(now,account).run();
    else await db.prepare("UPDATE room_member SET code=NULL WHERE account=?").bind(account).run();
    const after=await roomOf(db,account,now);
    return json({...roomView(after,now),note:current.role==="host"?"Pokój zamknięty. Osoby z kodem widzą znowu własne symulacje.":"Opuszczono pokój. Widzisz znowu własną symulację."});
  }
  return error("Brak takiego adresu.",404);
}
/** @param {Request} request @param {URL} u @param {View|null} view @param {D1Database} db @param {string} owner @param {number} now @param {LiveState} state */
async function zrm(request,u,view,db,owner,now,state){
  const no=denied(view,"zrm");if(no)return no;
  if(u.pathname==="/api/places"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    const where=u.searchParams.has("x")?{x:u.searchParams.get("x"),y:u.searchParams.get("y")}:(u.searchParams.get("miejsce")??"dom");
    return json({...nearest(positionOf(where),warsawClock(now)),positions:Object.entries(POSITIONS).map(([id,p])=>({id,...p}))});
  }
  const row=/** @type {StateRow|null} */ (await db.prepare("SELECT * FROM zrm WHERE owner=?").bind(owner).first());
  /** @type {ZrmCase|null} */
  const kase=row?JSON.parse(row.state):null;
  const ctx={run:state.run??null,deskPhase:state.deskPhase??null,now,window:ZRM_WINDOW};
  if(u.pathname==="/api/zrm"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return json({run:ctx.run,...zrmView(kase,ctx,view)});
  }
  const step=/** @type {Record<string, string>} */ ({"/api/zrm/prepare":"prepare","/api/zrm/handover":"handover","/api/zrm/dispatcher-accept":"accept"})[u.pathname];
  if(!step)return error("Brak takiego adresu.",404);
  if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
  if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
    return error("Niedozwolone źródło żądania.",403);
  const raw=await request.text();
  if(raw.length>300)return error("Nieprawidłowe żądanie.",400);
  // Any JSON may arrive; each field is unknown until checked (a field of a number or string reads as undefined).
  /** @type {Record<string, unknown>|null} */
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
// Two systems, one goal (lib/care-loop.mjs, lib/ebm.mjs, page lib/two-systems.mjs). One case per account; each system
// reads it through its own view, which shows only what that system may see. Every step is a conditional UPDATE on the
// row as read, and the case's version must match, so a late request never moves the lead back.
/** @type {Map<string, any>} */
const loopMetricsCache=new Map();
/** @param {string} id */
function loopMetrics(id){
  if(!loopMetricsCache.has(id)){
    const p=/** @type {typeof SYNTHETIC_PROFILES[number]} */ (SYNTHETIC_PROFILES.find(x=>x.id===id));
    const m=cgmMetrics(syntheticReadings(p),{start:SYNTHETIC_START,end:SYNTHETIC_START+SYNTHETIC_DAYS*86400000});
    loopMetricsCache.set(id,m);
  }
  return loopMetricsCache.get(id);
}
/** Primary-care points of the fictional town (lib/zrm.mjs), nearest to the patient's home first, with opening hours now. @param {number} now */
const loopPoints=now=>nearest(positionOf("dom"),warsawClock(now)).clinics.filter(p=>p.kind==="poz"||p.kind==="night").map(p=>({id:p.id,name:p.name,openNow:p.openNow}));
/** @param {Record<string, unknown>} labs @param {"hypo"|"dka"} scenario */
const assessLabs=(labs,scenario)=>scenario==="dka"?classifyDka(labs):classifyHypo(labs);
/** Criteria after glucagon (lib/ebm.mjs): the crew's findings on the scene, the SOR's after observation. Throws on bad input.
 * @param {"zrm"|"sor"} place @param {Record<string, unknown>} f @param {"hypo"|"dka"} scenario */
const checkFindings=(place,f,scenario)=>place==="zrm"?zrmCriteria(f):sorCriteria(scenario,f);
/** The criteria of findings already stored, or null. @param {"zrm"|"sor"} place @param {Record<string, unknown>|null|undefined} f @param {LoopCase} k */
const criteriaOf=(place,f,k)=>place==="sor"&&k.scenario==="dka"?sorCriteria("dka",null):!f?null:place==="zrm"?zrmCriteria(f,{adultPatient:!!variantOf(k).adultPatient}):sorCriteria(k.scenario,f);
/** Where the patient is before the SOR in this case's variant, and the fictional way of the crew there (lib/district.mjs). @param {LoopCase} k */
function tripOf(k){
  const v=variantOf(k),base=DISTRICT.trips[k.scenario];
  return {at:v.at,by:v.by??base.by,dest:v.dest??"sor",route:k.scenario==="hypo"?DISTRICT.zrmRoutes[v.route??v.at]??base.route:base.route};
}
/**
 * The place of the patient as the phone app would share it with the crew once the sensor has detected the episode: a place on
 * the drawn map, never a coordinate and never the browser's GPS. Shared from the detection until the crew is on the scene; while
 * the phone sends nothing (the same link as the sensor) it is the last known place, shown as old. Hypoglycaemia only: in the
 * ketoacidosis case the parents drive. @param {LoopCase} k @param {ReturnType<typeof sensorState>} st
 */
function locationOf(k,st){
  if(k.scenario!=="hypo"||!st.detected)return null;
  const at=tripOf(k).at,place=DISTRICT.places.find(p=>p.id===at),ended=k.zrm?.arrived??null,fresh=ended==null&&!st.stale&&!st.lost;
  return {place:at,name:place?place.name:at,since:st.detected.at,ended,fresh,at:fresh||!st.last?null:st.last.at,
    source:"Telefon pacjenta z aplikacją: miejsce na schemacie dzielnicy (symulacja, bez GPS i bez prawdziwych adresów).",
    who:"Widzą je tylko ZRM i poradnia prowadząca, od alarmu do przyjazdu zespołu.",
    text:ended!=null?"Udostępnianie zakończone: zespół ZRM jest na miejscu.":fresh?"Udostępniane teraz.":"Telefon nie przesyła danych: to ostatnie znane miejsce, nie bieżące."};
}
/** The circumstances that shape the clinic's points (lib/ebm.mjs contextRecommendations): the crew's record first, else the variant. @param {LoopCase} k */
function contextOf(k){
  const v=variantOf(k),f=k.zrm?.findings;
  const glucagon=f?(f.glucagonGiven===true?"given":v.glucagon==="expired"?"expired":"none"):v.glucagon??null;
  return {cause:typeof f?.cause==="string"?f.cause:v.cause??null,glucagon:k.scenario==="hypo"?glucagon:null,adult:k.scenario==="hypo"?(typeof f?.adultStays==="boolean"?f.adultStays:v.adult):undefined,pump:!!v.pump,flags:v.flags??[],newOnset:!!v.newOnset,adultPatient:!!v.adultPatient,setting:contextOfCase(k).setting};
}
/** The episode as the clinic classifies it: from the SOR's labs, or, when the child stayed at the scene, from the lowest
 * sensor reading and the crew's record that someone else had to help (glucagon). @param {LoopCase} k @param {ReturnType<typeof loopClock>} c */
function episodeOf(k,c){
  if(k.sor.labs)return assessLabs(k.sor.labs,k.scenario);
  if(k.zrm?.decision==="stay"&&k.zrm.findings){const rs=sensorState(k,c).readings;if(rs.length)return classifyHypo({glucoseMgdl:Math.min(...rs.map(r=>r.mgdl)),neededAssistance:k.zrm.findings.glucagonGiven===true});}
  return null;
}
// A glucometer entry measured more than this many minutes before it was entered is shown as an old reading, not the
// current one. Demo parameter, not a clinical rule.
const ENTRY_FRESH_MIN=15;
/**
 * The result of a manual entry, computed from its stored input (throws on bad input): a glucometer value by the
 * consensus thresholds, a diagnosis by the guideline criteria of lib/ebm.mjs, a meal in exchanges. Never a dose.
 * @param {import("../lib/care-loop.mjs").EntryType} type @param {Record<string, unknown>} input @param {number} at
 */
function entryResult(type,input,at){
  if(type==="glucose"){
    const v=input.mgdl,m=input.minutesAgo??0;
    if(typeof v!=="number"||!Number.isInteger(v)||v<20||v>600)throw new LoopError("Glikemia: podaj liczbę całkowitą 20–600 mg/dl (zakres typowego glukometru).");
    if(typeof m!=="number"||!Number.isInteger(m)||m<0||m>720)throw new LoopError("Czas pomiaru: podaj, ile minut temu (0–720).");
    const kind=glucoseKind(v,/** @type {NonNullable<ReturnType<typeof loopClock>["glucose"]>} */ (loopClock(at).glucose));
    return {mgdl:v,minutesAgo:m,measured:at-m*60000,fresh:m<=ENTRY_FRESH_MIN,kind,kindText:SENSOR_KIND_TEXT[kind],evidence:["attd-2019-ranges"],
      note:m<=ENTRY_FRESH_MIN?"Pomiar bieżący.":"Pomiar sprzed "+m+" min: to stary odczyt, nie stan obecny."};
  }
  if(type==="diagnosis"){
    if(input.kind==="dka")return classifyDka(input);
    if(input.kind==="hypo")return classifyHypo(input);
    throw new LoopError("Wybierz rozpoznanie do sprawdzenia: hipoglikemia albo kwasica ketonowa.");
  }
  if(input.name!==undefined&&(typeof input.name!=="string"||input.name.length>40))throw new LoopError("Nazwa posiłku: do 40 znaków.");
  return {...CALCULATORS.meal(input),evidence:["ww-wbt"]};
}
const LAB_LABELS={glucoseMgdl:"Glukoza (mg/dl)",ph:"pH żylne",bicarbonate:"HCO₃⁻ (mmol/l)",ketonesMmol:"β-hydroksymaślan (mmol/l)",neededAssistance:"Wymagał pomocy innej osoby"};
/** @param {any} m */
const brief=m=>({sufficient:m.sufficient,percent:m.percent,gmi:Math.round((m.gmiPercent??0)*10)/10,cv:Math.round((m.cvPercent??0)*10)/10});
/**
 * What one system sees of the case. The envelope of every message and the shared log are common; contents are not:
 * the SOR sees the clinic's package only once it arrived, the clinic sees the discharge only once it opened it.
 * @param {LoopCase|null} k @param {number} now @param {LoopViewer} who
 */
function loopView(k,now,who){
  const c=loopClock(now);
  const base={now,goal:GOAL,systems:SYSTEMS,sites:/** @type {Readonly<Record<"K"|"E", string>>} */ (SITES),milestones:MILESTONES.map(m=>({...m,done:false})),demo:{delivery:LOOP_DELIVERY,timeout:LOOP_TIMEOUT,taskWindow:LOOP_TASK_WINDOW,sensorEvery:LOOP_SENSOR_EVERY,sensorStale:LOOP_SENSOR_STALE},district:DISTRICT,
    variants:Object.fromEntries(Object.entries(VARIANTS).map(([sc,vs])=>[sc,Object.entries(vs).map(([id,v])=>({id,label:v.label,path:/** @type {Record<string,string>} */ (PATH_OF_VARIANT[/** @type {"hypo"|"dka"} */ (sc)])[id]??null}))])),
    network:{points:loopPoints(now),teams:TEAMS,volunteers:VOLUNTEERS,supervisor:SUPERVISOR},
    note:"Symulacja na danych fikcyjnych. Wsparcie decyzji z cytowaniem źródeł; bez dawek, zleceń i kategorii triażu."};
  if(!k)return {...base,case:null,evidence:{}};
  const patient=patientOf(k), metrics=loopMetrics(patient.profile), variant=variantOf(k), trip=tripOf(k);
  if(variant.site||variant.siteE)base.sites={...SITES,...(variant.site?{K:variant.site}:{}),...(variant.siteE?{E:variant.siteE}:{})};
  // The ambulance crew (M) and the child of the case (C) only read the case, each the little that is theirs: the crew where the
  // child is, the last reading and the nearest rescue kit in date; the patient their own reading and plain words.
  if(who==="M"||who==="C")return {...base,network:null,case:readerView(k,c,who,patient)};
  const last=(/** @type {string} */ kind)=>k.msgs.filter(m=>m.kind===kind).at(-1)??null;
  const classification=episodeOf(k,c);
  const d=handoverCard(k), ds=d?msgStatus(d,c):null, s=last("summary"), ss=s?msgStatus(s,c):null;
  const handedBack=!!d&&d.accepted!=null;
  // A child with no diagnosis yet has no CGM report in any clinic: no metrics, no plan from them.
  const baseRecs=variant.newOnset?[]:cgmRecommendations(metrics);
  // The circumstances add their own points: the days with PE or the evening after training (ISPED 2024), the glucagon that was
  // not at hand, no adult nearby, a pump failure.
  const episode=handedBack&&classification?[...episodeRecommendations(classification,{adultPatient:!!variant.adultPatient}).filter(r=>!(variant.newOnset&&r.id==="ep-dka")),...contextRecommendations(contextOf(k))]:[];
  /** @type {string[]} */
  const ids=[];
  /** @type {Record<string, unknown>} */
  const out={id:k.id,version:k.version,scenario:k.scenario,variant:k.variant??Object.keys(VARIANTS[k.scenario])[0],variantLabel:variant.label,pathway:["K","E"].includes(who)?/** @type {Record<string,string>} */ (PATH_OF_VARIANT[k.scenario])[k.variant??Object.keys(VARIANTS[k.scenario])[0]]??null:null,owner:k.owner,linkDown:k.linkDown,progress:progress(k,c),next:nextSteps(k,c,who),
    patient:{name:patient.name,age:patient.age,story:patient.story,profile:patient.profile},
    // Who and where, so the pages word every line for this patient (an older adult is never sent to a school).
    context:{...contextOfCase(k),placeName:DISTRICT.places.find(p=>p.id===trip.at)?.name??trip.at},
    msgs:k.msgs.map(m=>{const st=msgStatus(m,c);return {id:m.id,kind:m.kind,title:MSG_TITLES[m.kind],from:m.from,to:m.to,sent:m.sent,linkDown:m.linkDown,attempt:m.attempt,status:st,statusText:m.kind==="request"&&st==="accepted"?"obsłużona: system przychodni odesłał kartę":m.kind==="summary"&&st==="accepted"?"włączona przez SOR do triażu":STATUS_TEXT[st]};}),
    // Network participants see the network part of the log only: what happened at the SOR is not theirs to know.
    log:["K","E"].includes(who)?k.log:k.log.filter(e=>e.net)};
  const tasks=currentTasks(k);
  /** @param {import("../lib/care-loop.mjs").Task} t @param {boolean} withText */
  const taskOut=(t,withText)=>{const st=taskStatus(t,c);return {id:t.id,kind:t.kind,title:TASK_TITLES[t.kind],role:t.role,to:t.to,toName:t.toName,sent:t.sent,attempt:t.attempt,linkDown:t.linkDown,taken:t.taken,done:t.done,declined:t.declined,withdrawn:t.withdrawn,
    status:st,statusText:TASK_STATUS_TEXT[st],text:withText?(t.kind==="training"?variant.training??TASK_TEXT.training[k.scenario]:TASK_TEXT[t.kind]):null};};
  // Everyone in the case sees where each task stands (to draw the network); the text of a task only its addressee,
  // the clinic and the supervisor. The SOR, Q, Z, W never see the clinic plan; W never anything clinical.
  out.net={dispatched:k.net.dispatched,confirmed:k.net.confirmed,all:k.net.tasks.map(t=>taskOut(t,false)),
    mine:["Q","Z","W"].includes(who)?tasks.filter(t=>t.role===who).map(t=>taskOut(t,true)):["K","N"].includes(who)?tasks.map(t=>taskOut(t,true)):[]};
  if(!["K","E"].includes(who)){
    out.patient=who==="W"?{name:patient.name}:{name:patient.name,age:patient.age};
    delete out.scenario;delete out.variant;delete out.variantLabel;
    // The volunteer is not told about the hospital stay: only the network's own milestones.
    if(who==="W"){const pr=/** @type {ReturnType<typeof progress>} */ (out.progress);out.progress={...pr,milestones:pr.milestones.filter(m=>m.id==="network"||m.id==="closed")};}
    out.msgs=[];
    return {...base,case:out,demoLabs:null,labLabels:null,evidence:{}};
  }
  if(who==="K"){
    const recs=[...episode.map(r=>({...r,isNew:true})),...baseRecs.map(r=>({...r,isNew:false}))];
    recs.forEach(r=>ids.push(...r.evidence));
    const opened=ds==="read"||ds==="accepted";
    if(opened&&classification)ids.push(...classification.evidence);
    out.clinic={metrics:variant.newOnset?null:brief(metrics),
      plan:{version:handedBack?2:1,recs,basis:variant.newOnset?(handedBack?"Nowy pacjent poradni: plan po rozpoznaniu, bez raportu CGM.":"Pacjent nie jest jeszcze w poradni: brak raportu CGM i planu."):handedBack?"Przeliczony po przejęciu karty z SOR: raport CGM i epizod.":"Na podstawie raportu CGM z 14 dni."},
      dischargeStatus:ds?STATUS_TEXT[ds]:null,
      discharge:opened&&classification?{story:patient.story,discharged:k.sor.discharged,classification,from:d&&d.kind==="zrm"?"ZRM":"SOR",
        decision:d&&d.kind==="zrm"?DECISION_TEXT.stay:k.sor.decision?DECISION_TEXT[k.sor.decision]:null,
        zrm:k.zrm&&k.zrm.findings?criteriaOf("zrm",k.zrm.findings,k):null}:null,
      contact:k.poz.contact};
    // The sensor reaches the clinic system only: the SOR, the network and the volunteer never get the raw stream.
    const st=sensorState(k,c),sev=k.scenario==="dka"?["attd-2019-ranges","ispad-2022-dka"]:["attd-2019-ranges"];ids.push(...sev);
    // Each reading carries its band (the same ATTD thresholds as the detection), so the page draws it without its own rules.
    out.sensor={...st,readings:st.readings.map(r=>({...r,kind:c.glucose?glucoseKind(r.mgdl,c.glucose):null})),total:SENSOR_TRACES[k.scenario].length,kindText:st.kind?SENSOR_KIND_TEXT[st.kind]:null,note:SENSOR_NOTES[k.scenario],evidence:sev,
      lostSince:st.lost&&k.sensor?k.sensor.gaps.at(-1)?.from??null:null,
      // Sfera's early alarm (lib/early-alarm.mjs): trend forecast on the same thresholds; it does not start the case.
      early:c.glucose?earlyAlarm(st.readings,c.glucose,{stale:st.stale,lost:st.lost}):null,
      earlyAt:c.glucose&&k.scenario==="hypo"?firstEarly(st.readings,c.glucose):null};
    out.entries=(k.entries??[]).map(e=>{const r=/** @type {{evidence:string[]}} */ (entryResult(e.type,e.input,e.at));ids.push(...r.evidence);
      return {id:e.id,at:e.at,type:e.type,title:ENTRY_TITLES[e.type],input:e.input,result:r};}).reverse();
    out.entryFresh=ENTRY_FRESH_MIN;
    out.scene={at:trip.at,by:trip.by,dest:trip.dest,route:trip.route,atName:DISTRICT.places.find(p=>p.id===trip.at)?.name??trip.at,detected:st.detected?st.detected.at:null,arrived:k.sor.arrived};
    out.location=locationOf(k,st);
    out.circumstances=contextOf(k);
    // Rescue supplies near the patient (lib/rescue.mjs): places and expiry dates only, never a dose. Clinic only.
    const rescue=rescueView(now,trip.at,DISTRICT.places);out.rescue=rescue;ids.push(...rescue.evidence);
  }else{
    const arrived=ss==="delivered"||ss==="read"||ss==="accepted";
    const signals=arrived?triageSignals(metrics):[];
    signals.forEach(x=>ids.push(...x.evidence));
    if(classification)ids.push(...classification.evidence);
    const sorOut={arrived:k.sor.arrived,triaged:k.sor.triaged,triageWithClinicData:k.sor.triageWithClinicData,discharged:k.sor.discharged,
      packageStatus:ss?STATUS_TEXT[ss]:k.sor.arrived?"zapytanie w drodze":null,
      package:arrived?{metrics:brief(metrics),signals,planVersion:1}:null,classification,
      decision:k.sor.decision??null,decided:k.sor.decided??null,decisionText:k.sor.decision?DECISION_TEXT[k.sor.decision]:null,
      // Nobody safe at home: the discharge waits for a contact with the family; "none" keeps the patient and the case open.
      guardian:needsGuardian(k)?{needed:true,last:lastGuardian(k)}:null,
      criteria:k.sor.assessed!=null?criteriaOf("sor",k.sor.findings??null,k):null,
      // The crew's card comes with the child: what it found on the scene and why it brought the child in.
      zrm:k.sor.arrived!=null&&k.zrm&&k.zrm.findings?{criteria:criteriaOf("zrm",k.zrm.findings,k),decision:k.zrm.decision,decisionText:k.zrm.decision?DECISION_TEXT[k.zrm.decision]:null}:null};
    // "Monitor ZRM" (lib/sor-monitor.mjs): the crew's pre-notification from the transport decision on, and the ambulance on the
    // drawn map to the SOR. Before that only the stage; never the child's place, never the raw sensor stream.
    {const st=sensorState(k,c),place=(/** @type {string} */ id)=>DISTRICT.places.find(p=>p.id===id);
     /** @type {any} */ (sorOut).monitor=sorMonitor({scenario:k.scenario,now,adultPatient:!!variant.adultPatient,detected:st.detected?{at:st.detected.at,mgdl:st.detected.mgdl}:null,
      zrm:k.zrm?{arrived:k.zrm.arrived,assessed:k.zrm.assessed,decided:k.zrm.decided,decision:k.zrm.decision,findings:k.zrm.findings??null}:null,sorArrived:k.sor.arrived,
      glucagonPlan:variant.glucagon,by:trip.by,scene:place(trip.at),sor:place(trip.dest),route:trip.route,destination:variant.siteE??SITES.E,avpuText:AVPU,causeText:EPISODE_CAUSES,
      kind:mgdl=>c.glucose?glucoseKind(mgdl,c.glucose):null,kindText:SENSOR_KIND_TEXT});}
    if(sorOut.criteria)ids.push(...sorOut.criteria.evidence);
    if(sorOut.zrm&&sorOut.zrm.criteria)ids.push(...sorOut.zrm.criteria.evidence);
    out.sor=sorOut;
  }
  if(who==="K"&&episode.length)episode.forEach(r=>ids.push(...r.evidence));
  return {...base,case:out,demoLabs:DEMO_LABS[k.scenario],labLabels:LAB_LABELS,demoFindings:who==="E"&&k.scenario==="hypo"?demoFindingsOf(k,"sor"):null,demoGuardian:who==="E"?variantOf(k).guardian??"ok":null,evidence:evidenceBrief([...new Set(ids)])};
}
const STAGE_TEXT={
  hypo:{watch:"Czujnik działa. Odczyty trafiają do Twojej poradni.",onway:"Twoja glikemia jest bardzo niska (hipoglikemia). Karetka jest w drodze, a opiekun pomaga Ci według planu.",
    scene:"Ratownicy są przy Tobie. Sprawdzają glikemię, przytomność i parametry, a potem zdecydują, czy jedziesz do szpitala.",
    transport:"Jedziesz karetką do szpitala. Ratownicy przekażą SOR, co zbadali.",
    hospital:"Jesteś pod opieką SOR. Lekarz zdecyduje, czy wracasz do domu, czy zostajesz w szpitalu.",admitted:"Zostajesz w szpitalu na obserwacji i leczeniu. Poradnia dostanie kartę ze szpitala.",
    family:"Zostajesz w szpitalu pod opieką personelu. Szpital szuka kontaktu z Twoją rodziną; nie zostaniesz sam.",
    stay:"Zostajesz na miejscu z dorosłym, który Cię obserwuje. Poradnia dostanie kartę od ratowników.",
    home:"Wracasz do domu. Poradnia przygotowuje nowy plan z rodzicami.",closed:"Jesteś w domu z nowym planem. Sprawa zamknięta."},
  dka:{watch:"Czujnik działa. Odczyty trafiają do Twojej poradni.",onway:"Twoja glikemia jest bardzo wysoka (hiperglikemia). Rodzice jadą z Tobą do szpitala, a poradnia wysłała tam kartę.",
    hospital:"Jesteś pod opieką SOR. Poradnia dostanie kartę ze szpitala.",home:"Wracasz do domu. Poradnia przygotowuje nowy plan z rodzicami.",closed:"Jesteś w domu z nowym planem. Sprawa zamknięta."}};
// The same steps told to the family on the mock-up page /makieta (lib/mockup.mjs): the parent's phone reads the
// child's own read-only view (no more data than the child sees), only the words are for the parent. An adult patient's
// family gets "pacjent" instead of "dziecko". No step claims help was given: contact is only contact, and without it the
// case stays open.
/** @param {string} key @param {boolean} adult */
function familyText(key,adult){
  const d=adult?{n:"pacjent",g:"pacjenta",a:"pacjenta",l:"pacjentem",o:"go"}:{n:"dziecko",g:"dziecka",a:"dziecko",l:"dzieckiem",o:"je"};
  const N=d.n[0].toUpperCase()+d.n.slice(1);
  return ({watch:"Czujnik działa. Odczyty trafiają do poradni.",
    onway:"Alarm z czujnika: glikemia "+d.g+" bardzo niska (hipoglikemia). Karetkę wysyła dyspozytor 112, poza systemem.",
    onwayDka:"Glikemia "+d.g+" bardzo wysoka (hiperglikemia). Jedziecie na SOR; poradnia wysłała tam kartę.",
    scene:"Ratownicy są przy "+(adult?"pacjencie":"dziecku")+". Oceniają stan i zdecydują, czy trzeba jechać do szpitala.",
    transport:"Karetka wiezie "+d.a+" na SOR. Ratownicy przekażą tam, co zbadali.",
    hospital:N+" jest pod opieką SOR. Lekarz zdecyduje o wypisie albo przyjęciu na oddział.",
    admitted:N+" zostaje w szpitalu na obserwacji i leczeniu. Poradnia dostanie kartę ze szpitala.",
    family:"Szpital nie nawiązał kontaktu z rodziną. "+N+" zostaje pod opieką szpitala, a sprawa pozostaje otwarta.",
    stay:"Ratownicy zostawili "+d.a+" na miejscu z dorosłym, który "+d.o+" obserwuje. Poradnia dostanie kartę od ratowników.",
    home:N+" wraca do domu. Poradnia przygotuje nowy plan razem z rodziną.",
    closed:"Nowy plan gotowy, zadania po epizodzie potwierdzone. Sprawa zamknięta."})[key]??"";
}
/**
 * What the ambulance crew (M) or the child of the case (C) sees: read-only, without messages, plan, labs or the shared log.
 * @param {LoopCase} k @param {ReturnType<typeof loopClock>} c @param {"M"|"C"} who @param {{name:string, age:number, story:string}} patient
 */
function readerView(k,c,who,patient){
  const st=sensorState(k,c),trip=tripOf(k),variant=variantOf(k);
  const z=k.zrm;
  // The steps of the case in order: the child's screen never runs ahead of what was recorded.
  const stage=k.poz.closed!=null?"closed":!st.detected&&!(z&&z.arrived!=null)?"watch":z&&z.decision==="stay"?"home":k.sor.discharged!=null?"home":k.sor.arrived!=null?"hospital":
    z&&z.decision==="transport"?"transport":z&&z.arrived!=null?"scene":"onway";
  const textKey=k.scenario==="hypo"&&stage==="home"&&z&&z.decision==="stay"&&handoverCard(k)?.accepted==null?"stay":k.scenario==="hypo"&&stage==="hospital"&&needsGuardian(k)&&lastGuardian(k)?.result==="none"?"family":k.scenario==="hypo"&&stage==="hospital"&&k.sor.decision==="admit"?"admitted":stage;
  const reading=st.last?{mgdl:st.last.mgdl,at:st.last.at,minute:st.last.minute,stale:st.stale,lost:st.lost,kind:st.kind,kindText:st.kind?SENSOR_KIND_TEXT[st.kind]:null}:null;
  const common={id:k.id,version:k.version,scenario:k.scenario,stage,reading,open:k.poz.closed==null};
  // The stage texts speak of parents; an adult patient plans with their family (contextOfCase), never "z rodzicami".
  const adult=contextOfCase(k).adult,famKey=k.scenario==="dka"&&textKey==="onway"?"onwayDka":textKey;
  if(who==="C")return {...common,patient:{name:patient.name},familyText:familyText(famKey,adult),stayed:!!(z&&z.decision==="stay"),stageText:(((textKey==="onway"||(variant.newOnset&&textKey==="watch"))&&variant.onway)||(/** @type {Record<string, string>} */ (STAGE_TEXT[k.scenario])[textKey]??STAGE_TEXT[k.scenario][stage==="scene"||stage==="transport"?"onway":/** @type {"watch"} */ (stage)])).replace("z rodzicami",contextOfCase(k).withFamily)};
  const place=DISTRICT.places.find(p=>p.id===trip.at);
  return {...common,patient:{name:patient.name,age:patient.age,story:patient.story},context:{...contextOfCase(k),placeName:place?place.name:trip.at},involved:k.scenario==="hypo",variantLabel:variant.label,location:locationOf(k,st),by:trip.by,at:trip.at,atName:place?place.name:trip.at,
    detected:st.detected?st.detected.at:null,arrived:k.sor.arrived,destination:variant.siteE??SITES.E,dest:trip.dest,route:trip.route,rescue:rescueView(c.now,trip.at,DISTRICT.places),
    arrival:{medianMin:8,maxMin:15,source:"art. 24 ustawy o Państwowym Ratownictwie Medycznym (miasto powyżej 10 tys. mieszkańców), parametr odniesienia",blocked:variant.arrival??null},
    // The crew's own part: arrival on the scene, its findings against the criteria for transport, and its decision.
    zrm:z?{arrived:z.arrived,assessed:z.assessed,decided:z.decided,decision:z.decision,decisionText:z.decision?DECISION_TEXT[z.decision]:null,findings:z.findings,
      criteria:criteriaOf("zrm",z.findings,k),card:(()=>{const m=k.msgs.filter(x=>x.kind==="zrm").at(-1);if(!m)return null;const ms=msgStatus(m,c);return {status:ms,statusText:STATUS_TEXT[ms]};})()}:null,
    next:nextSteps(k,c,"M"),avpu:AVPU,causes:EPISODE_CAUSES,demoFindings:z?demoFindingsOf(k,"zrm"):null};
}
// ---- One case for every screen (2026-12-29 UX audit, stage 3) ----
// The dashboards' case (/api/loop) leads. When its sensor first meets the hypo alarm level, the family alert of the same
// case starts as the account's demo row, linked by the case id, with the alert time = the arrival of that reading. The
// phones (patient, A, B, desk) then run A → B → desk by the very rules, windows and guards of the phone's own alert, and
// show the case's reading and its next steps; the dashboards and the mock-up show who took the alarm. 112 is not waited
// for: the dispatcher sends the ambulance outside the system, as before. A run started on the phone after the case (the
// alert test bench in the demo panel) is never overwritten.
/** @param {D1Database} db @param {string} owner @returns {Promise<LoopCase|null>} */
async function loopCaseOf(db,owner){const row=/** @type {StateRow|null} */ (await db.prepare("SELECT * FROM loop WHERE owner=?").bind(owner).first());return row?JSON.parse(row.state):null;}
/** @param {D1Database} db @param {string} owner @param {number} now @returns {Promise<LoopCase|null>} the case */
async function linkFamily(db,owner,now){
  const k=await loopCaseOf(db,owner);
  if(!k||k.scenario!=="hypo")return k;
  const det=sensorState(k,loopClock(now)).detected;
  if(!det)return k;
  const row=/** @type {{run:string,started:number,loop_id?:string|null}|null} */ (await db.prepare("SELECT run,started,loop_id FROM demo WHERE owner=?").bind(owner).first());
  if(row&&(row.loop_id===k.id||row.started>=k.created))return k;
  // Written once, at the moment it happened; a race only means another reader wrote it first (compare-and-swap on run).
  if(!row)await db.prepare("INSERT INTO demo(owner,run,started,scenario,received,loop_id) VALUES(?,?,?,?,?,?) ON CONFLICT(owner) DO NOTHING")
    .bind(owner,k.id,det.at-DELAY,"manual",det.at,k.id).run();
  else await db.prepare("UPDATE demo SET run=?,started=?,scenario='manual',trend_log=NULL,received=?,loop_id=?,accepted=NULL,contacted=NULL,accepted_by=NULL,failed_a=NULL,failed_a_accepted=NULL,failed_b=NULL,timed_a=NULL,timed_b=NULL,desk_taken=NULL,desk_attempt=NULL,desk_result=NULL,desk_ended=NULL,sensor_lost=NULL,safety_confirmed=NULL,safety_by=NULL,patient_seen=NULL WHERE owner=? AND run=?")
    .bind(k.id,det.at-DELAY,det.at,k.id,owner,row.run).run();
  return k;
}
/**
 * The phone's live state for a run linked to the case: the case's own readings (same numbers as the dashboards), its
 * freshness, and the next step in the words for that phone (the patient's own, or the family's). Contact is never help.
 * @param {DemoRow|null} row @param {LoopCase|null} k @param {number} now @param {View|null} view @returns {LiveState}
 */
function liveState(row,k,now,view){
  let state=stateOf(row,now);
  // Before the sensor's alarm the family alert is not linked yet, but the dashboards' case already runs: the phones of
  // the child and the family show that case's readings and Sfera's early alarm (lib/early-alarm.mjs), with no family
  // alarm (it starts at the reading below 54, as before). Only a case newer than the phone's own run, so a run someone
  // started on the phone after the case is never covered.
  const c0=loopClock(now);
  const preview=!!k&&!!k.sensor&&k.scenario==="hypo"&&k.poz.closed==null&&(!row||(row.loop_id!==k.id&&row.started<k.created))&&!sensorState(k,c0).detected;
  if(preview)state=stateOf(null,now);
  if(!k||!k.sensor||(!preview&&(!row||row.loop_id!==k.id))){const out=summarize(state,now);return {...out,family:familyWords(state,false)};}
  const c=c0,st=sensorState(k,c),rs=st.readings,mg=rs.map(r=>r.mgdl),g=DEFINITIONS.thresholds["mg/dL"];
  const r=/** @type {any} */ (readerView(k,c,"C",patientOf(k)));
  const end=Math.max((rs.at(-1)?.at??k.sensor.start)+LOOP_SENSOR_EVERY,Math.min(now,k.sensor.start+SENSOR_TRACES.hypo.length*LOOP_SENSOR_EVERY));
  return {...state,started:k.sensor.start,samples:mg,sampleMs:LOOP_SENSOR_EVERY,totalSamples:SENSOR_TRACES.hypo.length,sampleObservedAt:rs.at(-1)?.at??state.sampleObservedAt,
    direction:directionOf(mg),level:levelOf(mg.at(-1),g),steerable:false,sensorStale:st.stale||st.lost,
    summary:mg.length?cgmMetrics(rs.map(x=>({t:x.at,value:x.mgdl})),{start:k.sensor.start,end,intervalMin:LOOP_SENSOR_EVERY/60000}):undefined,
    family:familyWords(state,!!variantOf(k).adultPatient),
    // The parent's phone (2026-12-29: one look in the app and in the mock-up) draws the case from these, like the child's view.
    linked:{caseId:k.id,variant:variantOf(k).label,stage:r.stage,open:r.open,text:view==="P"?r.stageText:r.familyText,scenario:k.scenario,stayed:!!r.stayed,
      name:r.patient?.name??null,adult:!!variantOf(k).adultPatient,reading:r.reading?{mgdl:r.reading.mgdl,stale:!!r.reading.stale,lost:!!r.reading.lost,kind:r.reading.kind??null,kindText:r.reading.kindText??null}:null,
      preview,sphere:c.glucose?earlyAlarm(rs,c.glucose,{stale:st.stale,lost:st.lost}):null}};
}
/** Who took the family alarm, in words: the same sentence on the parent's phone, the dashboards and the mock-up.
 * Contact is never told as help; without contact the case stays open. @param {LiveState} v @param {boolean} adult */
function familyWords(v,adult){
  const a=adult?"opiekun A (bliska osoba)":"opiekun A (rodzic)",who=/** @type {Record<string,string>} */ ({A:a,B:"opiekun B"});
  const text=v.phase==="contacted"?"Kontakt potwierdził "+(who[String(v.acceptedBy)]??"opiekun")+". To nie jest potwierdzenie pomocy.":
    v.deskPhase==="confirmed"?"Dyżur potwierdził kontakt. To nie jest potwierdzenie pomocy.":
    v.safetyConfirmed&&v.safety?.closedAt!=null?"Kontakt potwierdzony w pętli bezpieczeństwa. To nie jest potwierdzenie pomocy.":
    v.safety?"Dyżur bez kontaktu. Sprawa zostaje otwarta, GlukoCare ponawia powiadomienia.":
    v.deskPhase==="unresolved"||v.deskPhase==="unattended"||v.deskPhase==="no_result"?"Dyżur bez kontaktu. Sprawa zostaje otwarta.":
    v.deskPhase?"Opiekunowie bez kontaktu: sprawa u dyżuru.":
    v.phase==="accepted"?"Alarm przejął "+(who[String(v.acceptedBy)]??"opiekun")+". Kontakt nie jest jeszcze potwierdzony.":
    v.phase==="alert"?"Alarm u opiekuna A ("+(adult?"bliska osoba":"rodzic")+"). Nikt go jeszcze nie przejął.":
    v.phase==="backup"?"Opiekun A nie zareagował. Alarm u opiekuna B.":
    v.phase==="monitoring"?"Czujnik działa. Alarmu do bliskich nie ma.":
    v.phase==="idle"||v.phase==null?"Brak alarmu.":"Alarm do bliskich: brak przejęcia.";
  return {phase:v.phase,deskPhase:v.deskPhase??null,acceptedBy:v.acceptedBy??null,contacted:v.contacted??null,text,
    tone:v.phase==="contacted"||v.deskPhase==="confirmed"||(v.safetyConfirmed&&v.safety?.closedAt!=null)?"ok":v.phase==="accepted"||v.deskPhase==="owned"||v.deskPhase==="attempted"?"info":v.phase==="idle"||v.phase==="monitoring"||v.phase==null?"":"bad"};
}
/** Who took the family alarm, for the dashboards and the mock-up (read-only). @param {DemoRow|null} row @param {LoopCase|null} k @param {number} now */
function familyOf(row,k,now){
  if(!row||!k||row.loop_id!==k.id)return null;
  // An adult patient has no parents in the case: their first carer is a close person, not a parent (variant pages audit).
  return familyWords(stateOf(row,now),!!variantOf(k).adultPatient);
}
// AI summaries already written, per account, case and case version: pressing the button again does not pay for a second
// call. Lost with the isolate, which only means one more call.
/** @type {Map<string, unknown>} */
const SUMMARIES=new Map();
/** @param {Request} request @param {URL} u @param {View|null} view @param {D1Database} db @param {string} owner @param {number} now @param {Env} env */
async function careLoop(request,u,view,db,owner,now,env){
  const no=denied(view,"loop");if(no)return no;
  const who=/** @type {LoopViewer} */ (view);
  const c=loopClock(now);
  const read=async()=>{const row=/** @type {StateRow|null} */ (await db.prepare("SELECT * FROM loop WHERE owner=?").bind(owner).first());
    return {raw:row?row.state:"null",kase:/** @type {LoopCase|null} */ (row?JSON.parse(row.state):null)};};
  if(u.pathname==="/api/loop"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    let {raw,kase}=await read();
    // The clinic system's automatic answer is written once, at the moment it happened, so a later change of the link
    // cannot rewrite it. A lost race only means another reader wrote the same thing.
    if(kase){const settled=settle(kase,c);if(settled!==kase){await db.prepare("UPDATE loop SET state=? WHERE owner=? AND state=?").bind(JSON.stringify(settled),owner,raw).run();({kase}=await read());}}
    if(kase)await linkFamily(db,owner,now);
    const fam=kase?familyOf(/** @type {DemoRow|null} */ (await db.prepare("SELECT * FROM demo WHERE owner=?").bind(owner).first()),kase,now):null;
    const view=loopView(kase,now,who);
    return json(view&&typeof view==="object"?{...view,family:fam}:view);
  }
  if(u.pathname==="/api/loop/summary")return sorSummaryRoute(request,u,who,read,c,owner,env);
  const step=u.pathname==="/api/loop/start"?"start":u.pathname==="/api/loop/step"?"step":null;
  if(!step)return error("Brak takiego adresu.",404);
  if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
  if(who==="C")return error("Widok pacjenta tylko odczytuje sprawę.",403);
  if(who==="M"&&step==="start")return error("Zespół ZRM nie rozpoczyna sprawy; zapisuje tylko swoje kroki na miejscu.",403);
  if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
    return error("Niedozwolone źródło żądania.",403);
  const body=await request.text();
  if(body.length>600)return error("Nieprawidłowe żądanie.",400);
  /** @type {Record<string, unknown>|null} */
  let args; try { args=JSON.parse(body); } catch { return error("Nieprawidłowe żądanie.",400); }
  if(!args||typeof args!=="object"||Array.isArray(args))return error("Nieprawidłowe żądanie.",400);
  if(args.role!==who)return error("Rola w żądaniu nie zgadza się z widokiem.",403);
  const {raw,kase}=await read();
  const next=step==="start"?newCase(crypto.randomUUID(),args.scenario,now,args.variant):
    act(kase,c,{who,step:String(args.step),version:args.version,labs:args.labs,result:args.result,down:args.down,task:args.task,entry:args.entry,findings:args.findings,points:loopPoints(now)},assessLabs,entryResult,checkFindings);
  if(next===kase)return json(loopView(kase,now,who));
  await db.prepare("INSERT INTO loop(owner,state) VALUES(?,?) ON CONFLICT(owner) DO NOTHING").bind(owner,"null").run();
  const done=await db.prepare("UPDATE loop SET state=? WHERE owner=? AND state=?").bind(JSON.stringify(next),owner,raw).run();
  if(!done.meta.changes)return error("Sprawa zmieniła się w drugim systemie. Widok pokazuje teraz aktualny stan.",409);
  return json(loopView(next,now,who));
}
/**
 * "Podsumowanie sprawy dla SOR" (lib/sor-summary.mjs): only the SOR system asks, on a button press, never by polling.
 * POST because it may call an outside AI service; the same origin and content-type checks as the steps.
 * @param {Request} request @param {URL} u @param {LoopViewer} who @param {() => Promise<{kase: LoopCase|null}>} read
 * @param {ReturnType<typeof loopClock>} c @param {string} owner @param {Env} env
 */
async function sorSummaryRoute(request,u,who,read,c,owner,env){
  if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
  if(who!=="E")return error("Podsumowanie sprawy jest w systemie SOR.",403);
  if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
    return error("Niedozwolone źródło żądania.",403);
  const {kase}=await read();
  if(!kase)return error("Nie ma jeszcze sprawy. Rozpocznij nową.",409);
  // The clinic's automatic answer as of now, the same as GET /api/loop would write it (settle is deterministic).
  const k=settle(kase,c);
  const key=owner+"|"+k.id+"|"+k.version,hit=SUMMARIES.get(key);
  if(hit)return json(hit);
  const s=k.msgs.filter(m=>m.kind==="summary").at(-1),ss=s?msgStatus(s,c):null;
  const d=k.msgs.filter(m=>m.kind==="discharge").at(-1),ds=d?msgStatus(d,c):null;
  const facts=summaryFacts({k,sensor:sensorState(k,c),patient:patientOf(k),packageArrived:ss==="delivered"||ss==="read"||ss==="accepted",
    packageStatus:ss?STATUS_TEXT[ss]:k.sor.arrived?"zapytanie w drodze":null,classification:k.sor.labs?assessLabs(k.sor.labs,k.scenario):null,
    trip:tripOf(k),dischargeStatus:ds?STATUS_TEXT[ds]:null});
  const out={...await sorSummary(facts,env,/** @type {import("../lib/sor-summary.mjs").FetchFn} */ (/** @type {unknown} */ (fetch))),caseVersion:k.version,generatedAt:c.now};
  if(out.source==="ai"){if(SUMMARIES.size>200)SUMMARIES.clear();SUMMARIES.set(key,out);}
  return json(out);
}
// Installable app (PWA). These files hold no account data, so they are served before the login check: the browser
// fetches the manifest and icons without credentials. The service worker's own rules are in pwa/sw.js.
const MANIFEST=JSON.stringify({name:"GlukoCare (demo, dane fikcyjne)",short_name:"GlukoCare",lang:"pl",dir:"ltr",
  description:"Demonstracja opieki przy cukrzycy na fikcyjnych danych. Nie jest wyrobem medycznym.",
  start_url:"/",scope:"/",display:"standalone",background_color:"#f3f5f9",theme_color:"#f3f5f9",
  icons:[{src:"/icon-192.png",sizes:"192x192",type:"image/png",purpose:"any"},{src:"/icon-512.png",sizes:"512x512",type:"image/png",purpose:"any"},
    {src:"/icon-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"}]});
/** @param {string} b64 */
const png=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
/** @type {Record<string, () => Response>} */
const PWA_FILES={
  "/manifest.webmanifest":()=>new Response(MANIFEST,{headers:{...headers,"Cache-Control":"no-cache","Content-Type":"application/manifest+json; charset=utf-8"}}),
  "/sw.js":()=>new Response(SW_SOURCE,{headers:{...headers,"Cache-Control":"no-cache","Content-Type":"text/javascript; charset=utf-8",
    "Content-Security-Policy":"default-src 'none'; connect-src 'self'"}}),
  "/icon-192.png":()=>new Response(png(ICON_192),{headers:{...headers,"Cache-Control":"public, max-age=86400","Content-Type":"image/png"}}),
  "/icon-512.png":()=>new Response(png(ICON_512),{headers:{...headers,"Cache-Control":"public, max-age=86400","Content-Type":"image/png"}}),
};
/** @param {Request} request @param {Env} env @returns {Promise<Response>} */
async function handle(request,env){
  const u=new URL(request.url);
  if(Object.hasOwn(PWA_FILES,u.pathname)){
    if(request.method!=="GET"&&request.method!=="HEAD")return error("Nieobsługiwana metoda.",405);
    return PWA_FILES[u.pathname]();
  }
  // Who is asking. On Cloudflare (AUTH="access" in wrangler.toml) only a token signed by Cloudflare Access counts, and the
  // header of the private demo host is ignored. Elsewhere that host (and local.mjs) sets the header after its own sign-in.
  /** @type {string|null} */
  let owner;
  if(env.AUTH==="access"){
    if(!validTeam(env.ACCESS_TEAM)||!validAud(env.ACCESS_AUD))return error("Logowanie nie jest skonfigurowane.",503);
    try{owner=await accessOwner(request,{team:env.ACCESS_TEAM,aud:env.ACCESS_AUD});}
    catch(e){if(e instanceof AccessUnavailable)return error("Logowanie jest chwilowo niedostępne. Spróbuj za chwilę.",503);throw e;}
  }else if(env.AUTH!=null)return error("Logowanie nie jest skonfigurowane.",503);
  else owner=request.headers.get("oai-authenticated-user-id");
  if(!owner) return error("Zaloguj się do prywatnego demo.",401);
  // All four live views side by side for a presenter (lib/all-roles.mjs); the researcher stays apart, as everywhere.
  if(u.pathname==="/razem"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(themed("all",ALL_ROLES_PAGE,PASTEL_PAGES.all),{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'; base-uri 'none'; form-action 'none'"}});
  }
  // One case on three drawn devices (lib/mockup.mjs): the patient's and the crew/SOR dashboards framed from this origin,
  // the parent's phone drawn by the page from the child's read-only view.
  if(u.pathname==="/makieta"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(themed("mock",MOCKUP_PAGE,""),{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'"}});
  }
  // The old slide story is now the dashboards' "Krok po kroku" mode: an old link lands there instead of on a 404.
  if(u.pathname==="/jak-to-dziala"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(null,{status:302,headers:{...headers,"Location":"/pulpit?start=1&tempo=krok"}});
  }
  // The same case as four desktop dashboards, one per role (lib/desk.mjs); each asks the server with its own view.
  if(u.pathname==="/pulpit"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(themed("desk",DESK_PAGE,PASTEL_PAGES.desk),{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'"}});
  }
  // The landing page: what the system does, then one button into the dashboards (lib/landing.mjs). No API calls of its
  // own; its live guide frames /pulpit from this origin (frame-src 'self') and drives it by postMessage.
  if(u.pathname==="/start"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(themed("landing",LANDING_PAGE,PASTEL_PAGES.landing),{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src 'self'; media-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'"}});
  }
  // The landing film and the app mock-up slides (media/): named files only, served after sign-in from the static assets of wrangler.toml
  // (run_worker_first), so Range requests (Safari plays video only with them) are answered by Cloudflare itself.
  const film=/^\/media\/(start-film(?:-petla)?\.mp4|start-film-plakat\.jpg|aplikacja-[1-9]\.webp)$/.exec(u.pathname);
  if(film){
    if(request.method!=="GET"&&request.method!=="HEAD")return error("Nieobsługiwana metoda.",405);
    if(!env.ASSETS)return error("Film nie jest dostępny w tej wersji demo.",404);
    const range=request.headers.get("range");
    return env.ASSETS.fetch(new Request(u.origin+"/"+film[1],{method:request.method,headers:range?{range}:{}}));
  }
  // Glucagon in the city (lib/city-glucagon.mjs): public kits like an AED on the schematic; computed in the page, no API.
  if(u.pathname==="/glukagon"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(themed("city",CITY_PAGE,PASTEL_PAGES.city),{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"}});
  }
  // Glucagon in Gdańsk (lib/gdansk-page.mjs): kit placement plan on the city map; computed in the page, no API, no GPS.
  if(u.pathname==="/gdansk"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(themed("gdansk",GDANSK_PAGE,PASTEL_PAGES.gdansk),{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"}});
  }
  // "Glukagon w mieście" as its own small site (lib/city-site.mjs): home, the placement planner and the nearest kit,
  // under the site's own header with a link back to GlukoCare. Computed in the pages, no API, no GPS.
  if(u.pathname==="/miasto"||u.pathname==="/miasto/planer"||u.pathname==="/miasto/zestaw"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    const page=u.pathname==="/miasto"?siteHome(SITE_WORKER,LANDING_CITY,GDANSK_SOURCES)
      :u.pathname==="/miasto/planer"?sitePage(themed("gdansk",GDANSK_PAGE,PASTEL_PAGES.gdansk),siteNav(NAV_WORKER,"gdansk"),"plan",SITE_WORKER)
      :sitePage(themed("city",CITY_PAGE,PASTEL_PAGES.city),siteNav(NAV_WORKER,"city"),"kit",SITE_WORKER);
    return new Response(page,{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"}});
  }
  if(u.pathname==="/miasto/")return new Response(null,{status:302,headers:{...headers,"Location":"/miasto"}});
  // No communicator page (2026-12-25, owner: "nie rozumiem potrzeby tego komunikatora na stronie… potrzebny bardziej na
  // podstronach poradni"): "Zapytaj AI" answers on the clinic, SOR and ZRM dashboards. Old links land on the clinic
  // dashboard with their question answered there.
  if(u.pathname==="/komunikator"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    const q=(u.searchParams.get("pytanie")||"").slice(0,300);
    return new Response(null,{status:302,headers:{...headers,"Location":"/pulpit?rola=poradnia"+(q?"&pytanie="+encodeURIComponent(q):"")}});
  }
  // The step-by-step pathway (lib/pathway-page.mjs): the decision tree behind the variants; computed in the page, no API.
  if(u.pathname==="/sciezka"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(themed("path",PATHWAY_PAGE,PASTEL_PAGES.path),{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"}});
  }
  // "Sfera AI" (lib/sphere-page.mjs): the patient's phone with a sphere that switches the palette on alarm; reads /api/state.
  if(u.pathname==="/sfera"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(lookLight("sphere",SPHERE_PAGE),{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'"}});
  }
  // Signing in with access levels, as a mock-up (lib/login.mjs): no accounts, no passwords; each level opens its own view.
  if(u.pathname==="/logowanie"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(lookLight("login",LOGIN_PAGE),{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"}});
  }
  if(u.pathname==="/przychodnia-sor"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(themed("tech",TWO_SYSTEMS_PAGE,PASTEL_PAGES.tech),{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'"}});
  }
  if(u.pathname==="/"){
    if(request.method!=="GET")return error("Nieobsługiwana metoda.",405);
    return new Response(themed("phone",page,PASTEL_PAGES.phone),{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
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
  // The signed-in account; owner below is whose simulation it sees (the host's while in a shared room).
  const account=owner;
  if(u.pathname==="/api/room"||u.pathname.startsWith("/api/room/"))return room(request,u,view,db,account,now);
  if(!u.pathname.startsWith("/api/research"))owner=(await roomOf(db,account,now)).owner;
  const get=async()=>/** @type {DemoRow|null} */ (await db.prepare("SELECT * FROM demo WHERE owner = ?").bind(owner).first());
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
  if(u.pathname==="/api/loop"||u.pathname.startsWith("/api/loop/")){
    try { return await careLoop(request,u,view,db,owner,now,env); }
    catch(e){ if(e instanceof LoopError||e instanceof EbmError)return error(e.message,e.status);
      if(e instanceof CalcError)return error(e.message,400); throw e; }
  }
  if(u.pathname==="/api/chat"||u.pathname.startsWith("/api/chat/")){
    try { return await chat(request,u,view,db,owner,now); }
    catch(e){ if(e instanceof ChatError)return error(e.message,e.status); throw e; }
  }
  // Case history for the "Przebieg sprawy" card and its printout (lib/case-report.mjs); same views as the live state.
  if(u.pathname==="/api/demo/report" && request.method==="GET"){
    const no=denied(view,"live");if(no)return no;
    return json(caseReport(stateOf(await get(),now),now));
  }
  if(u.pathname==="/api/demo/fhir" && request.method==="GET"){
    const no=denied(view,"live");if(no)return no;
    return Response.json(fhirBundle(response(await get(),now)),{
      headers:{...headers,"Content-Type":"application/fhir+json; charset=utf-8"}
    });
  }
  if(u.pathname==="/api/state" && request.method==="GET"){
    const no=denied(view,"live");if(no)return no;
    const kase=await linkFamily(db,owner,now);
    let row=await advanced();
    const offset=row?alertOffset(row):null;
    if(row && row.scenario==="manual" && row.received===null && row.sensor_lost==null && offset!=null && now>=row.started+offset){
      // The alert is stored with the time the server raised it, not the time someone first looked: with every tab
      // closed the escalation still runs from that moment (see caseState).
      await db.prepare("UPDATE demo SET received=? WHERE owner=? AND run=? AND received IS NULL AND sensor_lost IS NULL")
        .bind(row.started+offset,owner,row.run).run();
      row=await get();
    }
    return json(liveState(row,kase,now,view));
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
    // Any JSON may arrive; each field is unknown until checked (a field of a number or string reads as undefined).
    /** @type {Record<string, unknown>|null} */
    let args; try { args=JSON.parse(raw); } catch { return error("Nieprawidłowe żądanie.",400); }
    if(args?.role!=="R")return error("Eksport do badania jest dostępny w widoku badacza.",403);
    if(args.format!=="csv"&&args.format!=="fhir")return error("Nieznany format eksportu.",400);
    const cohort=args.dataset==="synthetic-14d";
    if(args.dataset!=null&&!cohort)return error("Nieznany zestaw danych.",400);
    if(cohort&&args.format!=="csv")return error("Zestaw syntetyczny eksportujemy jako CSV.",400);
    const state=cohort?null:response(await advanced(),now);
    // For the run export (not the cohort): its state, and its summary once checked below. Unused for the cohort.
    const run=/** @type {LiveState} */ (state);
    if(!cohort&&!run.summary)return error("Brak odczytów do eksportu. Uruchom symulację.",409);
    const summary=/** @type {Summary} */ (state?.summary);
    const entry=cohort?{at:now,role:"R",action:"export",format:"csv",dataset:"synthetic-14d",participants:syntheticCohort().length}:
      {at:now,role:"R",action:"export",format:args.format,definitions:summary.definitions,sufficient:summary.sufficient};
    const before=await appendAudit(db,owner,entry,now,1);
    if(!before)return error("Dziennik zmienił się w tej chwili. Spróbuj ponownie.",409);
    const body=cohort?CSV_COLUMNS.join(",")+"\r\n"+syntheticCohort().map(p=>researchCsvRow(p.metrics,p.id)).join(""):
      args.format==="csv"?researchCsv(summary,before.pseudonym):JSON.stringify(fhirBundle(run,{pseudonym:before.pseudonym}),null,2);
    return json({format:args.format,filename:cohort?"glukocare-syntetyczny-14-dni.csv":"glukocare-"+before.pseudonym+(args.format==="csv"?".csv":".fhir.json"),
      contentType:args.format==="csv"?"text/csv; charset=utf-8":"application/fhir+json; charset=utf-8",body,...auditView(await researchRow(db,owner))});
  }
  const action=/** @type {string} */ (u.pathname.split("/").pop());
  if(u.pathname!=="/api/"+action || !["start","sensor-loss","trend","patient-seen","accept","contact","failed-contact","desk-accept","desk-attempt","desk-confirm","desk-fail","safety-confirm"].includes(action))return error("Brak takiego adresu.",404);
  if(request.method!=="POST")return error("Nieobsługiwana metoda.",405);
  if(request.headers.get("Origin")!==u.origin || !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
    return error("Niedozwolone źródło żądania.",403);
  const raw=await request.text();
  if(raw.length>150)return error("Nieprawidłowe żądanie.",400);
  // Any JSON may arrive; each field is unknown until checked (a field of a number or string reads as undefined).
  /** @type {Record<string, unknown>|null} */
  let args; try { args=JSON.parse(raw); } catch { return error("Nieprawidłowe żądanie.",400); }
  {const no=denied(view,"live");if(no)return no;}
  if((args?.role??null)!==(view==="P"?null:view))return error("Rola w żądaniu nie zgadza się z widokiem.",403);
  if(action==="start"){
    const run=crypto.randomUUID();
    const scenario=args?.scenario??"manual";
    if(typeof scenario!=="string"||(scenario!=="manual"&&!Object.hasOwn(catalog,scenario)))return error("Nieznany scenariusz demo.",400);
    // The patient may say at the start which way the fictional reading goes; only the patient's own manual run.
    const trend=args?.trend??null;
    if(trend!==null&&(!isTrend(trend)||scenario!=="manual"||view!=="P"))return error("Kierunek odczytu wybiera widok pacjenta w trybie ręcznym.",400);
    await db.prepare("INSERT INTO demo(owner,run,started,scenario,trend_log) VALUES(?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET run=excluded.run,started=excluded.started,scenario=excluded.scenario,trend_log=excluded.trend_log,received=NULL,accepted=NULL,contacted=NULL,accepted_by=NULL,failed_a=NULL,failed_a_accepted=NULL,failed_b=NULL,timed_a=NULL,timed_b=NULL,desk_taken=NULL,desk_attempt=NULL,desk_result=NULL,desk_ended=NULL,sensor_lost=NULL,safety_confirmed=NULL,safety_by=NULL,patient_seen=NULL,loop_id=NULL")
      .bind(owner,run,now,scenario,trend===null?null:writeLog([{trend,at:0}])).run();
  } else {
    if(typeof args?.run!=="string" || !/^[0-9a-f-]{36}$/.test(args.run)) return error("Brak identyfikatora symulacji.",400);
    const role=args.role;
    const row=await advanced();
    if(!row||row.run!==args.run||row.scenario!=="manual")return error("Stan już się zmienił lub krok nie jest dostępny.",409);
    let updated;
    if((action==="sensor-loss"||action==="trend")&&row.loop_id)return error("Odczyt prowadzi czujnik sprawy z pulpitów. Kierunek i utratę sensora zmienia się tam.",409);
    if(action==="sensor-loss"){
      if(role!=null)return error("Utratę sensora symuluje widok pacjenta.",403);
      // Before the alert only; a run that never raises one may lose its sensor until the series ends.
      const offset=alertOffset(row)??(seriesOf(parseLog(row.trend_log),values).length-1)*interval;
      updated=await db.prepare("UPDATE demo SET sensor_lost=? WHERE owner=? AND run=? AND scenario='manual' AND received IS NULL AND sensor_lost IS NULL AND ?<started+?")
        .bind(now,owner,args.run,now,offset).run();
    }else if(action==="trend"){
      // The patient changes which way the fictional reading goes from the next sample on. Samples already sent stay;
      // an alert already raised stays raised, so a reading that comes back up does not close the case.
      if(role!=null)return error("Kierunek odczytu zmienia widok pacjenta.",403);
      if(!isTrend(args?.trend))return error("Nieznany kierunek odczytu.",400);
      const state=response(row,now);
      if(!state.steerable)return error(row.sensor_lost!=null?"Czujnik jest odłączony: nie ma nowych odczytów do zmiany.":"Seria odczytów demo już się skończyła.",409);
      const steps=parseLog(row.trend_log),at=Math.floor((now-row.started)/interval);
      if(steps.at(-1)?.trend===args.trend)return json(state);
      // A run started on the fixed trace keeps it up to now; the patient's trend shapes what comes after.
      const log=writeLog([...steps.filter(s=>s.at<at),{trend:args.trend,at}]);
      updated=await db.prepare("UPDATE demo SET trend_log=? WHERE owner=? AND run=? AND scenario='manual' AND sensor_lost IS NULL AND COALESCE(trend_log,'')=?")
        .bind(log,owner,args.run,row.trend_log??"").run();
    }else if(action==="patient-seen"){
      // The patient says on the phone that the alarm is seen. Recorded for every view; it is not contact with a carer,
      // does not change who owns the case and does not close it.
      if(role!=null)return error("To potwierdza widok pacjenta.",403);
      const state=response(row,now);
      const open=state.received!=null&&state.phase!=="contacted"&&state.deskPhase!=="confirmed"&&!(state.safety&&state.safety.closedAt!=null);
      if(!open)return error("Nie ma otwartego alarmu do potwierdzenia.",409);
      updated=await db.prepare("UPDATE demo SET patient_seen=? WHERE owner=? AND run=? AND scenario='manual' AND patient_seen IS NULL AND received IS NOT NULL")
        .bind(now,owner,args.run).run();
    }else if(action==="safety-confirm"){
      // Anyone the loop raises may record contact; the loop then stops. It does not say that help was given.
      if(role!=="A"&&role!=="B"&&role!=="D")return error("Kontakt w pętli bezpieczeństwa zapisuje opiekun A, B albo dyżur.",403);
      const state=response(row,now);
      if(!state.safety||state.safety.closedAt!=null)return error("Pętla bezpieczeństwa nie jest aktywna.",409);
      updated=await db.prepare("UPDATE demo SET safety_confirmed=?,safety_by=? WHERE owner=? AND run=? AND scenario='manual' AND safety_confirmed IS NULL")
        .bind(now,role,owner,args.run).run();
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
export default {async fetch(/** @type {Request} */ request,/** @type {Env} */ env){try{return await handle(request,env);}catch{return error("Serwer demo jest chwilowo niedostępny.",503);}}};
const page=String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#0b0a18"><link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials"><link rel="icon" href="/icon-192.png" type="image/png"><link rel="apple-touch-icon" href="/icon-192.png">
<title>GlukoCare • Na żywo</title>
<style>
/*pastel:keep*/:root{color-scheme:light;--text:#142746;--muted:#52647e;--blue:#1355ce;--line:#dbe5f5;--red:#a62e40}*{box-sizing:border-box}body{margin:0;color:var(--text);background:radial-gradient(ellipse at 70% 0,#e2e8ff,transparent 58%),linear-gradient(150deg,#f6faff,#edf4ff 70%);font-family:system-ui,-apple-system,sans-serif;min-height:100dvh}main{max-width:570px;margin:auto;padding:28px 20px 30px}header,.row,.tabs,.pipeline,header>span{display:flex;align-items:center}header,.row{justify-content:space-between;gap:12px}header>span{gap:9px;font-weight:800;letter-spacing:-.03em}.logo{width:34px;height:34px;padding:7px;border-radius:12px;background:linear-gradient(140deg,#397afa,#4237ce);color:white}.badge,.pill{font-size:.875rem;display:inline-flex;align-items:center;gap:6px;border-radius:999px;background:#dfe9ff;color:#254684;padding:7px 11px;font-weight:680}.intro{margin:28px 0 18px}.intro h1{font-size:clamp(2rem,7vw,2.85rem);letter-spacing:-.055em;line-height:1.04;margin:0 0 9px}.intro p,.sub,footer{margin:0;color:var(--muted);line-height:1.5}.tabs{gap:4px;padding:4px;background:#e2ebfb;border-radius:15px;margin-bottom:14px}.tabs a{text-align:center;flex:1;padding:11px 6px;border-radius:12px;color:#294672;font-weight:700;text-decoration:none}.tabs a[aria-current="page"]{background:#fff;box-shadow:0 2px 6px #19366a19;color:#154cb4}.pipeline{list-style:none;padding:0;gap:6px;margin:0 0 12px}.pipeline li{flex:1;text-align:center;border-radius:9px;background:#e2ebfa;padding:7px 3px;color:#415c84;font-size:.875rem;font-weight:650}.pipeline .on{background:#d6e5ff;color:#1a448b}.card{background:#fff;border:1px solid #e1e9fa;border-radius:22px;padding:18px;box-shadow:0 11px 30px #2547780e;margin-bottom:12px}.label{margin:0;font-size:.875rem;color:var(--muted);font-weight:700}.value{margin-top:5px;font-weight:780;line-height:1;font-size:3rem;letter-spacing:-.055em;font-variant-numeric:tabular-nums}.value small{font-size:1rem;color:var(--muted);letter-spacing:0;font-weight:600}.chart{width:100%;height:auto;max-height:132px;margin:9px 0 0;display:block;overflow:visible}.chart line{stroke:#e2eaf7}.chart path{stroke:#2165e7;stroke-width:3;fill:none;stroke-linecap:round;stroke-linejoin:round}.chart circle{fill:#fff;stroke:#2165e7;stroke-width:3}.chart .new{stroke-dasharray:1;stroke-dashoffset:0;animation:draw .33s ease-out both}@keyframes draw{from{stroke-dashoffset:1}}.alertcard[data-phase="alert"]{border-color:#f1c7ce;background:#fff7f8}.alertcard[data-phase="alert"] h2{color:var(--red)}h2{font-size:1.2rem;margin:0 0 4px;line-height:1.2}.actions{display:flex;gap:8px;align-items:stretch;flex-direction:column;margin-top:12px}.actions:empty{display:none}button{border:0;border-radius:13px;font:inherit;font-weight:730;padding:12px 15px;min-height:48px;cursor:pointer;background:var(--blue);color:white}button.secondary{background:#e8f0ff;color:#194884}button:disabled{opacity:.55;cursor:default}a:focus-visible,button:focus-visible{outline:3px solid #415ff2;outline-offset:3px}.steps{display:grid;gap:8px;margin:14px 0 0;padding:13px 0 0;list-style:none;border-top:1px solid var(--line);font-size:.875rem}.steps li{display:flex;justify-content:space-between;gap:12px;color:var(--muted)}.steps strong{color:var(--text)}.steps time{font-variant-numeric:tabular-nums}.network{margin:9px 0;color:#8f2d3e;font-weight:640}[hidden]{display:none!important}footer{font-size:.875rem;margin:14px 2px 0}@media(prefers-reduced-motion:reduce){*{animation:none!important}}

.alertcard{transition:background-color .28s,border-color .28s}.lablink{color:#234da0;text-underline-offset:2px}.role-line .lablink,.actions .lablink{display:inline-flex;align-items:center;min-height:44px;padding:0 4px}.scanner{display:grid;align-items:center;margin:0 0 11px}.scanner strong,.scanner small{display:block}.scanner small{font-size:.875rem;line-height:1.28}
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
.alertcard:is([data-phase="backup"],[data-phase="unclaimed"],[data-phase="no_contact"]){border-color:#f1c7ce;background:#fff7f8}.alertcard:is([data-phase="backup"],[data-phase="unclaimed"],[data-phase="no_contact"]) h2{color:var(--red)}.demo-timer{margin:8px 0 0;font-weight:690;color:#563680;font-variant-numeric:tabular-nums}.testHint{font-size:.875rem;line-height:1.4;margin:13px 0 0;color:var(--muted)}.tabs a{min-width:0;line-height:1.15;padding-inline:4px;font-size:clamp(.875rem,3.8vw,1rem)}html .tabs{display:grid;grid-template-columns:repeat(3,1fr)}html .tabs a{min-width:0;padding-inline:4px}@media(min-width:600px){html .tabs{grid-template-columns:repeat(6,1fr)}}
.owner{display:inline-flex;align-items:center;gap:6px;margin:10px 0 0;padding:6px 11px;border-radius:999px;font-size:.875rem;font-weight:720;line-height:1.3;background:#fdecef;color:#8f2d3e}.owner[data-state="closed"]{background:#e4f4ea;color:#1d6b3c}#stages{margin:14px 0 0;align-items:stretch}#stages li{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;column-gap:3px;line-height:1.2}#stages li[data-state="done"]{background:#e4f4ea;color:#1d6b3c}#stages li[data-state="done"]::before{content:"✓ "}#stages li[data-state="now"]{background:#5042bc;color:#fff}#stages li[data-state="missed"]{background:#f1f2f6;color:#5b6577}#stages li[data-state="missed"]::before{content:"✕ "}.tabs{align-items:stretch}.tabs a{display:flex;align-items:center;justify-content:center;min-height:44px}.alertcard[data-desk="confirmed"]{border-color:#e1e9fa;background:#fff}.alertcard[data-desk="confirmed"] h2{color:var(--text)}
.research h3{margin:16px 0 6px;font-size:1rem}.export-out{margin:10px 0 0;max-height:220px;overflow:auto;font-size:.75rem;background:#f4f6fb;border-radius:12px;padding:10px;white-space:pre}.cohort{margin:0 0 4px;padding-left:18px;font-size:.875rem;line-height:1.45;color:#33405e}.cohort li{margin:0 0 14px}.agp-figure{margin:8px 0 0}.agp{width:100%;height:auto;display:block;touch-action:pan-y}.agp-outer{fill:#6949d3;fill-opacity:.16;stroke:none}.agp-inner{fill:#6949d3;fill-opacity:.38;stroke:none}.agp-median{fill:none;stroke:#4a2fb8;stroke-width:2;stroke-linejoin:round}.agp-guide{stroke:#9aa6bd;stroke-width:1;stroke-dasharray:3 3}.agp-cursor{stroke:#33405e;stroke-width:1}.agp-axis{fill:#52647e;font:600 10px system-ui,sans-serif}.agp-key{margin:0 0 4px;font-size:.75rem;color:#52647e;display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px}.agp-key .k{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;margin-right:6px}.agp-key i{display:inline-block;width:14px;height:8px;border-radius:2px}.agp-grid{stroke:#e3e8f1;stroke-width:1}.k-guide{height:0!important;border-top:1px dashed #9aa6bd;border-radius:0!important}.k-outer{background:#6949d329}.k-inner{background:#6949d361}.k-median{height:2px!important;background:#4a2fb8}.agp-readout{margin:4px 0 0;font-size:.8125rem;color:#33405e;min-height:2.6em}.agp-table summary{font-size:.8125rem;color:#234da0;cursor:pointer}.agp-table table{width:100%;border-collapse:collapse;font-size:.75rem;margin-top:4px}.agp-table td,.agp-table th{padding:2px 4px;text-align:right;border-bottom:1px solid #e6ebf4}.agp-table td:first-child,.agp-table th:first-child{text-align:left}.audit{margin:0;padding-left:20px;font-size:.875rem;line-height:1.5;color:#4a5578}#exportDownload,#cohortDownload{display:inline-block;margin-top:8px}#exportDownload[hidden],#cohortDownload[hidden]{display:none}.metrics{margin:10px 0 0;font-size:.875rem;line-height:1.45;color:#4a5578}
/*pastel:end*//* Dark theme (GlukoCare Studio). Overrides the light rules above; logic and markup ids are unchanged. */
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
.owner[data-state="closed"]{background:#2dd4bf1f;color:#99f6e4}.safety{display:block;border-radius:14px;padding:8px 12px}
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
details.more{margin-top:12px}details.more>summary{cursor:pointer;display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--line);color:var(--muted);font-weight:650;font-size:.9rem;list-style:none}details.more>summary::-webkit-details-marker{display:none}details.more>summary::after{content:" ▾";margin-left:6px}details.more[open]>summary::after{content:" ▴"}details.more>.preset-grid{margin-top:10px}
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
.case-rows{margin:10px 0 0;padding:0;list-style:none;display:grid;gap:6px;font-size:.875rem}.case-rows li{display:grid;grid-template-columns:5.2rem minmax(0,1fr);gap:9px;border-bottom:1px solid var(--line);padding:5px 0}.case-rows time{font-variant-numeric:tabular-nums;color:var(--muted)}.case-notes{margin:10px 0 0;padding-left:18px;font-size:.8125rem;color:var(--muted);line-height:1.45}
/*pastel:keep*/@media print{html,body{background:#fff!important;color:#000!important}body *{visibility:hidden}#caseCard,#caseCard *{visibility:visible;color:#000!important;background:transparent!important;box-shadow:none!important}#caseCard{position:absolute;left:0;top:0;width:100%;border:0}#caseCard .actions{display:none}}/*pastel:end*/
.room-join{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px}.room-join label{font-size:.875rem;font-weight:700;color:var(--muted)}.room-join input{flex:1;min-width:8rem;min-height:44px;border-radius:12px;border:1px solid var(--line);padding:8px 12px;font:inherit;font-variant-numeric:tabular-nums;letter-spacing:.08em;text-transform:uppercase;background:transparent;color:inherit}
.reading-card[data-server="lost"] .value{color:var(--muted)}.reading-card[data-server="lost"] #history,.reading-card[data-server="lost"] #point{stroke:#787391}
/* Patient controls (lib/patient-trend.mjs): four trend buttons, the arrow and level next to the number. */
.trend-pick{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.trend-pick button{display:flex;align-items:center;gap:8px;justify-content:flex-start;text-align:left}.trend-pick b{font-size:1.2rem;min-width:1.6em}.trend-pick button[aria-pressed="true"]{outline:2px solid #60a5fa;background:#2563eb;color:#fff}
.pilot-foot{margin:10px 0 0;font-size:.8rem;color:var(--muted);line-height:1.4}.pilot-actions:has(> :not([hidden])){margin-top:12px}
.value .arrow{font-size:1.9rem;letter-spacing:0;margin-left:4px}.level{margin:6px 0 0;font-size:.875rem;font-weight:720;color:var(--muted)}.level[data-level="low"],.level[data-level="very_low"]{color:#fda4af}.level[data-level="high"],.level[data-level="very_high"]{color:#fcd34d}.level[data-level="in_range"]{color:#86efac}
.pilot-now{font-size:1.05rem;margin-top:10px}.chart .low-line{stroke:#fb7185;stroke-dasharray:4 5;stroke-width:1.2}.owner.seen{background:#60a5fa24;color:#bfdbfe}
/* The shared top bar (lib/site-nav.mjs); a page inside /razem (?osadzony=1) drops it with the rest of the chrome. */
${SITE_NAV_CSS}
/* Second UX audit (2026-12-29): the demo panel only on request; the patient's reading right under a compact header. */
html:not([data-demo]):not([data-embedded]) #demoPanel{display:none!important}
.demo-close{float:right;margin:0 0 8px 8px}html[data-embedded] .demo-close{display:none}
html[data-role="P"] .cols>.col:last-child{order:-1}html[data-role="P"] .cols{display:flex;flex-direction:column}
@media(min-width:700px){html[data-role="P"] .cols{display:grid}html[data-role="P"] .cols>.col:last-child{order:0}}
@media(max-width:599px){.intro{margin:12px 0 8px}.intro h1{font-size:1.6rem;margin:0}#introText{display:none}.role-line{margin:0 0 10px}}
.contacts{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:8px}.contacts li{display:flex;flex-direction:column;padding:8px 0;border-bottom:1px solid rgba(140,170,255,.12)}.contacts span{color:var(--muted,#97a4c6);font-size:14px}
.famphone .fswitch{display:block;text-align:center;padding:12px;border-radius:14px;border:1px solid rgba(91,140,255,.45);color:#cfe0ff;font-weight:600;min-height:44px}.famphone .fswitch[hidden]{display:none}
/* One parent's phone (2026-12-29): the carers' phones in the mock-up's look; inside the mock-up only this screen. */
html[data-fam] :is(.intro,.cols,#caseLink){display:none!important}html[data-embedded][data-fam]:is(:not([data-kid]),[data-screen]) main>:not(#famPhone){display:none!important}html[data-embedded][data-fam] main{padding-top:44px}
.famphone{display:flex;flex-direction:column;gap:12px;margin:0 0 16px;font-size:16px;line-height:1.4}
.famphone .ftop{display:flex;align-items:center;justify-content:space-between;gap:8px}
.famphone .fbrand{display:flex;align-items:center;gap:8px;font-weight:700}.famphone .fbrand i{width:16px;height:16px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#bfe3ff 32%,#9aa6ff 62%,#e7a6e6)}
.famphone .fpill{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#a9c2ff;border:1px solid rgba(91,140,255,.35);border-radius:999px;padding:3px 8px}
/*pastel:keep*/.famphone .fempty{margin:10px 0 0;padding:12px 14px;border-radius:14px;background:#fff;border:1px solid #c3cddd;border-left:4px solid #2563eb;color:#1b2b4b;font-size:15px;line-height:1.45}.famphone .fempty[hidden]{display:none}.famphone .fgo{display:inline-flex;align-items:center;min-height:44px;margin-top:8px;padding:10px 16px;border-radius:12px;background:#2563eb;color:#fff;font-weight:700;text-decoration:none}.famphone .fgo:focus-visible{outline:3px solid #16213d;outline-offset:2px}/*pastel:end*/
.famphone .fwho{margin:0;color:var(--muted,#97a4c6);font-size:14px}.famphone .flost{margin:0;color:#fde68a;font-size:14px}
.famphone .fcard,.famphone .fmsg{border:1px solid rgba(140,170,255,.16);border-radius:20px;padding:14px 16px;background:rgba(16,26,52,.66)}
.famphone .fcard{position:relative}.famphone .fsphere{position:absolute;right:6px;top:4px;width:92px;height:92px;pointer-events:none}.famphone .fearly{margin:8px 0 0;padding:8px 10px;border-radius:12px;font-size:14px;line-height:1.4;border:1px solid rgba(245,165,36,.5);background:rgba(245,165,36,.12)}.famphone .fearly[data-tone="alarm"]{border-color:rgba(240,82,82,.6);background:rgba(240,82,82,.14)}.famphone .fearly b{font-weight:780}
.famphone .fglu{display:flex;align-items:baseline;gap:8px}.famphone .fglu b{font-size:58px;line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.famphone .fglu small{color:var(--muted,#97a4c6);font-size:15px}
.famphone .fglu[data-old="true"] b{color:#8d9bbd}
.famphone .fkind{margin:6px 0 0;font-weight:700;font-size:15px}.famphone .fkind:empty{display:none}.famphone .fkind[data-k="bad"]{color:#fda4af}.famphone .fkind[data-k="warn"]{color:#fcd34d}.famphone .fkind[data-k="ok"]{color:#86efac}
.famphone .fsrc{margin:4px 0 0;color:var(--muted,#97a4c6);font-size:13px}
.famphone .fmsg{font-size:17px;font-weight:600}
.famphone .fmsg[data-tone="bad"]{background:rgba(251,113,133,.16);border-color:rgba(251,113,133,.5)}.famphone .fmsg[data-tone="warn"]{background:rgba(251,191,36,.12);border-color:rgba(251,191,36,.45)}
.famphone .fmsg[data-tone="info"]{background:rgba(77,141,255,.14);border-color:rgba(77,141,255,.45)}.famphone .fmsg[data-tone="ok"]{background:rgba(52,211,153,.12);border-color:rgba(52,211,153,.45)}
.famphone .fmsg small{display:block;margin-top:6px;font-weight:500;font-size:13px;color:var(--muted,#97a4c6)}.famphone .fmsg small:empty{display:none}.famphone .fmsg small.fhead{margin:0 0 4px}
.famphone .facts .actions{margin-top:12px}.famphone .facts .demo-timer{margin:10px 0 0;font-size:14px;font-weight:500}
.famphone .fsteps{list-style:none;margin:0;padding:0;display:grid;gap:2px}.famphone .fsteps[hidden]{display:none}
.famphone .fsteps li{display:flex;align-items:center;gap:10px;padding:7px 4px;font-size:15px;color:var(--muted,#97a4c6)}
.famphone .fsteps i{width:12px;height:12px;border-radius:50%;border:2px solid #4a5a82;flex:none}
.famphone .fsteps li[data-s="done"]{color:var(--text,#e8eefc)}.famphone .fsteps li[data-s="done"] i{background:#34d399;border-color:#34d399}
.famphone .fsteps li[data-s="now"]{color:var(--text,#e8eefc);font-weight:700}.famphone .fsteps li[data-s="now"] i{background:#5b8cff;border-color:#5b8cff;box-shadow:0 0 0 4px rgba(91,140,255,.25)}
.famphone .fsteps li[data-s="skip"]{text-decoration:line-through}
.famphone .fstepbox{font-size:16px;font-weight:400}.famphone .fstepbox[hidden]{display:none}
.famphone .fspark{display:block;width:100%;height:70px;margin-top:10px;overflow:visible}.famphone .fspark[hidden]{display:none}
.famphone .fspark polyline{fill:none;stroke:#b48cff;stroke-width:3;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}
.famphone .fspark line{stroke-width:1.5;stroke-dasharray:6 6;vector-effect:non-scaling-stroke}.famphone .fspark .f70{stroke:#f5a524}.famphone .fspark .f54{stroke:#e5484d}.famphone .fspark circle{fill:#e8eefc}.famphone .fcard:has(.fglu[data-low="true"]) .fspark circle{fill:#f05252}.famphone .fspark polyline{stroke:#b48cff!important}
/* The patient's phone (2026-12-30, owner's screenshot vs the mock-up): the child's screen of the mock-up, no show's words. */
html[data-kid] .famphone .fmsg#famMsg{font-size:19px}html[data-kid] .famphone .fwho{display:none}html[data-kid] .famphone .fpill{text-transform:none;letter-spacing:.02em;font-size:13px}html[data-kid] .famphone .fglu b{font-size:72px}
html[data-kid] .role-line #roleName{flex:1;text-align:center;font-weight:700;font-size:18px;padding-left:72px}
.famphone .fglu[data-low="true"] b{color:#f05252}.famphone .fglu[data-old="true"] b{color:#8d9bbd!important}html[data-kid] #famReact,html[data-kid] #famSwitch{display:none!important}
.famphone .ffoot{margin:0;color:var(--muted,#97a4c6);font-size:12px}
html[data-embedded] :is(.gcn,header,.intro,.tabs,#roomCard,#calcCard,#evCard,#installCard,#caseCard,footer,.role-line,.demo-head,.demo-sub){display:none!important}html[data-embedded] .demo-panel{margin:0;padding:0;border:0;background:none}html[data-embedded] main{padding:10px 8px 16px}

/* 2026-12-29 UX audit: the app part (reading, alarm, who reacts) first; the show's controls in one panel below it. */
.role-line{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 2px 10px;font-size:13px;color:var(--muted)}
.role-line #roleName{font-weight:600;color:var(--text)}
.demo-panel{margin:26px 0 14px;padding:16px 14px 6px;border:1px dashed rgba(143,179,255,.42);border-radius:24px;background:rgba(8,13,30,.55)}
.demo-panel .demo-head h2{margin:4px 0 6px}.demo-panel .demo-head .sub{margin:0 0 10px}
.demo-sub{font-size:15px;margin:14px 2px 8px}
.demo-actions{margin:10px 0 14px}
.timeline{list-style:none;padding:0;margin:8px 0 0}
.timeline li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;column-gap:12px;row-gap:2px;padding:9px 0;border-bottom:1px solid #ffffff12}
.timeline time{font-variant-numeric:tabular-nums;font-weight:600}
.timeline small{font-size:12px;color:var(--muted);align-self:center}
.timeline span{grid-column:2/4;overflow-wrap:anywhere}
.tools>summary{display:flex;flex-direction:column;gap:2px;min-height:44px;margin:4px 0 12px;padding:13px 16px;border:1px solid;border-radius:18px;cursor:pointer;list-style:none}
.tools>summary::-webkit-details-marker{display:none}.tools>summary span{font-weight:600}.tools>summary small{font-size:13px}
.historycard .steps{margin-top:6px}
.read-state{display:inline-block;margin:8px 0 2px;padding:5px 11px;border-radius:999px;font-size:13px;font-weight:600;border:1px solid #ffffff22;color:var(--text);background:#ffffff0d}
.read-state[data-state="alarm"]{color:#ffd1d8;background:#e5484d2e;border-color:#e5484d88}.read-state[data-state="sensor"],.read-state[data-state="server"]{color:#ffe3b0;background:#f5a5242a;border-color:#f5a52488}
.read-state[data-state="contact"]{color:#c9f5df;background:#2fb57a26;border-color:#2fb57a88}.read-state[data-state="current"]{color:#d6e4ff}
.trend-pick{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.trend-pick button{min-width:0;overflow-wrap:anywhere}
@media(max-width:380px){.demo-panel{padding:14px 8px 4px;border-radius:20px}}
</style></head>
<body id="top">${siteNav(NAV_WORKER,"phone")}<main><header><span><svg class="logo" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M2 12h5l3-7 4 14 3-7h5" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>GlukoCare</span><strong class="badge">Prywatne demo</strong></header>
<section class="intro"><h1 id="introTitle">Moja glikemia</h1><p id="introText">Prototyp na danych fikcyjnych. Najpierw odczyt i stan alarmu; sterowanie pokazem jest niżej, w panelu pokazu.</p></section>
<p class="role-line" id="roleLine"><span id="roleName">Telefon pacjenta</span><a class="lablink" href="#demoPanel">Panel pokazu</a></p>
<section class="famphone" id="famPhone" aria-label="Telefon rodzica" aria-live="polite" hidden><div class="ftop"><span class="fbrand"><i></i>GlukoCare</span><span class="fpill" id="famPill">Rodzic</span></div>
<p class="fwho" id="famWho"></p><p class="flost" id="famLost" hidden>Brak połączenia z serwerem: ostatni znany stan. To nie jest utrata danych z czujnika.</p>
<div class="fcard"><canvas class="fsphere" id="famOrb" width="240" height="240" aria-hidden="true"></canvas><div class="fglu" id="famGlu"><b id="famMg">–</b><small>mg/dl</small></div><p class="fkind" id="famKind"></p><p class="fearly" id="famEarly" role="status" hidden><b id="famEarlyT"></b> <span id="famEarlyD"></span></p><p class="fsrc" id="famSrc"></p><p class="fempty" id="famEmpty" hidden>To pokaz na danych fikcyjnych. Czujnik jeszcze nic nie przysłał, dlatego widzisz kreski. <a class="fgo" href="#demoPanel">▶ Uruchom przykład w panelu pokazu</a></p>
<svg class="fspark" id="famSpark" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true" hidden><line class="f70" id="famL70" x1="0" x2="300"/><line class="f54" id="famL54" x1="0" x2="300"/><polyline id="famLine" points=""/><circle id="famDot" r="4"/></svg></div>
<div class="fmsg" id="famMsg"><span id="famMsgText"></span><small id="famMsgNote"></small></div>
<div class="fmsg" id="famReact"><small class="fhead">Kto reaguje</small><span id="famFam"></span><div class="facts" id="famActs"></div></div>
<a class="fswitch" id="famSwitch" href="/?widok=opiekun" hidden>Działam też jako opiekun A: przejmuję kontakt →</a>
<div class="fmsg fstepbox" id="famStepBox" hidden><small class="fhead" id="famStepsHead">Przebieg sprawy</small><ol class="fsteps" id="famSteps" aria-label="Przebieg sprawy"></ol></div>
<p class="ffoot" id="famFoot">Ten telefon nie wysyła SMS-ów ani powiadomień poza pokazem i nie podaje dawek. Kontakt nie jest potwierdzeniem pomocy.</p></section>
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



<section class="card alertcard" id="statusCard"><div aria-live="polite"><h2 id="headline">Łączenie z serwerem</h2><p class="sub" id="detail">Pobieranie stanu symulacji.</p><p class="owner" id="owner" hidden></p><p class="owner safety" id="safety" hidden></p><p class="owner seen" id="patientSeenInfo" data-state="info" hidden></p><p class="notice" id="recoverNote" hidden>Odczyt wrócił do zakresu, ale sprawa zostaje otwarta, dopóki ktoś nie potwierdzi kontaktu.</p></div>
<ol class="pipeline" id="stages" aria-label="Etapy obiegu alertu" hidden></ol>
<p class="scenario-tag" id="scenarioTag" hidden></p>
<p class="notice" id="lateA" hidden>Spóźniony alert: sprawa jest już u opiekuna B. Nie możesz jej przejąć.</p>
<p class="demo-timer" id="demoTimer" hidden></p><p class="network" id="network" role="status" hidden></p><div class="actions" id="actions"><button id="primary" hidden></button><button id="failedContact" class="secondary" hidden>Nie udało się skontaktować</button></div>
</section>
</div><div class="col">
<section class="card reading-card" id="readingCard" aria-label="Odczyt demonstracyjny" data-wave="idle"><canvas class="wave" id="wave" aria-hidden="true"></canvas><div class="row"><div><p class="label" id="readingLabel">Odczyt z symulatora</p><div class="value"><span id="value">—</span> <small>mg/dL</small> <span class="arrow" id="arrow" hidden></span></div><p class="level" id="level" hidden></p></div><span class="pill" id="networkBadge">Łączenie…</span></div><p class="read-state" id="readState" data-state="none" role="status">Brak odczytu</p>
<svg id="trendChart" class="chart" viewBox="0 0 400 155" role="img" aria-label="Wykres fikcyjnych odczytów">
<defs><clipPath id="reveal"><rect id="trendReveal" x="30" y="0" width="0" height="135"/></clipPath><linearGradient id="trendArea" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#c084fc" stop-opacity=".34"/><stop offset="1" stop-color="#7c3aed" stop-opacity=".02"/></linearGradient></defs>
<line x1="33" x2="390" y1="19" y2="19"/><line x1="33" x2="390" y1="64" y2="64"/><line x1="33" x2="390" y1="109" y2="109"/><line class="low-line" id="lowLine" x1="33" x2="390" y1="100" y2="100" visibility="hidden"/>
<g class="axis"><text id="yTop" x="1" y="23">110</text><text id="yMid" x="8" y="68">85</text><text id="yLow" x="8" y="113">60</text><text x="34" y="145">0 s</text><text id="xMid" x="196" y="145">4 s</text><text id="xEnd" x="360" y="145">8 s</text></g>
<g clip-path="url(#reveal)"><path id="trendFill" class="trend-fill"/><path id="history"/><g id="sampleMarkers"></g></g><circle id="point" r="4.3" visibility="hidden"/></svg>
<p class="trend-meta"><span id="sampleInfo">Nowa próbka demo co 0,4 s</span><span>Kropki to próbki</span></p><p class="notice" id="sampleClock" hidden></p>

</section>
</div></div>
<section class="card linkcard" id="caseLink" aria-label="Ta sama sprawa na pulpitach" aria-live="polite" hidden><p class="label">DALSZE KROKI · TA SAMA SPRAWA NA PULPITACH</p><h2 id="linkStage">Dalsze kroki</h2><p class="sub" id="linkText"></p><p class="sub" id="linkVariant"></p></section>
<section class="card historycard" id="historyCard" aria-label="Historia zdarzeń"><h2>Historia zdarzeń</h2><div id="showTimeline" hidden><ol class="timeline" id="timeline"></ol></div>
<ul class="steps" id="manualTimeline" aria-label="Historia zdarzenia"><li id="sensorLostRow" hidden><strong>Ostatnie dane z sensora (demo)</strong><time id="sensorLost">—</time></li><li><strong>Alert zapisany na serwerze</strong><time id="received">—</time></li><li id="firstAcceptedRow" hidden><strong>Przejęcie · Opiekun A</strong><time id="firstAccepted">—</time></li><li id="failedARow" hidden><strong>Brak kontaktu · Opiekun A</strong><time id="failedA">—</time></li><li id="timedARow" hidden><strong>A: brak wyniku po przejęciu</strong><time id="timedA">—</time></li><li id="backupRow" hidden><strong>Przekazanie do opiekuna B</strong><time id="backupAt">—</time></li><li><strong id="acceptedLabel">Przejęcie alertu</strong><time id="accepted">—</time></li><li id="failedBRow" hidden><strong>Brak kontaktu · Opiekun B</strong><time id="failedB">—</time></li><li id="timedBRow" hidden><strong>B: brak wyniku po przejęciu</strong><time id="timedB">—</time></li><li><strong>Kontakt potwierdzony · opiekun</strong><time id="contacted">—</time></li><li id="deskStartRow" hidden><strong>Dodano do kolejki dyżuru GlukoCare</strong><time id="deskStart">—</time></li><li id="deskTakenRow" hidden><strong>Dyżur przejął sprawę</strong><time id="deskTaken">—</time></li><li id="deskAttemptRow" hidden><strong>Dyżur zapisał próbę kontaktu</strong><time id="deskAttempt">—</time></li><li id="deskMissedRow" hidden><strong>Dyżur: brak wyniku w terminie</strong><time id="deskMissed">—</time></li><li id="deskEndedRow" hidden><strong id="deskEndedLabel">Wynik dyżuru</strong><time id="deskEnded">—</time></li></ul><p class="testHint" id="testHint" hidden>Aby sprawdzić brak reakcji, uruchom demo i nie klikaj „Przejmuję alert”.</p></section>
<details class="tools" id="toolsBox"><summary><span>Więcej narzędzi</span><small>kalkulatory bez dawek, pomoc w okolicy (symulacja)</small></summary>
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
</details>
<section class="card chat" id="chatCard" aria-label="Wiadomości"><p class="label">WIADOMOŚCI · OSOBY FIKCYJNE</p><h2>Wiadomości</h2>
<p class="chat-banner" id="chatBanner">Wiadomość to nie alarm. W nagłej sytuacji użyj alertu albo zadzwoń pod 112.</p>
<div class="calc-tabs chat-tabs" id="chatTabs" role="group" aria-label="Wybór rozmowy"></div>
<p class="sub" id="chatNote" hidden></p>
<div class="chat-consent" id="chatConsent" hidden><span id="chatConsentText"></span><button class="secondary" id="chatConsentBtn"></button></div>
<ul class="chat-list" id="chatList" aria-live="polite"></ul>
<div class="chat-compose" id="chatCompose" hidden><label class="sr" for="chatText">Treść wiadomości</label><textarea id="chatText" maxlength="500" rows="2" placeholder="Napisz wiadomość"></textarea><button class="primary" id="chatSend">Wyślij</button></div>
<p class="sub" id="chatMsg" role="alert" hidden></p>
</section>
<section class="card" id="contactsCard" aria-labelledby="contactsTitle"><p class="label">KONTAKTY · OSOBY FIKCYJNE</p><h2 id="contactsTitle">Kontakty</h2>
<ul class="contacts"><li><b>Opiekun A (rodzic)</b><span>pierwszy dostaje alarm i przejmuje kontakt</span></li><li><b>Opiekun B</b><span>dostaje alarm, gdy A nie zareaguje</span></li><li><b>Dyżur GlukoCare</b><span>gdy opiekunowie nie potwierdzą kontaktu</span></li><li><b>Poradnia diabetologiczna</b><span>pon.–pt. 8–15, po epizodzie</span></li></ul>
<p class="sub">W zagrożeniu życia dzwoni się pod 112 od razu, bez czekania na eskalację. GlukoCare nie wzywa służb i nie dzwoni za nikogo.</p></section>
<section class="card" id="settingsCard" aria-labelledby="settingsTitle"><p class="label">USTAWIENIA · PROTOTYP</p><h2 id="settingsTitle">Ustawienia</h2>
<ul class="contacts"><li><b>Jednostka</b><span>mg/dL (stała w prototypie)</span></li><li><b>Powiadomienia</b><span>tylko na tej stronie: bez SMS-ów i push</span></li><li><b>Dane</b><span>wyłącznie fikcyjne, zapisane w tym pokazie</span></li></ul>
<div class="actions"><a class="lablink" href="#toolsBox">Narzędzia: kalkulatory bez dawek</a><a class="lablink" href="#demoPanel">Panel pokazu</a></div></section>
<section class="demo-panel" id="demoPanel" aria-label="Panel pokazu"><div class="demo-head"><p class="label">PANEL POKAZU · NIE JEST CZĘŚCIĄ APLIKACJI</p><button type="button" class="secondary demo-close" id="demoClose">Zamknij panel pokazu</button><h2>Sterowanie pokazem</h2><p class="sub">Tu przełączasz widoki i uruchamiasz scenariusze. W prawdziwej aplikacji tego nie ma: pacjent, rodzic i opiekunowie widzą tylko ekran powyżej.</p></div>
<h3 class="demo-sub">Przełącz widok</h3>
<nav class="tabs" aria-label="Wybór widoku"><a id="patient" href="/?widok=pacjent">Pacjent</a><a id="parentTab" href="/?widok=rodzic">Rodzic</a><a id="carer" href="/?widok=opiekun">Opiekun A</a><a id="backup" href="/?widok=rezerwowy">Opiekun B</a><a id="desk" href="/?widok=dyzur" title="Dyżur GlukoCare">Dyżur</a><a id="researcher" href="/?widok=badacz">Badacz</a></nav>
<section class="card showcase" id="showcase" aria-label="Tryb pokazu" hidden>
<p class="label">TRYB POKAZU</p><h2>Wybierz gotowy scenariusz</h2>
<p class="sub">Uruchamia się jednym kliknięciem. Wszystkie reakcje poniżej są odgrywane, nie wykonują prawdziwych połączeń ani powiadomień.</p>
<div class="preset-grid">
<button id="goQuick">Szybka reakcja<small>A odbiera alert, przejmuje go i potwierdza kontakt.</small></button><button id="goDelivery">Alert nie dotarł<small>Błąd dostawy do A. Alert przejmuje B; spóźniony A tylko podgląda sprawę.</small></button>
<button id="goContact">Przejęty bez kontaktu<small>A, potem B przejmują alert bez kontaktu. Sprawa zostaje otwarta.</small></button>
<button id="goDesk">Eskalacja do dyżuru<small>A i B bez kontaktu. Dyżur GlukoCare przejmuje sprawę, zapisuje próbę i potwierdza kontakt.</small></button>
</div><details class="more" id="moreScenarios"><summary>Więcej scenariuszy (3)</summary><div class="preset-grid">
<button id="goSensor">Utrata danych z sensora<small>Brak nowych próbek: trend stoi, alert nie powstaje z nieaktualnych danych.</small></button>
<button id="goDeskFail">Dyżur bez kontaktu<small>A, B i dyżur bez kontaktu. Sprawa zostaje otwarta; dyżur może przygotować zgłoszenie do ZRM (symulacja).</small></button>
<button id="goUnknown">Brak potwierdzenia dostawy<small>Nie potwierdzono dostarczenia do A. Brak potwierdzenia to nie odbiór: alert idzie do B.</small></button>
</div></details></section>
<div class="actions demo-actions" id="demoActions"><button id="demoStart" hidden>Uruchom symulację</button><button id="restart" class="secondary" hidden>Uruchom od nowa</button><button id="sensorLoss" class="secondary" hidden>Symuluj utratę sensora</button><button id="serverLoss" class="secondary" hidden>Symuluj brak serwera (8 s)</button></div>
<section class="card pilot" id="pilotCard" aria-label="Twój czujnik: sterowanie symulacją" hidden><p class="label">TWÓJ CZUJNIK · SYMULACJA</p><h2>Jak zmienia się odczyt?</h2>
<p class="sub" id="pilotNote">Dotknij kierunku: symulacja ruszy, a opiekunowie A, B i dyżur zobaczą te same liczby. W trakcie możesz zmienić kierunek.</p>
<p class="level pilot-now" id="pilotNow" aria-live="polite" hidden></p>
<div class="trend-pick" id="trendPick" role="group" aria-label="Kierunek fikcyjnego odczytu"><button class="secondary" id="trend-fall_fast" data-trend="fall_fast" aria-pressed="false"><b aria-hidden="true">↓↓</b>Spada szybko</button><button class="secondary" id="trend-fall_slow" data-trend="fall_slow" aria-pressed="false"><b aria-hidden="true">↘</b>Spada powoli</button><button class="secondary" id="trend-steady" data-trend="steady" aria-pressed="false"><b aria-hidden="true">→</b>Stabilnie</button><button class="secondary" id="trend-rise" data-trend="rise" aria-pressed="false"><b aria-hidden="true">↗</b>Rośnie</button></div>
<div class="actions pilot-actions"><button id="patientSeen" hidden>Widzę alarm: potwierdzam na telefonie</button></div>
<p class="pilot-foot">Tylko kierunek fikcyjnego odczytu. Żadnych porad co do jedzenia ani leków. Alarm do opiekunów powstaje przy niskim odczycie (3 próbki poniżej 70 mg/dL).</p><p class="network" id="pilotMsg" role="status" hidden></p></section>
<section class="card casecard" id="caseCard" aria-label="Przebieg sprawy" hidden><h2>Przebieg sprawy</h2><p class="sub">Każdy krok osobno: alert, przekazanie, przejęcie, próba kontaktu i wynik. Do omówienia pokazu albo zapisania jako PDF.</p>
<div class="actions"><button id="caseShow" class="secondary">Pokaż przebieg sprawy</button><button id="casePrint" class="secondary" hidden>Drukuj albo zapisz jako PDF</button></div>
<div id="caseOut" hidden><p class="owner" id="caseStatus"></p><p class="sub" id="caseMeta"></p><ol class="case-rows" id="caseRows"></ol><ul class="case-notes" id="caseNotes"></ul></div><p class="sub" id="caseMsg" role="alert" hidden></p></section>
<section class="card metrics-card" id="metricsCard" aria-label="Statystyki odczytów demo" hidden><h2>Statystyki odczytów demo</h2><p class="metrics" id="metrics" aria-label="Podsumowanie odczytów demo" hidden></p></section>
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
<section class="scanner" id="scanner" data-signal="idle" aria-label="Skaner sygnału demonstracyjnego">
<div><span class="scanner-kicker">SYGNAŁ Z SYMULATORA</span><strong>Skaner CGM</strong><small id="signalText">Gotowy do symulacji</small></div>
<svg class="radial-eq" viewBox="0 0 120 120" aria-hidden="true">
<defs><radialGradient id="halo"><stop offset="0" stop-color="#7c3aed" stop-opacity=".45"/><stop offset=".58" stop-color="#5b21b6" stop-opacity=".25"/><stop offset="1" stop-color="#2e1065" stop-opacity="0"/></radialGradient></defs>
<circle cx="60" cy="60" r="58" fill="url(#halo)"/><circle class="eq-grid" cx="60" cy="60" r="49"/><circle class="eq-grid" cx="60" cy="60" r="39"/>
<g transform="rotate(0 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.34;--hi:0.68;--rate:720ms;--lag:-0ms"/></g><g transform="rotate(15 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.54;--hi:0.89;--rate:816ms;--lag:-131ms"/></g><g transform="rotate(30 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.34;--hi:0.99;--rate:912ms;--lag:-262ms"/></g><g transform="rotate(45 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.54;--hi:0.84;--rate:1008ms;--lag:-393ms"/></g><g transform="rotate(60 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.34;--hi:0.65;--rate:1104ms;--lag:-524ms"/></g><g transform="rotate(75 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.54;--hi:0.67;--rate:720ms;--lag:-655ms"/></g><g transform="rotate(90 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.35;--hi:0.88;--rate:816ms;--lag:-786ms"/></g><g transform="rotate(105 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.53;--hi:0.99;--rate:912ms;--lag:-917ms"/></g><g transform="rotate(120 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.35;--hi:0.86;--rate:1008ms;--lag:-1048ms"/></g><g transform="rotate(135 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.53;--hi:0.66;--rate:1104ms;--lag:-1179ms"/></g><g transform="rotate(150 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.36;--hi:0.66;--rate:720ms;--lag:-1310ms"/></g><g transform="rotate(165 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.52;--hi:0.86;--rate:816ms;--lag:-1441ms"/></g><g transform="rotate(180 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.36;--hi:0.99;--rate:912ms;--lag:-1572ms"/></g><g transform="rotate(195 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.51;--hi:0.87;--rate:1008ms;--lag:-1703ms"/></g><g transform="rotate(210 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.37;--hi:0.67;--rate:1104ms;--lag:-1834ms"/></g><g transform="rotate(225 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.50;--hi:0.66;--rate:720ms;--lag:-1965ms"/></g><g transform="rotate(240 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.38;--hi:0.85;--rate:816ms;--lag:-2096ms"/></g><g transform="rotate(255 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.49;--hi:0.99;--rate:912ms;--lag:-2227ms"/></g><g transform="rotate(270 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.39;--hi:0.89;--rate:1008ms;--lag:-2358ms"/></g><g transform="rotate(285 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.48;--hi:0.68;--rate:1104ms;--lag:-2489ms"/></g><g transform="rotate(300 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.40;--hi:0.65;--rate:720ms;--lag:-2620ms"/></g><g transform="rotate(315 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.47;--hi:0.83;--rate:816ms;--lag:-2751ms"/></g><g transform="rotate(330 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.41;--hi:0.99;--rate:912ms;--lag:-2882ms"/></g><g transform="rotate(345 60 60)"><line class="radial-bar" x1="60" y1="31" x2="60" y2="15" style="--lo:0.46;--hi:0.90;--rate:1008ms;--lag:-3013ms"/></g>
<rect class="eq-core" x="42" y="42" width="36" height="36" rx="13"/><path class="eq-wave" d="M47 61h6l4-7 5 13 4-6h7"/>
</svg></section>
<section class="card roomcard" id="roomCard" aria-label="Pokój pokazu" hidden><h2>Pokój pokazu</h2><p class="sub" id="roomNote">Każde konto ma własną symulację. Pokój pozwala kilku kontom oglądać jedną.</p><p class="owner" id="roomCodeShow" data-state="closed" hidden></p>
<details class="more" id="roomMore"><summary>Pokaz na kilku telefonach: dołącz albo utwórz pokój</summary>
<div class="room-join" id="roomJoinBox"><label for="roomCodeInput">Kod pokoju</label><input id="roomCodeInput" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" placeholder="ABCD-2345"><button id="roomJoin" class="secondary">Dołącz</button></div>
<div class="actions"><button id="roomCreate" class="secondary">Utwórz pokój</button></div></details>
<div class="actions"><button id="roomLeave" class="secondary" hidden>Opuść pokój</button></div><p class="sub" id="roomMsg" role="alert" hidden></p></section>
</section>
<section class="card ev" id="evCard" aria-label="Na czym to się opiera"><details id="evDetails"><summary>Na czym to się opiera: źródła progów i wzorów</summary>
<p class="sub" id="evNote"></p><ul class="ev-list" id="evList"></ul></details></section>
<section class="card install" id="installCard" aria-label="Instalacja aplikacji" hidden><p class="label">APLIKACJA</p><h2>Dodaj do ekranu początkowego</h2>
<p class="sub" id="installText">Aplikacja otworzy się jak zwykła aplikacja. Bez połączenia działają tylko kalkulatory; odczyty, alerty, wiadomości i ZRM wymagają sieci.</p>
<button class="primary" id="installBtn" hidden>Zainstaluj</button></section>
<footer>Wyłącznie fikcyjne odczyty i czasy reakcji demo. Demo nie wysyła SMS-ów ani powiadomień i nie jest wyrobem do użytku medycznego. <span id="fhirNote"><a class="lablink" id="fhirLink" href="/api/demo/fhir" target="_blank" rel="noopener">Podgląd danych FHIR demo</a>.</span></footer></main>
<script>
`+CLIENT_SCRIPT+String.raw`</script>
<script data-sphere>/*pastel:keep*/`+SPHERE_ART_JS+String.raw`/*pastel:end*/</script></body></html>`;
