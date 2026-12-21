import { test, expect } from '@playwright/test';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {STAR_ATLAS} from '../../Biblioteca.Web/Frontend/star-atlas.js';

const out = process.env.EVIDENCE_DIR || 'TestResults/home-v4';

async function settle(page) {
    await Promise.all([
        expect(page.locator('.books-canvas')).toHaveCSS('opacity','1'),
        expect(page.locator('.books-canvas')).toHaveAttribute('data-motion', 'settled', { timeout: 45000 })
    ]);
}

async function scrollTo(page, y) {
    await page.evaluate(top => new Promise(resolve => {
        window.scrollTo({ top, behavior: 'instant' });
        requestAnimationFrame(() => requestAnimationFrame(resolve));
    }), y);
    await settle(page);
}

test.beforeAll(async () => mkdir(out, { recursive: true }));

async function captureStudio(page) {
    await page.addInitScript(() => {
        window.__THREE_DEVTOOLS__ = new EventTarget();
        window.__studio = {};
        window.__THREE_DEVTOOLS__.addEventListener('observe', event => {
            const renderer = event.detail;
            if (!renderer.isWebGLRenderer || !renderer.domElement.matches('.books-canvas')) return;
            window.__rendererCount = (window.__rendererCount || 0) + 1;
            const render = renderer.render;
            renderer.render = function(scene, camera) {
                if (scene.name === 'Áurea persistent studio') Object.assign(window.__studio, {scene,camera,renderer});
                return render.call(this,scene,camera);
            };
        });
    });
}

