import {createServer} from 'node:http';
import {readFile,readdir,mkdir,writeFile,unlink} from 'node:fs/promises';
import {resolve,sep,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {CATEGORY_BOOKS} from '../Biblioteca.Web/Frontend/category-artwork.js';

const web='Biblioteca.Web/',publicRoot=resolve(web+'wwwroot');
const destination=web+'wwwroot/assets/home/previews/';
const hash=createHash('sha256').update(await readFile(new URL(import.meta.url)));
async function fingerprint(directory){
    for(const file of (await readdir(directory,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
        const path=directory+'/'+file.name;
        if(path.includes('/previews'))continue;
        if(file.isDirectory())await fingerprint(path);
        else if(/\.(js|css|cshtml|webp|png|svg|json|bin|woff2)$/.test(file.name))hash.update(path).update(await readFile(path));
    }
}
for(const name of ['scene','binding','materials','atmosphere','assets','cinematics','categories','category-artwork','category-effects','star-atlas','genre-atmosphere','collection-model'])hash.update(await readFile(web+'Frontend/'+name+'.js'));
for(const directory of ['wwwroot/assets/home','wwwroot/fonts'])await fingerprint(web+directory);
hash.update(await readFile(web+'Frontend/home-v4.css'));
hash.update(await readFile(web+'wwwroot/css/identity.css'));
hash.update(await readFile(web+'Views/Home/Index.cshtml'));
const version=hash.digest('hex').slice(0,16);
try{
    const saved=JSON.parse(await readFile(destination+'manifest.json'));
    if(saved.version===version){
        for(const file of saved.files)await readFile(destination+file);
        for(const name of ['_CollectionPreview','_HeroPreview','_CategoryPreview'])await readFile(web+'Views/Home/'+name+'.cshtml');
        process.exit(0);
    }
}catch{}
const bundle=await build({stdin:{contents:`export {BookScene} from './scene.js';export {mountCategories} from './categories.js';export {collectionBook,collectionMaterial} from './collection-model.js';export * as THREE from 'three';`,resolveDir:resolve(web+'Frontend')},bundle:true,write:false,format:'esm',define:{__BOOK_VERSION__:JSON.stringify(version),__CATEGORY_VERSION__:JSON.stringify(version)}});
const index=(await readFile(web+'Views/Home/Index.cshtml','utf8')).split('<div class="book-experience"')[1];
const html='<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/css/home-v4.css"><body class="aurea-home"><header class="press-header"><div class="masthead"></div></header><div class="book-experience"'+index;
const server=createServer(async(request,response)=>{
    try{
        const url=new URL(request.url,'http://localhost');
        if(url.pathname==='/'){response.setHeader('Content-Type','text/html; charset=utf-8');response.end(html.replaceAll('~/','/'));return;}
        if(url.pathname==='/preview.js'){response.setHeader('Content-Type','text/javascript');response.end(bundle.outputFiles[0].text);return;}
        if(url.pathname.startsWith('/api/')){response.setHeader('Content-Type','application/json');response.end('[]');return;}
        if(url.pathname==='/favicon.ico'){response.statusCode=204;response.end();return;}
        const file=resolve(publicRoot,'.'+decodeURIComponent(url.pathname));
        if(!file.startsWith(publicRoot+sep))throw new Error('Asset fora da raiz pública');
        const extension=file.split('.').at(-1);
        if(extension==='css')response.setHeader('Content-Type','text/css');
        if(extension==='svg')response.setHeader('Content-Type','image/svg+xml');
        if(extension==='json')response.setHeader('Content-Type','application/json');
        response.end(await readFile(file));
    }catch{response.statusCode=404;response.end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'chrome':undefined});
const files=[];
await mkdir(destination,{recursive:true});
async function webp(name,png,crop=false){
    const temporary=join(tmpdir(),'aurea-preview-'+name+'.png');
    await writeFile(temporary,png);
    let frame;
    try{
        frame=JSON.parse(execFileSync('python',['-c','from PIL import Image;import sys,json;im=Image.open(sys.argv[1]);w,h=im.size;box=im.getbbox() if sys.argv[3]=="crop" else (0,0,w,h);im.crop(box).save(sys.argv[2],format="WEBP",lossless=True,method=6);print(json.dumps([w,h,*box]))',temporary,destination+name+'.webp',crop?'crop':'full'],{encoding:'utf8'}));
    }
    finally{await unlink(temporary);}
    files.push(name+'.webp');
    return frame;
}
try{
    const page=await browser.newPage();
    for(const [name,width,height] of [['desktop',1440,900],['tablet',820,1180],['mobile',390,844],['wide',2560,1440]]){
        await page.setViewportSize({width,height});
        await page.goto('http://127.0.0.1:'+server.address().port);
        const png=await page.evaluate(async()=>{
            await Promise.all(['400 100px Allura','400 74px "Brygada 1918"','500 74px "Brygada 1918"'].map(font=>document.fonts.load(font)));
            const {BookScene}=await import('/preview.js');
            const response=await fetch('/assets/home/institutional/silver/studio-r187.bin');
            const environment=new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
            const scene=new BookScene(document.querySelector('[data-book-experience]'),{environment,fonts:Promise.resolve(),reduced:false,onChapterChange(){},onFailure(){throw new Error('Falha ao gerar a prévia da Hero');}});
            await scene.start();
            cancelAnimationFrame(scene.frame);scene.frame=0;scene.elapsed=0;scene.previous=null;scene.framed=false;
            scene.render(performance.now());cancelAnimationFrame(scene.frame);scene.frame=0;
            const png=scene.canvas.toDataURL('image/png').split(',')[1];
            scene.dispose();
            return png;
        });
        await webp('hero-'+name,Buffer.from(png,'base64'));
        await page.evaluate(async()=>{
            const {mountCategories}=await import('/preview.js');
            mountCategories(document.querySelector('#categorias'));
            document.querySelector('#categorias').scrollIntoView({behavior:'instant'});
        });
        await page.waitForSelector('#categorias[data-collection-ready=true]');
        await page.waitForFunction(()=>!document.querySelector('.category-volume [data-source]'));
        await page.addStyleTag({content:'body,.book-experience,#categorias{background:transparent!important}.institutional-scene,.press-header{visibility:hidden}'});
        await webp('genres-'+name,await page.locator('.category-viewport').screenshot({omitBackground:true}));
    }
    await page.goto('http://127.0.0.1:'+server.address().port);
    const works=JSON.parse(await readFile(web+'wwwroot/assets/home/acervo/manifest.json')).obras;
    const bookFrames=[];
    for(let i=0;i<works.length;i++){
        const png=await page.evaluate(async book=>{
            const {THREE:T,collectionBook,collectionMaterial}=await import('/preview.js');
            if(!window.previewStudio){
                const canvas=document.createElement('canvas'),renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
                renderer.setSize(1000,738,false);
                const scene=new T.Scene(),camera=new T.OrthographicCamera(-20,20,14.76,-14.76,.1,2000);
                camera.position.z=800;
                const light=new T.DirectionalLight(0xfff6e8,1.3);light.position.set(-4,6,7);
                scene.add(light,new T.HemisphereLight(0xffffff,0xfff5ea,2.24));
                const manifest=await(await fetch('/assets/home/acervo/materiais/materials-manifest.json')).json();
                window.previewStudio={renderer,scene,camera,cube:new T.BoxGeometry(),library:new Map(manifest.materiais.map(m=>[m.id,m])),maps:new Map(),stock:new Map()};
            }
            const studio=window.previewStudio,waiting=[];
            function texture(url,color){
                if(studio.maps.has(url))return studio.maps.get(url);
                const map=new T.Texture();if(color)map.colorSpace=T.SRGBColorSpace;
                map.anisotropy=Math.min(4,studio.renderer.capabilities.getMaxAnisotropy());
                studio.maps.set(url,map);
                waiting.push(fetch(url).then(r=>r.blob()).then(blob=>createImageBitmap(blob,{imageOrientation:'flipY',resizeHeight:768,resizeQuality:'high'})).then(bitmap=>{map.image=bitmap;map.needsUpdate=true}));
                return map;
            }
            const used=[];
            function material(id,art,roughness){
                if(!art&&studio.stock.has(id))return studio.stock.get(id);
                const m=collectionMaterial(studio.library.get(id),texture,art,roughness);
                if(!art)studio.stock.set(id,m);else used.push(m);
                return m;
            }
            const model=collectionBook(book,material,studio.cube);
            await Promise.all(waiting);model.visible=true;model.rotation.set(-.09,.39,0);studio.scene.add(model);
            studio.renderer.render(studio.scene,studio.camera);
            const png=studio.renderer.domElement.toDataURL('image/png').split(',')[1];
            studio.scene.remove(model);for(const m of used)m.dispose();
            return png;
        },works[i]);
        bookFrames.push(await webp('book-'+i,Buffer.from(png,'base64'),true));
    }
    const escape=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('@','@@');
    await page.evaluate(()=>{
        const studio=window.previewStudio;
        for(const map of studio.maps.values()){map.image?.close();map.dispose()}
        for(const material of studio.stock.values())material.dispose();
        studio.cube.dispose();studio.renderer.dispose();studio.renderer.forceContextLoss();
    });
    const styles=bookFrames.map(([w,h,x,y,right,bottom],i)=>'#acervo [data-book-index="'+i+'"] .book-preview{height:'+((bottom-y)/h*100).toFixed(6)+'%;top:'+(y/h*100).toFixed(6)+'%;margin-left:calc(var(--exhibition-height)*'+(((x+right)/2-w/2)/h*.5).toFixed(8)+');}');
    await writeFile(destination+'books.css',styles.join('\n')+'\n');files.push('books.css');
    const rows=[0,1].map(row=>'<div class="shelf-row no-renderer" data-row="'+row+'">'+works.map((book,i)=>i%2===row?'<a data-book-index="'+i+'" href="/Catalogo?busca='+encodeURIComponent(book.titulo)+'" aria-label="'+escape(book.titulo+' — '+book.autor+' · Consultar catálogo')+'"><img class="book-preview" src="/assets/home/previews/book-'+i+'.webp?v='+version+'" alt="" loading="lazy" fetchpriority="low" decoding="async" width="'+(bookFrames[i][4]-bookFrames[i][2])+'" height="'+(bookFrames[i][5]-bookFrames[i][3])+'" /><span>'+escape(book.titulo+' · '+book.autor)+'</span></a>':'').join('')+'</div>');
    await writeFile(web+'Views/Home/_CollectionPreview.cshtml','@* Generated by build-landing-previews.mjs from the edition manifest. *@\n<link rel="stylesheet" href="/assets/home/previews/books.css?v='+version+'" />\n'+rows.join('\n')+'\n');
    for(const [name,prefix,css,alt] of [['_HeroPreview','hero','hero-poster',''],['_CategoryPreview','genres','category-preview','Romance, Fantasia, Ficção Científica, Aventura, Clássicos, Infantojuvenil e Terror e Suspense']]){
        const src=variant=>'/assets/home/previews/'+prefix+'-'+variant+'.webp?v='+version;
        const picture='<picture class="'+css+'"><source media="(max-width:760px)" srcset="'+src('mobile')+'" /><source media="(max-width:1000px) and (orientation:portrait)" srcset="'+src('tablet')+'" /><source media="(min-width:2000px)" srcset="'+src('wide')+'" /><img src="'+src('desktop')+'" alt="'+alt+'" decoding="async" '+(prefix==='hero'?'fetchpriority="high" elementtiming="hero-preview"':'loading="lazy" fetchpriority="low"')+' /></picture>';
        const labels=prefix==='genres'?'<div class="category-titles" role="region" aria-label="Gêneros em ordem literária" tabindex="0"><div class="category-title-strip">'+CATEGORY_BOOKS.map((book,i)=>'<span class="category-title'+(i?'':' is-current')+'"><span class="genre-label">'+escape(book.name)+'</span></span>').join('')+'</div></div>':'';
        await writeFile(web+'Views/Home/'+name+'.cshtml','@* Generated by build-landing-previews.mjs. *@\n'+labels+(prefix==='genres'?'<div class="category-preview-stage">'+picture+'</div>':picture)+'\n');
    }
    await writeFile(destination+'manifest.json',JSON.stringify({version,files,bookFrames},null,2)+'\n');
    console.log('Prévias fiéis geradas para Hero, estante e 35 livros.');
}finally{await browser.close();server.closeAllConnections();await new Promise(done=>server.close(done));}
