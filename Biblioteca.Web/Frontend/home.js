import {sign} from './signature.js';
const root = document.querySelector('[data-book-experience]');
const navigation=performance.getEntriesByType('navigation')[0];
if(navigation?.type==='reload'&&!location.hash){
    history.scrollRestoration='manual';
}
const components=[];
let secondary=Promise.resolve();
function onApproach(element,load,margin){
    if(!element)return;
    let pending=false;
    const observer=new IntersectionObserver(entries=>{
        if(pending||!entries.some(entry=>entry.isIntersecting))return;
        pending=true;
        secondary=secondary.catch(()=>{}).then(async()=>{
            await sceneStartup;
            if(element.getBoundingClientRect().bottom<0){pending=false;return;}
            const component=await load(element);
            if(component)components.push(component);
            await component?.ready;
            observer.disconnect();
        }).catch(error=>{
            pending=false;
            console.warn('A prévia permanece disponível.',error.message);
        });
    },{rootMargin:margin});
    observer.observe(element);
    components.push({dispose:()=>observer.disconnect()});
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
        if(!globalThis.DecompressionStream)throw new Error('A prévia estática é usada neste navegador');
        const environment=fetch('/assets/home/institutional/silver/studio-r187.bin?v='+__BOOK_VERSION__,{signal:sceneAbort.signal})
            .then(response=>{
                if(!response.ok)throw new Error('Mapa de iluminação indisponível');
                return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
            });
        environment.catch(()=>{});
        const fonts=Promise.all(['400 100px Allura','400 74px "Brygada 1918"','500 74px "Brygada 1918"']
            .map(font=>document.fonts.load(font))).then(loaded=>{
                if(loaded.some(faces=>!faces.length))throw new Error('Fontes editoriais indisponíveis');
                performance.mark('aurea:fonts-ready');
            });
        const { BookScene } = await import('./scene.js');
        performance.mark('aurea:module-ready');
        scene = new BookScene(root, {
            environment, reduced:reduced.matches, onChapterChange:updateNavigation,
            onFailure: () => {
                document.body.classList.remove('webgl-ready');
                document.body.classList.add('no-webgl');
            }
        });
        const current=scene;
        await Promise.all([current.start(),fonts]);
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

const sceneStartup=root?start():Promise.resolve();
onApproach(document.querySelector('#categorias'),async element=>{
    const module=await import('./categories.js');
    return module.mountCategories(element);
},'100% 0px');
onApproach(document.querySelector('.exhibition'),async element=>{
    const module=await import('./collection.js');
    return module.exhibit(element);
},'45% 0px');

reduced.addEventListener('change', () => scene?.setReduced(reduced.matches));

window.addEventListener('pagehide', event => {
    history.scrollRestoration='auto';
    if(event.persisted)return;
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

