import {createAtmosphere,environments,prepareRaster} from './genre-atmosphere.js';
import { CATEGORY_BOOKS } from './category-artwork.js';
import { CATEGORY_TONES, enhanceCategoryFace, reflectFoil } from './category-effects.js';

import {SIZE,pose,project} from './shelf-projection.js';
import {prepareImages} from './assets.js';
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/gi, '').toLowerCase();


/** One CSS hardcover, seven approved sets of face layers. */
export function mountCategories(section) {
    if (!section || section.dataset.collectionReady) return null;
    const abort = new AbortController();
    const { signal } = abort;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const assets = new Map();
    const viewport=section.querySelector('[data-category-shelf]');
    const titleBand=section.querySelector('.category-titles');
    const titleStrip=titleBand.firstElementChild;
    const space=viewport.firstElementChild;
    const link=section.querySelector('.category-explore');
    const scene=document.createElement('div');
    scene.className='category-scene';
    space.append(scene);
    const marker=document.createElement('span');
    marker.className='shelf-gem';
    marker.setAttribute('aria-hidden','true');
    const activeLabel=document.createElement('span');activeLabel.className='active-genre-label';marker.append(activeLabel);
    const ambience=createAtmosphere(section,signal);
    const inner=section.querySelector('.categories-inner');
    viewport.before(marker);
    let selected=-1,scale=1,shelfScroll=0,markerOrigin=0;
    let lastPointer,disposed=false,initialLayout=true;
    viewport.addEventListener('scroll',()=>{
        shelfScroll=viewport.scrollLeft;
        placeMarker();
    },{signal,passive:true});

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
        contact.hidden=index===CATEGORY_BOOKS.length-1;
        slot.append(shadow, contact, position, hit);
        scene.append(slot);
        for (const svg of volume.querySelectorAll('svg.heat, svg[data-category-motion]')) { svg.pauseAnimations(); svg.setCurrentTime(0); }
        return { ...book, slot, hit, position, volume, front:volume.querySelector('.front'), motion:volume.querySelectorAll('svg.heat, svg[data-category-motion]'), reflect:book.key==='aventura'?reflectFoil(volume):null, shadow, contact, url: '' };
    });

    function load(image) {
        const source = image.dataset.source;
        if (!source) return Promise.resolve();
        const file=source;
        const url=file+'?v='+__CATEGORY_VERSION__;
        if(image.matches('.front > img:first-child')&&!image.parentElement.querySelector('svg image')&&file.endsWith('.webp'))return prepareRaster(image,url,'auto',signal);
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

    function effect(slot, active) {
        const playing=active&&!reduced.matches;
        if(Boolean(slot.playing)===playing)return;
        slot.playing=playing;
        for(const svg of slot.motion){
            if(playing)svg.unpauseAnimations();
            else svg.pauseAnimations();
        }
    }

    function updateTitle() {
        const index = Math.max(0, selected);
        if (selected >= 0) {
            const environment = environments[slots[selected].key];
            activeLabel.textContent=slots[selected].name;
            section.dataset.genreActive = 'true';
            section.dataset.genreContrast=environment.light?'light':'dark';
            section.dataset.genreScene=slots[selected].key;
            activeLabel.style.color=environment.lettering;
        } else {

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

    // One clock drives the seven poses, projected controls, foil and atmosphere.
    // Capturing the last painted values makes reversal independent of wall time.
    const poses=slots.map(pose);
    let frame=0,start=null,elapsed=0,markerX,markerStart,viewportWidth;
    function draw(time){
        frame=0;
        if(disposed)return;
        if(start===null)start=time;
        elapsed=reduced.matches?1:Math.min(1,Math.max(0,(time-start)/650));
        const blend=1-(1-elapsed)**3;
        for(const [i,p] of poses.entries()){
            p.open=p.from*(1-blend)+Number(i===selected)*blend;
        }
        project(poses);
        for(const [i,p] of poses.entries()){
            const slot=slots[i],width=p.right-p.left,center=(p.left+p.right)*.5;
            slot.position.style.transform='translate3d('+p.x+'px,'+(6*p.open)+'px,'+p.z+'px)';
            if(slot.angle!==p.angle){
                slot.angle=p.angle;
                slot.volume.style.transform='rotateY('+p.angle+'deg)';
                slot.reflect?.(undefined,undefined,Math.cos(p.angle*Math.PI/180));
            }
            slot.shadow.style.transform='translate3d('+(center-27+193*p.open)+'px,'+(67*p.open)+'px,0) scale('+Math.max(.5,width/110*(1-.16*p.open))+','+(1-.1*p.open)+')';
            slot.shadow.style.opacity=.26+.14*p.open;
            slot.contact.style.transform='translateX('+(p.right+3)+'px)';
            slot.hit.style.transform='translateX('+center+'px) scaleX('+(width+24*p.open)/100+')';
        }
        if(selected>=0){
            const face=poses[selected].face;
            markerX=(markerStart??face)*(1-blend)+face*blend;
            placeMarker();
        }
        ambience.paint(poses);
        if(elapsed<1)frame=requestAnimationFrame(draw);
    }
    function placeMarker(){
        if(markerX!=null)marker.style.transform='translate3d('+(markerOrigin+scale*markerX-shelfScroll-8)+'px,0,0)';
    }
    function choose(index,immediate=false){
        if(disposed||index===selected&&!immediate)return;
        const previous=selected;
        selected=index;
        cancelAnimationFrame(frame);
        markerStart=previous<0?undefined:markerX;
        for(const [i,slot] of slots.entries()){
            poses[i].from=poses[i].open;
            const active=i===selected;
            slot.slot.classList.toggle('is-selected',active);
            slot.hit.setAttribute('aria-pressed',String(active));
            slot.hit.style.zIndex=active?'5':'4';
            effect(slot,active);
        }
        updateTitle();
        start=immediate||reduced.matches?performance.now()-650:null;
        if(immediate||reduced.matches)draw(performance.now());
        else frame=requestAnimationFrame(draw);
    }
    function close(animate=true){choose(-1,!animate);}
    function select(index,scroll=false){
        if(disposed||section.dataset.collectionReady!=='true'||index===selected)return;
        choose(index);
        if((scroll||innerWidth<=760)&&SIZE.scene*scale>viewportWidth){
            const dest=slots.map((_,i)=>({...pose(),open:Number(i===index)}));
            project(dest);
            viewport.scrollTo({left:dest[index].face*scale-viewportWidth/2,behavior:reduced.matches?'instant':'smooth'});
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
            slot.reflect((event.clientX-rect.x)/rect.width*2-1,(event.clientY-rect.y)/rect.height*2-1,Math.cos(slot.angle*Math.PI/180));
        }
        if(hit){
            const index=Number(hit.dataset.categoryIndex);
            if(index!==selected)void select(index);
        }
        else if ((selected >= 0) && event.clientY<viewport.getBoundingClientRect().bottom-46) close();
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
        scale=space.getBoundingClientRect().height/594;
        viewportWidth=viewport.clientWidth;
        const width=SIZE.scene*scale;
        markerOrigin=(inner.clientWidth-Math.min(width,viewportWidth))/2;
        const top=titleBand.offsetTop+titleBand.offsetHeight-2;
        space.style.width=width+'px';
        scene.style.width=SIZE.scene+'px';
        scene.style.setProperty('--collection-scale',scale);
        marker.style.top=top+'px';
        if(initialLayout){
            choose(-1,true);
            if(innerWidth<=760)viewport.scrollLeft=Math.max(0,poses[0].left*scale-16);
        }else placeMarker();
        initialLayout = false;
    }
    const observer = new IntersectionObserver(entries => {
        section.classList.toggle('is-in-view',entries[0].isIntersecting);
        if (!entries[0].isIntersecting) close(false);
    });
    observer.observe(section);
    window.addEventListener('resize', resize, { passive: true, signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) close(false); }, { signal });
    reduced.addEventListener('change',()=>choose(selected,true),{signal});
    resize();
    section.dataset.collectionReady='loading';
    // The spines are native HTML surfaces. Publish each as it decodes.
    // Prepare all seven scenes and overlays before enabling selection.
    async function prepare(){
        const spines=[...scene.querySelectorAll('.spine [data-source]')];
        await prepareImages(spines,load,signal);
        if(disposed)return;
        const images=[...scene.querySelectorAll('[data-source]')];
        await Promise.all([prepareImages(images,load,signal),ambience.prepare()]);
        if(disposed)return;
        await new Promise(requestAnimationFrame);
        if(disposed)return;
        for(const slot of slots)slot.hit.disabled=false;
        section.dataset.collectionReady='true';
        performance.mark('aurea:genres-ready');
    }
    prepare().catch(error=>{
        if(disposed)return;
        section.dataset.collectionReady='fallback';
        console.warn('Coleção indisponível.',error.message);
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
        cancelAnimationFrame(pointerFrame);cancelAnimationFrame(frame);
        assets.clear();
        for(const canvas of scene.querySelectorAll('canvas'))canvas.width=0;
        for(const slot of slots){effect(slot,false);slot.slot.classList.remove('is-selected');slot.hit.disabled=true;}
        section.classList.remove('is-in-view');
        observer.disconnect();abort.abort();
    }
    return {dispose};
}
