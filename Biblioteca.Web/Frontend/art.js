// Approved asset manifest, Casebound-grade buckram/paper grains, wide high-DPI spines,
// programmatic institutional pages, wood shelf grain, and atmospheric backdrops.

export const HERO_ASSETS = {
    front: '/assets/home/hero-about/institutional-book-front.webp',
    spine: '/assets/home/hero-about/institutional-book-spine.webp',
    back: '/assets/home/hero-about/institutional-book-back.webp',
    heroBg: '/assets/home/hero-about/hero-background.webp',
    pageTexture: '/assets/home/shared/page-texture.webp'
};

export const CATEGORY_THEMES = {
    romance: {
        slug: 'romance',
        board: '#4a1522',
        ink: '#f4ead8',
        ribbon: '#c82148'
    },
    fantasia: {
        slug: 'fantasy',
        board: '#193028',
        ink: '#f0e4c8',
        ribbon: '#d1921e'
    },
    ficcao: {
        slug: 'science-fiction',
        board: '#0f2a3d',
        ink: '#e7edf4',
        ribbon: '#118ab2'
    },
    misterio: {
        slug: 'mystery-thriller',
        board: '#171e22',
        ink: '#ece5d5',
        ribbon: '#8e1c2b'
    },
    terror: {
        slug: 'horror',
        board: '#470f1a',
        ink: '#f1e5d3',
        ribbon: '#9e1a28'
    },
    aventura: {
        slug: 'adventure',
        board: '#D8C7AE',
        ink: '#172335',
        ribbon: '#c45a28',
        lightSpine: true
    },
    classicos: {
        slug: 'literary-classics',
        board: '#46181e',
        ink: '#f2e6cf',
        ribbon: '#d4822a'
    },
    infantojuvenil: {
        slug: 'young-readers',
        board: '#172f25',
        ink: '#f2e9d2',
        ribbon: '#d86524'
    }
};

export function categoryAssets(theme) {
    const meta = CATEGORY_THEMES[theme] || CATEGORY_THEMES.classicos;
    return {
        ...meta,
        cover: `/assets/home/categories/covers/${meta.slug}-cover.webp`,
        background: `/assets/home/categories/backgrounds/${meta.slug}-background.webp`
    };
}

export function canvas(width, height) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    return c;
}

