import * as THREE from 'three';
import { BookResources, BOOK } from './book.js';
import { HERO_ASSETS, categoryAssets, drawCoverImage } from './art.js';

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
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.02;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 45);
        this.camera.position.set(0, 0, 10.4);

        // Balanced editorial lighting that preserves natural artwork colors
        this.scene.add(new THREE.HemisphereLight('#fffdf8', '#9c968b', 1.45));

        const key = new THREE.DirectionalLight('#fffaf2', 1.75);
        key.position.set(-2.6, 6.8, 6.2);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.camera.left = -7.5;
        key.shadow.camera.right = 7.5;
        key.shadow.camera.top = 6;
        key.shadow.camera.bottom = -6;
        key.shadow.camera.near = 1;
        key.shadow.camera.far = 22;
        key.shadow.normalBias = 0.022;
        key.shadow.bias = -0.00025;
        key.shadow.radius = 4;
        this.scene.add(key);

        const fill = new THREE.DirectionalLight('#e3ebf5', 0.68);
        fill.position.set(5.5, 1.8, 3.2);
        this.scene.add(fill);

        // Subtle shadow-receiving backdrop plane for Stripe Press bookshelf gallery shadows
        this.shadowWall = new THREE.Mesh(
            new THREE.PlaneGeometry(32, 20),
            new THREE.ShadowMaterial({ opacity: 0.11 })
        );
        this.shadowWall.position.set(0, 0, -1.55);
        this.shadowWall.receiveShadow = true;
        this.scene.add(this.shadowWall);

        this.resources = new BookResources(this.renderer, () => {
            this.needsRender = true;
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

        // Progressive image cache for approved WebP backgrounds
        this.bgImages = new Map();
        this.activeBgKey = 'hero';
        this.oldBgImg = null;
        this.newBgImg = null;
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
            if (this.activeBgKey === key) {
                this.newBgImg = img;
            }
            this.wake();
        }, { once: true });
        this.bgImages.set(key, img);
        return img;
    }

    getBgUrl(key) {
        if (key === 'hero') return HERO_ASSETS.heroBg;
        if (key === 'about') return HERO_ASSETS.aboutBg;
        return categoryAssets(key).background;
    }

    changeBackground(key) {
        if (this.activeBgKey === key) return;
        this.activeBgKey = key;
        const prevReady = this.newBgImg && this.newBgImg.complete && this.newBgImg.naturalWidth > 0;
        if (prevReady) {
            this.oldBgImg = this.newBgImg;
        }
        this.newBgImg = this.loadBgImage(key, this.getBgUrl(key));
        this.mixBg = this.options.reduced ? 1 : 0;
        this.bgDirty = true;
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

        // Progressive preparation as chapters approach viewport
        this.observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                if (entry.target.id === 'sobre') {
                    this.institutional.prepareInside();
                    this.loadBgImage('about', HERO_ASSETS.aboutBg);
                }
                if (entry.target.id === 'categorias') {
                    this.prepareShelf();
                }
            }
        }, { rootMargin: '120% 0px' });

        this.observer.observe(document.querySelector('#sobre'));
        this.observer.observe(document.querySelector('#categorias'));
        this.wake();
    }

    resize() {
        this.width = innerWidth;
        this.height = innerHeight;
        this.mobile = this.width <= 760;
        this.pixelRatio = Math.min(devicePixelRatio || 1, this.mobile ? 1.5 : 1.85);
        this.renderer.setPixelRatio(this.pixelRatio);
        this.renderer.setSize(this.width, this.height, false);
        this.camera.aspect = this.width / Math.max(1, this.height);
        this.camera.updateProjectionMatrix();

        const rect = this.window.getBoundingClientRect();
        this.background.width = Math.max(1, Math.min(1920, Math.round(rect.width * Math.min(devicePixelRatio || 1, 1.5))));
        this.background.height = Math.max(1, Math.min(1080, Math.round(rect.height * Math.min(devicePixelRatio || 1, 1.5))));

        this.aboutStart = document.querySelector('#sobre').offsetTop / Math.max(1, this.height);
        this.shelfStart = document.querySelector('#categorias').offsetTop / Math.max(1, this.height);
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
                this.schedule(next);
            }
        };
        next();
    }

    schedule(callback) {
        const id = setTimeout(() => {
            this.idleJobs.delete(id);
            callback();
        }, 24);
        this.idleJobs.add(id);
    }

    select(index, transient = true) {
        if (index >= 0 && index < this.categories.length) {
            this.preview = index;
            const theme = this.categories[index].theme;
            this.loadBgImage(theme, this.getBgUrl(theme));
        }
        this.selected = transient ? index : -1;
        this.wake();
    }

    release() {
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

        if (this.progress > this.shelfStart - 0.25 && this.books.length > 0) {
            this.raycaster.setFromCamera(this.pointer, this.camera);
            const hit = this.raycaster.intersectObjects(this.shelf.children, true)[0];
            if (hit) {
                const i = hit.object.userData.index;
                if (i !== this.selected) {
                    this.options.onSelect(i);
                }
                this.canvas.style.cursor = this.categories[i]?.url ? 'pointer' : 'default';
            } else {
                this.canvas.style.cursor = 'default';
                this.release();
            }
        } else {
            this.canvas.style.cursor = 'default';
        }
        this.wake();
    }

    click(event) {
        if (this.progress < this.shelfStart - 0.25 || this.books.length === 0) return;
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

    render(now) {
        this.frame = 0;
        if (this.disposed) return;

        const dt = Math.min((now - (this.previousTime || now - 16)) / 1000, 0.12);
        this.previousTime = now;

        const scrollLerp = this.options.reduced ? 1 : 1 - Math.exp(-dt * 10);
        const bookLerp = this.options.reduced ? 1 : 1 - Math.exp(-dt * 11);

        this.progress = mix(this.progress, this.targetProgress, scrollLerp);
        this.startedAt ??= now;
        this.intro = this.options.reduced ? 1 : clamp((now - this.startedAt) / 1050, 0, 1);

        // Chapter transition curves (mutually exclusive opacities prevent section overlap)
        let heroOpacity;
        let aboutOpacity;
        let shelfOpacity;
        let open;
        let closeExit;
        let shelf;

        if (this.options.reduced) {
            const y = this.targetProgress;
            const inAbout = y >= this.aboutStart - 0.35 && y < this.shelfStart - 0.35;
            const inShelf = y >= this.shelfStart - 0.35;
            heroOpacity = (!inAbout && !inShelf) ? 1 : 0;
            aboutOpacity = inAbout ? 1 : 0;
            shelfOpacity = inShelf ? 1 : 0;
            open = inAbout ? 1 : 0;
            closeExit = inShelf ? 1 : 0;
            shelf = inShelf ? 1 : 0;
        } else {
            const heroOut = smooth(0.18, this.aboutStart - 0.16, this.progress);
            const aboutIn = smooth(this.aboutStart - 0.30, this.aboutStart + 0.14, this.progress);
            const aboutOut = smooth(this.shelfStart - 0.72, this.shelfStart - 0.30, this.progress);

            heroOpacity = 1 - heroOut;
            aboutOpacity = aboutIn * (1 - aboutOut);

            // Book opens smoothly from Hero -> Sobre, closes completely, then exits before shelf rises
            const openIn = smooth(this.aboutStart - 0.58, this.aboutStart + 0.24, this.progress);
            const closeOut = 1 - smooth(this.shelfStart - 0.88, this.shelfStart - 0.44, this.progress);
            open = openIn * closeOut;
            closeExit = smooth(this.shelfStart - 0.46, this.shelfStart - 0.16, this.progress);
            shelf = smooth(this.shelfStart - 0.18, this.shelfStart + 0.14, this.progress);
            shelfOpacity = shelf;
        }

        // Apply scroll-driven chapter opacities to eliminate any HTML overlap
        this.root.style.setProperty('--hero-opacity', heroOpacity.toFixed(3));
        this.root.style.setProperty('--about-opacity', aboutOpacity.toFixed(3));
        this.root.style.setProperty('--shelf-opacity', shelfOpacity.toFixed(3));

        if (open > 0.01) {
            this.institutional.prepareInside();
            this.loadBgImage('about', HERO_ASSETS.aboutBg);
        }
        if (shelf > 0.001 || closeExit > 0.2) {
            this.prepareShelf();
        }

        // ── Institutional 3D Book (Hero closed -> Sobre open -> Closing -> Exit) ────
        const book = this.institutional;
        const heroScale = this.mobile ? 0.64 : 0.90;
        const openScale = this.mobile ? 0.42 : 0.88;
        const bookScale = mix(heroScale, openScale, open) * (1 - closeExit * 0.45);

        book.group.visible = closeExit < 0.98;
        book.group.scale.setScalar(bookScale);

        const entrance = 1 - easeOutCubic(this.intro);
        const reactive = this.options.reduced ? 0 : 1;

        // When open = 1, shift X by +BOOK.width/2 * bookScale so the two-page spread is centered at X = 0
        const openCenterOffset = open * (BOOK.width * 0.5) * bookScale;
        const heroY = this.mobile ? -0.14 : -0.26;
        const openY = this.mobile ? 0.68 : -0.05;

        book.group.position.set(
            openCenterOffset,
            mix(heroY, openY, open) + closeExit * 4.6 - entrance * 0.45,
            -entrance * 1.8 - closeExit * 1.5
        );

        book.group.rotation.set(
            mix(-0.055, 0.025, open) + this.motionPointer.y * 0.022 * reactive * (1 - open * 0.7),
            mix(0.36, 0, open) + closeExit * 0.85 + this.motionPointer.x * 0.032 * reactive * (1 - open * 0.7),
            mix(-0.06, 0, open) + entrance * 0.12
        );
        book.open(open);

        // ── 8-Book Interactive Category Bookshelf ───────────────────────────
        this.shelf.visible = shelf > 0.001;
        const n = this.books.length;
        const shelfScale = this.mobile ? 0.46 : 0.68;
        const spacing = this.mobile ? 0.42 : 0.60;
        const shelfY = this.mobile ? 0.25 : 0.02;

        this.shelf.position.set(0, shelfY, 0);
        this.shelf.scale.setScalar(shelfScale);

        const selected = this.selected;
        let booksAnimating = false;

        this.books.forEach((b, i) => {
            const targetAmount = selected === i ? 1 : 0;
            b.amount = mix(b.amount || 0, targetAmount, bookLerp);

            const insert = smooth(0, 0.80, shelf - i * 0.022);
            let targetX = (i - (n - 1) / 2) * spacing;
            if (selected >= 0 && selected !== i) {
                const spread = this.mobile ? 0.58 : 0.92;
                targetX += i < selected ? -spread : spread;
            }
            b.x = mix(b.x ?? targetX, targetX, bookLerp);

            const subordinateZ = selected >= 0 && selected !== i ? -0.28 : 0;
            const targetZ = mix(subordinateZ, 1.85, b.amount);
            b.z = mix(b.z ?? targetZ, targetZ, bookLerp);

            const liftY = b.amount * 0.14;
            b.group.position.set(
                b.x,
                -(1 - insert) * (3.2 + i * 0.10) + liftY,
                b.z
            );

            // Resting on shelf: upright showing crisp spine (~81°); Selected: rotates smoothly to reveal front cover
            b.group.rotation.set(
                mix(0, -0.03, b.amount),
                mix(Math.PI * 0.46, -0.12, b.amount),
                0
            );
            b.group.scale.setScalar(mix(0.92, 1.08, b.amount));

            if (Math.abs(b.amount - targetAmount) > 0.001 || Math.abs(b.x - targetX) > 0.002) {
                booksAnimating = true;
            }
        });

        // ── Background Selection & Crossfade (strictly monotonic with scroll) ──
        let desiredBg = 'hero';
        if (this.progress >= this.aboutStart - 0.38) {
            if (shelf > 0.35 && selected >= 0) {
                desiredBg = this.categories[selected]?.theme || 'romance';
            } else {
                desiredBg = 'about';
            }
        }

        this.changeBackground(desiredBg);
        const newBgReady = Boolean(this.newBgImg && this.newBgImg.complete && this.newBgImg.naturalWidth > 0);
        if (newBgReady) {
            this.mixBg = this.options.reduced ? 1 : Math.min(1, this.mixBg + dt * 2.4);
        }

        if (this.mixBg < 1 || this.bgDirty || this.lastDrawnBg !== this.activeBgKey) {
            const ctx = this.backgroundContext;
            const w = this.background.width;
            const h = this.background.height;
            ctx.fillStyle = '#F5F2EC';
            ctx.fillRect(0, 0, w, h);

            if (this.mixBg < 1 && this.oldBgImg && this.oldBgImg.complete && this.oldBgImg.naturalWidth > 0) {
                ctx.globalAlpha = 1;
                drawCoverImage(ctx, this.oldBgImg, w, h);
            }
            if (newBgReady) {
                ctx.globalAlpha = this.mixBg >= 1 ? 1 : smooth(0, 1, this.mixBg);
                drawCoverImage(ctx, this.newBgImg, w, h);
                ctx.globalAlpha = 1;
                if (this.mixBg >= 1) {
                    this.bgDirty = false;
                    this.lastDrawnBg = this.activeBgKey;
                }
            }
        }

        // Scene window opacity: Hero = 1.0, Sobre = 0.94, Shelf resting = 0.0 (calm paper wall), Shelf selected = 0.90
        let targetWinOpacity = 1;
        if (closeExit > 0.02 || shelf > 0.02) {
            const shelfBgOpacity = selected >= 0 ? 0.90 : 0.0;
            targetWinOpacity = mix(0.94, shelfBgOpacity, Math.max(closeExit, shelf));
        } else if (open > 0.02) {
            targetWinOpacity = mix(1.0, 0.94, open);
        }
        this.winOpacity = mix(this.winOpacity ?? targetWinOpacity, targetWinOpacity, bookLerp);
        this.window.style.opacity = this.winOpacity.toFixed(3);

        // Soft drop shadows on the paper wall when browsing the bookshelf
        this.shadowWall.visible = shelf > 0.35 && selected < 0;

        this.renderer.render(this.scene, this.camera);

        if (!this.firstFrame) {
            performance.mark('aurea:first-frame');
            this.firstFrame = true;
        }

        // Adaptive pixel ratio fallback only on sustained slow frames
        if (dt > 0.040 && this.intro === 1) {
            this.slowFrames = (this.slowFrames || 0) + 1;
        }
        if (this.slowFrames > 14 && this.pixelRatio > 1) {
            this.pixelRatio = 1;
            this.renderer.setPixelRatio(1);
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
            Math.abs(this.winOpacity - targetWinOpacity) > 0.005 ||
            this.intro < 1;

        this.canvas.dataset.motion = animating ? 'moving' : 'settled';
        if (animating) {
            this.wake();
        }
    }

    dispose() {
        if (this.disposed) return;
        this.disposed = true;
        cancelAnimationFrame(this.frame);
        this.abort.abort();
        this.observer?.disconnect();
        this.idleJobs.forEach(clearTimeout);
        this.idleJobs.clear();
        this.resources.dispose();
        this.shadowWall.geometry.dispose();
        this.shadowWall.material.dispose();
        this.scene.clear();
        this.renderer.renderLists.dispose();
        this.renderer.dispose();
        this.bgImages.clear();
        this.oldBgImg = null;
        this.newBgImg = null;
    }
}
