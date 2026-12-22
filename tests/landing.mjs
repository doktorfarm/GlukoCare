// The landing scene bundle (lib/landing-scene.mjs) matches its source landing/scene.js and the pinned three/gsap.
// Needs the dev dependencies (npm ci); without esbuild it says so and passes, like a skipped check.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
// The monitors stay whole in the close-ups (2026-12-22: frames and stands were cut off): the camera stands back further
// from a device than before, centres it on a portrait screen and steps further back there for the wide shots.
{const src=readFileSync(new URL('../landing/scene.js',import.meta.url),'utf8');
 const st=[...src.slice(src.indexOf('const ST_CAM'),src.indexOf('];',src.indexOf('const ST_CAM'))).matchAll(/\{([^}]*)\}/g)].map(m=>Object.fromEntries(m[1].split(',').map(x=>x.split(':').map(y=>y.trim())).map(([k,v])=>[k,+v])));
 assert.equal(st.length,5);for(const [i,c] of st.entries()){assert.ok(c.pz-c.tz>=3.6,'station '+i+' stands back (was 2.9 for the reader, 4.9 for the monitors)');assert.ok(c.fx>=0&&c.pw>=0,'station '+i+' has portrait framing');}
 assert.ok(st[0].pw>=1&&st[4].pw>=1,'portrait wide shots step back');
 assert.match(src,/tl\.to\(three\.R\.position, \{ x: -1\.7/,'the reader steps aside from the caption at the SOR');}
if(!existsSync(new URL('../node_modules/esbuild/package.json',import.meta.url))){console.log('SKIP: landing bundle (no esbuild; run npm ci)');process.exit(0);}
const {bundleLanding}=await import('../scripts/build-landing.mjs');
assert.equal(await bundleLanding(),readFileSync(new URL('../lib/landing-scene.mjs',import.meta.url),'utf8'),'lib/landing-scene.mjs is out of date: run node scripts/build-landing.mjs');
console.log('PASS: landing bundle up to date with landing/scene.js, Three.js and GSAP');
