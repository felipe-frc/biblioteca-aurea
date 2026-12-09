/**
 * Physical 3D Casebound hardcover book geometry and single-leaf page turning for Biblioteca Áurea.
 *
 * Continuous case strip, hinge arc math, and page-belly cross-section adapted selectively from
 * Casebound (https://github.com/OthmanAdi/casebound) — Copyright 2026 Ahmad Othman Ammar Adi (OthmanAdi),
 * Licensed under Apache License 2.0.
 */
import * as THREE from 'three';
import {
    HERO_ASSETS,
    categoryAssets,
    spineArt,
    buckramGrainTile,
    paperGrainTile,
    paintCaseAtlas,
    buildGoldFoilMask,
    aboutLeftPageArt,
    aboutRightPageArt,
    turningLeafRectoArt
} from './art.js';
import { CLOTH, createCaseboundMaterial, createCaseboundEdgeMaterial } from './surface.js';

export const BOOK = {
    width: 2.58,
    height: 3.60,
    depth: 0.38,
    shelfDepth: 0.50
};

// Casebound profile belly curve: 0 at gutter and fore-edge, peak 1 at u = 1/3 (exact bound hardcover spread shape)
const BELLY_PEAK = Math.pow(1 / 3, 1.5) * Math.pow(2 / 3, 3);
function bellyAt(u) {
    if (u <= 0 || u >= 1) return 0;
    return (Math.pow(u, 1.5) * Math.pow(1 - u, 3)) / BELLY_PEAK;
}

function makeBookDims(thickness) {
    const coverW = BOOK.width;
    const coverH = BOOK.height;
    const board = 0.044;
    const square = 0.068;
    const hinge = 0.056;
    return {
        coverW,
        coverH,
        thickness,
        board,
        square,
        hinge,
        pageW: coverW - square - hinge - board / 2,
        pageH: coverH - square * 2,
        blockT: thickness - board * 2
    };
}

function atlasOf(d) {
    const spineHalf = Math.max(0.01, (d.thickness - d.board) / 2 - d.hinge);
    const arc = (d.hinge * Math.PI) / 2;
    const boardLen = d.coverW - d.hinge - d.board / 2;
    const total = 2 * (spineHalf + arc + boardLen);
    const boardShare = (boardLen + arc / 2) / total;
    return {
        back: [0, boardShare],
        spine: [boardShare, 1 - boardShare],
        front: [1 - boardShare, 1],
        hinge: arc / 2 / total,
        total
    };
}

// Dynamic indexed BufferGeometry builder (adapted from Casebound volume.ts Surface)
class DynamicSurface {
    constructor(maxVerts) {
        this.pos = new Float32Array(maxVerts * 3);
        this.nor = new Float32Array(maxVerts * 3);
        this.uv = new Float32Array(maxVerts * 2);
        this.geometry = new THREE.BufferGeometry();
        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
        this.geometry.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
        this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
        this.n = 0;
        this.quads = [];
        this.indexed = false;
    }

    begin() {
        this.n = 0;
        if (!this.indexed) this.quads = [];
    }

    vert(x, y, z, nx, ny, nz, u, v) {
        const i = this.n++;
        this.pos[i * 3] = x;
        this.pos[i * 3 + 1] = y;
        this.pos[i * 3 + 2] = z;
        this.nor[i * 3] = nx;
        this.nor[i * 3 + 1] = ny;
        this.nor[i * 3 + 2] = nz;
        this.uv[i * 2] = u;
        this.uv[i * 2 + 1] = v;
        return i;
    }

    quad(a, b, c, d, group) {
        if (!this.indexed) this.quads.push([a, b, c, d, group]);
    }