async function atStory(page,p) {
    const y=await page.evaluate(p=>window.__aureaMetrics.scrollLength*p,p);
    await scrollTo(page,y);
}
async function identity(page) {
    return page.evaluate(()=>{
        const {scene,renderer}=window.__studio,model=scene.getObjectByName('InstitutionalBook');
        const textures=['leaf-recto','leaf-verso','page-right'].map(name=>model.getObjectByName(name).material.map.uuid);
        const materials=[];model.traverse(n=>{if(n.isMesh)for(const m of Array.isArray(n.material)?n.material:[n.material])materials.push(m);});
        return {renderer:window.__rendererCount,scene:scene.uuid,model:model.uuid,textures,
            pbr:materials.every(m=>m.isMeshStandardMaterial),
            artwork:[...new Set(materials.filter(m=>m.userData.fixedPigment))].map(m=>({name:m.name,color:m.color.getHexString(),map:m.map.uuid})),
            scale:model.parent.scale.toArray(),dimensions:model.userData.dimensions,geometries:renderer.info.memory.geometries};
    });
}
async function actualBounds(page,flags={}) {
    return page.evaluate(flags=>{
        const {scene,camera}=window.__studio,book=scene.getObjectByName('InstitutionalBook');
        let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
        if(flags.bounds!==false){
            const rect=document.querySelector('.books-canvas').getBoundingClientRect();
            scene.updateMatrixWorld(true);
            const vector=camera.position.clone();
            book.traverseVisible(node=>{if(!node.isMesh)return;const p=node.geometry.attributes.position;
                for(let i=0;i<p.count;i++){node.getVertexPosition(i,vector).applyMatrix4(node.matrixWorld).project(camera);const x=rect.left+(vector.x+1)*rect.width/2,y=rect.top+(1-vector.y)*rect.height/2;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
            });
        }
        const result={left,right,top,bottom,navHeight:document.querySelector('.press-header').getBoundingClientRect().height,noOverflow:document.documentElement.scrollWidth<=innerWidth};
        if(flags.story){
            const data=document.querySelector('.books-canvas').dataset;
            result.story={p:+data.progress,cover:+data.cover,leaf:+data.leaf,...window.__aureaMetrics};
            const wrapper=document.querySelector('.institutional-scene'),a=wrapper.getBoundingClientRect(),b=document.querySelector('#categorias').getBoundingClientRect();
            result.boundary={delta:a.bottom-b.top,overflow:getComputedStyle(wrapper).overflowY};
        }
        if(flags.leaf){
            const page=book.getObjectByName('leaf-recto'),p=page.geometry.attributes.position,n=page.geometry.attributes.normal;
            let length=0;const stride=page.geometry.parameters.widthSegments+1,row=Math.floor(page.geometry.parameters.heightSegments/2),first=row*stride;
            for(let i=first+1;i<first+stride;i++)length+=Math.hypot(p.getX(i)-p.getX(i-1),p.getY(i)-p.getY(i-1),p.getZ(i)-p.getZ(i-1));
            result.leaf={length,width:book.userData.dimensions.pageWidth,normalDelta:Math.abs(n.getX(first)-n.getX(first+Math.floor(stride/2))),depth:book.userData.dimensions.thickness};
        }
        if(flags.clearance){
            const letter=book.getObjectByName('leaf-verso'),guard=book.getObjectByName('left-guard'),v=camera.position.clone();
            let gap=Infinity;
            const count=letter.geometry.parameters.widthSegments;for(let i=0;i<=count;i++){
                const z=v.fromBufferAttribute(letter.geometry.attributes.position,i).applyMatrix4(letter.matrixWorld).z;
                guard.getVertexPosition(Math.round(i/count*guard.geometry.parameters.widthSegments),v);
                gap=Math.min(gap,z-v.applyMatrix4(guard.matrixWorld).z);
            }
            result.clearance=gap;
        }
        return result;
    },flags);
}

test('Prata: arte fixa, PBR seletivo, UV e microinteração na superfície',async({page,request})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
    await captureStudio(page);const response=await page.goto('/');expect(await response.text()).toContain('data-hero-version="silver"');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);await settle(page);
    await expect(page.locator('[data-finish],[data-auto-colors]')).toHaveCount(0);
    await expect(page.locator('.hero-editorial h1')).toHaveText('Cada páginaé uma porta.');
    await expect(page.locator('.hero-catalog')).toHaveAttribute('href','/Catalogo');
    const initial=await identity(page);expect(initial.pbr).toBe(true);expect(initial.renderer).toBe(1);expect(initial.artwork).toHaveLength(3);expect(initial.scale).toEqual([1,1,1]);
    const structure=await page.evaluate(()=>{
        const book=window.__studio.scene.getObjectByName('InstitutionalBook');
        const front=book.getObjectByName('front-surface'), back=book.getObjectByName('back-surface');
        const spine=book.getObjectByName('rounded-spine'), p=spine.geometry.attributes.position;
        return {
            crown:p.getX(0)-p.getX(Math.floor(spine.geometry.parameters.widthSegments/2)),
            frontUV:front.geometry.attributes.uv.getX(0), backUV:back.geometry.attributes.uv.getX(0),
            albedo:front.material.map.image.width, bump:front.material.bumpMap===front.material.map,
            layers:book.getObjectByName('right-stack').geometry.parameters.heightSegments,
            edge:book.getObjectByName('right-stack').material.map.name
        };
    });
    expect(structure).toMatchObject({albedo:974,bump:true,edge:'fore'});
    expect(structure.layers).toBe(36);
    expect(structure.crown).toBeGreaterThan(.1);
    expect(structure.frontUV).toBeLessThan(.01);expect(structure.backUV).toBeGreaterThan(.99);
    const camera=()=>page.evaluate(()=>window.__studio.camera.position.toArray());
    await page.mouse.move(200,350);await page.waitForTimeout(500);const before=await camera();
    await page.mouse.move(1220,490);await page.waitForTimeout(600);const after=await camera();
    expect(Math.abs(after[0]-before[0])).toBeGreaterThan(2);expect(await identity(page)).toEqual(initial);
    const silverRoot='/assets/home/institutional/silver/';
    for(const file of ['front-albedo','back-albedo','spine-albedo','left-page','right-page','pearl-studio']){
        const served=await (await request.get(silverRoot+file+'.webp')).body();
        const local=await readFile('Biblioteca.Web/wwwroot'+silverRoot+file+'.webp');
        expect(createHash('sha256').update(served).digest('hex')).toBe(createHash('sha256').update(local).digest('hex'));
    }
    expect(await page.evaluate(()=>window.__studio.scene.getObjectByName('satin'))).toBeUndefined();
    const background=await page.locator('.visual-stage').evaluate(e=>({image:getComputedStyle(e).backgroundImage,filter:getComputedStyle(e).filter,pseudo:getComputedStyle(e,'::before').content}));expect(background.image).toContain('silver/pearl-studio.webp');expect(background.filter).toBe('contrast(1.035) saturate(0.93)');expect(background.pseudo).toBe('none');
    await page.screenshot({path:`${out}/hero.png`});expect(errors).toEqual([]);
});

