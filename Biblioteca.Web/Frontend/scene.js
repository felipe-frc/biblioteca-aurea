import * as THREE from 'three';
import { BookResources, BOOK } from './book.js';
import {
    HERO_ASSETS,
    categoryAssets,
    drawAboutBackground,
    drawMidnightBackground,
    drawCoverImage
} from './art.js';

const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
};
const easeOutCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export class BookScene {
    constructor(root, categories, options) {
        this.root = root;
        this.categories = categories;
        this.options = options;

        this.canvas = root.querySelector('.books-canvas');
        this.background = root.querySelector('.landscape-canvas');
        this.backgroundContext = this.background.getContext('2d', { alpha: false });
        this.window = root.querySelector('.scene-window');

        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance'
        });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        // NeutralToneMapping preserves exact sRGB artwork vibrancy and deep photographic contrast
        this.renderer.toneMapping = THREE.NeutralToneMapping;
        this.renderer.toneMappingExposure = 1.02;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
        this.camera.position.set(0, 0, 10.6);

        // Calibrated 3-point editorial studio lighting (crisp contrast, faithful color)
        this.scene.add(new THREE.HemisphereLight('#fffdf9', '#5a6370', 1.15));

        const key = new THREE.DirectionalLight('#fffbf3', 1.95);
        key.position.set(-2.4, 7.2, 6.8);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.camera.left = -8.5;
        key.shadow.camera.right = 8.5;
        key.shadow.camera.top = 6.5;
        key.shadow.camera.bottom = -6.5;
        key.shadow.camera.near = 1;
        key.shadow.camera.far = 24;
        key.shadow.normalBias = 0.02;
        key.shadow.bias = -0.0002;
        key.shadow.radius = 5;
        this.scene.add(key);

        const fill = new THREE.DirectionalLight('#dce6f4', 0.58);
        fill.position.set(5.8, 2.0, 3.6);
        this.scene.add(fill);

        const rim = new THREE.DirectionalLight('#f4e7d2', 0.35);
        rim.position.set(0, 4.5, -5.0);
        this.scene.add(rim);

        // Subtle floor contact shadow beneath the bookshelf (replaces artificial giant backdrop shadow)
        this.shadowFloor = new THREE.Mesh(
            new THREE.PlaneGeometry(26, 12),
            new THREE.ShadowMaterial({ opacity: 0.28 })
        );
        this.shadowFloor.rotation.x = -Math.PI / 2;
        this.shadowFloor.position.set(0, -1.66, 0.2);
        this.shadowFloor.receiveShadow = true;
        this.shadowFloor.visible = false;
        this.scene.add(this.shadowFloor);

        this.resources = new BookResources(this.renderer, () => {
            this.wake();
        });

        this.institutional = this.resources.make({ name: 'Biblioteca Áurea', theme: 'aurea', index: 0 }, true);
        this.scene.add(this.institutional.group);

        this.shelf = new THREE.Group();
        this.scene.add(this.shelf);
        this.books = [];

        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2(3, 3);
        this.motionPointer = new THREE.Vector2(0, 0);

        this.selected = -1;
        this.preview = 0;
        this.hoveredIndex = -1;
        this.anticipationTimer = 0;

        // Progressive full-resolution background cache + offscreen programmatic backdrops
        this.bgImages = new Map();
        this.activeBgKey = 'hero';
        this.oldBgKey = null;
        this.mixBg = 1;
        this.bgDirty = true;

        this.loadBgImage('hero', HERO_ASSETS.heroBg);

        this.progress = 0;
        this.targetProgress = 0;
        this.intro = options.reduced ? 1 : 0;
        this.disposed = false;
        this.abort = new AbortController();
        this.signal = this.abort.signal;
        this.idleJobs = new Set();

        // Profiling metrics
        this.frameSamples = [];
        this.firstFrameMs = 0;

        this.onScroll = () => {
            this.targetProgress = scrollY / Math.max(1, this.height);
            this.wake();
        };
        this.onResize = () => {
            this.resize();
            this.onScroll();
        };
        this.onVisibility = () => {
            if (document.hidden) {
                cancelAnimationFrame(this.frame);
                this.frame = 0;
            } else {
                this.wake();
            }
        };
        this.onPointer = e => this.pointerMove(e);
        this.onLeave = () => {
            this.pointer.set(3, 3);
            this.motionPointer.set(0, 0);
            this.clearAnticipation();
            this.canvas.style.cursor = 'default';
            this.release();
        };
        this.onClick = e => this.click(e);
    }

    loadBgImage(key, url) {
        if (this.bgImages.has(key)) {
            return this.bgImages.get(key);
        }
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        img.addEventListener('load', () => {
            this.bgDirty = true;
            this.wake();
        }, { once: true });
        this.bgImages.set(key, img);
        return img;
    }

    isBgReady(key) {
        if (!key || key === 'about' || key === 'midnight') return true;
        const img = this.bgImages.get(key);
        return Boolean(img && img.complete && img.naturalWidth > 0);
    }

    drawBgLayer(ctx, key, w, h) {
        if (key === 'about') {
            drawAboutBackground(ctx, w, h);
            return;
        }
        if (key === 'midnight') {
            drawMidnightBackground(ctx, w, h);
            return;
        }
        const img = this.bgImages.get(key);
        if (img && img.complete && img.naturalWidth > 0) {
            drawCoverImage(ctx, img, w, h);
        }
    }

    changeBackground(key) {
        if (this.activeBgKey === key) return;
        if (this.isBgReady(this.activeBgKey)) {
            this.oldBgKey = this.activeBgKey;
        }
        this.activeBgKey = key;
        if (key !== 'about' && key !== 'midnight') {
            const url = key === 'hero' ? HERO_ASSETS.heroBg : categoryAssets(key).background;
            this.loadBgImage(key, url);
        }
        this.mixBg = this.options.reduced ? 1 : 0;
        this.bgDirty = true;
    }

    clearAnticipation() {
        if (this.anticipationTimer) {
            clearTimeout(this.anticipationTimer);
            this.anticipationTimer = 0;
        }
        this.hoveredIndex = -1;
    }

    start() {
        const passive = { passive: true, signal: this.signal };
        window.addEventListener('scroll', this.onScroll, passive);
        window.addEventListener('resize', this.onResize, passive);
        document.addEventListener('visibilitychange', this.onVisibility, { signal: this.signal });
        this.canvas.addEventListener('pointermove', this.onPointer, passive);
        this.canvas.addEventListener('pointerleave', this.onLeave, passive);
        this.canvas.addEventListener('pointerup', this.onClick, { signal: this.signal });
        this.canvas.addEventListener('webglcontextlost', event => {
            event.preventDefault();
            this.options.onFailure();
            this.dispose();
        }, { signal: this.signal });

        this.resize();
        this.onScroll();
        this.progress = this.targetProgress;

        // Pre-warm institutional inner pages and shaders shortly after first frame to eliminate scroll hitches
        this.schedule(() => {
            if (this.disposed) return;
            this.institutional.prepareInside();
            this.renderer.compile(this.scene, this.camera);
        }, 120);

        this.observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                if (entry.target.id === 'sobre') {
                    this.institutional.prepareInside();
                }
                if (entry.target.id === 'categorias') {
                    this.prepareShelf();
                }
            }
        }, { rootMargin: '140% 0px' });

        this.observer.observe(document.querySelector('#sobre'));
        this.observer.observe(document.querySelector('#categorias'));
        this.wake();
    }

    resize() {
        this.width = innerWidth;
        this.height = innerHeight;
        this.mobile = this.width <= 760;
        // Full physical pixel density up to 2x for crisp high-DPI rendering
        this.pixelRatio = Math.min(devicePixelRatio || 1, 2);
        this.renderer.setPixelRatio(this.pixelRatio);
        this.renderer.setSize(this.width, this.height, false);
        this.camera.aspect = this.width / Math.max(1, this.height);
        this.camera.updateProjectionMatrix();

        // Full-resolution background buffer matching physical viewport pixels (up to 4K)
        const bgW = Math.max(1, Math.min(3840, Math.round(this.width * this.pixelRatio)));
        const bgH = Math.max(1, Math.min(2160, Math.round(this.height * this.pixelRatio)));
        if (this.background.width !== bgW || this.background.height !== bgH) {
            this.background.width = bgW;
            this.background.height = bgH;
        }

        this.aboutStart = document.querySelector('#sobre').offsetTop / Math.max(1, this.height);
        this.shelfStart = document.querySelector('#categorias').offsetTop / Math.max(1, this.height);
        this.headerH = this.mobile ? 86 : 58;
        this.heroTop = this.mobile ? 192 : (this.width >= 1700 ? 180 : 170);
        this.bgDirty = true;
    }

    prepareShelf() {
        if (this.preparing) return;
        this.preparing = true;
        const next = () => {
            if (this.disposed || this.books.length >= this.categories.length) return;
            const index = this.books.length;
            const cat = this.categories[index];
            const book = this.resources.make(cat, false);
            book.group.userData.index = index;
            book.group.traverse(o => { o.userData.index = index; });
            this.books.push(book);
            this.shelf.add(book.group);
            this.wake();
            if (this.books.length < this.categories.length) {
                this.schedule(next, 20);
            }
        };
        next();
    }

    schedule(callback, delay = 24) {
        const id = setTimeout(() => {
            this.idleJobs.delete(id);
            callback();
        }, delay);
        this.idleJobs.add(id);
    }

    select(index, transient = true) {
        if (index >= 0 && index < this.categories.length) {
            this.preview = index;
            const theme = this.categories[index].theme;
            this.loadBgImage(theme, categoryAssets(theme).background);
        }
        this.selected = transient ? index : -1;
        this.wake();
    }

    release() {
        this.clearAnticipation();
        if (this.selected !== -1) {
            this.selected = -1;
            this.wake();
        }
    }

    pointerMove(event) {
        const r = this.canvas.getBoundingClientRect();
        this.pointer.set(
            ((event.clientX - r.left) / r.width) * 2 - 1,
            -((event.clientY - r.top) / r.height) * 2 + 1
        );
        this.motionPointer.set(this.pointer.x, this.pointer.y);

        if (this.progress > this.shelfStart - 0.15 && this.books.length > 0) {
            this.raycaster.setFromCamera(this.pointer, this.camera);
            const hit = this.raycaster.intersectObjects(this.shelf.children, true)[0];
            if (hit) {
                const i = hit.object.userData.index;
                // Immediately switch cursor to grab to convey physical book handling
                this.canvas.style.cursor = 'grab';
                if (i !== this.hoveredIndex && i !== this.selected) {
                    this.clearAnticipation();
                    this.hoveredIndex = i;
                    // Preload target background during the 100ms anticipation window
                    const theme = this.categories[i]?.theme;
                    if (theme) this.loadBgImage(theme, categoryAssets(theme).background);

                    // Short 100ms anticipation before pulling the book off the shelf
                    this.anticipationTimer = setTimeout(() => {
                        this.anticipationTimer = 0;
                        if (!this.disposed && this.hoveredIndex === i) {
                            this.options.onSelect(i);
                        }
                    }, this.options.reduced ? 0 : 100);
                }
            } else {
                this.canvas.style.cursor = 'default';
                this.release();
            }
        } else {
            this.canvas.style.cursor = 'default';
            this.clearAnticipation();
        }
        this.wake();
    }

    click(event) {
        if (this.progress < this.shelfStart - 0.15 || this.books.length === 0) return;
        this.pointerMove(event);
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hit = this.raycaster.intersectObjects(this.shelf.children, true)[0];
        if (hit) {
            const idx = hit.object.userData.index;
            if (this.mobile && this.selected !== idx) {
                this.options.onSelect(idx);
            } else {
                this.options.onVisit(idx);
            }
        }
    }

    wake() {
        if (!this.frame && !this.disposed && !document.hidden) {
            this.frame = requestAnimationFrame(t => this.render(t));
        }
    }

    publishMetrics() {
        const info = this.renderer.info;
        const avg = this.frameSamples.length
            ? this.frameSamples.reduce((a, b) => a + b, 0) / this.frameSamples.length
            : 0;
        const max = this.frameSamples.length ? Math.max(...this.frameSamples) : 0;
        window.__aureaMetrics = {
            dpr: this.pixelRatio,
            webglBuffer: [this.canvas.width, this.canvas.height],
            bgBuffer: [this.background.width, this.background.height],
            drawCalls: info.render.calls,
            triangles: info.render.triangles,
            geometries: info.memory.geometries,
            textures: info.memory.textures,
            firstFrameMs: Math.round(this.firstFrameMs),
            avgFrameMs: Number(avg.toFixed(2)),
            maxFrameMs: Number(max.toFixed(2))
        };
    }

    render(now) {
        this.frame = 0;
        if (this.disposed) return;

        const dtMs = this.previousTime ? Math.min(now - this.previousTime, 120) : 16.6;
        const dt = dtMs / 1000;
        this.previousTime = now;
        if (this.frameSamples.length < 240) this.frameSamples.push(dtMs);

        const scrollLerp = this.options.reduced ? 1 : 1 - Math.exp(-dt * 11);
        const bookLerp = this.options.reduced ? 1 : 1 - Math.exp(-dt * 12);

        this.progress = mix(this.progress, this.targetProgress, scrollLerp);
        this.startedAt ??= now;
        this.intro = this.options.reduced ? 1 : clamp((now - this.startedAt) / 950, 0, 1);

        // Normalized progress along Hero -> Sobre (0 = top Hero, 1 = settled Sobre)
        const heroToSobre = clamp(this.progress / Math.max(0.1, this.aboutStart), 0, 1);

        let heroOpacity;
        let cueOpacity;
        let aboutOpacity;
        let shelfOpacity;
        let stageExpand;
        let coverOpen;
        let leafTurn;
        let closeExit;
        let shelf;

        if (this.options.reduced) {
            const y = this.targetProgress;
            const inAbout = y >= this.aboutStart - 0.35 && y < this.shelfStart - 0.35;
            const inShelf = y >= this.shelfStart - 0.35;
            heroOpacity = (!inAbout && !inShelf) ? 1 : 0;
            cueOpacity = y <= 0.01 ? 1 : 0;
            aboutOpacity = inAbout ? 1 : 0;
            shelfOpacity = inShelf ? 1 : 0;
            stageExpand = (!inAbout && !inShelf) ? 0 : 1;
            coverOpen = inAbout ? 1 : 0;
            leafTurn = inAbout ? 1 : 0;
            closeExit = inShelf ? 1 : 0;
            shelf = inShelf ? 1 : 0;
        } else {
            // Immediate scroll cue dismissal on first effective scroll movement (1-4%)
            cueOpacity = 1 - smooth(0.004, 0.038, heroToSobre);
            heroOpacity = 1 - smooth(0.03, 0.34, heroToSobre);
            stageExpand = smooth(0.02, 0.32, heroToSobre);

            // Immediate book response:
            // 1-5%: begins turning; 5-40%: cover opens ~180°; 35-78%: 3D page curl turns; 78-100%: settled Sobre
            const openIn = smooth(0.04, 0.42, heroToSobre);
            const turnIn = smooth(0.35, 0.80, heroToSobre);

            // Sobre -> Categorias closing & clean exit before Midnight shelf rises
            const closeOut = 1 - smooth(this.shelfStart - 0.90, this.shelfStart - 0.44, this.progress);
            const turnBack = 1 - smooth(this.shelfStart - 0.96, this.shelfStart - 0.62, this.progress);
            coverOpen = openIn * closeOut;
            leafTurn = turnIn * turnBack;

            closeExit = smooth(this.shelfStart - 0.46, this.shelfStart - 0.16, this.progress);
            shelf = smooth(this.shelfStart - 0.16, this.shelfStart + 0.16, this.progress);

            const aboutIn = smooth(0.72, 0.96, heroToSobre);
            const aboutOut = smooth(this.shelfStart - 0.78, this.shelfStart - 0.34, this.progress);
            aboutOpacity = aboutIn * (1 - aboutOut);
            shelfOpacity = shelf;
        }

        // Update CSS custom properties cleanly
        const stageTopPx = mix(this.heroTop, this.headerH, stageExpand);
        this.root.style.setProperty('--stage-top', `${stageTopPx.toFixed(1)}px`);
        this.root.style.setProperty('--hero-opacity', heroOpacity.toFixed(3));
        this.root.style.setProperty('--cue-opacity', cueOpacity.toFixed(3));
        this.root.style.setProperty('--about-opacity', aboutOpacity.toFixed(3));
        this.root.style.setProperty('--shelf-opacity', shelfOpacity.toFixed(3));

        if (coverOpen > 0.01 || heroToSobre > 0.02) {
            this.institutional.prepareInside();
        }
        if (shelf > 0.001 || closeExit > 0.25) {
            this.prepareShelf();
        }

        // ── Institutional 3D Book (Enlarged ~22% on Hero & Sobre, immediate response) ──
        const book = this.institutional;
        const heroScale = this.mobile ? 0.76 : 1.12;
        const openScale = this.mobile ? 0.48 : 1.04;
        const bookScale = mix(heroScale, openScale, coverOpen) * (1 - closeExit * 0.45);

        book.group.visible = closeExit < 0.98;
        book.group.scale.setScalar(bookScale);

        const entrance = 1 - easeOutCubic(this.intro);
        const reactive = this.options.reduced ? 0 : 1;
        const startTilt = smooth(0.008, 0.32, heroToSobre);

        // Center two-page spread cleanly at X = 0 when opened
        const openCenterOffset = coverOpen * (BOOK.width * 0.5) * bookScale;
        const heroY = this.mobile ? -0.26 : -0.44;
        const openY = this.mobile ? 0.72 : -0.14;

        book.group.position.set(
            openCenterOffset,
            mix(heroY, openY, coverOpen) + closeExit * 4.8 - entrance * 0.45,
            -entrance * 1.6 - closeExit * 1.6
        );

        book.group.rotation.set(
            mix(-0.045, 0.03, coverOpen) + this.motionPointer.y * 0.020 * reactive * (1 - coverOpen * 0.75),
            mix(0.34, 0, startTilt) + closeExit * 0.85 + this.motionPointer.x * 0.028 * reactive * (1 - coverOpen * 0.75),
            mix(-0.05, 0, startTilt) + entrance * 0.10
        );
        book.open(coverOpen, leafTurn);

        // ── Enlarged 8-Book Midnight Interactive Bookshelf ──────────────────
        this.shelf.visible = shelf > 0.001;
        const n = this.books.length;
        const shelfScale = this.mobile ? 0.54 : 0.84;
        const spacing = this.mobile ? 0.44 : 0.68;
        const shelfY = this.mobile ? 0.16 : -0.22;

        this.shelf.position.set(0, shelfY, 0);
        this.shelf.scale.setScalar(shelfScale);

        const selected = this.selected;
        let booksAnimating = false;

        this.books.forEach((b, i) => {
            const targetAmount = selected === i ? 1 : 0;
            b.amount = mix(b.amount || 0, targetAmount, bookLerp);

            const insert = smooth(0, 0.82, shelf - i * 0.02);
            let targetX = (i - (n - 1) / 2) * spacing;
            if (selected >= 0 && selected !== i) {
                const spread = this.mobile ? 0.64 : 1.05;
                targetX += i < selected ? -spread : spread;
            }
            b.x = mix(b.x ?? targetX, targetX, bookLerp);

            const subordinateZ = selected >= 0 && selected !== i ? -0.35 : 0;
            const targetZ = mix(subordinateZ, 1.95, b.amount);
            b.z = mix(b.z ?? targetZ, targetZ, bookLerp);

            const liftY = b.amount * 0.06;
            b.group.position.set(
                b.x,
                -(1 - insert) * (3.4 + i * 0.10) + liftY,
                b.z
            );

            // Upright aligned spines on shelf -> smooth 3D pull-out revealing full-res front cover
            b.group.rotation.set(
                mix(0, -0.025, b.amount),
                mix(Math.PI * 0.45, -0.10, b.amount),
                0
            );
            b.group.scale.setScalar(mix(0.94, 1.08, b.amount));

            if (Math.abs(b.amount - targetAmount) > 0.001 || Math.abs(b.x - targetX) > 0.002) {
                booksAnimating = true;
            }
        });

        // ── Monotonic Full-Bleed Background Crossfade (Always opacity: 1.0!) ──
        let desiredBg = 'hero';
        if (heroToSobre >= 0.28) {
            if (shelf > 0.12 || closeExit > 0.45) {
                desiredBg = selected >= 0
                    ? (this.categories[selected]?.theme || 'romance')
                    : 'midnight';
            } else {
                desiredBg = 'about';
            }
        }

        this.changeBackground(desiredBg);
        const newBgReady = this.isBgReady(this.activeBgKey);
        if (newBgReady) {
            this.mixBg = this.options.reduced ? 1 : Math.min(1, this.mixBg + dt * 2.6);
        }

        if (this.mixBg < 1 || this.bgDirty || this.lastDrawnBg !== this.activeBgKey) {
            const ctx = this.backgroundContext;
            const w = this.background.width;
            const h = this.background.height;

            if (this.mixBg < 1 && this.oldBgKey && this.isBgReady(this.oldBgKey)) {
                ctx.globalAlpha = 1;
                this.drawBgLayer(ctx, this.oldBgKey, w, h);
            }
            if (newBgReady) {
                ctx.globalAlpha = this.mixBg >= 1 ? 1 : smooth(0, 1, this.mixBg);
                this.drawBgLayer(ctx, this.activeBgKey, w, h);
                ctx.globalAlpha = 1;
                if (this.mixBg >= 1) {
                    this.bgDirty = false;
                    this.lastDrawnBg = this.activeBgKey;
                }
            }
        }

        // Subtle grounded floor shadow in Midnight resting shelf
        this.shadowFloor.visible = shelf > 0.4 && selected < 0;

        this.renderer.render(this.scene, this.camera);

        if (!this.firstFrame) {
            performance.mark('aurea:first-frame');
            this.firstFrameMs = performance.now();
            this.firstFrame = true;
        }

        // Conservative adaptive DPR fallback only on severe sustained slowdowns (>55ms/frame)
        if (dt > 0.055 && this.intro === 1) {
            this.slowFrames = (this.slowFrames || 0) + 1;
        }
        if (this.slowFrames > 24 && this.pixelRatio > 1.25) {
            this.pixelRatio = 1.25;
            this.renderer.setPixelRatio(this.pixelRatio);
            this.renderer.setSize(this.width, this.height, false);
            this.slowFrames = 0;
        }

        const loading = this.preparing && this.books.length < this.categories.length;
        const bgPending = !newBgReady || this.mixBg < 1;
        const animating =
            loading ||
            bgPending ||
            booksAnimating ||
            Math.abs(this.progress - this.targetProgress) > 0.0003 ||
            this.intro < 1;

        this.canvas.dataset.motion = animating ? 'moving' : 'settled';
        this.publishMetrics();

        if (animating) {
            this.wake();
        }
    }

    dispose() {
        if (this.disposed) return;
        this.disposed = true;
        this.clearAnticipation();
        cancelAnimationFrame(this.frame);
        this.abort.abort();
        this.observer?.disconnect();
        this.idleJobs.forEach(clearTimeout);
        this.idleJobs.clear();
        this.institutional?.dispose();
        this.resources.dispose();
        this.shadowFloor.geometry.dispose();
        this.shadowFloor.material.dispose();
        this.scene.clear();
        this.renderer.renderLists.dispose();
        this.renderer.dispose();
        this.bgImages.clear();
    }
}