    end() {
        if (!this.indexed) {
            const groups = new Map();
            const p = this.pos;
            const n = this.nor;
            for (const [a, b, c, d, g] of this.quads) {
                const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2];
                const vx = p[d * 3] - p[a * 3], vy = p[d * 3 + 1] - p[a * 3 + 1], vz = p[d * 3 + 2] - p[a * 3 + 2];
                const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
                const dot = fx * (n[a * 3] + n[c * 3]) + fy * (n[a * 3 + 1] + n[c * 3 + 1]) + fz * (n[a * 3 + 2] + n[c * 3 + 2]);
                let list = groups.get(g);
                if (!list) { list = []; groups.set(g, list); }
                if (dot >= 0) list.push(a, b, c, a, c, d);
                else list.push(a, c, b, a, d, c);
            }
            const index = [];
            for (const g of [...groups.keys()].sort((x, y) => x - y)) {
                const list = groups.get(g);
                this.geometry.addGroup(index.length, list.length, g);
                index.push(...list);
            }
            this.geometry.setIndex(index);
            this.indexed = true;
            this.quads = [];
        }
        this.geometry.attributes.position.needsUpdate = true;
        this.geometry.attributes.normal.needsUpdate = true;
        this.geometry.attributes.uv.needsUpdate = true;
    }

    dispose() {
        this.geometry.dispose();
    }
}

const NS = 2;
const NH = 5;
const NB = 4;
const SIDE = NS + NH + NB;
const COLS = SIDE * 2 + 1;

function createBellyPageGeometry(pageW, pageH) {
    const geo = new THREE.PlaneGeometry(pageW, pageH, 48, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const rx = pos.getX(i);
        const u = THREE.MathUtils.clamp((rx + pageW / 2) / pageW, 0, 1);
        // Casebound belly curve: peaks cleanly at u = 1/3, flat at gutter and fore-edge
        pos.setZ(i, 0.16 * bellyAt(u));
    }
    geo.computeVertexNormals();
    return geo;
}

// Single deformable 3D turning leaf with Casebound belly curve + cylindrical curl + diagonal corner lead
class TurningLeaf {
    constructor(resources, pageW, pageH, versoTexture) {
        this.pageW = pageW;
        this.pageH = pageH;

        this.group = new THREE.Group();
        this.frontGeo = new THREE.PlaneGeometry(pageW, pageH, 44, 14);
        this.backGeo = new THREE.PlaneGeometry(pageW, pageH, 44, 14);

        const backUv = this.backGeo.attributes.uv;
        for (let i = 0; i < backUv.count; i++) {
            backUv.setX(i, 1 - backUv.getX(i));
        }

        const count = this.frontGeo.attributes.position.count;
        this.uCoords = new Float32Array(count);
        this.vCoords = new Float32Array(count);
        this.yCoords = new Float32Array(count);

        const pos = this.frontGeo.attributes.position;
        for (let i = 0; i < count; i++) {
            const rx = pos.getX(i);
            const ry = pos.getY(i);
            this.uCoords[i] = THREE.MathUtils.clamp((rx + pageW / 2) / pageW, 0, 1);
            this.vCoords[i] = THREE.MathUtils.clamp((ry + pageH / 2) / pageH, 0, 1);
            this.yCoords[i] = ry;
        }

        const frontMat = createCaseboundMaterial({
            map: resources.canvasTexture(turningLeafRectoArt()),
            grain: resources.paperGrain,
            grainRepeat: [8, 11],
            grainPerUnit: 3.1,
            cloth: CLOTH.paper,
            shininess: 14,
            reflectiveness: 0.08,
            bumpGrain: 0.004,
            gutter: 0,
            gutterShade: 0.85,
            transmit: 0.35,
            exposure: 1.52,
            side: THREE.FrontSide
        });

        const backMat = createCaseboundMaterial({
            map: versoTexture,
            grain: resources.paperGrain,
            grainRepeat: [8, 11],
            grainPerUnit: 3.1,
            cloth: CLOTH.paper,
            shininess: 14,
            reflectiveness: 0.08,
            bumpGrain: 0.004,
            gutter: 1,
            gutterShade: 0.85,
            transmit: 0.35,
            exposure: 1.52,
            side: THREE.BackSide
        });

        resources.materials.add(frontMat);
        resources.materials.add(backMat);

        this.frontMesh = new THREE.Mesh(this.frontGeo, frontMat);
        this.backMesh = new THREE.Mesh(this.backGeo, backMat);
        this.frontMesh.castShadow = true;
        this.frontMesh.receiveShadow = true;
        this.backMesh.castShadow = true;
        this.backMesh.receiveShadow = true;

        this.group.add(this.frontMesh, this.backMesh);
        this.group.visible = false;
        this.lastTurn = -1;
    }

