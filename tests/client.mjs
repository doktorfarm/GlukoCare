// The page script lives in client/app.js and reaches the page through the generated lib/client-script.mjs.
// This checks that the copy is current, that it lands in the page whole and once, and that the build refuses a script
// that would break the page or the hosted copy.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {clientScript,generated} from '../client/build.mjs';
import {CLIENT_SCRIPT} from '../lib/client-script.mjs';
import worker from '../worker/index.js';

// 1. The generated file matches client/app.js.
assert.equal(readFileSync(new URL('../lib/client-script.mjs',import.meta.url),'utf8'),generated(clientScript()),'lib/client-script.mjs is out of date: run node client/build.mjs');

// 2. The header comments of app.js stay out of the page; the script starts where hosted/build.mjs inserts its glue.
const source=readFileSync(new URL('../client/app.js',import.meta.url),'utf8');
assert.match(source,/^\/\/ @ts-check\n/);
assert.ok(CLIENT_SCRIPT.startsWith('const el='));
assert.ok(!CLIENT_SCRIPT.includes('@ts-check'));
assert.ok(source.endsWith(CLIENT_SCRIPT),'only the leading comment block is dropped');

// 3. The served page carries the script once, whole, inside its only inline script element.
const res=await worker.fetch(new Request('http://127.0.0.1/',{headers:{'oai-authenticated-user-id':'client-test'}}),{});
assert.equal(res.status,200);
const html=await res.text();
assert.equal(html.split(CLIENT_SCRIPT).length,2,'the script is in the page exactly once');
assert.ok(html.includes('<script>\n'+CLIENT_SCRIPT+'</script>'),'nothing is inserted into or cut from the script');
assert.equal(html.split('<script>\nconst el=').length,2,'hosted/build.mjs finds one place for its glue');

// 4. The hosted copy carries the same script after its glue.
execFileSync(process.execPath,[new URL('../hosted/build.mjs',import.meta.url).pathname],{stdio:'ignore'});
const hosted=readFileSync(new URL('../hosted/dist/telefon.html',import.meta.url),'utf8');
// Its one deliberate change: views come from #hash there, because the artifact host has no query strings.
const viewLine='const view=new URL(location.href).searchParams.get("widok");';
assert.equal(CLIENT_SCRIPT.split(viewLine).length,2);
const hostedScript=CLIENT_SCRIPT.replace(viewLine,'const view=location.hash.slice(1)||new URL(location.href).searchParams.get("widok");');
assert.ok(hosted.includes('<script>\n'+hostedScript+'</script>'),'the hosted page has the same script, view line aside');
assert.ok(hosted.indexOf('<script src="worker.js"></script>')<hosted.indexOf(hostedScript),'the hosted glue comes first');
// The presenter page: /razem when served, razem.html beside telefon.html in the static copy, frames named by #hash.
assert.ok(!html.includes('id="navAll"')&&!hosted.includes('href="/razem"'),'the family app\'s menu lists no site pages (2026-12-29)');
assert.ok(readFileSync(new URL('../hosted/dist/makieta.html',import.meta.url),'utf8').includes('id="navAll" href="razem.html"'));
const razem=readFileSync(new URL('../hosted/dist/razem.html',import.meta.url),'utf8');
assert.deepEqual([...razem.matchAll(/<iframe src="([^"]+)"/g)].map(m=>m[1]),['telefon.html?osadzony=1#pacjent','telefon.html?osadzony=1#opiekun','telefon.html?osadzony=1#rezerwowy','telefon.html?osadzony=1#dyzur']);
assert.ok(razem.includes('id="navStart" href="./"')&&!/(src|href)="\//.test(razem),'only relative addresses, so it works under a Pages subpath');

// 5. The build refuses what would end the script element early or move the hosted glue.
const head='// @ts-check\n/** @type {(id: string) => any} */\n';
assert.equal(clientScript(head+'const el=1;\n'),'const el=1;\n');
assert.throws(()=>clientScript(head+'const el=1;"</script>";\n'),/must not contain/);
assert.throws(()=>clientScript(head+'const el=1;"</SCRIPT >";\n'),/must not contain/);
assert.throws(()=>clientScript(head+'const el=1;"<!--";\n'),/must not contain/);
assert.throws(()=>clientScript(head+'let x=1;\nconst el=1;\n'),/must start with const el=/);
assert.throws(()=>clientScript(head+'/* block */\nconst el=1;\n'),/must start with const el=/);

console.log('PASS: client script: generated copy up to date, in the served and hosted page once and whole, build refuses </script, <!-- and a moved start');
