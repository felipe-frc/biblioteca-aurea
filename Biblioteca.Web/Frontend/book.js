import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
    HERO_ASSETS,
    categoryAssets,
    spineArt,
    linenBump,
    aboutLeftPageArt,
    aboutRightPageArt,
    turningLeafRectoArt
} from './art.js';

export const BOOK = {
    width: 2.58,
    height: 3.60,
    depth: 0.34
};

function createCurvedPageGeometry(isLeft) {
    const pageW = BOOK.width - 0.16;
    const pageH = BOOK.height - 0.14;
    const geo = new THREE.PlaneGeometry(pageW, pageH, 48, 6);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
        const rawX = pos.getX(i);
        const u = THREE.MathUtils.clamp(
            isLeft ? (pageW / 2 - rawX) / pageW : (rawX + pageW / 2) / pageW,
            0,
            1
        );

        // Realistic open-book paper arch rising smoothly from the binding spine
        const arch = 0.13 * Math.sin(u * Math.PI) * Math.pow(u, 0.42) - 0.020 * Math.exp(-u * 12);
        pos.setZ(i, arch);

        // Subtle binding-gutter shading concentrated strictly near the spine crease
        const gutterShade = 0.85 + 0.15 * Math.min(1, Math.pow(u / 0.16, 0.65));
        colors[i * 3] = gutterShade;
        colors[i * 3 + 1] = gutterShade * 0.997;
        colors[i * 3 + 2] = gutterShade * 0.992;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
}

