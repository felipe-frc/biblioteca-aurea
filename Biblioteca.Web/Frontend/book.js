import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvas,coverArt,spineArt,pageEdges,insideArt,palettes } from './art.js';

export const BOOK = { width:2.65, height:3.7, depth:.3 };
export class BookResources {
  constructor(renderer) {
    this.renderer=renderer;this.textures=new Set();this.materials=new Set();
    this.coverGeometry=new RoundedBoxGeometry(BOOK.width,BOOK.height,.045,3,.018);
    this.boxGeometry=new THREE.BoxGeometry(1,1,1);
    this.pageGeometry=new THREE.PlaneGeometry(BOOK.width-.1,BOOK.height-.12,48,4);
    const position=this.pageGeometry.attributes.position;
    for(let i=0;i<position.count;i++) {
      const u=(position.getX(i)+(BOOK.width-.1)/2)/(BOOK.width-.1);
      position.setZ(i,.055*Math.exp(-u*8)+.018*Math.sin(u*Math.PI));
    }
    this.pageGeometry.computeVertexNormals();
    this.edgeTexture=this.texture(pageEdges());
    const linen=canvas(128,128),ctx=linen.getContext('2d');ctx.fillStyle='#888';ctx.fillRect(0,0,128,128);
    for(let i=0;i<128;i+=2){ctx.fillStyle=i%4?'#929292':'#777';ctx.fillRect(i,0,1,128);ctx.fillRect(0,i,128,1);}
    this.linen=this.texture(linen,false);this.linen.wrapS=this.linen.wrapT=THREE.RepeatWrapping;this.linen.repeat.set(12,16);
    this.edge=this.material({color:'#eee5cc',map:this.edgeTexture,roughness:.95});
  }
  texture(source,color=true) {
    const texture=new THREE.CanvasTexture(source);texture.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
    texture.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());
    this.textures.add(texture);return texture;
  }
  material(options) { const m=new THREE.MeshStandardMaterial(options);this.materials.add(m);return m; }
  make(meta,institutional=false) { return new PhysicalBook(this,meta,institutional); }
  dispose() {
    for(const texture of this.textures){texture.dispose();texture.source.data.width=1;texture.source.data.height=1;}
    for(const m of this.materials)m.dispose();
    this.coverGeometry.dispose();this.boxGeometry.dispose();this.pageGeometry.dispose();
    this.textures.clear();this.materials.clear();
  }
}
class PhysicalBook {
  constructor(resources,meta,institutional) {
    this.resources=resources;this.meta=meta;this.group=new THREE.Group();this.group.userData.book=this;
    const {width:w,height:h,depth:d}=BOOK,p=palettes[meta.theme]||palettes.aurea;
    const coverMap=resources.texture(coverArt(meta.name,meta.theme,Number(meta.index)||0,institutional));
    const spineMap=resources.texture(spineArt(institutional?'Biblioteca Áurea':meta.name,meta.theme,Number(meta.index)||0));
    const board=resources.material({color:p[3],roughness:.83,bumpMap:resources.linen,bumpScale:.008});
    const outside=resources.material({map:coverMap,roughness:.82,bumpMap:resources.linen,bumpScale:.009,metalness:.025});
    const inside=resources.material({color:'#e6dfca',roughness:.94});
    this.frontHinge=new THREE.Group();this.frontHinge.position.set(-w/2,0,d/2);
    this.front=new THREE.Mesh(resources.coverGeometry,[board,board,board,board,outside,inside]);
    this.front.position.x=w/2;this.frontHinge.add(this.front);this.group.add(this.frontHinge);
    this.backHinge=new THREE.Group();this.backHinge.position.set(-w/2,0,-d/2);
    const back=new THREE.Mesh(resources.coverGeometry,[board,board,board,board,inside,board]);
    back.position.x=w/2;this.backHinge.add(back);this.group.add(this.backHinge);
    const spineMaterial=resources.material({map:spineMap,roughness:.85,bumpMap:resources.linen,bumpScale:.009});
    const spine=new THREE.Mesh(resources.boxGeometry,[board,spineMaterial,board,board,board,board]);
    spine.scale.set(.075,h,d+.045);spine.position.x=-w/2+.012;this.group.add(spine);
    this.block=new THREE.Mesh(resources.boxGeometry,resources.edge);this.block.scale.set(w-.08,h-.1,d-.04);this.block.position.x=.015;this.group.add(this.block);
    this.group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.userData.book=this;}});
  }
  prepareInside() {
    if(this.rightPage)return;
    const r=this.resources;
    const left=r.material({map:r.texture(insideArt(true)),roughness:.95,side:THREE.DoubleSide});
    const right=r.material({map:r.texture(insideArt(false)),roughness:.95,side:THREE.DoubleSide});
    this.rightPage=new THREE.Mesh(r.pageGeometry,right);this.rightPage.position.set(.02,0,BOOK.depth/2+.005);
    this.leftPage=new THREE.Mesh(r.pageGeometry,left);this.leftPage.rotation.y=Math.PI;
    this.leftPage.position.set(BOOK.width/2,0,-.032);this.frontHinge.add(this.leftPage);this.group.add(this.rightPage);
  }
  open(amount) {
    this.frontHinge.rotation.y=-Math.PI*.985*amount;
    // The endpaper belongs to the hinged cover and remains in the same geometry throughout.
    if(this.leftPage){this.leftPage.visible=amount>.015;this.rightPage.visible=amount>.015;}
  }
}
