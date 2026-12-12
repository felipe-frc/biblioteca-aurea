const root = document.querySelector('[data-book-experience]');
// Canonical markup is injected at build time from Index.cshtml. This branch only
// enhances an older running MVC view; the current Razor needs no reconstruction.
if (root && root.querySelector('#inicio')?.dataset.heroVersion !== 'ophelia') {
    const template = document.createElement('template');
    template.innerHTML = __HERO_MARKUP__;
    const oldHero = root.querySelector('#inicio');
    const oldAbout = root.querySelector('#sobre');
    oldHero.before(template.content);
    oldHero.remove(); oldAbout?.remove();
    const stage = root.querySelector('.visual-stage');
    const canvas = root.querySelector('.books-canvas');
    const boundary=document.createElement('div');boundary.className='institutional-scene';boundary.setAttribute('aria-hidden','true');
    const sticky=document.createElement('div');sticky.className='institutional-sticky';boundary.append(sticky);root.prepend(boundary);sticky.append(stage,canvas);stage.replaceChildren();
}
document.querySelector('.main-nav a[href="#sobre"]')?.replaceChildren(document.createTextNode('Sobre'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = document.querySelector('#acesso');

document.querySelector('[data-open-access]')?.addEventListener('click', event => {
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

const categoriesRoot = document.querySelector('#categorias');
if (categoriesRoot) {
    const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        void import('./categories.js').then(module => module.mountCategories(categoriesRoot))
            .catch(error => console.error('Não foi possível carregar a coleção de categorias.', error));
    }, { rootMargin: '100% 0px' });
    observer.observe(categoriesRoot);
}

let scene;

async function start() {
    try {
        performance.mark('aurea:loading');
        await document.fonts.ready;
        performance.mark('aurea:fonts-ready');
        const { BookScene } = await import('./scene.js');
        performance.mark('aurea:module-ready');
        scene = new BookScene(root, {
            reduced: reduced.matches,
            onFailure: () => {
                document.body.classList.remove('webgl-ready');
                document.body.classList.add('no-webgl');
            }
        });
        await scene.start();
        document.body.classList.add('webgl-ready');
        performance.mark('aurea:ready');
    } catch (error) {
        scene?.dispose(); scene = null;
        document.body.classList.add('no-webgl');
        console.warn('A apresentação 3D está indisponível; a navegação permanece disponível.', error.message);
    }
}

if (root) start();

reduced.addEventListener('change', () => scene?.setReduced(reduced.matches));

window.addEventListener('pagehide', () => {
    scene?.dispose();
    scene = null;
});

window.addEventListener('pageshow', event => {
    if (event.persisted && !scene) start();
});
