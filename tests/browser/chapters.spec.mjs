import {test,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.env.AUREA_SHOTS||'TestResults/immersive';
test('capítulos, exposição, gemas e navegação',async({page,browser})=>{
    await mkdir(dir,{recursive:true});
    const errors=[],report={};
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))});
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    const shot=async name=>page.screenshot({path:dir+'/'+name+'.png'});
    await page.goto('/');
    await page.locator('.library-link').hover();
    await shot('ink');
    await page.mouse.move(5,5);
    await page.bringToFront();
    const jump=async id=>page.evaluate(id=>document.querySelector(id).scrollIntoView({behavior:'instant'}),id);
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await page.evaluate(()=>document.fonts.ready);
    report.runtime=await page.evaluate(()=>{const gl=document.querySelector('.books-canvas').getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');return {renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),parallelShaderCompile:!!gl.getExtension('KHR_parallel_shader_compile'),cores:navigator.hardwareConcurrency,dpr:devicePixelRatio};});
    report.fonts=await page.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').map(f=>[f.family,f.weight,f.style]));
    report.indices=await page.locator('.main-nav a').evaluateAll(a=>a.map(e=>e.dataset.index));
    await page.waitForTimeout(1800);
    await shot('hero');
    async function sample(name){
        report[name]=await page.evaluate(async()=>{
            const t=[],start=performance.now();
            await new Promise(resolve=>requestAnimationFrame(function next(now){
                t.push(now);if(now-start<2000)requestAnimationFrame(next);else resolve();
            }));
            const frames=t.slice(1).map((x,i)=>x-t[i]).sort((a,b)=>a-b);
            return {focus:document.hasFocus(),fps:1000*frames.length/(t.at(-1)-t[0]),p95:frames[Math.floor(frames.length*.95)]};
        });
    }
    await sample('hero');
    for(const [name,p] of [['title',.488],['opening',.57],['about',.8]]){
        await page.evaluate(p=>scrollTo({top:__aureaMetrics.scrollLength*p,behavior:'instant'}),p);
        await page.waitForTimeout(1400);await shot(name);
    }
    await jump('#categorias');
    await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready','true');
    await page.waitForTimeout(1300);await shot('neutral');
    await expect(page.locator('.hero-interface')).not.toBeInViewport();
    await expect(page.locator('.folio')).toHaveText(['I','II','III','IV','V']);
    await expect(page.locator('.reading-folio')).toHaveCount(0);
    expect(await page.locator('.folio').evaluateAll(nodes=>nodes.every(n=>{
        const box=n.getBoundingClientRect(),section=n.closest('section,footer').getBoundingClientRect();
        const bottom=n.closest('#inicio,#sobre')?section.top+innerHeight:section.bottom;
        return Math.abs(bottom-box.bottom-16)<1 && Math.abs(section.right-box.right-parseFloat(getComputedStyle(n).right))<1;
    }))).toBe(true);
    await expect(page.locator('.category-counter')).toHaveCount(0);
    for(const i of [0,1,2,3,4,5,6]){
        const hit=page.locator('.category-hit').nth(i);
        if(i%2===0)await hit.hover();else await hit.focus();
        await expect(hit).toHaveAttribute('aria-pressed','true',{timeout:4000});
        await page.waitForTimeout(760);
        if(i===5)await sample('stars');
        await expect(page.locator('.genre-atmosphere')).toHaveCSS('opacity','1');
        await shot('genre'+i);
        const aligned=await page.evaluate(()=>{
            const r=document.querySelector('.is-selected .front').getBoundingClientRect(),g=document.querySelector('.shelf-gem').getBoundingClientRect(),t=document.querySelector('.active-genre-label').getBoundingClientRect();
            return [g.left+g.width/2-(r.left+r.width/2),t.left+t.width/2-(r.left+r.width/2)];
        });
        expect.soft(aligned.every(x=>Math.abs(x)<2)).toBe(true);
        expect.soft(await page.locator('.shelf-gem').evaluate(g=>{
            const label=g.firstChild.getBoundingClientRect();
            const front=document.querySelector('.is-selected .front').getBoundingClientRect();
            return label.bottom+15<g.getBoundingClientRect().top && front.top>g.getBoundingClientRect().top+6;
        })).toBeTruthy();
        report['genre'+i]=await page.evaluate(()=>{
            const box=s=>document.querySelector(s).getBoundingClientRect();
            const f=box('.is-selected .front'),gem=box('.shelf-gem');
            return [box('.category-caption').bottom,gem.x+8-f.x-f.width/2,getComputedStyle(document.querySelector('.press-header')).backgroundColor];
        });
    }
    await page.locator('.category-explore').evaluate(el=>el.scrollIntoView({block:'end',behavior:'instant'}));
    await page.waitForTimeout(300);await shot('projection');
    await page.keyboard.press('Escape');
    await page.mouse.move(5,5);
    await page.locator('.main-nav [href="#acervo"]').click();
    await expect(page.locator('.shelf-row a')).toHaveCount(35,{timeout:7000});
    await page.waitForTimeout(2500);await shot('collection');await sample('collection');
    const movingBook=page.locator('.shelf-row').first().locator('a').nth(3);
    // A real pointer can enter a moving target; hover() waits for stationary bounds.
    await expect(async()=>{
        const box=await movingBook.boundingBox();
        expect(box).not.toBeNull();
        await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
        expect(await movingBook.evaluate(e=>e.matches(':hover'))).toBe(true);
    }).toPass({timeout:4000});
    await page.waitForTimeout(750);await shot('raised');
    await page.locator('.collection-actions button').click();
    await expect(page.locator('.collection-actions button')).toHaveAttribute('aria-pressed','true');
    await page.locator('.collection-actions a').hover();await page.waitForTimeout(260);await shot('buttons');
    await page.locator('.playback').click();
    await expect(page.locator('.playback')).toHaveAttribute('aria-pressed','false');
    for(const href of await page.locator('a.editorial-button').evaluateAll(links=>links.map(a=>a.href))){
        const response=await page.request.get(href);
        expect.soft(response.ok()).toBeTruthy();
    }
    report.missing=await page.locator('.exhibition').getAttribute('data-missing');
    for(const direction of [1,-1])for(const delta of [.1,.45,.8]){
        await page.evaluate(delta=>scrollTo({top:document.querySelector('#acervo').offsetTop-innerHeight*delta,behavior:'instant'}),direction===1?1-delta:delta);
        await page.waitForTimeout(80);
        expect(await page.locator('#categorias').evaluate(e=>getComputedStyle(e).clipPath)).toBe('none');
    }
    await jump('#epilogo');await page.waitForTimeout(500);await shot('epilogue');
    await page.locator('#epilogo nav a').first().hover();
    await expect(page.locator('#epilogo text')).not.toHaveAttribute('mask',/ink/);
    await shot('footer');
    await page.locator('#epilogo [data-open-access]').click();
    await expect(page.locator('dialog')).toBeVisible();await page.keyboard.press('Escape');
    await jump('#inicio');await page.waitForTimeout(1500);
    await expect(page.locator('.hero-interface')).toBeInViewport();
    await page.setViewportSize({width:820,height:1180});await page.waitForTimeout(650);await shot('tablet');
    await page.setViewportSize({width:1366,height:768});await jump('#categorias');await page.waitForTimeout(600);
    await shot('compact');report.compact=(await page.locator('.category-caption').boundingBox());
    const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    await mobile.goto(new URL('/',page.url()).href);
    await mobile.waitForTimeout(2400);
    for(const id of ['inicio','categorias','acervo','epilogo']){
        await mobile.evaluate(id=>document.getElementById(id).scrollIntoView({behavior:'instant'}),id);
        await mobile.waitForTimeout(1200);
        if(id==='categorias'){
            const first=mobile.locator('.category-hit').first();await first.tap();await expect(first).toHaveAttribute('aria-pressed','true');
            await mobile.waitForTimeout(800);
        }
        await mobile.screenshot({path:dir+'/mobile-'+id+'.png'});
        expect.soft(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
    await expect(mobile.locator('.handwrite text[mask]')).toHaveCount(0);
    await mobile.close();
    console.log(JSON.stringify({report,errors:errors.slice(0,4)}));
    await writeFile(dir+'/results.json',JSON.stringify({report,errors},null,2));
    expect(report.missing).toBeNull();
    expect(errors).toEqual([]);
    expect(report.indices).toEqual(['I','II','III','IV']);
    expect(report.fonts.map(f=>f[0])).toEqual(expect.arrayContaining(['Allura','Brygada 1918']));
});
