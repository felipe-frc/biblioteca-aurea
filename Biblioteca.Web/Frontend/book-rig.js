import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mix,clamp} from './cinematics.js';

export async function loadInstitutionalBook(renderer) {
    const gltf=await new GLTFLoader().loadAsync(`/assets/home/institutional/aurea-ophelia.glb.bin?v=${__BOOK_VERSION__}`);
    const model=gltf.scene.getObjectByName('InstitutionalBook') || gltf.scene;
    const object=gltf.scene;
    object.name='Áurea articulated book';
    const dimensions=model.userData.dimensions;
    if(!dimensions || !object.getObjectByName('leaf-verso'))throw new Error('O GLB institucional não contém a estrutura articulada Ofélia.');
    const materials=new Set(),textures=new Set(),geometries=new Set();
    object.traverse(node=>{
        if(!node.isMesh)return;
        node.castShadow=node.receiveShadow=true;node.layers.enable(1);
        geometries.add(node.geometry);
        for(const mat of Array.isArray(node.material)?node.material:[node.material]){
            materials.add(mat);
            for(const value of Object.values(mat))if(value?.isTexture){textures.add(value);value.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}
        }
    });
    const rig=new BookRig(object,dimensions);
    return {object,rig,dimensions,materials:[...materials],metadata:model.userData,
        release(){for(const geometry of geometries)geometry.dispose();for(const texture of textures)texture.dispose();for(const image of new Set([...textures].map(texture=>texture.source.data)))image?.close?.();for(const material of materials)material.dispose();}};
}

export class BookRig {
    constructor(object,dimensions) {
        this.object=object;this.dimensions=dimensions;
        this.center=object.getObjectByName('book-center');
        this.cover=object.getObjectByName('cover-pivot');
        this.rightStack=object.getObjectByName('right-stack');
        this.right=object.getObjectByName('page-right');
        this.recto=object.getObjectByName('leaf-recto');
        this.verso=object.getObjectByName('leaf-verso');
        this.pages=[this.recto,this.verso];
        for(const page of this.pages){
            page.frustumCulled=false;
            page.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
            page.geometry.attributes.normal.setUsage(THREE.DynamicDrawUsage);
            page.userData.rest=page.geometry.attributes.position.array.slice();
        }
        this.right.userData.rest=this.right.geometry.attributes.position.array.slice();
        this.spine=['rounded-spine','spine-ivory','spine-typography','spine-gold-curve','headband-top','headband-bottom'].map(name=>object.getObjectByName(name)).filter(Boolean);
        this.lastCover=-1;this.lastTurn=-1;
        this.update(0,0);
    }
    update(cover,turn) {
        cover=clamp(cover);turn=clamp(turn);
        if(Math.abs(this.lastCover-cover)+Math.abs(this.lastTurn-turn)<.00001)return;
        this.lastCover=cover;this.lastTurn=turn;
        const {width,height,pageWidth:PW,pageHeight:PH,depth:D}=this.dimensions;
        this.center.position.x=-width/2*(1-cover);
        this.cover.rotation.y=-cover*Math.PI*176/180;
        this.cover.position.z=mix(D/2,-D/2-.01,cover);
        for(const mesh of this.spine)mesh.position.z=-.24*cover;
        const depth=.135;
        this.rightStack.scale.z=depth;
        this.rightStack.position.z=-.1425+depth/2;
        this.right.position.z=mix(.135,-.006,cover);
        for(let i=0;i<this.right.geometry.attributes.position.count;i++) {
            const rest=this.right.userData.rest,u=rest[i*3]/PW;
            this.right.geometry.attributes.position.setZ(i,.048*cover*Math.sin(Math.PI*u)*Math.exp(-u*2.3));
        }
        this.right.geometry.attributes.position.needsUpdate=true;this.right.geometry.computeVertexNormals();this.right.geometry.computeBoundingBox();
        const sin=Math.sin(turn*Math.PI),baseZ=mix(.142,.001,cover),segments=64;
        for(const [side,page] of [[1,this.recto],[-1,this.verso]]){
            const positions=page.geometry.attributes.position,rest=page.userData.rest;
            page.position.z=baseZ;
            const rows=new Map();
            for(let i=0;i<positions.count;i++){
                const u=clamp(rest[i*3]/PW),v=rest[i*3+1]/PH+.5,row=Math.round(v*24);
                if(!rows.has(row)){
                    const curve=[{x:0,z:0}];let x=0,z=0;
                    for(let k=1;k<=segments;k++){
                        const mid=(k-.5)/segments;
                        const angle=turn*Math.PI*176/180-.62*sin*Math.sin(mid*Math.PI)+(v-.5)*.14*sin*mid;
                        x+=Math.cos(angle)*PW/segments;z+=Math.sin(angle)*PW/segments;
                        curve.push({x,z});
                    }
                    rows.set(row,curve);
                }
                const point=rows.get(row)[Math.round(u*segments)];
                const angle=turn*Math.PI*176/180-.62*sin*Math.sin(u*Math.PI)+(v-.5)*.14*sin*u;
                const belly=.048*cover*Math.sin(Math.PI*u)*Math.exp(-u*2.3)*(1-sin);
                positions.setXYZ(i,point.x-Math.sin(angle)*side*.00065,rest[i*3+1],point.z+belly+Math.cos(angle)*side*.00065);
            }
            positions.needsUpdate=true;page.geometry.computeVertexNormals();page.geometry.computeBoundingSphere();page.geometry.computeBoundingBox();
        }
        this.object.userData.cover=cover;this.object.userData.leaf=turn;
    }
}
