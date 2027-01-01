// The app in real browsers: Chromium and WebKit (the engine of Safari and of every browser on iPhone), each against its
// own fresh local.mjs. Usage: node tests/browsers.mjs            (Chromium only)
//                             BROWSERS=chromium,webkit node tests/browsers.mjs
// Needs the dev package playwright and its browsers (CI: npx playwright install --with-deps chromium webkit).
// ONLY=<part of a title> runs just the matching scenarios.
// Every scenario uses fictional data only, and every page must stay free of script errors.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,webkit,devices} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
// A phone page is ready: the parent's phone on the carers' views (2026-12-29, one look), the alert card on the others.
const READY="#famPhone:not([hidden]), html:not([data-fam]) #readingCard";

const ENGINES={chromium:{type:chromium,device:{viewport:{width:390,height:844}}},webkit:{type:webkit,device:devices['iPhone 13']}};
const wanted=(process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean);
for(const name of wanted)if(!ENGINES[name])throw new Error('Nieznana przeglądarka: '+name+' (chromium, webkit)');
const root=new URL('../',import.meta.url);

/** Starts local.mjs on a free-enough port and resolves once it listens. @param {number} port */
function server(port){
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
    child.stdout.on('data',d=>{if(String(d).includes('GlukoCare demo'))resolve(child);});
    child.on('exit',code=>reject(new Error('local.mjs zakończył się kodem '+code)));
  });
}

/** Scenarios that run with the animations on (see scenario()). */
const MOTION=new Set(['alert: pacjent → opiekun A → kontakt','wersja hostowana (Pages): strona startowa prowadzi do pulpitów']);

/** One scenario in one browser: a context with the engine's phone, pages that collect script errors. */
async function scenario(engine,base,title,run,child){
  const {type,device}=ENGINES[engine];
  const browser=await type.launch();
  // The pages asked for less motion, as with "Reduce motion" on a phone: the pastel bubbles and waves and the desk's
  // rings and glows stop. Measured with Chromium on this test's five pages: about 14 s of browser CPU per 10 s with the
  // animations, under 1 s without. WebKit on a CI runner has no GPU and paints every frame in software, so with them
  // on the scenario with four pages went from 25 s to 43-56 s after the pastel look (PR 56) and then past its waits,
  // a different scenario each run. These scenarios test the app's behaviour, so they run calm; MOTION lists the ones
  // that still run with every animation on, so the moving look stays checked in both engines.
  const reducedMotion=MOTION.has(title)?'no-preference':'reduce';
  const newContext=browser.newContext.bind(browser);
  // These scenarios drive the show from the phone's demo panel, a mode opened on request since 2026-12-29 (second UX
  // audit): every page here starts with it open; tests/ux-audit-browser.mjs checks the closed default.
  browser.newContext=async(options={})=>{const c=await newContext({reducedMotion,...options});await c.addInitScript(()=>{try{localStorage.setItem('glukocare-demo','1');}catch{}});return c;};
  const ctx=await browser.newContext({...device});
  const errors=[],cancelled=[];
  // WebKit reports a request to this same server that a reload or a stopped server cut off as "... /api/x due to access
  // control checks." (seen on CI in the Dostosuj reloads and with the server stopped). A same-origin request cannot fail
  // a real access-control check, so for this server's /api/ these lines are counted and printed, not treated as errors.
  const origin=base.replace(/^https?:\/\//,'').replace(/[.]/g,'\\.');
  const cut=new RegExp(origin+'/api/[^ ]* due to access control checks\\.$');
  /** @param {string} msg */
  const record=msg=>{if(engine==='webkit'&&cut.test(msg))cancelled.push(msg);else errors.push(msg);};
  /** Collects the page's script errors. @param {import('playwright').Page} p @param {string} view */
  const watch=(p,view)=>{
    p.on('pageerror',e=>record(title+' '+view+': '+e.message));
    // The browser also logs every refused or offline request as an error; those are expected here (validation,
    // offline), so only other console errors count.
    p.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))record(title+' '+view+' console: '+m.text());});
    return p;
  };
  /** @param {string} [view] */
  const open=async(view='')=>{
    const p=watch(await ctx.newPage(),view);
    await p.goto(base+'/'+(view?'?widok='+view:''));
    return p;
  };
  const started=Date.now();
  // stop(): the server goes away for real (connection refused), as when the phone loses the network or the server is down.
  const stop=()=>new Promise(resolve=>{child.once('exit',resolve);child.kill();});
  // A scenario that hangs fails by itself after 4 minutes (the longest takes about 80 s) instead of using up the job.
  let limit;const hang=new Promise((_,no)=>{limit=setTimeout(()=>no(new Error('did not finish in 4 minutes')),240000);});
  try{await Promise.race([run({open,ctx,stop,watch,base,engine}),hang]);}
  catch(e){throw new Error('['+engine+'] '+title+': '+e.message);}
  finally{clearTimeout(limit);await browser.close();}
  if(errors.length)throw new Error('['+engine+'] '+title+': script errors: '+errors.join(' | '));
  console.log('  ok '+title+' ('+((Date.now()-started)/1000).toFixed(1)+' s)'+(cancelled.length?' · cut-off requests: '+cancelled.join(' | '):''));
}
const text=(p,sel)=>p.locator(sel).first().textContent();
// A button inside a frame of the all-roles page, pressed by the page itself. In WebKit on CI a pointer click inside
// these side-by-side frames sometimes did not reach the button (cause not established), so these scenarios test the
// app across frames, not the browser's routing of a click into a frame.
const press=(frame,sel)=>frame.$eval(sel,b=>b.click());

