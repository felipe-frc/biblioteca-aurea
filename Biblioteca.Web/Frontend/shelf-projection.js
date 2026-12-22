// CSS perspective projects each corner as a*x+b. Invert the four
// half-planes to pack the next book against the previous silhouette.
export const SIZE={width:307,height:440,depth:68,gap:18,perspective:1800,scene:1160,pull:190};
const origin=SIZE.scene/2;
export function project(poses){
    for(const p of poses){
        p.angle=90*(1-p.open);
        p.z=SIZE.pull*p.open;
        let i=0;
        const rad=p.angle*Math.PI/180,s=Math.sin(rad),c=Math.cos(rad);
        for(const x of [-SIZE.width/2,SIZE.width/2]){
            for(const z of [-SIZE.depth/2,SIZE.depth/2]){
                const k=SIZE.perspective/(SIZE.perspective-p.z+x*s-z*c);
                p.a[i]=k;
                p.b[i++]=origin+(x*c+z*s-origin)*k;
            }
        }
    }
    // Seek a common left margin with equal space after the last silhouette.
    let margin=0;
    for(let pass=0;pass<5;pass++){
        let left=margin;
        for(const p of poses){
            const {a,b}=p;
            let center=-Infinity,right=-Infinity;
            for(let i=0;i<4;i++)center=Math.max(center,(left-b[i])/a[i]);
            for(let i=0;i<4;i++)right=Math.max(right,center*a[i]+b[i]);
            p.left=left;
            p.right=right;
            p.x=center-SIZE.width/2;
            p.face=((a[1]+a[3])*center+b[1]+b[3])/2;
            left=right+SIZE.gap;
        }
        const delta=(SIZE.scene-left+SIZE.gap-margin)/2;
        if(Math.abs(delta)<.01)break;
        margin+=delta;
    }
}
export function pose(){
    return {open:0,from:0,a:new Float64Array(4),b:new Float64Array(4)};
}
