export const clamp = (v, lo=0, hi=1) => Math.min(hi, Math.max(lo,v));
export const mix = (a,b,t) => a+(b-a)*t;
export const smooth = (a,b,v) => {const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const damp = (a,b,s,dt) => mix(a,b,1-Math.exp(-s*dt));
// One reversible timeline: the two sides of the leaf keep their own print.
export function sampleStory(p) {
    const turn=smooth(.09,.40,p), cover=smooth(.27,.60,p), leaf=smooth(.43,.70,p);
    const approach=smooth(.29,.75,p),exit=smooth(.88,1,p);
    return {turn,cover,leaf,approach,exit,
        title:1-smooth(.29,.64,p),interface:1-smooth(.08,.30,p),environment:smooth(.32,.75,p),
        yaw:mix(.31,.94,turn)*(1-cover),pitch:mix(.34,0,approach),roll:mix(-.055,0,approach),
        y:-Math.sin(turn*Math.PI)*.08,
        phase:exit>0?'exit':p>=.70?'reading':leaf>0?'leaf':cover>0?'opening':turn>0?'rotation':'hero'};
}
