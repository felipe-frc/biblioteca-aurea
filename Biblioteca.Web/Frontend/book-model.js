// Authored geometry + rectified owner artwork. This module runs only at asset build time.
import * as THREE from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {clothMaps,paperMaps,editorialPages} from './page-artwork.js';
export const SIZE={width:1.8,height:2.6,depth:.35,pageWidth:1.72,pageHeight:2.56};
const {width:W,height:H,depth:D,pageWidth:PW,pageHeight:PH}=SIZE;
const BASE='/assets/home/institutional/ophelia/';
const loader=new THREE.TextureLoader();
async function map(name,color=false){const texture=await loader.loadAsync(BASE+name);texture.name='ophelia/'+name;texture.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;texture.anisotropy=8;texture.flipY=false;return texture;}
function pageGeometry(back=false){
    const geometry=new THREE.PlaneGeometry(PW,PH,64,24);geometry.translate(PW/2,0,0);
    if(back){const uv=geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));const ids=geometry.index.array;for(let i=0;i<ids.length;i+=3)[ids[i+1],ids[i+2]]=[ids[i+2],ids[i+1]];geometry.computeVertexNormals();}
    return geometry;
}
function pixels(image){const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);return {data:ctx.getImageData(0,0,c.width,c.height).data,width:c.width,height:c.height};}
function sample(image,u,v){const x=Math.round(THREE.MathUtils.clamp(u,0,1)*(image.width-1)),y=Math.round((1-THREE.MathUtils.clamp(v,0,1))*(image.height-1));return image.data[(y*image.width+x)*4]/255;}
function artPlane(height,reverse=false){
    const geometry=new THREE.PlaneGeometry(W,H,64,96),p=geometry.attributes.position,uv=geometry.attributes.uv;
    for(let i=0;i<p.count;i++)p.setZ(i,sample(height,uv.getX(i),uv.getY(i))*.004);
    for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i));
    geometry.translate(W/2,0,0);geometry.computeVertexNormals();
    if(reverse){geometry.rotateY(Math.PI);geometry.translate(W,0,0);}
    return geometry;
}
function spineGeometry(radius,uv0=0,uv1=1,bottom=-H/2,top=H/2){
    const p=[],uv=[],ids=[],steps=64,rows=96;
    for(let j=0;j<=rows;j++)for(let i=0;i<=steps;i++){
        const u=i/steps,t=Math.PI+u*Math.PI;
        p.push(radius*Math.sin(t),THREE.MathUtils.lerp(bottom,top,j/rows),radius*Math.cos(t));uv.push(THREE.MathUtils.lerp(uv0,uv1,u),1-j/rows);
        if(i<steps&&j<rows){const a=j*(steps+1)+i;ids.push(a,a+1,a+steps+1,a+1,a+steps+2,a+steps+1);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ids);g.computeVertexNormals();return g;
}
function pageEdges(){
    // 112 individually profiled sheets, represented in a single efficient draw.
    const positions=[],uv=[],colors=[],count=112;
    function quad(a,b,c,d,col){const start=positions.length/3;for(const point of [a,b,c,a,c,d]){positions.push(...point);colors.push(col,col*.997,col*.982);}uv.push(0,0,1,0,1,1,0,0,1,1,0,1);}
    for(let i=0;i<count;i++){
        const z0=-.5+i/count,z1=z0+.82/count,offset=Math.sin(i*2.399)*.0011,shade=.88+.09*(.5+.5*Math.sin(i*1.73));
        const x=PW+offset,top=PH/2+Math.sin(i*3.77)*.0007;
        quad([x,-top,z0],[x,top,z0],[x,top,z1],[x,-top,z1],shade);
        quad([0,top,z0],[x,top,z0],[x,top,z1],[0,top,z1],shade);
        quad([0,-top,z1],[x,-top,z1],[x,-top,z0],[0,-top,z0],shade);
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
export async function createApprovedBook(root=document){
    const manifest=await (await fetch(BASE+'artwork.json')).json(),paper=paperMaps(),cloth=clothMaps();
    const textures={};await Promise.all(['front','back','spine'].flatMap(face=>['albedo','normal','height','orm'].map(async type=>textures[face+'-'+type]=await map(face+'-'+type+'.png',type==='albedo'))));
    const [guardArt,leftArt,rightArt]=await Promise.all([map('endpaper-ornament.png',true),map('page-ornament-left.png',true),map('page-ornament-right.png',true)]);
    const pages=editorialPages(root,[leftArt.image,rightArt.image]);
    const binding=new THREE.MeshPhysicalMaterial({name:'binding-edge',color:'#112d41',normalMap:cloth.normal,normalScale:new THREE.Vector2(.12,.12),roughness:.72,sheen:.12,sheenColor:new THREE.Color('#55717d'),sheenRoughness:.8});
    const gold=new THREE.MeshStandardMaterial({name:'gold-foil',color:'#bf9954',metalness:.98,roughness:.30,roughnessMap:cloth.roughness});
    const blank=new THREE.MeshStandardMaterial({name:'clean-paper',color:'#f1f2ed',roughness:.90,normalMap:paper.normal,normalScale:new THREE.Vector2(.025,.025)});
    const edgeMat=blank.clone();edgeMat.name='laminated-paper';edgeMat.vertexColors=true;edgeMat.color.set('#f7f7f2');
    const inkMaterials={};for(const key of ['title','letter','guide']){const c=document.createElement('canvas');c.width=256;c.height=8;const ctx=c.getContext('2d');for(let x=0;x<256;x++){const u=key==='letter'?1-x/255:x/255;const v=Math.round(255-42*Math.exp(-u*28));ctx.fillStyle=`rgb(${v},${v},${v})`;ctx.fillRect(x,0,1,8);}const ao=new THREE.CanvasTexture(c);ao.colorSpace=THREE.NoColorSpace;inkMaterials[key]=new THREE.MeshStandardMaterial({name:'page-'+key,map:pages[key],roughness:.89,aoMap:ao,aoMapIntensity:.65,normalMap:paper.normal,normalScale:new THREE.Vector2(.022,.022)});}
    function surface(face){
        const orm=textures[face+'-orm'];const m=new THREE.MeshPhysicalMaterial({name:face+'-art',map:textures[face+'-albedo'],normalMap:textures[face+'-normal'],normalScale:new THREE.Vector2(.48,.48),aoMap:orm,aoMapIntensity:.55,metalnessMap:orm,roughnessMap:orm,metalness:1,roughness:1,sheen:.09,sheenColor:new THREE.Color('#63777d'),sheenRoughness:.85,clearcoat:.035,clearcoatRoughness:.65});
        m.userData={artwork:face,motionMask:face==='spine'?null:BASE+face+'-motion.png',fixedPigment:true};return m;
    }
    const model=new THREE.Group();model.name='InstitutionalBook';model.userData={dimensions:SIZE,editorialBounds:pages.bounds,design:'aurea-ophelia',units:'decimetres',artworkSources:manifest.sources.map(s=>({name:s.name,sha256:s.sha256,role:s.role}))};
    const center=new THREE.Group();center.name='book-center';center.position.x=-W/2;model.add(center);
    const shape=new THREE.Shape();const radius=.015;
    shape.moveTo(radius,-H/2);shape.lineTo(W-radius,-H/2);shape.quadraticCurveTo(W,-H/2,W,-H/2+radius);shape.lineTo(W,H/2-radius);shape.quadraticCurveTo(W,H/2,W-radius,H/2);shape.lineTo(radius,H/2);shape.quadraticCurveTo(0,H/2,0,H/2-radius);shape.lineTo(0,-H/2+radius);shape.quadraticCurveTo(0,-H/2,radius,-H/2);
    const bodyGeometry=new THREE.ExtrudeGeometry(shape,{depth:.028,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.004,bevelThickness:.004,curveSegments:6});bodyGeometry.translate(0,0,-.014);
    function board(name,z,face,reverse){
        const group=new THREE.Group();group.name=name;group.position.z=z;
        const edgeGeometry=bodyGeometry.clone(),edgeUV=edgeGeometry.attributes.uv,edgePosition=edgeGeometry.attributes.position;
        for(let i=0;i<edgeUV.count;i++)edgeUV.setXY(i,reverse?1-edgePosition.getX(i)/W:edgePosition.getX(i)/W,.5-edgePosition.getY(i)/H);
        const edgeMaterial=binding.clone();edgeMaterial.name=face+'-binding-edge';edgeMaterial.color.set('#ffffff');edgeMaterial.map=textures[face+'-albedo'];
        group.add(new THREE.Mesh(edgeGeometry,edgeMaterial));
        const image=new THREE.Mesh(artPlane(pixels(textures[face+'-height'].image),reverse),surface(face));image.name=face+'-surface';image.position.z=reverse?-.019:.019;group.add(image);
        const points=manifest.surfaces[face].curve.map(([u,v])=>new THREE.Vector3((reverse?1-u:u)*W,H*(.5-v),reverse?-.026:.026));
        const trim=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),96,.0026,8,false),gold);trim.name=face+'-gold-curve';group.add(trim);center.add(group);return group;
    }
    const back=board('back-cover',-D/2,'back',true),cover=board('cover-pivot',D/2,'front',false);
    // Endpapers contain only extracted, approved printed ornament, never a perspective photograph.
    const guardCanvas=document.createElement('canvas');guardCanvas.width=1536;guardCanvas.height=2304;const ctx=guardCanvas.getContext('2d');ctx.fillStyle='#f1f2ed';ctx.fillRect(0,0,1536,2304);ctx.drawImage(guardArt.image,0,0,1536,2304);
    const guardMap=new THREE.CanvasTexture(guardCanvas);guardMap.colorSpace=THREE.SRGBColorSpace;
    const guard=blank.clone();guard.name='ornamental-endpaper';guard.color.set('#ffffff');guard.map=guardMap;
    for(const [parent,side] of [[cover,-1],[back,1]]){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(W-.055,H-.045),guard);mesh.name=side<0?'front-endpaper':'rear-endpaper';mesh.position.set(W/2,0,side*.022);if(side<0)mesh.rotation.y=Math.PI;parent.add(mesh);}
    const spine=new THREE.Mesh(spineGeometry(D/2+.002),surface('spine'));spine.name='rounded-spine';center.add(spine);
    // Gilded medallion relief is sampled from the original spine, on its curved geometry.
    const medal=spine.geometry.clone(),mp=medal.attributes.position,uv=medal.attributes.uv,height=pixels(textures['spine-height'].image);
    for(let i=0;i<mp.count;i++) {const h=sample(height,uv.getX(i),1-uv.getY(i))*.0030;const t=Math.PI+uv.getX(i)*Math.PI;mp.setX(i,(D/2+.002+h)*Math.sin(t));mp.setZ(i,(D/2+.002+h)*Math.cos(t));}medal.computeVertexNormals();spine.geometry=medal;
    const pageBox=new THREE.BoxGeometry(PW,PH,1),edgeGeometry=pageEdges();
    function stack(name,parent,z){const group=new THREE.Group();group.name=name;group.position.set(.035,0,z);group.scale.z=.135;const body=new THREE.Mesh(pageBox,blank);body.position.x=PW/2;group.add(body,new THREE.Mesh(edgeGeometry,edgeMat));parent.add(group);return group;}
    stack('right-stack',center,-.075);stack('left-stack',cover,-.11);
    for(const sign of [-1,1]){const band=new THREE.Mesh(new THREE.CylinderGeometry(.010,.010,.275,20),gold);band.name=sign>0?'headband-top':'headband-bottom';band.rotation.x=Math.PI/2;band.position.set(.035,sign*(PH/2-.014),0);center.add(band);}
    for(const [name,mat,backFace,z] of [['page-right',inkMaterials.guide,false,.135],['leaf-recto',inkMaterials.title,false,.142],['leaf-verso',inkMaterials.letter,true,.142]]){const page=new THREE.Mesh(pageGeometry(backFace),mat);page.name=name;page.position.set(.035,0,z);center.add(page);}
    model.traverse(n=>{if(n.isMesh)n.castShadow=n.receiveShadow=true;});return model;
}
export async function exportApprovedBook(sourceDigest){
    await Promise.all(['400 80px "Cormorant Garamond"','italic 400 80px "Cormorant Garamond"','400 20px "IBM Plex Mono"'].map(f=>document.fonts.load(f)));
    const model=await createApprovedBook();model.userData.sourceDigest=sourceDigest;
    const binary=await new GLTFExporter().parseAsync(model,{binary:true,onlyVisible:false,trs:true,maxTextureSize:4096});
    const base64=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob([binary]));});
    return {base64,bytes:binary.byteLength,nodes:(()=>{let n=0;model.traverse(()=>n++);return n;})(),bounds:model.userData.editorialBounds};
}
