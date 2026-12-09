import * as THREE from 'three';
import { BookResources, BOOK } from './book.js';
import {
    HERO_ASSETS,
    categoryAssets,
    drawAboutBackground,
    drawMidnightBackground,
    drawCoverImage,
    woodShelfTexture,
    particleSprite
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
        this.renderer.toneMapping = THREE.NoToneMapping;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        this.scene = new THREE.Scene();
        // Telephoto editorial FOV (26°) eliminates perspective distortion across the 8-book row
        this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
        this.camera.position.set(0, 0, 13.4);

        // Casebound-inspired 4-light editorial photography rig (calibrated for toneMapped:false sRGB)
        this.ambientLight = new THREE.AmbientLight('#ffffff', 0.58);
        this.scene.add(this.ambientLight);

        this.keyLight = new THREE.DirectionalLight('#fff6ea', 1.12);
        this.keyLight.position.set(-3.2, 6.2, 9.6);
        this.keyLight.castShadow = true;
        this.keyLight.shadow.mapSize.set(2048, 2048);
        this.keyLight.shadow.camera.left = -9.5;
        this.keyLight.shadow.camera.right = 9.5;
        this.keyLight.shadow.camera.top = 7;
        this.keyLight.shadow.camera.bottom = -7;
        this.keyLight.shadow.camera.near = 1;
        this.keyLight.shadow.camera.far = 30;
        this.keyLight.shadow.normalBias = 0.016;
        this.keyLight.shadow.bias = -0.00025;
        this.keyLight.shadow.radius = 5;
        this.scene.add(this.keyLight);

        this.sunLight = new THREE.DirectionalLight('#e6eef8', 0.54);
        this.sunLight.position.set(6.4, 5.2, 5.4);
        this.scene.add(this.sunLight);

        this.spotLight = new THREE.SpotLight('#fff6dc', 0.24, 0, 0.42, 0.92, 0);
        this.spotLight.position.set(4.5, 2.2, 9.0);
        this.scene.add(this.spotLight, this.spotLight.target);

        this.resources = new BookResources(this.renderer, () => {
            this.wake();
        });

        this.institutional = this.resources.make({ name: 'Biblioteca Áurea', theme: 'aurea', index: 0 }, true);
        this.scene.add(this.institutional.group);

        // Subtle atmospheric golden halo behind Hero book (never blooms over cover typography)
        this.particleTex = this.resources.canvasTexture(particleSprite(), true);
        this.heroHalo = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: this.particleTex,
                color: '#e5c687',
                transparent: true,
                opacity: 0.28,
                depthWrite: false
            })
        );
        this.heroHalo.scale.set(6.4, 7.4, 1);
        this.heroHalo.position.set(0, -0.1, -1.2);
        this.scene.add(this.heroHalo);

        // Discreet slow-drifting golden dust particles in Hero atmosphere
        this.initHeroParticles();

        // Bookshelf group + physical 3D dark matte wood shelf surface
        this.shelf = new THREE.Group();
        this.scene.add(this.shelf);
        this.books = [];

        const woodTex = this.resources.canvasTexture(woodShelfTexture(), true);
        const woodMat = new THREE.MeshPhongMaterial({
            map: woodTex,
            specular: new THREE.Color(0.08, 0.08, 0.09),
            shininess: 18
        });
        woodMat.toneMapped = false;
        this.resources.materials.add(woodMat);

        this.woodShelf = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.15, 3.4), woodMat);
        this.woodShelf.position.set(0, -BOOK.height / 2 - 0.078, -0.05);
        this.woodShelf.receiveShadow = true;
        this.woodShelf.castShadow = false;
        this.shelf.add(this.woodShelf);

        // Thin matte brass/sand front trim inlay on the wooden shelf
        const trimMat = new THREE.MeshPhongMaterial({
            color: '#7a6548',
            specular: new THREE.Color(0.35, 0.30, 0.22),
            shininess: 42
        });
        trimMat.toneMapped = false;
        this.resources.materials.add(trimMat);
        this.woodTrim = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.02, 0.03), trimMat);
        this.woodTrim.position.set(0, -BOOK.height / 2 - 0.012, 1.66);
        this.shelf.add(this.woodTrim);

        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2(3, 3);
        this.motionPointer = new THREE.Vector2(0, 0);

        this.selected = -1;
        this.preview = 0;
        this.hoveredIndex = -1;
        this.anticipationTimer = 0;

        this.bgImages = new Map();
        this.activeBgKey = 'hero';
        this.oldBgKey = null;
        this.mixBg = 1;
        this.bgZoom = 1;
        this.bgDirty = true;
        this.lastNavTheme = 'hero';

        this.loadBgImage('hero', HERO_ASSETS.heroBg);

        this.progress = 0;
        this.targetProgress = 0;
        this.intro = options.reduced ? 1 : 0;
        this.disposed = false;
        this.abort = new AbortController();
        this.signal = this.abort.signal;
        this.idleJobs = new Set();

        this.frameSamples = [];
        this.firstFrameMs = 0;

        this.onScroll = () => {
            this.targetProgress = scrollY / Math.max(1, this.height);
            this.canvas.dataset.motion = 'moving';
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

    initHeroParticles() {
        const count = 34;
        const positions = new Float32Array(count * 3);
        this.particleBase = new Float32Array(count * 3);
        this.particlePhases = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            // Deterministic golden-ratio distribution around the Hero book
            const angle = i * 2.39996;
            const radius = 1.65 + ((i * 37) % 100) / 100 * 2.7;
            const x = Math.cos(angle) * radius * 1.25;
            const y = Math.sin(angle) * radius * 0.82 - 0.1;
            const z = -0.8 + ((i * 19) % 100) / 100 * 1.4;
            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;
            this.particleBase[i * 3] = x;
            this.particleBase[i * 3 + 1] = y;
            this.particleBase[i * 3 + 2] = z;
            this.particlePhases[i] = i * 0.61;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({
            map: this.particleTex,
            color: '#f2d89f',
            size: 0.11,
            transparent: true,
            opacity: 0.55,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.particlesGeo = geo;
        this.particlesMat = mat;
        this.particles = new THREE.Points(geo, mat);
        this.scene.add(this.particles);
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

    drawBgLayer(ctx, key, w, h, zoom = 1) {
        if (key === 'about') {
            drawAboutBackground(ctx, w, h);
            return;
        }
        if (key === 'midnight') {
            drawMidnightBackground(ctx, w, h, this.bgImages.get('hero'));
            return;
        }
        const img = this.bgImages.get(key);
        if (img && img.complete && img.naturalWidth > 0) {
            drawCoverImage(ctx, img, w, h, zoom);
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
        this.bgZoom = 1;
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

        // Pre-warm institutional spread and shaders before first scroll
        this.schedule(() => {
            if (this.disposed) return;
            this.institutional.prepareInside();
            this.renderer.compile(this.scene, this.camera);
        }, 100);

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
        this.pixelRatio = Math.min(devicePixelRatio || 1, 2);
        this.renderer.setPixelRatio(this.pixelRatio);
        this.renderer.setSize(this.width, this.height, false);
        this.camera.aspect = this.width / Math.max(1, this.height);
        this.camera.updateProjectionMatrix();

        const bgW = Math.max(1, Math.min(3840, Math.round(this.width * this.pixelRatio)));
        const bgH = Math.max(1, Math.min(2160, Math.round(this.height * this.pixelRatio)));
        if (this.background.width !== bgW || this.background.height !== bgH) {
            this.background.width = bgW;
            this.background.height = bgH;
        }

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
        this.canvas.dataset.motion = 'moving';
        this.wake();
    }

    release() {
        this.clearAnticipation();
        if (this.selected !== -1) {
            this.selected = -1;
            this.canvas.dataset.motion = 'moving';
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
            const hit = this.raycaster.intersectObjects(this.books.map(b => b.group), true)[0];
            if (hit) {
                const i = hit.object.userData.index;
                this.canvas.style.cursor = 'grab';
                if (i !== this.hoveredIndex && i !== this.selected) {
                    this.clearAnticipation();
                    this.hoveredIndex = i;
                    const theme = this.categories[i]?.theme;
                    if (theme) this.loadBgImage(theme, categoryAssets(theme).background);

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
        const hit = this.raycaster.intersectObjects(this.books.map(b => b.group), true)[0];
        if (hit) {
            const idx = hit.object.userData.index;
            if (this.mobile) {
                // First tap selects; tapping the same book again closes selection
                if (this.selected === idx) {
                    this.release();
                } else {
                    this.options.onSelect(idx);
                }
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
            maxFrameMs: Number(max.toFixed(2)),
            shelfBookRotations: this.books.map(b => Number(b.group.rotation.y.toFixed(4))),
            selected: this.selected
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
        this.intro = this.options.reduced ? 1 : clamp((now - this.startedAt) / 900, 0, 1);

        const heroToSobre = clamp(this.progress / Math.max(0.1, this.aboutStart), 0, 1);

        let heroOpacity;
        let cueOpacity;
        let aboutOpacity;
        let shelfOpacity;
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
            coverOpen = inAbout ? 1 : 0;
            leafTurn = inAbout ? 1 : 0;
            closeExit = inShelf ? 1 : 0;
            shelf = inShelf ? 1 : 0;
        } else {
            // Immediate dismissal of scroll cue and smooth fade of Hero phrase
            cueOpacity = 1 - smooth(0.004, 0.036, heroToSobre);
            heroOpacity = 1 - smooth(0.02, 0.24, heroToSobre);

            // Exact choreography: cover opens (4-40%) -> single 3D leaf turns (38-82%) -> settled Sobre
            const openIn = smooth(0.03, 0.42, heroToSobre);
            const turnIn = smooth(0.40, 0.84, heroToSobre);

            // Sobre -> Categorias closing & exit before Midnight shelf rises
            const closeOut = 1 - smooth(this.shelfStart - 0.84, this.shelfStart - 0.42, this.progress);
            const turnBack = 1 - smooth(this.shelfStart - 0.90, this.shelfStart - 0.56, this.progress);
            coverOpen = openIn * closeOut;
            leafTurn = turnIn * turnBack;

            closeExit = smooth(this.shelfStart - 0.44, this.shelfStart - 0.14, this.progress);
            shelf = smooth(this.shelfStart - 0.16, this.shelfStart + 0.16, this.progress);

            const aboutIn = smooth(0.76, 0.98, heroToSobre);
            const aboutOut = smooth(this.shelfStart - 0.76, this.shelfStart - 0.34, this.progress);
            aboutOpacity = aboutIn * (1 - aboutOut);
            shelfOpacity = shelf;
        }

        // Update adaptive navbar theme cleanly
        const navTheme = (shelf > 0.18 || closeExit > 0.52) ? 'midnight' : (heroToSobre > 0.34 ? 'sobre' : 'hero');
        if (navTheme !== this.lastNavTheme) {
            document.body.dataset.navTheme = navTheme;
            this.lastNavTheme = navTheme;
        }

        this.root.style.setProperty('--hero-opacity', heroOpacity.toFixed(3));
        this.root.style.setProperty('--cue-opacity', cueOpacity.toFixed(3));
        this.root.style.setProperty('--about-opacity', aboutOpacity.toFixed(3));
        this.root.style.setProperty('--shelf-opacity', shelfOpacity.toFixed(3));

        if (coverOpen > 0.01 || heroToSobre > 0.02) {
            this.institutional.prepareInside();
        }
        if (shelf > 0.001 || closeExit > 0.22) {
            this.prepareShelf();
        }

        // Gentle camera approach during reading spread + Casebound pointer spot coupling
        const targetCamZ = mix(13.4, 11.8, coverOpen * (1 - closeExit));
        this.camera.position.z = mix(this.camera.position.z, targetCamZ, scrollLerp);

        // Subtle Casebound lighting adaptation: warmer/balanced on Hero & Shelf, bright airy on open Sobre
        this.ambientLight.intensity = mix(0.96, 1.18, coverOpen * (1 - closeExit));
        this.ambientLight.intensity = mix(0.58, 0.66, coverOpen * (1 - closeExit));
        this.keyLight.intensity = mix(1.12, 0.86, coverOpen * (1 - closeExit));
        this.sunLight.intensity = mix(0.54, 0.50, coverOpen * (1 - closeExit));
        if (!this.options.reduced && !this.mobile) {
            this.spotLight.position.x = mix(this.spotLight.position.x, 4.5 + this.motionPointer.x * 5.0, 0.08);
            this.spotLight.position.y = mix(this.spotLight.position.y, 2.2 + this.motionPointer.y * 3.0, 0.08);
        }

        // ── Institutional 3D Book (Hero positioned cleanly between title and scroll cue) ──
        const book = this.institutional;
        const heroScale = this.mobile ? 0.78 : 1.05;
        const openScale = this.mobile ? 0.48 : 0.98;
        const bookScale = mix(heroScale, openScale, coverOpen) * (1 - closeExit * 0.45);

        book.group.visible = closeExit < 0.98;
        book.group.scale.setScalar(bookScale);

        const entrance = 1 - easeOutCubic(this.intro);
        const reactive = this.options.reduced ? 0 : 1;
        const heroRestFactor = (1 - smooth(0.003, 0.08, heroToSobre)) * reactive;

        // Subtle ~8px float only at Hero rest, suspended progressively when scrolling begins
        const floatY = heroRestFactor > 0.001 ? Math.sin(now * 0.0015) * 0.055 * heroRestFactor : 0;

        // Atmospheric halo and slow golden dust particles active in Hero rest
        this.heroHalo.visible = heroRestFactor > 0.01;
        this.heroHalo.material.opacity = 0.24 * heroRestFactor;
        this.heroHalo.position.y = -0.34 + floatY;

        this.particles.visible = heroRestFactor > 0.01;
        this.particlesMat.opacity = 0.50 * heroRestFactor;
        if (this.particles.visible && !this.options.reduced) {
            const pPos = this.particlesGeo.attributes.position;
            const tSec = now * 0.00055;
            for (let i = 0; i < pPos.count; i++) {
                const ph = this.particlePhases[i];
                pPos.setXYZ(
                    i,
                    this.particleBase[i * 3] + Math.sin(tSec + ph) * 0.14,
                    this.particleBase[i * 3 + 1] + Math.cos(tSec * 0.8 + ph) * 0.12,
                    this.particleBase[i * 3 + 2]
                );
            }
            pPos.needsUpdate = true;
        }

        const startTilt = smooth(0.006, 0.34, heroToSobre);
        // Book positioned cleanly between "Cada página é uma porta." and "Role para abrir o livro"
        const heroY = this.mobile ? -0.24 : -0.34;
        const openY = this.mobile ? 0.80 : -0.10;

        book.group.position.set(
            0,
            mix(heroY, openY, coverOpen) + floatY + closeExit * 5.2 - entrance * 0.45,
            -entrance * 1.6 - closeExit * 1.6
        );

        book.group.rotation.set(
            mix(-0.035, 0.025, coverOpen) + this.motionPointer.y * 0.018 * reactive * (1 - coverOpen * 0.75),
            mix(0.30, 0, startTilt) + closeExit * 0.85 + this.motionPointer.x * 0.026 * reactive * (1 - coverOpen * 0.75),
            mix(-0.035, 0, startTilt) + entrance * 0.09
        );
        book.open(coverOpen, leafTurn);

        // ── Aligned 8-Book Midnight Bookshelf (Wider spines, symmetrical distribution) ──
        this.shelf.visible = shelf > 0.001;
        const n = this.books.length;
        const shelfScale = this.mobile ? 0.50 : 0.86;
        const spacing = this.mobile ? 0.50 : 0.535;
        const shelfY = this.mobile ? 0.18 : -0.24;

        this.shelf.position.set(0, shelfY, 0);
        this.shelf.scale.setScalar(shelfScale);

        const selected = this.selected;
        let booksAnimating = false;

        this.books.forEach((b, i) => {
            const targetAmount = selected === i ? 1 : 0;
            b.amount = mix(b.amount || 0, targetAmount, bookLerp);

            const insert = smooth(0, 0.84, shelf - i * 0.018);
            let targetX = (i - (n - 1) / 2) * spacing;
            if (selected >= 0 && selected !== i) {
                const spread = this.mobile ? 0.82 : 1.18;
                targetX += i < selected ? -spread : spread;
            }
            b.x = mix(b.x ?? targetX, targetX, bookLerp);

            const subordinateZ = selected >= 0 && selected !== i ? -0.35 : 0;
            const targetZ = mix(subordinateZ, 2.35, b.amount);
            b.z = mix(b.z ?? targetZ, targetZ, bookLerp);

            const liftY = b.amount * 0.05;
            b.group.position.set(
                b.x,
                -(1 - insert) * (3.6 + i * 0.08) + liftY,
                b.z
            );

            // STRICT FRONTAL SPINE ORIENTATION at rest (exact Math.PI / 2):
            // Wider Casebound curved-hinge spines, uniform alignment, zero peeking covers!
            b.group.rotation.set(
                mix(0, -0.02, b.amount),
                mix(Math.PI / 2, -0.05, b.amount),
                0
            );
            b.group.scale.setScalar(mix(0.96, 1.06, b.amount));

            if (Math.abs(b.amount - targetAmount) > 0.001 || Math.abs(b.x - targetX) > 0.002) {
                booksAnimating = true;
            }
        });

        // ── Monotonic Full-Bleed Background Crossfade (~700ms) & Subtle Zoom ──
        let desiredBg = 'hero';
        if (heroToSobre >= 0.34) {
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
        const isCategoryBg = this.activeBgKey !== 'hero' && this.activeBgKey !== 'about' && this.activeBgKey !== 'midnight';
        if (newBgReady) {
            // Smooth ~690ms crossfade for category universes
            const fadeRate = isCategoryBg ? 1.45 : 2.3;
            this.mixBg = this.options.reduced ? 1 : Math.min(1, this.mixBg + dt * fadeRate);
        }

        const targetZoom = isCategoryBg && !this.options.reduced ? 1.032 : 1.0;
        const prevZoom = this.bgZoom;
        this.bgZoom = mix(this.bgZoom, targetZoom, this.options.reduced ? 1 : 1 - Math.exp(-dt * 1.4));
        const zoomMoving = Math.abs(this.bgZoom - prevZoom) > 0.00015;

        // Subtle atmospheric darkening on Hero landscape while cover opens (before crossfade to Sobre)
        const heroDim = this.activeBgKey === 'hero' ? smooth(0.04, 0.34, heroToSobre) * 0.28 : 0;

        if (this.mixBg < 1 || this.bgDirty || this.lastDrawnBg !== this.activeBgKey || zoomMoving || heroDim > 0.001) {
            const ctx = this.backgroundContext;
            const w = this.background.width;
            const h = this.background.height;

            if (this.mixBg < 1 && this.oldBgKey && this.isBgReady(this.oldBgKey)) {
                ctx.globalAlpha = 1;
                this.drawBgLayer(ctx, this.oldBgKey, w, h, 1);
            }
            if (newBgReady) {
                ctx.globalAlpha = this.mixBg >= 1 ? 1 : smooth(0, 1, this.mixBg);
                this.drawBgLayer(ctx, this.activeBgKey, w, h, this.bgZoom);
                ctx.globalAlpha = 1;
                if (heroDim > 0.001) {
                    ctx.fillStyle = `rgba(17, 26, 40, ${heroDim.toFixed(3)})`;
                    ctx.fillRect(0, 0, w, h);
                }
                if (this.mixBg >= 1) {
                    this.bgDirty = false;
                    this.lastDrawnBg = this.activeBgKey;
                }
            }
        }

        this.renderer.render(this.scene, this.camera);

        if (!this.firstFrame) {
            performance.mark('aurea:first-frame');
            this.firstFrameMs = performance.now();
            this.firstFrame = true;
        }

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
        const transitionMoving =
            loading ||
            bgPending ||
            booksAnimating ||
            Math.abs(this.progress - this.targetProgress) > 0.0003 ||
            this.intro < 1;

        this.canvas.dataset.motion = transitionMoving ? 'moving' : 'settled';
        this.publishMetrics();

        // Keep gentle Hero float/particles alive when settled at Hero rest (non-reduced motion)
        const ambientHero = heroRestFactor > 0.01 && !this.options.reduced;
        if (transitionMoving || zoomMoving || ambientHero) {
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
        this.particlesGeo?.dispose();
        this.particlesMat?.dispose();
        this.heroHalo?.material?.dispose();
        this.woodShelf?.geometry?.dispose();
        this.woodTrim?.geometry?.dispose();
        this.scene.clear();
        this.renderer.renderLists.dispose();
        this.renderer.dispose();
        this.bgImages.clear();
    }
}
