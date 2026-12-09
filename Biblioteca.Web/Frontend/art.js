// Approved asset manifest and editorial spine/linen helpers for Biblioteca Áurea V4.

export const HERO_ASSETS = {
    front: '/assets/home/hero-about/institutional-book-front.webp',
    spine: '/assets/home/hero-about/institutional-book-spine.webp',
    back: '/assets/home/hero-about/institutional-book-back.webp',
    leftPage: '/assets/home/hero-about/about-left-page.webp',
    rightPage: '/assets/home/hero-about/about-right-page.webp',
    heroBg: '/assets/home/hero-about/hero-background.webp',
    aboutBg: '/assets/home/hero-about/about-background.webp',
    pageTexture: '/assets/home/shared/page-texture.webp'
};

export const CATEGORY_THEMES = {
    romance: {
        slug: 'romance',
        board: '#4a1522',
        ink: '#f3ead8',
        ribbon: '#b8294a'
    },
    fantasia: {
        slug: 'fantasy',
        board: '#172e30',
        ink: '#f0e4c8',
        ribbon: '#c8963e'
    },
    ficcao: {
        slug: 'science-fiction',
        board: '#132338',
        ink: '#e7edf4',
        ribbon: '#d49a45'
    },
    misterio: {
        slug: 'mystery-thriller',
        board: '#1d2833',
        ink: '#ece5d5',
        ribbon: '#b97d3b'
    },
    terror: {
        slug: 'horror',
        board: '#1c1419',
        ink: '#ebe1d2',
        ribbon: '#8c2432'
    },
    aventura: {
        slug: 'adventure',
        board: '#1b3136',
        ink: '#f2e7d2',
        ribbon: '#c97e38'
    },
    classicos: {
        slug: 'literary-classics',
        board: '#46181e',
        ink: '#f2e6cf',
        ribbon: '#c9883a'
    },
    infantojuvenil: {
        slug: 'young-readers',
        board: '#172f25',
        ink: '#f2e9d2',
        ribbon: '#d06d2f'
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
    const w = 160;
    const h = 1200;
    const c = canvas(w, h);
    const ctx = c.getContext('2d');

    // Deep cloth base color matched to the approved cover
    ctx.fillStyle = meta.board;
    ctx.fillRect(0, 0, w, h);

    // Subtle cylindrical lighting across the spine width
    const shade = ctx.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
    shade.addColorStop(0.18, 'rgba(255, 255, 255, 0.06)');
    shade.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
    shade.addColorStop(0.86, 'rgba(0, 0, 0, 0.14)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);

    // Editorial top-right accent ribbon tab matching the 03-categories references
    ctx.fillStyle = meta.ribbon;
    ctx.fillRect(w - 34, 0, 34, 108);

    // Subtle bookbinding hinge lines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(8, 0, 2, h);
    ctx.fillRect(w - 10, 0, 2, h);

    // Top imprint: Biblioteca Áurea
    ctx.fillStyle = meta.ink;
    ctx.textAlign = 'center';
    ctx.font = '500 22px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Biblioteca', w / 2, 168);
    ctx.fillText('Áurea', w / 2, 194);
    ctx.fillStyle = 'rgba(220, 203, 179, 0.55)';
    ctx.fillRect(w / 2 - 18, 214, 36, 2);

    // Vertical serif category title
    ctx.save();
    ctx.translate(w / 2 + 16, 290);
    ctx.rotate(Math.PI / 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = meta.ink;
    ctx.font = '500 54px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(name, 0, 0, 690);
    ctx.restore();

    // Golden sunburst colophon at bottom of spine
    const cx = w / 2;
    const cy = h - 104;
    ctx.strokeStyle = meta.ink;
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const inner = i % 2 === 0 ? 11 : 14;
        const outer = i % 2 === 0 ? 28 : 22;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
        ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = meta.ink;
    ctx.fill();

    return c;
}

export function linenBump() {
    const c = canvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 2) {
        ctx.fillStyle = i % 4 === 0 ? '#8c8c8c' : '#737373';
        ctx.fillRect(i, 0, 1, 128);
        ctx.fillRect(0, i, 128, 1);
    }
    return c;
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
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
}
