import * as THREE from 'three';
import {mix,smooth} from './cinematics.js';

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
    const face=patch(group,left?'left-guard':'page-right',left?materials.illustratedGuard:materials.guide,32,6,left);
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
    return open=>{
        for(const mesh of sections)mesh.morphTargetInfluences[0]=open;
    };
}

// Integrate tangents at constant arc length across each horizontal paper
// strip. The free corner lags the sewn edge. Opposite faces share a neutral
// axis and a finite thickness even when the sheet is exactly edge-on.
function leaf(group,materials) {
    const n=36,m=12;
    const recto=patch(group,'leaf-recto',materials.title,n,m);
    const verso=patch(group,'leaf-verso',materials.letter,n,m,true);
    const cut=patch(group,'leaf-edge',materials.fore,1,m);
    // Reuse the sewn strip and both faces throughout the turn.
    const stride=n+1,points=new Float64Array(stride*(m+1)*4);
    const slopes=Array.from({length:stride},(_,i)=>Math.min(.999,
        (shoulder(i/n)-shoulder(Math.max(0,i-1)/n))*n/width));
    const bend=new Float64Array(stride);
    const vertex=[0,0,0,0,0];
    function point(i,j,side,u,v) {
        const k=(j*stride+i)*4;
        vertex[0]=points[k]-.0015*side*points[k+2];
        vertex[1]=(.5-j/m)*height;
        vertex[2]=points[k+1]+.0015*side*points[k+3];
        vertex[3]=u;vertex[4]=v;
        return vertex;
    }
    const front=(u,v,i,j)=>point(i,j,1,u,v);
    const back=(u,v,i,j)=>point(i,j,-1,1-u,v);
    const edge=(u,v,i,j)=>point(n,j,1-2*u,u,v);
    return (turn,open)=>{
        const wave=sin(PI*turn),tilt=cos(PI*turn),strength=tilt*(1-smooth(.12,.72,wave));
        for(let i=0;i<=n;i++)bend[i]=Math.asin(slopes[i]*open)*strength;
        let k=0;
        for(let j=0;j<=m;j++){
            let x=.001*tilt,z=(shoulder(0)+.001)*open;
            for(let i=0;i<=n;i++){
                const u=i/n,angle=PI*turn+wave*(1.08*(.52-u)+.41*(.5-j/m)*u)+bend[i];
                const a=sin(angle),b=cos(angle);
                if(i){x+=b*width/n;z+=a*width/n;}
                points[k++]=x;points[k++]=z;points[k++]=a;points[k++]=b;
            }
        }
        recto(front);verso(back);cut(edge);
    };
}

export function makeBook(materials) {
    const model=new THREE.Group(),front=new THREE.Group(),back=new THREE.Group();
    model.name='InstitutionalBook';
    model.userData.dimensions={pageWidth:width,board,thickness};
    model.add(front,back);
    cover(front,1,materials['front-albedo'],materials.guard,materials['back-albedo']);
    cover(back,-1,materials['back-albedo'],materials.guard,materials['back-albedo']);
    const spine=binding(model,materials),left=stack(front,1,materials),right=stack(back,-1,materials);
    const turn=leaf(model,materials);
    let lastCover,lastLeaf,leafInit=false;
    function update(state) {
        if(lastCover===state.cover && lastLeaf===state.leaf)return;
        const angle=PI*state.cover, open=sin(angle/2);
        if(lastCover!==state.cover) {
            front.rotation.y=-angle;
            spine(angle);
            left(open);
            right(open);
        }
        if(state.cover>0||!leafInit){
            turn(state.leaf,open);
            leafInit=true;
        }
        lastCover=state.cover;
        lastLeaf=state.leaf;
    }
    return {model,update};
}
