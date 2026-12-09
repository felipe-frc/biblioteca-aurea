const root = document.querySelector('[data-book-experience]');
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

const items = [...document.querySelectorAll('[data-category]')];
let active = 0;
let mobileSelected = -1;
let scene;

function select(index, transient = false) {
    if (!items.length) return;
    active = (index + items.length) % items.length;
    const item = items[active];
    items.forEach((entry, i) => entry.classList.toggle('is-active', i === active));

    const titleEl = document.querySelector('[data-category-title]');
    const descEl = document.querySelector('[data-category-description]');
    const numEl = document.querySelector('[data-category-number]');
    if (titleEl) titleEl.textContent = item.dataset.name;
    if (descEl) descEl.textContent = item.dataset.description;
    if (numEl) numEl.textContent = `${String(active + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;

    const link = document.querySelector('.category-visit');
    if (link) {
        link.href = item.dataset.url || link.dataset.defaultUrl || '/Catalogo';
    }
    const unavailable = document.querySelector('.category-unavailable');
    if (unavailable) unavailable.hidden = !!item.dataset.url;

    scene?.select(active, transient);
}

items.forEach((item, i) => {
    item.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        select(i, true);
    });
    item.addEventListener('pointerleave', event => {
        if (event.pointerType === 'touch') return;
        scene?.release();
    });

    const control = item.querySelector('.category-control');
    control?.addEventListener('focus', () => select(i, true));
    control?.addEventListener('blur', () => scene?.release());
    control?.addEventListener('click', event => {
        const isTouch = matchMedia('(pointer: coarse)').matches || innerWidth <= 760;
        if (isTouch) {
            if (control.tagName === 'A') event.preventDefault();
            if (mobileSelected === i) {
                mobileSelected = -1;
                scene?.release();
            } else {
                mobileSelected = i;
                select(i, true);
            }
        } else {
            select(i, true);
        }
    });
    control?.addEventListener('keydown', event => {
        const direction = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (direction) {
            event.preventDefault();
            items[(i + direction + items.length) % items.length].querySelector('.category-control')?.focus();
        }
        if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault();
            items[event.key === 'Home' ? 0 : items.length - 1].querySelector('.category-control')?.focus();
        }
    });
});

select(0, false);

async function start() {
    try {
        performance.mark('aurea:loading');
        await document.fonts.ready;
        performance.mark('aurea:fonts-ready');
        const { BookScene } = await import('./scene.js');
        performance.mark('aurea:module-ready');
        scene = new BookScene(
            root,
            items.map(e => ({ ...e.dataset })),
            {
                reduced: reduced.matches,
                onSelect: i => {
                    mobileSelected = i;
                    select(i, true);
                },
                onVisit: i => {
                    const url = items[i]?.dataset.url;
                    if (url) location.assign(url);
                },
                onFailure: () => {
                    document.body.classList.remove('webgl-ready');
                    document.body.classList.add('no-webgl');
                }
            }
        );
        scene.start();
        document.body.classList.add('webgl-ready');
        performance.mark('aurea:ready');
    } catch (error) {
        document.body.classList.add('no-webgl');
        console.warn('A apresentação 3D está indisponível; a navegação permanece disponível.', error.message);
    }
}

if (root) start();

reduced.addEventListener('change', () => {
    scene?.dispose();
    scene = null;
    document.body.classList.remove('webgl-ready', 'no-webgl');
    start();
});

window.addEventListener('pagehide', () => {
    scene?.dispose();
    scene = null;
});

window.addEventListener('pageshow', event => {
    if (event.persisted && !scene) start();
});
