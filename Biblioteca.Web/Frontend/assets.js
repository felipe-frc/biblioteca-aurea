// Only secondary image work shares this queue. Critical book maps bypass it.
const memory=navigator.deviceMemory??4;
const cores=navigator.hardwareConcurrency??2;
export const imageConcurrency=Math.min(4,memory<=4?2:4,Math.max(1,Math.ceil(cores/2)));
const pending=[];
let active=0;

async function decode(url,{signal,priority='auto',flipY=false,height}={}){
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
    if(globalThis.createImageBitmap){
        const image=await createImageBitmap(blob,{premultiplyAlpha:'none',imageOrientation:flipY?'flipY':'none',...(height?{resizeHeight:height,resizeQuality:'high'}:{})});
        if(signal?.aborted){image.close();throw new DOMException('Componente encerrado','AbortError');}
        return image;
    }
}

function pump(){
    while(active<imageConcurrency&&pending.length){
        const job=pending.shift();
        if(job.options.signal?.aborted){job.reject(new DOMException('Componente encerrado','AbortError'));continue;}
        active++;
        decode(job.url,job.options).then(job.resolve,job.reject).finally(()=>{active--;pump();});
    }
}

export function loadImage(url,options={}){
    if(options.critical)return decode(url,options);
    return new Promise((resolve,reject)=>{
        const job={url,options,resolve,reject};
        if(options.priority==='high')pending.unshift(job);else pending.push(job);
        pump();
    });
}
