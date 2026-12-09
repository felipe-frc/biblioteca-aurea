// Approved asset manifest, crisp programmatic editorial pages, spines, wood shelf, and atmospheric backdrops.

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

export function spineArt(name, theme) {
    const meta = CATEGORY_THEMES[theme] || CATEGORY_THEMES.classicos;
    const w = 384;
    const h = 2048;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');

    ctx.fillStyle = meta.board;
    ctx.fillRect(0, 0, w, h);

    const shade = ctx.createLinearGradient(0, 0, w, 0);
    if (meta.lightSpine) {
        shade.addColorStop(0, 'rgba(23, 35, 53, 0.22)');
        shade.addColorStop(0.16, 'rgba(255, 255, 255, 0.18)');
        shade.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
        shade.addColorStop(0.86, 'rgba(23, 35, 53, 0.09)');
        shade.addColorStop(1, 'rgba(23, 35, 53, 0.24)');
    } else {
        shade.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
        shade.addColorStop(0.18, 'rgba(255, 255, 255, 0.09)');
        shade.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
        shade.addColorStop(0.86, 'rgba(0, 0, 0, 0.14)');
        shade.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
    }
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);

    // Top-right editorial ribbon tab
    ctx.fillStyle = meta.ribbon;
    ctx.fillRect(w - 78, 0, 78, 184);

    // Bookbinding joint grooves
    ctx.fillStyle = meta.lightSpine ? 'rgba(23, 35, 53, 0.16)' : 'rgba(0, 0, 0, 0.26)';
    ctx.fillRect(20, 0, 4, h);
    ctx.fillRect(w - 24, 0, 4, h);

    // Top publisher imprint
    ctx.fillStyle = meta.ink;
    ctx.textAlign = 'center';
    ctx.font = '600 42px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Biblioteca', w / 2, 286);
    ctx.fillText('Áurea', w / 2, 334);
    ctx.fillStyle = meta.lightSpine ? 'rgba(23, 35, 53, 0.42)' : 'rgba(220, 203, 179, 0.62)';
    ctx.fillRect(w / 2 - 38, 368, 76, 3);

    // Vertical serif title — dynamically sized so long titles never truncate or stretch
    const fontSize = name.length > 20 ? 84 : name.length > 15 ? 94 : 112;
    ctx.save();
    ctx.translate(w / 2 + fontSize * 0.31, 476);
    ctx.rotate(Math.PI / 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = meta.ink;
    ctx.font = `600 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(name, 0, 0);
    ctx.restore();

    // Sunburst colophon at base
    const cx = w / 2;
    const cy = h - 182;
    ctx.strokeStyle = meta.ink;
    ctx.lineWidth = 4;
    for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const inner = i % 2 === 0 ? 22 : 28;
        const outer = i % 2 === 0 ? 58 : 44;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
        ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fillStyle = meta.ink;
    ctx.fill();

    return c;
}

function paintBrightCottonPaper(ctx, w, h) {
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, '#FCFBF8');
    base.addColorStop(0.5, '#FAF8F3');
    base.addColorStop(1, '#F5F1E9');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Clean editorial inner border
    ctx.strokeStyle = 'rgba(220, 203, 179, 0.72)';
    ctx.lineWidth = 2;
    ctx.strokeRect(92, 92, w - 184, h - 184);
}

// Left institutional page: [ 02 — SOBRE A BIBLIOTECA ], "Sobre a Biblioteca Áurea" (Áurea Italic Burgundy), discreet solar emblem
export function aboutLeftPageArt() {
    const w = 1536;
    const h = 2048;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    paintBrightCottonPaper(ctx, w, h);

    const cx = w * 0.5;

    // Label
    ctx.fillStyle = '#53687B';
    ctx.font = '400 24px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('[ 02 — SOBRE A BIBLIOTECA ]', cx, 280);

    // Title: Sobre a / Biblioteca Áurea (Áurea in Cormorant Garamond Italic & Burgundy)
    ctx.fillStyle = '#172335';
    ctx.font = '500 94px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Sobre a', cx, 434);

    const part1 = 'Biblioteca ';
    const part2 = 'Áurea';
    ctx.font = '500 98px "Cormorant Garamond", Georgia, serif';
    const w1 = ctx.measureText(part1).width;
    ctx.font = 'italic 600 104px "Cormorant Garamond", Georgia, serif';
    const w2 = ctx.measureText(part2).width;
    const startX = cx - (w1 + w2) / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#172335';
    ctx.font = '500 98px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(part1, startX, 542);

    ctx.fillStyle = '#702C3D';
    ctx.font = 'italic 600 104px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(part2, startX + w1, 542);

    // Subtle editorial orbital geometry & discreet solar emblem
    const cy = 1140;
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 340);
    aura.addColorStop(0, 'rgba(210, 175, 111, 0.24)');
    aura.addColorStop(0.6, 'rgba(220, 203, 179, 0.08)');
    aura.addColorStop(1, 'rgba(250, 248, 243, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 340, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(210, 175, 111, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 340, 140, -0.34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(83, 104, 123, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 240, 0, Math.PI * 2);
    ctx.stroke();

    // Discreet solar emblem
    ctx.strokeStyle = '#702C3D';
    ctx.lineWidth = 2.4;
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
    ctx.strokeStyle = '#172335';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Folio
    ctx.fillStyle = '#53687B';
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

// Right institutional page: two concise paragraphs + factual platform metadata rendered with real fonts
export function aboutRightPageArt() {
    const w = 1536;
    const h = 2048;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    paintBrightCottonPaper(ctx, w, h);

    const marginX = 208;
    const maxW = w - marginX * 2;
    const cx = w * 0.5;

    ctx.fillStyle = '#53687B';
    ctx.font = '400 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BIBLIOTECA ÁUREA', cx, 280);

    // Subtle top Sand rule
    ctx.strokeStyle = '#DCCBB3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 120, 332);
    ctx.lineTo(cx + 120, 332);
    ctx.stroke();

    const paragraphs = [
        'A Biblioteca Áurea é uma biblioteca online criada para conectar leitores a histórias, gêneros e novas descobertas.',
        'Explore diferentes universos literários, descubra títulos e encontre sua próxima leitura.'
    ];

    ctx.fillStyle = '#172335';
    ctx.font = '500 58px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';

    let y = 520;
    const lineHeight = 92;
    for (const para of paragraphs) {
        const lines = wrapCanvasLines(ctx, para, maxW);
        for (const line of lines) {
            ctx.fillText(line, marginX, y);
            y += lineHeight;
        }
        y += 82;
    }

    // Discreet factual metadata block (no invented stats)
    const metaY = y + 90;
    ctx.strokeStyle = 'rgba(220, 203, 179, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(marginX, metaY);
    ctx.lineTo(w - marginX, metaY);
    ctx.stroke();

    ctx.fillStyle = '#702C3D';
    ctx.font = '500 24px "IBM Plex Mono", monospace';
    ctx.fillText('08 GÊNEROS EM DESTAQUE', marginX, metaY + 76);

    ctx.fillStyle = '#53687B';
    ctx.font = '400 24px "IBM Plex Mono", monospace';
    ctx.fillText('PLATAFORMA EXCLUSIVAMENTE ONLINE', marginX, metaY + 132);

    // Folio
    ctx.fillStyle = '#53687B';
    ctx.font = '400 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('02', cx, h - 148);

    return c;
}

// Recto (front) of the single turning leaf before it turns to reveal the institutional spread
export function turningLeafRectoArt() {
    const w = 1024;
    const h = 1365;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    paintBrightCottonPaper(ctx, w, h);

    ctx.fillStyle = '#172335';
    ctx.font = 'italic 500 54px "Cormorant Garamond", Georgia, serif';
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

export function linenBump() {
    const c = canvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 2) {
        ctx.fillStyle = i % 4 === 0 ? '#878787' : '#797979';
        ctx.fillRect(i, 0, 1, 256);
        ctx.fillRect(0, i, 256, 1);
    }
    return c;
}

// Dark matte walnut wood-grain texture harmonized with Midnight (#172335)
export function woodShelfTexture() {
    const w = 1024;
    const h = 256;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#232830');
    base.addColorStop(0.45, '#1b1f26');
    base.addColorStop(1, '#12161c');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Organic fine wood grain fibers
    for (let i = 0; i < 140; i++) {
        const y = (i / 140) * h;
        const alpha = (i % 5 === 0) ? 0.08 : 0.035;
        ctx.strokeStyle = i % 3 === 0 ? `rgba(220, 203, 179, ${alpha})` : `rgba(8, 10, 14, ${alpha * 2.2})`;
        ctx.lineWidth = 1 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + Math.sin(i * 0.7) * 5, w * 0.7, y - Math.cos(i * 0.5) * 4, w, y);
        ctx.stroke();
    }
    return c;
}

// Soft golden radial particle sprite for Hero atmosphere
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

// Atmospheric Paper & Sand editorial light-field for Sobre (NO generic vector waves, NO flowers/leaves)
export function drawAboutBackground(ctx, w, h) {
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#F7F4EE');
    base.addColorStop(0.52, '#F3EEE4');
    base.addColorStop(1, '#E9DFCF');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Diffused warm central illumination behind the open book
    const keyLight = ctx.createRadialGradient(w * 0.5, h * 0.46, w * 0.04, w * 0.5, h * 0.48, w * 0.62);
    keyLight.addColorStop(0, 'rgba(255, 253, 248, 0.94)');
    keyLight.addColorStop(0.45, 'rgba(245, 242, 236, 0.42)');
    keyLight.addColorStop(0.85, 'rgba(220, 203, 179, 0.24)');
    keyLight.addColorStop(1, 'rgba(205, 185, 158, 0.30)');
    ctx.fillStyle = keyLight;
    ctx.fillRect(0, 0, w, h);

    // Subtle golden atmospheric light veil from upper-left (warm editorial depth)
    const goldenGlow = ctx.createRadialGradient(w * 0.24, h * 0.22, 0, w * 0.24, h * 0.22, w * 0.48);
    goldenGlow.addColorStop(0, 'rgba(224, 198, 154, 0.22)');
    goldenGlow.addColorStop(1, 'rgba(245, 242, 236, 0)');
    ctx.fillStyle = goldenGlow;
    ctx.fillRect(0, 0, w, h);

    // Subtle cool-sand counterweight in lower-right for spatial depth
    const depthShade = ctx.createRadialGradient(w * 0.82, h * 0.86, 0, w * 0.82, h * 0.86, w * 0.46);
    depthShade.addColorStop(0, 'rgba(182, 166, 146, 0.20)');
    depthShade.addColorStop(1, 'rgba(245, 242, 236, 0)');
    ctx.fillStyle = depthShade;
    ctx.fillRect(0, 0, w, h);
}

// Atmospheric Midnight (#172335) literary night studio with very subtle Hero landscape echo
export function drawMidnightBackground(ctx, w, h, heroImg = null) {
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#121c2c');
    base.addColorStop(0.46, '#172335');
    base.addColorStop(1, '#0d1522');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Subtle narrative echo of Hero literary landscape in the night distance
    if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = 0.13;
        drawCoverImage(ctx, heroImg, w, h, 1.04);
        ctx.restore();
    }

    // Warm overhead gallery light illuminating the bookshelf
    const warmSpot = ctx.createRadialGradient(w * 0.5, h * 0.18, w * 0.02, w * 0.5, h * 0.42, w * 0.58);
    warmSpot.addColorStop(0, 'rgba(220, 203, 179, 0.18)');
    warmSpot.addColorStop(0.42, 'rgba(54, 78, 110, 0.22)');
    warmSpot.addColorStop(1, 'rgba(13, 21, 34, 0)');
    ctx.fillStyle = warmSpot;
    ctx.fillRect(0, 0, w, h);

    // Deep vignette framing the collection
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