// Procedural 256x256 buckram woven bookcloth height tile (Casebound-style micro-relief)
export function buckramGrainTile() {
    const size = 256;
    const c = canvas(size, size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const warp = Math.sin((x / 4) * Math.PI * 2);
            const weft = Math.sin((y / 4) * Math.PI * 2);
            const weave = ((x >> 2) + (y >> 2)) & 1 ? warp * 0.65 + weft * 0.35 : weft * 0.65 + warp * 0.35;
            const n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
            const v = Math.max(0, Math.min(255, Math.round(128 + weave * 54 + (n - 0.5) * 24)));
            const idx = (y * size + x) * 4;
            data[idx] = v;
            data[idx + 1] = v;
            data[idx + 2] = v;
            data[idx + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    return c;
}

// Fine 256x256 cotton paper grain tile
export function paperGrainTile() {
    const size = 256;
    const c = canvas(size, size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const n1 = Math.abs((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1);
            const n2 = Math.abs((Math.sin((x + 31) * 4.12 + (y + 17) * 9.73) * 19432.11) % 1);
            const v = Math.max(0, Math.min(255, Math.round(128 + (n1 - 0.5) * 28 + (n2 - 0.5) * 18)));
            const idx = (y * size + x) * 4;
            data[idx] = v;
            data[idx + 1] = v;
            data[idx + 2] = v;
            data[idx + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    return c;
}

// Wide, ultra-crisp 512x2048 editorial spine (zero horizontal compression or blur)
export function spineArt(name, theme) {
    const meta = CATEGORY_THEMES[theme] || CATEGORY_THEMES.classicos;
    const w = 512;
    const h = 2048;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');

    ctx.fillStyle = meta.board;
    ctx.fillRect(0, 0, w, h);

    // Subtle cylindrical cloth highlight
    const shade = ctx.createLinearGradient(0, 0, w, 0);
    if (meta.lightSpine) {
        shade.addColorStop(0, 'rgba(23, 35, 53, 0.16)');
        shade.addColorStop(0.18, 'rgba(255, 255, 255, 0.14)');
        shade.addColorStop(0.52, 'rgba(255, 255, 255, 0.04)');
        shade.addColorStop(0.84, 'rgba(23, 35, 53, 0.08)');
        shade.addColorStop(1, 'rgba(23, 35, 53, 0.18)');
    } else {
        shade.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
        shade.addColorStop(0.18, 'rgba(255, 255, 255, 0.08)');
        shade.addColorStop(0.52, 'rgba(255, 255, 255, 0.02)');
        shade.addColorStop(0.84, 'rgba(0, 0, 0, 0.12)');
        shade.addColorStop(1, 'rgba(0, 0, 0, 0.30)');
    }
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);

    // Editorial top-right accent ribbon
    ctx.fillStyle = meta.ribbon;
    ctx.fillRect(w - 96, 0, 96, 184);

    // Publisher imprint at top
    ctx.fillStyle = meta.ink;
    ctx.textAlign = 'center';
    ctx.font = '600 48px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Biblioteca', w / 2, 290);
    ctx.fillText('Áurea', w / 2, 344);
    ctx.fillStyle = meta.lightSpine ? 'rgba(23, 35, 53, 0.42)' : 'rgba(220, 203, 179, 0.65)';
    ctx.fillRect(w / 2 - 46, 382, 92, 3);

    // Vertical serif genre title — spacious, crisp, never compressed
    const fontSize = name.length > 20 ? 94 : name.length > 15 ? 106 : 128;
    ctx.save();
    ctx.translate(w / 2 + fontSize * 0.30, 488);
    ctx.rotate(Math.PI / 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = meta.ink;
    ctx.font = `600 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(name, 0, 0);
    ctx.restore();

    // Sunburst colophon at base
    const cx = w / 2;
    const cy = h - 180;
    ctx.strokeStyle = meta.ink;
    ctx.lineWidth = 4.5;
    for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const inner = i % 2 === 0 ? 24 : 30;
        const outer = i % 2 === 0 ? 64 : 48;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
        ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fillStyle = meta.ink;
    ctx.fill();

    return c;
}

// Extracts a selective metallic gold foil mask from an atlas canvas (warm gold hues get subtle metallic response)
export function buildGoldFoilMask(atlasCanvas, heroSurface = false) {
    const w = 512;
    const h = 320;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    ctx.drawImage(atlasCanvas, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const ramp = (a, z, v) => {
        const t = Math.max(0, Math.min(1, (v - a) / (z - a)));
        return t * t * (3 - 2 * t);
    };
    for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (heroSurface) {
            // R: selective gold coverage, G: shallow stamped relief. Colour artwork stays untouched.
            // Include pale gold spine lettering; reject cream stock, blue leaves and burgundy ink.
            const gold = ramp(28, 70, r - b) * ramp(12, 40, g - b)
                * ramp(75, 145, g) * (1 - ramp(1.9, 2.5, r / Math.max(g, 1)));
            const ink = (1 - ramp(55, 165, (r + g + b) / 3)) * 0.20;
            d[i] = Math.round(gold * 255);
            d[i + 1] = Math.round((gold * 0.75 + ink) * 255);
            d[i + 2] = 0;
            d[i + 3] = 255;
            continue;
        }
        // Detect warm metallic gold accents (R > G > B with strong warm chroma, excluding light cream paper)
        const isGold = r > 155 && g > 110 && g < 215 && b < 135 && (r - b) > 55 && (r - g) > 12 && (g - b) > 20;
        const v = isGold ? 215 : 0;
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
        d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
}

// Composites [back | spine | front] onto a unified high-res Casebound strip atlas (2560x1600)
export function paintCaseAtlas(atlas, { backImg, spineSource, frontImg, boardColor }) {
    const W = 2560;
    const H = 1600;
    const c = canvas(W, H);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.fillStyle = boardColor || '#702C3D';
    ctx.fillRect(0, 0, W, H);

    const bx0 = Math.round(atlas.back[0] * W);
    const bx1 = Math.round(atlas.back[1] * W);
    const sx0 = Math.round(atlas.spine[0] * W);
    const sx1 = Math.round(atlas.spine[1] * W);
    const fx0 = Math.round(atlas.front[0] * W);
    const fx1 = Math.round(atlas.front[1] * W);

    if (backImg && (backImg.naturalWidth || backImg.width)) {
        ctx.drawImage(backImg, bx0, 0, bx1 - bx0, H);
    }
    if (spineSource && (spineSource.naturalWidth || spineSource.width)) {
        ctx.drawImage(spineSource, sx0, 0, sx1 - sx0, H);
    }
    if (frontImg && (frontImg.naturalWidth || frontImg.width)) {
        ctx.drawImage(frontImg, fx0, 0, fx1 - fx0, H);
    }

    return c;
}

function paintBrightCottonPaper(ctx, w, h) {
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, '#FDFCF9');
    base.addColorStop(0.5, '#FAF8F3');
    base.addColorStop(1, '#F6F2EA');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(216, 198, 172, 0.78)';
    ctx.lineWidth = 2;
    ctx.strokeRect(92, 92, w - 184, h - 184);
}

export function aboutLeftPageArt() {
    const w = 1536;
    const h = 2048;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    paintBrightCottonPaper(ctx, w, h);

    const cx = w * 0.5;

    ctx.fillStyle = '#4A5F72';
    ctx.font = '500 24px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('[ 02 — SOBRE A BIBLIOTECA ]', cx, 280);

    ctx.fillStyle = '#111B2B';
    ctx.font = '600 96px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Sobre a', cx, 434);

    const part1 = 'Biblioteca ';
    const part2 = 'Áurea';
    ctx.font = '600 100px "Cormorant Garamond", Georgia, serif';
    const w1 = ctx.measureText(part1).width;
    ctx.font = 'italic 600 106px "Cormorant Garamond", Georgia, serif';
    const w2 = ctx.measureText(part2).width;
    const startX = cx - (w1 + w2) / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#111B2B';
    ctx.font = '600 100px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(part1, startX, 542);

    ctx.fillStyle = '#702C3D';
    ctx.font = 'italic 600 106px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(part2, startX + w1, 542);

    const cy = 1140;
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 340);
    aura.addColorStop(0, 'rgba(210, 175, 111, 0.22)');
    aura.addColorStop(0.6, 'rgba(220, 203, 179, 0.08)');
    aura.addColorStop(1, 'rgba(250, 248, 243, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 340, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(196, 158, 92, 0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 340, 140, -0.34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(83, 104, 123, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 240, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#702C3D';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r1 = i % 2 === 0 ? 44 : 52;
        const r2 = i % 2 === 0 ? 96 : 72;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#FAF8F3';
    ctx.fill();
    ctx.strokeStyle = '#111B2B';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#4A5F72';
    ctx.font = '400 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('01', cx, h - 148);

    return c;
}

function wrapCanvasLines(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let current = '';
    for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && current) {
            lines.push(current);
            current = word;
        } else {
            current = test;
        }
    }
    if (current) lines.push(current);
    return lines;
}

export function aboutRightPageArt() {
    const w = 1536;
    const h = 2048;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    paintBrightCottonPaper(ctx, w, h);

    const marginX = 204;
    const maxW = w - marginX * 2;
    const cx = w * 0.5;

    ctx.fillStyle = '#4A5F72';
    ctx.font = '500 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BIBLIOTECA ÁUREA', cx, 280);

    ctx.strokeStyle = '#DCCBB3';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 120, 332);
    ctx.lineTo(cx + 120, 332);
    ctx.stroke();

    const paragraphs = [
        'A Biblioteca Áurea é uma biblioteca online criada para conectar leitores a histórias, gêneros e novas descobertas.',
        'Explore diferentes universos literários, descubra títulos e encontre sua próxima leitura.'
    ];

    ctx.fillStyle = '#111B2B';
    ctx.font = '600 60px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';

    let y = 524;
    const lineHeight = 94;
    for (const para of paragraphs) {
        const lines = wrapCanvasLines(ctx, para, maxW);
        for (const line of lines) {
            ctx.fillText(line, marginX, y);
            y += lineHeight;
        }
        y += 82;
    }

    const metaY = y + 86;
    ctx.strokeStyle = 'rgba(216, 198, 172, 0.95)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(marginX, metaY);
    ctx.lineTo(w - marginX, metaY);
    ctx.stroke();

    ctx.fillStyle = '#702C3D';
    ctx.font = '500 25px "IBM Plex Mono", monospace';
    ctx.fillText('08 GÊNEROS EM DESTAQUE', marginX, metaY + 76);

    ctx.fillStyle = '#4A5F72';
    ctx.font = '500 25px "IBM Plex Mono", monospace';
    ctx.fillText('PLATAFORMA EXCLUSIVAMENTE ONLINE', marginX, metaY + 134);

    ctx.fillStyle = '#4A5F72';
    ctx.font = '400 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('02', cx, h - 148);

    return c;
}

export function turningLeafRectoArt() {
    const w = 1024;
    const h = 1365;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    paintBrightCottonPaper(ctx, w, h);

    ctx.fillStyle = '#111B2B';
    ctx.font = 'italic 500 56px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Biblioteca Áurea', w / 2, h * 0.48);

    ctx.strokeStyle = '#DCCBB3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 80, h * 0.52);
    ctx.lineTo(w / 2 + 80, h * 0.52);
    ctx.stroke();

    return c;
}

export function woodShelfTexture() {
    const w = 1024;
    const h = 256;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#171b22');
    base.addColorStop(0.45, '#11141a');
    base.addColorStop(1, '#0a0d12');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 140; i++) {
        const y = (i / 140) * h;
        const alpha = i % 5 === 0 ? 0.08 : 0.035;
        ctx.strokeStyle = i % 3 === 0 ? `rgba(220, 203, 179, ${alpha})` : `rgba(8, 10, 14, ${alpha * 2.2})`;
        ctx.lineWidth = 1 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + Math.sin(i * 0.7) * 5, w * 0.7, y - Math.cos(i * 0.5) * 4, w, y);
        ctx.stroke();
    }
    return c;
}

export function particleSprite() {
    const c = canvas(64, 64);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255, 244, 214, 1)');
    g.addColorStop(0.35, 'rgba(218, 182, 112, 0.75)');
    g.addColorStop(0.75, 'rgba(210, 175, 111, 0.18)');
    g.addColorStop(1, 'rgba(210, 175, 111, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return c;
}

export function drawAboutBackground(ctx, w, h) {
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#F7F4EE');
    base.addColorStop(0.52, '#F3EEE4');
    base.addColorStop(1, '#E9DFCF');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    const keyLight = ctx.createRadialGradient(w * 0.5, h * 0.46, w * 0.04, w * 0.5, h * 0.48, w * 0.62);
    keyLight.addColorStop(0, 'rgba(255, 253, 248, 0.94)');
    keyLight.addColorStop(0.45, 'rgba(245, 242, 236, 0.42)');
    keyLight.addColorStop(0.85, 'rgba(220, 203, 179, 0.24)');
    keyLight.addColorStop(1, 'rgba(205, 185, 158, 0.30)');
    ctx.fillStyle = keyLight;
    ctx.fillRect(0, 0, w, h);

    const goldenGlow = ctx.createRadialGradient(w * 0.24, h * 0.22, 0, w * 0.24, h * 0.22, w * 0.48);
    goldenGlow.addColorStop(0, 'rgba(224, 198, 154, 0.22)');
    goldenGlow.addColorStop(1, 'rgba(245, 242, 236, 0)');
    ctx.fillStyle = goldenGlow;
    ctx.fillRect(0, 0, w, h);

    const depthShade = ctx.createRadialGradient(w * 0.82, h * 0.86, 0, w * 0.82, h * 0.86, w * 0.46);
    depthShade.addColorStop(0, 'rgba(182, 166, 146, 0.20)');
    depthShade.addColorStop(1, 'rgba(245, 242, 236, 0)');
    ctx.fillStyle = depthShade;
    ctx.fillRect(0, 0, w, h);
}

export function drawMidnightBackground(ctx, w, h, heroImg = null) {
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#121c2c');
    base.addColorStop(0.46, '#172335');
    base.addColorStop(1, '#0d1522');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = 0.13;
        drawCoverImage(ctx, heroImg, w, h, 1.04);
        ctx.restore();
    }

    const warmSpot = ctx.createRadialGradient(w * 0.5, h * 0.18, w * 0.02, w * 0.5, h * 0.42, w * 0.58);
    warmSpot.addColorStop(0, 'rgba(220, 203, 179, 0.18)');
    warmSpot.addColorStop(0.42, 'rgba(54, 78, 110, 0.22)');
    warmSpot.addColorStop(1, 'rgba(13, 21, 34, 0)');
    ctx.fillStyle = warmSpot;
    ctx.fillRect(0, 0, w, h);

    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, w * 0.72);
    vig.addColorStop(0, 'rgba(13, 21, 34, 0)');
    vig.addColorStop(1, 'rgba(10, 16, 26, 0.56)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
}

export function drawCoverImage(ctx, img, targetW, targetH, zoom = 1) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const srcRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = targetW / targetH;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (srcRatio > dstRatio) {
        sw = img.naturalHeight * dstRatio;
    } else {
        sh = img.naturalWidth / dstRatio;
    }

    sw /= zoom;
    sh /= zoom;
    const sx = (img.naturalWidth - sw) * 0.5;
    const sy = (img.naturalHeight - sh) * 0.5;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
}
