import {STAR_ATLAS} from './star-atlas.js';
// Masks and star cells are derived from the approved ZIP assets; original artwork is never rewritten.
export const CATEGORY_TONES = Object.freeze({
    romance: { ink: '#aa2837', board: '#a02530' },
    fantasia: { ink: '#642642', board: '#421027' },
    ficcao: { ink: '#8b6245', board: '#795840' },
    aventura: { ink: '#657151', board: '#d8c7ae' },
    classicos: { ink: '#94702f', board: '#d9cba8' },
    infantojuvenil: { ink: '#20546b', board: '#16374c' },
    'terror-suspense': { ink: '#722737', board: '#421b22' }
});



// Optical path in the varnish varies along the ridge. Sample RGB wavelengths
// once, then move the interference bands with incidence and viewing angle.
export function reflectFoil(volume){
    const film=volume.querySelector('.front .aurora');
    const c=film.getContext('2d');
    const stops=Array.from({length:97},(_,i)=>{
        const u=i/96,thickness=185+550*u;
        const rgb=[650,535,455].map(w=>Math.round(178+77*Math.cos(4*Math.PI*1.46*thickness/w)));
        return 'rgb('+rgb.join(',')+')';
    });
    // The spectrum and highlight are painted once on an oversized strip.
    // A shear preserves the moving incidence without rebuilding 97 stops.
    const strip=document.createElement('canvas');
    strip.width=1700;strip.height=1100;
    const paint=strip.getContext('2d');
    const gradient=paint.createLinearGradient(570,10,980,620);
    stops.forEach((color,i)=>gradient.addColorStop(i/96,color));
    paint.fillStyle=gradient;paint.fillRect(0,0,strip.width,strip.height);
    const streak=paint.createLinearGradient(710,200,860,380);
    for(const [at,color] of [[0,'#fff0'],[.45,'#fff2'],[.49,'#fff9'],[.52,'#fff3'],[1,'#fff0']])streak.addColorStop(at,color);
    paint.fillStyle=streak;paint.fillRect(0,0,strip.width,strip.height);
    let x=0,y=0,lastShift,lastY;
    function reflect(pointerX,pointerY,cos=1){
        if(pointerX!==undefined){x=pointerX;y=pointerY;}
        const incidence=Math.min(1,cos/Math.hypot(1,x*.68,y*.5));
        const shift=210*x+118*y+540*(1-Math.sqrt(1-(1-incidence*incidence)/2.1316));
        if(lastY===y&&Math.abs(lastShift-shift)<.25)return;
        lastShift=shift;lastY=y;
        c.setTransform(1,0,.09*y,1,shift-520,-100);
        c.drawImage(strip,0,0);
    }
    reflect();
    return reflect;
}

function stars(side) {
    const cells=STAR_ATLAS.faces[side];
    return '<div class="stars" aria-hidden="true">'+cells.map(cell=>{
        const i=cell.index;
        const timing=[(3.11+(i*1.618%5.7)).toFixed(3)+'s',(-i*.873-(side==='back'?1.17:0)).toFixed(3)+'s',(.22+(i*.137%.4)).toFixed(3)];
        const box=[cell.left/cell.faceWidth*100,cell.top/cell.faceHeight*100,cell.width/cell.faceWidth*100,cell.height/cell.faceHeight*100,STAR_ATLAS.width/cell.width*100,STAR_ATLAS.height/cell.height*100,cell.x/(STAR_ATLAS.width-cell.width)*100,cell.y/(STAR_ATLAS.height-cell.height)*100];
        return `<span class="star-flare" data-star-time="${timing[0]}" data-star-delay="${timing[1]}" data-star-low="${timing[2]}" data-star-sprite="${box.join(',')}"></span>`;
    }).join('')+'</div>';
}

export function enhanceCategoryFace(key, side, markup) {

    if (key === 'aventura' && side==='front') return markup+'<canvas class="aurora" width="614" height="880" aria-hidden="true"></canvas>';
    if (key === 'classicos' && ['front', 'back', 'spine'].includes(side)) return markup + '<div class="gold-flow" aria-hidden="true"></div>';
    if (key === 'infantojuvenil' && STAR_ATLAS.faces[side]) {
        return markup + stars(side);
    }
    return markup;
}
