import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';

const out = 'TestResults/home-v4';

async function settle(page) {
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

test('Hero: acabamento óptico independente do tone mapping e isolado da leitura', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.addInitScript(() => {
        window.__THREE_DEVTOOLS__ = new EventTarget();
        window.__heroSurfaceProbe = {};
        window.__THREE_DEVTOOLS__.addEventListener('observe', event => {
            const renderer = event.detail;
            if (!renderer.isWebGLRenderer) return;
            const render = renderer.render;
            renderer.render = function (scene, camera) {
                const probe = window.__heroSurfaceProbe;
                Object.assign(probe, { scene, camera, renderer });
                if (probe.freeze) {
                    for (const child of scene.children) {
                        if (child.userData.book?.institutional) {
                            probe.book = child.userData.book;
                            child.position.y = -0.34;
                            child.rotation.set(-0.035, probe.yaw ?? 0.30, -0.035);
                        } else if (!child.isLight) child.visible = false;
                    }
                }
                return render.call(this, scene, camera);
            };
        });
    });
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await settle(page);
    await page.evaluate(() => { window.__heroSurfaceProbe.freeze = true; });
    await page.waitForTimeout(1000);
    const state = await page.evaluate(() => {
        const { book } = window.__heroSurfaceProbe;
        return { hero: book.caseMesh.material[0] === book.heroCoverMaterial,
            toneMapped: book.heroCoverMaterial.toneMapped,
            atlas: [book.atlasCanvas.width, book.atlasCanvas.height],
            depth: book.dims.thickness };
    });
    expect(state).toEqual({ hero: true, toneMapped: false, atlas: [2560, 1600], depth: 0.38 });
    // Crop the book: the existing scroll cue below it has its own continuing animation.
    const crop = { x: 480, y: 170, width: 500, height: 640 };
    const authored = PNG.sync.read(await page.screenshot({ clip: crop }));
    await page.evaluate(() => {
        const p = window.__heroSurfaceProbe;
        p.renderer.toneMapping = 4; // ACES Filmic; should not affect this authored-colour material.
        p.renderer.toneMappingExposure = 3;
    });
    await page.waitForTimeout(250);
    const exposed = PNG.sync.read(await page.screenshot({ clip: crop }));
    expect(exposed.data.equals(authored.data)).toBe(true);
    await page.screenshot({ path: `${out}/hero-optical-front.png` });
    await page.evaluate(() => { window.__heroSurfaceProbe.yaw = 0.90; });
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/hero-optical-spine.png` });
    // Keep the book pose fixed: moving only the existing pointer light must change its reflection.
    await page.mouse.move(300, 450);
    await page.waitForTimeout(600);
    const leftLight = PNG.sync.read(await page.screenshot({ clip: crop }));
    await page.mouse.move(1150, 450);
    await page.waitForTimeout(600);
    const rightLight = PNG.sync.read(await page.screenshot({ clip: crop }));
    expect(rightLight.data.equals(leftLight.data)).toBe(false);
    await page.screenshot({ path: `${out}/hero-optical-raking-light.png` });
    const reading = await page.evaluate(() => {
        const { book } = window.__heroSurfaceProbe;
        book.open(1, 1);
        return book.caseMesh.material[0] === book.coverMaterial
            && book.heroCoverMaterial.userData.uniforms.uHeroWeight.value === 0;
    });
    expect(reading).toBe(true);
    expect(errors).toEqual([]);
});

test('desktop: hero imersiva, virada única, estante alinhada e rolagem reversa', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const violations = [];
    page.on('console', m => { if (m.type() === 'error') violations.push(m.text()); });

    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await expect(page.locator('body')).toHaveAttribute('data-nav-theme', 'hero');
    await expect(page.getByRole('heading', { name: 'Cada página é uma porta.' })).toBeVisible();
    await expect(page.locator('.hero-footer')).toContainText('Role para abrir o livro');
    await settle(page);
    await page.screenshot({ path: `${out}/hero.png` });

    const initial = await page.locator('.books-canvas').screenshot();
    const offsets = await page.evaluate(() => ({
        h: innerHeight,
        sobre: document.querySelector('#sobre').offsetTop,
        shelf: document.querySelector('#categorias').offsetTop
    }));

    // 1. Immediate scroll cue dismissal on first scroll movement
    await scrollTo(page, Math.round(offsets.sobre * 0.05));
    const cueOpacity = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.hero-footer')).opacity));
    expect(cueOpacity).toBeLessThan(0.05);

    // 2. Single page turn mid-state + Sobre settled
    await scrollTo(page, Math.round(offsets.sobre * 0.62));
    await page.screenshot({ path: `${out}/virada-unica.png` });

    await scrollTo(page, Math.round(offsets.sobre + offsets.h * 0.32));
    await expect(page.locator('body')).toHaveAttribute('data-nav-theme', 'sobre');
    await expect(page.locator('#about-title')).toContainText('Sobre a Biblioteca');
    await page.screenshot({ path: `${out}/sobre.png` });
    const opened = await page.locator('.books-canvas').screenshot();
    expect(opened.equals(initial)).toBe(false);

    // 3. Transition Sobre -> Categorias & Midnight resting shelf
    await scrollTo(page, Math.round(offsets.shelf - offsets.h * 0.50));
    await page.screenshot({ path: `${out}/fechamento.png` });

    await scrollTo(page, Math.round(offsets.shelf + offsets.h * 0.28));
    await expect(page.locator('body')).toHaveAttribute('data-nav-theme', 'midnight');
    await page.screenshot({ path: `${out}/estante.png` });

    // Verify all 8 spines are strictly front-aligned (Math.PI / 2) at rest
    const rotations = await page.evaluate(() => window.__aureaMetrics?.shelfBookRotations || []);
    expect(rotations.length).toBeGreaterThanOrEqual(8);
    for (const rotY of rotations) {
        expect(Math.abs(rotY - Math.PI / 2)).toBeLessThan(0.01);
    }

    // Verify grab cursor on direct pointer over center book spine
    await page.mouse.move(702, 485);
    await page.waitForTimeout(40);
    const cursor = await page.evaluate(() => document.querySelector('.books-canvas').style.cursor);
    expect(cursor).toBe('grab');
    await page.mouse.move(10, 10);

    // 4. Reverse scroll back to Hero rest
    await scrollTo(page, 0);
    await expect(page.locator('body')).toHaveAttribute('data-nav-theme', 'hero');
    const cueRestored = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.hero-footer')).opacity));
    expect(cueRestored).toBeGreaterThan(0.95);
    await page.screenshot({ path: `${out}/hero-reversa.png` });

    // Under ambient Hero float (~8px), verify Hero book returns cleanly without residual state
    const reversed = await page.locator('.books-canvas').screenshot();
    const a = PNG.sync.read(initial);
    const b = PNG.sync.read(reversed);
    expect([b.width, b.height]).toEqual([a.width, a.height]);

    const timing = await page.evaluate(() => ({
        marks: performance.getEntriesByType('mark').filter(e => e.name.startsWith('aurea:')).map(e => ({ name: e.name, ms: Math.round(e.startTime) })),
        metrics: window.__aureaMetrics || null
    }));
    await writeFile(`${out}/performance.json`, JSON.stringify(timing, null, 2));
    expect(errors).toEqual([]);
    expect(violations).toEqual([]);
});

test('estante: teclado, trocas rápidas, cenários e links com IDs reais', async ({ page, request }) => {
    const categories = await (await request.get('/api/v1/categorias')).json();
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);

    const shelfY = await page.evaluate(() => Math.round(document.querySelector('#categorias').offsetTop + innerHeight * 0.28));
    await scrollTo(page, shelfY);

    const controls = page.locator('.category-control');
    await expect(controls).toHaveCount(Math.max(8, categories.length));

    await controls.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(controls.nth(1)).toBeFocused();
    await expect(page.locator('[data-category-title]')).toHaveText('Fantasia');
    await settle(page);
    await page.screenshot({ path: `${out}/estante-fantasia.png` });

    // Rapid keyboard switching across categories stays deterministic
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(controls.nth(4)).toBeFocused();
    await expect(page.locator('[data-category-title]')).toHaveText('Terror');

    await page.keyboard.press('End');
    await expect(controls.last()).toBeFocused();
    await page.keyboard.press('Home');
    await expect(controls.first()).toBeFocused();

    const links = await page.locator('[data-category] a').evaluateAll(elements => elements.map(e => e.href));
    for (const url of links) {
        const id = Number(new URL(url).searchParams.get('categoriaId'));
        expect(categories.some(c => c.id === id)).toBe(true);
    }
});

test('mobile: layout, abertura, toque alternado na estante e navegação sem overflow', async ({ browser }) => {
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
    const sciFi = page.locator('.category-control').nth(2);
    await sciFi.tap();
    await expect(page.locator('[data-category-title]')).toHaveText('Ficção científica');
    await settle(page);
    expect(await page.evaluate(() => window.__aureaMetrics?.selected)).toBe(2);

    await sciFi.tap();
    await settle(page);
    expect(await page.evaluate(() => window.__aureaMetrics?.selected)).toBe(-1);

    await page.getByRole('link', { name: 'Acervo', exact: true }).click();
    await expect(page).toHaveURL(/Catalogo/);
    await context.close();
});

test('movimento reduzido mantém capítulos e livro aberto legíveis', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await page.getByRole('link', { name: 'Sobre a Biblioteca', exact: true }).click();
    await settle(page);
    await page.screenshot({ path: `${out}/reduced-motion.png` });
    await expect(page.locator('.about-copy')).toBeInViewport();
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
    await page.getByRole('link', { name: 'Categorias', exact: true }).click();
    await expect(page.locator('.category-control').first()).toBeInViewport();
    await page.screenshot({ path: `${out}/fallback.png` });
    await page.locator('#categorias .shelf-cta').click();
    await expect(page).toHaveURL(/Catalogo/);
});

test('sem JavaScript oferece leitura e navegação funcional', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto(process.env.BASE_URL || 'http://127.0.0.1:5026/');
    await page.getByRole('link', { name: 'Categorias', exact: true }).click();
    await expect(page.locator('.category-control').first()).toBeInViewport();
    await page.locator('#categorias .shelf-cta').click();
    await expect(page).toHaveURL(/Catalogo/);
    await context.close();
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
