// Sound, voice and notification for the AI pages (lib/alert-sound.mjs): which state plays what, and what is said.
// Silence while calm; a distinct alarm for an open alert that comes back a bounded number of times; a quieter warning
// once someone has taken the alert (taken is not contact, the case stays open); a warning for a lost sensor that is never
// called a server fault; a soft chime after contact that never calls contact help; a lost server keeps the alarm and is
// never called a sensor loss; a late answer cannot play a cue again. Spoken texts: no doses, no "podać", 112 on alarm.
// Both pages carry the module's own code, the controls start off, and nothing in it reaches the network.
import assert from 'node:assert/strict';
import {sphereView,newerState} from '../lib/sphere.mjs';
import {answerFor,ASSISTANT_KB} from '../lib/assistant.mjs';
import {sphereCue,assistantCue,soundSetup,SOUND_LOGIC,SOUND_CONTROLS,ALERT_REPEATS,ALERT_REPEAT_MS,BYSTANDER_CALL} from '../lib/alert-sound.mjs';
import {SPHERE_PAGE} from '../lib/sphere-page.mjs';
import {LANDING_PAGE} from '../lib/landing.mjs';
import {NAV_PAGES,NAV_WORKER} from '../lib/site-nav.mjs';

const on={online:true};
const base={run:'r1',started:1000,now:9000,samples:[100,80,57],sampleObservedAt:9000};
const v=(o,link=on)=>sphereView({...base,...o},link);
const FORBIDDEN=/podać|podaj(?![eę])|dawk|jednost|wstrzyk|pomoc\w* (?:udzielon|zapewnion)|udzielono pomocy|pomoc dotarła/i;
const spoken=[];
const check=(c,why)=>{assert.ok(c,why);spoken.push(c.say);assert.doesNotMatch(c.say+' '+c.title,FORBIDDEN,why);assert.ok(c.say.length>10,why);return c;};

// 1. Calm is silent, from nothing and between calm views (a new run, monitoring).
assert.equal(sphereCue(null,v({phase:'idle'})),null);
assert.equal(sphereCue(v({phase:'idle'}),v({phase:'monitoring'})),null);
assert.equal(sphereCue(v({phase:'monitoring'}),v({phase:'monitoring',sensorLost:8800})),null,'a late sample is not yet a cue');

// 2. An open alert: alarm sound, repeats (bounded), 112, the owner is said; escalation to B plays again.
{const a=check(sphereCue(v({phase:'monitoring'}),v({phase:'alert'})),'alert');
 assert.equal(a.sound,'alarm');assert.equal(a.repeat,true);assert.equal(a.notify,true);assert.match(a.say,/dzwoń pod 112/);assert.match(a.say,/danych fikcyjnych/);
 // The voice first calls the people around: help, the glucagon kit, 112. A call only: no dose, no "podaj".
 assert.ok(a.say.startsWith(BYSTANDER_CALL),'the call to the people around comes first');assert.match(BYSTANDER_CALL,/^Uwaga!/);
 assert.match(BYSTANDER_CALL,/Przynieś glukagon/);assert.match(BYSTANDER_CALL,/112/);assert.doesNotMatch(BYSTANDER_CALL,FORBIDDEN);
 assert.equal(a.again,BYSTANDER_CALL,'each repeat says the call again');
 assert.match(a.say,/opiekuna A/);assert.ok(a.vibrate.length>0);
 assert.equal(sphereCue(v({phase:'alert'}),v({phase:'alert',deliveryA:'pending'})),null,'same alert, new detail: no second alarm');
 const b=check(sphereCue(v({phase:'alert'}),v({phase:'backup',deliveryA:'failed'})),'backup');
 assert.equal(b.sound,'alarm');assert.match(b.say,/błąd dostawy/);assert.ok(b.say.startsWith(BYSTANDER_CALL));assert.match(b.say,/opiekuna B/);
 const u=check(sphereCue(v({phase:'backup'}),v({phase:'unclaimed'})),'unclaimed');assert.equal(u.sound,'alarm');assert.match(u.say,/Sprawa zostaje otwarta/);assert.equal(u.again,BYSTANDER_CALL,'nobody took it: call the people around');}
assert.ok(ALERT_REPEATS>=1&&ALERT_REPEATS<=3&&ALERT_REPEAT_MS>=5000,'bounded repeat');

// 3. Taken is not contact: a quieter warning without repeats, still open, still 112.
{const t=check(sphereCue(v({phase:'alert'}),v({phase:'accepted',acceptedBy:'B'})),'accepted');
 assert.equal(t.sound,'warn');assert.equal(t.repeat,false);assert.match(t.say,/Przejęcie to nie kontakt/);assert.match(t.say,/otwarta/);assert.match(t.say,/112/);
 assert.doesNotMatch(t.say,/Uwaga!|glukagon/,'taken: as before, no call to the people around');assert.ok(!t.again);}
{const d=check(sphereCue(v({phase:'no_contact',deskPhase:'waiting'}),v({phase:'no_contact',deskPhase:'owned'})),'desk owned');
 assert.match(d.say,/Kontaktu jeszcze nie ma/);assert.match(d.say,/Sprawa zostaje otwarta/);}

