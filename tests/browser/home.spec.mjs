import { test, expect } from '@playwright/test';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import {createHash} from 'node:crypto';

const out = process.env.EVIDENCE_DIR || 'TestResults/home-v4';

async function settle(page) {
    await expect(page.locator('.books-canvas')).toHaveCSS('opacity','1');
    await expect(page.locator('.books-canvas')).toHaveAttribute('data-motion', 'settled', { timeout: 45000 });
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
            if (!renderer.isWebGLRenderer) return;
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
async function actualBounds(page){
    return page.evaluate(()=>{
        const {scene,camera}=window.__studio,book=scene.getObjectByName('InstitutionalBook'),rect=document.querySelector('.books-canvas').getBoundingClientRect();
        scene.updateMatrixWorld(true);let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
        const vector=camera.position.clone();
        book.traverse(node=>{if(!node.isMesh)return;const p=node.geometry.attributes.position;
            for(let i=0;i<p.count;i++){vector.set(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(node.matrixWorld).project(camera);const x=rect.left+(vector.x+1)*rect.width/2,y=rect.top+(1-vector.y)*rect.height/2;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
        });return {left,right,top,bottom,navHeight:document.querySelector('.press-header').getBoundingClientRect().height};
    });
}

test('Ofélia: arte fixa, PBR seletivo, UV e microinteração na superfície',async({page,request})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
    await captureStudio(page);const response=await page.goto('/');expect(await response.text()).toContain('data-hero-version="ophelia"');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);await settle(page);
    await expect(page.locator('[data-finish],[data-auto-colors]')).toHaveCount(0);
    await expect(page.getByRole('heading',{name:'Uma biblioteca virtual feita para você.'})).toBeVisible();
    await expect(page.getByRole('link',{name:'Explorar o acervo',exact:true})).toHaveAttribute('href','/Catalogo');
    const initial=await identity(page);expect(initial.pbr).toBe(true);expect(initial.renderer).toBe(1);expect(initial.artwork).toHaveLength(3);expect(initial.scale).toEqual([1,1,1]);
    const structure=await page.evaluate(()=>{
        const book=window.__studio.scene.getObjectByName('InstitutionalBook'),spine=book.getObjectByName('rounded-spine'),p=spine.geometry.attributes.position,n=spine.geometry.attributes.normal;
        const samples=[];for(let i=0;i<p.count;i+=99)samples.push(p.getX(i)*n.getX(i)+p.getZ(i)*n.getZ(i));
        const front=book.getObjectByName('front-surface'),mat=front.material,backFoil=book.getObjectByName('back-gold-curve').geometry.attributes.position;
        return {backFoilMirrored:backFoil.getX(0)>backFoil.getX(backFoil.count-1),outward:samples.every(v=>v>0),fixed:mat.userData.fixedPigment,normal:!!mat.normalMap,roughness:!!mat.roughnessMap,metal:!!mat.metalnessMap,ao:!!mat.aoMap,uvTop:front.geometry.attributes.uv.getY(0),relief:Math.max(...front.geometry.attributes.position.array.filter((_,i)=>i%3===2))};
    });
    expect(structure).toMatchObject({backFoilMirrored:true,outward:true,fixed:true,normal:true,roughness:true,metal:true,ao:true,uvTop:0});expect(structure.relief).toBeGreaterThan(.001);
    await page.mouse.move(650,350);await page.waitForTimeout(450);const before=await page.evaluate(()=>{const u=window.__studio.scene.getObjectByName('front-surface').material.userData.artUniforms;return {time:u.uArtTime.value,cursor:u.uArtCursor.value.toArray()};});
    await page.mouse.move(820,460);await page.waitForTimeout(600);const after=await page.evaluate(()=>{const u=window.__studio.scene.getObjectByName('front-surface').material.userData.artUniforms;return {time:u.uArtTime.value,cursor:u.uArtCursor.value.toArray(),strength:u.uArtStrength.value};});
    expect(after.time).toBeGreaterThan(before.time);expect(after.cursor).not.toEqual(before.cursor);expect(after.strength).toBeGreaterThan(0);expect(await identity(page)).toEqual(initial);
    const manifest=await (await request.get('/assets/home/institutional/ophelia/artwork.json')).json();expect(manifest.sources).toHaveLength(10);
    const bg=await (await request.get('/assets/home/institutional/ophelia/background-hero.png')).body();expect(createHash('sha256').update(bg).digest('hex')).toBe(manifest.sources.find(s=>s.name==='background-hero.png').sha256);
    const background=await page.locator('.visual-stage').evaluate(e=>({image:getComputedStyle(e).backgroundImage,filter:getComputedStyle(e).filter,pseudo:getComputedStyle(e,'::before').content}));expect(background.image).toContain('ophelia/background-hero.png');expect(background.filter).toBe('none');expect(background.pseudo).toBe('none');
    await page.screenshot({path:`${out}/hero.png`});expect(errors).toEqual([]);
});

test('Ofélia: uma folha flexível, faces permanentes e limite estrutural antes das Categorias',async({page})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));await captureStudio(page);await page.goto('/');await expect(page.locator('body')).toHaveClass(/webgl-ready/);await settle(page);
    const initial=await identity(page),samples=[];
    for(const p of [0,.09,.27,.36,.43,.54,.565,.60,.70,.80,.88,.95,1,.80,.54,.27,0]){
        await atStory(page,p);const result=await page.evaluate(()=>({p:+document.querySelector('.books-canvas').dataset.progress,cover:+document.querySelector('.books-canvas').dataset.cover,leaf:+document.querySelector('.books-canvas').dataset.leaf,...window.__aureaMetrics}));samples.push(result);
        if(p<=.88){const bounds=await actualBounds(page);expect(bounds.top).toBeGreaterThan(bounds.navHeight+8);expect(bounds.bottom).toBeLessThan(900-14);expect(bounds.left).toBeGreaterThan(16);expect(bounds.right).toBeLessThan(1440-16);}
        const boundary=await page.evaluate(()=>{const wrapper=document.querySelector('.institutional-scene'),a=wrapper.getBoundingClientRect(),b=document.querySelector('#categorias').getBoundingClientRect();return {delta:a.bottom-b.top,overflow:getComputedStyle(wrapper).overflowY};});expect(Math.abs(boundary.delta)).toBeLessThan(1);expect(boundary.overflow).toBe('clip');
        if(p===.565){const leaf=await page.evaluate(()=>{const book=window.__studio.scene.getObjectByName('InstitutionalBook'),page=book.getObjectByName('leaf-recto'),p=page.geometry.attributes.position,n=page.geometry.attributes.normal;let length=0;for(let i=12*65+1;i<13*65;i++)length+=Math.hypot(p.getX(i)-p.getX(i-1),p.getY(i)-p.getY(i-1),p.getZ(i)-p.getZ(i-1));return {length,width:book.userData.dimensions.pageWidth,normalDelta:Math.abs(n.getX(12*65)-n.getX(12*65+32)),depth:book.getObjectByName('right-stack').scale.z};});expect(Math.abs(leaf.length-leaf.width)).toBeLessThan(.012);expect(leaf.normalDelta).toBeGreaterThan(.04);expect(leaf.depth).toBe(.135);}
        if([.36,.54,.60,.80,.95,1].includes(p))await page.screenshot({path:`${out}/story-${p}.png`});
    }
    expect(await identity(page)).toEqual(initial);expect(samples.find(x=>x.p>.94).cover).toBe(1);expect(samples.find(x=>x.p>.94).leaf).toBe(1);
    expect(samples[10].editorial.letterEnd).toBeLessThan(.92);expect(samples[10].editorial.guideEnd).toBeLessThan(.92);
    await expect(page.locator('[data-paper="letter"]')).toContainText('Que cada página seja o início de uma nova descoberta.');await expect(page.locator('.reading-steps li')).toHaveCount(4);
    await page.locator('#categorias').scrollIntoViewIfNeeded();await expect(page.locator('.category-hit')).toHaveCount(7);await settle(page);
    const outside=await page.evaluate(()=>({bottom:document.querySelector('.institutional-scene').getBoundingClientRect().bottom,visible:window.__studio.scene.getObjectByName('InstitutionalBook').parent.visible,drawCalls:window.__aureaMetrics.drawCalls}));expect(outside.bottom).toBeLessThan(1);expect(outside.visible).toBe(false);expect(outside.drawCalls).toBe(0);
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
    await expect(page.locator('#categorias canvas')).toHaveCount(0);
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
        const opacity = await page.locator('.category-slot').nth(index).locator('.front .heart-effect, .front .flame, .front .heat, .front .foil, .front .stars, .front .lights')
            .evaluate(element => getComputedStyle(element).opacity);
        expect(opacity).toBe('1');
        const activeTitle = page.locator('.category-title-strip .is-active').first();
        expect(await activeTitle.evaluate(e => getComputedStyle(e).color)).not.toBe('rgb(25, 23, 21)');
        if (index === 3) {
            expect(await page.locator('svg.aurora').first().evaluate(svg => svg.animationsPaused())).toBe(false);
        }
        if (index === 4) {
            const flow = page.locator('[data-category-kind="classicos"] .front .gold-flow');
            expect(await flow.evaluate(e => getComputedStyle(e).maskImage)).toContain('front-gold.png');
            expect(await flow.evaluate(e => getComputedStyle(e, '::before').animationPlayState)).toBe('running');
        }
        if (index === 5) {
            const flares = page.locator('[data-category-kind="infantojuvenil"] .front .star-flare');
            await expect(flares).toHaveCount(42);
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
        baseURL: process.env.BASE_URL || 'http://127.0.0.1:5026',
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

    await scrollTo(page, Math.round(offsets.sobre + offsets.h * 0.32));
    await page.screenshot({ path: `${out}/mobile-sobre.png` });

    await scrollTo(page, Math.round(offsets.shelf + offsets.h * 0.28));
    await page.screenshot({ path: `${out}/mobile-estante.png` });

    // First tap selects; second tap on same item deselects
    const sciFi = page.locator('.category-hit').nth(2);
    await sciFi.tap();
    await expect(sciFi).toHaveAttribute('aria-pressed', 'true');
    await settle(page);
    await page.waitForTimeout(750);

    await sciFi.tap();
    await settle(page);
    await expect(sciFi).toHaveAttribute('aria-pressed', 'false');

    await page.getByRole('link', { name: 'Acervo', exact: true }).click();
    await expect(page).toHaveURL(/Catalogo/);
    await context.close();
});

