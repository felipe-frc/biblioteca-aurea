import * as T from 'three';
import {smooth} from './cinematics.js';

// Integrate one neutral axis per strip. The two pigmented sides share its
// tangent and arc length. Only three dynamic vertex buffers change per turn.
function sheet(model,materials,{pageWidth:w,pageHeight:h},profile){
    const n=profile.length-1,rows=12;
    function strip(name,material,columns,reverse=false){
        const g=new T.PlaneGeometry(1,1,columns,rows);
        const {position,normal,uv}=g.attributes;
        for(let i=0;i<uv.count;i++)uv.setXY(i,reverse?1-uv.getX(i):uv.getX(i),1-uv.getY(i));
        if(reverse){
            const a=g.index.array;
            for(let i=0;i<a.length;i+=3)[a[i],a[i+1]]=[a[i+1],a[i]];
        }
        const mesh=new T.Mesh(g,material);
        mesh.name=name;
        mesh.castShadow=mesh.receiveShadow=true;
        mesh.frustumCulled=false;
        position.setUsage(T.DynamicDrawUsage);
        normal.setUsage(T.DynamicDrawUsage);
        model.add(mesh);
        return g.attributes;
    }
    const front=strip('leaf-recto',materials.title,n);
    const back=strip('leaf-verso',materials.letter,n,true);
    const cut=strip('leaf-edge',materials.fore,1);
    const angles=new Float32Array(n+1);
    const step=w/n;
    return (turn,open)=>{
        const wave=Math.sin(Math.PI*turn),tilt=Math.cos(Math.PI*turn);
        const strength=tilt*(1-smooth(.12,.72,wave));
        for(let i=1;i<=n;i++)angles[i]=strength*Math.asin((profile[i]-profile[i-1])*open/step);
        angles[0]=angles[1];
        let k=0;
        for(let row=0;row<=rows;row++){
            const v=.5-row/rows,y=h*v;
            let x=.001*tilt,z=(profile[0]+.001)*open;
            for(let i=0;i<=n;i++,k++){
                const u=i/n,a=Math.PI*turn+wave*(1.08*(.52-u)+.41*v*u)+angles[i];
                const dx=Math.cos(a),dz=Math.sin(a);
                if(i){x+=dx*step;z+=dz*step;}
                front.position.setXYZ(k,x-.0015*dz,y,z+.0015*dx);
                back.position.setXYZ(k,x+.0015*dz,y,z-.0015*dx);
                front.normal.setXYZ(k,-dz,0,dx);
                back.normal.setXYZ(k,dz,0,-dx);
                if(i===n){
                    cut.position.copyAt(row*2,front.position,k);
                    cut.position.copyAt(row*2+1,back.position,k);
                    cut.normal.setXYZ(row*2,dx,0,dz).setXYZ(row*2+1,dx,0,dz);
                }
            }
        }
        for(const side of [front,back,cut])side.position.needsUpdate=side.normal.needsUpdate=true;
    };
}

export function makeBook(materials,buffer){
    const length=new DataView(buffer).getUint32(0,true);
    const {parts,dimensions,steps,shoulder}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)));
    const base=4+4*Math.ceil(length/4);
    const floats=([offset,count])=>new Float32Array(buffer,base+offset,count);
    const model=new T.Group(),joints=[new T.Group(),new T.Group(),new T.Group()];
    const fans=[],curves=[];
    model.name='InstitutionalBook';
    model.userData.dimensions=dimensions;
    joints[2].name='binding';
    model.add(...joints);
    for(const part of parts){
        const {index,poses,joint,widthSegments,heightSegments}=part;
        const g=new T.BufferGeometry();
        g.parameters={widthSegments,heightSegments};
        g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,base+index[0],index[1]),1));
        g.setAttribute('uv',new T.BufferAttribute(floats(part.uv),2));
        for(const [axis,name] of ['position','normal'].entries()){
            const keys=poses.map(p=>floats(p[axis]));
            const attr=new T.BufferAttribute(joint===2?keys[0].slice():keys[0],3);
            g.setAttribute(name,attr);
            if(joint===2)curves.push({attr:attr.setUsage(T.DynamicDrawUsage),keys});
            else if(keys.length===2)g.morphAttributes[name]=[new T.BufferAttribute(keys[1],3)];
        }
        const mesh=new T.Mesh(g,materials[part.material]);
        mesh.name=part.name;
        mesh.castShadow=mesh.receiveShadow=true;
        if(joint===2)mesh.frustumCulled=false;
        else if(poses.length===2)fans.push(mesh);
        joints[joint].add(mesh);
    }
    const turn=sheet(model,materials,dimensions,shoulder);
    let last;
    function update({cover,leaf}){
        const angle=Math.PI*cover,open=Math.sin(angle*.5);
        if(last!==cover){
            joints[0].rotation.y=-angle;
            joints[2].rotation.y=-angle*.5;
            const key=Math.min(steps-1,Math.floor(cover*steps)),t=cover*steps-key;
            for(const {attr,keys} of curves){
                const a=keys[key],b=keys[key+1],dst=attr.array;
                for(let i=0;i<a.length;i++)dst[i]=a[i]+(b[i]-a[i])*t;
                attr.needsUpdate=true;
            }
            for(const mesh of fans)mesh.morphTargetInfluences[0]=open;
            last=cover;
        }
        turn(leaf,open);
    }
    return {model,update};
}
