// UI review before the model work (2026-12-31). Checked in a browser, fictional data only:
//  - Pokaz (?start=1): while the "Zacznij pokaz" card waits, it is the only start button (play, tempo, "Więcej" and the
//    steps strip step aside) and on a phone the card starts in the first screen; after the click the controls are back;
//  - /pulpit on a phone: the seven stations stand in one column, all inside the card (no station cut off at the edge);
//    turned sideways the two-row road comes back;
//  - the phone app's empty first screen says, under the reading (which stays first), why there are dashes and opens the demo panel; not on the framed mock-up,
//    not when the server is lost (a different state);
//  - one name for each thing: "Zacznij pokaz" on Start and in the bar, "▶ Odtwórz przebieg" on Pokaz and the mock-up,
//    the phone app's visible title is its heading ("Moja glikemia");
//  - Start: no violet or pink fills on the light page (logo, headline, buttons, tabs), main button blue with white text;
//  - tap targets: Start slide dots, "Panel pokazu", "Załóż konto" at least 24 px; no script errors.
// Usage: node tests/ui-review-browser.mjs   (Chromium; BROWSERS=chromium,webkit for both).
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,webkit} from 'playwright';

const root=new URL('../',import.meta.url);
const ENGINES={chromium,webkit};
const wanted=(process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean);
const port=20000+Math.floor(Math.random()*20000),origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(new Error('server did not start')),15000);
  const tryIt=()=>fetch(origin+'/').then(r=>{if(r.status<500){clearTimeout(t);ok();}else setTimeout(tryIt,200);},()=>setTimeout(tryIt,200));tryIt();});
const errors=[];
const watch=(p,label)=>{p.on('pageerror',e=>errors.push(label+': '+e.message));return p;};
const until=async(fn,ms,what)=>{const t0=Date.now();for(;;){const v=await fn();if(v)return v;if(Date.now()-t0>ms)throw new Error('timeout: '+what);await new Promise(r=>setTimeout(r,200));}};
// Violet or pink: hue 250–340°, clearly coloured (not the navy ink or grey-blue edges).
const violetish=([r,g,b])=>{const mx=Math.max(r,g,b)/255,mn=Math.min(r,g,b)/255,l=(mx+mn)/2,d=mx-mn;if(d<.12)return false;
  const s=d/(1-Math.abs(2*l-1));let h;if(mx===r/255)h=60*(((g-b)/255/d)%6);else if(mx===g/255)h=60*((b-r)/255/d+2);else h=60*((r-g)/255/d+4);if(h<0)h+=360;return s>.25&&h>=250&&h<=340;};
