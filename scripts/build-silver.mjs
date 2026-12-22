import * as THREE from 'three';
import {mix} from '../Biblioteca.Web/Frontend/cinematics.js';
import {gzipSync} from 'node:zlib';
import {writeFile} from 'node:fs/promises';

const W=1.94,H=2.89,D=.178,board=.038;
const width=W-.078,height=H-.14,thickness=D-board;
const {sin,cos,PI,exp}=Math;

// Row zero is always the top of a photograph. Winding is selected separately
// so the back, the spine and the reverse side of the leaf read left to right.
function patch(parent,name,material,n,m,reverse=false) {
    const geometry=new THREE.PlaneGeometry(1,1,n,m);
    const {position,uv}=geometry.attributes;
    if(reverse) {
        const index=geometry.index.array;
        for(let i=0;i<index.length;i+=3) [index[i],index[i+1]]=[index[i+1],index[i]];
    }
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    let uvReady=false;
    return shape=>{
        let i=0;
        for(let row=0;row<=m;row++) for(let col=0;col<=n;col++,i++) {
            const u=col/n,v=row/m;
            const [x,y,z,s=u,t=v]=shape(u,v,col,row);
            position.setXYZ(i,x,y,z);
            if(!uvReady)uv.setXY(i,s,t);
        }
        if(!uvReady){uv.needsUpdate=true;uvReady=true;}
        position.needsUpdate=true;
        geometry.computeVertexNormals();
        geometry.computeBoundingSphere();
    };
}

function cover(group,sign,art,guard,lining) {
    const front=sign===1, side=front?'front':'back';
    // Sweep a rolled lip around the entire board. The thin groove at the
    // hinge is recessed into the cloth, including along the head and tail.
    const groove=x=>.012*exp(-(((x-.043)/.014)**2));
    const lip=.013;
    function skin(u,v,inset,depth) {
        const x=mix(inset,W-inset,u),y=(.5-v)*(H-2*inset);
        const corner=Math.max(0,Math.abs(y)-(H/2-.029));
        const cut=.029-Math.sqrt(Math.max(0,.029**2-corner**2));
        return [x-cut*u**10,y,sign*(D-depth-groove(x)*(1-depth/board)),front?x/W:1-x/W,.5-y/H];
    }
    patch(group,side+'-surface',art,48,16,!front)((u,v)=>skin(u,v,lip,0));
    for(const [edge,uv] of Object.entries({
        head:u=>[u,0],tail:u=>[1-u,1],fore:u=>[1,u],joint:u=>[0,1-u]
    })) {
        const rim=edge==='head'?lining:art;
        patch(group,side+'-'+edge,rim,32,6,!front)((u,v)=>{
            const a=PI*v;
            const [s,t]=uv(u);
            const point=skin(s,t,lip*(1-sin(a)),board*(1-cos(a))*.5);
            if(edge==='head') {
                point[3]=.06+.24*u;
                point[4]=.291+.021*v;
            }
            return point;
        });
    }
    patch(group,side+'-turn-in',lining,16,6,front)((u,v)=>{
        const [x,y,z]=skin(u,v,lip,board);
        return [x,y,z,.068+.17*u,.26+.105*v];
    });
    patch(group,side+'-pastedown',guard,1,1,front)((u,v)=>
        [mix(.028,W-.06,u),(.5-v)*(H-.116),sign*(thickness-.001),front?1-u:u,v]);
}

// Both boards pivot on the sewing line. In the bisecting frame the spine
// widens into the turn-ins as it flattens. The same curve drives the cloth,
// rolled ends and the woven headbands, without detached cylinders.
function binding(group,materials) {
    const saddle=new THREE.Group();
    saddle.name='binding';
    group.add(saddle);
    const skin=patch(saddle,'rounded-spine',materials['spine-albedo'],24,6);
    const lining=patch(saddle,'spine-lining',materials.folds,16,2,true);
    const trims=[-1,1].map(end=>({
        end,cap:patch(saddle,'headcap',materials.gold,24,6,end<0),
        band:patch(saddle,'sewn-band',materials.folds,24,4,end<0)
    }));
    return angle=>{
        const a=angle/2,s=sin(a),c=cos(a);
        saddle.rotation.y=-a;
        const overlap=.208*s;
        const reach=(D+.001)*c+overlap*s;
        const offset=overlap*c-(D+.001)*s;
        const arc=(u,depth)=>{
            const t=(u-.5)*PI;
            return [offset-(.118-.096*s-depth)*cos(t), (reach-depth)*sin(t)];
        };
        function surface(u,v,depth) {
            const [x,z]=arc(u,depth);
            return [x,(.5-v)*H,z,u,v];
        }
        skin((u,v)=>surface(u,v,0));
        lining((u,v)=>surface(u,v,.032));
        for(const {end,cap,band} of trims) {
            cap((u,v)=>{
                const [x,z]=arc(u,.032*v);
                return [x,end*(H/2+.005*sin(PI*v)),z];
            });
            band((u,v)=>{
                const [x,z]=arc(u,.032);
                const stitch=.006*sin(PI*v)+.002*cos(44*PI*u);
                const rise=.014+.026*c+stitch;
                return [mix(x,.054*c-.08*s,v),end*(height/2+rise),mix(z,.135*sin((u-.5)*PI)*c,v),u,v];
            });
        }
    };
}