test('Ofélia: enquadramento integral nas quatro resoluções solicitadas',async({page})=>{
    await captureStudio(page);await page.goto('/');await expect(page.locator('body')).toHaveClass(/webgl-ready/);const records=[];
    for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[390,844]]){
        await page.setViewportSize({width,height});await page.waitForTimeout(180);
        for(const p of [0,.27,.36,.43,.54,.60,.70,.80,.88]){
            await atStory(page,p);const bounds=await actualBounds(page);records.push({width,height,p,...bounds});
            expect(bounds.top).toBeGreaterThan(bounds.navHeight+8);expect(bounds.bottom).toBeLessThan(height-10);expect(bounds.left).toBeGreaterThan(10);expect(bounds.right).toBeLessThan(width-10);
            expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
            if(p===0||p===.54||p===.80)await page.screenshot({path:`${out}/${width}x${height}-${p}.png`});
        }
    }await writeFile(`${out}/responsive-framing.json`,JSON.stringify(records,null,2));
});

test('movimento reduzido: arte fixa e interações localizadas suspensas',async({page})=>{
    await page.emulateMedia({reducedMotion:'reduce'});await captureStudio(page);await page.goto('/');await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await page.mouse.move(750,400);await page.waitForTimeout(300);expect(await page.evaluate(()=>window.__studio.scene.getObjectByName('front-surface').material.userData.artUniforms.uArtStrength.value)).toBe(0);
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
    await page.getByRole('link', { name: 'Categorias', exact: true }).click();
    await expect(page.locator('.category-hit').first()).toBeInViewport();
    await page.screenshot({ path: `${out}/fallback.png` });
    await page.getByRole('link', { name: 'Acervo', exact: true }).click();
    await expect(page).toHaveURL(/Catalogo/);
});

