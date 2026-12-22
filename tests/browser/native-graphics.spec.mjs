import {test,expect} from '@playwright/test';

test('Silver isolado mantém papel, tinta e resolução durante inversões',async({page})=>{
    const failures=[];
    page.on('pageerror',error=>failures.push(error.message));
    page.on('console',m=>{if(m.type()==='error')failures.push(m.text());});
    await page.addInitScript(()=>{
        // Pair progress with the RAF that actually updated it. Independent RAF
        // callbacks can run before the renderer and otherwise label an old pose
        // with a newer timestamp on slow GPUs.
        const nativeFrame=requestAnimationFrame.bind(window);
        window.__silverFrames=[];
        window.requestAnimationFrame=callback=>nativeFrame(time=>{
            const canvas=document.querySelector('.books-canvas');
            const before=canvas?.dataset.progress;
            callback(time);
            const after=canvas?.dataset.progress;
            if(after!==undefined&&after!==before)window.__silverFrames.push({p:+after,time});
        });
        window.__THREE_DEVTOOLS__=new EventTarget();
        __THREE_DEVTOOLS__.addEventListener('observe',({detail:r})=>{
            if(!r.isWebGLRenderer)return;
            const render=r.render;
            r.render=function(scene,camera){
                if(scene.name==='Áurea persistent studio')window.book=scene.getObjectByName('InstitutionalBook');
                return render.call(this,scene,camera);
            };
        });
        const Native=IntersectionObserver;
        window.IntersectionObserver=class extends Native{
            observe(el){if(!el.matches('#categorias,.exhibition'))super.observe(el);}
        };
    });
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/webgl-ready/);
    const result=await page.evaluate(async()=>{
        const el=document.querySelector('.books-canvas'),sizes=new Set();
        const frames=window.__silverFrames=[];
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        const paper=['leaf-verso','leaf-recto','page-right','left-guard'].map(name=>{
            const m=book.getObjectByName(name).material;
            return [m.map!==m.bumpMap,m.map.image.width,m.map.image.height];
        });
        for(const [target,count] of [[.81,31],[.23,13],[.78,140]]){
            scrollTo({top:__aureaMetrics.scrollLength*target,behavior:'instant'});
            for(let i=0;i<count;i++){
                await frame();
                sizes.add(el.width+'x'+el.height);
                if(i>4&&el.dataset.motion==='settled')break;
            }
        }
        return {paper,sizes:sizes.size,samples:frames.length,maxExcess:Math.max(...frames.slice(1).map((v,i)=>Math.abs(v.p-frames[i].p)-1.32*(v.time-frames[i].time)/1000)),phase:el.dataset.phase};
    });
    expect(result.paper).toEqual(Array(4).fill([true,1536,2304]));
    expect(result.phase).toBe('reading');
    expect(result.samples).toBeGreaterThan(2);
    // Preserve the 1.32/second speed bound at any frame rate, allowing only dataset rounding.
    expect(result.maxExcess).toBeLessThanOrEqual(.000100001);
    expect(result.sizes).toBe(1);
    expect(failures).toEqual([]);
});

test('Universos isolados mantêm cobertura em trocas interrompidas',async({page})=>{
    await page.addInitScript(()=>{
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args)};
    });
    await page.goto('/#categorias');
    await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready','true');
    const buttons=page.locator('.category-hit');
    await page.keyboard.press('Tab');
    await buttons.first().focus();
    await page.waitForTimeout(800);
    const stats=await page.evaluate(async()=>{
        const hits=document.querySelectorAll('.category-hit');
        const layers=[...document.querySelectorAll('.genre-atmosphere [data-scene]')];
        let min=1,jump=0;
        const weights=()=>{
            let remaining=1;
            return layers.slice().reverse().map(l=>{
                const contribution=remaining*Number(getComputedStyle(l).opacity);
                remaining-=contribution;
                return contribution;
            });
        };
        for(const i of [5,2,4,0,1,6,3]){
            const from=weights();
            hits[i].focus({preventScroll:true});
            jump=Math.max(jump,...weights().map((v,k)=>Math.abs(v-from[k])));
            for(let j=0;j<6;j++){
                await new Promise(requestAnimationFrame);
                min=Math.min(min,weights().reduce((t,a)=>t+a,0));
            }
        }
        return {min,jump};
    });
    expect(stats.min).toBeGreaterThan(.999);
    expect(stats.jump).toBeLessThan(.01);
    await expect(page.locator('[data-scene="aventura"]')).toHaveCSS('opacity','1');
    await expect.poll(()=>page.locator('.genre-atmosphere [data-scene]').evaluateAll(ls=>ls.filter(l=>+getComputedStyle(l).opacity>0).length)).toBe(1);
});

test('genre readiness completes without a rendering-frame barrier',async({page})=>{
 await page.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){return /^webgl/.test(type)?null:get.call(this,type,...args)};
 });
 await page.goto('/');
 await expect(page.locator('body')).toHaveClass(/no-webgl/);
 await page.evaluate(()=>{window.heldFrames=[];window.requestAnimationFrame=fn=>(heldFrames.push(fn),heldFrames.length);});
 await page.locator('#categorias').evaluate(el=>el.scrollIntoView({behavior:'instant'}));
 await expect(page.locator('#categorias')).toHaveAttribute('data-collection-ready','true');
 await expect(page.locator('.category-hit:disabled')).toHaveCount(0);
 expect(await page.locator('.genre-atmosphere canvas').evaluateAll(canvases=>canvases.length===7&&canvases.every(c=>c.width>0&&c.height>0))).toBe(true);
});
