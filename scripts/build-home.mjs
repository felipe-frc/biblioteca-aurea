import {build,transform} from 'esbuild';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build-editorial-pages.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/build-signature.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/build-star-atlas.mjs'],{stdio:'inherit'});
const stylesheet=await transform(await readFile('Biblioteca.Web/Frontend/home-v4.css','utf8'),{loader:'css',minify:true,legalComments:'none'});
await writeFile('Biblioteca.Web/wwwroot/css/home-v4.css',stylesheet.code);
execFileSync(process.execPath,['scripts/build-landing-previews.mjs'],{stdio:'inherit'});
import {readdir,unlink,copyFile,readFile,writeFile} from 'node:fs/promises';
import {CATEGORY_BOOKS} from '../Biblioteca.Web/Frontend/category-artwork.js';
const silver='Biblioteca.Web/wwwroot/assets/home/institutional/silver/';
const bookHash=createHash('sha256');
for(const file of (await readdir(silver)).filter(f=>f.endsWith('.webp')).sort())bookHash.update(await readFile(silver+file));
for(const name of ['manifest.json','title.webp','letter.webp','guide.webp','illustration.webp'])bookHash.update(await readFile(silver+'editorial/'+name));
bookHash.update(await readFile(silver+'studio-r187.bin'));
const bookVersion=bookHash.digest('hex').slice(0,12);
await writeFile('Biblioteca.Web/Views/Home/_BookPreloads.cshtml','@* Generated from the same content version used by materials.js. *@\n'+['front-albedo','spine-albedo','back-albedo'].map(name=>'<link rel="preload" href="/assets/home/institutional/silver/'+name+'.webp?v='+bookVersion+'" as="image"'+(name==='front-albedo'?' fetchpriority="high"':'')+' />').join('\n')+'\n');
await writeFile('Biblioteca.Web/Views/Home/_HeroCoverFallback.cshtml','@* Generated from the book content version. *@\n<img src="/assets/home/institutional/silver/front-albedo.webp?v='+bookVersion+'" width="974" height="1471" alt="" fetchpriority="high" />\n');
const texturePaths=new Set(CATEGORY_BOOKS.flatMap(book=>[...Object.values(book.faces),book.cap]).flatMap(markup=>[...markup.matchAll(/(?:src|href)="(\/assets\/[^\"]+)"/g)].map(match=>match[1])));
for(const path of [...texturePaths]){
  if(path.endsWith('.png')&&!/-(stars|gold)\.png$/.test(path))texturePaths.add(path.replace('.png','.webp'));
}
texturePaths.add('/assets/home/categories/books/infantojuvenil/stars-atlas.png');
const textureHash=createHash('sha256');
for(const path of [...texturePaths].sort())textureHash.update(await readFile('Biblioteca.Web/wwwroot'+path));
const categoryVersion=textureHash.digest('hex').slice(0,12);
const editions=JSON.parse(await readFile('Biblioteca.Web/wwwroot/assets/home/acervo/manifest.json'));
const materialManifest=JSON.parse(await readFile('Biblioteca.Web/wwwroot/assets/home/acervo/materiais/materials-manifest.json'));
const collectionPaths=new Set(['/assets/home/acervo/manifest.json','/assets/home/acervo/materiais/materials-manifest.json']);
function collectPaths(value){
  if(typeof value==='string'&&value.startsWith('/assets/home/acervo/'))collectionPaths.add(value);
  else if(value&&typeof value==='object')for(const child of Object.values(value))collectPaths(child);
}
collectPaths(editions);collectPaths(materialManifest);
const collectionHash=createHash('sha256');
for(const path of [...collectionPaths].sort())collectionHash.update(path).update(await readFile('Biblioteca.Web/wwwroot'+path));
const result=await build({
  define: {__BOOK_VERSION__:JSON.stringify(bookVersion),__CATEGORY_VERSION__:JSON.stringify(categoryVersion),__COLLECTION_VERSION__:JSON.stringify(collectionHash.digest('hex').slice(0,12))},
  entryPoints: ['Biblioteca.Web/Frontend/home.js'],
  outdir: 'Biblioteca.Web/wwwroot/js/home',
  bundle: true,
  splitting: true,
  format: 'esm',
  minify: true,
  target: ['es2022'],
  legalComments: 'linked',
  metafile: true
});
const expected=new Set(Object.keys(result.metafile.outputs).map(p=>p.split('/').at(-1)));
// Only our hashed outputs are eligible. Keep any filename explicitly referenced
// outside this output directory, in addition to the complete live import graph.
const references=[];
async function readReferences(directory){
  for(const file of await readdir(directory,{withFileTypes:true})){
    const path=directory+'/'+file.name;
    if(file.isDirectory())await readReferences(path);
    else if(/\.(js|mjs|cshtml|css|json)$/.test(file.name))references.push(await readFile(path,'utf8'));
  }
}
for(const directory of ['Biblioteca.Web/Frontend','Biblioteca.Web/Views','Biblioteca.Web/wwwroot/css','scripts'])await readReferences(directory);
for(const path of Object.keys(result.metafile.outputs))if(path.endsWith('.js'))references.push(await readFile(path,'utf8'));
let removed=0;
for(const name of await readdir('Biblioteca.Web/wwwroot/js/home')) {
  if(/^(?:scene|categories|collection|chunk)-[A-Z0-9]+\.js(?:\.LEGAL\.txt)?$/.test(name)&&!expected.has(name)&&!references.some(source=>source.includes(name))){
    await unlink(`Biblioteca.Web/wwwroot/js/home/${name}`);removed++;
  }
}
await copyFile('node_modules/three/LICENSE','Biblioteca.Web/wwwroot/js/home/THREE-LICENSE.txt');
await writeFile('Biblioteca.Web/wwwroot/js/home/manifest.json',JSON.stringify({entry:'home.js',files:[...expected,'THREE-LICENSE.txt']},null,2)+'\n');
await writeFile('docs/landing-build-graph.json',JSON.stringify({...result.metafile,stylesheet:{input:'Biblioteca.Web/Frontend/home-v4.css',output:'Biblioteca.Web/wwwroot/css/home-v4.css',bytes:Buffer.byteLength(stylesheet.code)}},null,2)+'\n');
console.log('Artefatos gerados obsoletos removidos:',removed);
