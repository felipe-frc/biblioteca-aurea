import * as T from 'three';
import {loadImage,imageConcurrency,density} from './assets.js';
import {collectionBook,collectionMaterial} from './collection-model.js';

const root='/assets/home/acervo/';
const json=async(file,signal)=>{
    const response=await fetch(root+file+'?v='+__COLLECTION_VERSION__,{signal});
    if(!response.ok)throw new Error('Manifesto do acervo indisponível');
    return response.json();
};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

// Context creation and the synchronous driver capability queries belong
// together, before scrolling can put a large CSS 3D shelf on the GPU.
export function gallerySurface(stage,lifetime){
    const canvas=document.createElement('canvas');
    canvas.ariaHidden='true';
    stage.append(canvas);
    let renderer;
    try{
        const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
        renderer=context?new T.WebGLRenderer({canvas,context,alpha:true,antialias:true}):null;
    }catch{renderer=null;}
    // Three queries EXT_texture_filter_anisotropic lazily. Querying later
    // synchronizes the driver with the shelf's first rasterization.
    const maxAniso=Math.min(4,renderer?.capabilities.getMaxAnisotropy()||1);
    // Allocate the final framebuffer before another chapter starts animating.
    // Reassigning canvas dimensions later synchronizes the ANGLE driver.
    if(renderer)renderer.setDrawingBufferSize(stage.clientWidth,stage.clientHeight,
        density(renderer,stage.clientWidth,stage.clientHeight,1.6));
    const surface={canvas,renderer,maxAniso};
    if(!renderer)canvas.remove();
    else{
        const release=()=>{
            surface.renderer?.dispose();
            surface.renderer=null;
        };
        canvas.addEventListener('webglcontextlost',event=>{
            event.preventDefault();
            surface.onLoss?.();
            release();
        },{once:true,signal:lifetime});
        lifetime.addEventListener('abort',release,{once:true});
    }
    return surface;
}

