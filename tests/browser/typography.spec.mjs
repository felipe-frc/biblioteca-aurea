import {test,expect} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';

const directory=process.env.EVIDENCE_DIR||'TestResults/consolidation';
test('fontes locais e tipografia de Categorias preservadas',async({page,request})=>{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await expect(page.locator('.books-canvas')).toHaveAttribute('data-phase','hero');
    const snapshots=[];
    for(const width of [1440,390]){
        await page.setViewportSize({width,height:900});
        await page.locator('#categorias').scrollIntoViewIfNeeded();
        await expect(page.locator('.category-hit')).toHaveCount(7);
        await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready','true');
        await page.evaluate(()=>document.fonts.ready);
        snapshots.push(await page.locator('#categorias').evaluate(root=>
            [root,...root.querySelectorAll('*')].map(e=>{
                const s=getComputedStyle(e);
                return ['fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','wordSpacing','textTransform'].map(k=>s[k]);
            })));
    }
    await mkdir(directory,{recursive:true});
    const baseline=`${directory}/category-typography.json`;
    if(process.env.CAPTURE_TYPOGRAPHY)await writeFile(baseline,JSON.stringify(snapshots));
    else {
        const previous=await readFile(baseline,'utf8').catch(error=>{
            if(error.code!=='ENOENT')throw error;
        });
        if(previous&&process.env.COMPARE_TYPOGRAPHY)expect(snapshots).toEqual(JSON.parse(previous));
        const cdp=await page.context().newCDPSession(page);
        await cdp.send('DOM.enable');await cdp.send('CSS.enable');
        const {root}=await cdp.send('DOM.getDocument');
        const rendered=[];
        for(const selector of ['#categories-title','.category-title-strip .genre-label']){
            const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector});
            const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
            rendered.push(...fonts.filter(f=>f.glyphCount>0));
        }
        await writeFile(`${directory}/rendered.json`,JSON.stringify(rendered,null,2));
        expect(rendered.some(f=>f.isCustomFont&&/Allura/.test(f.postScriptName))).toBe(true);
        expect(rendered.some(f=>f.isCustomFont&&/Brygada/.test(f.familyName))).toBe(true);
        const loaded=await page.evaluate(async()=>{
            const specs=['400 24px Allura','400 24px "Brygada 1918"','500 24px "Brygada 1918"'];
            return Promise.all(specs.map(async spec=>({spec,count:(await document.fonts.load(spec)).length,loaded:document.fonts.check(spec)})));
        });
        expect(loaded.every(f=>f.count>0&&f.loaded)).toBe(true);
        await writeFile(`${directory}/fonts.json`,JSON.stringify({rendered,loaded},null,2));
        await page.evaluate(()=>scrollTo({top:window.__aureaMetrics.scrollLength*.8,behavior:'instant'}));
        await expect(page.locator('.books-canvas')).toHaveAttribute('data-phase','reading');
        await expect(page.locator('[data-paper="letter"]')).toContainText('Caro leitor,');
        expect((await request.get('/Catalogo')).status()).toBe(200);
        await page.goto('/Catalogo');
        await page.evaluate(()=>document.fonts.ready);
        expect(await page.locator('body').evaluate(e=>getComputedStyle(e).fontFamily)).toContain('IBM Plex Mono');
        expect(errors).toEqual([]);
    }
});