    update(turn, visible) {
        this.group.visible = visible;
        if (!visible) return;
        const t = THREE.MathUtils.clamp(turn, 0, 1);
        if (Math.abs(t - this.lastTurn) < 0.0003) return;
        this.lastTurn = t;

        const fPos = this.frontGeo.attributes.position;
        const bPos = this.backGeo.attributes.position;
        const w = this.pageW;
        const sinMid = Math.sin(t * Math.PI);
        const curlStrength = sinMid * 0.78;
        const count = fPos.count;

        for (let i = 0; i < count; i++) {
            const u = this.uCoords[i];
            const v = this.vCoords[i];
            const y = this.yCoords[i];

            const cornerLead = (v - 0.5) * 0.14 * u * sinMid;
            const localT = THREE.MathUtils.clamp(t + cornerLead, 0, 1);

            const baseAngle = localT * Math.PI;
            const lag = curlStrength * Math.pow(u, 1.35) * (1 - 0.25 * localT);
            const theta = THREE.MathUtils.clamp(baseAngle - lag * Math.sin(baseAngle), 0, Math.PI);

            const r = u * w;
            const restBelly = 0.16 * bellyAt(u);
            const lift = 0.34 * sinMid * Math.sin(u * Math.PI);

            const x = Math.cos(theta) * r;
            const z = Math.sin(theta) * r + restBelly * (1 - sinMid) + lift + 0.024;

            const nx = -Math.sin(theta);
            const nz = Math.cos(theta);
            const halfThick = 0.0028;

            fPos.setXYZ(i, x + nx * halfThick, y, z + nz * halfThick);
            bPos.setXYZ(i, x - nx * halfThick, y, z - nz * halfThick);
        }

        fPos.needsUpdate = true;
        bPos.needsUpdate = true;
        this.frontGeo.computeVertexNormals();
        this.backGeo.computeVertexNormals();
    }

    dispose() {
        this.frontGeo.dispose();
        this.backGeo.dispose();
    }
}

export class BookResources {
    constructor(renderer, onTextureReady = () => {}) {
        this.renderer = renderer;
        this.onTextureReady = onTextureReady;
        this.textures = new Set();
        this.materials = new Set();
        this.imageCache = new Map();

        this.boxGeometry = new THREE.BoxGeometry(1, 1, 1);
        this.buckramGrain = this.canvasTexture(buckramGrainTile(), false);
        this.buckramGrain.wrapS = THREE.RepeatWrapping;
        this.buckramGrain.wrapT = THREE.RepeatWrapping;

        this.paperGrain = this.canvasTexture(paperGrainTile(), false);
        this.paperGrain.wrapS = THREE.RepeatWrapping;
        this.paperGrain.wrapT = THREE.RepeatWrapping;

        const edgeTex = new THREE.TextureLoader().load(HERO_ASSETS.pageTexture, loaded => {
            loaded.colorSpace = THREE.NoColorSpace;
            loaded.wrapS = THREE.RepeatWrapping;
            loaded.wrapT = THREE.RepeatWrapping;
            loaded.repeat.set(1, 2);
            loaded.anisotropy = this.maxAnisotropy();
            loaded.needsUpdate = true;
            this.onTextureReady();
        });
        edgeTex.colorSpace = THREE.NoColorSpace;
        edgeTex.wrapS = THREE.RepeatWrapping;
        edgeTex.wrapT = THREE.RepeatWrapping;
        edgeTex.repeat.set(1, 2);
        this.textures.add(edgeTex);

        this.edgeMaterial = createCaseboundEdgeMaterial(edgeTex, '#f8f4ec');
        this.materials.add(this.edgeMaterial);

        const endpaperCanvas = document.createElement('canvas');
        endpaperCanvas.width = 64;
        endpaperCanvas.height = 64;
        const eCtx = endpaperCanvas.getContext('2d');
        eCtx.fillStyle = '#f2ede3';
        eCtx.fillRect(0, 0, 64, 64);
        this.endpaperMaterial = createCaseboundMaterial({
            map: this.canvasTexture(endpaperCanvas),
            grain: this.paperGrain,
            grainRepeat: [12, 12],
            grainPerUnit: 3.0,
            cloth: CLOTH.paper,
            shininess: 12,
            reflectiveness: 0.06,
            bumpGrain: 0.005,
            exposure: 1.42
        });
        this.materials.add(this.endpaperMaterial);

        this.headbandMaterial = new THREE.MeshPhongMaterial({
            color: '#702C3D',
            shininess: 16
        });
        this.headbandMaterial.toneMapped = false;
        this.materials.add(this.headbandMaterial);
    }

