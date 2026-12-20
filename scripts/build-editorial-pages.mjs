import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {chromium} from 'playwright';

const root='Biblioteca.Web/',asset=root+'wwwroot/assets/home/institutional/silver/';
const inputs=['Frontend/page-artwork.js','wwwroot/fonts/Allura.woff2',
    'wwwroot/fonts/Brygada1918.woff2',...['left-page.webp','right-page.webp'].map(f=>'wwwroot/assets/home/institutional/silver/'+f)];
const canonical=(await readFile(root+'Views/Home/Index.cshtml','utf8')).match(/<article\b[^>]*data-paper=[^]*?<\/article>/g)?.join('')||'';
if(!canonical)throw new Error('Conteúdo editorial canônico ausente');
const hash=createHash('sha256').update('ink-v3').update(canonical);
for(const file of inputs)hash.update(await readFile(root+file));
hash.update(await readFile('artwork-sources/silver/reader.webp'));
const version=hash.digest('hex');
const output=asset+'editorial/';
try{if(JSON.parse(await readFile(output+'manifest.json')).version===version){
    for(const name of ['illustration','title','letter','guide'])await readFile(output+name+'.webp');
    process.exit(0);
}}catch{}
const script=await build({entryPoints:[root+'Frontend/page-artwork.js'],bundle:true,format:'esm',write:false});
const html=canonical;
const server=createServer(async(req,res)=>{
    try{
        if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<meta charset=utf-8><style>@font-face{font-family:Allura;src:url(/fonts/Allura.woff2)}@font-face{font-family:"Brygada 1918";font-weight:400 700;src:url(/fonts/Brygada1918.woff2)}</style>'+html);return;}
        if(req.url==='/artwork.js'){res.setHeader('Content-Type','text/javascript');res.end(script.outputFiles[0].text);return;}
        if(req.url==='/build/reader.webp'){res.end(await readFile('artwork-sources/silver/reader.webp'));return;}
        res.end(await readFile(root+'wwwroot'+decodeURI(req.url)));
    }catch{res.statusCode=404;res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({channel:process.platform==='win32'?'chrome':undefined,headless:true});
try{
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:'+server.address().port);
    const data=await page.evaluate(async()=>{
        if(document.characterSet!=='UTF-8')throw new Error('Codificação editorial inválida');
        await Promise.all(['400 100px Allura','400 74px "Brygada 1918"','500 74px "Brygada 1918"'].map(async f=>{
            if(!(await document.fonts.load(f)).length)throw Error('Fonte ausente '+f);
        }));
        const load=async file=>{const img=new Image();img.src=file==='reader.webp'?'/build/reader.webp':'/assets/home/institutional/silver/'+file;await img.decode();return img;};
        // Clear substrate for RGBA type. Multiply the graphite on white,
        // then apply both to their matching stock in linear light at runtime.
        const reader=await load('reader.webp');
        const clear=document.createElement('canvas'),white=document.createElement('canvas');
        white.getContext('2d').fillStyle='white';
        white.getContext('2d').fillRect(0,0,white.width,white.height);
        const {editorialPages}=await import('/artwork.js');
        const pages=await editorialPages(document,{guard:{image:white},letter:{image:clear},title:{image:clear},guide:{image:clear}},reader);
        return {...Object.fromEntries(['illustration','title','letter','guide'].map(n=>[n,pages[n].image.toDataURL('image/png').split(',')[1]])),bounds:pages.bounds};
    });
    await mkdir(output,{recursive:true});
    for(const name of ['illustration','title','letter','guide']){
        const file=join(tmpdir(),'aurea-build-'+name+'.png');
        await writeFile(file,Buffer.from(data[name],'base64'));
        try{execFileSync('python',['-c','from PIL import Image;import sys;Image.open(sys.argv[1]).save(sys.argv[2],format="WEBP",lossless=True,method=6)',file,output+name+'.webp']);}finally{await unlink(file);}
    }
    await writeFile(output+'manifest.json',JSON.stringify({version,bounds:data.bounds},null,2)+'\n');
    console.log('Páginas editoriais definitivas 1536 x 2304, WebP sem perdas.');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
