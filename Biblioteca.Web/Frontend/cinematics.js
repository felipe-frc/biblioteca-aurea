export const mix = (a,b,t) => a+(b-a)*t;
export function smooth(a,b,x) {
    const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
    return t*t*(3-2*t);
}

// Keep the turn continuous through the back and the fore-edge. Both halves
// share the same frame of reference, including when scrolling backwards.
export function sampleStory(p) {
    const turn=smooth(.018,.355,p);
    const cover=smooth(.325,.612,p);
    const leaf=smooth(.485,.703,p);
    const approach=smooth(.345,.704,p);
    return {
        turn,cover,leaf,approach,
        yaw:mix(.48,Math.PI*2+.57,turn)-.57*approach-.32*Math.sin(cover*Math.PI),
        pitch:.425*(1-approach)+.19*Math.sin(turn*Math.PI)-.175*Math.sin(leaf*Math.PI),
        roll:(-.078+.18*Math.sin(turn*2*Math.PI))*(1-approach),
        drop:Math.sin(Math.PI*turn)*.048,
        ui:1-smooth(.25,.38,p),
        phase:p>=.704?'reading':leaf?'leaf':cover?'opening':turn?'rotation':'hero'
    };
}

// Exact critically damped step for a fixed scroll target. Carry velocity
// through reversals and bound the distance a late frame can travel.
export class StoryMotion {
    reset(position){
        this.speed=0;
        return this.position=position;
    }
    advance(target,dt){
        const error=this.position-target;
        if(Math.abs(error)<.00008&&Math.abs(this.speed)<.002)return this.reset(target);
        const spring=14,decay=Math.exp(-spring*dt);
        const slope=this.speed+spring*error;
        this.speed=Math.max(-1.32,Math.min(1.32,(this.speed-spring*slope*dt)*decay));
        const next=target+(error+slope*dt)*decay;
        const maxStep=Math.min(.026,dt*1.32);
        const step=Math.max(-maxStep,Math.min(maxStep,next-this.position));
        this.position=Math.min(1,Math.max(0,this.position+step));
        return this.position;
    }
}