    maxAnisotropy() {
        return Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
    }

    canvasTexture(source, clamp = true) {
        const tex = new THREE.CanvasTexture(source);
        tex.colorSpace = THREE.NoColorSpace;
        tex.anisotropy = this.maxAnisotropy();
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        if (clamp) {
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
        }
        this.textures.add(tex);
        return tex;
    }

    loadImage(url, onLoad) {
        if (this.imageCache.has(url)) {
            const img = this.imageCache.get(url);
            if (img.complete && img.naturalWidth > 0) onLoad(img);
            else img.addEventListener('load', () => onLoad(img), { once: true });
            return img;
        }
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        img.addEventListener('load', () => onLoad(img), { once: true });
        this.imageCache.set(url, img);
        return img;
    }

    make(meta, institutional = false) {
        return new CaseboundBook(this, meta, institutional);
    }

    dispose() {
        for (const tex of this.textures) tex.dispose();
        for (const mat of this.materials) mat.dispose();
        this.boxGeometry.dispose();
        this.textures.clear();
        this.materials.clear();
        this.imageCache.clear();
    }
}

class CaseboundBook {
    constructor(resources, meta, institutional) {
        this.resources = resources;
        this.meta = meta;
        this.institutional = institutional;
        this.dims = makeBookDims(institutional ? BOOK.depth : BOOK.shelfDepth);
        this.atlas = atlasOf(this.dims);

        this.group = new THREE.Group();
        this.group.userData.book = this;

        // Inner book pivot aligned to the familiar centered frame used by scene.js:
        // Casebound builds the closed case pointing along +Z with spine at origin;
        // rotating -PI/2 around Y maps the closed front cover to +Z and spine to -X!
        this.pivot = new THREE.Group();
        this.group.add(this.pivot);

        this.caseSurface = new DynamicSurface(COLS * 8 + 8);
        this.cx = new Float32Array(COLS);
        this.cz = new Float32Array(COLS);
        this.nx = new Float32Array(COLS);
        this.nz = new Float32Array(COLS);
        this.cs = new Float32Array(COLS);

        // Unified Casebound strip atlas texture + optional selective gold foil finish mask
        const boardColor = institutional ? '#702C3D' : categoryAssets(meta.theme).board;
        this.boardColor = boardColor;
        this.spineCanvas = institutional ? null : spineArt(meta.name, meta.theme);
        this.atlasCanvas = paintCaseAtlas(this.atlas, {
            backImg: null,
            spineSource: this.spineCanvas,
            frontImg: null,
            boardColor
        });
        this.atlasTexture = resources.canvasTexture(this.atlasCanvas, true);

        this.finishCanvas = buildGoldFoilMask(this.atlasCanvas);
        this.finishTexture = resources.canvasTexture(this.finishCanvas, true);

        const coverOptions = {
            map: this.atlasTexture,
            grain: resources.buckramGrain,
            grainRepeat: [22, 14],
            grainPerUnit: 3.4,
            finish: this.finishTexture,
            cloth: CLOTH.buckram,
            shininess: 28,
            reflectiveness: 0.24,
            bumpGrain: 0.011,
            foilColor: '#e2bd6c',
            foilOpacity: institutional ? 0.92 : 0.72,
            foilSpecular: 0.48,
            foilDetail: 2.8,
            exposure: 0.90,
            joint: {
                back: this.atlas.spine[0],
                front: this.atlas.spine[1],
                half: this.atlas.hinge,
                length: this.atlas.total
            }
        };
        this.coverMaterial = createCaseboundMaterial(coverOptions);
        resources.materials.add(this.coverMaterial);

        if (institutional) {
            this.heroFinishCanvas = buildGoldFoilMask(this.atlasCanvas, true);
            this.heroFinishTexture = resources.canvasTexture(this.heroFinishCanvas, true);
            this.heroCoverMaterial = createCaseboundMaterial({
                ...coverOptions,
                heroSurface: this.heroFinishTexture
            });
            resources.materials.add(this.heroCoverMaterial);
        }

        this.caseMesh = new THREE.Mesh(this.caseSurface.geometry, [
            this.heroCoverMaterial || this.coverMaterial,
            resources.endpaperMaterial
        ]);
        this.caseMesh.castShadow = true;
        this.caseMesh.receiveShadow = true;
        this.caseMesh.frustumCulled = false;
        this.pivot.add(this.caseMesh);

        // Text block inside the case (Casebound open-book frame: spine at z=0, fore-edge at z=+coverW)
        const d = this.dims;
        this.block = new THREE.Mesh(resources.boxGeometry, resources.edgeMaterial);
        this.block.scale.set(d.blockT - 0.016, d.pageH, d.pageW);
        this.block.position.set(0, 0, d.pageW / 2 + d.board / 2 + 0.03);
        this.block.castShadow = true;
        this.block.receiveShadow = true;
        this.pivot.add(this.block);

        // Bookbinding headbands on institutional book
        if (institutional) {
            const topBand = new THREE.Mesh(resources.boxGeometry, resources.headbandMaterial);
            topBand.scale.set(d.blockT - 0.02, 0.032, 0.04);
            topBand.position.set(0, d.pageH / 2 - 0.012, d.board / 2 + 0.035);
            this.pivot.add(topBand);

            const botBand = new THREE.Mesh(resources.boxGeometry, resources.headbandMaterial);
            botBand.scale.set(d.blockT - 0.02, 0.032, 0.04);
            botBand.position.set(0, -d.pageH / 2 + 0.012, d.board / 2 + 0.035);
            this.pivot.add(botBand);
        }

        // Open-spread left/right page stack visual bases (visible when opening)
        this.leftStack = new THREE.Mesh(resources.boxGeometry, resources.edgeMaterial);
        this.leftStack.scale.set(d.pageW, d.pageH, 0.055);
        this.leftStack.position.set(-d.pageW / 2 - 0.04, 0, d.board / 2 + 0.03);
        this.leftStack.visible = false;
        this.pivot.add(this.leftStack);

        this.rightStack = new THREE.Mesh(resources.boxGeometry, resources.edgeMaterial);
        this.rightStack.scale.set(d.pageW, d.pageH, 0.095);
        this.rightStack.position.set(d.pageW / 2 + 0.04, 0, d.board / 2 + 0.048);
        this.rightStack.visible = false;
        this.pivot.add(this.rightStack);

        this.pivot.traverse(obj => {
            if (obj.isMesh) obj.userData.book = this;
        });

        this.lastFrontAngle = -1;
        this.buildCase(0, 0);
        this.updatePivotOrientation(0);
        this.loadCoverArtwork();
    }

