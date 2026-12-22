// Components own their own short-lived preparation work. Fetch priorities
// and the device budget are shared, pending promises and textures are not.
const memory=navigator.deviceMemory??4;
const cores=navigator.hardwareConcurrency??4;
export const imageConcurrency=Math.min(memory<=4?2:4,Math.ceil(cores/2));
export function density(renderer,width,height,ceiling=2){
    const cap=renderer.capabilities.maxTextureSize;
    const pixels=memory<=4||cores<=4?3200000:6200000;
    return Math.min(devicePixelRatio,ceiling,cap/width,cap/height,Math.max(1,Math.sqrt(pixels/(width*height))));
}

export async function prepareImages(items,prepare,signal){
    let next=0;
    async function consume(){
        while(!signal.aborted&&next<items.length)await prepare(items[next++]);
    }
    await Promise.all(Array.from({length:Math.min(items.length,imageConcurrency)},consume));
}

export async function loadImage(url,{signal,priority='auto',flipY=false,height}={}){
    if(signal?.aborted)throw new DOMException('Componente encerrado','AbortError');
    if(!globalThis.createImageBitmap){
        const image=new Image();image.fetchPriority=priority;
        await new Promise((resolve,reject)=>{
            const abort=()=>{image.removeAttribute('src');reject(new DOMException('Componente encerrado','AbortError'));};
            signal?.addEventListener('abort',abort,{once:true});
            image.onload=()=>{signal?.removeEventListener('abort',abort);resolve();};
            image.onerror=()=>{signal?.removeEventListener('abort',abort);reject(new Error('Imagem indisponível: '+url));};
            image.src=url;
        });
        if(height&&height!==image.naturalHeight){
            const canvas=document.createElement('canvas');
            canvas.height=height;canvas.width=Math.round(image.naturalWidth*height/image.naturalHeight);
            canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
            return canvas;
        }
        return image;
    }
    const response=await fetch(url,{signal,priority});
    if(!response.ok)throw new Error('Imagem indisponível: '+url);
    const blob=await response.blob();
    const image=await createImageBitmap(blob,{premultiplyAlpha:'none',imageOrientation:flipY?'flipY':'none',...(height?{resizeHeight:height,resizeQuality:'high'}:{})});
    if(signal?.aborted){image.close();throw new DOMException('Componente encerrado','AbortError');}
    return image;
}
