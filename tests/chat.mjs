// Child-safe messaging (lib/chat.mjs): who sees and writes where, parental consent for the teen group, moderation
// rules, read markers that never move back, and wording that keeps a message apart from an alarm.
import assert from 'node:assert/strict';
import {CHANNELS,PEOPLE,BANNER,MAX_TEXT,ChatError,emptyChat,moderate,overview,channelView,send,markRead,setConsent,decide} from '../lib/chat.mjs';

const T=1796800000000;
let s=emptyChat();
// Channel policy matches the owner's scope.
assert.deepEqual(CHANNELS.rodzina.members,['P','A','B']);
assert.deepEqual(CHANNELS['rodzina-zespol'].members,['A','B','D']);
assert.deepEqual(CHANNELS['pacjent-zespol'].members,['P','D']);
assert.deepEqual(CHANNELS.grupa.members.filter(k=>['A','B','D'].includes(k)),[],'no adult is a member of the teen group');
assert.equal(CHANNELS.grupa.moderated,true);assert.equal(CHANNELS.grupa.moderator,'D');
assert.match(BANNER,/nie alarm.*112/);
for(const k of Object.keys(PEOPLE))assert.doesNotMatch(PEOPLE[k],/@|\d{3}/,'fictional names only');

// Overview per view.
assert.deepEqual(overview(s,'P').map(c=>[c.id,c.role]),[['rodzina','member'],['pacjent-zespol','member'],['grupa','member']]);
assert.deepEqual(overview(s,'A').map(c=>[c.id,c.role]),[['rodzina','member'],['rodzina-zespol','member'],['pacjent-zespol','peek'],['grupa','peek']]);
assert.deepEqual(overview(s,'D').map(c=>[c.id,c.role]),[['rodzina-zespol','member'],['pacjent-zespol','member'],['grupa','moderator']]);
assert.deepEqual(overview(s,'R'),[]);
assert.equal(overview(s,'P').find(c=>c.id==='grupa').open,false);

// Family channel: delivered at once, unread counts, read markers.
let r=send(s,{channel:'rodzina',text:'  Wracam   o 17. ',who:'A',now:T});s=r.state;
assert.deepEqual([r.message.id,r.message.text,r.message.status],[1,'Wracam o 17.','delivered']);
assert.equal(overview(s,'P').find(c=>c.id==='rodzina').unread,1);
assert.equal(overview(s,'A').find(c=>c.id==='rodzina').unread,0,'own messages are not unread');
let v=channelView(s,'rodzina','B');assert.equal(v.canWrite,true);assert.deepEqual(v.messages[0].readBy,[]);assert.equal(v.banner,BANNER);
s=markRead(s,{channel:'rodzina',upTo:1,who:'P'}).state;
assert.deepEqual(channelView(s,'rodzina','A').messages[0].readBy,[PEOPLE.P]);
assert.equal(markRead(s,{channel:'rodzina',upTo:0,who:'P'}).changed,false,'a late read request does not move the marker back');
assert.equal(markRead(s,{channel:'rodzina',upTo:99,who:'B'}).state.read.rodzina.B,1,'marker capped at the last message');
assert.throws(()=>markRead(s,{channel:'rodzina',upTo:1,who:'D'}),e=>e.status===403);
assert.throws(()=>markRead(s,{channel:'rodzina',upTo:-1,who:'P'}),ChatError);

// Patient–team: parents see that it exists and how many messages it has, not the content.
s=send(s,{channel:'pacjent-zespol',text:'Czy mogę iść na basen?',who:'P',now:T+1}).state;
v=channelView(s,'pacjent-zespol','A');
assert.equal(v.role,'peek');assert.equal(v.count,1);assert.deepEqual(v.messages,[]);assert.equal(v.canWrite,false);assert.match(v.note,/Treść widzą tylko jej uczestnicy/);
assert.equal(JSON.stringify(v).includes('basen'),false);
assert.equal(overview(s,'A').find(c=>c.id==='pacjent-zespol').unread,null);
assert.throws(()=>send(s,{channel:'pacjent-zespol',text:'x',who:'A',now:T}),e=>e.status===403);
assert.throws(()=>send(s,{channel:'rodzina-zespol',text:'x',who:'P',now:T}),e=>e.status===403);
assert.throws(()=>channelView(s,'rodzina-zespol','P'),e=>e.status===403);
assert.throws(()=>channelView(s,'nieznany','P'),e=>e.status===404);