// 4. After contact: soft chime, contact is never called help.
for(const next of [v({phase:'contacted',acceptedBy:'A'}),v({phase:'no_contact',deskPhase:'confirmed'})]){
  const c=check(sphereCue(v({phase:'accepted',acceptedBy:'A'}),next),'after');
  assert.equal(c.sound,'soft');assert.equal(c.repeat,false);assert.match(c.say,/To nie jest potwierdzenie udzielenia pomocy/);assert.doesNotMatch(c.say,/Uwaga!|glukagon/);}

// 5. Lost sensor: a warning, not a server fault, no alarm on the old reading.
{const s=check(sphereCue(v({phase:'monitoring'}),v({phase:'sensor_stale',sensorLost:7000,sampleObservedAt:6800})),'sensor');
 assert.equal(s.sound,'warn');assert.match(s.say,/nie awaria serwera/);assert.doesNotMatch(s.say,/Uwaga!|glukagon/,'no call to the people around on an old reading');}

// 6. Lost server: one soft cue, never called a sensor loss; the alarm stays; coming back with nothing new is silent;
//    coming back to a changed state plays that state.
{const alarm=v({phase:'alert'}),off=v({phase:'alert'},{online:false,ageMs:3000});
 const c=check(sphereCue(alarm,off),'offline');assert.equal(c.sound,'soft');assert.ok(!c.again);assert.match(c.say,/To nie jest utrata danych z sensora/);
 assert.equal(sphereCue(off,v({phase:'alert'},{online:false,ageMs:4000})),null,'once per loss');
 assert.equal(sphereCue(off,alarm),null,'back with the same state');
 assert.equal(check(sphereCue(off,v({phase:'accepted',acceptedBy:'A'})),'back changed').sound,'warn');}

// 7. A late answer cannot play a cue: the page computes cues only from states accepted by newerState.
{let model=null,cued=null;const played=[];
 const feed=(st)=>{if(newerState(model,st))model=st;const s=sphereView(model,on);const c=sphereCue(cued,s);cued=s;if(c)played.push(c.sound);};
 feed({...base,phase:'monitoring',now:5000});feed({...base,phase:'alert',now:6000});feed({...base,phase:'accepted',acceptedBy:'B',now:8000});
 feed({...base,phase:'alert',now:7000});feed({...base,phase:'contacted',acceptedBy:'B',now:9000});feed({...base,phase:'accepted',acceptedBy:'B',now:8500});
 assert.deepEqual(played,['alarm','warn','soft'],'late answers play nothing and do not reset the owner');}

// 8. The guide: every answer is said as written; emergency = alarm sound + 112 + notification; dose refused = warning.
{const e=check(assistantCue(answerFor('dziecko jest nieprzytomne',ASSISTANT_KB)),'emergency');
 assert.equal(e.sound,'alarm');assert.equal(e.notify,true);assert.match(e.say,/112/);assert.match(e.title,/112/);assert.equal(e.repeat,false);
 const d=assistantCue(answerFor('Ile insuliny podać?',ASSISTANT_KB));assert.equal(d.sound,'warn');assert.equal(d.notify,false);assert.match(d.say,/Nie podaję dawek/);
 const z=check(assistantCue(answerFor('Dlaczego ZRM nie jedzie?',ASSISTANT_KB)),'zrm');assert.equal(z.sound,'soft');assert.equal(z.notify,false);}

// 9. Off by default, controls present on Sfera AI (Start has no guide since 2026-12-25), module code embedded, nothing reaches the network.
assert.ok(!LANDING_PAGE.includes(SOUND_CONTROLS),'Start: no sound controls without the guide');
for(const page of [SPHERE_PAGE]){
  assert.ok(page.includes(SOUND_LOGIC),'page = module');assert.ok(page.includes(SOUND_CONTROLS));
  assert.match(page,/id="sndOn" aria-pressed="false">Dźwięk i powiadomienia: wyłączone/);assert.match(page,/id="sndMute" disabled/);
  assert.match(page,/nie zastępuje sensora ani telefonu 112/);assert.match(page,/nic nie jest wysyłane/);}
assert.doesNotMatch(SOUND_LOGIC,/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|PushManager|serviceWorker|https?:\/\//,'local only');
assert.doesNotMatch(SOUND_LOGIC,/autoplay|loop\s*=\s*true/i);
assert.match(soundSetup.toString(),/requestPermission/);
// Permission is asked inside the tap handler of the toggle, never at load.
{const src=soundSetup.toString(),ask=src.indexOf('requestPermission'),tap=src.indexOf('$("sndOn").addEventListener("click"');assert.ok(tap>0&&ask>tap,'asked after a tap');}
console.log('PASS: alert sound: calm silent, open alert = alarm (bounded repeat, 112), taken = quieter, after contact soft and not help, sensor ≠ server, server loss once, late answers silent, guide read aloud, off by default, local only ('+spoken.length+' texts checked)');