test('Prata: uma folha flexível, faces permanentes e limite estrutural antes das Categorias',async({page})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));await captureStudio(page);await page.goto('/');await expect(page.locator('body')).toHaveClass(/webgl-ready/);await settle(page);
    const initial=await identity(page),samples=[];
    for(const p of [0,.09,.27,.36,.43,.54,.565,.60,.70,.80,.88,.95,1,.80,.54,.27,0]){
        await atStory(page,p);const measured=await actualBounds(page,{bounds:p<=.80,story:true,leaf:p===.565,clearance:p===.80});const result=measured.story;samples.push(result);
        if(p<=.80){const bounds=measured;expect(bounds.top).toBeGreaterThan(bounds.navHeight+8);expect(bounds.bottom).toBeLessThan(900-14);expect(bounds.left).toBeGreaterThan(16);expect(bounds.right).toBeLessThan(1440-16);}
        const boundary=measured.boundary;expect(Math.abs(boundary.delta)).toBeLessThan(1);expect(boundary.overflow).toBe('clip');
        if(p===.565){const leaf=measured.leaf;expect(Math.abs(leaf.length-leaf.width)).toBeLessThan(.012);expect(leaf.normalDelta).toBeGreaterThan(.04);expect(leaf.depth).toBeCloseTo(.14);}
        if(p===.80) {
            const clearance=measured.clearance;
            expect(clearance).toBeGreaterThan(0);
        }
        if([.36,.54,.60,.80,.95,1].includes(p))await page.screenshot({path:`${out}/story-${p}.png`});
    }
    expect(await identity(page)).toEqual(initial);expect(samples.find(x=>x.p>.94).cover).toBe(1);expect(samples.find(x=>x.p>.94).leaf).toBe(1);
    expect(samples[10].editorial.letterEnd).toBeLessThan(.92);expect(samples[10].editorial.guideEnd).toBeLessThan(.92);
    await expect(page.locator('[data-paper="letter"]')).toContainText('Que cada página seja o início de uma nova descoberta.');await expect(page.locator('.reading-steps li')).toHaveCount(4);
    await page.locator('#categorias').scrollIntoViewIfNeeded();await expect(page.locator('.category-hit')).toHaveCount(7);await settle(page);
    let outside;
    // Scroll completion precedes the renderer's culling frame on software backends.
    await expect.poll(async()=>{
        outside=await page.evaluate(()=>({bottom:document.querySelector('.institutional-scene').getBoundingClientRect().bottom,visible:window.__studio.scene.getObjectByName('InstitutionalBook').parent.visible,drawCalls:window.__aureaMetrics.drawCalls}));
        return {visible:outside.visible,drawCalls:outside.drawCalls};
    }).toEqual({visible:false,drawCalls:0});
    expect(outside.bottom).toBeLessThan(1);expect(outside.visible).toBe(false);expect(outside.drawCalls).toBe(0);
    await writeFile(`${out}/framing.json`,JSON.stringify(samples,null,2));expect(errors).toEqual([]);
});

test('estante: teclado, trocas rápidas, cenários e links com IDs reais', async ({ page, request }) => {
    const categories = await (await request.get('/api/v1/categorias')).json();
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);

    const shelfY = await page.evaluate(() => Math.round(document.querySelector('#categorias').offsetTop + innerHeight * 0.28));
    await scrollTo(page, shelfY);

    const controls = page.locator('.category-hit');
    await expect(controls).toHaveCount(7);
    await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready','true');
    await page.keyboard.press('Tab');
    await controls.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(controls.nth(1)).toBeFocused();
    await expect(controls.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await settle(page);
    await page.screenshot({ path: `${out}/estante-fantasia.png` });

    // Rapid keyboard switching across categories stays deterministic
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(controls.nth(4)).toBeFocused();
    await expect(controls.nth(4)).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('End');
    await expect(controls.last()).toBeFocused();
    await page.keyboard.press('Home');
    await expect(controls.first()).toBeFocused();

    const links = await page.locator('.category-hit[data-url]').evaluateAll(elements => elements.map(e => new URL(e.dataset.url, location.origin).href));
    for (const url of links) {
        const id = Number(new URL(url).searchParams.get('categoriaId'));
        expect(categories.some(c => c.id === id)).toBe(true);
    }
});

