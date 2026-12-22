import {chromium} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const label=process.argv[2]||'current',out='TestResults/consolidation-final/'+label;
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:false,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-features=CalculateNativeWinOcclusion']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
const assets=new Map();page.on('response',r=>{if(/\.(png|svg|ttf|css|js)(\?|$)/.test(r.url()))assets.set(r.url(),{url:r.url(),status:r.status()});});
async function shot(name){await page.screenshot({path:out+'/'+name+'.png'});}
async function scroll(p){await page.evaluate(p=>scrollTo({top:__aureaMetrics.scrollLength*p,behavior:'instant'}),p);await page.waitForFunction(p=>Math.abs(+document.querySelector('.books-canvas').dataset.progress-p)<.001,p);await page.waitForTimeout(250);}
try{
    await page.goto(process.env.BASE_URL||'http://127.0.0.1:5099/');
    await page.waitForFunction(()=>document.body.classList.contains('webgl-ready'));
    await page.waitForTimeout(1800);await shot('hero');
    const metrics=await page.evaluate(()=>{
        const style=e=>{const s=getComputedStyle(e);return {text:e.textContent.trim(),font:s.font,fontFamily:s.fontFamily,lineHeight:s.lineHeight,letterSpacing:s.letterSpacing,box:e.getBoundingClientRect().toJSON()};};
        return {nav:style(document.querySelector('.press-header')),brand:[...document.querySelector('.wordmark').children].map(style),links:[...document.querySelectorAll('.main-nav a,.library-link')].map(style),title:style(document.querySelector('.hero-note'))};
    });
    const resources={};
    for(const resource of ['/js/home/home.js','/css/home-v4.css','/css/identity.css']){
        const body=await (await page.request.get(new URL(resource,page.url()).href)).body();
        const local=await readFile('Biblioteca.Web/wwwroot'+resource);
        const hash=b=>createHash('sha256').update(b).digest('hex');
        resources[resource]={matches:hash(body)===hash(local),sha256:hash(body)};
    }
    if(Object.values(resources).some(r=>!r.matches))throw Error('Served resources differ from the workspace');
    await scroll(.51);await shot('opening');await scroll(.8);await shot('about');await scroll(.95);await shot('transition');
    await page.evaluate(()=>scrollTo({top:document.querySelector('#categorias').offsetTop,behavior:'instant'}));
    await page.waitForFunction(()=>document.querySelector('#categorias').dataset.collectionReady==='true');
    await page.waitForTimeout(700);await shot('neutral');
    await page.keyboard.press('Tab');
    const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
    await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});
    const samples=[];
    for(const index of [0,1,2,3,4,5,6]){
        await page.bringToFront();
        if(index===5)await cdp.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline.frame,cc',transferMode:'ReturnAsStream'});
        const before=await cdp.send('Performance.getMetrics'),heap=await cdp.send('Runtime.getHeapUsage');
        const sample=await page.evaluate(async index=>{
            const hit=document.querySelectorAll('.category-hit')[index],volume=document.querySelectorAll('.category-volume')[index],frames=[],longTasks=[];
            let previous,selectedAt=null,completedAt=null;
            const start=performance.now();
            const taskObserver=new PerformanceObserver(list=>longTasks.push(...list.getEntries().map(e=>({start:e.startTime-start,duration:e.duration}))));
            taskObserver.observe({type:'longtask',buffered:false});
            const observer=new MutationObserver(()=>{
                if(hit.getAttribute('aria-pressed')!=='true'||selectedAt!==null)return;
                selectedAt=performance.now()-start;
                const transitions=volume.parentElement.getAnimations();
                Promise.allSettled(transitions.map(a=>a.finished)).then(()=>completedAt=performance.now()-start);
            });
            observer.observe(hit,{attributes:true,attributeFilter:['aria-pressed']});
            hit.focus({preventScroll:true});
            await new Promise(done=>requestAnimationFrame(function frame(now){
                if(previous)frames.push(now-previous);
                previous=now;
                if(now-start<4000)requestAnimationFrame(frame);else done();
            }));
            observer.disconnect();taskObserver.disconnect();
            const ordered=[...frames].sort((a,b)=>a-b),rect=e=>e.getBoundingClientRect().toJSON();
            const computed=e=>{const s=getComputedStyle(e);return {text:e.textContent,font:s.font,spacing:s.letterSpacing,box:rect(e)};};
            return {index,name:hit.getAttribute('aria-label'),selectedAt,completedAt,median:ordered[Math.floor(ordered.length*.5)],p95:ordered[Math.floor(ordered.length*.95)],max:ordered.at(-1),fps:1000*frames.length/frames.reduce((a,b)=>a+b,0),longTasks,frames:frames.length,svgUses:volume.querySelectorAll('use').length,filterCount:[...volume.querySelectorAll('*')].filter(e=>getComputedStyle(e).filter!=='none').length,bounds:rect(volume),titles:[...document.querySelectorAll('.category-title-strip>span,.category-title-strip>button')].map(computed),footer:rect(document.querySelector('.category-caption')),header:rect(document.querySelector('.categories-header')),bookScale:getComputedStyle(document.querySelector('.category-scene')).getPropertyValue('--collection-scale')};
        },index);
        const after=await cdp.send('Performance.getMetrics'),heapAfter=await cdp.send('Runtime.getHeapUsage');
        const a=Object.fromEntries(after.metrics.map(m=>[m.name,m.value])),b=Object.fromEntries(before.metrics.map(m=>[m.name,m.value]));
        sample.durationMs=Object.fromEntries(['ScriptDuration','LayoutDuration','RecalcStyleDuration','TaskDuration'].map(n=>[n,1000*(a[n]-b[n])]));
        sample.heapDelta=heapAfter.usedSize-heap.usedSize;
        if(index===5){
            const complete=new Promise(done=>cdp.once('Tracing.tracingComplete',done));await cdp.send('Tracing.end');
            const {stream}=await complete;let body='';
            while(true){const chunk=await cdp.send('IO.read',{handle:stream});body+=chunk.base64Encoded?Buffer.from(chunk.data,'base64').toString():chunk.data;if(chunk.eof)break;}
            await cdp.send('IO.close',{handle:stream});
            const durations={};for(const e of JSON.parse(body).traceEvents)if(e.ph==='X'&&e.dur&&['Paint','RasterTask','Layout','UpdateLayoutTree','PrePaint','CompositeLayers','RunTask'].includes(e.name))durations[e.name]=(durations[e.name]||0)+e.dur/1000;
            sample.traceDurationMs=durations;await writeFile(out+'/infanto.trace.json',body);
        }
        samples.push(sample);await shot('genre-'+index);
    }
    const gpu=await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);});
    await page.keyboard.press('Escape');await page.waitForTimeout(700);await shot('neutral-return');
    const otherViewports=[];
    for(const [width,height] of [[1920,1080],[1366,768],[390,844]]){
        await page.setViewportSize({width,height});
        await page.evaluate(()=>scrollTo({top:document.querySelector('#categorias').offsetTop,behavior:'instant'}));await page.waitForTimeout(650);
        otherViewports.push(await page.evaluate(()=>({width:innerWidth,height:innerHeight,nav:document.querySelector('.press-header').getBoundingClientRect().toJSON(),footer:document.querySelector('.category-caption').getBoundingClientRect().toJSON(),bookScale:getComputedStyle(document.querySelector('.category-scene')).getPropertyValue('--collection-scale')})));
        await shot('categories-'+width);
    }
    await writeFile(out+'/baseline.json',JSON.stringify({headless:false,occlusionThrottlingDisabled:true,browser:browser.version(),gpu,viewport:{width:1440,height:900,dpr:1},windowMs:4000,resources,metrics,samples,otherViewports,assets:[...assets.values()]},null,2));
    console.log(JSON.stringify({headless:false,gpu,samples:samples.map(({index,name,median,p95,fps,selectedAt,completedAt,durationMs,traceDurationMs,filterCount,svgUses})=>({index,name,median,p95,fps,selectedAt,completedAt,durationMs,traceDurationMs,filterCount,svgUses}))},null,2));
}finally{await browser.close();}
