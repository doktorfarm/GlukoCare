// "Komunikator AI" in a real browser (Chromium): a chip asks and the answer links on; an emergency turns the sphere and
// its label into the alarm look; with reduced motion nothing moves; on a phone the page does not scroll sideways.
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium,devices} from 'playwright';
import {assistantPage} from '../lib/assistant-page.mjs';
import {NAV_PAGES} from '../lib/site-nav.mjs';

const dir=mkdtempSync(join(tmpdir(),'komunikator-'));
const file=join(dir,'komunikator.html');writeFileSync(file,assistantPage(NAV_PAGES));
const url='file://'+file;
const browser=await chromium.launch();
const errors=[];
try{
  for(const [name,opts] of [['laptop',{viewport:{width:1280,height:820}}],['phone',{...devices['iPhone 13']}]]){
    const page=await (await browser.newContext(opts)).newPage();
    page.on('pageerror',e=>errors.push(name+': '+e.message));
    await page.goto(url);
    await page.waitForSelector('#log li.ai[data-topic="hello"][data-done]');
    assert.equal(await page.locator('#chips button').count(),6,name+': six suggestions');
    await page.locator('#chips button',{hasText:'Dlaczego ZRM nie jedzie?'}).click();
    assert.equal(await page.locator('#state').textContent(),'Myślę…',name+': thinking while it picks the answer');
    const zrm=page.locator('#log li.ai[data-topic="zrm"][data-done]');await zrm.waitFor();
    assert.equal(await zrm.locator('.links a').first().getAttribute('href'),'sciezka.html',name+': link to the pathway file');
    await page.waitForFunction(()=>document.getElementById('orb').dataset.state==='idle');
    await page.fill('#q','dziecko jest nieprzytomne');await page.press('#q','Enter');
    await page.locator('#log li.ai[data-topic="emergency"][data-done]').waitFor();
    assert.equal(await page.locator('#orb').getAttribute('data-state'),'alarm',name+': sphere in alarm');
    assert.match(await page.locator('#state').textContent(),/dzwoń 112/);
    const bg=await page.locator('#state').evaluate(e=>getComputedStyle(e).backgroundColor);
    assert.equal(bg,'rgb(176, 0, 32)',name+': high-contrast alarm label');
    assert.ok(await page.locator('#orb').isVisible(),name+': the sphere stays in view during the conversation');
    const box=await page.locator('#orb').boundingBox();assert.ok(box.y>=0&&box.y<160,name+': sphere pinned at the top, y='+box.y);
    await page.fill('#q','Ile insuliny podać?');await page.click('#send');
    await page.locator('#log li.ai[data-topic="dose"][data-done]').waitFor();
    assert.equal(await page.locator('#orb').getAttribute('data-state'),'refuse');
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    assert.ok(wide<=0,name+': no sideways scroll ('+wide+' px)');
  }
  // Reduced motion: the sphere, bubbles and waves stand still; answers appear at once.
  const calm=await (await browser.newContext({reducedMotion:'reduce'})).newPage();
  calm.on('pageerror',e=>errors.push('calm: '+e.message));
  await calm.goto(url+'?pytanie='+encodeURIComponent('Jak działa alarm?'));
  await calm.locator('#log li.ai[data-topic="alarm"][data-done]').waitFor({timeout:3000});
  assert.equal(await calm.locator('#orb .core').evaluate(e=>getComputedStyle(e).animationName),'none');
  assert.equal(await calm.locator('.sky svg').first().evaluate(e=>getComputedStyle(e).animationName),'none');
}finally{await browser.close();}
assert.deepEqual(errors,[],'no script errors');
console.log('PASS: komunikator in the browser: chip → answer with link, emergency → alarm sphere, dose refused, still with reduced motion, no sideways scroll');
