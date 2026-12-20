import {createAtmosphere,environments,prepareRaster} from './genre-atmosphere.js';
import { CATEGORY_BOOKS } from './category-artwork.js';
import { CATEGORY_TONES, enhanceCategoryFace, reflectFoil } from './category-effects.js';

const SIZE = Object.freeze({ width: 307, height: 440, depth: 68, gap: 18, perspective: 1800, scene: 1160, pull: 190 });
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/gi, '').toLowerCase();


/** One CSS hardcover, seven approved sets of face layers. */
export function mountCategories(section) {
    if (!section || section.dataset.collectionReady) return null;
    const abort = new AbortController();
    const { signal } = abort;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const assets = new Map();
    const viewport = document.createElement('div');
    viewport.className = 'category-viewport';
    viewport.setAttribute('aria-label', 'Coleção de sete categorias literárias');
    const titleBand = document.createElement('div');
    titleBand.className = 'category-titles';
    titleBand.setAttribute('role','region');
    titleBand.setAttribute('aria-label','Gêneros em ordem literária');
    titleBand.tabIndex=0;
    const titleStrip = document.createElement('div');
    titleStrip.className = 'category-title-strip';
    for (const book of CATEGORY_BOOKS) {
            const title = document.createElement('span');
            title.className='category-title';
            const label=document.createElement('span');label.className='genre-label';label.textContent=book.name;title.append(label);
            titleStrip.append(title);
    }
    titleBand.append(titleStrip);
    const link=section.querySelector('.category-explore');
    const space = document.createElement('div');
    space.className = 'category-space';
    const scene = document.createElement('div');
    scene.className = 'category-scene';
    space.append(scene);
    viewport.append(space);
    const previous = section.querySelector('[data-category-shelf]');
    const preview=previous?.querySelector('.category-preview');
    if(preview)viewport.append(preview);
    scene.style.visibility='hidden';
    if (previous) previous.replaceWith(viewport);
    else section.querySelector('.categories-inner').append(viewport);
    const marker=document.createElement('span');
    marker.className='shelf-gem';
    marker.setAttribute('aria-hidden','true');
    const activeLabel=document.createElement('span');activeLabel.className='active-genre-label';marker.append(activeLabel);
    const ambience=createAtmosphere(section,reduced,signal);
    const inner=section.querySelector('.categories-inner');
    let alignmentFrame=0,markerX;
    function incidence(index){
        const progress=trajectory?.clock.effect.getComputedTiming().progress;
        const target=previousPose?.[index]?.angle??90;
        const angle=progress==null?target:trajectory.from[index].angle+(target-trajectory.from[index].angle)*progress;
        return Math.abs(Math.cos(angle*Math.PI/180));
    }
    function trackAlignment(){
        cancelAnimationFrame(alignmentFrame);
        if(selected<0)return;
        if(!slots[selected].reflect&&!reduced.matches){
            const animation=movements.get(marker);
            if(animation?.playState==='running'){animation.onfinish=alignGem;return;}
        }
        const start=performance.now();
        function follow(now){
            if(!reduced.matches&&selected>=0&&slots[selected].reflect&&now-start<670){
                slots[selected].reflect?.(undefined,undefined,incidence(selected));
                alignmentFrame=requestAnimationFrame(follow);
            }else alignGem();
        }
        alignmentFrame=requestAnimationFrame(follow);
    }
    viewport.before(titleBand,marker);
    function alignGem(){
        if(selected<0)return;
        const slot=slots[selected];
        slot.reflect?.(undefined,undefined,incidence(selected));
        const r=slot.front.getBoundingClientRect();
        const center=r.left+r.width/2-inner.getBoundingClientRect().left;
        if(markerX!==center){
            marker.style.transform='translate3d('+(center-8)+'px,0,0)';
            markerX=center;
        }
        if(activeLabel.textContent!==slot.name)activeLabel.textContent=slot.name;
    }
    let shelfScroll=0;
    viewport.addEventListener('scroll',()=>{
        shelfScroll=viewport.scrollLeft;
        alignGem();
    },{signal,passive:true});

    let selected = -1;
    let intent = 0;
    let scale = 1;
    let lastPointer = '';
    let disposed = false;
    let initialLayout = true;
    let pending=-1,previousPose,trajectory,markerOrigin=0;
    const movements=new Map();
    const timing={duration:650,easing:'cubic-bezier(.2,.7,.2,1)'};
    function animatePath(node,frames){
        let animation=movements.get(node);
        if(!animation){
            animation=node.animate(frames,timing);
            movements.set(node,animation);
        }else{
            animation.effect.setKeyframes(frames);
            animation.currentTime=0;
            animation.play();
        }
        return animation;
    }

    function layers(markup) {
        const template = document.createElement('template');
        template.innerHTML = markup;
        for (const image of template.content.querySelectorAll('img, image')) {
            const attr = image.tagName.toLowerCase() === 'image' ? 'href' : 'src';
            image.dataset.source = image.getAttribute(attr);
            image.removeAttribute(attr);
            if (attr === 'src') { image.decoding = 'async'; image.draggable = false; }
        }
        return template.content;
    }

    const slots = CATEGORY_BOOKS.map((book, index) => {
        const slot = document.createElement('div');
        slot.className = 'category-slot';
        slot.dataset.categoryKind = book.key;
        slot.style.setProperty('--category-board', CATEGORY_TONES[book.key].board);
        const hit = document.createElement('button');
        hit.type = 'button';
        hit.disabled=true;
        hit.className = 'category-hit';
        hit.dataset.categoryIndex = String(index);
        hit.setAttribute('aria-label', book.name);
        hit.setAttribute('aria-pressed', 'false');
        const position = document.createElement('div');
        position.className = 'category-position';
        position.setAttribute('aria-hidden', 'true');
        const volume = document.createElement('div');
        volume.className = 'category-volume';
        for (const [name, content] of Object.entries(book.faces)) {
            const face = document.createElement('div');
            face.className = `face ${name}`;
            face.append(layers(enhanceCategoryFace(book.key, name, content)));
            volume.append(face);
        }
        for (const name of ['top', 'bottom']) {
            const cap = document.createElement('div');
            cap.className = `cap ${name}`;
            cap.append(layers(book.cap));
            volume.append(cap);
        }
        // CSSOM preserves the CSP while assigning independent timings.
        for(const star of volume.querySelectorAll('.star-flare')){
            for(const key of ['time','delay','low'])star.style.setProperty('--star-'+key,star.dataset['star'+key[0].toUpperCase()+key.slice(1)]);
            const [left,top,width,height,sizeX,sizeY,x,y]=star.dataset.starSprite.split(',').map(Number);
            Object.assign(star.style,{left:left+'%',top:top+'%',width:width+'%',height:height+'%',backgroundSize:sizeX+'% '+sizeY+'%',backgroundPosition:x+'% '+y+'%'});
            star.style.backgroundImage=`url('/assets/home/categories/books/infantojuvenil/stars-atlas.png?v=${__CATEGORY_VERSION__}')`;
            delete star.dataset.starSprite;
        }
        position.append(volume);
        const shadow = document.createElement('div');
        shadow.className = 'category-shadow';
        shadow.setAttribute('aria-hidden', 'true');
        const contact = document.createElement('div');
        contact.className = 'category-contact';
        contact.setAttribute('aria-hidden', 'true');
        slot.append(shadow, contact, position, hit);
        scene.append(slot);
        for (const svg of volume.querySelectorAll('svg.heat, svg[data-category-motion]')) { svg.pauseAnimations(); svg.setCurrentTime(0); }
        return { ...book, slot, hit, position, volume, front:volume.querySelector('.front'), motion:volume.querySelectorAll('svg.heat, svg[data-category-motion]'), reflect:book.key==='aventura'?reflectFoil(volume):null, shadow, contact, url: '' };
    });

    function load(image) {
        const source = image.dataset.source;
        if (!source) return Promise.resolve();
        const file=/-(stars|gold)\.png$/.test(source)?source:source.replace(/\.png$/,'.webp');
        const url=file+'?v='+__CATEGORY_VERSION__;
        if(image.matches('.front > img:first-child')&&file.endsWith('.webp'))return prepareRaster(image,url,'auto',signal);
        const svg=image.tagName.toLowerCase()==='image';
        image.setAttribute(svg?'href':'src',url);
        if(!assets.has(url)){
            const source=svg?new Image():image;
            if(svg)source.src=url;
            assets.set(url,source.decode().catch(error=>{
                assets.delete(url);
                throw error;
            }));
        }
        return assets.get(url).then(()=>{delete image.dataset.source;});
    }

    function prepare(index) {
        const slot=slots[index];
        return slot.loading??=Promise.all([...slot.volume.querySelectorAll('[data-source]')].map(load))
            .catch(error=>{slot.loading=null;throw error;});
    }

    function effect(slot, active) {
        const playing=active&&!reduced.matches;
        if(Boolean(slot.playing)===playing)return;
        slot.playing=playing;
        for(const svg of slot.motion){
            svg.pauseAnimations();
            svg.setCurrentTime(0);
            if (active && !reduced.matches) svg.unpauseAnimations();
        }
    }

    function bounds(center, edges) {
        const a = center * edges[0] + edges[1], b = center * edges[2] + edges[3];
        const c = center * edges[4] + edges[5], d = center * edges[6] + edges[7];
        return { left: Math.min(a, b, c, d), right: Math.max(a, b, c, d) };
    }

    function shadowTransform(pose) {
        const depth = pose.z / SIZE.pull;
        const width = pose.rect.right - pose.rect.left;
        const x = (pose.rect.left + pose.rect.right) / 2 - 55 + 28 + 193 * depth;
        return `translate3d(${x}px,${67 * depth}px,0) scale(${Math.max(0.5, width / 110 * (1 - 0.16 * depth))},${1 - 0.1 * depth})`;
    }

    function updateTitle() {
        const index = Math.max(0, selected);
        if (selected >= 0) {
            const environment = environments[slots[selected].key];
            ambience(slots[selected].key);
            section.dataset.genreActive = 'true';
            section.dataset.genreContrast=environment.light?'light':'dark';
            section.dataset.genreScene=slots[selected].key;
            activeLabel.style.color=environment.lettering;
        } else {
            ambience(null);
            delete section.dataset.genreActive;
            delete section.dataset.genreContrast;
            delete section.dataset.genreScene;
        }
        for (const [i, title] of [...titleStrip.children].entries()) {
            title.classList.toggle('is-current', i === index);
            title.classList.toggle('is-active', selected >= 0 && i === selected);
        }
        if(selected<0)titleBand.scrollTo({left:0,behavior:reduced.matches?'instant':'smooth'});
        link.href=slots[index].url||'/Catalogo';
        link.textContent=slots[index].url?'Explorar este gênero':'Explorar o acervo';
        link.setAttribute('aria-label',link.textContent+' · '+slots[index].name);
    }

    // Pack projected silhouettes, including intermediate rotation, rather than flat cover widths.
    function arrange(poses) {
        const origin = SIZE.scene / 2;
        // Each corner is affine in horizontal position. Reuse its projection throughout the solver.
        const footprints = poses.map(p => {
            const angle = p.angle * Math.PI / 180, sin = Math.sin(angle), cos = Math.cos(angle);
            const edges = [];
            for (const x of [-SIZE.width / 2, SIZE.width / 2]) {
                for (const z of [-SIZE.depth / 2, SIZE.depth / 2]) {
                    const zoom = SIZE.perspective / (SIZE.perspective - p.z + x * sin - z * cos);
                    edges.push(zoom, origin + (x * cos + z * sin - origin) * zoom);
                }
            }
            return edges;
        });
        let widths = footprints.map(edges => { const r = bounds(origin, edges); return r.right - r.left; });
        let arranged;
        for (let iteration = 0; iteration < 6; iteration++) {
            let cursor = (SIZE.scene - widths.reduce((a, b) => a + b, 0) - SIZE.gap * (slots.length - 1)) / 2;
            arranged = poses.map((p, index) => {
                const desired = cursor + widths[index] / 2;
                let center = desired;
                for (let step = 0; step < 4; step++) {
                    const r = bounds(center, footprints[index]);
                    center += (desired - (r.left + r.right) / 2) * (SIZE.perspective - p.z) / SIZE.perspective;
                }
                const rect = bounds(center, footprints[index]);
                cursor += widths[index] + SIZE.gap;
                return { ...p, x: center - SIZE.width / 2, rect };
            });
            widths = arranged.map(p => p.rect.right - p.rect.left);
        }
        return arranged;
    }

    const restingPoses=new Map();
    function layout(animate = false) {
        // All tracks use the same easing. Recover interrupted poses without
        // forcing style resolution on fourteen animated elements.
        let from=animate&&!reduced.matches?previousPose:null;
        if(from&&trajectory){
            const progress=trajectory.clock.effect.getComputedTiming().progress;
            if(progress!=null)from=previousPose.map((pose,i)=>{
                const initial=trajectory.from[i];
                return {
                    angle:initial.angle+(pose.angle-initial.angle)*progress,
                    y:initial.y+(pose.y-initial.y)*progress,
                    z:initial.z+(pose.z-initial.z)*progress
                };
            });
        }
        if(!from){
            for(const movement of movements.values())movement.cancel();
            trajectory=null;
        }
        const markerOffset=markerOrigin-shelfScroll;
        const sceneWidth = SIZE.scene;
        if(!restingPoses.has(selected))restingPoses.set(selected,arrange(slots.map((slot, index) => {
            const active = selected === index;
            return { angle: active ? 0 : 90, y: active ? 6 : 0, z: active ? SIZE.pull : 0 };
        })));
        const target=restingPoses.get(selected);
        previousPose=target;
        for (const [index, slot] of slots.entries()) {
            const active = selected === index;
            const pose = target[index];
            const projectedCenter = (pose.rect.left + pose.rect.right) / 2;
            const hitWidth = pose.rect.right - pose.rect.left + (active ? 24 : 0);
            slot.position.style.transform = 'translate3d('+pose.x+'px,'+pose.y+'px,'+pose.z+'px)';
            slot.volume.style.transform = 'rotateY('+pose.angle+'deg)';
            slot.hit.style.left = `${projectedCenter - hitWidth / 2}px`;
            slot.hit.style.width = `${hitWidth}px`;
            slot.hit.style.zIndex = active ? '5' : '4';
            slot.shadow.style.transform = shadowTransform(pose);
            slot.shadow.style.opacity = active ? '0.4' : '0.26';
            slot.contact.style.left = `${pose.rect.right + 3}px`;
            slot.contact.hidden = index === slots.length - 1;
        }
        if (from && !reduced.matches) {
            const frames = Array.from({ length: 17 }, (_, step) => arrange(target.map((p, index) => {
                const t = step / 16, previous = from[index];
                return { angle: previous.angle + (p.angle - previous.angle) * t,
                    y: previous.y + (p.y - previous.y) * t, z: previous.z + (p.z - previous.z) * t };
            })));
            trajectory={from};
            // Project the front corners once per keyframe, avoiding a geometry read on every paint.
            if(selected>=0){
                const path=frames.map(frame=>{
                    const pose=frame[selected],angle=pose.angle*Math.PI/180;
                    const sin=Math.sin(angle),cos=Math.cos(angle),origin=SIZE.scene/2;
                    const project=x=>origin+(pose.x+SIZE.width/2-origin+x*cos+SIZE.depth/2*sin)
                        *SIZE.perspective/(SIZE.perspective-pose.z+x*sin-SIZE.depth/2*cos);
                    const center=markerOffset+scale*(project(-SIZE.width/2)+project(SIZE.width/2))/2;
                    return {transform:'translate3d('+(center-8)+'px,0,0)'};
                });
                activeLabel.textContent=slots[selected].name;
                marker.style.transform=path.at(-1).transform;
                markerX=undefined;
                animatePath(marker,path);
            }
            for (const [index, slot] of slots.entries()) {
                const clock=animatePath(slot.position,frames.map(f=>({
                    transform:'translate3d('+f[index].x+'px,'+f[index].y+'px,'+f[index].z+'px)'
                })));
                trajectory.clock??=clock;
                if(from[index].angle!==target[index].angle){
                    animatePath(slot.volume,frames.map(f=>({transform:'rotateY('+f[index].angle+'deg)'})));
                }else if(movements.get(slot.volume)?.playState==='running')movements.get(slot.volume).cancel();
                animatePath(slot.shadow,frames.map(f=>({transform:shadowTransform(f[index])})));
            }
        }
        if(!animate){
            space.style.width = `${sceneWidth * scale}px`;
            // The shadow ends at y=572 plus three blur radii, in shelf coordinates.
            space.style.height = `${594 * scale}px`;
            scene.style.width = `${sceneWidth}px`;
            scene.style.setProperty('--collection-scale', String(scale));
            shelfScroll=viewport.scrollLeft;
            markerOrigin=space.getBoundingClientRect().left-inner.getBoundingClientRect().left+shelfScroll;
            marker.style.top=(titleBand.offsetTop+titleBand.offsetHeight-2)+'px';
        }
        updateTitle();
        trackAlignment();
    }

    function close(animate = true) {
        if(pending>=0){
            slots[pending].hit.removeAttribute('aria-busy');
            pending=-1;
            intent++;
        }
        if(selected<0)return;
        selected = -1;
        layout(animate);
        for(const slot of slots)if(slot.slot.classList.contains('is-selected')){
            slot.slot.classList.remove('is-selected');
            slot.hit.setAttribute('aria-pressed','false');
            effect(slot,false);
        }
    }

    async function select(index, scroll = false) {

        if(disposed||section.dataset.collectionReady!=='true'||pending===index)return;
        if(pending>=0)slots[pending].hit.removeAttribute('aria-busy');
        const request=++intent;
        pending=-1;
        if(selected===index)return;
        pending=index;
        const hit=slots[index].hit;
        hit.setAttribute('aria-busy','true');
        try{await prepare(index);}
        catch(error){console.error(error);return;}
        finally{
            if(request===intent){
                pending=-1;
                hit.removeAttribute('aria-busy');
            }
        }
        if(disposed||request!==intent||document.hidden)return;
        const previous=selected;
        selected=index;
        layout(true);
        for (const [i, slot] of slots.entries()) {
            if(i!==index&&i!==previous)continue;
            const active = i === index;
            slot.slot.classList.toggle('is-selected', active);
            slot.hit.setAttribute('aria-pressed', String(active));
            effect(slot, active);
        }
        if ((scroll || innerWidth<=760) && viewport.scrollWidth > viewport.clientWidth) {
            const button = slots[index].hit;
            viewport.scrollTo({ left: (parseFloat(button.style.left) + parseFloat(button.style.width) / 2) * scale - viewport.clientWidth / 2, behavior: reduced.matches ? 'instant' : 'smooth' });
        }
    }

    let pointerFrame=0,pointer;
    function move(){
        pointerFrame=0;
        const event=pointer;
        if (event.pointerType === 'touch') return;
        if(lastPointer&&Math.abs(event.clientX-lastPointer.clientX)<2&&Math.abs(event.clientY-lastPointer.clientY)<2)return;
        lastPointer=event;
        const hit = event.target.closest('.category-hit');
        const slot=hit&&slots[Number(hit.dataset.categoryIndex)];
        if(slot?.reflect&&!reduced.matches){
            const rect=hit.getBoundingClientRect();
            slot.reflect((event.clientX-rect.x)/rect.width*2-1,(event.clientY-rect.y)/rect.height*2-1,incidence(Number(hit.dataset.categoryIndex)));
        }
        if(hit){
            const index=Number(hit.dataset.categoryIndex);
            if(index!==selected||pending>=0)void select(index);
        }
        else if ((selected >= 0||pending>=0) && event.clientY<viewport.getBoundingClientRect().bottom-46) close();
    }
    viewport.addEventListener('pointermove',event=>{
        pointer=event;
        if(!pointerFrame)pointerFrame=requestAnimationFrame(move);
    },{passive:true,signal});
    viewport.addEventListener('pointerleave', event => {
        cancelAnimationFrame(pointerFrame);pointerFrame=0;
        if (event.pointerType !== 'touch' && !viewport.querySelector('.category-hit:focus-visible') && !event.relatedTarget?.closest?.('.category-caption')) close();
        lastPointer = '';
    }, { signal });

    section.addEventListener('pointerleave',event=>{
        if(event.pointerType!=='touch'&&!section.querySelector(':focus-visible'))close();
    },{signal});
    section.addEventListener('focusout',event=>{
        if(!section.contains(event.relatedTarget))close();
    },{signal});

    slots.forEach((slot, index) => {
        slot.hit.addEventListener('focus', () => {
            if (slot.hit.matches(':focus-visible')) void select(index, true);
        }, { signal });
        slot.hit.addEventListener('blur', event => { if (!section.contains(event.relatedTarget)) close(); }, { signal });
        slot.hit.addEventListener('click', event => {
            if (event.pointerType !== 'touch' || selected === index) location.assign(slot.url || '/Catalogo');
            else void select(index, true);
        }, { signal });
        slot.hit.addEventListener('keydown', event => {
            const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
            let next;
            if (step) next = (index + step + slots.length) % slots.length;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = slots.length - 1;
            if (next !== undefined) { event.preventDefault(); slots[next].hit.focus({ preventScroll: true }); }
            if (event.key === 'Escape') { event.preventDefault(); close(); }
        }, { signal });
    });

    function resize() {
        // Preserve the previous book scale; the editorial header grows the section instead.
        const navHeight = innerWidth <= 760 ? 92 : 64;
        const previousHeadingHeight = navHeight + 40 + Math.min(94,Math.max(66,innerHeight*.09));
        const heightScale = Math.max(0.65, (innerHeight - previousHeadingHeight) / 620);
        scale = innerWidth <= 760 ? Math.min(0.92, (innerWidth - 32) / 400, heightScale)
            : Math.min(1.6, (innerWidth - 32) / SIZE.scene, heightScale);
        layout();
        if (initialLayout && innerWidth <= 760) {
            viewport.scrollLeft = Math.max(0, parseFloat(slots[0].hit.style.left) * scale - 16);
        }
        initialLayout = false;
    }
    const observer = new IntersectionObserver(entries => {
        section.classList.toggle('is-in-view',entries[0].isIntersecting);
        if (!entries[0].isIntersecting) close(false);
    });
    observer.observe(section);
    window.addEventListener('resize', resize, { passive: true, signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) close(false); }, { signal });
    reduced.addEventListener('change', () => {
        if (selected >= 0) effect(slots[selected], true);
        if (reduced.matches) layout();
    }, { signal });
    resize();
    section.dataset.collectionReady = 'loading';
    const ready=(async () => {
        // Prioritize exact full-resolution spines; cover, reverse and effects decode on intent.
        for (let index = 0; index < slots.length; index += 2) {
            await Promise.all(slots.slice(index, index + 2).map(slot => Promise.all([...slot.volume.querySelectorAll('.spine img')].map(load))));
        }
        // Publish one complete shelf, including the top and reverse faces.
        for(let index=0;index<slots.length&&!disposed;index+=2){
            await Promise.all(slots.slice(index,index+2).map((_,offset)=>prepare(index+offset)));
        }
        if(disposed)return;
        scene.style.visibility='';
        for(const slot of slots)slot.hit.disabled=false;
        preview?.remove();
        section.dataset.collectionReady='true';
    })().catch(error=>{
        if(error.name==='AbortError')return;
        section.dataset.collectionReady='fallback';
        console.error(error);
    });
    void fetch('/api/v1/categorias', { signal }).then(response => {
        if (!response.ok) return [];
        return response.json();
    }).then(records => {
        for (const slot of slots) {
            const record = records.find(item => normalize(item.nome) === normalize(slot.name));
            if (record?.id) {
                slot.url = `/Catalogo?categoriaId=${encodeURIComponent(record.id)}`;
                slot.hit.dataset.url = slot.url;
            }
        }
        updateTitle();
    }).catch(error => { if (error.name !== 'AbortError') console.warn('Catálogo de categorias indisponível.'); });

    function dispose(){
        disposed=true;
        cancelAnimationFrame(pointerFrame);cancelAnimationFrame(alignmentFrame);
        for(const animation of movements.values())animation.cancel();
        for(const slot of slots){effect(slot,false);slot.slot.classList.remove('is-selected');slot.hit.disabled=true;}
        section.classList.remove('is-in-view');
        observer.disconnect();abort.abort();
    }
    window.addEventListener('pagehide', event => { if (!event.persisted) dispose(); }, { signal });
    return {dispose,ready};
}
