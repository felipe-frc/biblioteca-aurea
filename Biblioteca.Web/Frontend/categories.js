import { CATEGORY_BOOKS } from './category-artwork.js';
import { CATEGORY_TONES, enhanceCategoryFace } from './category-effects.js';

const SIZE = Object.freeze({ width: 307, height: 440, depth: 68, gap: 18, perspective: 1800, scene: 1160, pull: 185 });
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/gi, '').toLowerCase();

// Sampled from the approved front PNGs' cover ground and lettering (not the board tones).
// The mounted SVG lettering supplies the exact inks for the last three illustrated editions.
const CATEGORY_ENVIRONMENTS = Object.freeze({
    romance: { background: '#b2121f', lettering: '#fde6c2' },
    fantasia: { background: '#3e1829', lettering: '#ca7d1b' },
    ficcao: { background: '#c5ad9e', lettering: '#43291b' },
    aventura: { background: '#f0d7c6', lettering: '#383b23' },
    classicos: { background: '#fae4c1', lettering: '#343c30' },
    infantojuvenil: { background: '#112e46', lettering: '#f5d99f', gradient: 'linear-gradient(171deg, #fff0ce 0%, #f5d99f 48%, #eac78b 100%)' },
    'terror-suspense': { background: '#320a0d', lettering: '#c57615' }
});

