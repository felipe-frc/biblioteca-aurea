import {test,expect} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';

test('Chrome com DPR 2, recarga normal e recarga ignorando cache',async({browser,baseURL})=>{
    const context=await browser.newContext({viewport:{width:820,height:1180},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const page=await context.newPage(),cdp=await context.newCDPSession(page);
    const errors=[],runs=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    await page.goto(baseURL);
    for(const mode of ['cold','F5','Ctrl+Shift+R']){
        if(mode!=='cold')await Promise.all([
            page.waitForNavigation({waitUntil:'domcontentloaded'}),
            cdp.send('Page.reload',{ignoreCache:mode==='Ctrl+Shift+R'})
        ]);
        await expect(page.locator('body')).toHaveClass(/webgl-ready/);
        await page.waitForFunction(()=>performance.getEntriesByName('aurea:first-frame').length);
        runs.push(await page.evaluate(mode=>{
            const res=performance.getEntriesByType('resource');
            const names=res.map(r=>r.name);
            return {mode,dpr:devicePixelRatio,bufferDpr:__aureaMetrics.dpr,ms:performance.getEntriesByName('aurea:first-frame')[0].startTime,
                bytes:res.reduce((n,r)=>n+r.transferSize,0),duplicates:names.filter((url,i)=>names.indexOf(url)!==i),
                fetched:res.filter(r=>r.transferSize).map(r=>r.name)};
        },mode));
    }
    await page.locator('.main-nav a[href="#sobre"]').tap();
    await expect(page.locator('.books-canvas')).toHaveAttribute('data-phase','reading');
    const dir=process.env.EVIDENCE_DIR||'TestResults/home-v4';
    await mkdir(dir,{recursive:true});
    await page.screenshot({path:dir+'/tablet-dpr2.png'});
    await writeFile(dir+'/reload.json',JSON.stringify(runs,null,2));
    expect(errors).toEqual([]);
    expect(runs[1].bytes).toBeLessThan(runs[0].bytes);
    expect(runs[2].bytes).toBeGreaterThan(runs[1].bytes);
    await context.close();
});
