import {loadImage} from './assets.js';

export const environments={
    romance:{lettering:'#fff0c9',light:true},
    fantasia:{lettering:'#fae0a0'},
    ficcao:{lettering:'#fff3d6'},
    aventura:{lettering:'#1e422e',light:true},
    classicos:{lettering:'#6d4b11',light:true},
    infantojuvenil:{lettering:'#ffe296'},
    'terror-suspense':{lettering:'#f2c974'}
};

// Keep full-resolution raster artwork decoded across repeated 3D reveals.
// SVG text, masks and foil overlays remain separate DOM layers.
export async function prepareRaster(image,url,priority='auto',signal){
    const canvas=document.createElement('canvas');
    const context=canvas.getContext('bitmaprenderer');
    if(context&&window.createImageBitmap){
        try{
            const bitmap=await loadImage(url,{priority,signal});
            if(signal?.aborted){bitmap.close?.();return;}
            canvas.width=bitmap.width;
            canvas.height=bitmap.height;
            context.transferFromImageBitmap(bitmap);
            canvas.className='genre-raster';
            image.replaceWith(canvas);
            return;
        }catch(error){
            if(error.name!=='InvalidStateError'&&error.name!=='NotSupportedError')throw error;
        }
    }
    image.src=url;
    await image.decode();
    delete image.dataset.source;
}

// The shelf is mounted on approach. Decode the scenes there, outside the first paint.
export function createAtmosphere(section,reduced,signal){
    const layer=document.createElement('div');
    layer.className='genre-atmosphere';
    layer.setAttribute('aria-hidden','true');
    section.prepend(layer);
    const scenes=new Map();
    const queue=Object.keys(environments);
    function ensureScene(key,high=false){
        if(scenes.has(key))return scenes.get(key);
        const image=new Image();
        image.decoding='async';
        image.fetchPriority=high?'high':'low';
        const url='/assets/home/categories/backgrounds/'+key+'.webp?v='+__CATEGORY_VERSION__;
        const frame=document.createElement('div');
        frame.dataset.scene=key;
        image.alt='';
        frame.append(image);
        layer.append(frame);
        const entry={frame,ready:prepareRaster(image,url,image.fetchPriority,signal).catch(error=>{
            if(error.name!=='AbortError')console.error(error);
            return false;
        })};
        scenes.set(key,entry);
        return entry;
    }
    // Warm backgrounds with bounded concurrency (2 at a time) so decoding never saturates CPU.
    let activeLoads=0;
    function pumpBg(){
        while(activeLoads<2&&queue.length){
            const nextKey=queue.shift();
            if(scenes.has(nextKey))continue;
            activeLoads++;
            ensureScene(nextKey,false).ready.finally(()=>{activeLoads--;pumpBg();});
        }
    }
    pumpBg();

    let requested,transition,current,previous;
    signal?.addEventListener('abort',()=>{
        transition?.cancel();
        layer.remove();
    },{once:true});
    return async key=>{
        if(requested===key)return;
        requested=key;
        if(!key){
            layer.classList.remove('visible');
            return;
        }
        const {frame,ready}=ensureScene(key,true);
        if(await ready===false||requested!==key)return;
        const visible=layer.classList.contains('visible');
        layer.classList.add('visible');
        if(current===frame)return;
        if(transition){
            const progress=transition.effect.getComputedTiming().progress??1;
            transition.cancel();
            transition=null;
            if(progress<.5){
                current.style.opacity='0';
                current=previous;
            }else previous.style.opacity='0';
            previous=null;
            if(current===frame)return;
        }
        previous=current;
        current=frame;
        frame.style.zIndex='1';
        frame.style.opacity='1';
        if(!previous)return;
        previous.style.zIndex='0';
        if(!visible||reduced.matches){
            previous.style.opacity='0';
            previous=null;
            return;
        }
        const fade=frame.animate([{opacity:0},{opacity:1}],{duration:500,easing:'ease-in-out'});
        transition=fade;
        fade.onfinish=()=>{
            if(transition!==fade)return;
            previous.style.opacity='0';
            previous=null;
            transition=null;
        };
    };
}
