var r=document.querySelector("[data-book-experience]");if(r&&r.querySelector("#inicio")?.dataset.heroVersion!=="5"){let e=document.createElement("template");e.innerHTML=`<section id="inicio" class="story-chapter hero-chapter" data-hero-version="5" aria-labelledby="hero-title">\r
        <div class="chapter-sticky hero-sticky">\r
            <h1 id="hero-title">\xC1urea</h1>\r
            <div class="hero-fallback" aria-hidden="true">\r
                <svg viewBox="0 0 212 310" role="presentation">\r
                    <path class="fallback-cloth" d="M3 0H209Q212 0 212 3V307Q212 310 209 310H3Q0 310 0 307V3Q0 0 3 0Z" />\r
                    <path class="fallback-ivory" d="M0 120C55 175 150 202 212 241V310H0Z" />\r
                    <path class="fallback-gold" d="M0 120C55 175 150 202 212 241M92 284H120" />\r
                    <g class="fallback-print" text-anchor="middle"><text x="106" y="242" font-size="23">Biblioteca</text><text x="106" y="268" font-size="34">\xC1urea</text></g>\r
                </svg>\r
            </div>\r
        </div>\r
        <div class="hero-interface">\r
            <p class="hero-note">Uma biblioteca virtual<br /><i>feita para voc\xEA.</i></p>\r
            <a class="hero-continue" href="#sobre">CONTINUE A LEITURA <span aria-hidden="true">\u2193</span></a>\r
            <div class="hero-finishes" role="group" aria-label="Cor da encaderna\xE7\xE3o">\r
                <div class="finish-buttons">\r
                    <button type="button" data-finish="midnight" aria-label="Midnight" aria-pressed="true" disabled><span></span></button>\r
                    <button type="button" data-finish="vinho" aria-label="Vinho" aria-pressed="false" disabled><span></span></button>\r
                    <button type="button" data-finish="dourado" aria-label="Dourado" aria-pressed="false" disabled><span></span></button>\r
                </div>\r
                <button type="button" class="finish-name" data-auto-colors aria-pressed="false" aria-label="Pausar altern\xE2ncia autom\xE1tica de cores" title="Pausar altern\xE2ncia autom\xE1tica de cores" disabled><span data-finish-name>MIDNIGHT</span><span class="auto-symbol" aria-hidden="true">\u2161</span></button>\r
            </div>\r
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
    `;let t=r.querySelector("#inicio"),o=r.querySelector("#sobre");t.before(e.content),t.remove(),o?.remove();let a=r.querySelector(".visual-stage"),c=r.querySelector(".books-canvas");a.after(c),c.setAttribute("aria-hidden","true"),a.replaceChildren()}document.querySelector('.main-nav a[href="#sobre"]')?.replaceChildren(document.createTextNode("Sobre"));var u=matchMedia("(prefers-reduced-motion: reduce)"),s=document.querySelector("#acesso");document.querySelector("[data-open-access]")?.addEventListener("click",e=>{e.preventDefault(),s?.showModal()});s?.querySelector(".dialog-close")?.addEventListener("click",()=>s.close());s?.addEventListener("click",e=>{if(e.target===s){let t=s.getBoundingClientRect();(e.clientX<t.left||e.clientX>t.right||e.clientY<t.top||e.clientY>t.bottom)&&s.close()}});var i=document.querySelector("#access-form");i?.addEventListener("submit",async e=>{e.preventDefault();let t=document.querySelector("#access-status"),o=i.querySelector("button");o.disabled=!0,t.textContent="Conectando\u2026";try{let a=await fetch("/api/v1/auth/antiforgery-token",{credentials:"same-origin"});if(!a.ok)throw new Error("N\xE3o foi poss\xEDvel conectar. Tente novamente.");let c=await a.json(),m=new FormData(i),d=await fetch("/api/v1/auth/login",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json",[c.headerName]:c.requestToken},body:JSON.stringify({identificador:m.get("identificador"),senha:m.get("senha"),lembrarMe:!1})});if(!d.ok)throw new Error(d.status===429?"Muitas tentativas. Aguarde antes de tentar novamente.":"N\xE3o foi poss\xEDvel entrar. Verifique seu acesso.");let p=await d.json();location.assign(p.papel==="Administrador"?"/Dashboard":"/Catalogo")}catch(a){t.textContent=a.message}finally{o.disabled=!1;let a=i.querySelector("[name=senha]");a&&(a.value="")}});var l=document.querySelector("#categorias");if(l){let e=new IntersectionObserver(t=>{t.some(o=>o.isIntersecting)&&(e.disconnect(),import("./categories-AMVTI2GT.js").then(o=>o.mountCategories(l)).catch(o=>console.error("N\xE3o foi poss\xEDvel carregar a cole\xE7\xE3o de categorias.",o)))},{rootMargin:"100% 0px"});e.observe(l)}var n;async function f(){try{performance.mark("aurea:loading"),await document.fonts.ready,performance.mark("aurea:fonts-ready");let{BookScene:e}=await import("./scene-2YU4YVTG.js");performance.mark("aurea:module-ready"),n=new e(r,{reduced:u.matches,onFailure:()=>{document.body.classList.remove("webgl-ready"),document.body.classList.add("no-webgl")}}),await n.start(),document.body.classList.add("webgl-ready"),performance.mark("aurea:ready")}catch(e){n?.dispose(),n=null,document.body.classList.add("no-webgl"),console.warn("A apresenta\xE7\xE3o 3D est\xE1 indispon\xEDvel; a navega\xE7\xE3o permanece dispon\xEDvel.",e.message)}}r&&f();u.addEventListener("change",()=>n?.setReduced(u.matches));window.addEventListener("pagehide",()=>{n?.dispose(),n=null});window.addEventListener("pageshow",e=>{e.persisted&&!n&&f()});
