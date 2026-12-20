import {test,expect} from '@playwright/test';

async function ready(page){
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
}

test('prévias completas precedem o JavaScript e são substituídas por frames válidos',async({page})=>{
    let release;
    const gate=new Promise(resolve=>{release=resolve});
    await page.route('**/js/home/home.js*',async route=>{await gate;await route.continue()});
    await page.goto('/',{waitUntil:'commit'});
    await expect(page.locator('.hero-poster img')).toBeVisible();
    await expect(page.locator('.book-preview')).toHaveCount(35);
    await expect(page.locator('.exhibition a[href^="/Catalogo"]')).toHaveCount(35);
    await expect.poll(()=>page.locator('.hero-poster img').evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);
    release();
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await expect(page.locator('.hero-poster')).toBeHidden();
    await page.locator('#categorias').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
    await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready','true');
    expect(await page.locator('.category-volume [data-source]').count()).toBe(0);
    await expect(page.locator('.category-hit:disabled')).toHaveCount(0);
    await page.keyboard.press('Tab');
    await page.locator('.category-hit').first().focus();
    for(let i=0;i<7;i++){
        await expect(page.locator('.category-hit').nth(i)).toHaveAttribute('aria-pressed','true');
        if(i<6)await page.keyboard.press('ArrowRight');
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#categorias')).not.toHaveAttribute('data-genre-active','true');
});

test('recarregamento começa na Hero e preserva âncoras intencionais',async({page})=>{
    await ready(page);
    await page.locator('#acervo').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
    expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(1000);
    await page.reload();
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    expect(await page.evaluate(()=>scrollY)).toBe(0);
    await page.locator('#acervo').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
    const position=await page.evaluate(()=>scrollY);
    await page.goto('/Catalogo');
    await page.goBack();
    await expect.poll(()=>page.evaluate(()=>scrollY)).toBeCloseTo(position,0);
    await page.goto('/#categorias');
    await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready','true');
    expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(1000);
    await page.reload();
    await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready','true');
    expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(1000);
});

test('perda de contexto mantém obras, páginas e links acessíveis',async({page})=>{
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await ready(page);
    await page.evaluate(()=>document.querySelector('.books-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await expect(page.locator('body')).toHaveClass(/no-webgl/);
    await expect(page.locator('[data-reading-transcript]')).toBeVisible();
    await page.locator('#acervo').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
    await expect(page.locator('.exhibition')).toHaveAttribute('data-render-state','ready');
    await page.evaluate(()=>document.querySelector('.exhibition canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await expect(page.locator('.exhibition')).toHaveAttribute('data-render-state','fallback');
    await expect(page.locator('.exhibition a')).toHaveCount(35);
    await expect(page.locator('[data-presented]')).toHaveCount(0);
    expect(errors).toEqual([]);
});

test('capacidades opcionais ausentes mantêm imagens e CSP',async({page})=>{
    const violations=[];
    await page.addInitScript(()=>{
        window.createImageBitmap=undefined;
        Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>undefined});
        Object.defineProperty(Navigator.prototype,'connection',{get:()=>undefined});
    });
    page.on('console',message=>{if(/Content Security Policy|Refused to/.test(message.text()))violations.push(message.text())});
    await ready(page);
    await page.locator('#categorias').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
    await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready','true');
    expect(violations).toEqual([]);
});

test('tamanhos de viewport e movimento reduzido preservam navegação sem overflow',async({page})=>{
    await ready(page);
    for(const [width,height] of [[320,568],[390,844],[820,1180],[1180,820],[1366,768],[2560,1080],[3840,2160]]){
        await page.setViewportSize({width,height});
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        await expect(page.locator('.main-nav a')).toHaveCount(4);
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.locator('#epilogo').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
    await expect(page.locator('#epilogo .awaiting-ink')).toHaveCount(0);
    await expect(page.locator('#epilogo text[mask]')).toHaveCount(0);
});