// Single deformable 3D turning leaf:
// Recto (front) = clean cotton half-title; Verso (back) = Left Institutional Page (aboutLeftPageArt)
// Turning this ONE leaf from 0 -> 1 smoothly uncovers the Right Institutional Page and lands as the Left Page.
class TurningLeaf {
    constructor(resources, versoTexture) {
        const pageW = BOOK.width - 0.16;
        const pageH = BOOK.height - 0.14;
        this.pageW = pageW;
        this.pageH = pageH;

        this.group = new THREE.Group();
        this.frontGeo = new THREE.PlaneGeometry(pageW, pageH, 40, 14);
        this.backGeo = new THREE.PlaneGeometry(pageW, pageH, 40, 14);

        // Mirror verso UVs horizontally so back face reads left-to-right when turned onto the left side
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

        const frontColors = new Float32Array(count * 3);
        const backColors = new Float32Array(count * 3);
        frontColors.fill(1);
        backColors.fill(1);
        this.frontGeo.setAttribute('color', new THREE.BufferAttribute(frontColors, 3));
        this.backGeo.setAttribute('color', new THREE.BufferAttribute(backColors, 3));

        const frontMat = resources.material({
            map: resources.canvasTexture(turningLeafRectoArt(), true),
            color: '#ffffff',
            emissive: '#F5F2EC',
            emissiveIntensity: 0.05,
            vertexColors: true,
            roughness: 0.72,
            metalness: 0.0,
            side: THREE.FrontSide
        });

        const backMat = resources.material({
            map: versoTexture,
            color: '#ffffff',
            emissive: '#F5F2EC',
            emissiveIntensity: 0.05,
            vertexColors: true,
            roughness: 0.72,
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

    update(turn, visible) {
        this.group.visible = visible;
        if (!visible) return;
        const t = THREE.MathUtils.clamp(turn, 0, 1);
        if (Math.abs(t - this.lastTurn) < 0.0003) return;
        this.lastTurn = t;

        const fPos = this.frontGeo.attributes.position;
        const bPos = this.backGeo.attributes.position;
        const fCol = this.frontGeo.attributes.color;
        const bCol = this.backGeo.attributes.color;

        const w = this.pageW;
        const sinMid = Math.sin(t * Math.PI);
        const curlStrength = sinMid * 0.74;
        const count = fPos.count;

        for (let i = 0; i < count; i++) {
            const u = this.uCoords[i];
            const v = this.vCoords[i];
            const y = this.yCoords[i];

            // Gentle upper-corner lead mimicking a hand turning a single paper sheet
            const cornerLead = (v - 0.5) * 0.13 * u * sinMid;
            const localT = THREE.MathUtils.clamp(t + cornerLead, 0, 1);

            const baseAngle = localT * Math.PI;
            const lag = curlStrength * Math.pow(u, 1.35) * (1 - 0.26 * localT);
            const theta = THREE.MathUtils.clamp(baseAngle - lag * Math.sin(baseAngle), 0, Math.PI);

            const r = u * w;
            // Matches resting page arch at t=0 and t=1, with graceful mid-turn lift
            const restArch = 0.13 * Math.sin(u * Math.PI) * Math.pow(u, 0.42) - 0.016 * Math.exp(-u * 12);
            const lift = 0.30 * sinMid * Math.sin(u * Math.PI);

            const x = Math.cos(theta) * r;
            const z = Math.sin(theta) * r + restArch * (1 - sinMid) + lift + 0.022;

            const nx = -Math.sin(theta);
            const nz = Math.cos(theta);
            const halfThick = 0.003;

            fPos.setXYZ(i, x + nx * halfThick, y, z + nz * halfThick);
            bPos.setXYZ(i, x - nx * halfThick, y, z - nz * halfThick);

            const gutter = 0.85 + 0.15 * Math.min(1, Math.pow(u / 0.16, 0.65));
            const foldShade = 1.0 - 0.08 * sinMid * Math.sin(u * Math.PI);
            const shade = gutter * foldShade;

            fCol.setXYZ(i, shade, shade * 0.997, shade * 0.992);
            bCol.setXYZ(i, shade, shade * 0.997, shade * 0.992);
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

        // Inset cover width slightly from spine plane to eliminate coplanar Z-fighting at all angles
        this.coverWidth = BOOK.width - 0.018;
        this.coverGeometry = new RoundedBoxGeometry(this.coverWidth, BOOK.height, 0.046, 4, 0.016);
        this.boxGeometry = new THREE.BoxGeometry(1, 1, 1);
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
            color: '#FAF7F1',
            emissive: '#F5F2EC',
            emissiveIntensity: 0.12,
            map: this.edgeTexture,
            roughness: 0.86,
            metalness: 0.0
        });

        this.endpaperMaterial = this.material({
            color: '#F5F1E9',
            emissive: '#F5F2EC',
            emissiveIntensity: 0.15,
            roughness: 0.85,
            metalness: 0.0
        });

        this.headbandMaterial = this.material({
            color: '#702C3D',
            roughness: 0.72,
            metalness: 0.04
        });
    }

    maxAnisotropy() {
        return Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
    }

    configureTexture(tex, isColor, clamp = true) {
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = this.maxAnisotropy();
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        if (clamp) {
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
        }
    }

    canvasTexture(source, isColor = true) {
        const tex = new THREE.CanvasTexture(source);
        this.configureTexture(tex, isColor, true);
        this.textures.add(tex);
        return tex;
    }

    imageTexture(url, isColor = true, configure = null) {
        if (this.urlCache.has(url)) {
            return this.urlCache.get(url);
        }
        const tex = this.loader.load(url, loaded => {
            this.configureTexture(loaded, isColor, !configure);
            if (configure) configure(loaded);
            loaded.needsUpdate = true;
            this.onTextureReady();
        });
        this.configureTexture(tex, isColor, !configure);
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
        const cw = resources.coverWidth;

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
            bumpScale: 0.0025
        });

        const frontMaterial = resources.material({
            map: frontMap,
            roughness: 0.58,
            metalness: 0.02,
            bumpMap: resources.linen,
            bumpScale: 0.0022
        });

        const backOutsideMaterial = backMap
            ? resources.material({
                  map: backMap,
                  roughness: 0.60,
                  metalness: 0.02,
                  bumpMap: resources.linen,
                  bumpScale: 0.0022
              })
            : board;

        const spineMaterial = resources.material({
            map: spineMap,
            roughness: 0.64,
            metalness: 0.025,
            bumpMap: resources.linen,
            bumpScale: 0.0025
        });

        // Articulated front cover cleanly separated from spine plane (zero Z-fighting)
        this.frontHinge = new THREE.Group();
        this.frontHinge.position.set(-w / 2, 0, d / 2);
        this.frontCover = new THREE.Mesh(resources.coverGeometry, [
            board, board, board, board, frontMaterial, resources.endpaperMaterial
        ]);
        this.frontCover.position.x = cw / 2 + 0.014;
        this.frontHinge.add(this.frontCover);
        this.group.add(this.frontHinge);

        // Back cover cleanly separated from spine plane (zero Z-fighting)
        this.backHinge = new THREE.Group();
        this.backHinge.position.set(-w / 2, 0, -d / 2);
        const backCover = new THREE.Mesh(resources.coverGeometry, [
            board, board, board, board, resources.endpaperMaterial, backOutsideMaterial
        ]);
        backCover.position.x = cw / 2 + 0.014;
        this.backHinge.add(backCover);
        this.group.add(this.backHinge);

        // Spine positioned cleanly outside the cover hinge line (zero coplanar intersection)
        const spine = new THREE.Mesh(resources.boxGeometry, [
            board, spineMaterial, board, board, board, board
        ]);
        spine.scale.set(0.044, h - 0.004, d + 0.044);
        spine.position.set(-w / 2 - 0.012, 0, 0);
        this.group.add(spine);

        // Inner paper block
        this.block = new THREE.Mesh(resources.boxGeometry, resources.edgeMaterial);
        this.block.scale.set(w - 0.14, h - 0.14, d - 0.06);
        this.block.position.set(0.02, 0, 0);
        this.group.add(this.block);

        // Bookbinding headbands on institutional volume
        if (institutional) {
            const topBand = new THREE.Mesh(resources.boxGeometry, resources.headbandMaterial);
            topBand.scale.set(0.036, 0.028, d - 0.06);
            topBand.position.set(-w / 2 + 0.04, h / 2 - 0.068, 0);
            this.group.add(topBand);

            const botBand = new THREE.Mesh(resources.boxGeometry, resources.headbandMaterial);
            botBand.scale.set(0.036, 0.028, d - 0.06);
            botBand.position.set(-w / 2 + 0.04, -h / 2 + 0.068, 0);
            this.group.add(botBand);
        }

        // Left-side paper block visible when open (provides balanced physical page-stack thickness)
        this.leftBlockHinge = new THREE.Group();
        this.leftBlockHinge.position.set(-w / 2 + 0.02, 0, d / 2 - 0.026);
        this.leftBlock = new THREE.Mesh(resources.boxGeometry, resources.edgeMaterial);
        this.leftBlock.scale.set(w - 0.16, h - 0.14, 0.042);
        this.leftBlock.position.set((w - 0.16) / 2 + 0.01, 0, 0.024);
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

        const rightMat = r.material({
            map: rightTex,
            color: '#ffffff',
            emissive: '#F5F2EC',
            emissiveIntensity: 0.05,
            vertexColors: true,
            roughness: 0.72,
            metalness: 0.0,
            side: THREE.FrontSide
        });

        const pageW = BOOK.width - 0.16;

        // Right inner page resting over the right paper block
        this.rightPage = new THREE.Mesh(r.rightPageGeometry, rightMat);
        this.rightPage.position.set(-BOOK.width / 2 + 0.045 + pageW / 2, 0, BOOK.depth / 2 - 0.010);
        this.rightPage.castShadow = false;
        this.rightPage.receiveShadow = true;
        this.rightPage.visible = false;
        this.group.add(this.rightPage);

        // Single deformable 3D turning leaf whose verso IS the Left Institutional Page
        this.turningLeaf = new TurningLeaf(r, leftTex);
        this.turningLeaf.group.position.set(-BOOK.width / 2 + 0.045, 0, BOOK.depth / 2 - 0.008);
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
            const showPages = cover > 0.08;
            // Right institutional page stays hidden under the turning leaf until cover opens
            this.rightPage.visible = showPages;
            // Single turning leaf sits flat on right (turn=0), curls through 3D space (0<turn<1),
            // and rests flat on left (turn=1) displaying the Left Institutional Page on its verso!
            this.turningLeaf.update(turn, showPages);
        }
    }

    dispose() {
        this.turningLeaf?.dispose();
    }
}
