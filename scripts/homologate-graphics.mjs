import {chromium,firefox,webkit} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const out=process.env.EVIDENCE_DIR||'TestResults/homologation',base=process.env.BASE_URL||'http://127.0.0.1:5140';
await mkdir(out,{recursive:true});
const result={matrix:[],browsers:[],errors:[],sequences:[],performance:[]};
const save=()=>writeFile(out+'/result.json',JSON.stringify(result,null,2));
async function instrument(page){
 await page.addInitScript(()=>{
 window.qa={renderers:[],tasks:[],events:[],shifts:[],lcp:[],decodes:[],gl:[]};
 for(const type of ['longtask','event','layout-shift','largest-contentful-paint']){
 try{new PerformanceObserver(list=>{for(const e of list.getEntries()){
 if(type==='longtask')qa.tasks.push(e.toJSON());
 if(type==='event'&&e.interactionId)qa.events.push(e.toJSON());
 if(type==='layout-shift'&&!e.hadRecentInput)qa.shifts.push(e.toJSON());
 if(type==='largest-contentful-paint')qa.lcp.push(e.toJSON());
 }}).observe({type,buffered:true,durationThreshold:16})}catch{}
 }
 window.__THREE_DEVTOOLS__=new EventTarget();
 __THREE_DEVTOOLS__.addEventListener('observe',({detail:r})=>{
 if(!r.isWebGLRenderer)return;
 qa.renderers.push(r);
 const render=r.render;
 r.render=function(s,c){if(s.name==='Áurea persistent studio')qa.studio={s,c,r};return render.call(this,s,c)};
 });
 const bitmap=window.createImageBitmap;
 if(bitmap)window.createImageBitmap=async(...args)=>{const t=performance.now();const value=await bitmap(...args);qa.decodes.push({start:t,duration:performance.now()-t,width:value.width,height:value.height});return value;};
 const get=WebGL2RenderingContext.prototype.getParameter;
 WebGL2RenderingContext.prototype.getParameter=function(...args){const t=performance.now();const value=get.apply(this,args);const duration=performance.now()-t;if(duration>8)qa.gl.push({start:t,duration,parameter:args[0],stack:new Error().stack});return value};
 });
 page.on('pageerror',e=>result.errors.push(e.message));
}
async function ready(page){
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.body.classList.contains('webgl-ready')||document.body.classList.contains('no-webgl'),null,{timeout:60000});
}
async function story(page,p){
 await page.evaluate(p=>new Promise(resolve=>{scrollTo({top:__aureaMetrics.scrollLength*p,behavior:'instant'});requestAnimationFrame(()=>requestAnimationFrame(resolve))}),p);
 await page.waitForFunction(()=>document.querySelector('.books-canvas').dataset.motion==='settled',null,{timeout:30000});
}
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 const page=await context.newPage();await instrument(page);await ready(page);
 // Each raw timestamp is retained so thresholds and medians remain auditable.
 for(const [name,action] of [
 ['rotation',()=>story(page,.28)],['opening',()=>story(page,.54)],['finish',()=>story(page,.74)],
 ['reverse',()=>story(page,.02)],
 ['shelf',async()=>{await page.locator('#categorias').evaluate(el=>el.scrollIntoView({behavior:'instant'}));await page.waitForFunction(()=>document.querySelector('#categorias').dataset.collectionReady==='true');}],
 ...Array.from({length:7},(_,i)=>['genre-'+i,()=>page.locator('.category-hit').nth(i).focus()])]){
 await page.evaluate(()=>{qa.frames=[];qa.previous=performance.now();qa.collect=true;requestAnimationFrame(function loop(t){qa.frames.push(t-qa.previous);qa.previous=t;if(qa.collect)requestAnimationFrame(loop)})});
 const start=Date.now();await action();await page.waitForTimeout(900);
 result.performance.push({name,wall:Date.now()-start,...await page.evaluate(()=>{qa.collect=false;return {frames:qa.frames,events:qa.events.splice(0)}})});
 }
 result.diagnostics=await page.evaluate(()=>({tasks:qa.tasks,gl:qa.gl,decodes:qa.decodes,lcp:qa.lcp,cls:qa.shifts.reduce((n,s)=>n+s.value,0),renderers:qa.renderers.map(r=>({memory:r.info.memory,render:r.info.render,programs:r.info.programs.length}))}));
 await save();
 // Captures use reduced motion and a final pose for pixel reproducibility.
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const [width,height,dpr,touch] of [[360,640,2,true],[390,844,2,true],[430,932,2,true],[768,1024,2,true],[1024,768,1,true],[1366,768,1,false],[1920,1080,1,false],[2560,1440,1,false],[3840,2160,1,false],[3440,1440,1,false]]){
 const c=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
 const p=await c.newPage();await instrument(p);await ready(p);
 const row={width,height,dpr,touch,states:[]};
 for(const [name,progress] of [['hero',0],['opening',.54],['reading',.8]]){
 await story(p,progress);
 row.states.push(await p.evaluate(name=>{
 const book=qa.studio.s.getObjectByName('InstitutionalBook'),c=qa.studio.c,v=c.position.clone();
 const box={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
 book.traverseVisible(n=>{if(!n.isMesh)return;for(let i=0;i<n.geometry.attributes.position.count;i++){
 n.getVertexPosition(i,v).applyMatrix4(n.matrixWorld).project(c);
 const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2;
 box.left=Math.min(box.left,x);box.right=Math.max(box.right,x);box.top=Math.min(box.top,y);box.bottom=Math.max(box.bottom,y);
 }});
 return {name,box,overflow:document.documentElement.scrollWidth>innerWidth,phase:document.querySelector('.books-canvas').dataset.phase};
 },name));
 await p.screenshot({path:out+'/'+width+'-'+name+'.png'});
 }
 await p.locator('#categorias').evaluate(el=>el.scrollIntoView({behavior:'instant'}));
 await p.waitForFunction(()=>document.querySelector('#categorias').dataset.collectionReady==='true');
 await p.locator('.category-hit').nth(3).focus();await p.screenshot({path:out+'/'+width+'-genre.png'});
 await p.locator('#acervo').evaluate(el=>el.scrollIntoView({behavior:'instant'}));
 await p.waitForFunction(()=>document.querySelector('.exhibition').dataset.renderState==='ready',null,{timeout:60000});
 row.works=await p.locator('.exhibition a').count();
 row.overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
 result.matrix.push(row);await save();await c.close();
 }
 // Intermediate poses are sampled separately from timing measurement.
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const progress of [0,.1,.2,.3,.4,.49,.54,.58,.6,.65,.69,.704,.74,.8,.6,.4,.2,0]){
 await story(page,progress);
 await page.screenshot({path:out+'/sequence-'+result.sequences.length+'.png'});
 result.sequences.push(await page.evaluate(p=>({p,phase:document.querySelector('.books-canvas').dataset.phase,progress:document.querySelector('.books-canvas').dataset.progress,model:qa.studio.s.getObjectByName('InstitutionalBook').uuid}),progress));
 }
 // Navigate all 35 physical editions by focusing their real HTML controls.
 await page.locator('#acervo').evaluate(el=>el.scrollIntoView({behavior:'instant'}));
 const links=page.locator('.exhibition a');
 result.works=[];
 for(let i=0;i<await links.count();i++){
 await links.nth(i).focus();
 await page.waitForFunction(i=>document.querySelectorAll('.exhibition a')[i].dataset.presented==='true',i,{timeout:30000});
 result.works.push(await links.nth(i).getAttribute('aria-label'));
 }
 await save();
 await context.close();
}finally{await browser.close()}
for(const [name,engine] of [['firefox',firefox],['webkit',webkit]]){
 let b;
 try{
 b=await engine.launch();const page=await b.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});await instrument(page);await ready(page);
 const body=await page.locator('body').getAttribute('class');
 await page.locator('#categorias').evaluate(el=>el.scrollIntoView({behavior:'instant'}));
 await page.waitForFunction(()=>document.querySelector('#categorias').dataset.collectionReady==='true',null,{timeout:60000});
 await page.locator('.category-hit').nth(5).focus();
 result.browsers.push({name,body,selected:await page.locator('.category-hit').nth(5).getAttribute('aria-pressed'),overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});
 await page.screenshot({path:out+'/'+name+'.png'});
 }catch(e){result.browsers.push({name,error:e.message})}finally{await b?.close()}
 await save();
}
