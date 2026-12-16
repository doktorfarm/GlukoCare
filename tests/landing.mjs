// The landing scene bundle (lib/landing-scene.mjs) matches its source landing/scene.js and the pinned three/gsap.
// Needs the dev dependencies (npm ci); without esbuild it says so and passes, like a skipped check.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
if(!existsSync(new URL('../node_modules/esbuild/package.json',import.meta.url))){console.log('SKIP: landing bundle (no esbuild; run npm ci)');process.exit(0);}
const {bundleLanding}=await import('../scripts/build-landing.mjs');
assert.equal(await bundleLanding(),readFileSync(new URL('../lib/landing-scene.mjs',import.meta.url),'utf8'),'lib/landing-scene.mjs is out of date: run node scripts/build-landing.mjs');
console.log('PASS: landing bundle up to date with landing/scene.js, Three.js and GSAP');
