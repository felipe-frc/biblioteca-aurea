import { test, expect } from '@playwright/test';
import { mkdir, writeFile, readFile } from 'node:fs/promises';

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
            materials:materials.every(m=>m.isMeshStandardMaterial),
            chromatic:[...new Set(materials.filter(m=>m.userData.chromatic))].length,
            ivory:materials.find(m=>m.name==='ivory-linen').color.getHexString(),
            gold:materials.find(m=>m.name==='gold-foil').color.getHexString(),
            scale:model.parent.scale.toArray(),nodes:renderer.info.memory.geometries};
    });
}

test('Hero V5: GLB PBR, Aurora automática/manual e pigmentação seletiva',async({page})=>{
    const errors=[],httpErrors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource:'))errors.push(m.text());});
    page.on('response',r=>{if(r.status()>=400)httpErrors.push({status:r.status(),path:new URL(r.url()).pathname});});
    await captureStudio(page);const response=await page.goto('/');
    const currentRazor=(await response.text()).includes('data-hero-version="5"');await expect(page.locator('body')).toHaveClass(/webgl-ready/);await settle(page);
    const initial=await identity(page);expect(initial.materials).toBe(true);expect(initial.chromatic).toBe(2);
    expect(initial.renderer).toBe(1);expect(initial.scale).toEqual([1,1,1]);
    await page.screenshot({path:`${out}/hero-midnight.png`});
    await expect(page.locator('button[data-finish="vinho"]')).toHaveAttribute('aria-pressed','true',{timeout:10000});await settle(page);
    await page.screenshot({path:`${out}/hero-vinho.png`});
    await expect(page.locator('button[data-finish="dourado"]')).toHaveAttribute('aria-pressed','true',{timeout:10000});await settle(page);
    await page.screenshot({path:`${out}/hero-dourado.png`});
    await page.locator('[data-auto-colors]').click();await expect(page.locator('[data-auto-colors]')).toHaveAttribute('aria-pressed','true');
    await page.locator('button[data-finish="midnight"]').click();await settle(page);
    const final=await identity(page);expect(final).toEqual(initial);
    await page.waitForTimeout(6200);await expect(page.locator('button[data-finish="midnight"]')).toHaveAttribute('aria-pressed','true');
    await page.locator('[data-auto-colors]').click();
    const legacy=httpErrors.filter(r=>!currentRazor&&r.status===404&&r.path==='/assets/home/hero-about/celestial/front.png');
    expect(httpErrors.filter(r=>!legacy.includes(r))).toEqual([]);
    if(!currentRazor)test.info().annotations.push({type:'runtime-limitation',description:'O processo ativo serve Razor anterior; o JS aplica V5. Fallback V5 sem JS validado separadamente do source, sem reiniciar o servidor.'});
    await writeFile(`${out}/runtime-state.json`,JSON.stringify({currentRazor,legacyRequests:legacy},null,2));
    expect(errors).toEqual([]);
});

test('V5: uma folha com faces permanentes, câmera reversível e enquadramento integral',async({page})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));await captureStudio(page);await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);await settle(page);await page.locator('[data-auto-colors]').click();
    const initial=await identity(page),samples=[];
    for(const p of [0,.09,.27,.36,.43,.52,.60,.70,.80,.88,.95,1,.80,.52,.27,0]){
        await atStory(page,p);const result=await page.evaluate(()=>({p:+document.querySelector('.books-canvas').dataset.progress,cover:+document.querySelector('.books-canvas').dataset.cover,leaf:+document.querySelector('.books-canvas').dataset.leaf,...window.__aureaMetrics}));samples.push(result);
        if(p<=.88){expect(result.bounds.top).toBeGreaterThan(result.navHeight+10);expect(result.bounds.bottom).toBeLessThan(900-15);expect(result.bounds.left).toBeGreaterThan(20);expect(result.bounds.right).toBeLessThan(1440-20);}
        if([.36,.52,.60,.80,1].includes(p))await page.screenshot({path:`${out}/story-${p}.png`});
    }
    expect(await identity(page)).toEqual(initial);expect(samples.find(x=>x.p>.94).cover).toBe(1);expect(samples.find(x=>x.p>.94).leaf).toBe(1);
    expect(samples[11].editorial.letterEnd).toBeLessThan(.92);expect(samples[11].editorial.guideEnd).toBeLessThan(.92);
    await expect(page.locator('[data-paper="letter"]')).toContainText('Que cada página seja o início de uma nova descoberta.');
    await expect(page.locator('.reading-steps li')).toHaveCount(4);
    await page.locator('#categorias').scrollIntoViewIfNeeded();await expect(page.locator('.category-hit')).toHaveCount(7);
    expect(await page.locator('.books-canvas').evaluate(e=>getComputedStyle(e).clipPath)).toContain('900px');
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

test('V5: enquadramento desktop, mobile e paisagem durante toda a abertura',async({page})=>{
    await page.goto('/');await expect(page.locator('body')).toHaveClass(/webgl-ready/);await page.locator('[data-auto-colors]').click();
    const records=[];
    for(const [width,height] of [[1280,720],[390,844],[320,640],[844,390]]){
        await page.setViewportSize({width,height});await page.waitForTimeout(150);
        for(const p of [0,.27,.36,.43,.52,.60,.70,.80,.88]){
            await atStory(page,p);const metrics=await page.evaluate(()=>window.__aureaMetrics);records.push({width,height,p,...metrics});
            expect(metrics.bounds.top).toBeGreaterThan(metrics.navHeight+9);expect(metrics.bounds.bottom).toBeLessThan(height-10);
            expect(metrics.bounds.left).toBeGreaterThan(10);expect(metrics.bounds.right).toBeLessThan(width-10);
            expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
            if(p===0||p===.52||p===.80)await page.screenshot({path:`${out}/${width}x${height}-${p}.png`});
        }
    }
    await writeFile(`${out}/responsive-framing.json`,JSON.stringify(records,null,2));
});

test('movimento reduzido: sem Aurora automática, mesma abertura e texto acessível',async({page})=>{
    await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await page.waitForTimeout(6500);await expect(page.locator('button[data-finish="midnight"]')).toHaveAttribute('aria-pressed','true');
    await page.getByRole('link',{name:'Sobre',exact:true}).click();await settle(page);
    await expect(page.locator('.books-canvas')).toHaveAttribute('data-phase','reading');
    await expect(page.getByRole('heading',{name:'Caro leitor,'})).toHaveCount(1);
    await page.screenshot({path:`${out}/reduced-motion.png`});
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

test('Razor V5 sem JavaScript: carta integral e guia sem cortes no fallback canônico',async({browser})=>{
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