const colours=css=>[...String(css).matchAll(/rgba?\(([^)]+)\)/g)].map(m=>m[1].split(',').map(Number)).filter(c=>c.length<4||c[3]>.05).map(c=>c.slice(0,3));
try{
  for(const name of wanted){const browser=await ENGINES[name].launch();
    try{
      const phone=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
      // 3. Empty first screen of the phone app, checked before the Pokaz case starts (a running case now shows on the phones, Sfera).
      const a=watch(await phone.newPage(),name+' app');await a.goto(origin+'/');await a.waitForSelector('#famEmpty',{state:'visible'});
      assert.match(await a.textContent('#famEmpty'),/fikcyjnych.*kreski/s);assert.equal(await a.textContent('#roleName'),'Moja glikemia');
      assert.equal(await a.isVisible('#demoPanel'),false);await a.click('#famEmpty .fgo');await until(()=>a.isVisible('#demoPanel'),3000,'demo panel opens');
      const emb=watch(await phone.newPage(),name+' framed');await emb.goto(origin+'/?osadzony=1');await emb.waitForTimeout(800);
      assert.equal(await emb.isVisible('#famEmpty'),false,`${name}: framed (mock-up) has its own "Teraz" line`);
      // 1. Pokaz: one start button while the card waits.
      const s=watch(await phone.newPage(),name+' pokaz');await s.goto(origin+'/pulpit?start=1');await s.waitForSelector('#showGo');
      for(const sel of ['#auto','#tempoLive','#opts','.stick'])assert.equal(await s.isVisible(sel),false,`${name}: ${sel} hidden while "Zacznij pokaz" waits`);
      assert.equal(await s.isVisible('#vChips'),true,`${name}: the situations stay (the card points to them)`);
      const go=await s.locator('#showGo').boundingBox();assert.ok(go&&go.y+go.height<=844,`${name}: "Zacznij pokaz" in the first phone screen (${go&&go.y})`);
      assert.equal(await s.textContent('#auto'),'▶ Odtwórz przebieg');
      await s.click('#showGo');await until(()=>s.isVisible('#auto'),8000,'controls back after the click');
      assert.equal(await s.isVisible('#showIntro'),false);assert.equal(await s.getAttribute('html','data-intro'),null);
      // 2. Seven stations in one column, inside the card.
      const lay=await s.evaluate(()=>{const g=document.getElementById('xPipe'),w=g.parentElement,wr=w.getBoundingClientRect();
        return {lay:g.dataset.lay,n:g.querySelectorAll('.pn').length,scroll:w.scrollWidth-w.clientWidth,
          out:[...g.querySelectorAll('.pn rect.bx')].filter(r=>{const b=r.getBoundingClientRect();return b.left<wr.left-1||b.right>wr.right+1;}).length};});
      assert.deepEqual(lay,{lay:'col',n:7,scroll:0,out:0},`${name}: seven stations in one column, none cut off`);
      await s.setViewportSize({width:844,height:390});await until(()=>s.evaluate(()=>document.getElementById('xPipe').dataset.lay==='row'),3000,'two rows sideways');
      assert.equal(await s.locator('#xPipe .pn').count(),7);
      // 4. Names.
      const m=watch(await phone.newPage(),name+' makieta');await m.goto(origin+'/makieta');assert.equal(await m.textContent('#play'),'▶ Zacznij pokaz','Pokaz is the three devices now (2027-01-01): the same words as on Start');
      const st=watch(await phone.newPage(),name+' start');await st.goto(origin+'/start');await st.waitForTimeout(600);
      assert.equal((await st.textContent('#enter')).trim(),'▶ Zacznij pokaz');assert.equal(await st.getAttribute('#navEnter','aria-label'),'Zacznij pokaz');
      // 5. Start colours: no violet or pink fill on the logo, headline, main buttons and chosen tab.
      const fills=await st.evaluate(()=>[...document.querySelectorAll('.gcn-logo i,.gcn-login,.grad,.btn.glow,.sTabs button[aria-selected="true"],.aur i')].flatMap(e=>{
        const out=[];for(const ps of [null,'::before','::after']){const c=getComputedStyle(e,ps);if(c.display==='none'||(ps&&c.content==='none'))continue;out.push([e.className+(ps||''),c.backgroundImage+' '+c.backgroundColor+' '+c.color]);}return out;}));
      for(const [what,css] of fills)assert.ok(!colours(css).some(violetish),`${name}: Start ${what} has no violet or pink: ${css.slice(0,160)}`);
      const btn=await st.evaluate(()=>{const c=getComputedStyle(document.getElementById('enter'));return [c.backgroundColor,c.color];});
      assert.deepEqual(btn,['rgb(37, 99, 235)','rgb(255, 255, 255)'],`${name}: main Start button solid blue, white text`);
      // 6. Tap targets.
      const dots=await st.evaluate(()=>[...document.querySelectorAll('#appDots button')].map(b=>{const r=b.getBoundingClientRect();return Math.min(r.width,r.height);}));
      assert.ok(dots.length&&dots.every(d=>d>=24),`${name}: slide dots at least 24 px (${dots})`);
      const lab=await a.evaluate(()=>document.querySelector('#roleLine .lablink').getBoundingClientRect().height);assert.ok(lab>=24,`${name}: "Panel pokazu" ${lab}px`);
      const lg=watch(await phone.newPage(),name+' login');await lg.goto(origin+'/logowanie');
      const su=await lg.evaluate(()=>document.getElementById('authSignup').getBoundingClientRect().height);assert.ok(su>=24,`${name}: "Załóż konto" ${su}px`);
      await phone.close();
    }finally{await browser.close();}
  }
  assert.deepEqual(errors,[],'no script errors');
  console.log('PASS: UI review: one start button on Pokaz, seven stations in a column on a phone, empty app screen explained, one name per action, Start in blue, tap targets ≥24 px ('+wanted.join(', ')+')');
}finally{server.kill();}
