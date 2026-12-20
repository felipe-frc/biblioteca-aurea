// Local production-browser evidence. Each launch owns an ephemeral browser profile.
import {chromium} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
const base=process.env.BASE_URL||'http://127.0.0.1:5127';
const out=process.env.EVIDENCE_DIR||'TestResults/sanitation/browser';
const historical=process.env.AUDIT_REFERENCE==='1';
await mkdir(out,{recursive:true});
let server;
if(process.env.AUDIT_SERVER_PROJECT){
    const project=resolve(process.env.AUDIT_SERVER_PROJECT);
    const contentRoot=process.env.AUDIT_PUBLISHED_DIR?resolve(process.env.AUDIT_PUBLISHED_DIR):resolve(project,'Biblioteca.Web');
    const assembly=process.env.AUDIT_PUBLISHED_DIR?resolve(contentRoot,'Biblioteca.Web.dll'):resolve(contentRoot,'bin/Release/net10.0/Biblioteca.Web.dll');
    server=spawn('dotnet',[assembly,'--urls',base,'--environment','Development'],{
        cwd:contentRoot,windowsHide:true,stdio:'ignore',env:{...process.env,
            Serilog__WriteTo__2__Args__path:resolve(out,'log-.clef'),ConnectionStrings__DefaultConnection:'Data Source='+resolve(out,'audit.db'),
            DataProtection__KeysDirectory:resolve(out,'keys'),BootstrapAdmin__ResetExistingPassword:'false'}
    });
    let ready=false;
    for(let n=0;n<120;n++){
        try{if((await fetch(base+'/health/live',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}
        await new Promise(r=>setTimeout(r,500));
    }
    if(!ready){server.kill();throw Error('Servidor local indisponível em '+base);}
}
const browser=await chromium.launch({channel:process.platform==='win32'?'chrome':undefined,headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1});
const page=await context.newPage();
const errors=[],network=[],failed=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')failed.push({url:r.url(),error:r.failure()?.errorText});});
page.on('response',r=>network.push({url:r.url(),status:r.status(),type:r.headers()['content-type']}));
await page.addInitScript(()=>{
    window.__THREE_DEVTOOLS__=new EventTarget();
    window.__graphics={renderers:[],uploads:[],programs:[],tasks:[]};
    new PerformanceObserver(l=>__graphics.tasks.push(...l.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true});
    __THREE_DEVTOOLS__.addEventListener('observe',e=>{
        const r=e.detail;if(!r.isWebGLRenderer)return;
        __graphics.renderers.push(r);
        const upload=r.initTexture;r.initTexture=function(...args){const at=performance.now();try{return upload.apply(this,args);}finally{__graphics.uploads.push(performance.now()-at);}};
        const compile=r.compileAsync;r.compileAsync=async function(...args){const at=performance.now();try{return await compile.apply(this,args);}finally{__graphics.programs.push(performance.now()-at);}};
    });
});
const cdp=await context.newCDPSession(page);
await cdp.send('Network.enable');
let transferred=0;cdp.on('Network.loadingFinished',e=>transferred+=e.encodedDataLength);
const sample=async(name,action,duration=1200)=>{
    await page.evaluate(()=>{window.__frames=[];const frames=__frames;let previous=performance.now();requestAnimationFrame(function tick(now){if(now>previous)frames.push(now-previous);previous=now;if(__frames===frames)requestAnimationFrame(tick);});});
    if(action)await action();
    await page.waitForTimeout(duration);
    return page.evaluate(name=>{
        const f=__frames.slice().sort((a,b)=>a-b),q=p=>f[Math.floor((f.length-1)*p)]??null;
        __frames=null;return {name,max:f.at(-1),lost:f.reduce((n,v)=>n+Math.max(0,Math.round(v/16.667)-1),0),count:f.length,median:q(.5),p95:q(.95),p99:q(.99),fps:f.length?1000*f.length/f.reduce((a,b)=>a+b,0):0};
    },name);
};
const startup=async()=>{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.body.classList.contains('webgl-ready'),null,{timeout:90000});
    await page.waitForFunction(()=>document.querySelector('.books-canvas')?.dataset.motion==='settled',null,{timeout:60000});
    return page.evaluate(()=>{
        const gl=document.querySelector('.books-canvas').getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');
        return {marks:performance.getEntriesByType('mark').map(m=>({name:m.name,time:m.startTime})),navigation:performance.getEntriesByType('navigation')[0].toJSON(),
            backend:{api:'WebGL2',renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),vendor:debug?gl.getParameter(debug.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR)},
            browser:navigator.userAgent,cores:navigator.hardwareConcurrency,memory:navigator.deviceMemory};
    });
};
try{
    const cold=await startup();
    await page.screenshot({path:out+'/hero.png'});
    const warm=await startup();
    const samples=[await sample('hero',()=>page.mouse.move(720,450),1800)];
    const story=async p=>{
        await page.evaluate(p=>new Promise(done=>{scrollTo({top:window.__aureaMetrics.scrollLength*p,behavior:'instant'});requestAnimationFrame(()=>requestAnimationFrame(()=>done()));}),p);
        await page.waitForFunction(()=>document.querySelector('.books-canvas').dataset.motion==='settled');
    };
    samples.push(await sample('rotation',()=>story(.28),100),await sample('opening',()=>story(.54),100));
    await page.screenshot({path:out+'/opening.png'});
    samples.push(await sample('page-turn',()=>story(.68),100),await sample('finish',()=>story(.74),100),await sample('reverse',()=>story(.02),100));
    await story(.74);
    await page.screenshot({path:out+'/reading.png'});
    const shelf=async()=>{
        await page.locator('#categorias').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
        await page.waitForFunction(()=>document.querySelector('#categorias').dataset.collectionReady==='true',null,{timeout:90000});
    };
    samples.push(await sample('shelf',shelf,250));
    for(let i=0;i<7;i++){
        samples.push(await sample('universe-'+i,()=>page.locator('.category-hit').nth(i).focus()));
        if(i===0||i===3||i===5)await page.screenshot({path:out+'/universe-'+i+'.png'});
    }
    samples.push(await sample('interrupt',async()=>{
        for(const i of [2,5,1,3,0,6]){await page.locator('.category-hit').nth(i).focus();await page.waitForTimeout(90);}
    },600));
    const memory=()=>page.evaluate(()=>({heap:performance.memory?.usedJSHeapSize,renderers:__graphics.renderers.map(r=>({textures:r.info.memory.textures,geometries:r.info.memory.geometries,calls:r.info.render.calls,triangles:r.info.render.triangles,programs:r.info.programs.length}))}));
    const before=await memory();
    if(!historical){
    samples.push(await sample('arrival',async()=>{await page.locator('#acervo').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
    await page.waitForFunction(()=>document.querySelector('.exhibition').dataset.renderState==='ready',null,{timeout:90000});
    },200));
    samples.push(await sample('collection',async()=>{await page.mouse.move(650,450);await page.mouse.wheel(400,0);}));
    await page.screenshot({path:out+'/collection.png'});
    }
    const cycles=[];
    for(let n=0;n<3;n++){
        await story(.54);await story(.70);await shelf();
        for(let i=0;i<7;i++)await page.locator('.category-hit').nth(i).focus();
        if(!historical)await page.locator('#acervo').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
        await page.waitForTimeout(600);cycles.push(await memory());
    }
    if(!historical)await page.locator('#epilogo').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
    await page.waitForTimeout(1300);
    await page.screenshot({path:out+'/signature.png'});
    const resources=await page.evaluate(()=>({resources:performance.getEntriesByType('resource').map(r=>({name:r.name,encoded:r.encodedBodySize,decoded:r.decodedBodySize,transfer:r.transferSize,duration:r.duration})),uploads:__graphics.uploads,programs:__graphics.programs,tasks:__graphics.tasks}));
    await page.setViewportSize({width:390,height:844});await story(0);
    await page.screenshot({path:out+'/mobile.png'});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    const cssComparison=[];
    if(process.env.BASELINE_CSS){
        // A separate context permits fixture styles; the runtime audit above keeps CSP enforced.
        const cssContext=await browser.newContext({bypassCSP:true});
        const cssPage=await cssContext.newPage();
        const original=(await readFile(process.env.BASELINE_CSS,'utf8')).replace(/@import[^;]+;/g,'');
        const current=(await readFile('Biblioteca.Web/wwwroot/css/site.css','utf8')).replace(/@import[^;]+;/g,'');
        for(const route of ['/Catalogo','/admin/login']){
            await cssPage.goto(base+route);
            await cssPage.evaluate(async()=>{const link=document.createElement('link');link.rel='stylesheet';link.href='/css/identity.css';await new Promise(done=>{link.onload=done;document.head.append(link);});await document.fonts.ready;});
            for(const width of [320,390,820,1440]){
                await cssPage.setViewportSize({width,height:900});
                const comparison=await cssPage.evaluate(async({original,current})=>{
                    const link=document.querySelector('link[href*="/css/site.css"]');
                    const sheet=[...document.styleSheets].find(s=>s.ownerNode===link);sheet.disabled=true;
                    const style=document.createElement('style');document.head.append(style);
                    const snapshot=()=>[...document.querySelectorAll('body,body *')].filter(e=>!e.matches('style,script')).map(e=>['','::before','::after'].map(p=>{
                        const s=getComputedStyle(e,p||null);return Object.fromEntries([...s].filter(k=>!k.startsWith('--')).map(k=>[k,s.getPropertyValue(k)]));
                    }));
                    style.textContent=original;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const before=snapshot();
                    style.textContent=current;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const after=snapshot();
                    style.remove();sheet.disabled=false;
                    const differences=[];
                    before.forEach((states,i)=>states.forEach((properties,p)=>{for(const [k,v] of Object.entries(properties))if(v!==after[i][p][k])differences.push({node:i,pseudo:p,property:k,before:v,after:after[i][p][k]});}));
                    return {elements:before.length,differences};
                },{original,current});
                cssComparison.push({route,width,...comparison});
            }
        }
        await cssContext.close();
        if(cssComparison.some(c=>c.differences.length))errors.push('Computed inner-page styles changed after legacy CSS removal.');
    }
    const legacyRequests=network.filter(r=>/\/institutional\/ophelia\//.test(r.url));
    let slowNetwork;
    if(process.env.AUDIT_SLOW==='1'){
        const slowContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
        const slowPage=await slowContext.newPage(),slowErrors=[];
        slowPage.on('pageerror',e=>slowErrors.push(e.message));
        const slowCdp=await slowContext.newCDPSession(slowPage);
        await slowCdp.send('Network.enable');
        await slowCdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:400000,uploadThroughput:100000});
        const at=Date.now();await slowPage.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
        const navigation=await slowPage.locator('.hero-catalog').isVisible();
        const engine=await slowPage.locator('.books-canvas').evaluate(el=>el.dataset.engine||null);
        await slowPage.waitForFunction(()=>document.body.classList.contains('webgl-ready'),null,{timeout:150000});
        slowNetwork={latencyMs:150,downloadBytesPerSecond:400000,navigationBefore3D:navigation,engineAtNavigation:engine,readyMs:Date.now()-at,errors:slowErrors};
        if(!navigation||slowErrors.length)errors.push('Slow-network navigation failed.');
        await slowPage.screenshot({path:out+'/slow-mobile.png'});await slowContext.close();
    }
    const report={base,historical,cold,warm,samples,memory:{before,cycles,after:await memory()},transferred,network,failed,errors,overflow,legacyRequests,cssComparison,slowNetwork,...resources};
    await writeFile(out+'/audit.json',JSON.stringify(report,null,2));
    console.log(JSON.stringify({out,errors,failed,overflow,transferred,samples}));
    if(errors.length||failed.length||network.some(r=>r.status>=400)||overflow||(!historical&&process.env.AUDIT_ALLOW_LEGACY!=='1'&&legacyRequests.length))process.exitCode=1;
}finally{await context.close();await browser.close();server?.kill();}