// Teen group: closed until a parent consents; only a parent can consent; peers seeded once.
assert.throws(()=>send(s,{channel:'grupa',text:'hej',who:'P',now:T}),/rodzic nie wyrazi zgody/);
assert.equal(channelView(s,'grupa','P').canWrite,false);
assert.throws(()=>setConsent(s,{granted:true,who:'P',now:T}),e=>e.status===403);
assert.throws(()=>setConsent(s,{granted:true,who:'D',now:T}),e=>e.status===403);
assert.throws(()=>setConsent(s,{granted:'tak',who:'A',now:T}),ChatError);
s=setConsent(s,{granted:true,who:'B',now:T+2});
assert.deepEqual(s.consent,{granted:true,by:'B',byName:PEOPLE.B,at:T+2});
assert.deepEqual(channelView(s,'grupa','P').messages.map(m=>m.from),['K','M']);
const seq=s.seq;s=setConsent(setConsent(s,{granted:false,who:'A',now:T+3}),{granted:true,who:'A',now:T+4});
assert.equal(s.seq,seq,'peers are seeded only once');
// Moderation outcomes.
r=send(s,{channel:'grupa',text:'Też biorę sok do szatni :)',who:'P',now:T+5});s=r.state;assert.equal(r.message.status,'delivered');
r=send(s,{channel:'grupa',text:'Mój numer 600 700 800',who:'P',now:T+6});s=r.state;
assert.deepEqual([r.message.status,r.message.reasons],['blocked',['numer telefonu']]);
r=send(s,{channel:'grupa',text:'Ile jednostek bierzesz do pizzy?',who:'P',now:T+7});s=r.state;
assert.deepEqual([r.message.status,r.message.reasons],['review',['porada o leczeniu']]);const held=r.message.id;
// Sender sees own held and blocked messages; peers and parents do not; the moderator sees all.
assert.deepEqual(channelView(s,'grupa','P').messages.map(m=>m.status),['delivered','delivered','delivered','blocked','review']);
assert.deepEqual(channelView(s,'grupa','K').messages.map(m=>m.status),['delivered','delivered','delivered']);
assert.equal(channelView(s,'grupa','A').count,3);assert.deepEqual(channelView(s,'grupa','A').messages,[]);
assert.deepEqual(channelView(s,'grupa','D').messages.map(m=>m.status),['delivered','delivered','delivered','blocked','review']);
assert.equal(channelView(s,'grupa','D').canWrite,false,'the moderator does not post in the teen group');
assert.equal(overview(s,'D').find(c=>c.id==='grupa').pending,1);
assert.equal(overview(s,'D').find(c=>c.id==='grupa').unread,null,'the moderator has no read marker, so no unread count');
// Decisions: only the moderator, only once; an approved message is numbered anew so read markers do not hide it.
s=markRead(s,{channel:'grupa',upTo:s.seq,who:'K'}).state;
assert.throws(()=>decide(s,{id:held,decision:'approve',who:'A',now:T}),e=>e.status===403);
assert.throws(()=>decide(s,{id:held,decision:'maybe',who:'D',now:T}),ChatError);
assert.throws(()=>decide(s,{id:1,decision:'approve',who:'D',now:T}),e=>e.status===404,'only teen-group messages');
assert.throws(()=>decide(s,{id:held-1,decision:'approve',who:'D',now:T}),e=>e.status===409,'a blocked message cannot be approved');
const approved=decide(s,{id:held,decision:'approve',who:'D',now:T+8});
const moved=approved.messages.at(-1);assert.deepEqual([moved.status,moved.heldAs,moved.id>held],['delivered',held,true]);
assert.equal(overview(approved,'K').find(c=>c.id==='grupa').unread,1);
assert.throws(()=>decide(approved,{id:moved.id,decision:'reject',who:'D',now:T}),e=>e.status===409);
const rejected=decide(s,{id:held,decision:'reject',who:'D',now:T+8});
assert.equal(rejected.messages.find(m=>m.id===held).status,'rejected');
assert.deepEqual(channelView(rejected,'grupa','K').messages.length,3);
// Withdrawn consent closes the group again.
s=setConsent(approved,{granted:false,who:'A',now:T+9});
assert.equal(channelView(s,'grupa','P').canWrite,false);assert.throws(()=>send(s,{channel:'grupa',text:'hej',who:'P',now:T}),e=>e.status===403);

// Rules, one by one.
const cases=[
 ['Pisz na ola.k@example.pl','block','adres e-mail'],['zobacz www.strona.pl','block','link'],['https://x.invalid/a','block','link'],
 ['Mieszkam na ul. Lipowej','block','adres zamieszkania'],['+48 600-700-800','block','numer telefonu'],
 ['Spotkajmy się po szkole','review','propozycja spotkania'],['gdzie mieszkasz?','review','propozycja spotkania'],
 ['jaka dawka na noc?','review','porada o leczeniu'],['pomiń insulinę, a ile mniej?','review','porada o leczeniu'],
 ['jesteś głupi','review','możliwe nękanie'],['nie chcę już żyć','review','zły nastrój'],
 ['Mam dziś 120 i jest ok','allow',null],['Wynik 5,6 na czczo','allow',null],['Kto idzie na WF o 14:30?','allow',null],
];
for(const [text,verdict,why] of cases){const m=moderate(text);assert.equal(m.verdict,verdict,text);if(why)assert.ok(m.reasons.includes(why),text+' → '+why);}
assert.equal(moderate('dawka, mój tel 600700800').verdict,'block','block wins over review');
// Text checks.
for(const bad of ['',' ',null,'x'.repeat(MAX_TEXT+1)])assert.throws(()=>send(emptyChat(),{channel:'rodzina',text:bad,who:'A',now:T}),ChatError);
assert.equal(send(emptyChat(),{channel:'rodzina',text:'x'.repeat(MAX_TEXT),who:'A',now:T}).message.text.length,MAX_TEXT);
// Pure: inputs are not changed.
const frozen=JSON.stringify(s);send(s,{channel:'rodzina',text:'a',who:'A',now:T});markRead(s,{channel:'rodzina',upTo:9,who:'B'});setConsent(s,{granted:true,who:'A',now:T});
assert.equal(JSON.stringify(s),frozen);
console.log('PASS: messaging: channel policy, peek without content, parental consent, moderation (block, review, decide), read markers, '+cases.length+' rule cases');
