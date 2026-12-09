import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';

const out = 'TestResults/home-v4';

async function settle(page) {
    await expect(page.locator('.books-canvas')).toHaveAttribute('data-motion', 'settled', { timeout: 45000 });
}

async function scrollTo(page, y) {
    await page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), y);
    await settle(page);
}

test.beforeAll(async () => mkdir(out, { recursive: true }));

test('desktop: cena real, abertura, fechamento e rolagem reversa', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const violations = [];
    page.on('console', m => { if (m.type() === 'error') violations.push(m.text()); });

    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await expect(page.getByRole('heading', { name: 'Bem-vindo à Biblioteca Áurea.' })).toBeVisible();
    await expect(page.locator('.hero-subtitle')).toHaveText('Descubra histórias. Explore novos mundos.');
    await settle(page);
    await page.screenshot({ path: `${out}/hero.png` });

    const initial = await page.locator('.books-canvas').screenshot();
    const offsets = await page.evaluate(() => ({
        h: innerHeight,
        sobre: document.querySelector('#sobre').offsetTop,
        shelf: document.querySelector('#categorias').offsetTop
    }));

    // Verify immediate scroll cue dismissal on first scroll movement
    await scrollTo(page, Math.round(offsets.sobre * 0.05));
    const cueOpacity = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.hero-footer')).opacity));
    expect(cueOpacity).toBeLessThan(0.05);

    await scrollTo(page, Math.round(offsets.sobre + offsets.h * 0.35));
    await expect(page.locator('#about-title')).toHaveText('Sobre a Biblioteca Áurea');
    await page.screenshot({ path: `${out}/sobre.png` });
    const opened = await page.locator('.books-canvas').screenshot();
    expect(opened.equals(initial)).toBe(false);

    await scrollTo(page, Math.round(offsets.shelf - offsets.h * 0.52));
    await page.screenshot({ path: `${out}/fechamento.png` });

    await scrollTo(page, Math.round(offsets.shelf + offsets.h * 0.28));
    await page.screenshot({ path: `${out}/estante.png` });

    // Verify grab cursor on direct pointer over bookshelf
    await page.mouse.move(720, 440);
    await page.waitForTimeout(40);
    const cursor = await page.evaluate(() => document.querySelector('.books-canvas').style.cursor);
    expect(cursor).toBe('grab');
    await page.mouse.move(10, 10);

    await scrollTo(page, 0);
    const cueRestored = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.hero-footer')).opacity));
    expect(cueRestored).toBeGreaterThan(0.95);
    await page.screenshot({ path: `${out}/hero-reversa.png` });
    const reversed = await page.locator('.books-canvas').screenshot();
    const a = PNG.sync.read(initial);
    const b = PNG.sync.read(reversed);
    expect([b.width, b.height]).toEqual([a.width, a.height]);

    let different = 0;
    for (let i = 0; i < a.data.length; i += 4) {
        if (Math.max(...[0, 1, 2, 3].map(c => Math.abs(a.data[i + c] - b.data[i + c]))) > 12) different++;
    }
    expect(different / (a.width * a.height)).toBeLessThan(0.005);

    const timing = await page.evaluate(() => ({
        marks: performance.getEntriesByType('mark').filter(e => e.name.startsWith('aurea:')).map(e => ({ name: e.name, ms: Math.round(e.startTime) })),
        resources: performance.getEntriesByType('resource').filter(e => /home\/|fonts\//.test(e.name)).map(e => ({ name: new URL(e.name).pathname, bytes: e.transferSize, durationMs: Math.round(e.duration) }))
    }));
    await writeFile(`${out}/performance.json`, JSON.stringify({ reverseDifferentPixelRatio: different / (a.width * a.height), ...timing }, null, 2));
    expect(errors).toEqual([]);
    expect(violations).toEqual([]);
});

test('estante: teclado, seleção das 8 categorias, cenários e links com IDs reais', async ({ page, request }) => {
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

test('mobile: layout, abertura, estante e navegação sem overflow', async ({ browser }) => {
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

    await scrollTo(page, Math.round(offsets.sobre + offsets.h * 0.45));
    await page.screenshot({ path: `${out}/mobile-sobre.png` });

    await scrollTo(page, Math.round(offsets.shelf + offsets.h * 0.28));
    await page.screenshot({ path: `${out}/mobile-estante.png` });

    await page.locator('.category-control').nth(2).tap();
    await expect(page.locator('[data-category-title]')).toHaveText('Ficção científica');
    await page.getByRole('link', { name: 'Acervo', exact: true }).click();
    await expect(page).toHaveURL(/Catalogo/);
    await context.close();
});

test('movimento reduzido mantém capítulos e livro aberto legíveis', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    await page.getByRole('link', { name: 'Sobre a biblioteca', exact: true }).click();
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
    await page.getByRole('link', { name: 'Todo o acervo' }).click();
    await expect(page).toHaveURL(/Catalogo/);
});

test('sem JavaScript oferece leitura e navegação funcional', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto(process.env.BASE_URL || 'http://127.0.0.1:5026/');
    await page.getByRole('link', { name: 'Categorias', exact: true }).click();
    await expect(page.locator('.category-control').first()).toBeInViewport();
    await page.getByRole('link', { name: 'Todo o acervo' }).click();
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