test('Categorias CSS 3D: sete efeitos isolados e trajetórias sem colisões', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await page.locator('#categorias').scrollIntoViewIfNeeded();
    await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready', 'true');
    expect(await page.locator('#categorias canvas').evaluateAll(nodes=>nodes.every(canvas=>!canvas.getContext('webgl2')))).toBe(true);
    await expect(page.locator('.categories-header h2')).toHaveText('Universos literários.');
    await expect(page.locator('.categories-header')).not.toContainText('03');
    await expect(page.locator('.categories-intro')).toContainText('Cada gênero, uma nova descoberta.');
    const controls = page.locator('.category-hit');
    await expect(controls).toHaveCount(7);
    await controls.first().hover();
    await expect(controls.first()).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(700);
    await expect(page.locator('.category-volume [data-source]')).toHaveCount(0);
    await controls.nth(1).hover();
    await controls.first().hover();
    await page.waitForTimeout(600);
    await expect(controls.first()).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Tab');
    for (let index = 0; index < 7; index++) {
        await controls.nth(index).focus();
        await expect(controls.nth(index)).toHaveAttribute('aria-pressed', 'true');
        for (let sample = 0; sample < 9; sample++) {
            await page.waitForTimeout(75);
            const gaps = await page.locator('.category-volume').evaluateAll(volumes => {
                const rects = volumes.map(volume => {
                    const faces = [...volume.querySelectorAll('.face, .cap')].map(face => face.getBoundingClientRect());
                    return { left: Math.min(...faces.map(r => r.left)), right: Math.max(...faces.map(r => r.right)) };
                });
                return rects.slice(1).map((r, i) => r.left - rects[i].right);
            });
            expect(Math.min(...gaps)).toBeGreaterThan(-0.5);
        }
        await expect(page.locator('.category-slot.is-selected')).toHaveCount(1);
        expect(await page.locator('.category-slot:not(.is-selected)').evaluateAll(slots =>
            slots.flatMap(slot => slot.getAnimations({ subtree: true })).filter(a => a.playState === 'running').length)).toBe(0);
        const opacity = await page.locator('.category-slot').nth(index).locator('.front .heart-effect, .front .flame, .front .heat, .front .aurora, .front .gold-flow, .front .stars, .front .lights')
            .evaluate(element => getComputedStyle(element).opacity);
        expect(opacity).toBe(index===3?'0.86':'1');
        const activeTitle = page.locator('.category-title-strip .is-active').first();
        expect(await activeTitle.evaluate(e => getComputedStyle(e).color)).not.toBe('rgb(25, 23, 21)');
        if (index === 3) {
            await expect(page.locator('canvas.aurora')).toHaveAttribute('width','614');
        }
        if (index === 4) {
            const flow = page.locator('[data-category-kind="classicos"] .front .gold-flow');
            expect(await flow.evaluate(e => getComputedStyle(e).maskImage)).toContain('front-gold.png');
            expect(await flow.evaluate(e => getComputedStyle(e, '::before').animationPlayState)).toBe('running');
        }
        if (index === 5) {
            const flares = page.locator('[data-category-kind="infantojuvenil"] .front .star-flare');
            await expect(flares).toHaveCount(STAR_ATLAS.faces.front.length);
            expect(await flares.evaluateAll(es => new Set(es.map(e => getComputedStyle(e).opacity)).size)).toBeGreaterThan(3);
        }
        if (index === 6) {
            expect(await page.locator('[data-category-kind="terror-suspense"] .front .mist')
                .evaluate(e => getComputedStyle(e, '::before').animationPlayState)).toBe('running');
        }
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('.category-slot.is-selected')).toHaveCount(0);
    expect(await page.locator('svg.heat').first().evaluate(svg => svg.animationsPaused())).toBe(true);
    expect(await page.locator('svg.aurora').evaluateAll(es => es.every(e => e.animationsPaused()))).toBe(true);
    await expect(page.locator('.category-title-strip .is-active')).toHaveCount(0);
    expect(errors).toEqual([]);
});