function shoulder(u) {
    return .129*(1-exp(-10*u))*exp(-3.8*u)-.057*exp(-16*u)-.014*u;
}
function stack(group,sign,materials) {
    const left=sign===1;
    const start=group.children.length;
    const face=patch(group,left?'left-guard':'page-right',left?materials.illustratedGuard:materials.guide,48,6,left);
    const edge=patch(group,left?'left-stack':'right-stack',materials.fore,6,36,left);
    const seam=patch(group,'sewing',materials.gutter,4,6,left);
    const ends=[-1,1].map(end=>[end,patch(group,end>0?'head':'tail',end>0?materials.head:materials.tail,18,36,left)]);
    function shape(open) {
        function layer(u,v,t) {
            const peak=shoulder(u)*open;
            const ruffle=(.002*sin(71*t)+.0013*sin(263*t)+.001*sin(137*t+5*v))*sin(PI*t);
            const x=.001+width*u+u**6*(ruffle+.023*open*t-.008*sin(PI*t));
            // Fan the signatures out under the printed leaf when laid flat.
            const y=(.5-v)*(height+ruffle+.032*open*t);
            const z=sign*(mix(.006-peak,thickness-.0015,t));
            return [x,y,z];
        }
        face((u,v)=>[...layer(u,v,0),left?1-u:u,v]);
        seam((u,v)=>[...layer(0,v,u),left?u:1-u,v]);
        edge((v,t)=>[...layer(1,v,t),v,.5-sign*t*.5]);
        for(const [end,draw] of ends) draw((u,t)=>[...layer(u,end===1?0:1,t),u,.5-sign*t*.5]);
    }

    // The signatures fan linearly. Bake the two endpoints once, then let the
    // GPU interpolate the positions and normals for both light and depth passes.
    const sections=group.children.slice(start);
    shape(1);
    for(const {geometry} of sections) {
        for(const key of ['position','normal'])geometry.morphAttributes[key]=[geometry.attributes[key].clone()];
    }
    shape(0);
    for(const mesh of sections)mesh.updateMorphTargets();

}


// Static boards, cuts and sewing. Store the deforming spine in its local
// bisector frame so that rotation stays exact between sampled sections.
const materials=new Proxy({},{get:(_,name)=>({name})});
const model=new THREE.Group(),front=new THREE.Group(),back=new THREE.Group();
model.add(front,back);
cover(front,1,materials['front-albedo'],materials.guard,materials['back-albedo']);
cover(back,-1,materials['back-albedo'],materials.guard,materials['back-albedo']);
const spine=binding(model,materials);
stack(front,1,materials);
stack(back,-1,materials);
const parts=[],blocks=[];
let bytes=0;
function pack(array){
    const view=Buffer.from(array.buffer,array.byteOffset,array.byteLength);
    const span=[bytes,array.length];
    blocks.push(Buffer.from(view));
    bytes+=view.length;
    if(bytes%4){blocks.push(Buffer.alloc(2));bytes+=2;}
    return span;
}
const pose=attributes=>[pack(attributes.position.array),pack(attributes.normal.array)];
const steps=12;
for(const [joint,group] of model.children.entries()){
    for(const {geometry:g,name,material} of group.children){
        const {widthSegments,heightSegments}=g.parameters;
        const part={joint,name,material:material.name,widthSegments,heightSegments,
            index:pack(g.index.array),uv:pack(g.attributes.uv.array),poses:[]};
        if(joint===2){
            for(let i=0;i<=steps;i++){
                spine(PI*i/steps);
                part.poses.push(pose(g.attributes));
            }
        }else{
            part.poses.push(pose(g.attributes));
            if(g.morphAttributes.position)part.poses.push(['position','normal'].map(k=>pack(g.morphAttributes[k][0].array)));
        }
        parts.push(part);
    }
}
const dimensions={pageWidth:width,pageHeight:height,board,thickness,coverWidth:W,coverHeight:H,depth:D};
const header=Buffer.from(JSON.stringify({parts,dimensions,steps,shoulder:Array.from({length:49},(_,i)=>shoulder(i/48))}));
const prefix=Buffer.alloc(4+Math.ceil(header.length/4)*4);
prefix.writeUInt32LE(header.length);
header.copy(prefix,4);
const rig=gzipSync(Buffer.concat([prefix,...blocks]),{level:9});
// RFC 1952 OS 255 avoids host-specific metadata in this build artifact.
rig[9]=255;
await writeFile('Biblioteca.Web/wwwroot/assets/home/institutional/silver/rig.bin',rig);
console.log('Silver:',parts.length,'peças,',bytes,'bytes de atributos,',rig.length,'bytes em trânsito');
