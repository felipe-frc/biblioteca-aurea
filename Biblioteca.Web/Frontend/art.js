// Approved asset manifest, high-DPI programmatic editorial pages, spines, and studio backdrops.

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

    // Subtle cylindrical cloth lighting across the spine width
    const shade = ctx.createLinearGradient(0, 0, w, 0);
    if (meta.lightSpine) {
        shade.addColorStop(0, 'rgba(23, 35, 53, 0.22)');
        shade.addColorStop(0.16, 'rgba(255, 255, 255, 0.16)');
        shade.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
        shade.addColorStop(0.86, 'rgba(23, 35, 53, 0.09)');
        shade.addColorStop(1, 'rgba(23, 35, 53, 0.24)');
    } else {
        shade.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
        shade.addColorStop(0.18, 'rgba(255, 255, 255, 0.08)');
        shade.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
        shade.addColorStop(0.86, 'rgba(0, 0, 0, 0.14)');
        shade.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
    }
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);

    // Top-right editorial accent ribbon tab matching the 03-categories references
    ctx.fillStyle = meta.ribbon;
    ctx.fillRect(w - 78, 0, 78, 184);

    // Subtle bookbinding joint grooves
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

    // Vertical serif category title — dynamically sized so long names never distort
    const fontSize = name.length > 20 ? 86 : name.length > 15 ? 96 : 112;
    ctx.save();
    ctx.translate(w / 2 + fontSize * 0.31, 476);
    ctx.rotate(Math.PI / 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = meta.ink;
    ctx.font = `600 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(name, 0, 0);
    ctx.restore();

    // Sunburst colophon at base of spine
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

function paintCottonPaperBase(ctx, w, h) {
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, '#F8F6F1');
    base.addColorStop(0.5, '#F5F2EC');
    base.addColorStop(1, '#F1ECE2');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Subtle paper warmth vignette without any aging or stains
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.1, w * 0.5, h * 0.5, w * 0.78);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    glow.addColorStop(1, 'rgba(220, 203, 179, 0.18)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Clean fine editorial inner rule
    ctx.strokeStyle = 'rgba(220, 203, 179, 0.72)';
    ctx.lineWidth = 2;
    ctx.strokeRect(86, 86, w - 172, h - 172);
}

// Programmatic minimalist left inner page (clean geometric orbits, solar emblem, ample negative space)
export function aboutLeftPageArt() {
    const w = 1536;
    const h = 2048;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    paintCottonPaperBase(ctx, w, h);

    // Top subtle mono imprint
    ctx.fillStyle = '#53687B';
    ctx.font = '400 24px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BIBLIOTECA ÁUREA  ·  ACERVO ONLINE', w / 2, 162);

    const cx = w * 0.5;
    const cy = h * 0.47;

    // Soft diffused warm aura behind solar emblem
    const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, 460);
    aura.addColorStop(0, 'rgba(220, 203, 179, 0.42)');
    aura.addColorStop(0.55, 'rgba(220, 203, 179, 0.14)');
    aura.addColorStop(1, 'rgba(245, 242, 236, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 460, 0, Math.PI * 2);
    ctx.fill();

    // Minimalist geometric orbital arcs evoking discovery and new worlds
    ctx.save();
    ctx.strokeStyle = 'rgba(112, 44, 61, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 430, 185, -0.38, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(83, 104, 123, 0.28)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 360, 360, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(186, 156, 114, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 240, 240, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Vertical & horizontal subtle editorial axis lines
    ctx.strokeStyle = 'rgba(23, 35, 53, 0.10)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 490);
    ctx.lineTo(cx, cy + 490);
    ctx.moveTo(cx - 460, cy);
    ctx.lineTo(cx + 460, cy);
    ctx.stroke();

    // Small orbital nodes
    const nodes = [
        [cx - 304, cy - 224, 7, '#702C3D'],
        [cx + 356, cy - 42, 6, '#53687B'],
        [cx + 168, cy + 170, 5, '#B69668']
    ];
    for (const [nx, ny, nr, col] of nodes) {
        ctx.beginPath();
        ctx.arc(nx, ny, nr, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
    }

    // Minimalist central solar-book geometric emblem
    ctx.strokeStyle = '#702C3D';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r1 = i % 2 === 0 ? 54 : 64;
        const r2 = i % 2 === 0 ? 118 : 88;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fillStyle = '#F5F2EC';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#172335';
    ctx.stroke();

    // Stylized minimal open-book arc inside the emblem
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 10);
    ctx.quadraticCurveTo(cx - 12, cy - 8, cx, cy + 8);
    ctx.quadraticCurveTo(cx + 12, cy - 8, cx + 24, cy + 10);
    ctx.strokeStyle = '#702C3D';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();

    // Quiet italic epigraph below
    ctx.fillStyle = '#172335';
    ctx.font = 'italic 400 44px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Um universo entre páginas.', cx, h - 290);

    // Folio number
    ctx.fillStyle = '#53687B';
    ctx.font = '400 22px "IBM Plex Mono", monospace';
    ctx.fillText('01', cx, h - 140);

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

// Programmatic right inner page — real code-rendered Cormorant Garamond & IBM Plex Mono typography
export function aboutRightPageArt() {
    const w = 1536;
    const h = 2048;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    paintCottonPaperBase(ctx, w, h);

    const marginX = 196;
    const maxW = w - marginX * 2;
    const cx = w * 0.5;

    // Top mono eyebrow
    ctx.fillStyle = '#53687B';
    ctx.font = '400 24px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('[ SOBRE A BIBLIOTECA ]', cx, 236);

    // Editorial title in Cormorant Garamond
    ctx.fillStyle = '#172335';
    ctx.font = '500 88px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Sobre a', cx, 366);

    ctx.fillStyle = '#702C3D';
    ctx.font = 'italic 600 104px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Biblioteca Áurea', cx, 468);

    // Delicate Sand divider with centered diamond
    ctx.strokeStyle = '#DCCBB3';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 210, 536);
    ctx.lineTo(cx - 24, 536);
    ctx.moveTo(cx + 24, 536);
    ctx.lineTo(cx + 210, 536);
    ctx.stroke();

    ctx.fillStyle = '#702C3D';
    ctx.beginPath();
    ctx.moveTo(cx, 526);
    ctx.lineTo(cx + 10, 536);
    ctx.lineTo(cx, 546);
    ctx.lineTo(cx - 10, 536);
    ctx.closePath();
    ctx.fill();

    // Approved institutional paragraphs rendered with crisp real typography
    const paragraphs = [
        'A Biblioteca Áurea é uma biblioteca online criada para conectar leitores a histórias, gêneros e descobertas.',
        'Aqui, cada obra convida à imaginação, à cultura e à exploração de novos mundos.',
        'Navegue por categorias, descubra títulos e encontre leituras que combinam com você.'
    ];

    ctx.fillStyle = '#172335';
    ctx.font = '500 49px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';

    let y = 668;
    const lineHeight = 76;
    for (const para of paragraphs) {
        const lines = wrapCanvasLines(ctx, para, maxW);
        for (const line of lines) {
            ctx.fillText(line, cx, y);
            y += lineHeight;
        }
        y += 58;
    }

    // Fine separator above editorial closing
    ctx.strokeStyle = 'rgba(220, 203, 179, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 140, y + 12);
    ctx.lineTo(cx + 140, y + 12);
    ctx.stroke();

    // Editorial closing in italic Cormorant Garamond
    ctx.fillStyle = '#702C3D';
    ctx.font = 'italic 600 50px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Leitura, cultura e descoberta em um só lugar.', cx, y + 104);

    // Bottom folio
    ctx.fillStyle = '#53687B';
    ctx.font = '400 22px "IBM Plex Mono", monospace';
    ctx.fillText('02', cx, h - 140);

    return c;
}

// Paper texture for the deformable 3D turning leaf (front & back faces)
export function turningLeafArt(isBack = false) {
    const w = 1024;
    const h = 1365;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    paintCottonPaperBase(ctx, w, h);

    ctx.fillStyle = 'rgba(83, 104, 123, 0.55)';
    ctx.font = '400 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BIBLIOTECA ÁUREA', w / 2, 148);

    if (!isBack) {
        // Subtle editorial half-title motif on the recto of the turning leaf
        ctx.fillStyle = 'rgba(23, 35, 53, 0.72)';
        ctx.font = 'italic 500 56px "Cormorant Garamond", Georgia, serif';
        ctx.fillText('Biblioteca Áurea', w / 2, h * 0.46);
        ctx.strokeStyle = '#DCCBB3';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w / 2 - 90, h * 0.50);
        ctx.lineTo(w / 2 + 90, h * 0.50);
        ctx.stroke();
        ctx.fillStyle = '#53687B';
        ctx.font = '400 18px "IBM Plex Mono", monospace';
        ctx.fillText('EDIÇÃO ONLINE', w / 2, h * 0.545);
    }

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

// Minimalist, luminous Paper & Sand wave backdrop for Sobre (zero flowers, leaves, or ornaments)
export function drawAboutBackground(ctx, w, h) {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#F7F4EE');
    bg.addColorStop(0.55, '#F5F2EC');
    bg.addColorStop(1, '#EFE7DA');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft diffused warm studio light behind the open book
    const centerLight = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.04, w * 0.5, h * 0.48, w * 0.58);
    centerLight.addColorStop(0, 'rgba(255, 253, 249, 0.92)');
    centerLight.addColorStop(0.6, 'rgba(245, 242, 236, 0.25)');
    centerLight.addColorStop(1, 'rgba(220, 203, 179, 0.22)');
    ctx.fillStyle = centerLight;
    ctx.fillRect(0, 0, w, h);

    // Sweeping minimalist layered paper undulations evoking turning pages
    const waves = [
        { y0: h * 0.18, y1: h * 0.08, c1: h * 0.34, c2: h * 0.02, fill: 'rgba(220, 203, 179, 0.22)', stroke: 'rgba(220, 203, 179, 0.45)' },
        { y0: h * 0.72, y1: h * 0.58, c1: h * 0.54, c2: h * 0.84, fill: 'rgba(220, 203, 179, 0.26)', stroke: 'rgba(220, 203, 179, 0.52)' },
        { y0: h * 0.86, y1: h * 0.74, c1: h * 0.72, c2: h * 0.96, fill: 'rgba(232, 221, 203, 0.38)', stroke: 'rgba(255, 255, 255, 0.65)' }
    ];

    for (const wave of waves) {
        ctx.beginPath();
        ctx.moveTo(0, wave.y0);
        ctx.bezierCurveTo(w * 0.32, wave.c1, w * 0.68, wave.c2, w, wave.y1);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fillStyle = wave.fill;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, wave.y0);
        ctx.bezierCurveTo(w * 0.32, wave.c1, w * 0.68, wave.c2, w, wave.y1);
        ctx.strokeStyle = wave.stroke;
        ctx.lineWidth = Math.max(1, w * 0.0008);
        ctx.stroke();
    }
}

// Sophisticated Midnight (#172335) editorial studio backdrop for Categorias resting state
export function drawMidnightBackground(ctx, w, h) {
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#131d2d');
    base.addColorStop(0.42, '#172335');
    base.addColorStop(1, '#0e1624');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Subtle overhead gallery light illuminating the bookshelf center
    const spot = ctx.createRadialGradient(w * 0.5, h * 0.44, w * 0.03, w * 0.5, h * 0.46, w * 0.54);
    spot.addColorStop(0, 'rgba(68, 96, 132, 0.36)');
    spot.addColorStop(0.55, 'rgba(35, 54, 82, 0.16)');
    spot.addColorStop(1, 'rgba(14, 22, 36, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);

    // Subtle warm Sand horizon rim reflection beneath the shelf plane
    const shelfGlow = ctx.createRadialGradient(w * 0.5, h * 0.72, 10, w * 0.5, h * 0.72, w * 0.42);
    shelfGlow.addColorStop(0, 'rgba(220, 203, 179, 0.09)');
    shelfGlow.addColorStop(1, 'rgba(23, 35, 53, 0)');
    ctx.fillStyle = shelfGlow;
    ctx.fillRect(0, 0, w, h);
}

export function drawCoverImage(ctx, img, targetW, targetH) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const srcRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = targetW / targetH;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (srcRatio > dstRatio) {
        sw = img.naturalHeight * dstRatio;
        sx = (img.naturalWidth - sw) * 0.5;
    } else {
        sh = img.naturalWidth / dstRatio;
        sy = (img.naturalHeight - sh) * 0.5;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
}
