var n=document.querySelector("[data-book-experience]");if(n&&n.querySelector("#inicio")?.dataset.heroVersion!=="ophelia"){let e=document.createElement("template");e.innerHTML=`<section id="inicio" class="story-chapter hero-chapter" data-hero-version="ophelia" aria-labelledby="hero-title">\r
        <div class="chapter-sticky hero-sticky"><div class="hero-fallback" aria-hidden="true"><img src="/assets/home/institutional/ophelia/front-albedo.png" width="1024" height="1479" alt="" fetchpriority="high" /></div></div>\r
        <div class="hero-interface">\r
            <h1 id="hero-title" class="hero-note">Uma biblioteca virtual<br /><i>feita para voc\xEA.</i></h1>\r
            <a class="hero-catalog" href="/Catalogo">Explorar o acervo <span aria-hidden="true">\u2192</span></a>\r
            <a class="hero-scroll" href="#sobre" aria-label="Continue a leitura, Sobre a Biblioteca \xC1urea"><span aria-hidden="true">\u2193</span></a>\r
        </div>\r
    </section>\r
\r
    <section id="sobre" class="story-chapter about-chapter" aria-label="Sobre a Biblioteca \xC1urea">\r
        <div class="reading-transcript" data-reading-transcript>\r
            <article class="reading-page" data-paper="letter" aria-labelledby="letter-title">\r
                <h2 id="letter-title">Caro leitor,</h2>\r
                <p>Seja bem-vindo \xE0 Biblioteca \xC1urea.</p>\r
                <p>Este espa\xE7o foi criado para quem encontra na leitura novas formas de descobrir, aprender e imaginar.</p>\r
                <p>Aqui, voc\xEA poder\xE1 explorar nosso acervo, conhecer diferentes universos liter\xE1rios e realizar empr\xE9stimos online.</p>\r
                <p>Que cada p\xE1gina seja o in\xEDcio de uma nova descoberta.</p>\r
                <p class="salutation">Boa leitura,</p>\r
                <p class="signature">Biblioteca \xC1urea</p>\r
                <span class="reading-folio">01</span>\r
            </article>\r
            <article class="reading-page" data-paper="guide" aria-labelledby="guide-title">\r
                <h2 id="guide-title">Como funciona</h2>\r
                <ol class="reading-steps">\r
                    <li><span class="roman">I</span><div><h3>Explore o acervo</h3><p>Descubra obras e diferentes g\xEAneros liter\xE1rios.</p></div></li>\r
                    <li><span class="roman">II</span><div><h3>Escolha sua leitura</h3><p>Encontre a obra que desperta sua curiosidade.</p></div></li>\r
                    <li><span class="roman">III</span><div><h3>Realize o empr\xE9stimo</h3><p>Solicite seu livro pela plataforma.</p></div></li>\r
                    <li><span class="roman">IV</span><div><h3>Minha biblioteca</h3><p>Acompanhe e gerencie seus empr\xE9stimos.</p></div></li>\r
                </ol>\r
                <span class="reading-folio">02</span>\r
            </article>\r
        </div>\r
    </section>\r
\r
    `;let t=n.querySelector("#inicio"),o=n.querySelector("#sobre");t.before(e.content),t.remove(),o?.remove();let a=n.querySelector(".visual-stage"),d=n.querySelector(".books-canvas"),s=document.createElement("div");s.className="institutional-scene",s.setAttribute("aria-hidden","true");let c=document.createElement("div");c.className="institutional-sticky",s.append(c),n.prepend(s),c.append(a,d),a.replaceChildren()}document.querySelector('.main-nav a[href="#sobre"]')?.replaceChildren(document.createTextNode("Sobre"));var m=matchMedia("(prefers-reduced-motion: reduce)"),i=document.querySelector("#acesso");document.querySelector("[data-open-access]")?.addEventListener("click",e=>{e.preventDefault(),i?.showModal()});i?.querySelector(".dialog-close")?.addEventListener("click",()=>i.close());i?.addEventListener("click",e=>{if(e.target===i){let t=i.getBoundingClientRect();(e.clientX<t.left||e.clientX>t.right||e.clientY<t.top||e.clientY>t.bottom)&&i.close()}});var l=document.querySelector("#access-form");l?.addEventListener("submit",async e=>{e.preventDefault();let t=document.querySelector("#access-status"),o=l.querySelector("button");o.disabled=!0,t.textContent="Conectando\u2026";try{let a=await fetch("/api/v1/auth/antiforgery-token",{credentials:"same-origin"});if(!a.ok)throw new Error("N\xE3o foi poss\xEDvel conectar. Tente novamente.");let d=await a.json(),s=new FormData(l),c=await fetch("/api/v1/auth/login",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json",[d.headerName]:d.requestToken},body:JSON.stringify({identificador:s.get("identificador"),senha:s.get("senha"),lembrarMe:!1})});if(!c.ok)throw new Error(c.status===429?"Muitas tentativas. Aguarde antes de tentar novamente.":"N\xE3o foi poss\xEDvel entrar. Verifique seu acesso.");let f=await c.json();location.assign(f.papel==="Administrador"?"/Dashboard":"/Catalogo")}catch(a){t.textContent=a.message}finally{o.disabled=!1;let a=l.querySelector("[name=senha]");a&&(a.value="")}});var u=document.querySelector("#categorias");if(u){let e=new IntersectionObserver(t=>{t.some(o=>o.isIntersecting)&&(e.disconnect(),import("./categories-FGVW4ZAS.js").then(o=>o.mountCategories(u)).catch(o=>console.error("N\xE3o foi poss\xEDvel carregar a cole\xE7\xE3o de categorias.",o)))},{rootMargin:"100% 0px"});e.observe(u)}var r;async function p(){try{performance.mark("aurea:loading"),await document.fonts.ready,performance.mark("aurea:fonts-ready");let{BookScene:e}=await import("./scene-OSMHY5G7.js");performance.mark("aurea:module-ready"),r=new e(n,{reduced:m.matches,onFailure:()=>{document.body.classList.remove("webgl-ready"),document.body.classList.add("no-webgl")}}),await r.start(),document.body.classList.add("webgl-ready"),performance.mark("aurea:ready")}catch(e){r?.dispose(),r=null,document.body.classList.add("no-webgl"),console.warn("A apresenta\xE7\xE3o 3D est\xE1 indispon\xEDvel; a navega\xE7\xE3o permanece dispon\xEDvel.",e.message)}}n&&p();m.addEventListener("change",()=>r?.setReduced(m.matches));window.addEventListener("pagehide",()=>{r?.dispose(),r=null});window.addEventListener("pageshow",e=>{e.persisted&&!r&&p()});
