import {sign} from './signature.js';
const root = document.querySelector('[data-book-experience]');
const navigation=performance.getEntriesByType('navigation')[0];
if(navigation?.type==='reload'&&!location.hash){
    history.scrollRestoration='manual';
}
const components=[];
const lifetime=new AbortController();
function onApproach(element,load,margin){
    if(!element)return;
    const observer=new IntersectionObserver(entries=>{
        if(!entries.some(entry=>entry.isIntersecting))return;
        observer.disconnect();
        load(element).then(component=>{
            if(!component)return;
            if(lifetime.signal.aborted)component.dispose();
            else components.push(component);
        }).catch(error=>{
            if(!lifetime.signal.aborted)console.warn('Navegação editorial disponível.',error.message);
        });
    },{rootMargin:margin});
    observer.observe(element);
    lifetime.signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
}
const navigationLinks=[...document.querySelectorAll('.main-nav a[href^="#"]')];
const header=document.querySelector('.press-header');
const chapters=['epilogo','acervo','categorias'].map(id=>document.getElementById(id));
let activeChapter, headerHeight = header?.offsetHeight || 78, navFrame = 0;
function updateNavigation(){
    const threshold=Math.max(innerHeight*.27,headerHeight+2);
    const covered=String(scrollY>40);
    const chapter=chapters.find(element=>element.getBoundingClientRect().top<=threshold)?.id ?? (document.body.classList.contains('webgl-ready')
        ? (Number(root.querySelector('canvas').dataset.progress)>=.63?'sobre':'inicio')
        : (document.getElementById('sobre').getBoundingClientRect().top<=innerHeight*.36?'sobre':'inicio'));
    if(document.body.dataset.navCovered!==covered)document.body.dataset.navCovered=covered;
    if(activeChapter===chapter)return;
    activeChapter=chapter;
    for(const link of navigationLinks){
        if(link.hash==='#'+chapter)link.setAttribute('aria-current','page');
        else link.removeAttribute('aria-current');
    }
}
function scheduleNavigation(){
    if(!navFrame)navFrame=requestAnimationFrame(()=>{navFrame=0;updateNavigation();});
}
window.addEventListener('resize',()=>{headerHeight=header?.offsetHeight||78;scheduleNavigation();},{passive:true});
window.addEventListener('scroll',scheduleNavigation,{passive:true});
updateNavigation();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
sign(document.querySelector('.library-link'),reduced);
const closingSignature=document.querySelector('#epilogo .handwrite');
if(closingSignature && !reduced.matches){
    closingSignature.classList.add('awaiting-ink');
    reduced.addEventListener('change',()=>{if(reduced.matches){closingSignature.classList.remove('awaiting-ink');sign(closingSignature,reduced);}});
    const observer=new IntersectionObserver(([entry])=>{
        if(!entry.isIntersecting)return;
        observer.disconnect();
        closingSignature.classList.remove('awaiting-ink');
        sign(closingSignature,reduced);
    },{threshold:.35});
    observer.observe(closingSignature);
}
const dialog = document.querySelector('#acesso');

for(const link of document.querySelectorAll('[data-open-access]'))link.addEventListener('click', event => {
    event.preventDefault();
    dialog?.showModal();
});

dialog?.querySelector('.dialog-close')?.addEventListener('click', () => dialog.close());
dialog?.addEventListener('click', event => {
    if (event.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) {
            dialog.close();
        }
    }
});

const form = document.querySelector('#access-form');
form?.addEventListener('submit', async event => {
    event.preventDefault();
    const status = document.querySelector('#access-status');
    const button = form.querySelector('button');
    button.disabled = true;
    status.textContent = 'Conectando…';
    try {
        const tokenResponse = await fetch('/api/v1/auth/antiforgery-token', { credentials: 'same-origin' });
        if (!tokenResponse.ok) throw new Error('Não foi possível conectar. Tente novamente.');
        const token = await tokenResponse.json();
        const data = new FormData(form);
        const response = await fetch('/api/v1/auth/login', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                [token.headerName]: token.requestToken
            },
            body: JSON.stringify({
                identificador: data.get('identificador'),
                senha: data.get('senha'),
                lembrarMe: false
            })
        });
        if (!response.ok) {
            throw new Error(
                response.status === 429
                    ? 'Muitas tentativas. Aguarde antes de tentar novamente.'
                    : 'Não foi possível entrar. Verifique seu acesso.'
            );
        }
        const session = await response.json();
        location.assign(session.papel === 'Administrador' ? '/Dashboard' : '/Catalogo');
    } catch (error) {
        status.textContent = error.message;
    } finally {
        button.disabled = false;
        const pass = form.querySelector('[name=senha]');
        if (pass) pass.value = '';
    }
});

let scene,sceneAbort;

async function start() {
    try {
        performance.mark('aurea:loading');
        sceneAbort=new AbortController();
        if(!root.querySelector('.books-canvas').getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'}))throw new Error('WebGL indisponível');
        if(!globalThis.DecompressionStream)throw new Error('Descompressão indisponível');
        const binary=async file=>{
            const response=await fetch('/assets/home/institutional/silver/'+file+'?v='+__BOOK_VERSION__,{signal:sceneAbort.signal,priority:'high'});
            if(!response.ok)throw new Error(file);
            return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        };
        const [{BookScene},rig,environment]=await Promise.all([import('./scene.js'),binary('rig.bin'),binary('studio-r187.bin')]);
        if(lifetime.signal.aborted)return;
        performance.mark('aurea:module-ready');
        scene = new BookScene(root, {
            rig,environment, reduced:reduced.matches, onChapterChange:updateNavigation,
            onFailure: () => {
                document.body.classList.remove('webgl-ready');
                document.body.classList.add('no-webgl');
            }
        });
        const current=scene;
        await current.start();
        if(scene!==current||current.disposed)return;
        document.body.classList.add('webgl-ready');
        performance.mark('aurea:ready');
        requestAnimationFrame(()=>requestAnimationFrame(()=>performance.mark('aurea:first-frame')));
    } catch (error) {
        sceneAbort?.abort();
        scene?.dispose(); scene = null;
        document.body.classList.add('no-webgl');
        console.warn('A apresentação 3D está indisponível; a navegação permanece disponível.', error.message);
    }
}

if(root)start();
onApproach(document.querySelector('#categorias'),async element=>{
    const module=await import('./categories.js');
    if(!lifetime.signal.aborted)return module.mountCategories(element);
},'65% 0px');
const gallery=document.querySelector('.exhibition');
if(gallery)import('./collection.js').then(module=>{
    if(lifetime.signal.aborted)return;
    const surface=module.gallerySurface(gallery,lifetime.signal);
    onApproach(gallery,element=>module.exhibit(element,lifetime.signal,surface),'80% 0px');
}).catch(error=>console.warn('O catálogo permanece disponível.',error.message));

reduced.addEventListener('change', () => scene?.setReduced(reduced.matches));

window.addEventListener('pagehide', event => {
    history.scrollRestoration='auto';
    if(event.persisted)return;
    lifetime.abort();
    sceneAbort?.abort();
    for(const component of components)component.dispose();
    scene?.dispose();
    scene = null;
});

window.addEventListener('pageshow', event => {
    if(event.persisted)history.scrollRestoration='auto';
    if(!event.persisted&&navigation?.type==='reload'&&!location.hash){
        requestAnimationFrame(()=>scrollTo({top:0,left:0,behavior:'instant'}));
    }
    if (event.persisted && !scene) start();
});
