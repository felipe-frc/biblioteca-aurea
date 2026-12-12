// Offline authoring source. The browser application loads its exported articulated GLB.
import * as THREE from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {clothMaps,paperMaps,coverPrint,spinePrint,endpaperPrint,editorialPages} from './page-artwork.js';

export const SIZE = {width:1.8,height:2.6,depth:.35,pageWidth:1.72,pageHeight:2.56};
const {width:W,height:H,depth:D,pageWidth:PW,pageHeight:PH}=SIZE;
const COLOR={cloth:'#17293d',ivory:'#f2e5d0',gold:'#c49a45',ink:'#800e1b'};
const curve = t => {
    const a=1-t;
    return new THREE.Vector3(W*(3*a*a*t*55/212+3*a*t*t*150/212+t*t*t), H/2-H*(a*a*a*120+3*a*a*t*175+3*a*t*t*202+t*t*t*241)/310, .025);
};
function panelShape(upper) {
    const s=new THREE.Shape(); const start=curve(0),end=curve(1);
    if(upper){s.moveTo(0,H/2);s.lineTo(W,H/2);s.lineTo(end.x,end.y);s.bezierCurveTo(W*150/212,H/2-H*202/310,W*55/212,H/2-H*175/310,0,start.y);s.lineTo(0,H/2);}
    else{s.moveTo(0,start.y);s.bezierCurveTo(W*55/212,H/2-H*175/310,W*150/212,H/2-H*202/310,W,end.y);s.lineTo(W,-H/2);s.lineTo(0,-H/2);s.lineTo(0,start.y);}
    return s;
}
function boardGeometry(upper) {
    const geo=new THREE.ExtrudeGeometry(panelShape(upper),{depth:.026,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.004,bevelThickness:.004,curveSegments:32});
    geo.translate(0,0,-.013);
    const uv=geo.attributes.uv,positions=geo.attributes.position;
    // Front/back art UVs are physical XY; side walls retain the extrusion UVs.
    for(const group of geo.groups) if(group.materialIndex===0) for(let i=group.start;i<group.start+group.count;i++) {
        uv.setXY(i,positions.getX(i)/W,positions.getY(i)/H+.5);
    }
    return geo;
}
function pageGeometry(back=false) {
    const geo=new THREE.PlaneGeometry(PW,PH,64,20);geo.translate(PW/2,0,0);
    if(back){const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));const ids=geo.index.array;for(let i=0;i<ids.length;i+=3)[ids[i+1],ids[i+2]]=[ids[i+2],ids[i+1]];geo.computeVertexNormals();}
    return geo;
}
function spinePatch(radius, theta0, theta1, top, bottom, segments=48) {
    const pos=[],uv=[],ids=[];
    for(let i=0;i<=segments;i++) {
        const u=i/segments,theta=THREE.MathUtils.lerp(theta0,theta1,u),y=typeof top==='function'?top(u):top;
        for(const [v,py] of [[0,bottom],[1,y]]){pos.push(radius*Math.sin(theta),py,radius*Math.cos(theta));uv.push(u,v);}
        if(i<segments){const a=i*2;ids.push(a,a+2,a+1,a+2,a+3,a+1);}
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ids);geo.computeVertexNormals();return geo;
}
export function createApprovedBook(root=document) {
    const cloth=clothMaps(),paper=paperMaps(),pages=editorialPages(root);
    const binding=new THREE.MeshPhysicalMaterial({name:'binding-cloth',color:COLOR.cloth,map:cloth.albedo,normalMap:cloth.normal,normalScale:new THREE.Vector2(.12,.12),roughnessMap:cloth.roughness,roughness:.70,metalness:.015,sheen:.07,sheenRoughness:.72,sheenColor:new THREE.Color('#425b73'),clearcoat:.06,clearcoatRoughness:.55});
    binding.userData.chromatic=true;
    const bindingEdge=binding.clone();bindingEdge.name='binding-cloth-edge';bindingEdge.normalScale.set(.035,.035);
    const ivory=binding.clone();ivory.name='ivory-linen';ivory.color.set(COLOR.ivory);ivory.userData={};ivory.sheen=.12;ivory.roughness=.82;
    const ivoryEdge=ivory.clone();ivoryEdge.name='ivory-linen-edge';ivoryEdge.normalScale.set(.035,.035);
    const gold=new THREE.MeshStandardMaterial({name:'gold-foil',color:COLOR.gold,metalness:.94,roughness:.25});
    const blank=new THREE.MeshStandardMaterial({name:'endpaper',color:COLOR.ivory,normalMap:paper.normal,normalScale:new THREE.Vector2(.035,.035),roughness:.9});
    const ink=new THREE.MeshStandardMaterial({name:'wine-ink',map:coverPrint(),transparent:true,alphaTest:.04,roughness:.79,metalness:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
    const edge=new THREE.MeshStandardMaterial({name:'paper-edge',map:paper.edge,roughness:.93,normalMap:paper.normal,normalScale:new THREE.Vector2(.025,.025)});
    const topEdge=edge.clone();topEdge.name='paper-head-tail';topEdge.map=edge.map.clone();topEdge.map.center.set(.5,.5);topEdge.map.rotation=Math.PI/2;
    const pageMaterials={};
    for(const key of ['title','letter','guide'])pageMaterials[key]=new THREE.MeshStandardMaterial({name:`page-${key}`,map:pages[key],normalMap:paper.normal,normalScale:new THREE.Vector2(.026,.026),roughness:.9,metalness:0});
    const model=new THREE.Group();model.name='InstitutionalBook';model.userData={dimensions:SIZE,editorialBounds:pages.bounds,design:'aurea-final-v5',units:'decimetres'};
    const rig=new THREE.Group();rig.name='book-center';model.add(rig);
    const upperGeometry=boardGeometry(true),lowerGeometry=boardGeometry(false);
    function board(name,z) {
        const group=new THREE.Group();group.name=name;group.position.z=z;
        group.add(new THREE.Mesh(upperGeometry,[binding,bindingEdge]),new THREE.Mesh(lowerGeometry,[ivory,ivoryEdge]));
        const points=Array.from({length:65},(_,i)=>curve(i/64));
        const trim=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),96,.0035,8,false),gold);trim.name=`${name}-gold-curve`;group.add(trim);
        return group;
    }
    const back=board('back-cover',-D/2);back.rotation.y=0;
    // The back artwork faces outward; the internal guard sits ahead of the board.
    for(const object of back.children)if(object.name.endsWith('gold-curve'))object.position.z=-.05;
    rig.add(back);
    const cover=board('cover-pivot',D/2);rig.add(cover);
    const print=new THREE.Mesh(new THREE.PlaneGeometry(W,H),ink);print.name='cover-typography';print.position.set(W/2,0,.025);cover.add(print);
    const rule=new THREE.Mesh(new THREE.CylinderGeometry(.0018,.0018,W*.14,8),gold);rule.rotation.z=Math.PI/2;rule.position.set(W/2,H/2-H*284/310,.026);cover.add(rule);
    const lining=new THREE.Mesh(new THREE.PlaneGeometry(W-.065,H-.04),blank);lining.name='front-endpaper';lining.position.set(W/2,0,-.021);lining.rotation.y=Math.PI;cover.add(lining);
    const endInk=new THREE.MeshStandardMaterial({name:'endpaper-typography',map:endpaperPrint(),transparent:true,alphaTest:.04,depthWrite:false,roughness:.9});
    const endLabel=new THREE.Mesh(new THREE.PlaneGeometry(.50,.75),endInk);endLabel.position.set(W/2,0,-.023);endLabel.rotation.y=Math.PI;cover.add(endLabel);
    const rearLining=new THREE.Mesh(new THREE.PlaneGeometry(W-.065,H-.04),blank);rearLining.position.set(W/2,0,.022);back.add(rearLining);
    const spine=new THREE.Mesh(new THREE.CylinderGeometry(D/2,D/2,H-.012,48,1,true,Math.PI,Math.PI),binding);spine.name='rounded-spine';rig.add(spine);
    const boundary=u=>H/2-H*(120/310+.025*Math.sin(u*Math.PI));
    const spineIvory=new THREE.Mesh(spinePatch(D/2+.002,Math.PI,Math.PI*2,boundary,-H/2),ivory);spineIvory.name='spine-ivory';rig.add(spineIvory);
    const spineGoldPoints=Array.from({length:65},(_,i)=>{const u=i/64,theta=Math.PI+u*Math.PI;return new THREE.Vector3((D/2+.005)*Math.sin(theta),boundary(u),(D/2+.005)*Math.cos(theta));});
    const spineGold=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spineGoldPoints),64,.0035,8,false),gold);spineGold.name='spine-gold-curve';rig.add(spineGold);
    const spineInk=new THREE.MeshStandardMaterial({name:'spine-ink',map:spinePrint(),transparent:true,alphaTest:.04,depthWrite:false,roughness:.78});
    const label=new THREE.Mesh(spinePatch(D/2+.004,Math.PI*1.5-.40,Math.PI*1.5+.40,H*.10,-H*.36),spineInk);label.name='spine-typography';rig.add(label);
    function stack(name,parent,z,depth) {
        const mesh=new THREE.Mesh(new THREE.BoxGeometry(PW,PH,1),[edge,edge,topEdge,topEdge,blank,blank]);mesh.name=name;mesh.position.set(PW/2+.035,0,z);mesh.scale.z=depth;parent.add(mesh);return mesh;
    }
    stack('right-stack',rig,-.075,.135);
    stack('left-stack',cover,-.11,.135);
    for(const side of [-1,1]){
        const band=new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,.29,16),gold);band.name=side>0?'headband-top':'headband-bottom';band.rotation.x=Math.PI/2;band.position.set(.04,side*(PH/2-.012),0);rig.add(band);
    }
    const right=new THREE.Mesh(pageGeometry(),pageMaterials.guide);right.name='page-right';right.position.set(.035,0,.135);rig.add(right);
    const recto=new THREE.Mesh(pageGeometry(),pageMaterials.title);recto.name='leaf-recto';recto.position.set(.035,0,.142);rig.add(recto);
    const verso=new THREE.Mesh(pageGeometry(true),pageMaterials.letter);verso.name='leaf-verso';verso.position.copy(recto.position);rig.add(verso);
    model.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true;}});
    rig.position.x=-W/2;
    return model;
}

export async function exportApprovedBook(sourceDigest) {
    await Promise.all(['400 80px "Cormorant Garamond"','italic 400 80px "Cormorant Garamond"','400 20px "IBM Plex Mono"'].map(font=>document.fonts.load(font)));
    const model=createApprovedBook();model.userData.sourceDigest=sourceDigest;
    const binary=await new GLTFExporter().parseAsync(model,{binary:true,onlyVisible:false,trs:true,maxTextureSize:4096});
    const base64=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob([binary]));});
    return {base64,bytes:binary.byteLength,nodes:(()=>{let count=0;model.traverse(()=>count++);return count;})(),bounds:model.userData.editorialBounds};
}