test('mobile: layout, livro articulado, toque alternado na estante e navegação sem overflow', async ({ browser }) => {
    const context = await browser.newContext({
        baseURL: process.env.BASE_URL || `http://127.0.0.1:${process.env.E2E_PORT||5026}`,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true
    });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await settle(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `${out}/mobile-hero.png` });

    const offsets = await page.evaluate(() => ({
        h: innerHeight,
        sobre: document.querySelector('#sobre').offsetTop,
        shelf: document.querySelector('#categorias').offsetTop
    }));

    await atStory(page,.8);
    await page.screenshot({ path: `${out}/mobile-sobre.png` });
    for(const label of ['Carta','Guia','Livro aberto']) {
        const control=page.getByRole('button',{name:label,exact:true});
        await control.tap();
        await expect(control).toHaveAttribute('aria-pressed','true');
        await settle(page);
        await page.screenshot({ path: `${out}/mobile-sobre-${label}.png` });
    }

    await scrollTo(page, Math.round(offsets.shelf + offsets.h * 0.28));
    await page.screenshot({ path: `${out}/mobile-estante.png` });

    // First tap selects; second tap opens the catalog
    const sciFi = page.locator('.category-hit').nth(2);
    await sciFi.tap();
    await expect(sciFi).toHaveAttribute('aria-pressed', 'true');
    await settle(page);
    await page.waitForTimeout(750);

    await sciFi.tap();
    await expect(page).toHaveURL(/Catalogo/);
    await context.close();
});

test('Prata: enquadramento integral nas quatro resoluções solicitadas',async({page})=>{
    await captureStudio(page);await page.goto('/');await expect(page.locator('body')).toHaveClass(/webgl-ready/);const records=[];
    for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[390,844]]){
        await page.setViewportSize({width,height});await page.waitForTimeout(180);
        for(const p of [0,.27,.36,.43,.54,.60,.70,.80,.88]){
            await atStory(page,p);const bounds=await actualBounds(page);records.push({width,height,p,...bounds});
            // At .88 the sticky scene is leaving its clipped chapter; it may pass behind the opaque navbar.
            if(p<=.80){expect(bounds.top).toBeGreaterThan(bounds.navHeight+8);expect(bounds.bottom).toBeLessThan(height-10);expect(bounds.left).toBeGreaterThan(10);expect(bounds.right).toBeLessThan(width-10);}
            expect(bounds.noOverflow).toBe(true);
            if(p===0||p===.54||p===.80)await page.screenshot({path:`${out}/${width}x${height}-${p}.png`});
        }
    }await writeFile(`${out}/responsive-framing.json`,JSON.stringify(records,null,2));
});

test('movimento reduzido: arte fixa e interações localizadas suspensas',async({page})=>{
    await page.emulateMedia({reducedMotion:'reduce'});await captureStudio(page);await page.goto('/');await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await settle(page);
    const pose=()=>page.evaluate(()=>window.__studio.camera.matrixWorld.toArray());
    const before=await pose();
    await page.mouse.move(750,400);await page.waitForTimeout(300);expect(await pose()).toEqual(before);
    await page.getByRole('link',{name:'Sobre',exact:true}).click();await settle(page);await expect(page.locator('.books-canvas')).toHaveAttribute('data-phase','reading');await expect(page.getByRole('heading',{name:'Caro leitor,'})).toHaveCount(1);await page.screenshot({path:`${out}/reduced-motion.png`});
});

test('sem WebGL mantém conteúdo, categorias e acesso ao catálogo', async ({ page }) => {
    await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
            return /^webgl/.test(type) ? null : get.call(this, type, ...args);
        };
    });
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/no-webgl/);
    await expect(page.locator('[data-paper="letter"]')).toBeVisible();
    await expect(page.locator('[data-paper="guide"]')).toBeVisible();
    await page.locator('.main-nav [href="#categorias"]').click();
    await expect(page.locator('.category-hit').first()).toBeInViewport();
    await page.screenshot({ path: `${out}/fallback.png` });
    await page.locator('.collection-actions a').click();
    await expect(page).toHaveURL(/Catalogo/);
});

