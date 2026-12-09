import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
    HERO_ASSETS,
    categoryAssets,
    spineArt,
    linenBump,
    aboutLeftPageArt,
    aboutRightPageArt,
    turningLeafArt
} from './art.js';

export const BOOK = {
    width: 2.58,
    height: 3.60,
    depth: 0.34
};

function createCurvedPageGeometry(isLeft) {
    const pageW = BOOK.width - 0.14;
    const pageH = BOOK.height - 0.14;
    const geo = new THREE.PlaneGeometry(pageW, pageH, 48, 6);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
        const rawX = pos.getX(i);
        // u = 0 at binding spine gutter, u = 1 at outer fore-edge
        const u = THREE.MathUtils.clamp(
            isLeft ? (pageW / 2 - rawX) / pageW : (rawX + pageW / 2) / pageW,
            0,
            1
        );

        // Pronounced, realistic open-book paper arch rising from the binding gutter
        const arch = 0.135 * Math.sin(u * Math.PI) * Math.pow(u, 0.42) - 0.024 * Math.exp(-u * 11);
        pos.setZ(i, arch);

        // Natural soft ambient occlusion in the inner binding gutter
        const gutterShade = 0.74 + 0.26 * Math.min(1, Math.pow(u / 0.24, 0.62));
        colors[i * 3] = gutterShade;
        colors[i * 3 + 1] = gutterShade * 0.996;
        colors[i * 3 + 2] = gutterShade * 0.988;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
}

// Deformable 3D turning leaf with real-time vertex bending (cylindrical page curl + corner peel)
class TurningLeaf {
    constructor(resources) {
        const pageW = BOOK.width - 0.14;
        const pageH = BOOK.height - 0.14;
        this.pageW = pageW;
        this.pageH = pageH;
        this.segX = 36;
        this.segY = 14;

        this.group = new THREE.Group();
        this.frontGeo = new THREE.PlaneGeometry(pageW, pageH, this.segX, this.segY);
        this.backGeo = new THREE.PlaneGeometry(pageW, pageH, this.segX, this.segY);

        // Flip back face UVs horizontally so back face reads naturally when flipped over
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
            // u = 0 at spine edge, u = 1 at outer fore-edge
            this.uCoords[i] = THREE.MathUtils.clamp((rx + pageW / 2) / pageW, 0, 1);
            // v = 0 at bottom, v = 1 at top (allows subtle top-corner lead)
            this.vCoords[i] = THREE.MathUtils.clamp((ry + pageH / 2) / pageH, 0, 1);
            this.yCoords[i] = ry;
        }

        const frontColors = new Float32Array(count * 3);
        const backColors = new Float32Array(count * 3);
        frontColors.fill(1);
        backColors.fill(1);
        this.frontGeo.setAttribute('color', new THREE.BufferAttribute(frontColors, 3));
        this.backGeo.setAttribute('color', new THREE.BufferAttribute(backColors, 3));

        const frontMat = resources.material({
            map: resources.canvasTexture(turningLeafArt(false), true),
            vertexColors: true,
            roughness: 0.86,
            metalness: 0.0,
            side: THREE.FrontSide
        });

        const backMat = resources.material({
            map: resources.canvasTexture(turningLeafArt(true), true),
            vertexColors: true,
            roughness: 0.86,
            metalness: 0.0,
            side: THREE.BackSide
        });

        this.frontMesh = new THREE.Mesh(this.frontGeo, frontMat);
        this.backMesh = new THREE.Mesh(this.backGeo, backMat);
        this.frontMesh.castShadow = true;
        this.frontMesh.receiveShadow = true;
        this.backMesh.castShadow = true;
        this.backMesh.receiveShadow = true;

