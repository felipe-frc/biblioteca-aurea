import {build} from 'esbuild';
import {chromium} from 'playwright';
import {readFile,writeFile,mkdir,readdir,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';

// GLB bytes, served as octet-stream by the existing ASP.NET static middleware.
// The .bin suffix avoids a backend MIME change/restart and a duplicate model.
const output='Biblioteca.Web/wwwroot/assets/home/institutional/aurea-ophelia.glb.bin';
export async function buildBook(view) {
    const inputs=await Promise.all(['Biblioteca.Web/Frontend/book-model.js','Biblioteca.Web/Frontend/page-artwork.js','Biblioteca.Web/wwwroot/fonts/CormorantGaramond-Regular.ttf','Biblioteca.Web/wwwroot/fonts/CormorantGaramond-Italic.ttf'].map(file=>readFile(file)));
    for(const name of (await readdir('Biblioteca.Web/wwwroot/assets/home/institutional/ophelia')).sort())inputs.push(await readFile('Biblioteca.Web/wwwroot/assets/home/institutional/ophelia/'+name));
    inputs.push(await readFile('scripts/build-book.mjs'));
    const editorial=view.slice(view.indexOf('<section id="sobre"'),view.indexOf('<section id="categorias"'));
    const digest=createHash('sha256').update(Buffer.concat([...inputs,Buffer.from(editorial)])).digest('hex');
    try {
        const old=await readFile(output),length=old.readUInt32LE(12);
        const json=JSON.parse(old.subarray(20,20+length).toString());
        if(json.nodes?.some(node=>node.name==='InstitutionalBook'&&node.extras?.sourceDigest===digest)){for(const image of json.images||[])if(image.uri)await readFile(path.join(path.dirname(output),image.uri.split('?')[0]));await externalTextures(old);return;}
    } catch(error) {if(error.code!=='ENOENT'&&!(error instanceof SyntaxError))throw error;}
    const bundle=await build({entryPoints:['Biblioteca.Web/Frontend/book-model.js'],bundle:true,format:'iife',globalName:'AureaAuthoring',write:false,target:'es2022'});
    const browser=await chromium.launch({channel:process.platform==='win32'?'chrome':undefined,headless:true});
    try {
        const page=await browser.newPage();
        await page.route('http://aurea-authoring.local/**',async route=>{
            const url=new URL(route.request().url());
            if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/css/home-v4.css"></head><body>${editorial}</body></html>`});
            if(url.pathname==='/authoring.js')return route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text});
            const relative=decodeURIComponent(url.pathname).replace(/^\/+/,''),absolute=path.resolve('Biblioteca.Web/wwwroot',relative);
            if(!absolute.startsWith(path.resolve('Biblioteca.Web/wwwroot')+path.sep))return route.fulfill({status:403,body:''});
            const ext=path.extname(absolute);
            await route.fulfill({body:await readFile(absolute),contentType:ext==='.css'?'text/css':ext==='.ttf'?'font/ttf':ext==='.png'?'image/png':ext==='.json'?'application/json':'application/octet-stream'});
        });
        await page.goto('http://aurea-authoring.local/');
        await page.addScriptTag({url:'http://aurea-authoring.local/authoring.js'});
        const result=await page.evaluate(hash=>window.AureaAuthoring.exportApprovedBook(hash),digest);
        await mkdir(path.dirname(output),{recursive:true});
        await externalTextures(Buffer.from(result.base64,'base64'));
        console.log(`Livro GLB Ofélia: ${result.bytes} bytes, ${result.nodes} nós; diagramação ${JSON.stringify(result.bounds)}.`);
    } finally {await browser.close();}
}

// Keep images same-origin: the existing CSP forbids fetching GLTFLoader blob URLs.
// Repack the GLB geometry buffer so texture bytes are not duplicated in the model.
async function externalTextures(binary) {
    const jsonLength=binary.readUInt32LE(12),json=JSON.parse(binary.subarray(20,20+jsonLength).toString());
    if(!json.images?.some(image=>image.bufferView!==undefined))return;
    const binStart=20+jsonLength+8,bin=binary.subarray(binStart),removed=new Set(),directory=path.dirname(output),used=new Set();
    await mkdir(directory,{recursive:true});
    for(const [imageIndex,image] of json.images.entries()){
        if(image.bufferView===undefined)continue;
        const index=image.bufferView,view=json.bufferViews[index],data=bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
        const original=json.textures.find(texture=>texture.source===imageIndex&&texture.name?.startsWith('ophelia/'))?.name;
        const name=original||`texture-${createHash('sha256').update(data).digest('hex').slice(0,16)}.png`;
        if(!original)await writeFile(path.join(directory,name),data);used.add(name);image.uri=original?name+'?v='+createHash('sha256').update(await readFile(path.join(directory,name))).digest('hex').slice(0,12):name;delete image.bufferView;delete image.mimeType;removed.add(index);
    }
    const mapping=new Map(),views=[],parts=[];let offset=0;
    for(const [index,view] of json.bufferViews.entries()){
        if(removed.has(index))continue;
        const padding=(4-offset%4)%4;if(padding){parts.push(Buffer.alloc(padding));offset+=padding;}
        const data=bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
        mapping.set(index,views.length);views.push({...view,byteOffset:offset});parts.push(data);offset+=data.length;
    }
    for(const accessor of json.accessors){
        if(accessor.bufferView!==undefined)accessor.bufferView=mapping.get(accessor.bufferView);
        if(accessor.sparse)for(const key of ['indices','values'])accessor.sparse[key].bufferView=mapping.get(accessor.sparse[key].bufferView);
    }
    json.bufferViews=views;json.buffers[0].byteLength=offset;
    const text=Buffer.from(JSON.stringify(json)),jsonPad=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)]),binData=Buffer.concat([...parts,Buffer.alloc((4-offset%4)%4)]);
    const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(28+jsonPad.length+binData.length,8);header.writeUInt32LE(jsonPad.length,12);header.writeUInt32LE(0x4e4f534a,16);
    const binHeader=Buffer.alloc(8);binHeader.writeUInt32LE(binData.length,0);binHeader.writeUInt32LE(0x004e4942,4);
    await writeFile(output,Buffer.concat([header,jsonPad,binHeader,binData]));
    for(const name of await readdir(directory))if(/^texture-[a-f0-9]+\.png$/.test(name)&&!used.has(name))await unlink(path.join(directory,name));
}