test('sem JavaScript oferece sete lombadas e acesso ao acervo no Razor atualizado', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
        const page = await context.newPage();
        await page.goto(process.env.BASE_URL || 'http://127.0.0.1:5026/');
        await page.getByRole('link', { name: 'Categorias', exact: true }).click();
        await expect(page.locator('.category-static img'),
            'O servidor deve carregar o Razor atualizado; não reiniciar automaticamente.').toHaveCount(7);
        await page.locator('#categorias').getByRole('link', { name: 'Explorar o acervo', exact: true }).click();
        await expect(page).toHaveURL(/Catalogo/);
    } finally { await context.close(); }
});

test('Razor Ofélia sem JavaScript: carta integral e guia sem cortes no fallback canônico',async({browser})=>{
    const source=await readFile('Biblioteca.Web/Views/Home/Index.cshtml','utf8');
    const html=source.slice(source.indexOf('<div class="book-experience"')).replaceAll('~/','/');
    const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
    try{
        const page=await context.newPage();
        await page.route('**/v5-source-fallback',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/css/home-v4.css"><link rel="stylesheet" href="/css/home-nojs.css"><body class="aurea-home" data-nav-theme="hero">${html}</body>`}));
        await page.goto(`${process.env.BASE_URL||'http://127.0.0.1:5026'}/v5-source-fallback`);
        await page.locator('[data-paper="letter"]').scrollIntoViewIfNeeded();
        await expect(page.locator('[data-paper="letter"]')).toContainText('Boa leitura,');
        await expect(page.locator('.signature')).toHaveText('Biblioteca Áurea');
        await expect(page.locator('.reading-steps li')).toHaveCount(4);
        await page.screenshot({path:`${out}/canonical-nojs.png`});
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }finally{await context.close();}
});

test('Categorias: ambiente e título acompanham o mesmo gênero ativo e retornam ao neutro',async({page})=>{
    await page.goto('/');await page.locator('#categorias').scrollIntoViewIfNeeded();await expect(page.locator('.category-hit')).toHaveCount(7);
    const expected=['#b2121f','#3e1829','#c5ad9e','#f0d7c6','#fae4c1','#112e46','#320a0d'];
    const inks=['#fde6c2','#ca7d1b','#43291b','#383b23','#343c30','#f5d99f','#c57615'];
    const controls=page.locator('.category-hit');
    for(let i=0;i<7;i++){
        await controls.nth(i).focus();await expect(controls.nth(i)).toHaveAttribute('aria-pressed','true');await expect(page.locator('#categorias')).toHaveAttribute('data-genre-active','true');await page.waitForTimeout(720);
        const state=await page.locator('#categorias').evaluate(e=>({background:e.style.getPropertyValue('--genre-environment-bg'),ink:e.style.getPropertyValue('--genre-environment-ink'),active:[...e.querySelectorAll('.category-title-strip .is-active')].map(t=>getComputedStyle(t).getPropertyValue('--genre-color').trim()),others:[...e.querySelectorAll('.category-title-strip span:not(.is-active)')].map(t=>getComputedStyle(t).color)}));
        expect(state.background).toBe(expected[i]);expect(state.active).toEqual([inks[i],inks[i]]);expect(new Set(state.others).size).toBe(1);
        await page.screenshot({path:`${out}/category-${i}.png`});
    }
    await page.keyboard.press('Escape');await expect(page.locator('#categorias')).not.toHaveAttribute('data-genre-active','true');await page.waitForTimeout(700);
    expect(await page.locator('#categorias').evaluate(e=>getComputedStyle(e,'::before').opacity)).toBe('0');await page.screenshot({path:`${out}/categories-neutral.png`});
});

test('Minha biblioteca usa autenticação existente com CSRF e feedback acessível', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Minha biblioteca' }).click();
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