// The hosted copy (what GitHub Pages publishes): the server runs inside the page. Served as static files, like Pages.
let hostedBase=null;
function hosted(){
  if(hostedBase)return hostedBase;
  execFileSync(process.execPath,['hosted/build.mjs'],{cwd:root,stdio:'ignore'});
  const files={'/':['index.html','text/html; charset=utf-8'],'/index.html':['index.html','text/html; charset=utf-8'],'/worker.js':['worker.js','text/javascript; charset=utf-8'],'/razem.html':['razem.html','text/html; charset=utf-8'],'/makieta.html':['makieta.html','text/html; charset=utf-8'],'/przychodnia-sor.html':['przychodnia-sor.html','text/html; charset=utf-8'],'/jak-to-dziala.html':['jak-to-dziala.html','text/html; charset=utf-8'],'/telefon.html':['telefon.html','text/html; charset=utf-8'],'/pulpit.html':['pulpit.html','text/html; charset=utf-8'],'/start.html':['start.html','text/html; charset=utf-8'],'/glukagon.html':['glukagon.html','text/html; charset=utf-8'],'/sciezka.html':['sciezka.html','text/html; charset=utf-8'],'/logowanie.html':['logowanie.html','text/html; charset=utf-8'],'/miasto/':['miasto/index.html','text/html; charset=utf-8'],'/miasto/index.html':['miasto/index.html','text/html; charset=utf-8'],'/miasto/planer.html':['miasto/planer.html','text/html; charset=utf-8'],'/miasto/zestaw.html':['miasto/zestaw.html','text/html; charset=utf-8']};
  const srv=createServer((req,res)=>{const f=files[new URL(req.url,'http://x').pathname];
    if(!f){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':f[1]}).end(readFileSync(new URL('hosted/dist/'+f[0],root)));});
  srv.listen(8790,'127.0.0.1');srv.unref();
  return hostedBase='http://127.0.0.1:8790';
}

const SCENARIOS={
  // Patient starts, the alert reaches A, A takes it and records contact; the patient sees who owns the case.
  async 'alert: pacjent → opiekun A → kontakt'({open}){
    const patient=await open(),carer=await open('opiekun');
    await patient.waitForSelector('#demoStart:not([hidden])');await patient.click('#demoStart');
    await carer.waitForFunction(()=>{const b=document.getElementById('primary');return !b.hidden&&b.textContent==='Przejmuję alert';},null,{timeout:20000});
    // The patient's page reads the state on its own schedule (every 0.4 s), so wait for it rather than assume it.
    await patient.waitForFunction(()=>document.getElementById('headline').textContent==='Czekamy na opiekuna A',null,{timeout:5000});
    await carer.click('#primary');
    await patient.waitForFunction(()=>document.getElementById('owner').textContent.includes('prowadzi: opiekun A'),null,{timeout:10000});
    await carer.waitForFunction(()=>document.getElementById('primary').textContent==='Potwierdź kontakt demo');
    await carer.click('#primary');
    await patient.waitForFunction(()=>document.getElementById('owner').dataset.state==='closed',null,{timeout:10000});
    assert.match(await text(patient,'#owner'),/kontakt potwierdzony przez opiekuna A/);
    // The case history: take-over and contact as two rows, closed, and never called help.
    await patient.click('#caseShow');await patient.waitForSelector('#caseOut:not([hidden])');
    assert.match(await text(patient,'#caseStatus'),/To nie jest potwierdzenie udzielenia pomocy/);
    assert.equal(await patient.locator('#caseRows li').count(),4);assert.equal(await patient.isVisible('#casePrint'),true);
  },
  // The presenter page: four frames of the same app on one screen. The alert started in the patient column reaches A's
  // column, A takes it there, and every other column shows the same owner; framed pages have no header or tabs.
  async 'wszystkie role na jednym ekranie: alert z kolumny pacjenta do A'({open}){
    const p=await open();
    await p.setViewportSize({width:1440,height:900});
    assert.equal(await p.isVisible('#navAll'),false,'the page is under "Więcej" in the top bar');
    // Since 2026-12-29 the family app's menu lists only the phone's places; the presenter page is in the site's menu.
    await p.goto(p.url().replace(/\/(\?.*)?$/,'/makieta'));await p.click('#navMore summary');await p.click('#navAll');await p.waitForURL(/\/razem$/);
    await p.waitForFunction(()=>document.querySelectorAll('iframe').length===4);
    const col=i=>p.frames().find(f=>f.url().includes(['widok=pacjent','widok=opiekun','widok=rezerwowy','widok=dyzur'][i]));
    for(let i=0;i<4;i++)await col(i).waitForSelector(READY);
    for(let i=0;i<4;i++){assert.equal(await col(i).isVisible('.tabs'),false);assert.equal(await col(i).isVisible('#calcCard'),false);}
    const boxes=await Promise.all([0,1,2,3].map(i=>p.locator('iframe').nth(i).boundingBox()));
    assert.equal(new Set(boxes.map(b=>Math.round(b.y))).size,1,'four columns side by side: '+JSON.stringify(boxes));
    const patient=col(0),carer=col(1);
    await patient.waitForSelector('#demoStart:not([hidden])');await press(patient,'#demoStart');
    await carer.waitForFunction(()=>{const b=document.getElementById('primary');return !b.hidden&&b.textContent==='Przejmuję alert';},null,{timeout:20000});
    await press(carer,'#primary');
    for(const i of [0,2,3])await col(i).waitForFunction(()=>document.getElementById('owner').textContent.includes('prowadzi: opiekun A'),null,{timeout:10000});
  },
  // Demo of a lost server on A's phone only: A's page keeps the last reading, marked as possibly old and not as a sensor
  // loss; the patient's page stays online; when the cut ends, A sees what the server decided meanwhile (alert at B).
  async 'brak serwera u opiekuna A: odczyt oznaczony, serwer działa dalej'({open}){
    const patient=await open(),carer=await open('opiekun');
    await patient.waitForSelector('#demoStart:not([hidden])');await patient.click('#demoStart');
    await carer.waitForFunction(()=>document.getElementById('primary').textContent==='Przejmuję alert'&&!document.getElementById('primary').hidden,null,{timeout:20000});
    await carer.click('#serverLoss');
    await carer.waitForFunction(()=>document.getElementById('networkBadge').textContent==='Brak łączności');
    assert.equal(await carer.getAttribute('#readingCard','data-server'),'lost');
    assert.match(await text(carer,'#sampleClock'),/nie utrata danych z sensora/);
    assert.equal(await carer.isDisabled('#primary'),true);
    assert.equal(await text(patient,'#networkBadge'),'Serwer online','only A lost the server');
    await carer.waitForFunction(()=>document.getElementById('networkBadge').textContent==='Serwer online',null,{timeout:15000});
    assert.equal(await carer.getAttribute('#readingCard','data-server'),'ok');
    await carer.waitForFunction(()=>document.getElementById('headline').textContent==='Czekamy na opiekuna B',null,{timeout:10000});
  },
  // The room card: local.mjs has one account, so this checks the card and the host side (code, close); joining with
  // a second account is covered in tests/smoke.mjs.
  async 'pokój pokazu: kod i zamknięcie'({open}){
    const p=await open('opiekun');await p.waitForSelector('#roomCard:not([hidden])');
    await p.click('#roomMore summary');await p.click('#roomCreate');await p.waitForSelector('#roomCodeShow:not([hidden])');
    assert.match(await text(p,'#roomCodeShow'),/^Twój pokój: [A-Z2-9]{4}-[A-Z2-9]{4} · jeszcze 120 min \(demo\)$/);
    await p.click('#roomLeave');await p.waitForSelector('#roomCodeShow',{state:'hidden'});
    assert.match(await text(p,'#roomNote'),/Pokój zamknięty/);
  },
  async 'kalkulatory: HbA1c, BMI dziecka, błąd walidacji'({open}){
    const p=await open();
    await p.click('#toolsBox summary');await p.waitForSelector('#calc-a1c');
    await p.fill('#cf-meanGlucose','154');await p.click('#calcGo');await p.waitForSelector('#calcOut li');
    assert.match(await text(p,'#calcOut'),/7 %/);
    await p.click('#calc-bmi');await p.fill('#cf-weightKg','31,2');await p.fill('#cf-heightCm','140');await p.fill('#cf-ageYears','10');await p.selectOption('#cf-sex','M');
    await p.click('#calcGo');await p.waitForFunction(()=>document.querySelectorAll('#calcOut li').length===3);
    assert.match(await text(p,'#calcOut'),/Centyl \(WHO 2007\)/);
    await p.click('#calc-egfr');await p.fill('#cf-creatinine','1');await p.click('#calcGo');await p.waitForSelector('#calcMsg:not([hidden])');
    assert.match(await text(p,'#calcMsg'),/wiek/);
  },
  async 'wiadomości: rodzic → pacjentka, zgoda, moderacja, blokada numeru'({open,engine}){
    const a=await open('opiekun');await a.waitForSelector('#chatTabs button');
    await a.fill('#chatText','Obiad o 14, pamiętaj o pomiarze.');await a.click('#chatSend');
    const p=await open();await p.waitForFunction(()=>/Obiad o 14/.test(document.getElementById('chatList').textContent),null,{timeout:10000});
    await a.click('#chat-grupa');await a.waitForSelector('#chatConsent:not([hidden])');
    // A read of the group that started before the consent and answers after it is late: it must not show "brak" again.
    // (On CI a poll in flight did that, and in WebKit a page behind the others stops polling, so it stayed "brak".)
    // The page logic is the same in both engines; the held-back read is staged in Chromium only, because in WebKit the
    // intercepted request never came back on CI (the scenario hung until the job's limit).
    if(engine==='chromium'){
    let lateDone;const late=new Promise(r=>{lateDone=r;});
    // The read is fetched from the server before the consent and handed to the page 1.5 s later.
    const slow='**/api/chat/grupa';await a.route(slow,async r=>{if(r.request().method()!=='GET')return r.continue();
      const before=await r.fetch();await new Promise(t=>setTimeout(t,1500));await r.fulfill({response:before});lateDone();});
    await a.click('#chat-grupa');await a.waitForTimeout(300);await a.click('#chatConsentBtn');
    await a.waitForFunction(()=>/tak/.test(document.getElementById('chatConsentText').textContent),null,{timeout:10000});
    await Promise.race([late,new Promise((_,no)=>setTimeout(()=>no(new Error('the held-back read never came')),10000))]);await a.waitForTimeout(300);await a.unroute(slow);
    assert.match(await text(a,'#chatConsentText'),/tak/,'a late read does not undo the consent on screen');
    }else{await a.click('#chatConsentBtn');await a.waitForFunction(()=>/tak/.test(document.getElementById('chatConsentText').textContent),null,{timeout:10000});}
    await p.click('#chat-grupa');await p.waitForSelector('#chatCompose:not([hidden])',{timeout:10000});
    await p.fill('#chatText','Ile jednostek bierzesz do pizzy?');await p.click('#chatSend');await p.waitForSelector('#chatList li[data-status="review"]');
    await p.fill('#chatText','mój numer 600 700 800');await p.click('#chatSend');await p.waitForSelector('#chatList li[data-status="blocked"]');
    const d=await open('dyzur');await d.waitForSelector('#chat-grupa');await d.click('#chat-grupa');await d.waitForSelector('.chat-mod button');
    await d.click('.chat-mod button:has-text("Dopuść")');
    await p.waitForSelector('#chatList li[data-status="delivered"]',{timeout:10000});
  },
  // Desk without contact, then the simulated ZRM steps; handing over is not acceptance and the case stays open.
  async 'ZRM: dyżur bez kontaktu → zgłoszenie → brak potwierdzenia'({open}){
    const d=await open('dyzur');await d.waitForSelector('#zrmStations li');
    await d.click('#place-basen');await d.waitForFunction(()=>/Południe/.test(document.querySelector('#zrmStations li').textContent));
    const p=await open();assert.equal(await p.isVisible('#goDeskFail'),false,'under "Więcej scenariuszy"');await p.click('#moreScenarios summary');await p.waitForSelector('#goDeskFail:not([disabled])');await p.click('#goDeskFail');
    await d.waitForSelector('#zrm-prepare',{timeout:40000});await d.click('#zrm-prepare');
    await d.waitForSelector('#zrm-handover');await d.click('#zrm-handover');
    await d.waitForSelector('#zrm-dispatcher-accept');
    assert.match(await text(d,'#zrmText'),/Przekazanie nie oznacza przyjęcia/);
    await d.waitForFunction(()=>document.getElementById('zrmCase').dataset.phase==='no_confirmation',null,{timeout:25000});
    assert.match(await text(d,'#zrmText'),/Sprawa pozostaje otwarta/);
  },
  // Safety loop: after the desk records no contact, rounds repeat until someone confirms; B confirms from the phone.
  async 'pętla bezpieczeństwa: rundy aż do potwierdzenia kontaktu'({open}){
    const p=await open(),a=await open('opiekun'),b=await open('rezerwowy'),d=await open('dyzur');
    await p.waitForSelector('#demoStart:not([hidden])');await p.click('#demoStart');
    const press=async(page,label)=>{await page.waitForFunction(l=>{const x=document.getElementById('primary');return !x.hidden&&!x.disabled&&x.textContent.startsWith(l);},label,{timeout:20000});await page.click('#primary');};
    const fail=async page=>{await page.waitForSelector('#failedContact:not([hidden]):not([disabled])');await page.click('#failedContact');};
    await press(a,'Przejmuję alert');await fail(a);
    await press(b,'Przejmuję alert');await fail(b);
    await press(d,'Przejmuję sprawę');await press(d,'Zapisz próbę kontaktu');await fail(d);
    // The patient's phone is the child's screen (2026-12-30): the loop in one sentence; the alert card stays in the page.
    await p.waitForSelector('#safety:not([hidden])',{state:'attached',timeout:10000});
    assert.match(await text(p,'#famMsgText'),/Sprawa zostaje otwarta, GlukoCare ponawia powiadomienia/);
    assert.match(await text(p,'#safety'),/^Pętla bezpieczeństwa: runda 1, następna za \d+ s\. .*\(symulacja, nic nie jest wysyłane\)\.$/);
    assert.equal(await p.getAttribute('#safety','data-state'),'open');
    assert.equal(await p.isVisible('#primary'),false,'the patient view does not record contact');
    await press(b,'Potwierdzam kontakt (pętla bezpieczeństwa)');
    await p.waitForFunction(()=>document.getElementById('safety').dataset.state==='closed',null,{timeout:10000});
    assert.equal(await text(p,'#headline'),'Kontakt potwierdzony w pętli bezpieczeństwa');
    await p.waitForFunction(()=>/Kontakt potwierdzony w pętli bezpieczeństwa\. To nie jest potwierdzenie pomocy/.test(document.getElementById('famMsgText').textContent),null,{timeout:10000});
    assert.match(await text(p,'#safety'),/To nie jest potwierdzenie udzielenia pomocy\.$/);
    await d.waitForFunction(()=>document.getElementById('primary').hidden,null,{timeout:10000});
  },
  async 'badania: kohorta i AGP, eksport pod pseudonimem'({open}){
    const r=await open('badacz');
    await r.waitForFunction(()=>document.querySelectorAll('#cohort svg.agp').length===4,null,{timeout:10000});
    assert.equal(await r.isVisible('#readingCard'),false,'the researcher never sees live readings');
    const chart=r.locator('#cohort svg.agp').first(),box=await chart.boundingBox();
    await chart.click({position:{x:Math.round(box.width*0.6),y:Math.round(box.height/2)}});
    assert.match(await text(r,'.agp-readout'),/mediana \d+/);
    await r.click('#exportCohort');await r.waitForSelector('#cohortOut:not([hidden])');
    assert.match(await text(r,'#cohortOut'),/^pseudonym,synthetic/);
    await r.waitForFunction(()=>/eksport CSV/.test(document.getElementById('audit').textContent));
  },
  // Pages: razem.html frames index.html four times; the frames share the demo state through this browser's storage.
  async 'wersja hostowana (Pages): wszystkie role na jednym ekranie'({ctx,watch}){
    const base=hosted();
    // A desktop window, not the phone of the other scenarios: this page is for wide screens. (In WebKit with the iPhone
    // profile stretched to 1440 px, a click inside these frames did not reach the button; cause not established.)
    const desk=await ctx.browser().newContext({viewport:{width:1440,height:900}});
    const p=watch(await desk.newPage(),'razem');await p.goto(base+'/telefon.html');
    await p.goto(base+'/makieta.html');await p.click('#navMore summary');await p.click('#navAll');await p.waitForURL(/razem\.html$/);
    await p.waitForFunction(()=>document.querySelectorAll('iframe').length===4);
    const col=v=>p.frames().find(f=>f.url().endsWith('#'+v));
    for(const v of ['pacjent','opiekun','rezerwowy','dyzur'])await col(v).waitForSelector(READY);
    assert.equal(await col('opiekun').isVisible('.tabs'),false);
    // On a timeout, say what each frame shows, whether it was reloaded, and what the shared storage holds.
    const report=async e=>{const seen=[];for(const v of ['pacjent','opiekun','rezerwowy','dyzur'])seen.push(v+': '+await col(v).evaluate(()=>{const b=document.getElementById('primary');return [document.getElementById('headline').textContent,document.getElementById('networkBadge').textContent,
      document.getElementById('network').textContent,'primary '+b.textContent+(b.hidden?' hidden':'')+(b.disabled?' disabled':''),'nav '+performance.getEntriesByType('navigation').map(n=>n.type).join(','),
      'run '+(JSON.parse(localStorage.getItem('glukocare-demo')||'null')?.row?.run??'brak'),location.href].join(' / ');}).catch(x=>x.message));throw new Error(e.message+' | '+seen.join(' | '));};
    await col('pacjent').waitForSelector('#demoStart:not([hidden])');await press(col('pacjent'),'#demoStart');
    await col('pacjent').waitForFunction(()=>document.getElementById('headline').textContent!=='Gotowi do testu',null,{timeout:10000}).catch(report);
    await col('opiekun').waitForFunction(()=>{const b=document.getElementById('primary');return !b.hidden&&b.textContent==='Przejmuję alert';},null,{timeout:20000}).catch(report);
    await press(col('opiekun'),'#primary');
    for(const v of ['pacjent','rezerwowy','dyzur'])await col(v).waitForFunction(()=>document.getElementById('owner').textContent.includes('prowadzi: opiekun A'),null,{timeout:10000});
    await desk.close();
  },
  async 'wersja hostowana (Pages): alert i kalkulator w samej przeglądarce'({ctx,watch}){
    const base=hosted();
    const patient=watch(await ctx.newPage(),'pacjent');await patient.goto(base+'/#pacjent');
    await patient.waitForSelector('#demoStart:not([hidden])');await patient.click('#demoStart');
    await patient.waitForFunction(()=>document.getElementById('headline').textContent==='Czekamy na opiekuna A',null,{timeout:20000});
    await patient.click('#toolsBox summary');await patient.click('#calc-bmi');await patient.fill('#cf-weightKg','70');await patient.fill('#cf-heightCm','175');await patient.click('#calcGo');
    await patient.waitForFunction(()=>/22,9/.test(document.getElementById('calcOut').textContent),null,{timeout:10000});
    const carer=watch(await ctx.newPage(),'opiekun');await carer.goto(base+'/#opiekun');
    // The tabs are built by the page script after load: wait for them instead of counting at once (WebKit CI 2026-12-29).
    await carer.waitForFunction(()=>document.querySelectorAll('#calcTabs button').length===6,null,{timeout:10000});
  },
  // Two systems on two devices: the clinic and the SOR each on their own page. The SOR admits, a broken link makes the
  // request fail visibly, a resend recovers, the clinic only takes the lead back with its own explicit step.
  async 'przychodnia ⇄ SOR: dwa urządzenia, awaria łącza i przejęcie'({ctx,watch,base}){
    const K=watch(await ctx.newPage(),'przychodnia'),E=watch(await ctx.newPage(),'sor');
    await K.goto(base+'/przychodnia-sor?system=przychodnia');await E.goto(base+'/przychodnia-sor?system=sor');
    assert.equal(await K.isVisible('#sysE'),false,'the clinic device shows only the clinic');
    await K.click('#barMore summary');await K.click('#newDka');assert.equal(await K.evaluate(()=>document.getElementById('barMore').open),false,'the menu closes after a choice');
    // The sensor stage on the clinic device: readings arrive, a lost signal turns the last one old (not a server outage),
    // the map of the district is drawn; the SOR device shows neither.
    await K.waitForFunction(()=>/mg\/dl/.test(document.getElementById('sNow').textContent),null,{timeout:10000});
    assert.equal(await K.locator('#mPlaces > g').count(),19);assert.equal(await E.isVisible('#flow'),false,'no sensor stream on the SOR device');
    await K.click('#sensorBtn');await K.waitForFunction(()=>/Odczyt nieaktualny.*nie awaria serwera/.test(document.getElementById('sDet').textContent),null,{timeout:10000});
    assert.equal(await K.isVisible('#offK'),false,'a lost sensor is not shown as a lost server');
    assert.equal(await K.getAttribute('#hl-sensor-phone','data-warn'),'1','the illustration shows the broken sensor link');
    await K.click('#sensorBtn');await K.waitForFunction(()=>document.getElementById('sensorBtn').textContent==='Symuluj utratę sygnału czujnika');
    // Manual entries on the clinic device: an old glucometer reading is marked old, a meal is described in exchanges.
    assert.equal(await K.isVisible('#fGlu'),false,'manual forms folded');await K.click('#eMore summary');
    await K.fill('#fGlu input[name="mgdl"]','65');await K.fill('#fGlu input[name="minutesAgo"]','40');await K.click('#fGlu button:not([type=button])');
    await K.waitForFunction(()=>/Glukometr: 65 mg\/dl.*Hipoglikemia poziomu 1.*Stary odczyt/.test(document.getElementById('elist').textContent),null,{timeout:10000});
    await K.click('#presets button:has-text("Pizza")');await K.click('#fMeal button:not([type=button])');
    await K.waitForFunction(()=>/6,6 WW · 2,9 WBT/.test(document.getElementById('elist').textContent),null,{timeout:10000});
    assert.match(await K.textContent('#elist'),/nie przelicza wymienników na insulinę/);assert.equal(await E.isVisible('#entries'),false,'entries stay on the clinic device');
    await E.waitForSelector('#actsE button[data-step="arrive"]',{timeout:10000});
    await K.click('#barMore summary');await K.click('#link');await K.waitForFunction(()=>document.getElementById('link').textContent==='Przywróć łącze');
    // The SOR's step waits until its own view has the new version; a click on the older one would be refused (409).
    await E.waitForFunction(()=>document.getElementById('link').textContent==='Przywróć łącze');
    await E.waitForSelector('#actsE button[data-step="arrive"]:not([disabled])');await E.click('#actsE button[data-step="arrive"]');
    await E.waitForFunction(()=>/nie dostarczono/.test(document.getElementById('msgs').textContent),null,{timeout:10000});
    await E.waitForSelector('.pk[data-s="failed"]');
    assert.equal(await K.textContent('#who b'),'SOR','the lead is the SOR\'s after admission, on the other device too');
    await K.click('#link');await E.waitForFunction(()=>document.getElementById('link').textContent==='Symuluj awarię łącza');
    await E.waitForSelector('#actsE button[data-step="resend"]:not([disabled])');await E.click('#actsE button[data-step="resend"]');
    await E.waitForFunction(()=>/Karta przekazania z poradni/.test(document.getElementById('bodyE').textContent),null,{timeout:10000});
    for(const st of ['triage','assess','decide','discharge']){await E.waitForSelector('#actsE button[data-step="'+st+'"]:not([disabled])',{timeout:10000});
     // A value typed by the SOR survives the polls (the panel is not rebuilt while nothing changed) and is what gets assessed.
     if(st==='assess'){await E.fill('#labs input[data-k="glucoseMgdl"]','450');await E.locator('#labs input[data-k="glucoseMgdl"]').blur();await E.waitForTimeout(2500);assert.equal(await E.inputValue('#labs input[data-k="glucoseMgdl"]'),'450','typed lab value kept across polls');}
     await E.click('#actsE button[data-step="'+st+'"]');}
    await E.waitForFunction(()=>/DKA: postać umiarkowana/.test(document.getElementById('bodyE').textContent));
    await K.waitForSelector('#actsK button[data-step="read"]:not([disabled])',{timeout:10000});
    assert.equal(await K.textContent('#who b'),'SOR','delivered is not taken over');
    await K.click('#actsK button[data-step="read"]');await K.waitForSelector('#actsK button[data-step="accept"]:not([disabled])');await K.click('#actsK button[data-step="accept"]');
    await E.waitForFunction(()=>document.querySelector('#who b')?.textContent==='Poradnia',null,{timeout:10000});
    await K.waitForFunction(()=>/NOWE po epizodzie/.test(document.getElementById('bodyK').textContent));
    await K.waitForSelector('#actsK button[data-step="contact-none"]:not([disabled])');await K.click('#actsK button[data-step="contact-none"]');
    await K.waitForFunction(()=>/Sprawa otwarta/.test(document.getElementById('bodyK').textContent));
    assert.equal(await K.locator('#actsK button[data-step="close"]').count(),0,'no closing after no contact');
    // The care network on a third device: the volunteer gets a non-clinical task and nothing about the hospital stay.
    await K.click('#actsK button[data-step="dispatch"]');
    const W=watch(await ctx.newPage(),'wolontariusz');await W.goto(base+'/przychodnia-sor?system=wolontariusz');
    await W.waitForSelector('#actsW button[data-step^="take:"]:not([disabled])',{timeout:10000});
    assert.equal(await W.isVisible('#sysK'),false);assert.equal(await W.isVisible('#roleQ'),false);
    assert.doesNotMatch(await W.innerText('body'),/DKA|kwasic|keton|Karta informacyjna|Przyjęty/,'nothing clinical on the volunteer device');
    await W.click('#actsW button[data-step^="take:"]');
    await K.waitForFunction(()=>/Wolontariusz 1 \(fikcyjny\) przyjmuje zadanie/.test(document.getElementById('log').textContent),null,{timeout:10000});
  },
  // Step by step: the autopilot says what comes next, marks it, and waits for “Dalej”; nothing is sent before the click.
  async 'przychodnia ⇄ SOR: krok po kroku z objaśnieniem'({ctx,watch,base}){
    const p=watch(await ctx.newPage(),'krok');await p.goto(base+'/przychodnia-sor?tempo=krok');
    assert.equal(await p.getAttribute('#mStep','aria-pressed'),'true');
    assert.equal(await p.isVisible('#newHypo'),false,'one main button: the case buttons wait under "Więcej"');await p.click('#barMore summary');await p.click('#newHypo');await p.click('#auto');
    await p.waitForSelector('#nNext:not([hidden])',{timeout:20000});
    assert.match(await p.textContent('#nNextText'),/Następny krok: Poradnia: wpis pomiaru z glukometru/);assert.equal(await p.getAttribute('#fGlu','data-next'),'1');assert.equal(await p.isVisible('#fGlu'),true,'the folded forms open when the next step is one of them');
    assert.equal(await p.textContent('#nStep'),'Krok 2 z 7');await p.waitForTimeout(1500);assert.match(await p.textContent('#elist'),/Brak wpisów/,'nothing sent while waiting');
    await p.click('#nNext');await p.waitForFunction(()=>/Glukometr: 48/.test(document.getElementById('elist').textContent),null,{timeout:10000});
    // After glucagon: the crew arrives, records its findings, and decides; each of its steps waits for “Dalej” too.
    for(const [said,then] of [[/ZRM: zespół dojeżdża/,/ZRM na miejscu/],[/ZRM: zapisuje glikemię kontrolną/,/Spełnione kryteria transportu/],[/ZRM: kierownik zespołu decyduje/,/ZRM wiezie pacjenta na SOR/]]){
     await p.waitForFunction(re=>new RegExp(re).test(document.getElementById('nNextText').textContent),said.source,{timeout:20000});
     assert.equal(await p.textContent('#nStep'),'Krok 2 z 7','the crew is stage 2 of 7');await p.click('#nNext');
     await p.waitForFunction(re=>new RegExp(re).test(document.getElementById('nTitle').textContent+' '+document.getElementById('nText').textContent),then.source,{timeout:10000});}
    await p.waitForFunction(()=>/SOR: przyjmuje pacjenta/.test(document.getElementById('nNextText').textContent),null,{timeout:20000});
    assert.equal(await p.locator('#actsE button.next[data-step="arrive"]').count(),1,'the button the show will press is marked');
    await p.click('#nNext');await p.waitForFunction(()=>document.getElementById('nStep').textContent==='Krok 3 z 7'&&/SOR przyjął pacjenta/.test(document.getElementById('nTitle').textContent),null,{timeout:10000});
    await p.click('#mLive');await p.click('#auto');assert.match(await p.textContent('#nLat'),/serwer odpowiada w \d+ ms/);
  },
  // "Krok po kroku" replaced the slide story: the old address opens the dashboards in that mode; the autopilot waits for
  // "Dalej" after each step and a narrator line says which stage the case is in; "Na żywo" lets it run on by itself.
  async 'pokaz krok po kroku: stary adres opowieści, Dalej, potem na żywo'({ctx,watch,base}){
    const desk=await ctx.browser().newContext({viewport:{width:1440,height:900}});
    const p=watch(await desk.newPage(),'krok po kroku');await p.goto(base+'/jak-to-dziala');await p.waitForURL(/\/pulpit\?.*tempo=krok/);await p.click('#showGo');
    assert.equal(await p.getAttribute('#tempoStep','aria-pressed'),'true');assert.equal(await p.isVisible('#narr'),true);
    // 45 s: the first step waits for the windows before it; since 2027-01-01 Sfera's early alarm ("Krok 0") is one more.
    await p.waitForFunction(()=>!document.getElementById('next').hidden&&!document.getElementById('next').disabled,null,{timeout:45000});
    const done=()=>p.locator('#steps li[data-done="1"]').count();const before=await done();const narr=await p.textContent('#narr');
    assert.match(narr,/^Etap \d z 7: /,'the narrator names the stage');
    await p.waitForTimeout(2500);assert.equal(await done(),before,'nothing moves while it waits for Dalej');assert.equal(await p.textContent('#narr'),narr);
    await p.click('#next');await p.waitForFunction(()=>!document.getElementById('next').disabled,null,{timeout:30000});
    await p.click('#tempoLive');assert.equal(await p.isVisible('#narr'),false);assert.equal(await p.isVisible('#next'),false);assert.doesNotMatch(p.url(),/tempo=/);
    await p.waitForFunction(n=>document.querySelectorAll('#steps li[data-done="1"]').length>n,before,{timeout:60000});
    await p.click('#auto');await desk.close();
  },
  // Variants: the picker lists them from the server; alone in the park the crew sees the place (simulated, no GPS) after the
  // alarm, fresh, and the story names no adult nearby.
  async 'pulpity: wariant bez dorosłego i miejsce dla ZRM'({ctx,watch,base}){
    const desk=await ctx.browser().newContext({viewport:{width:1440,height:900}});
    const p=watch(await desk.newPage(),'wariant');await p.goto(base+'/pulpit?rola=zrm');
    await p.waitForFunction(()=>document.querySelectorAll('#variant option').length===18,null,{timeout:15000});
    await p.evaluate(()=>{document.getElementById('opts').open=true;});await p.selectOption('#variant','hypo:alone');await p.click('#newVariant');
    await p.waitForFunction(()=>/Miejsce pacjenta pojawi się po alarmie/.test(document.getElementById('mInfo').textContent),null,{timeout:15000});
    await p.waitForFunction(()=>{const l=document.getElementById('mLoc');return l&&l.dataset.fresh==='1'&&/Park na wzgórzu/.test(l.textContent);},null,{timeout:20000});
    assert.match(await p.textContent('#mLoc'),/symulacja, bez GPS/);assert.match(await p.textContent('#mLoc'),/tylko ZRM i poradnia/);
    await desk.close();
  },
  // Simpler role screens (2026-12-22): one control row (variant, play, tempo) with the rest under "Więcej"; no case = one
  // line instead of a grid of dashes; what is true now in a box; secondary cards folded; play starts the chosen variant.
  async 'pulpity: prosty ekran ról, jeden przycisk odtwarzania'({ctx,watch,base}){
    const desk=await ctx.browser().newContext({viewport:{width:1440,height:900}});
    const p=watch(await desk.newPage(),'prosty pulpit');await p.goto(base+'/pulpit?rola=poradnia');
    await p.waitForFunction(()=>document.querySelectorAll('#variant option').length>5,null,{timeout:15000});
    for(const id of ['#vChips','#auto','#tempoStep'])assert.equal(await p.isVisible(id),true,id+' is in the one control row');
    for(const id of ['#newHypo','#newDka','#newVariant','#pathLink'])assert.equal(await p.isVisible(id),false,id+' waits under "Więcej"');
    await p.click('#opts summary');assert.equal(await p.isVisible('#newVariant'),true,'"Więcej" opens the other choices');
    // Laptop: no monitor frame (grey bezel, glare band, chin); stage chips clip at two lines with no padding below.
    assert.deepEqual(await p.evaluate(()=>{const c=s=>getComputedStyle(document.querySelector(s));return [c('#dK .chin').display,c('#dK .glare').display,c('#dK .lcd').backgroundImage,c('#dK .scr').paddingTop];}),['none','none','none','0px']);
    assert.ok(await p.evaluate(()=>[...document.querySelectorAll('#steps li')].every(li=>getComputedStyle(li).paddingBottom==='0px'&&li.clientHeight<=Math.ceil(2.5*parseFloat(getComputedStyle(li).fontSize))+6)),'two lines per stage chip');
    for(const r of ['dK','dE','dM'])assert.equal(await p.getAttribute('#'+r,'data-empty'),'1',r+' has no case');
    assert.equal(await p.isVisible('#dK .none'),true,'one line instead of empty cards');assert.equal(await p.isVisible('#kG'),false,'no dashes without a case');
    // "Więcej" → a ketoacidosis case: the menu closes, the list follows the case on the screen.
    await p.click('#newDka');assert.equal(await p.evaluate(()=>document.getElementById('opts').open),false,'the menu closes after a choice');
    await p.waitForFunction(()=>/Osoba, 14 lat/.test(document.getElementById('kTitle').textContent),null,{timeout:10000});
    await p.waitForFunction(()=>document.getElementById('variant').value.startsWith('dka:'),null,{timeout:5000});
    assert.equal(await p.getAttribute('#dK','data-empty'),'0');assert.equal(await p.isVisible('#kG'),true);
    assert.ok((await p.textContent('#kSub')).length>10,'what is true now stands under the name');
    assert.equal(await p.evaluate(()=>getComputedStyle(document.getElementById('kSub'),'::before').content),'"Teraz"');
    assert.equal(await p.evaluate(()=>document.getElementById('kMore').open),false,'plan and care network folded');
    assert.match(await p.textContent('#kMoreN'),/rekomendac/,'the folded part says how much is inside');
    await p.click('#tE');assert.equal(await p.evaluate(()=>document.getElementById('eMore').open),false,'SOR: the clinic and crew cards folded');
    assert.equal(await p.isVisible('#eD'),true,'SOR: the decision stays in view');assert.equal(await p.isVisible('#eSumBtn'),true,'SOR: the AI summary stays in view');assert.equal(await p.isVisible('#dE .aiq'),true,'SOR: ask the AI');
    // Another variant chosen: one press of play starts that variant, not the old case.
    const id0=await p.evaluate(()=>fetch('/api/loop',{headers:{'X-GlukoCare-View':'K'}}).then(r=>r.json()).then(j=>j.case.id));
    // Four scenarios up front as buttons; the full list of 18 sits under "Więcej".
    assert.deepEqual(await p.$$eval('#vChips button',b=>b.map(x=>x.dataset.v)),['hypo:wf','hypo:night','hypo:senior','dka:sick']);
    assert.equal(await p.isVisible('#variant'),false,'the long list is not in the control row');
    assert.match(await p.textContent('#vOther'),/^$|Inny: /);
    await p.click('#vChips [data-v="hypo:wf"]');assert.equal(await p.getAttribute('#vChips [data-v="hypo:wf"]','aria-pressed'),'true');assert.equal(await p.getAttribute('#vChips [data-v="dka:sick"]','aria-pressed'),'false');
    await p.click('#auto');
    // Wait for the server's case, not for the SOR screen: the SOR sees the patient only after the crew's steps, which in
    // WebKit on CI can take longer than a fixed wait. Polled from here, because waitForFunction does not wait for a
    // promise (it counts the promise itself as true, so the old wait ended at once and raced the new case in WebKit).
    let id1=id0;
    for(const until=Date.now()+20000;Date.now()<until;await p.waitForTimeout(500)){
      id1=await p.evaluate(()=>fetch('/api/loop',{headers:{'X-GlukoCare-View':'K'}}).then(r=>r.json()).then(j=>j.case?j.case.id:null));
      if(id1&&id1!==id0&&/Osoba, 12 lat/.test(await p.textContent('#kTitle')))break;
    }
    assert.notEqual(id1,id0,'a new case of the chosen variant');assert.match(await p.textContent('#kTitle'),/Osoba, 12 lat/,'the clinic shows the new case');assert.equal(await p.inputValue('#variant'),'hypo:wf');
    await p.click('#auto');await desk.close();
  },
  // Poradnia "Dostosuj": hide, move and widen cards; kept after reload; safety cards locked; reset; the kit card returns on an alert.
  async 'poradnia: tryb Dostosuj, karty bezpieczeństwa stałe'({ctx,watch,base}){
    for(const vp of [{width:1440,height:900},{width:390,height:844}]){
    const desk=await ctx.browser().newContext({viewport:vp});
    const p=watch(await desk.newPage(),'dostosuj '+vp.width);await p.goto(base+'/pulpit?rola=poradnia');await p.waitForSelector('#kCust');
    const order=()=>p.$$eval('#dK .card[data-w]',c=>c.filter(x=>getComputedStyle(x).display!=='none').sort((a,b)=>(+a.style.order)-(+b.style.order)).map(x=>x.dataset.w));
    assert.equal(await p.isVisible('#kCustBar'),false);assert.equal(await p.isVisible('#dK .ctool'),false,'no edit controls until "Dostosuj"');
    await p.click('#kCust');assert.equal(await p.getAttribute('#kCust','aria-pressed'),'true');assert.equal(await p.isVisible('#kCustBar'),true);
    assert.equal(await p.isVisible('#dK [data-w="tir"] [data-act="hide"]'),true,'the grid shows while editing, even without a case');
    for(const w of ['glu','alarm']){assert.match(await p.textContent('#dK [data-w="'+w+'"] .ctool'),/stała karta/);assert.equal(await p.$$eval('#dK [data-w="'+w+'"] .ctool button',b=>b.length),0,w+' cannot be hidden or moved');}
    assert.equal(await p.$('#dK [data-w="msgs"] [data-act="hide"]'),null,'SOR messages cannot be hidden');
    await p.click('#dK [data-w="tir"] [data-act="hide"]');await p.click('#dK [data-w="kit"] [data-act="hide"]');
    await p.click('#dK [data-w="chart"] [data-act="down"]');await p.click('#dK [data-w="chart"] [data-act="wide"]');
    assert.equal(await p.getAttribute('#dK [data-w="tir"]','data-hid'),'1');
    await p.click('#kCust');assert.equal(await p.isVisible('#dK [data-w="tir"]'),false,'a hidden card is gone outside edit mode');
    await p.reload();await p.waitForSelector('#kCust');
    // The second screen size shares the server with the first one's case: the kit card's expiry alert then keeps it in view.
    const live=await p.evaluate(()=>fetch('/api/loop',{headers:{'X-GlukoCare-View':'K'}}).then(r=>r.json()).then(j=>!!j.case));
    if(live)await p.waitForFunction(()=>document.getElementById('dK').dataset.empty==='0',null,{timeout:10000});
    assert.deepEqual(await order(),live?['glu','alarm','kit','msgs','chart','more']:['glu','alarm','msgs','chart','more'],'order and hidden cards kept after reload; safety cards first');
    assert.equal(await p.evaluate(()=>document.querySelector('#dK [data-w="chart"]').classList.contains('wide')),true);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no sideways scroll');
    // A case: the fictional stock always has one item out of date, so the hidden kit card comes back by itself.
    await p.click('#opts summary');await p.click('#newHypo');await p.waitForFunction(()=>document.getElementById('dK').dataset.empty==='0',null,{timeout:10000});
    await p.waitForFunction(()=>/przeterminowany/.test(document.getElementById('kR').textContent),null,{timeout:10000});
    assert.equal(await p.isVisible('#kR'),true,'the hidden kit card returns on an expiry alert');assert.equal(await p.isVisible('#kT'),false,'other hidden cards stay hidden');
    assert.equal(await p.isVisible('#kG'),true);assert.equal(await p.isVisible('#kD'),true);
    await p.click('#kCust');await p.click('#kReset');await p.click('#kCust');
    assert.deepEqual(await order(),['glu','alarm','tir','kit','chart','msgs','more'],'"Przywróć domyślny" brings back the default layout');
    assert.equal(await p.evaluate(()=>localStorage.getItem('glukocare.pulpit.poradnia.uklad')),null);
    // A broken saved layout falls back to the default, and a saved "hidden alarm" is ignored.
    await p.evaluate(()=>localStorage.setItem('glukocare.pulpit.poradnia.uklad','{"order":["x","more"],"hidden":["alarm","glu","msgs"],"wide":7}'));await p.reload();await p.waitForSelector('#kCust');
    assert.deepEqual(await p.$$eval('#dK [data-hid]',c=>c.length),0,'safety cards and SOR messages never hidden');
    await p.evaluate(()=>localStorage.setItem('glukocare.pulpit.poradnia.uklad','{oops'));await p.reload();await p.waitForSelector('#kCust');
    assert.equal(await p.isVisible('#kG'),true);
    await desk.close();}
  },
  // The parent's phone screen: the alert first; calculators and help nearby folded; the demo room below the alert.
  async 'telefon rodzica: najpierw alert, narzędzia zwinięte'({ctx,watch,base}){
    // The parent's phone is the mock-up's parent phone (2026-12-29, one look): its own screen first, the old alert card hidden.
    const a=watch(await ctx.newPage(),'rodzic');await a.goto(base+'/?widok=opiekun');await a.waitForSelector('#famPhone:not([hidden])');
    assert.equal(await a.isVisible('#statusCard'),false,'one parent phone: no second alert card');assert.equal(await a.isVisible('#primary'),false,'no button before an alarm');
    assert.equal(await a.evaluate(()=>document.getElementById('toolsBox').open),false,'tools folded for the parent');
    assert.equal(await a.isVisible('#calcCard'),false);assert.equal(await a.isVisible('#chatCard'),true,'messages stay in view');
    assert.ok(await a.evaluate(()=>!!(document.getElementById('famPhone').compareDocumentPosition(document.getElementById('roomCard'))&Node.DOCUMENT_POSITION_FOLLOWING)),'the parent\'s phone comes before the demo room');
    assert.equal(await a.locator('#aiAsk').count(),0,'no AI button in the phone app (2026-12-25)');await a.click('#toolsBox summary');assert.equal(await a.isVisible('#calcCard'),true,'one tap opens the tools');
    // The role bar: six tabs (with Rodzic) in two rows of three on the phone, none clipped, each one row of text, the same height.
    const tabs=await a.evaluate(()=>[...document.querySelectorAll('.tabs a')].map(x=>{const r=x.getBoundingClientRect();return {top:Math.round(r.top),h:Math.round(r.height),lines:Math.round(r.height/parseFloat(getComputedStyle(x).lineHeight||'16'))}}));
    assert.equal(tabs.length,6,'six tabs');assert.equal(new Set(tabs.map(t=>t.top)).size,2,'two even rows of three tabs on the phone');assert.equal(new Set(tabs.map(t=>t.h)).size,1,'the same height');
    assert.ok(await a.evaluate(()=>[...document.querySelectorAll('.tabs a')].every(x=>x.scrollWidth<=x.clientWidth+1&&x.getClientRects().length===1)),'no tab label overflows');
    // The patient's ready scenarios: the one that runs is marked.
    {const pt=watch(await ctx.newPage(),'scenariusz');await pt.goto(base+'/');await pt.waitForSelector('#goQuick:not([disabled])');await pt.click('#goDesk');
     await pt.waitForFunction(()=>document.getElementById('goDesk').getAttribute('aria-pressed')==='true',null,{timeout:10000});
     assert.equal(await pt.getAttribute('#goQuick','aria-pressed'),'false','only the running scenario is marked');await pt.close();}
    for(const [w,open] of [['dyzur',true],['',false]])
     {const d=watch(await ctx.newPage(),'widok '+w);await d.goto(base+'/'+(w?'?widok='+w:''));await d.waitForSelector(READY);
      assert.equal(await d.evaluate(()=>document.getElementById('toolsBox').open),open,(w||'pacjent')+(open?': tools open (the desk prepares the ZRM hand-over there)':': tools folded'));
      if(!w){assert.ok(await d.evaluate(()=>!!(document.getElementById('statusCard').compareDocumentPosition(document.getElementById('roomCard'))&Node.DOCUMENT_POSITION_FOLLOWING)),'patient: the alert before the demo room');
       assert.equal(await d.isVisible('#roomCodeInput'),false,'patient: joining a room waits under its line');assert.equal(await d.isVisible('#goSensor'),false,'patient: four scenarios in view, the rest folded');}
      await d.close();}
    await a.close();
  },
  // The desktop dashboards: four roles on one case, each with its own view; the crew and the child only read.
  async 'pulpity: poradnia, SOR, ZRM i pacjent na jednej sprawie'({ctx,watch,base}){
    const desk=await ctx.browser().newContext({viewport:{width:1440,height:900}});
    const p=watch(await desk.newPage(),'pulpity');await p.goto(base+'/pulpit?rola=zrm');
    assert.equal(await p.getAttribute('#tM','aria-selected'),'true');assert.equal(await p.textContent('#mTitle'),'Brak zgłoszenia');
    await p.evaluate(()=>{document.getElementById('opts').open=true;});await p.click('#newHypo');await p.waitForFunction(()=>/Osoba, 12 lat/.test(document.getElementById('kTitle').textContent),null,{timeout:10000});
    // Before the sensor sees the low: the crew has nothing; the child sees a calm screen.
    await p.waitForFunction(()=>/hipoglikemia/i.test(document.getElementById('kD').textContent),null,{timeout:30000});
    await p.waitForFunction(()=>document.getElementById('mS').textContent==='w drodze',null,{timeout:10000});
    assert.equal(await p.textContent('#mP'),'Szkoła');assert.match(await p.textContent('#mR'),/zespołu|Zespół/i);assert.match(await p.textContent('#mRs'),/przeterminowany/);
    assert.equal(await p.locator('#mMove .veh').count(),1,'the ambulance is on the map');assert.equal(await p.locator('#mMap .mart').count(),1,'the night map is under the markers');assert.match(await p.textContent('#mSub'),/dyspozytor/,'the subtitle says what is true now');assert.equal(await p.textContent('#aM button'),'Zespół na miejscu','the crew records its own steps');assert.match(await p.textContent('#mCr'),/glikemia kontrolna, świadomość \(AVPU\)/,'what the crew will assess');
    await p.click('#tC');assert.equal(await p.textContent('#cTitle'),'Alarm przekazany');
    // Both values read in one go: two separate reads could straddle a new reading (seen on CI: 51 and 41).
    const [reader,child]=await p.evaluate(()=>[document.getElementById('rdV').textContent,document.getElementById('cG').textContent]);assert.equal(reader,child,'the reader shows the same value as the child view');assert.equal(await p.locator('#dC button').count(),0,'the child has no buttons');
    // The school example: the case is with the ambulance; the school's expired kit is flagged, the nearest valid one is offered.
    await p.click('#tS');assert.equal(await p.getAttribute('#xn3','data-s'),'now','the case is with the ambulance');assert.equal(await p.textContent('#xv3'),'w drodze');
    // The default variant (after PE) says the carer gave the child's own kit: the tile must not show the school's expired kit.
    assert.equal(await p.textContent('#xv2'),'podany');assert.match(await p.textContent('#xs2'),/opiekun podał zestaw dziecka/);assert.equal(await p.getAttribute('#xn1','data-s'),'done');
    assert.equal(await p.locator('#xPipe .pn').count(),7,'seven stations, as on the landing page');assert.equal(await p.isVisible('#sFlow'),false,'details stay folded');
    assert.equal(await p.locator('#xC .comet').count(),0,'with "reduce motion" the decorative light pulse into the current card stays off');assert.match(await p.textContent('#xLinks'),/dyspozytor poza systemem/);
    await p.click('#tE');assert.equal(await p.locator('#aE button').count(),0,'the SOR waits for the crew\'s decision');assert.match(await p.textContent('#eZ'),/Karta zespołu przyjdzie/);
    await p.click('#tS');assert.match(await p.textContent('#sCore'),/alarm: hipoglikemia/);assert.equal(await p.getAttribute('#fs_sensor','data-on'),'1');assert.equal(await p.getAttribute('#fo_M','data-on'),'1');
    await p.click('#auto');
    // 150 s: the whole case with every window read to the end, Sfera's early alarm window included (2027-01-01).
    await p.waitForFunction(()=>/Pętla zamknięta/.test(document.getElementById('lead').textContent),null,{timeout:150000});
    assert.equal(await p.locator('#steps li[data-done="1"]').count(),7);assert.ok(await p.locator('#sNet .ed[data-s="ok"]').count()>=4,'the network graph shows confirmed links');
    assert.match(await p.textContent('#sHist'),/Nadzór|zamkn/);
    // After glucagon: the crew's findings met the transport criterion (vomiting), the SOR's met none; people decided both.
    await p.click('#tM');assert.match(await p.textContent('#mCr'),/Spełnione kryteria transportu \(1\).*Decyzja zespołu: transport na SOR/s);assert.equal(await p.locator('#mCr .crit li[data-met="1"]').count(),1);
    await p.click('#tE');assert.match(await p.textContent('#eD'),/Żadne kryterium przyjęcia.*Decyzja lekarza: wypis do domu po obserwacji/s);assert.match(await p.textContent('#eZ'),/Decyzja zespołu: transport na SOR/);
    await p.click('#tK');assert.match(await p.textContent('#kRecs'),/lekcja WF/,'the plan asks to go over the days with PE');
    await p.click('#tK');assert.equal(await p.textContent('#kGl'),'Ostatni odczyt z epizodu','after discharge the last value is not shown as today\'s');assert.doesNotMatch(await p.textContent('#kGs'),/świeży/);assert.doesNotMatch(await p.textContent('#kSub'),/w drodze/);
    await p.click('#tC');assert.equal(await p.textContent('#cTitle'),'Jesteś w domu');assert.equal(await p.textContent('#rdS'),'zapis z epizodu');assert.match(await p.textContent('#cU'),/zapis z epizodu/,'an episode reading is not shown as today\'s');
    await p.click('#tS');for(const i of [2,3,4,5])assert.equal(await p.getAttribute('#xn'+i,'data-s'),'done','card '+(i+1)+' done at the end');assert.equal(await p.textContent('#xv2'),'podany');assert.equal(await p.textContent('#xv3'),'na SOR');assert.equal(await p.textContent('#xv4'),'wypis');assert.match(await p.textContent('#xv5'),/^plan w\. \d+$/);
    await p.click('#tS');await p.click('#sMore summary');await p.waitForTimeout(400);assert.ok(await p.evaluate(()=>{const c=document.getElementById('chaos'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=40)if(d[i])n++;return n;})>1000,'the chaos-to-system picture is drawn');
    await p.click('#tE');assert.match(await p.textContent('#eC'),/poziom 3/);assert.equal(await p.locator('#eCr .crit li').count(),3);
    // The SOR summary: no key on the test server, so the template; the card keeps its size when the text arrives.
    await p.evaluate(()=>{document.getElementById('eMore').open=true;});const hgt=()=>p.evaluate(()=>document.getElementById('eSum').offsetHeight);const box0=await hgt();
    await p.click('#eSumBtn');await p.waitForFunction(()=>document.getElementById('eSumSrc').textContent==='szablon, bez AI',null,{timeout:10000});
    const sum=await p.textContent('#eSumTxt');assert.match(sum,/^Osoba, 12 lat\./);assert.match(sum,/Trend przed rozpoznaniem: .*mg\/dl/);assert.match(sum,/Glukagon podany przez opiekuna przed przyjazdem ZRM/);
    assert.match(sum,/To nie jest dowód udzielenia pomocy/);assert.doesNotMatch(sum,/cukier|cukru|dawk/i);
    assert.match(await p.textContent('#eSumNote'),/Brak klucza AI.*Dane fikcyjne/);
    assert.equal(await hgt(),box0,'the summary card does not change size (layout height, without the entry animation)');
    await desk.close();
  },
  // The hosted copy: the autopilot drives both systems through the whole loop in the page's own server.
  async 'wersja hostowana (Pages): przychodnia ⇄ SOR, cały przebieg'({ctx,watch}){
    const base=hosted();
    const desk=await ctx.browser().newContext({viewport:{width:1440,height:900}});
    const p=watch(await desk.newPage(),'przychodnia-sor');await p.addInitScript(()=>{window.__scrolls=0;addEventListener('scroll',()=>window.__scrolls++);});await p.goto(base+'/');
    await p.click('#navMore summary');await p.click('#navTech');await p.waitForURL(/przychodnia-sor\.html$/);
    await p.click('#auto');
    // In real time the show holds each stage explanation until it can be read (lib/read-time.mjs), so the run is longer.
    await p.waitForFunction(()=>/Pętla zamknięta/.test(document.getElementById('who').textContent),null,{timeout:240000});
    assert.match(await p.textContent('#log'),/Nadzór przekazał zadanie „Informacja dla POZ”/,'the autopilot shows an escalation');
    assert.match(await p.textContent('#sDet'),/Rozpoznanie systemu/,'the run starts from the sensor detection');
    assert.match(await p.textContent('#rNear'),/Glukagon na miejscu \(Szkoła\) jest przeterminowany\. Najbliższy ważny glukagon: glukagon w torbie zespołu/,'the expired school kit is never offered');
    assert.equal(await p.locator('#rList li[data-s="expired"]').count(),1);assert.equal(await p.evaluate(()=>window.__scrolls),0,'the page never scrolled by itself');assert.equal(await p.locator('#mPlaces > g').count(),19);
    assert.equal(await p.getAttribute('#hero [data-n="home"]','data-on'),'1','the illustration ends at home');assert.match(await p.textContent('#hpVal'),/^\d+$/);
    assert.equal(await p.locator('.ms li[data-done="1"]').count(),7,'all seven milestones, from the sensor detection to the closed loop');
    assert.match(await p.textContent('#elist'),/Glukometr: 48 mg\/dl.*Pomiar bieżący/s,'the autopilot confirms the alarm with a glucometer');assert.match(await p.textContent('#elist'),/5,4 WW · 2,4 WBT/);
    assert.equal(await p.textContent('#nStep'),'Krok 7 z 7');assert.match(await p.textContent('#nClock'),/od początku sprawy/);
    await desk.close();
  },
  async 'glukagon w mieście (Pages, telefon): najbliższy ważny i otwarty zestaw'({ctx,watch}){
    const base=hosted();
    const phone=await ctx.browser().newContext({viewport:{width:390,height:844},hasTouch:true});
    const p=watch(await phone.newPage(),'glukagon.html');await p.goto(base+'/glukagon.html?miejsce=peron&pora=wieczor');
    assert.match(await p.textContent('#best'),/Apteka przy alei/);assert.match(await p.textContent('#skipped'),/Stacja SKM.*przeterminowany/,'the expired kit 40 m away is skipped with its reason');
    assert.match(await p.textContent('#steps li'),/^Zadzwoń pod 112/);assert.equal(await p.getAttribute('[data-time="wieczor"]','aria-pressed'),'true');
    await p.tap('[data-spot="boisko"]');await p.tap('[data-time="noc"]');
    assert.match(await p.textContent('#skipped'),/Szkoła: portiernia.*zamknięte o tej porze/,'the school lodge is closed at night');
    assert.equal(await p.locator('.pt[data-s="near"]').count(),1,'one kit marked on the map');
    // The map is wider than a phone and scrolls sideways inside its own frame; tap inside the visible part.
    await p.locator('#mapWrap').scrollIntoViewIfNeeded();const box=await p.locator('#mapWrap').boundingBox();await p.touchscreen.tap(box.x+box.width*0.2,box.y+box.height*0.72);
    assert.match(await p.textContent('#where'),/Wybrane miejsce na schemacie/);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no sideways scroll on a phone');
    assert.equal(await p.getAttribute('#navCity','href'),'glukagon.html');
    await phone.close();
  },
  async 'serwis Glukagon w mieście (Pages, telefon): podgląd planu, planer, zestaw, powrót do GlukoCare'({ctx,watch}){
    const base=hosted();
    const phone=await ctx.browser().newContext({viewport:{width:390,height:844},hasTouch:true});
    const p=watch(await phone.newPage(),'miasto/');await p.goto(base+'/miasto/');
    assert.equal(await p.isVisible('.figs[data-n="30"]'),true);assert.equal(await p.isVisible('.figs[data-n="60"]'),false);
    await p.tap('.seg button[data-n="60"]');
    assert.equal(await p.isVisible('.figs[data-n="60"]'),true,'60 kits: its figures show');assert.equal(await p.locator('#planMap .kits[data-n="60"] circle').first().isVisible(),true);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no sideways scroll on a phone');
    const hdr=await p.locator('.gwm').boundingBox();assert.ok(hdr.height<120,'the site header stays small on a phone');
    await p.tap('#gwPlan');await p.waitForURL(/\/miasto\/planer\.html$/);
    await p.waitForFunction(()=>/\d/.test(document.getElementById('kpis').textContent));
    assert.equal(await p.getAttribute('#gwPlan','aria-current'),'page');assert.equal(await p.locator('.gcn').count(),0,'no GlukoCare bar on the site');
    assert.equal(await p.getAttribute('#toCity','href'),'zestaw.html');
    await p.tap('#gwKit');await p.waitForURL(/\/miasto\/zestaw\.html$/);
    assert.match(await p.textContent('#steps li'),/^Zadzwoń pod 112/);
    assert.equal(await p.getAttribute('#gwApp','href'),'../');
    await phone.close();
  },
  async 'ścieżka krok po kroku (Pages, telefon): wariant, przejęcia, inny wybór, zablokowany wypis'({ctx,watch}){
    const base=hosted();
    const phone=await ctx.browser().newContext({viewport:{width:390,height:844},hasTouch:true});
    const p=watch(await phone.newPage(),'sciezka.html');await p.goto(base+'/sciezka.html?wariant=brak-kontaktu-rodzina');
    assert.match(await p.textContent('#disclaimer'),/nie jest porada medyczna/);assert.equal(await p.inputValue('#pick'),'p:brak-kontaktu-rodzina');
    assert.match(await p.textContent('#title'),/nie reaguje/);assert.match(await p.textContent('#status'),/Prowadzi: Osoba przy dziecku/);
    const top=await p.evaluate(()=>document.getElementById('stepCard').getBoundingClientRect().top);assert.ok(top<844*0.75,'the step is on the first screen of a phone ('+top+')');
    for(let i=0;i<8;i++)await p.tap('#next');
    assert.match(await p.textContent('#title'),/Przekazanie pacjenta: ZRM → SOR/);assert.match(await p.textContent('#status'),/Prowadzi: ZRM/,'the crew leads until the SOR confirms');
    await p.tap('#next');assert.match(await p.textContent('#status'),/Prowadzi: SOR/);assert.match(await p.textContent('#run'),/Przejęcie: ZRM → SOR \(potwierdzone\)/);
    await p.tap('#next');await p.tap('#next');
    assert.match(await p.textContent('#title'),/SOR: decyzja lekarza/);
    assert.equal(await p.isDisabled('[data-k="wypis"]'),true,'discharge is shown but blocked');assert.match(await p.textContent('[data-k="wypis"]'),/Niemożliwe: .*nie ma komu przekazać/);
    await p.tap('#next');assert.match(await p.textContent('#title'),/uzgadnia przyjęcie z oddziałem/);
    await p.tap('#next');assert.match(await p.textContent('#title'),/Oddział diabetologii dziecięcej/);
    assert.equal(await p.isDisabled('[data-k="wypis"]'),true,'the ward cannot discharge to nobody either');assert.equal(await p.isVisible('[data-k="brak-rodziny"]'),true);
    await p.tap('#next');
    assert.match(await p.textContent('#endBox'),/Sprawa otwarta/);assert.match(await p.textContent('#run'),/SOR → Diabetologia dziecięca/);assert.doesNotMatch(await p.textContent('#run'),/Wypis ze szpitala/,'no discharge on the way');
    await p.tap('#restart');await p.tap('[data-k="oddycha"]');assert.equal(await p.inputValue('#pick'),'p:brak-kontaktu-rodzina','the same choice keeps the variant');
    await p.tap('[data-k="ok"]');await p.tap('[data-k="po-terminie"]');
    assert.equal(await p.inputValue('#pick'),'own','another choice starts a branch of its own');
    assert.match(await p.textContent('#title'),/po terminie/);await p.tap('[data-k="szukamy"]');assert.match(await p.textContent('#run'),/↩ powrót/);
    assert.equal(await p.getAttribute('#go a','href'),'glukagon.html','the city kit step opens the map');
    await p.tap('[data-scen="dka"]');await p.selectOption('#pick','p:kwasica-oddzial');for(let i=0;i<3;i++)await p.tap('#next');
    assert.equal(await p.isDisabled('[data-k="wypis"]'),true);assert.match(await p.textContent('[data-k="wypis"]'),/kwasica ketonowa wymaga leczenia dożylnego/);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no sideways scroll on a phone');
    assert.equal(await p.getAttribute('#navPath','href'),'sciezka.html');
    await phone.close();
  },
  async 'wersja hostowana (Pages): pulpity ze strony głównej'({ctx,watch}){
    const base=hosted();
    const desk=await ctx.browser().newContext({viewport:{width:1440,height:900}});
    const p=watch(await desk.newPage(),'pulpit.html');await p.addInitScript(()=>{window.__scrolls=0;addEventListener('scroll',()=>window.__scrolls++);});await p.goto(base+'/');
    assert.equal(await p.getAttribute('#navShow','href'),'makieta.html');await p.goto(base+'/pulpit.html');assert.equal(await p.getAttribute('#tS','aria-selected'),'true','the centre opens first');
    await p.evaluate(()=>{document.getElementById('opts').open=true;});await p.click('#newDka');await p.waitForFunction(()=>/Osoba, 14 lat/.test(document.getElementById('sTitle').textContent),null,{timeout:15000});
    await p.click('#tM');await p.waitForFunction(()=>!document.getElementById('mBan').hidden,null,{timeout:10000});
    assert.match(await p.textContent('#mBan'),/ZRM nie jedzie: rodzice/,'no ambulance in the DKA case');
    assert.equal(await p.getAttribute('#navStart','href'),'./');assert.equal(await p.getAttribute('#navTech','href'),'przychodnia-sor.html');assert.equal(await p.getAttribute('#navPhone','href'),'telefon.html');
    await p.waitForTimeout(3000);assert.equal(await p.evaluate(()=>window.__scrolls),0,'the page never scrolled by itself');
    // After the scroll check: clicking the summary button scrolls it into view, which is the test's own scroll.
    await p.click('#tE');await p.waitForFunction(()=>!document.getElementById('eSumBtn').disabled,null,{timeout:10000});await p.evaluate(()=>{document.getElementById('eMore').open=true;});await p.click('#eSumBtn');
    await p.waitForFunction(()=>document.getElementById('eSumSrc').textContent==='szablon, bez AI',null,{timeout:10000});
    assert.match(await p.textContent('#eSumTxt'),/^Osoba, 14 lat\..*SOR nie ma danych z czujnika/s,'on Pages, without a key, the template; no card yet, no sensor values');
    await desk.close();
  },
  async 'wersja hostowana (Pages): strona startowa prowadzi do pulpitów'({ctx,watch}){
    const base=hosted();
    const desk=await ctx.browser().newContext({viewport:{width:1440,height:900}});
    // The address in every e-mail opens the landing page; old links (start.html, the phone app by #hash) still work.
    const p=watch(await desk.newPage(),'index.html');await p.goto(base+'/start.html');await p.waitForURL(base+'/');
    const old=watch(await desk.newPage(),'stary link');await old.goto(base+'/#opiekun');await old.waitForURL(/telefon\.html#opiekun$/);await old.waitForSelector(READY);await old.close();
    await p.goto(base+'/jak-to-dziala.html');await p.waitForURL(/pulpit\.html\?.*tempo=krok/);
    await p.goto(base+'/');assert.match(await p.locator('h1').first().textContent(),/Nowa era\s*szybkiej pomocy\./);
    await p.waitForTimeout(1500);
    // With WebGL the Three.js scene draws the devices; without it the HTML devices turn instead. The film band sits
    // above the opening (2026-12-26), so the scroll is counted from the opening's own top.
    const gl=await p.evaluate(()=>!!(window.__landing&&window.__landing.gl));
    if(gl){assert.equal(await p.evaluate(()=>getComputedStyle(document.getElementById('gl')).display),'block');
      await p.evaluate(()=>{const t=document.getElementById('top');scrollTo(0,t.offsetTop+t.offsetHeight*.42);});await p.waitForFunction(()=>window.__landing.state.phase>=2,null,{timeout:15000});
      assert.match(await p.textContent('#chap li.on'),/Poradnia widzi to samo|SOR dostaje/,'the caption follows the one case state');
      await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(800);}
    else assert.ok(await p.evaluate(()=>getComputedStyle(document.querySelector('.rig')).transform!=='none'),'the HTML devices turn');
    const W=await p.evaluate(()=>{const t=document.getElementById('czas');scrollTo(0,t.offsetTop+(t.offsetHeight-innerHeight)*.5);return 0;});
    await p.waitForFunction(()=>document.getElementById('clock').textContent!=='0:00',null,{timeout:10000});
    assert.match(await p.textContent('#steps li.on b'),/min/,'the watch lights the step it has reached');
    await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(600);
    // Pokaz (2027-01-01): Start leads to the three devices; nothing plays before "Zacznij pokaz"; "Pulpity i integracje"
    // below them opens the dashboards, which wait for their own button as before.
    await p.click('#enter');await p.waitForURL(/makieta\.html$/);
    assert.equal((await p.textContent('#play')).trim(),'▶ Zacznij pokaz');assert.equal(await p.getAttribute('#navShow','aria-current'),'page');
    await p.click('#deep-flow');await p.waitForURL(/pulpit\.html\?start=1$/);
    // Owner 2026-12-31: "Pokaz" does not start by itself; a clear "Zacznij pokaz" waits for the person.
    await p.waitForSelector('#showIntro:not([hidden]) #showGo');await p.waitForTimeout(2000);
    assert.equal(await p.getAttribute('#auto','data-on'),'0','the show waits for "Zacznij pokaz"');assert.equal(await p.locator('#steps li[data-done="1"]').count(),0,'no stage played before the button');
    const go=await p.evaluate(()=>{const b=document.getElementById('showGo').getBoundingClientRect(),cs=getComputedStyle(document.getElementById('showGo'));return {top:b.top,bottom:b.bottom,h:b.height,w:b.width,vh:innerHeight,bg:cs.backgroundColor,c:cs.color,txt:document.getElementById('showGo').textContent};});
    assert.match(go.txt,/Zacznij pokaz/);assert.ok(go.h>=48&&go.w>=160&&go.top>=0&&go.bottom<=go.vh,'"Zacznij pokaz" is big and in view without scrolling: '+JSON.stringify(go));
    await p.click('#showGo');await p.waitForSelector('#showIntro[hidden]',{state:'attached'});
    await p.waitForFunction(()=>document.getElementById('auto').dataset.on==='1',null,{timeout:15000});
    await p.waitForFunction(()=>document.querySelectorAll('#steps li[data-done="1"]').length>=1,null,{timeout:30000});
    assert.equal(await p.getAttribute('#navStart','href'),'./','the dashboards lead back');
    await p.goto(base+'/');await p.click('a[href="pulpit.html?rola=zrm&start=1"]');await p.waitForURL(/rola=zrm/);
    assert.equal(await p.getAttribute('#tM','aria-selected'),'true','the crew card opens the ZRM dashboard');
    await desk.close();
  },
  // The mock-up sign-in: a level, then a person or device, then that role's own view. Phone: the page is the phone.
  async 'logowanie (makieta): poziom → osoba → własny widok'({ctx,watch,base}){
    const p=watch(await ctx.newPage(),'logowanie');await p.goto(base+'/logowanie');
    assert.equal(await p.isVisible('#lv-sor'),true);assert.equal(await p.isVisible('#det-sor'),false);
    // Google and e-mail: a look only. Nothing leaves the page, the address is cleared, the levels stay the way in.
    const sent=[];p.on('request',r=>{if(!r.url().startsWith(base))sent.push(r.url());});
    await p.click('#authGoogle');assert.match(await p.textContent('#authMsg'),/Makieta: logowanie przez Google nie działa/);
    await p.fill('#authEmail','lekarz@przyklad.pl');await p.press('#authEmail','Enter');assert.equal(await p.inputValue('#authEmail'),'');assert.match(await p.textContent('#authMsg'),/Adresu nie zapisano/);
    await p.click('#authSignup');assert.match(await p.textContent('#authMsg'),/zakładanie kont/);
    assert.deepEqual(sent,[],'nothing sent outside');assert.ok(!/lekarz@/.test(p.url()));
    await p.click('#lv-opiekunowie');assert.equal(await p.isVisible('#levels'),false);assert.equal(await p.isVisible('#authAlt'),false,'Google and e-mail hide once a level is chosen');assert.match(p.url(),/poziom=opiekunowie/);
    await p.click('#en-opiekunowie-b');assert.equal(await p.getAttribute('#en-opiekunowie-b','aria-checked'),'true');assert.equal(await p.getAttribute('#en-opiekunowie-a','aria-checked'),'false');
    assert.equal(await p.textContent('#det-opiekunowie .go'),'Zaloguj jako: Opiekun B (zastępczy)');
    await p.click('#det-opiekunowie .back');assert.equal(await p.isVisible('#levels'),true);assert.ok(!/poziom=/.test(p.url()));
    // The band says it has no real GPS before anyone signs in with it.
    await p.goto(base+'/logowanie?poziom=pacjent');assert.equal(await p.isVisible('#det-pacjent'),true,'?poziom= opens the level');
    assert.equal(await p.isVisible('#det-pacjent .note'),false);await p.click('#en-pacjent-opaska');assert.match(await p.textContent('#det-pacjent .note'),/Bez rzeczywistego GPS/);
    await p.click('#en-pacjent-telefon');await p.click('#det-pacjent .go');await p.waitForURL(/\/\?widok=pacjent$/);await p.waitForSelector(READY);
    const d=await ctx.browser().newContext({viewport:{width:1440,height:900}});const q=watch(await d.newPage(),'logowanie laptop');
    await q.goto(base+'/logowanie');await q.click('#lv-sor');assert.equal(await q.getAttribute('#mp-sor','class'),'on','the map beside the phone marks the level');
    await q.click('#det-sor .go');await q.waitForURL(/\/pulpit\?rola=sor$/);assert.equal(await q.getAttribute('#tE','aria-selected'),'true','SOR lands on its dashboard');
    await q.goto(base+'/start');await q.click('#navLogin');await q.waitForURL(/\/logowanie$/);
    await d.close();
  },
  // The top bar (lib/site-nav.mjs, 2026-12-22): on a phone only the logo, the page's own button and "Menu" stay in the bar,
  // nothing overlaps or is cut; the menu holds every page, closes on Escape (focus back on "Menu") and on a click outside.
  async 'górny pasek: menu na telefonie i laptopie, bez nakładania'({ctx,watch,base}){
    const bar=async(p,where)=>{const r=await p.evaluate(()=>{const w=innerWidth,boxes=[];
      for(const el of document.querySelector('.gcn-in').children){const cs=getComputedStyle(el);if(cs.display==='none'||el.classList.contains('gcn-sp'))continue;
        const b=el.getBoundingClientRect();if(!b.width)continue;boxes.push({n:el.id||el.className,l:b.left,r:b.right,clip:el.scrollWidth>el.clientWidth+1&&el.tagName!=='DETAILS'});}
      const s=document.querySelector('#navMore summary').getBoundingClientRect();return {w,boxes,tap:s.height,sumW:s.width};});
      for(const b of r.boxes){assert.ok(b.l>=0&&b.r<=r.w+0.5,where+': '+b.n+' inside the screen');assert.ok(!b.clip,where+': '+b.n+' text not cut');}
      for(let i=1;i<r.boxes.length;i++)assert.ok(r.boxes[i].l>=r.boxes[i-1].r-0.5,where+': '+r.boxes[i-1].n+' and '+r.boxes[i].n+' do not overlap');
      assert.ok(r.tap>=44,where+': "Menu" is a full tap target');return r;};
    for(const width of [320,390]){
      const c=await ctx.browser().newContext({viewport:{width,height:740},hasTouch:true});const p=watch(await c.newPage(),'pasek '+width);
      for(const u of ['/start','/pulpit','/','/sciezka','/logowanie'])
        {await p.goto(base+u);await bar(p,u+' @'+width);}
      await p.goto(base+'/start');
      for(const id of ['#navHome','#navShow','#navPhone','#navLogin'])assert.equal(await p.isVisible(id),false,id+' moves into the menu on a phone');
      assert.equal(await p.isVisible('#navEnter'),true,'the main button stays in the bar');
      await p.click('#navMore summary');assert.equal(await p.isVisible('#navTech'),true);
      assert.equal(await p.locator('.gcn-mob a',{hasText:'Zaloguj'}).isVisible(),true,'Zaloguj is in the phone menu');
      assert.equal(await p.locator('.gcn-mob a[aria-current="page"] b').textContent(),'Start','the menu marks the page');
      const box=await p.locator('.gcn-menu').boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width&&box.y+box.height<=740+1,'the menu fits the screen');
      await p.keyboard.press('Escape');assert.equal(await p.isVisible('#navTech'),false,'Escape closes the menu');
      assert.equal(await p.evaluate(()=>document.activeElement===document.querySelector('#navMore summary')),true,'focus goes back to "Menu"');
      // "Outside" is the strip left of the menu: the phone menu now reaches almost to the bottom of the screen (four
      // groups, 2026-12-26), so the old fixed point low on the screen landed on one of its links.
      await p.click('#navMore summary');{const mb=await p.locator('.gcn-menu').boundingBox();
        assert.ok(mb.x>=6,'the phone menu leaves a strip at the left edge');
        const x=mb.x/2,y=mb.y+mb.height/2;assert.equal(await p.evaluate(([x,y])=>!document.elementFromPoint(x,y).closest('.gcn-menu,a,button,summary'),[x,y]),true,'the point is outside the menu and on no control');
        await p.mouse.click(x,y);}
      assert.equal(await p.isVisible('#navTech'),false,'a click outside closes it');
      await p.click('#navMore summary');await p.locator('.gcn-mob a',{hasText:'Zaloguj'}).click();await p.waitForURL(/\/logowanie$/);
      assert.equal(await p.getAttribute('#navMore','open'),null,'the menu is closed on the new page');
      await c.close();
    }
    const d=await ctx.browser().newContext({viewport:{width:1366,height:800}});const q=watch(await d.newPage(),'pasek laptop');
    for(const u of ['/start','/pulpit','/przychodnia-sor'])await (async()=>{await q.goto(base+u);await bar(q,u+' laptop');})();
    await q.goto(base+'/start');
    for(const id of ['#navHome','#navShow','#navPhone','#navLogin','#navEnter'])assert.equal(await q.isVisible(id),true,id+' in the bar on a laptop');
    await q.keyboard.press('Tab');for(let i=0;i<8&&!(await q.evaluate(()=>document.activeElement?.matches('#navMore summary')));i++)await q.keyboard.press('Tab');
    await q.keyboard.press('Enter');assert.equal(await q.isVisible('#navGdansk'),true,'the menu opens from the keyboard');
    assert.equal(await q.isVisible('.gcn-mob'),false,'no copies of the bar links on a laptop');
    await q.keyboard.press('Escape');assert.equal(await q.isVisible('#navGdansk'),false);
    await q.click('#navMore summary');await q.click('#navGdansk');await q.waitForURL(/\/gdansk$/);
    assert.equal(await q.getAttribute('#navMore summary','data-here'),'1','"Menu" marks a page from the menu');
    await d.close();
  },
  // Crisper warm look (2026-12-31, owner: "kolorystyka jest straszna, brakuje wyrazistości, czasami jest mdłe"). Measured
  // before: dashboard cards 1.02:1 against the page, main buttons fading to cream under white text, selected chips with
  // muted text, white "Zatrzymaj" on cream while a scenario ran, fields with no visible edge, navy panels as lavender.
  // Now: every main button and selection is a solid fill with white text at 4.5:1 or more (also its small parts), cards
  // stand out from the page, fields have an edge of 3:1, the running stop button reads, and no lavender panel is left.
  async 'wyrazisty wygląd: pełne przyciski, widoczne karty i pola, czytelny „Zatrzymaj”'({ctx,watch,base}){
    const c=await ctx.browser().newContext({viewport:{width:1280,height:900}});const p=watch(await c.newPage(),'wyrazisty wygląd');
    const check=()=>p.evaluate(()=>{const parse=s=>(s.match(/[\d.]+/g)||[0,0,0]).map(Number),L=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)},cr=(a,b)=>{const x=L(a),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
      const out=[],seen=el=>{const cs=getComputedStyle(el),r=el.getBoundingClientRect();return cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>8&&r.height>8&&!el.closest('.gcn,dialog,iframe,.screen,.phone,.tablet,.dev')};
      const page=parse(getComputedStyle(document.documentElement).backgroundColor);
      // Main actions and what is chosen now: white text on a solid fill (no gradient that fades to cream).
      for(const b of document.querySelectorAll('button.primary,button.play,#auto,button[aria-pressed="true"]')){if(!seen(b)||b.closest('.preset-grid,.trend-pick'))continue;const cs=getComputedStyle(b);
        if(parse(cs.color)[0]<240)continue;const bg=parse(cs.backgroundColor);if((bg[3]??1)<.9){out.push('not solid: '+b.textContent.trim().slice(0,24)+' '+cs.backgroundImage.slice(0,40));continue;}
        for(const t of [b,...b.querySelectorAll('*')]){if(!seen(t)||!t.textContent.trim()||/^[●•◦○]$/.test(t.textContent.trim()))continue;const r=cr(parse(getComputedStyle(t).color),bg);if(r<4.5)out.push('text '+r.toFixed(2)+': '+t.textContent.trim().slice(0,24));}}
      // Fields: an edge of 3:1 against their own white.
      for(const f of document.querySelectorAll('select,input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden])')){if(!seen(f))continue;const cs=getComputedStyle(f);if(parseFloat(cs.borderTopWidth)<1){out.push('field without edge');continue;}const r=cr(parse(cs.borderTopColor),parse(cs.backgroundColor));if(r<3)out.push('field edge '+r.toFixed(2));}
      // Cards: visible against the page (fill or edge).
      for(const k of document.querySelectorAll('.card')){if(!seen(k))continue;const cs=getComputedStyle(k),bg=parse(cs.backgroundColor),edge=parse(cs.borderTopColor);if(cs.backgroundImage==='none'&&(bg[3]??1)>.9&&cr(bg,page)<1.08&&cr(edge,page)<1.25)out.push('card blends in: '+(k.id||k.className));}
      // No lavender (pale blue-violet) panel: the navy of the dark theme turns warm white.
      for(const el of document.querySelectorAll('main *, .card')){if(!seen(el))continue;const bg=parse(getComputedStyle(el).backgroundColor);if((bg[3]??1)<.9)continue;const [r,g,b]=bg;if(L(bg)>.75&&b-r>14&&b-g>4&&b>235&&el.getBoundingClientRect().width>200)out.push('lavender '+(el.id||el.className)+' '+bg.join(','));}
      return [...new Set(out)];});
    for(const u of ['/','/?widok=opiekun','/makieta','/pulpit','/pulpit?rola=poradnia','/przychodnia-sor','/glukagon','/gdansk','/sciezka']){
      await p.goto(base+u);await p.waitForTimeout(400);assert.deepEqual(await check(),[],u);
    }
    // A running scenario on the dashboard: the stop button is a red fill with white text.
    await p.goto(base+'/pulpit?rola=sor');await p.click('#auto');await p.waitForSelector('#auto[data-on="1"]');await p.waitForTimeout(800);
    const stop=await p.$eval('#auto',el=>{const cs=getComputedStyle(el);return [cs.color,cs.backgroundColor];});
    const rgb=s=>(s.match(/[\d.]+/g)||[]).map(Number);assert.ok(rgb(stop[1])[0]>150&&rgb(stop[1])[1]<80,'stop button is red: '+stop[1]);assert.equal(rgb(stop[0]).slice(0,3).join(),'255,255,255');
    await p.click('#auto');await c.close();
  },
  // Every element, not only text (owner 2026-12-31: "przeanalizuj wszystkie elementy czy są wyraźne"). Before: role dots
  // in the dashboard tabs 1.6–2.3:1, the case's road between stations 1.2:1, badges ("pilne", "podany") 1.1–1.2:1 against
  // their card, disabled buttons at 40 %. Now: dots 2.5:1 or more, the road and each station drawn with a clear edge,
  // every badge with an edge or fill of its own, disabled buttons at 55 % or more.
  async 'wyraźne elementy: kropki, droga sprawy, plakietki, nieaktywne przyciski'({ctx,watch,base}){
    const c=await ctx.browser().newContext({viewport:{width:1440,height:900}});const p=watch(await c.newPage(),'wyraźne elementy');
    const lumJs=`const parse=s=>(s.match(/[\\d.]+/g)||[0,0,0]).map(Number),L=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)},cr=(a,b)=>{const x=L(a),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)},blend=(f,b)=>{const a=f.length>3?f[3]:1;return [0,1,2].map(i=>f[i]*a+b[i]*(1-a))},under=el=>{let n=el,st=[];while(n&&n.nodeType===1){const v=parse(getComputedStyle(n).backgroundColor);if((v[3]??1)>.02)st.push(v);if((v[3]??1)>=.98)break;n=n.parentElement;}let col=parse(getComputedStyle(document.documentElement).backgroundColor);for(let i=st.length-1;i>=0;i--)col=blend(st[i],col);return col;};`;
    await p.goto(base+'/pulpit');await p.waitForTimeout(500);
    const r=await p.evaluate(lumJs+`({dots:[...document.querySelectorAll('.tabs button i')].map(i=>cr(blend(parse(getComputedStyle(i).backgroundColor),under(i.parentElement)),under(i.parentElement))),
      wire:[...document.querySelectorAll('#xPipe .wire')].map(w=>{const cs=getComputedStyle(w);return cr(blend([...parse(cs.stroke).slice(0,3),+cs.opacity],[255,255,255]),[255,255,255])}),
      box:[...document.querySelectorAll('#xPipe .pn rect.bx')].map(b=>cr(parse(getComputedStyle(b).stroke),parse(getComputedStyle(b).fill)))})`);
    assert.ok(r.dots.length>=4&&r.dots.every(x=>x>=2.5),'role dots: '+r.dots.map(x=>x.toFixed(2)));
    assert.ok(r.wire.length&&r.wire.every(x=>x>=1.6),'road between stations: '+r.wire.map(x=>x.toFixed(2)));
    assert.ok(r.box.length&&r.box.every(x=>x>=1.5),'station edges: '+r.box.map(x=>x.toFixed(2)));
    // Badges on a running case and disabled buttons.
    await p.goto(base+'/pulpit?rola=sor');await p.click('#auto');await p.waitForSelector('main .chip.warn',{state:'attached',timeout:30000});await p.waitForTimeout(6000);
    const chips=await p.evaluate(lumJs+`[...document.querySelectorAll('main .chip')].filter(e=>e.getBoundingClientRect().width>0).map(e=>{const cs=getComputedStyle(e),par=under(e.parentElement),own=blend(parse(cs.backgroundColor),par);const ring=(cs.boxShadow.match(/rgba?\\([^)]*\\)/)||[''])[0];return [e.textContent.trim().slice(0,16),Math.max(cr(own,par),ring?cr(parse(ring),par):1),cr(parse(cs.color),own)];})`);
    assert.ok(chips.length>0);for(const [t,edge,ink] of chips){assert.ok(edge>=1.3,'badge "'+t+'" stands out: '+edge.toFixed(2));assert.ok(ink>=4.5,'badge "'+t+'" text: '+ink.toFixed(2));}
    await p.click('#auto');
    await p.goto(base+'/sciezka');await p.waitForTimeout(400);
    const ops=await p.$$eval('button:disabled',bs=>bs.filter(b=>b.getBoundingClientRect().width>0).map(b=>+getComputedStyle(b).opacity));
    assert.ok(ops.length>0&&ops.every(o=>o>=.55),'disabled buttons readable: '+ops);
    await c.close();
  },
  // Warm light look (2026-12-30, owner: "jest ciemno, nieprzyjaźnie, smutno", then "nadal tło nie jest jasne"): every
  // page, dashboards included (it replaces the dark-look check of 2026-12-22). On a phone no dark card is left (devices drawn as devices are: the film, the 3D scene,
  // framed screens, the app slides' pictures), text reads at 4.5:1 or more against the solid background behind it, and
  // a running alarm on the patient's phone has a strong red border and a dark red heading.
  async 'jasny wygląd: bez ciemnych kart, czytelny tekst, wyraźny alarm'({ctx,watch,base}){
    const c=await ctx.browser().newContext({viewport:{width:390,height:844}});const p=watch(await c.newPage(),'jasny wygląd');
    const audit=()=>p.evaluate(()=>{const parse=c=>(c.match(/[\d.]+/g)||[0,0,0]).map(Number),L=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)},out=[];
      const device='svg,canvas,video,iframe,img,.gcn,.film,.filmDlg,.screen,.phone,.tablet,.dev,.slides,.aslides,.hp,.stagew,dialog';
      for(const el of document.querySelectorAll('body *')){if(el.closest(device))continue;const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden')continue;const rc=el.getBoundingClientRect();if(rc.width<20||rc.height<10)continue;
        const bg=parse(cs.backgroundColor);if((bg.length>3?bg[3]:1)>.5&&L(bg)<.12&&!/^(BUTTON|INPUT|SELECT|MARK|I|A|KBD|CODE)$/.test(el.tagName))out.push('dark '+(el.id||el.className));
        if(![...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim().length>1)||+cs.opacity<.5)continue;const fg=parse(cs.color);if(fg.length>3&&fg[3]<.4)continue;
        let n=el,b=null;while(n&&n.nodeType===1){const k=getComputedStyle(n);if(k.backgroundImage!=='none')break;const v=parse(k.backgroundColor);if((v.length>3?v[3]:1)>.5){b=v;break;}n=n.parentElement;}
        if(b){const x=L(fg),y=L(b);if((Math.max(x,y)+.05)/(Math.min(x,y)+.05)<4.5)out.push('text '+(el.id||el.className)+' "'+el.textContent.trim().slice(0,30)+'"');}}
      return [...new Set(out)];});
    for(const u of ['/start','/','/?widok=rodzic','/?widok=opiekun','/makieta','/sfera','/logowanie','/pulpit','/pulpit?rola=poradnia','/pulpit?rola=sor','/pulpit?rola=zrm','/pulpit?rola=pacjent','/przychodnia-sor','/razem','/glukagon','/gdansk','/sciezka']){
      await p.goto(base+u);await p.waitForTimeout(400);await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));
      assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).colorScheme.includes('dark')),false,u+': not a dark colour scheme');
      assert.deepEqual(await audit(),[],u+': dark cards or faint text');
    }
    await p.goto(base+'/?widok=pacjent');await p.waitForSelector(READY);await p.click('.role-line a[href="#demoPanel"]');await p.click('#goQuick');
    // Attached is enough: after earlier scenarios on the same server the card can be in the page but folded away; its
    // look (border, heading colour) is what is checked here.
    await p.waitForSelector('.alertcard[data-phase="alert"]',{state:'attached',timeout:20000});
    const al=await p.$eval('.alertcard[data-phase="alert"]',el=>{const cs=getComputedStyle(el),h=el.querySelector('h2'),parse=c=>(c.match(/[\d.]+/g)||[]).map(Number);
      return {w:parseFloat(cs.borderTopWidth),border:parse(cs.borderTopColor),ink:h?parse(getComputedStyle(h).color):[]};});
    assert.ok(al.w>=2,'alarm border '+al.w+' px');assert.ok(al.border[0]>200&&al.border[1]<60,'alarm border is red: '+al.border);
    assert.ok(al.ink[0]>150&&al.ink[0]<215&&al.ink[1]<70,'alarm heading is dark red: '+al.ink);
    await c.close();
  },
  async 'logowanie (Pages): opiekun A na telefonie, ZRM na pulpicie'({ctx,watch}){
    const base=hosted();const p=watch(await ctx.newPage(),'logowanie.html');
    await p.goto(base+'/logowanie.html');await p.click('#lv-opiekunowie');await p.click('#det-opiekunowie .go');
    await p.waitForURL(/telefon\.html#opiekun$/);await p.waitForSelector(READY);
    await p.goto(base+'/logowanie.html?poziom=zrm');await p.click('#det-zrm .go');await p.waitForURL(/pulpit\.html\?rola=zrm$/);
    assert.equal(await p.getAttribute('#tM','aria-selected'),'true');assert.equal(await p.getAttribute('#navLogin','href'),'logowanie.html');
  },
  // The service worker keeps the page and computes calculators when the server cannot be reached; live data is never
  // answered from a cache. The server is stopped for real, the same way in every engine.
  async 'bez serwera: strona z pamięci, kalkulator na urządzeniu'({open,stop}){
    const p=await open();
    await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:10000});
    await stop();
    const [status,offline]=await p.evaluate(async()=>{const r=await fetch('/api/calc/bmi',{method:'POST',headers:{'Content-Type':'application/json','X-GlukoCare-View':'P'},body:JSON.stringify({weightKg:70,heightCm:175})});return [r.status,r.headers.get('X-GlukoCare-Offline')];});
    assert.deepEqual([status,offline],[200,'1']);
    const live=await p.evaluate(async()=>{try{const r=await fetch('/api/state',{headers:{'X-GlukoCare-View':'P'}});return r.status;}catch{return 'network error';}});
    assert.equal(live,'network error','live data must not come from a cache');
    await p.reload();assert.match(await p.title(),/GlukoCare/);
    // And through the page itself: the calculator answers and says it was computed on this device.
    await p.click('#toolsBox summary');await p.waitForSelector('#calc-bmi');await p.click('#calc-bmi');await p.fill('#cf-weightKg','70');await p.fill('#cf-heightCm','175');await p.click('#calcGo');
    await p.waitForFunction(()=>/Policzone na tym urządzeniu/.test(document.getElementById('calcSrc').textContent),null,{timeout:10000});
  },
};

for(const t of MOTION)assert.ok(t in SCENARIOS,'MOTION names a scenario that does not exist: '+t);
let port=8800,failed=0,ran=0;
for(const engine of wanted){
  console.log(engine+':');
  for(const [title,run] of Object.entries(SCENARIOS).filter(([t])=>!process.env.ONLY||t.includes(process.env.ONLY))){
    // A fresh server per scenario: the demo state is one account, so scenarios must not inherit each other's state.
    const child=await server(port++);ran++;
    try{await scenario(engine,'http://127.0.0.1:'+(port-1),title,run,child);}
    catch(e){failed++;console.log('  FAIL '+e.message.split('\n').slice(0,14).join(' / ')+(process.env.DEBUG?e.stack:''));}
    finally{if(child.exitCode===null&&child.signalCode===null)child.kill();}
  }
}
if(failed){console.log(failed+' scenario(s) failed');process.exit(1);}
console.log('PASS: browsers ('+wanted.join(', ')+'): '+ran+' scenario runs, no script errors');
