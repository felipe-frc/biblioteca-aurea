// Observation only. No reference code or artwork is included in the application.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const out = process.env.EVIDENCE_DIR || 'TestResults/home-v4/reference';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const assets = [];
page.on('response', r => { if (/\.(glb|ktx2|woff2|css|js)(\?|$)/.test(r.url())) assets.push({url:r.url(),status:r.status()}); });
await page.goto('https://stripe.press/', { waitUntil:'domcontentloaded' });
await page.waitForTimeout(12000);
const metrics = await page.evaluate(() => ({
  viewport:{width:innerWidth,height:innerHeight},
  canvas:[...document.querySelectorAll('canvas')].map(c=>({width:c.width,height:c.height,rect:c.getBoundingClientRect().toJSON()})),
  typography:[...document.querySelectorAll('h1,h2,header a,header button')].slice(0,14).map(e=>({text:e.textContent.trim().slice(0,90),font:getComputedStyle(e).font,spacing:getComputedStyle(e).letterSpacing})),
  background:getComputedStyle(document.body).backgroundColor,
  documentHeight:document.documentElement.scrollHeight
}));
for (const [name,y] of [['hero',0],['transition',450],['shelf',1000],['reverse',0]]) {
  await page.mouse.wheel(0,y - await page.evaluate(()=>scrollY));
  await page.waitForTimeout(1800);
  await page.screenshot({path:`${out}/${name}.png`});
}
const open = page.getByRole('button',{name:/^Open book:/}).first();
if(await open.isVisible()) {
  await open.click(); await page.waitForTimeout(2200);
  await page.screenshot({path:`${out}/open.png`});
}
await page.setViewportSize({width:390,height:844});
await page.goto('https://stripe.press/'); await page.waitForTimeout(5000);
await page.screenshot({path:`${out}/mobile.png`});
await writeFile(`${out}/observations.json`, JSON.stringify({capturedAt:new Date().toISOString(),metrics,assets},null,2));
await browser.close();
console.log(`Reference observations: ${out}`);