    loadCoverArtwork() {
        const r = this.resources;
        const state = { backImg: null, spineSource: this.spineCanvas, frontImg: null };

        const repaint = () => {
            const fresh = paintCaseAtlas(this.atlas, {
                ...state,
                boardColor: this.boardColor
            });
            const ctx = this.atlasCanvas.getContext('2d');
            ctx.drawImage(fresh, 0, 0);
            this.atlasTexture.needsUpdate = true;

            const mask = buildGoldFoilMask(this.atlasCanvas);
            const mCtx = this.finishCanvas.getContext('2d');
            mCtx.drawImage(mask, 0, 0);
            this.finishTexture.needsUpdate = true;

            if (this.heroFinishCanvas) {
                const heroMask = buildGoldFoilMask(this.atlasCanvas, true);
                this.heroFinishCanvas.getContext('2d').drawImage(heroMask, 0, 0);
                this.heroFinishTexture.needsUpdate = true;
            }

            r.onTextureReady();
        };

        if (this.institutional) {
            r.loadImage(HERO_ASSETS.front, img => { state.frontImg = img; repaint(); });
            r.loadImage(HERO_ASSETS.spine, img => { state.spineSource = img; repaint(); });
            r.loadImage(HERO_ASSETS.back, img => { state.backImg = img; repaint(); });
        } else {
            const assets = categoryAssets(this.meta.theme);
            r.loadImage(assets.cover, img => { state.frontImg = img; repaint(); });
        }
    }

