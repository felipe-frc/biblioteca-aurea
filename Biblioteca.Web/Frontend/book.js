import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HERO_ASSETS, categoryAssets, spineArt, linenBump } from './art.js';

export const BOOK = {
    width: 2.52,
    height: 3.52,
    depth: 0.30
};

function createCurvedPageGeometry(isLeft) {
    const pageW = BOOK.width - 0.14;
    const pageH = BOOK.height - 0.14;
    const geo = new THREE.PlaneGeometry(pageW, pageH, 44, 4);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
        const rawX = pos.getX(i);
        // u = 0 at the binding spine gutter, u = 1 at the outer fore-edge
        const u = THREE.MathUtils.clamp(
            isLeft ? (pageW / 2 - rawX) / pageW : (rawX + pageW / 2) / pageW,
            0,
            1
        );

        // Gentle natural book-spread page arch rising from the binding gutter
        const arch = 0.085 * Math.sin(u * Math.PI) * Math.pow(u, 0.38) - 0.016 * Math.exp(-u * 10);
        pos.setZ(i, arch);

        // Soft ambient occlusion shading in the inner spine gutter
        const gutterShade = 0.80 + 0.20 * Math.min(1, Math.pow(u / 0.22, 0.65));
        colors[i * 3] = gutterShade;
        colors[i * 3 + 1] = gutterShade * 0.995;
        colors[i * 3 + 2] = gutterShade * 0.985;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
}

export class BookResources {
    constructor(renderer, onTextureReady = () => {}) {
        this.renderer = renderer;
        this.onTextureReady = onTextureReady;
        this.loader = new THREE.TextureLoader();
        this.textures = new Set();
        this.urlCache = new Map();
        this.materials = new Set();

        this.coverGeometry = new RoundedBoxGeometry(BOOK.width, BOOK.height, 0.044, 3, 0.016);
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
            roughness: 0.92,
            metalness: 0.0
        });

        this.endpaperMaterial = this.material({
            color: '#EFEAE0',
            roughness: 0.94,
            metalness: 0.0
        });
    }

    maxAnisotropy() {
        return Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    }

    canvasTexture(source, isColor = true) {
        const tex = new THREE.CanvasTexture(source);
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = this.maxAnisotropy();
        this.textures.add(tex);
        return tex;
    }

    imageTexture(url, isColor = true, configure = null) {
        if (this.urlCache.has(url)) {
            return this.urlCache.get(url);
        }
        const tex = this.loader.load(url, loaded => {
            loaded.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
            loaded.anisotropy = this.maxAnisotropy();
            loaded.needsUpdate = true;
            if (configure) configure(loaded);
            this.onTextureReady();
        });
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = this.maxAnisotropy();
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
            roughness: 0.82,
            metalness: 0.03,
            bumpMap: resources.linen,
            bumpScale: 0.006
        });

        const frontMaterial = resources.material({
            map: frontMap,
            roughness: 0.76,
            metalness: 0.035,
            bumpMap: resources.linen,
            bumpScale: 0.005
        });

        const backOutsideMaterial = backMap
            ? resources.material({
                  map: backMap,
                  roughness: 0.78,
                  metalness: 0.03,
                  bumpMap: resources.linen,
                  bumpScale: 0.005
              })
            : board;

        const spineMaterial = resources.material({
            map: spineMap,
            roughness: 0.80,
            metalness: 0.035,
            bumpMap: resources.linen,
            bumpScale: 0.006
        });

        // Articulated front cover hinged along the left spine edge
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
        spine.scale.set(0.068, h, d + 0.044);
        spine.position.set(-w / 2 + 0.014, 0, 0);
        this.group.add(spine);

        // Inner paper block (fore-edge, head, and tail)
        this.block = new THREE.Mesh(resources.boxGeometry, resources.edgeMaterial);
        this.block.scale.set(w - 0.10, h - 0.12, d - 0.05);
        this.block.position.set(0.015, 0, 0);
        this.group.add(this.block);

        // Left-side paper block visible when the book opens (sits cleanly behind the curved left page)
        this.leftBlockHinge = new THREE.Group();
        this.leftBlockHinge.position.set(-w / 2 + 0.035, 0, d / 2 - 0.025);
        this.leftBlock = new THREE.Mesh(resources.boxGeometry, resources.edgeMaterial);
        this.leftBlock.scale.set(w - 0.14, h - 0.14, 0.045);
        this.leftBlock.position.set((w - 0.14) / 2, 0, 0.028);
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
        const leftTex = r.imageTexture(HERO_ASSETS.leftPage, true);
        const rightTex = r.imageTexture(HERO_ASSETS.rightPage, true);

        const leftMat = r.material({
            map: leftTex,
            vertexColors: true,
            roughness: 0.90,
            metalness: 0.0,
            side: THREE.FrontSide
        });

        const rightMat = r.material({
            map: rightTex,
            vertexColors: true,
            roughness: 0.90,
            metalness: 0.0,
            side: THREE.FrontSide
        });

        const pageW = BOOK.width - 0.14;

        // Independent right inner leaf resting cleanly over the right page block
        this.rightPage = new THREE.Mesh(r.rightPageGeometry, rightMat);
        this.rightPage.position.set(-BOOK.width / 2 + 0.045 + pageW / 2, 0, BOOK.depth / 2 - 0.012);
        this.rightPage.castShadow = false;
        this.rightPage.receiveShadow = true;
        this.rightPage.visible = false;
        this.group.add(this.rightPage);

        // Independent left inner leaf hinged at the binding spine (NOT glued to the front cover)
        this.leftPageHinge = new THREE.Group();
        this.leftPageHinge.position.set(-BOOK.width / 2 + 0.045, 0, BOOK.depth / 2 + 0.055);

        this.leftPage = new THREE.Mesh(r.leftPageGeometry, leftMat);
        // Positioned on the left side of the spine when swung open, facing +Z cleanly without mirroring
        this.leftPage.position.set(-pageW / 2, 0, 0.045);
        this.leftPage.castShadow = false;
        this.leftPage.receiveShadow = true;
        this.leftPage.visible = false;

        this.leftPageHinge.add(this.leftPage);
        this.group.add(this.leftPageHinge);
    }

    open(amount) {
        const clamped = THREE.MathUtils.clamp(amount, 0, 1);
        // Smooth physical opening of the front cover up to ~179 degrees
        this.frontHinge.rotation.y = -Math.PI * 0.996 * clamped;

        // Left half of bound pages follows the cover with realistic separation
        if (this.leftBlock) {
            this.leftBlockHinge.rotation.y = -Math.PI * 0.995 * clamped;
            this.leftBlock.visible = clamped > 0.16;
        }

        if (this.pagesReady) {
            const visible = clamped > 0.12;
            this.rightPage.visible = visible;
            this.leftPage.visible = visible;
            // Left inner leaf unfurls smoothly from closed (folded against right) to open reading spread
            const leafProgress = THREE.MathUtils.smoothstep(clamped, 0.10, 0.98);
            this.leftPageHinge.rotation.y = (1 - leafProgress) * Math.PI * 0.92;
        }
    }
}