        this.group.add(this.frontMesh);
        this.group.add(this.backMesh);
        this.group.visible = false;
        this.lastTurn = -1;
    }

    update(turn) {
        const t = THREE.MathUtils.clamp(turn, 0, 1);
        const active = t > 0.005 && t < 0.995;
        this.group.visible = active;
        if (!active) return;
        if (Math.abs(t - this.lastTurn) < 0.0004) return;
        this.lastTurn = t;

        const fPos = this.frontGeo.attributes.position;
        const bPos = this.backGeo.attributes.position;
        const fCol = this.frontGeo.attributes.color;
        const bCol = this.backGeo.attributes.color;

        const w = this.pageW;
        const sinMid = Math.sin(t * Math.PI);
        const curlStrength = sinMid * 0.78;
        const count = fPos.count;

        for (let i = 0; i < count; i++) {
            const u = this.uCoords[i];
            const v = this.vCoords[i];
            const y = this.yCoords[i];

            // Subtle natural corner lead: upper outer corner turns slightly ahead of bottom
            const cornerLead = (v - 0.5) * 0.14 * u * sinMid;
            const localT = THREE.MathUtils.clamp(t + cornerLead, 0, 1);

            // Spine edge (u=0) rotates cleanly while outer edge (u=1) lags behind with elastic paper curl
            const baseAngle = localT * Math.PI;
            const lag = curlStrength * Math.pow(u, 1.35) * (1 - 0.28 * localT);
            const theta = THREE.MathUtils.clamp(baseAngle - lag * Math.sin(baseAngle), 0, Math.PI);

            const r = u * w;
            // Rest arch blended with mid-turn lift so the paper clears the inner spread gracefully
            const restArch = 0.125 * Math.sin(u * Math.PI) * Math.pow(u, 0.42);
            const lift = 0.34 * sinMid * Math.sin(u * Math.PI);

            const x = Math.cos(theta) * r;
            const z = Math.sin(theta) * r + restArch * (1 - sinMid) + lift;

            // Paper thickness offset along approximate normal to prevent front/back Z-fighting
            const nx = -Math.sin(theta);
            const nz = Math.cos(theta);
            const halfThick = 0.0025;

            fPos.setXYZ(i, x + nx * halfThick, y, z + nz * halfThick);
            bPos.setXYZ(i, x - nx * halfThick, y, z - nz * halfThick);

            // Dynamic crease & fold shading as the paper curves through light
            const gutter = 0.78 + 0.22 * Math.min(1, Math.pow(u / 0.22, 0.65));
            const foldLight = 1.0 - 0.10 * sinMid * Math.sin(u * Math.PI);
            const shade = gutter * foldLight;

            fCol.setXYZ(i, shade, shade * 0.996, shade * 0.988);
            bCol.setXYZ(i, shade * 0.97, shade * 0.966, shade * 0.958);
        }

        fPos.needsUpdate = true;
        bPos.needsUpdate = true;
        fCol.needsUpdate = true;
        bCol.needsUpdate = true;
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
        this.loader = new THREE.TextureLoader();
        this.textures = new Set();
        this.urlCache = new Map();
        this.materials = new Set();

        this.coverGeometry = new RoundedBoxGeometry(BOOK.width, BOOK.height, 0.048, 4, 0.018);
        this.boxGeometry = new THREE.BoxGeometry(1, 1, 1);
        this.leftPageGeometry = createCurvedPageGeometry(true);
        this.rightPageGeometry = createCurvedPageGeometry(false);

        this.linen = this.canvasTexture(linenBump(), false);
        this.linen.wrapS = THREE.RepeatWrapping;
        this.linen.wrapT = THREE.RepeatWrapping;
        this.linen.repeat.set(10, 14);

        this.edgeTexture = this.imageTexture(HERO_ASSETS.pageTexture, true, tex => {
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(1, 2);
        });

        this.edgeMaterial = this.material({
            color: '#F5F2EC',
            map: this.edgeTexture,
            roughness: 0.90,
            metalness: 0.0
        });

        this.endpaperMaterial = this.material({
            color: '#F0EBE1',
            roughness: 0.92,
            metalness: 0.0
        });

        this.headbandMaterial = this.material({
            color: '#702C3D',
            roughness: 0.78,
            metalness: 0.04
        });
    }

    maxAnisotropy() {
        return Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
    }

    configureTexture(tex, isColor) {
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = this.maxAnisotropy();
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
    }

    canvasTexture(source, isColor = true) {
        const tex = new THREE.CanvasTexture(source);
        this.configureTexture(tex, isColor);
        this.textures.add(tex);
        return tex;
    }

    imageTexture(url, isColor = true, configure = null) {
        if (this.urlCache.has(url)) {
            return this.urlCache.get(url);
        }
        const tex = this.loader.load(url, loaded => {
            this.configureTexture(loaded, isColor);
            if (configure) configure(loaded);
            loaded.needsUpdate = true;
            this.onTextureReady();
        });
        this.configureTexture(tex, isColor);
        if (configure) configure(tex);
        this.urlCache.set(url, tex);
        this.textures.add(tex);
        return tex;
    }

    material(options) {
        const mat = new THREE.MeshStandardMaterial(options);
        this.materials.add(mat);
        return mat;
    }

    make(meta, institutional = false) {
        return new PhysicalBook(this, meta, institutional);
    }

    dispose() {
        for (const tex of this.textures) {
            tex.dispose();
        }
        for (const mat of this.materials) {
            mat.dispose();
        }
        this.coverGeometry.dispose();
        this.boxGeometry.dispose();
        this.leftPageGeometry.dispose();
        this.rightPageGeometry.dispose();
        this.textures.clear();
        this.urlCache.clear();
        this.materials.clear();
    }
}