function neutralInk(background) {
    const channels = background.slice(1).match(/../g).map(value => {
        const channel = parseInt(value, 16) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    return luminance > 0.179 ? '#191715' : '#f5f5f2';
}

/** One CSS hardcover, seven approved sets of face layers; no graphics engine or repaint loop. */
export function mountCategories(section) {
    if (!section || section.dataset.collectionReady) return null;
    const abort = new AbortController();
    const { signal } = abort;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const assets = new Map();
    const header = section.querySelector('.categories-header');
    if (header && header.dataset.genreIntro !== 'true') {
        header.innerHTML = '<div><span class="eyebrow categories-eyebrow">GÊNEROS LITERÁRIOS</span><h2 id="categories-title">Universos literários.</h2></div><p class="categories-intro">Cada gênero, uma nova descoberta. Explore o acervo e encontre histórias que despertam a sua curiosidade.</p>';
        header.dataset.genreIntro = 'true';
    }
    const viewport = document.createElement('div');
    viewport.className = 'category-viewport';
    viewport.setAttribute('aria-label', 'Coleção de sete categorias literárias');
    const titleBand = document.createElement('div');
    titleBand.className = 'category-titles';
    titleBand.setAttribute('aria-hidden', 'true');
    const titleStrip = document.createElement('div');
    titleStrip.className = 'category-title-strip';
    for (let cycle = 0; cycle < 2; cycle++) {
        for (const book of CATEGORY_BOOKS) {
            const title = document.createElement('span');
            title.textContent = book.name;
            const environment = CATEGORY_ENVIRONMENTS[book.key];
            title.style.setProperty('--genre-color', environment.lettering);
            if (environment.gradient) {
                title.dataset.genreGradient = 'true';
                title.style.setProperty('--genre-lettering-gradient', environment.gradient);
            }
            titleStrip.append(title);
        }
    }
    titleBand.append(titleStrip);
    const caption = document.createElement('div');
    caption.className = 'category-caption';
    caption.setAttribute('aria-live', 'polite');
    caption.setAttribute('aria-atomic', 'true');
    const space = document.createElement('div');
    space.className = 'category-space';
    const scene = document.createElement('div');
    scene.className = 'category-scene';
    space.append(scene);
    viewport.append(space);
    const previous = section.querySelector('[data-category-shelf], .romance-stage');
    if (previous) previous.replaceWith(viewport);
    else section.querySelector('.categories-inner').append(viewport);
    viewport.before(titleBand);
    viewport.after(caption);

    let selected = -1;
    let intent = 0;
    let scale = 1;
    let lastPointer = '';
    let disposed = false;
    let initialLayout = true;
    let movements = [];

    function layers(markup) {
        const template = document.createElement('template');
        template.innerHTML = markup;
        for (const image of template.content.querySelectorAll('img, image')) {
            const attr = image.tagName.toLowerCase() === 'image' ? 'href' : 'src';
            image.dataset.source = image.getAttribute(attr);
            image.removeAttribute(attr);
            if (attr === 'src') { image.decoding = 'async'; image.draggable = false; }
        }
        return template.content;
    }

    const slots = CATEGORY_BOOKS.map((book, index) => {
        const slot = document.createElement('div');
        slot.className = 'category-slot';
        slot.dataset.categoryKind = book.key;
        slot.style.setProperty('--category-board', CATEGORY_TONES[book.key].board);
        const hit = document.createElement('button');
        hit.type = 'button';
        hit.className = 'category-hit';
        hit.dataset.categoryIndex = String(index);
        hit.setAttribute('aria-label', book.name);
        hit.setAttribute('aria-pressed', 'false');
        const position = document.createElement('div');
        position.className = 'category-position';
        position.setAttribute('aria-hidden', 'true');
        const volume = document.createElement('div');
        volume.className = 'category-volume';
        for (const [name, content] of Object.entries(book.faces)) {
            const face = document.createElement('div');
            face.className = `face ${name}`;
            face.append(layers(enhanceCategoryFace(book.key, name, content)));
            volume.append(face);
        }
        for (const name of ['top', 'bottom']) {
            const cap = document.createElement('div');
            cap.className = `cap ${name}`;
            cap.append(layers(book.cap));
            volume.append(cap);
        }
        position.append(volume);
        const shadow = document.createElement('div');
        shadow.className = 'category-shadow';
        shadow.setAttribute('aria-hidden', 'true');
        const contact = document.createElement('div');
        contact.className = 'category-contact';
        contact.setAttribute('aria-hidden', 'true');
        slot.append(shadow, contact, position, hit);
        scene.append(slot);
        for (const svg of volume.querySelectorAll('svg.heat, svg[data-category-motion]')) { svg.pauseAnimations(); svg.setCurrentTime(0); }
        return { ...book, slot, hit, position, volume, shadow, contact, loaded: false, url: '' };
    });

    function load(image) {
        const url = image.dataset.source;
        if (!url) return Promise.resolve();
        if (!assets.has(url)) {
            assets.set(url, new Promise((resolve, reject) => {
                const source = new Image();
                source.onload = () => source.decode().then(resolve, resolve);
                source.onerror = () => reject(new Error(`Não foi possível carregar ${url}`));
                source.src = url;
            }));
        }
        return assets.get(url).then(() => {
            if (disposed) return;
            image.setAttribute(image.tagName.toLowerCase() === 'image' ? 'href' : 'src', url);
            delete image.dataset.source;
        });
    }

    async function prepare(index) {
        const slot = slots[index];
        if (!slot.loaded) {
            await Promise.all([...slot.volume.querySelectorAll('img, image')].map(load));
            slot.loaded = true;
        }
    }

    function effect(slot, active) {
        for (const svg of slot.volume.querySelectorAll('svg.heat, svg[data-category-motion]')) {
            svg.pauseAnimations();
            svg.setCurrentTime(0);
            if (active && !reduced.matches) svg.unpauseAnimations();
        }
    }

    function bounds(center, edges) {
        const a = center * edges[0] + edges[1], b = center * edges[2] + edges[3];
        const c = center * edges[4] + edges[5], d = center * edges[6] + edges[7];
        return { left: Math.min(a, b, c, d), right: Math.max(a, b, c, d) };
    }

    function shadowTransform(pose) {
        const depth = pose.z / SIZE.pull;
        const width = pose.rect.right - pose.rect.left;
        const x = (pose.rect.left + pose.rect.right) / 2 - 55 + 28 + 193 * depth;
        return `translate3d(${x}px,${67 * depth}px,0) scale(${Math.max(0.5, width / 110 * (1 - 0.16 * depth))},${1 - 0.1 * depth})`;
    }

    function updateTitle() {
        const index = Math.max(0, selected);
        if (selected >= 0) {
            const environment = CATEGORY_ENVIRONMENTS[slots[selected].key];
            section.style.setProperty('--genre-environment-bg', environment.background);
            section.style.setProperty('--genre-environment-ink', neutralInk(environment.background));
            section.dataset.genreActive = 'true';
        } else {
            delete section.dataset.genreActive;
            section.style.removeProperty('--genre-environment-ink');
        }
        for (const [i, title] of [...titleStrip.children].entries()) {
            title.classList.toggle('is-current', i % slots.length === index);
            title.classList.toggle('is-active', selected >= 0 && i % slots.length === selected);
        }
        const inset = innerWidth <= 760 ? 8 : 32;
        titleStrip.style.transform = `translate3d(${inset - titleStrip.children[index].offsetLeft}px,0,0)`;
        caption.textContent = selected < 0 ? 'Explore os gêneros literários' : `[ ▸ ] ${slots[selected].name}`;
    }

    // Pack projected silhouettes, including intermediate rotation, rather than flat cover widths.
    function arrange(poses) {
        const origin = SIZE.scene / 2;
        // Each corner is affine in horizontal position. Reuse its projection throughout the solver.
        const footprints = poses.map(p => {
            const angle = p.angle * Math.PI / 180, sin = Math.sin(angle), cos = Math.cos(angle);
            const edges = [];
            for (const x of [-SIZE.width / 2, SIZE.width / 2]) {
                for (const z of [-SIZE.depth / 2, SIZE.depth / 2]) {
                    const zoom = SIZE.perspective / (SIZE.perspective - p.z + x * sin - z * cos);
                    edges.push(zoom, origin + (x * cos + z * sin - origin) * zoom);
                }
            }
            return edges;
        });
        let widths = footprints.map(edges => { const r = bounds(origin, edges); return r.right - r.left; });
        let arranged;
        for (let iteration = 0; iteration < 6; iteration++) {
            let cursor = (SIZE.scene - widths.reduce((a, b) => a + b, 0) - SIZE.gap * (slots.length - 1)) / 2;
            arranged = poses.map((p, index) => {
                const desired = cursor + widths[index] / 2;
                let center = desired;
                for (let step = 0; step < 4; step++) {
                    const r = bounds(center, footprints[index]);
                    center += (desired - (r.left + r.right) / 2) * (SIZE.perspective - p.z) / SIZE.perspective;
                }
                const rect = bounds(center, footprints[index]);
                cursor += widths[index] + SIZE.gap;
                return { ...p, x: center - SIZE.width / 2, rect };
            });
            widths = arranged.map(p => p.rect.right - p.rect.left);
        }
        return arranged;
    }

    function layout(animate = false) {
        const from = animate ? slots.map(slot => {
            const position = new DOMMatrixReadOnly(getComputedStyle(slot.position).transform);
            const volume = new DOMMatrixReadOnly(getComputedStyle(slot.volume).transform);
            return { angle: Math.atan2(-volume.m13, volume.m11) * 180 / Math.PI, y: position.m42, z: position.m43 };
        }) : null;
        for (const movement of movements) movement.cancel();
        movements = [];
        const sceneWidth = SIZE.scene;
        const target = arrange(slots.map((slot, index) => {
            const active = selected === index;
            return { angle: active ? 0 : 90, y: active ? 6 : 0, z: active ? SIZE.pull : 0 };
        }));
        for (const [index, slot] of slots.entries()) {
            const active = selected === index;
            const pose = target[index];
            const projectedCenter = (pose.rect.left + pose.rect.right) / 2;
            const hitWidth = pose.rect.right - pose.rect.left + (active ? 24 : 0);
            slot.position.style.setProperty('--book-x', `${pose.x}px`);
            slot.position.style.setProperty('--book-y', `${pose.y}px`);
            slot.position.style.setProperty('--book-z', `${pose.z}px`);
            slot.volume.style.setProperty('--book-angle', `${pose.angle}deg`);
            slot.hit.style.left = `${projectedCenter - hitWidth / 2}px`;
            slot.hit.style.width = `${hitWidth}px`;
            slot.hit.style.zIndex = active ? '5' : '4';
            slot.shadow.style.setProperty('--shadow-transform', shadowTransform(pose));
            slot.shadow.style.opacity = active ? '0.34' : '0.26';
            slot.contact.style.left = `${pose.rect.right + 3}px`;
            slot.contact.hidden = index === slots.length - 1;
        }
        if (from && !reduced.matches) {
            const frames = Array.from({ length: 33 }, (_, step) => arrange(target.map((p, index) => {
                const t = step / 32, previous = from[index];
                return { angle: previous.angle + (p.angle - previous.angle) * t,
                    y: previous.y + (p.y - previous.y) * t, z: previous.z + (p.z - previous.z) * t };
            })));
            const timing = { duration: 650, easing: 'cubic-bezier(.2,.7,.2,1)' };
            for (const [index, slot] of slots.entries()) {
                movements.push(slot.position.animate(frames.map(f => ({ transform: `translate3d(${f[index].x}px,${f[index].y}px,${f[index].z}px)` })), timing));
                movements.push(slot.volume.animate(frames.map(f => ({ transform: `rotateY(${f[index].angle}deg)` })), timing));
                movements.push(slot.shadow.animate(frames.map(f => ({ transform: shadowTransform(f[index]) })), timing));
            }
        }
        space.style.width = `${sceneWidth * scale}px`;
        space.style.height = `${620 * scale}px`;
        scene.style.width = `${sceneWidth}px`;
        scene.style.setProperty('--collection-scale', String(scale));
        updateTitle();
    }

    function close(animate = true) {
        intent++;
        if (selected < 0) {
            for (const slot of slots) slot.hit.removeAttribute('aria-busy');
            return;
        }
        selected = -1;
        layout(animate);
        for (const slot of slots) {
            slot.slot.classList.remove('is-selected');
            slot.hit.setAttribute('aria-pressed', 'false');
            slot.hit.removeAttribute('aria-busy');
            effect(slot, false);
        }
    }

    async function select(index, scroll = false) {
        if (selected === index) {
            intent++; // Returning to the open book cancels a slower, still-decoding neighbour.
            for (const slot of slots) slot.hit.removeAttribute('aria-busy');
            return;
        }
        const request = ++intent;
        slots[index].hit.setAttribute('aria-busy', 'true');
        try { await prepare(index); }
        catch (error) { slots[index].hit.removeAttribute('aria-busy'); console.error(error); return; }
        if (disposed || request !== intent || document.hidden) return;
        selected = index;
        layout(true);
        for (const [i, slot] of slots.entries()) {
            const active = i === index;
            slot.slot.classList.toggle('is-selected', active);
            slot.hit.setAttribute('aria-pressed', String(active));
            slot.hit.removeAttribute('aria-busy');
            effect(slot, active);
        }
        if (scroll && viewport.scrollWidth > viewport.clientWidth) {
            const button = slots[index].hit;
            viewport.scrollTo({ left: (parseFloat(button.style.left) + parseFloat(button.style.width) / 2) * scale - viewport.clientWidth / 2, behavior: reduced.matches ? 'instant' : 'smooth' });
        }
    }

    viewport.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch') return;
        const point = `${event.clientX},${event.clientY}`;
        if (point === lastPointer) return; // Layout cannot synthesize a new hover selection.
        lastPointer = point;
        const hit = event.target.closest('.category-hit');
        if (hit) void select(Number(hit.dataset.categoryIndex));
        else if (selected >= 0) close();
    }, { passive: true, signal });
    viewport.addEventListener('pointerleave', event => {
        if (event.pointerType !== 'touch' && !viewport.querySelector('.category-hit:focus-visible')) close();
        lastPointer = '';
    }, { signal });

    slots.forEach((slot, index) => {
        slot.hit.addEventListener('focus', () => {
            if (slot.hit.matches(':focus-visible')) void select(index, true);
        }, { signal });
        slot.hit.addEventListener('blur', event => { if (!viewport.contains(event.relatedTarget)) close(); }, { signal });
        slot.hit.addEventListener('click', event => {
            if (selected === index && slot.url && event.pointerType !== 'touch') location.assign(slot.url);
            else if (selected === index && event.pointerType === 'touch') close();
            else void select(index, true);
        }, { signal });
        slot.hit.addEventListener('keydown', event => {
            const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
            let next;
            if (step) next = (index + step + slots.length) % slots.length;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = slots.length - 1;
            if (next !== undefined) { event.preventDefault(); slots[next].hit.focus({ preventScroll: true }); }
            if (event.key === 'Escape') { event.preventDefault(); close(); }
        }, { signal });
    });

    function resize() {
        // Preserve the previous book scale; the editorial header grows the section instead.
        const navHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h'));
        const previousHeadingHeight = navHeight + 40 + titleBand.getBoundingClientRect().height;
        const heightScale = Math.max(0.65, (innerHeight - previousHeadingHeight) / 620);
        scale = innerWidth <= 760 ? Math.min(0.92, (innerWidth - 32) / 400, heightScale)
            : Math.min(1.6, (innerWidth - 32) / SIZE.scene, heightScale);
        layout();
        if (initialLayout && innerWidth <= 760) {
            viewport.scrollLeft = Math.max(0, parseFloat(slots[0].hit.style.left) * scale - 16);
        }
        initialLayout = false;
    }
    const observer = new IntersectionObserver(entries => { if (!entries[0].isIntersecting) close(false); });
    observer.observe(section);
    window.addEventListener('resize', resize, { passive: true, signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) close(false); }, { signal });
    reduced.addEventListener('change', () => {
        if (selected >= 0) effect(slots[selected], true);
        if (reduced.matches) layout();
    }, { signal });
    resize();
    section.dataset.collectionReady = 'loading';
    void (async () => {
        // Prioritize exact full-resolution spines; cover, reverse and effects decode on intent.
        for (let index = 0; index < slots.length; index += 2) {
            await Promise.all(slots.slice(index, index + 2).map(slot => Promise.all([...slot.volume.querySelectorAll('.spine img')].map(load))));
        }
        if (!disposed) section.dataset.collectionReady = 'true';
        // Decode the approved faces before the first grab; idle perspective also reveals their edges.
        for (let index = 0; index < slots.length && !disposed; index += 2) {
            await Promise.all(slots.slice(index, index + 2).map((_, offset) => prepare(index + offset)));
        }
    })().catch(error => console.error(error));
    void fetch('/api/v1/categorias', { signal }).then(response => {
        if (!response.ok) return [];
        return response.json();
    }).then(records => {
        for (const slot of slots) {
            const record = records.find(item => normalize(item.nome) === normalize(slot.name));
            if (record?.id) {
                slot.url = `/Catalogo?categoriaId=${encodeURIComponent(record.id)}`;
                slot.hit.dataset.url = slot.url;
            }
        }
    }).catch(error => { if (error.name !== 'AbortError') console.warn('Catálogo de categorias indisponível.'); });

    function dispose() { disposed = true; close(false); observer.disconnect(); abort.abort(); }
    window.addEventListener('pagehide', event => { if (!event.persisted) dispose(); }, { signal });
    return { dispose };
}