export async function exhibit(stage,lifetime,surface){
    if(!stage||stage.dataset.renderState)return;
    const abort=new AbortController(),signal=abort.signal;
    stage.dataset.renderState='loading';
    lifetime?.addEventListener('abort',()=>abort.abort(),{once:true});
    const fallback=()=>{
        stage.dataset.renderState='fallback';
        for(const link of stage.querySelectorAll('[data-cover]')){
            delete link.dataset.presented;
            link.style.backgroundImage='url("'+link.dataset.cover+'")';
        }
    };
    if(!surface.renderer){fallback();return;}
    const catalog=fetch('/api/v1/livros',{signal}).then(r=>r.ok?r.json():[]).catch(()=>[]);
    let obras,materiais;
    try{
        [{obras},{materiais}]=await Promise.all([json('manifest.json',signal),json('materiais/materials-manifest.json',signal)]);
    }catch{
        if(!signal.aborted)fallback();
        return;
    }
    if(signal.aborted)return;
    const {canvas,renderer,maxAniso}=surface;
    if(!renderer){fallback();return;}
    const pause=document.querySelector('.collection-actions button');
    stage.dataset.renderState='preparing';
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,2000);
    camera.position.z=800;
    const key=new T.DirectionalLight(0xfff6e8,1.3);
    key.position.set(-4,6,7);
    scene.add(key,new T.HemisphereLight(0xffffff,0xfff5ea,2.24));
    const cube=new T.BoxGeometry(),maps=new Map(),stock=new Map();
    const library=new Map(materiais.map(m=>[m.id,m]));
    let visible=false,frame=0,last=0,disposed=false,paused=reduced.matches;
    function wake(){
        if(preparing&&!frame&&!disposed&&!document.hidden)frame=requestAnimationFrame(draw);
    }
    const pending=[],ready=new Map(),uploads=[];
    const limit=imageConcurrency;
    let loading=0,preparing=false,uploadFrame=0,programs,estimate=1;
    function scheduleUpload(){
        if(!uploadFrame&&preparing&&!document.hidden&&!disposed&&uploads.length)
            uploadFrame=requestAnimationFrame(upload);
    }
    function upload(frameTime){
        uploadFrame=0;
        if(!preparing||disposed||document.hidden)return;
        const deadline=frameTime+(visible?5:8);
        // Respect elapsed time and the measured cost of the next submission.
        // No fixed texture count, idle timer or second scheduler.
        let submitted=false;
        while(uploads.length){
            const before=performance.now();
            if(submitted&&before+estimate>deadline)break;
            submitted=true;
            const {map,resolve}=uploads.shift();
            renderer.initTexture(map);
            const cost=performance.now()-before;
            estimate=Math.max(cost,.75*estimate);
            resolve(true);

        }
        pump();
        scheduleUpload();
    }
    function pump(){
        while(!disposed&&!document.hidden&&preparing&&loading<limit&&uploads.length<limit&&pending.length){
            const job=pending.shift();
            loading++;
            job().finally(()=>{loading--;pump();});
        }
    }
    const maxTexHeight=Math.min(renderer?.capabilities.maxTextureSize||1024,Math.max(768,Math.ceil(stage.clientHeight*.5*Math.min(devicePixelRatio,1.6))));
    function texture(url,color=false,urgent=false){
        if(maps.has(url))return maps.get(url);
        const map=new T.Texture();
        if(color)map.colorSpace=T.SRGBColorSpace;
        map.anisotropy=maxAniso;
        maps.set(url,map);
        ready.set(map,new Promise(resolve=>{
            const task=async()=>{
                try{
                    const bitmap=await loadImage(url+'?v='+__COLLECTION_VERSION__,{signal,priority:urgent?'high':'auto',flipY:true,height:url.includes('/materiais/')?undefined:maxTexHeight});
                    if(disposed){bitmap.close?.();resolve(false);return;}
                    map.image=bitmap;map.needsUpdate=true;
                    uploads.push({map,resolve});scheduleUpload();
                }catch(error){
                    if(error.name!=='AbortError')stage.dataset.missing=url;
                    resolve(false);
                }
            };
            task.cancel=()=>resolve(false);
            if(urgent)pending.unshift(task);
            else pending.push(task);
        }));
        return map;
    }
    function material(id,art,roughness,urgent=false){
        if(!art&&stock.has(id))return stock.get(id);
        const m=collectionMaterial(library.get(id),texture,art,roughness,urgent);
        if(!art)stock.set(id,m);
        return m;
    }
    function prepare(item,urgent=false){
        if(item.model||!renderer)return;
        // This carousel only turns from .39 to .06 rad. The back is culled
        // throughout that range. Full back artwork remains in the shared factory.
        const model=item.model=collectionBook(item.book,material,cube,urgent,false);
        scene.add(model);
        // All volumes use the same standard material variants.
        programs??=renderer.compileAsync(model,camera,scene);
        const dependencies=new Set([programs.then(()=>true)]);
        for(const mesh of model.children)for(const m of mesh.material){
            for(const map of [m.map,m.normalMap,m.roughnessMap])if(map)dependencies.add(ready.get(map));
        }
        Promise.all(dependencies).then(results=>{
            if(disposed)return;
            item.ready=results.every(Boolean);
            if(!item.ready){
                item.link.style.backgroundImage='url("'+item.link.dataset.cover+'")';
                delete item.link.dataset.presented;
            }
            item.link.dataset.loaded='true';
            wake();
        }).catch(()=>{if(!disposed){fallback();canvas.hidden=true;dispose();}});
        pump();
    }
    const rows=[0,1].map(index=>{
        const row=stage.querySelectorAll('.shelf-row')[index]||document.createElement('div');
        row.classList.add('shelf-row');
        if(!row.isConnected)stage.append(row);
        const state={row,speed:0,carry:0,items:[]};
        row.classList.toggle("no-renderer",!renderer);
        for(const book of obras.filter((_,i)=>i%2===index)){
            const bookIndex=obras.indexOf(book);
            const link=[...row.children].find(e=>Number(e.dataset.bookIndex)===bookIndex)||document.createElement('a');
            const label=link.querySelector('span')||document.createElement('span');
            if(!link.hasAttribute('href'))link.href='/Catalogo?busca='+encodeURIComponent(book.titulo);
            link.setAttribute('aria-label',book.titulo+' — '+book.autor+' · Consultar catálogo');
            label.textContent=book.titulo+' · '+book.autor;
            if(!label.isConnected)link.append(label);
            if(!link.isConnected)row.append(link);
            const item={book,link,lift:0};
            const m=book.metadados_renderizacao;
            link.style.setProperty('--shadow-width',(m.largura_cm/23*100)+'%');
            link.style.setProperty('--shadow-alpha',String(.18+m.espessura_cm*.025));
            state.items.push(item);
            link.onfocus=()=>{link.scrollIntoView({block:'nearest',inline:'center'});wake();};
            link.onpointerenter=e=>{if(e.pointerType==='mouse'){state.hover=item;wake();}};
            link.onpointerleave=()=>{state.hover=null;wake();};
            link.onblur=()=>{if(state.touch===item)state.touch=null;wake();};
            link.onclick=e=>{
                if(e.pointerType==='touch'&&state.touch!==item){
                    e.preventDefault();state.touch=item;link.focus();wake();
                }
            };
        }
        row.onscroll=wake;
        row.onpointerdown=()=>{state.drag=true;};
        row.onpointerup=row.onpointercancel=()=>{state.drag=false;wake();};
        return state;
    });
    catalog.then(records=>{
        if(disposed||!Array.isArray(records))return;
        const titles=new Map(records.map(b=>[b.isbn13?.replace(/\D/g,''),b.titulo]));
        for(const {items} of rows)for(const {link,book} of items){
            const title=titles.get(book.isbn);
            if(title)link.href='/Catalogo?busca='+encodeURIComponent(title);
        }
    });
    let w,h;
    function resize(){
        const width=stage.clientWidth,height=stage.clientHeight;
        if(width===w&&height===h)return;
        w=width;h=height;
        for(const state of rows)state.step=state.row.scrollWidth/state.items.length;
        const ratio=density(renderer,w,h,1.6);
        if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))
            renderer.setDrawingBufferSize(w,h,ratio);
        Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});
        camera.updateProjectionMatrix();
        wake();
    }
    const presentations=[];
    function draw(now){
        frame=0;
        if(!preparing||disposed||!w||document.hidden)return;
        const dt=Math.min(.05,(now-last)/1000);last=now;
        const offsets=rows.map(state=>state.row.scrollLeft);
        const running=visible&&stage.dataset.renderState==='ready';
        let moving=false,allVisibleReady=true;
        presentations.length=0;
        for(const [i,state] of rows.entries()){
            const {row,items,step}=state;
            let offset=offsets[i];
            const active=items.find(b=>b.link===document.activeElement)||state.hover;
            const run=running&&!paused&&!active&&!state.drag;
            state.speed+=(Number(run)-state.speed)*(1-Math.exp(-12*dt));
            if(visible&&!state.drag&&state.speed>.01){
                state.carry+=dt*26*state.speed*(i?-1:1);
                const dx=Math.trunc(state.carry);state.carry-=dx;
                if(offset+dx<0){
                    row.prepend(row.lastElementChild);items.unshift(items.pop());offset+=step;
                }else if(offset+dx+w>=step*items.length){
                    row.append(row.firstElementChild);items.push(items.shift());offset-=step;
                }
                if(dx){offset+=dx;row.scrollLeft=offset;}
            }
            moving ||= visible&&(run||state.speed>.01);
            // The reverse row wraps to its last item immediately.
            if(i&&offset<step){prepare(items.at(-1),true);if(!items.at(-1).ready&&!items.at(-1).link.dataset.loaded)allVisibleReady=false;}
            for(const [j,item] of items.entries()){
                const x=(j+.5)*step-offset;
                const radius=step*.64;
                if(x>=-2*step&&x<=w+2*step)prepare(item,x>=-radius&&x<=w+radius);
                if(x< -radius||x>w+radius){if(item.model)item.model.visible=false;continue;}
                const delta=Number(active===item)-item.lift;
                item.lift+=delta*(reduced.matches?1:1-Math.exp(-11*dt));
                moving ||= Math.abs(delta)>.002;
                if(Math.abs(delta)<.002)item.lift=Number(active===item);
                if(item.lastLift!==item.lift||item.raised!==(active===item)){
                    item.raised=active===item;
                    item.lastLift=item.lift;
                    item.link.classList.toggle('raised',active===item);
                    item.link.style.setProperty('--shadow-scale',String(1+.16*item.lift));
                }
                if(active===item){
                    const shift=Math.max(0,step*.62-x)+Math.min(0,w-x-step*.62);
                    if(item.shift!==shift)item.link.style.setProperty('--shift',shift+'px');
                    item.shift=shift;
                }
                if(!item.ready){if(!item.link.dataset.loaded)allVisibleReady=false;continue;}
                if(!item.link.dataset.presented)presentations.push(item);
                const model=item.model;
                const scale=Math.min(h/59,step/20)*(1+.18*item.lift);
                model.visible=true;
                model.scale.setScalar(scale);
                model.position.set(x-w/2,h*(.25-.5*i)-item.lift*4,item.lift*50);
                model.rotation.set(-.09,.39-.33*item.lift,0);
            }
        }
        if(visible){
            renderer.render(scene,camera);
            for(const item of presentations){
                item.link.dataset.presented='true';
                item.link.style.removeProperty('background-image');
            }
            const state=allVisibleReady?'ready':'preparing';
            if(stage.dataset.renderState!==state){
                stage.dataset.renderState=state;
                if(allVisibleReady){performance.mark('aurea:collection-ready');moving=true;}
            }
        }
        if(moving)wake();
    }
    function sync(){
        pause.textContent=paused?'Retomar movimento':'Pausar movimento';
        pause.setAttribute('aria-pressed',String(paused));wake();
    }
    pause.hidden=false;pause.onclick=()=>{paused=!paused;sync();};
    const motion=()=>{paused=reduced.matches;sync();};
    reduced.addEventListener('change',motion);
    const approach=new IntersectionObserver(([entry])=>{
        preparing=entry.isIntersecting;
        if(preparing){pump();scheduleUpload();wake();}
    },{rootMargin:'30% 0px'});
    approach.observe(stage);
    const observer=new IntersectionObserver(([entry])=>{
        visible=entry.isIntersecting;
        if(visible){last=0;wake();}
    });
    observer.observe(stage);
    const size=new ResizeObserver(resize);size.observe(stage);
    const onVisibility=()=>{if(!document.hidden){last=performance.now();pump();scheduleUpload();wake();}};
    document.addEventListener('visibilitychange',onVisibility,{signal});
    surface.onLoss=()=>{
        canvas.hidden=true;
        fallback();
        dispose();
    };
    sync();
    function dispose(){
        if(disposed)return;
        disposed=true;surface.onLoss=null;abort.abort();
        approach.disconnect();observer.disconnect();size.disconnect();cancelAnimationFrame(frame);cancelAnimationFrame(uploadFrame);
        for(const job of pending.splice(0))job.cancel();
        for(const job of uploads.splice(0))job.resolve(false);
        reduced.removeEventListener('change',motion);
        pause.onclick=null;pause.hidden=true;
        for(const state of rows){
            state.row.onscroll=state.row.onpointerdown=state.row.onpointerup=state.row.onpointercancel=null;
            for(const item of state.items){
                item.link.onfocus=item.link.onblur=item.link.onpointerenter=item.link.onpointerleave=item.link.onclick=null;
            }
        }
        const used=new Set();
        scene.traverse(o=>{if(o.isMesh)for(const m of o.material)used.add(m);});
        for(const material of used)material.dispose();
        for(const map of maps.values()){map.image?.close?.();map.dispose();}
        maps.clear();ready.clear();stock.clear();scene.clear();cube.dispose();
    }
    lifetime?.addEventListener('abort',dispose,{once:true});
    return {dispose};
}
