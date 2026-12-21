import {test,expect} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const out=process.env.EVIDENCE_DIR?process.env.EVIDENCE_DIR+'/editorial':'TestResults/editorial';
async function chapter(page){
    await page.locator('#categorias').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
    await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready','true');
    await page.evaluate(()=>document.fonts.ready);
}
async function framing(page){
    return page.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect().toJSON();
        return {viewport:{w:innerWidth,h:innerHeight},chapter:rect('#categorias'),header:rect('.categories-header'),footer:rect('.category-caption'),nav:rect('.press-header'),scale:getComputedStyle(document.querySelector('.category-scene')).getPropertyValue('--collection-scale'),overflow:document.documentElement.scrollWidth>innerWidth};
    });
}
test('composição editorial, enquadramento e sete gêneros',async({page})=>{
    await mkdir(out,{recursive:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await page.waitForTimeout(1700);
    await page.screenshot({path:`${out}/hero.png`});
    await expect(page.locator('.main-nav a').first()).toHaveCSS('font-family','"Brygada 1918", serif');
    const title=await page.locator('.press-header .wordmark-name').boundingBox(),label=await page.locator('.press-header .wordmark-library').boundingBox();
    expect(label.y).toBeGreaterThanOrEqual(title.y+title.height-1);
    await chapter(page);
    await page.screenshot({path:`${out}/neutral.png`});
    const backgrounds=['romance','fantasia','ficcao','aventura','classicos','infantojuvenil','terror-suspense'];
    const frames=[];
    await page.keyboard.press('Tab');
    for(let i=0;i<7;i++){
        const button=page.locator('.category-hit').nth(i);
        await button.focus();
        await expect(button).toHaveAttribute('aria-pressed','true');
        await page.waitForTimeout(750);
        await expect(page.locator('#categorias')).toHaveAttribute('data-genre-scene',backgrounds[i]);
        await expect(page.locator('.active-genre-label')).toHaveText(await button.getAttribute('aria-label'));
        await expect(page.locator('.category-explore')).toHaveAttribute('href',/^\/Catalogo(?:\?categoriaId=\d+)?$/);
        frames.push(await framing(page));
        await page.screenshot({path:`${out}/genre-${i}.png`});
        if([3,4,5,6].includes(i)){
            await page.waitForTimeout(1700);
            await page.screenshot({path:`${out}/genre-${i}-motion.png`});
        }
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#categorias')).not.toHaveAttribute('data-genre-active','true');
    for(const [width,height] of [[1075,616],[1366,768]]){
        await page.setViewportSize({width,height});await chapter(page);
        await page.locator('.category-hit').first().focus();
        await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowLeft');
        await page.waitForTimeout(700);
        frames.push(await framing(page));
        await page.screenshot({path:`${out}/desktop-${width}.png`});
    }
    await writeFile(`${out}/framing.json`,JSON.stringify(frames,null,2));
    for(const f of frames){
        expect(f.overflow).toBe(false);
        expect(f.header.top).toBeGreaterThanOrEqual(f.chapter.top+20);
        expect(f.footer.bottom).toBeLessThanOrEqual(f.chapter.bottom+1);
        expect(f.footer.top).toBeGreaterThan(f.header.bottom);
    }
    expect(errors).toEqual([]);
});

test('toque, redução de movimento e preservação de Infantojuvenil',async({browser})=>{
    const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const page=await context.newPage();
    try{
        await page.goto('/');await expect(page.locator('body')).toHaveClass(/webgl-ready/);
        await page.waitForTimeout(1800);await page.screenshot({path:`${out}/mobile-hero.png`});
        await chapter(page);
        const first=page.locator('.category-hit').first();
        await first.tap();await expect(first).toHaveAttribute('aria-pressed','true');
        await page.waitForTimeout(700);await page.screenshot({path:`${out}/mobile.png`});
        await page.keyboard.press('Escape');await expect(first).toHaveAttribute('aria-pressed','false');
        await page.emulateMedia({reducedMotion:'reduce'});
        await first.focus();await page.keyboard.press('End');
        await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowLeft');
        await expect(page.locator('.category-hit').nth(4)).toHaveAttribute('aria-pressed','true');
        await expect(page.locator('.gold-flow, .aurora, .star-flare')).toHaveCount(0);
        expect(await page.locator('.category-volume').evaluateAll(volumes=>volumes.flatMap(v=>v.getAnimations({subtree:true})).filter(a=>a.playState==='running').length)).toBe(0);
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        await page.evaluate(()=>scrollTo({top:__aureaMetrics.scrollLength*.8,behavior:'instant'}));
        await expect(page.locator('.books-canvas')).toHaveAttribute('data-phase','reading');
        await page.screenshot({path:`${out}/mobile-about.png`});
        const inventory=JSON.parse(await readFile('docs/resource-sanitation-inventory.json','utf8'));
        const migrated=inventory.records.filter(r=>r.action==='migrated'&&r.path.includes('/infantojuvenil/'));
        expect(migrated.length).toBeGreaterThan(0);
        for(const resource of migrated){
            expect(createHash('sha256').update(await readFile(resource.destination)).digest('hex')).toBe(resource.sha256);
        }
        const removed=inventory.records.filter(r=>r.action==='removed'&&r.destination?.includes('/infantojuvenil/')&&r.destination.endsWith('-stars.png'));
        expect(removed).toHaveLength(3);
        for(const resource of removed)await expect(readFile(resource.destination)).rejects.toMatchObject({code:'ENOENT'});
    }finally{await context.close();}
});

test('rodapé vincula o gênero ao ID fornecido pela API',async({page})=>{
    // Isolate URL binding from the contents of a local development database.
    const names=['Romance','Fantasia','Ficção Científica','Aventura','Clássicos da Literatura','Infantojuvenil','Terror e Suspense'];
    await page.route('**/api/v1/categorias',route=>route.fulfill({json:names.map((nome,index)=>({nome,id:101+index}))}));
    await page.goto('/');await chapter(page);
    for(let i=0;i<7;i++){
        const button=page.locator('.category-hit').nth(i);
        await button.focus();await expect(button).toHaveAttribute('aria-pressed','true');
        await expect(page.locator('.category-explore')).toHaveAttribute('href',`/Catalogo?categoriaId=${101+i}`);
    }
});

test('acabamentos finais e capas estáticas sem violações de conteúdo',async({page})=>{
    const policy=[];page.on('console',message=>{if(/Content Security Policy|Refused to/.test(message.text()))policy.push(message.text());});
    await page.goto('/');await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await page.waitForTimeout(1800);await page.screenshot({path:`${out}/hero.png`});
    expect(await page.locator('.hero-editorial .editorial-jewel').evaluate(e=>getComputedStyle(e).backgroundImage)).toContain('champagne.png');
    await chapter(page);await page.waitForTimeout(700);await page.screenshot({path:`${out}/neutral.png`});
    const first=page.locator('.category-hit').first();await first.focus();
    await page.keyboard.press('End');await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.category-hit').nth(5)).toHaveAttribute('aria-pressed','true');
    await page.waitForTimeout(800);await page.screenshot({path:`${out}/genre-5.png`});
    await page.waitForTimeout(1500);
    expect(await page.locator('.category-volume').evaluateAll(volumes=>volumes.flatMap(v=>v.getAnimations({subtree:true})).filter(a=>a.playState==='running').length)).toBe(0);
    await page.screenshot({path:`${out}/genre-5-motion.png`});
    await page.setViewportSize({width:390,height:844});await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await expect(page.locator('.books-canvas')).toHaveAttribute('data-phase','hero');
    await page.waitForTimeout(700);await page.screenshot({path:`${out}/mobile-hero.png`});
    expect(policy).toEqual([]);
});
