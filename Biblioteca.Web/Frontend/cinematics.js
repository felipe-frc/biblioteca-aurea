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
    const leaf=smooth(.491,.703,p);
    const approach=smooth(.345,.726,p);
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