    // Continuous Casebound case mesh builder (adapted from Casebound volume.ts)
    buildCase(frontOpen, backOpen) {
        const d = this.dims;
        const spineHalf = Math.max(0.01, (d.thickness - d.board) / 2 - d.hinge);
        const arcSeg = (d.hinge * Math.PI) / 2 / NH;
        const boardSeg = (d.coverW - d.hinge - d.board / 2) / NB;
        const segLen = j => (j < NS ? spineHalf / NS : j < NS + NH ? arcSeg : boardSeg);

        for (const side of [-1, 1]) {
            const open = side < 0 ? frontOpen : backOpen;
            const start = side < 0 ? Math.PI : 0;
            const end = side < 0 ? Math.PI / 2 + open : Math.PI / 2 - open;
            const heading = j => {
                if (j < NS) return start;
                if (j < NS + NH) return start + ((end - start) * (j - NS + 1)) / NH;
                return end;
            };
            let x = 0;
            let z = 0;
            for (let j = 0; j <= SIDE; j++) {
                const c = SIDE + side * j;
                const before = heading(Math.max(0, j - 1));
                const after = heading(Math.min(SIDE - 1, j));
                const a = j === 0 ? start : (before + after) / 2;
                this.cx[c] = x;
                this.cz[c] = z;
                this.nx[c] = side < 0 ? Math.sin(a) : -Math.sin(a);
                this.nz[c] = side < 0 ? -Math.cos(a) : Math.cos(a);
                if (j < SIDE) {
                    const h = heading(j);
                    x += Math.cos(h) * segLen(j);
                    z += Math.sin(h) * segLen(j);
                }
            }
        }

        let length = 0;
        this.cs[0] = 0;
        for (let c = 1; c < COLS; c++) {
            const j = c <= SIDE ? SIDE - c : c - SIDE - 1;
            length += segLen(j);
            this.cs[c] = length;
        }

        const s = this.caseSurface;
        const hb = d.board / 2;
        const y0 = -d.coverH / 2;
        const y1 = d.coverH / 2;
        s.begin();

        const outer = [];
        const inner = [];
        const top = [];
        const bottom = [];

        for (let c = 0; c < COLS; c++) {
            const x = this.cx[c], z = this.cz[c], nx = this.nx[c], nz = this.nz[c];
            const u = 1 - this.cs[c] / length;
            const ox = x - nx * hb, oz = z - nz * hb, ix = x + nx * hb, iz = z + nz * hb;
            outer.push(s.vert(ox, y0, oz, -nx, 0, -nz, u, 0), s.vert(ox, y1, oz, -nx, 0, -nz, u, 1));
            inner.push(s.vert(ix, y0, iz, nx, 0, nz, 1 - u, 0), s.vert(ix, y1, iz, nx, 0, nz, 1 - u, 1));
            top.push(s.vert(ox, y1, oz, 0, 1, 0, u, 0.997), s.vert(ix, y1, iz, 0, 1, 0, u, 0.997));
            bottom.push(s.vert(ox, y0, oz, 0, -1, 0, u, 0.003), s.vert(ix, y0, iz, 0, -1, 0, u, 0.003));
        }

        for (let c = 0; c < COLS - 1; c++) {
            const a = c * 2, b = (c + 1) * 2;
            s.quad(outer[a], outer[b], outer[b + 1], outer[a + 1], 0);
            s.quad(inner[a], inner[b], inner[b + 1], inner[a + 1], 1);
            s.quad(top[a], top[b], top[b + 1], top[a + 1], 0);
            s.quad(bottom[a], bottom[b], bottom[b + 1], bottom[a + 1], 0);
        }

        // Fore-edge caps of both boards
        for (const c of [0, COLS - 1]) {
            const x = this.cx[c], z = this.cz[c], nx = this.nx[c], nz = this.nz[c];
            const side = c === 0 ? -1 : 1;
            const tx = side < 0 ? -nz : nz;
            const tz = side < 0 ? nx : -nx;
            const u = c === 0 ? 0.999 : 0.001;
            const a = s.vert(x - nx * hb, y0, z - nz * hb, tx, 0, tz, u, 0);
            const b = s.vert(x + nx * hb, y0, z + nz * hb, tx, 0, tz, u, 0);
            const cc = s.vert(x + nx * hb, y1, z + nz * hb, tx, 0, tz, u, 1);
            const dd = s.vert(x - nx * hb, y1, z - nz * hb, tx, 0, tz, u, 1);
            s.quad(a, b, cc, dd, 0);
        }
        s.end();

        // Update joint shader hinge-bend uniforms
        const uHinge = this.coverMaterial.userData.uniforms?.uHinge;
        if (uHinge) {
            uHinge.value.set(Math.PI / 2 - backOpen, Math.PI / 2 - frontOpen);
            this.heroCoverMaterial?.userData.uniforms.uHinge.value.copy(uHinge.value);
        }
    }

