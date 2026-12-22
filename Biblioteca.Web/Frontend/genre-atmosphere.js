import {loadImage,prepareImages} from './assets.js';

export const environments={
    romance:{lettering:'#fff0c9',light:true},
    fantasia:{lettering:'#fae0a0'},
    ficcao:{lettering:'#fff3d6'},
    aventura:{lettering:'#1e422e',light:true},
    classicos:{lettering:'#6d4b11',light:true},
    infantojuvenil:{lettering:'#ffe296'},
    'terror-suspense':{lettering:'#f2c974'}
};

// Keep the approved full-resolution face surfaces. Atmosphere fades use CPU
// backing to avoid GPU readback when first composited behind the 3D shelf.
export async function prepareRaster(image,url,priority='auto',signal,software=false){
    const canvas=document.createElement('canvas');
    const context=software?canvas.getContext('2d',{willReadFrequently:true}):canvas.getContext('bitmaprenderer');
    if(context&&window.createImageBitmap){
        try{
            const bitmap=await loadImage(url,{priority,signal});
            if(signal?.aborted){bitmap.close?.();return;}
            canvas.width=bitmap.width;
            canvas.height=bitmap.height;
            if(software){context.drawImage(bitmap,0,0);bitmap.close();}
            else context.transferFromImageBitmap(bitmap);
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

// Frames stay in source order. The mixer uses normalized contributions.
// Source-over alpha = weight / sum(weights below and including this one).
// That makes interrupted dissolves reversible even when the target is below
// several partially visible frames. Unoccupied weight belongs to the page.
export function createAtmosphere(section,signal){
    const layer=document.createElement('div');
    layer.className='genre-atmosphere';
    layer.setAttribute('aria-hidden','true');
    const frames=Object.keys(environments).map(key=>{
        const frame=document.createElement('div');
        frame.dataset.scene=key;
        const image=new Image();
        image.alt='';
        frame.append(image);
        layer.append(frame);
        return {key,frame,image,alpha:0};
    });
    section.prepend(layer);
    signal.addEventListener('abort',()=>{
        for(const canvas of layer.querySelectorAll('canvas'))canvas.width=0;
        layer.remove();
    },{once:true});
    return {
        prepare:()=>prepareImages(frames,({key,image})=>prepareRaster(image,
            '/assets/home/categories/backgrounds/'+key+'.webp?v='+__CATEGORY_VERSION__,'low',signal,true),signal),
        paint(poses){
            let total=1;
            for(const p of poses)total-=p.open;
            total=Math.max(0,total);
            for(const [i,item] of frames.entries()){
                const weight=poses[i].open;
                total+=weight;
                const alpha=weight?Math.min(1,weight/total):0;
                if(alpha!==item.alpha){
                    item.alpha=alpha;
                    item.frame.style.opacity=alpha;
                }
            }
        }
    };
}