test('sem JavaScript oferece sete lombadas e acesso ao acervo no Razor atualizado', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
        const page = await context.newPage();
        await page.goto(process.env.BASE_URL || `http://127.0.0.1:${process.env.E2E_PORT||5026}/`);
        await page.locator('.main-nav [href="#categorias"]').click();
        await expect(page.locator('.category-static img'),
            'O servidor deve carregar o Razor atualizado; não reiniciar automaticamente.').toHaveCount(7);
        await page.locator('#categorias').getByRole('link', { name: 'Explorar o acervo', exact: true }).click();
        await expect(page).toHaveURL(/Catalogo/);
    } finally { await context.close(); }
});

test('Razor Prata sem JavaScript: carta integral e guia sem cortes no fallback canônico',async({browser})=>{
    const source=await readFile('Biblioteca.Web/Views/Home/Index.cshtml','utf8');
    const html=source.slice(source.indexOf('<div class="book-experience"')).replaceAll('~/','/');
    const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
    try{
        const page=await context.newPage();
        await page.route('**/v5-source-fallback',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/css/home-v4.css"><link rel="stylesheet" href="/css/home-nojs.css"><body class="aurea-home" data-nav-theme="hero">${html}</body>`}));
        await page.goto(`${process.env.BASE_URL||`http://127.0.0.1:${process.env.E2E_PORT||5026}`}/v5-source-fallback`);
        await page.locator('[data-paper="letter"]').scrollIntoViewIfNeeded();
        await expect(page.locator('[data-paper="letter"]')).toContainText('Boa leitura,');
        await expect(page.locator('.signature')).toHaveText('Biblioteca Áurea');
        await expect(page.locator('.reading-steps li')).toHaveCount(4);
        await page.screenshot({path:`${out}/canonical-nojs.png`});
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }finally{await context.close();}
});

test('Categorias: ambiente e título acompanham o mesmo gênero ativo e retornam ao neutro',async({page})=>{
    await page.goto('/');await page.locator('#categorias').scrollIntoViewIfNeeded();
    await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready','true');
    const expected=['romance','fantasia','ficcao','aventura','classicos','infantojuvenil','terror-suspense'];
    const controls=page.locator('.category-hit');
    await page.keyboard.press('Tab');
    for(let i=0;i<7;i++){
        await controls.nth(i).focus();
        await expect(controls.nth(i)).toHaveAttribute('aria-pressed','true');
        await expect(page.locator('#categorias')).toHaveAttribute('data-genre-scene',expected[i]);
        await page.waitForTimeout(720);
        await expect(page.locator('.active-genre-label')).toHaveText(await controls.nth(i).getAttribute('aria-label'));
        await expect(page.locator('[data-scene="'+expected[i]+'"]')).toHaveCSS('opacity','1');
        const colors=await page.locator('.category-title-strip > span:not(.is-active)').evaluateAll(es=>es.map(e=>getComputedStyle(e).color));
        expect(new Set(colors).size).toBe(1);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#categorias')).not.toHaveAttribute('data-genre-active','true');
    await expect.poll(()=>page.locator('.genre-atmosphere [data-scene]').evaluateAll(ls=>ls.every(l=>getComputedStyle(l).opacity==='0'))).toBe(true);
});

test('Minha biblioteca usa autenticação existente com CSRF e feedback acessível', async ({ page }) => {
    await page.goto('/');
    await page.locator('.library-link').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByLabel('E-mail do leitor ou usuário administrativo').fill('acesso-inexistente');
    await page.getByLabel('Senha', { exact: true }).fill('credencial-invalida');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Verifique seu acesso');
    await expect(page.getByLabel('Senha', { exact: true })).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('recursos locais, cabeçalhos seguros e ausência de categoria não retorna todo o acervo', async ({ request }) => {
    const response = await request.get('/');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-security-policy']).toBe("default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'");
    const catalog = await request.get('/Catalogo?categoriaId=2147483647');
    expect(catalog.status()).toBe(200);
    expect(await catalog.text()).toContain('Nenhum livro encontrado');
    expect((await request.get('/health/live')).status()).toBe(200);
    expect((await request.get('/health/ready')).status()).toBe(200);
});