    // Smoothly transitions the book from closed pose (front cover facing +Z, spine on -X, centered at X=0)
    // into open spread pose (spine at X=0, front board lying to -X, back board to +X, pages facing +Z)
    updatePivotOrientation(openAmount) {
        const d = this.dims;
        const closedCenterZ = d.coverW / 2 - d.board / 2;
        this.pivot.rotation.y = THREE.MathUtils.lerp(Math.PI / 2, 0, openAmount);
        this.pivot.position.set(
            THREE.MathUtils.lerp(-closedCenterZ, 0, openAmount),
            0,
            0
        );
    }

    prepareInside() {
        if (this.pagesReady) return;
        this.pagesReady = true;

        const d = this.dims;
        const r = this.resources;
        const leftTex = r.canvasTexture(aboutLeftPageArt(), true);
        const rightTex = r.canvasTexture(aboutRightPageArt(), true);

        const rightMat = createCaseboundMaterial({
            map: rightTex,
            grain: r.paperGrain,
            grainRepeat: [8, 11],
            grainPerUnit: 3.1,
            cloth: CLOTH.paper,
            shininess: 14,
            reflectiveness: 0.08,
            bumpGrain: 0.004,
            gutter: 0,
            gutterShade: 0.88,
            exposure: 1.52,
            side: THREE.FrontSide
        });
        r.materials.add(rightMat);

        this.rightPageGeo = createBellyPageGeometry(d.pageW, d.pageH);
        this.rightPage = new THREE.Mesh(this.rightPageGeo, rightMat);
        this.rightPage.position.set(d.pageW / 2 + 0.04, 0, d.board / 2 + 0.105);
        this.rightPage.castShadow = false;
        this.rightPage.receiveShadow = true;
        this.rightPage.visible = false;
        this.pivot.add(this.rightPage);

        // Single deformable 3D turning leaf whose verso IS the Left Institutional Page
        this.turningLeaf = new TurningLeaf(r, d.pageW, d.pageH, leftTex);
        this.turningLeaf.group.position.set(0.04, 0, d.board / 2 + 0.108);
        this.pivot.add(this.turningLeaf.group);
    }

    open(coverAmount, leafTurn = 0) {
        const cover = THREE.MathUtils.clamp(coverAmount, 0, 1);
        const turn = THREE.MathUtils.clamp(leafTurn, 0, 1);

        if (this.heroCoverMaterial) {
            // Only the closed Hero uses this finish; the existing About/page material is unchanged.
            const weight = 1 - THREE.MathUtils.smoothstep(cover, 0, 0.06);
            this.heroCoverMaterial.userData.uniforms.uHeroWeight.value = weight;
            this.caseMesh.material[0] = weight > 0 ? this.heroCoverMaterial : this.coverMaterial;
        }

        const angle = (Math.PI / 2) * 0.99 * cover;
        if (Math.abs(angle - this.lastFrontAngle) > 0.0005) {
            this.lastFrontAngle = angle;
            this.buildCase(angle, angle);
            this.updatePivotOrientation(cover);
        }

        // Closed text block transitions cleanly into open left/right stacks
        this.block.visible = cover < 0.40;
        this.rightStack.visible = cover >= 0.40;
        this.leftStack.visible = cover >= 0.82;

        if (this.pagesReady) {
            const showPages = cover > 0.38;
            this.rightPage.visible = showPages;
            this.turningLeaf.update(turn, showPages);
        }
    }

    dispose() {
        this.caseSurface.dispose();
        this.rightPageGeo?.dispose();
        this.turningLeaf?.dispose();
    }
}