class PhysicalBook {
    constructor(resources, meta, institutional) {
        this.resources = resources;
        this.meta = meta;
        this.institutional = institutional;
        this.group = new THREE.Group();
        this.group.userData.book = this;

        const { width: w, height: h, depth: d } = BOOK;

        let frontMap;
        let spineMap;
        let backMap = null;
        let boardHex;

        if (institutional) {
            frontMap = resources.imageTexture(HERO_ASSETS.front, true);
            spineMap = resources.imageTexture(HERO_ASSETS.spine, true);
            backMap = resources.imageTexture(HERO_ASSETS.back, true);
            boardHex = '#702C3D';
        } else {
            const assets = categoryAssets(meta.theme);
            frontMap = resources.imageTexture(assets.cover, true);
            spineMap = resources.canvasTexture(spineArt(meta.name, meta.theme), true);
            boardHex = assets.board;
        }

        const board = resources.material({
            color: boardHex,
            roughness: 0.72,
            metalness: 0.025,
            bumpMap: resources.linen,
            bumpScale: 0.003
        });

        const frontMaterial = resources.material({
            map: frontMap,
            roughness: 0.62,
            metalness: 0.02,
            bumpMap: resources.linen,
            bumpScale: 0.0025
        });

        const backOutsideMaterial = backMap
            ? resources.material({
                  map: backMap,
                  roughness: 0.64,
                  metalness: 0.02,
                  bumpMap: resources.linen,
                  bumpScale: 0.0025
              })
            : board;

        const spineMaterial = resources.material({
            map: spineMap,
            roughness: 0.66,
            metalness: 0.025,
            bumpMap: resources.linen,
            bumpScale: 0.003
        });

        // Articulated front hardcover board hinged along spine
        this.frontHinge = new THREE.Group();
        this.frontHinge.position.set(-w / 2, 0, d / 2);
        this.frontCover = new THREE.Mesh(resources.coverGeometry, [
            board, board, board, board, frontMaterial, resources.endpaperMaterial
        ]);
        this.frontCover.position.x = w / 2;
        this.frontHinge.add(this.frontCover);
        this.group.add(this.frontHinge);

        // Back hardcover board
        this.backHinge = new THREE.Group();
        this.backHinge.position.set(-w / 2, 0, -d / 2);
        const backCover = new THREE.Mesh(resources.coverGeometry, [
            board, board, board, board, resources.endpaperMaterial, backOutsideMaterial
        ]);
        backCover.position.x = w / 2;
        this.backHinge.add(backCover);
        this.group.add(this.backHinge);

        // Spine connecting front and back covers
        const spine = new THREE.Mesh(resources.boxGeometry, [
            board, spineMaterial, board, board, board, board
        ]);
        spine.scale.set(0.072, h, d + 0.048);
        spine.position.set(-w / 2 + 0.014, 0, 0);
        this.group.add(spine);

        // Inner paper block (realistic page edges)
        this.block = new THREE.Mesh(resources.boxGeometry, resources.edgeMaterial);
        this.block.scale.set(w - 0.11, h - 0.12, d - 0.05);
        this.block.position.set(0.014, 0, 0);
        this.group.add(this.block);

        // Top & bottom bookbinding headbands at spine
        if (institutional) {
            const topBand = new THREE.Mesh(resources.boxGeometry, resources.headbandMaterial);
            topBand.scale.set(0.045, 0.032, d - 0.04);
            topBand.position.set(-w / 2 + 0.06, h / 2 - 0.06, 0);
            this.group.add(topBand);

            const botBand = new THREE.Mesh(resources.boxGeometry, resources.headbandMaterial);
            botBand.scale.set(0.045, 0.032, d - 0.04);
            botBand.position.set(-w / 2 + 0.06, -h / 2 + 0.06, 0);
            this.group.add(botBand);
        }

        // Left-side paper block visible when open (provides balanced multi-sheet thickness on the left)
        this.leftBlockHinge = new THREE.Group();
        this.leftBlockHinge.position.set(-w / 2 + 0.036, 0, d / 2 - 0.024);
        this.leftBlock = new THREE.Mesh(resources.boxGeometry, resources.edgeMaterial);
        this.leftBlock.scale.set(w - 0.14, h - 0.14, 0.052);
        this.leftBlock.position.set((w - 0.14) / 2, 0, 0.030);
        this.leftBlock.visible = false;
        this.leftBlockHinge.add(this.leftBlock);
        this.group.add(this.leftBlockHinge);

        this.group.traverse(obj => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
                obj.userData.book = this;
            }
        });
    }

    prepareInside() {
        if (this.pagesReady) return;
        this.pagesReady = true;

        const r = this.resources;
        const leftTex = r.canvasTexture(aboutLeftPageArt(), true);
        const rightTex = r.canvasTexture(aboutRightPageArt(), true);

        const leftMat = r.material({
            map: leftTex,
            vertexColors: true,
            roughness: 0.88,
            metalness: 0.0,
            side: THREE.FrontSide
        });

        const rightMat = r.material({
            map: rightTex,
            vertexColors: true,
            roughness: 0.88,
            metalness: 0.0,
            side: THREE.FrontSide
        });

        const pageW = BOOK.width - 0.14;

        // Right inner page resting over the right paper block
        this.rightPage = new THREE.Mesh(r.rightPageGeometry, rightMat);
        this.rightPage.position.set(-BOOK.width / 2 + 0.045 + pageW / 2, 0, BOOK.depth / 2 - 0.012);
        this.rightPage.castShadow = false;
        this.rightPage.receiveShadow = true;
        this.rightPage.visible = false;
        this.group.add(this.rightPage);

        // Independent left inner page hinged at the spine (never glued to cover inner face)
        this.leftPageHinge = new THREE.Group();
        this.leftPageHinge.position.set(-BOOK.width / 2 + 0.045, 0, BOOK.depth / 2 + 0.056);

        this.leftPage = new THREE.Mesh(r.leftPageGeometry, leftMat);
        this.leftPage.position.set(-pageW / 2, 0, 0.046);
        this.leftPage.castShadow = false;
        this.leftPage.receiveShadow = true;
        this.leftPage.visible = false;

        this.leftPageHinge.add(this.leftPage);
        this.group.add(this.leftPageHinge);

        // Real deformable 3D turning leaf anchored at the spine
        this.turningLeaf = new TurningLeaf(r);
        this.turningLeaf.group.position.set(-BOOK.width / 2 + 0.048, 0, BOOK.depth / 2 + 0.025);
        this.group.add(this.turningLeaf.group);
    }

    open(coverAmount, leafTurn = 0) {
        const cover = THREE.MathUtils.clamp(coverAmount, 0, 1);
        const turn = THREE.MathUtils.clamp(leafTurn, 0, 1);

        // Front cover articulates open to ~179 degrees
        this.frontHinge.rotation.y = -Math.PI * 0.996 * cover;

        if (this.leftBlock) {
            this.leftBlockHinge.rotation.y = -Math.PI * 0.995 * cover;
            this.leftBlock.visible = cover > 0.16;
        }

        if (this.pagesReady) {
            this.rightPage.visible = cover > 0.10;
            // Left institutional page reveals naturally as the turning leaf completes its arc
            this.leftPage.visible = cover > 0.12 && turn > 0.04;
            const leftUnfurl = THREE.MathUtils.smoothstep(Math.max(cover * 0.65, turn), 0.12, 0.96);
            this.leftPageHinge.rotation.y = (1 - leftUnfurl) * Math.PI * 0.90;

            if (this.turningLeaf) {
                this.turningLeaf.update(turn);
            }
        }
    }

    dispose() {
        this.turningLeaf?.dispose();
    }
}
