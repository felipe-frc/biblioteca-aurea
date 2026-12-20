import {build,transform} from 'esbuild';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build-silver.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/build-collection-manifest.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/build-editorial-pages.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/build-signature.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/build-star-atlas.mjs'],{stdio:'inherit'});
const stylesheet=await transform(await readFile('Biblioteca.Web/Frontend/home-v4.css','utf8'),{loader:'css',minify:true,legalComments:'none'});
await writeFile('Biblioteca.Web/wwwroot/css/home-v4.css',stylesheet.code);

import {readdir,unlink,copyFile,readFile,writeFile} from 'node:fs/promises';
import {CATEGORY_BOOKS} from '../Biblioteca.Web/Frontend/category-artwork.js';
const silver='Biblioteca.Web/wwwroot/assets/home/institutional/silver/';
const bookHash=createHash('sha256');
for(const file of (await readdir(silver)).filter(f=>f.endsWith('.webp')).sort())bookHash.update(await readFile(silver+file));
for(const name of ['manifest.json','title.webp','letter.webp','guide.webp','illustration.webp'])bookHash.update(await readFile(silver+'editorial/'+name));
bookHash.update(await readFile(silver+'studio-r187.bin'));
bookHash.update(await readFile(silver+'rig.bin'));
const bookVersion=bookHash.digest('hex').slice(0,12);
await writeFile('Biblioteca.Web/Views/Home/_BookPreloads.cshtml','@* Generated from the same content version used by materials.js. *@\n'+['studio-r187.bin','rig.bin','spine-albedo.webp','back-albedo.webp','editorial/title.webp','editorial/letter.webp','editorial/guide.webp','editorial/illustration.webp'].map(file=>'<link rel="preload" href="/assets/home/institutional/silver/'+file+'?v='+bookVersion+'" as="fetch" crossorigin />').join('\n')+'\n');
await writeFile('Biblioteca.Web/Views/Home/_HeroCoverFallback.cshtml','@* Generated from the book content version. *@\n<img src="/assets/home/institutional/silver/front-albedo.webp?v='+bookVersion+'" width="974" height="1471" alt="" fetchpriority="high" />\n');
const texturePaths=new Set(CATEGORY_BOOKS.flatMap(book=>[...Object.values(book.faces),book.cap]).flatMap(markup=>[...markup.matchAll(/(?:src|href)="(\/assets\/[^\"]+)"/g)].map(match=>match[1])));
for(const book of CATEGORY_BOOKS)texturePaths.add('/assets/home/categories/backgrounds/'+book.key+'.webp');
const categoryCss=await readFile('Biblioteca.Web/Frontend/home-v4.css','utf8');
for(const match of categoryCss.matchAll(/url\(['"]?(\/assets\/home\/categories\/[^)'"\s]+)['"]?\)/g))texturePaths.add(match[1]);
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
// Real catalog links remain usable before enhancement and without WebGL.
const collectionVersion=collectionHash.digest('hex').slice(0,12);
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('@','@@');
const titles=CATEGORY_BOOKS.map(book=>'<span class="category-title"><span class="genre-label">'+escape(book.name)+'</span></span>').join('');
await writeFile('Biblioteca.Web/Views/Home/_GenreShelf.cshtml',
  '<div class="category-titles" role="region" aria-label="Gêneros em ordem literária" tabindex="0"><div class="category-title-strip">'+titles+'</div></div>\n'+
  '<div class="category-viewport" data-category-shelf aria-label="Coleção de sete categorias literárias"><div class="category-space"></div></div>\n');
const rows=[0,1].map(row=>{
  const links=editions.obras.map((book,i)=>{
    if(i%2!==row)return '';
    const title=escape(book.titulo+' · '+book.autor);
    const cover=book.texturas.front_webp+'?v='+collectionVersion;
    return '<a data-book-index="'+i+'" href="/Catalogo?busca='+encodeURIComponent(book.titulo)+'" aria-label="'+title+' · Consultar catálogo" data-cover="'+cover+'"><noscript><img loading="lazy" src="'+cover+'" alt="" /></noscript><span>'+title+'</span></a>';
  });
  return '<div class="shelf-row no-renderer" data-row="'+row+'">'+links.join('')+'</div>';
});
await writeFile('Biblioteca.Web/Views/Home/_CollectionLinks.cshtml','@* Generated by build-home.mjs *@\n'+rows.join('\n')+'\n');
const result=await build({
  define: {__PAGE_BOUNDS__:JSON.stringify(JSON.parse(await readFile(silver+'editorial/manifest.json')).bounds),__BOOK_VERSION__:JSON.stringify(bookVersion),__CATEGORY_VERSION__:JSON.stringify(categoryVersion),__COLLECTION_VERSION__:JSON.stringify(collectionVersion)},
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
await writeFile('docs/landing-bundle-manifest.json',JSON.stringify({entry:'home.js',files:[...expected,'THREE-LICENSE.txt']},null,2)+'\n');
const inputHashes={},outputHashes={};
for(const path of Object.keys(result.metafile.inputs))if(!path.startsWith("<define:"))inputHashes[path]=createHash('sha256').update(await readFile(path)).digest('hex');
inputHashes['Biblioteca.Web/Frontend/home-v4.css']=createHash('sha256').update(categoryCss).digest('hex');
for(const path of [...Object.keys(result.metafile.outputs),'Biblioteca.Web/wwwroot/css/home-v4.css'])outputHashes[path]=createHash('sha256').update(await readFile(path)).digest('hex');
async function fingerprintTree(directory,target,extensions){
  for(const file of await readdir(directory,{withFileTypes:true})){
    const path=directory+'/'+file.name;
    if(file.isDirectory())await fingerprintTree(path,target,extensions);
    else if(!extensions||extensions.test(file.name))target[path]=createHash('sha256').update(await readFile(path)).digest('hex');
  }
}
for(const path of ['package.json','package-lock.json','requirements-build.txt','artwork-sources/categories/star-cells.json','artwork-sources/acervo/editions.json','artwork-sources/silver/reader.webp','docs/landing-bundle-manifest.json'])inputHashes[path]=createHash('sha256').update(await readFile(path)).digest('hex');
for(const directory of ['scripts','Biblioteca.Web/Frontend','Biblioteca.Web/Views'])await fingerprintTree(directory,inputHashes,/\.(?:mjs|js|css|cshtml)$/);
await fingerprintTree('artwork-sources/categories/rasters/infantojuvenil',inputHashes,/-stars\.png$/);
await fingerprintTree('Biblioteca.Web/wwwroot',outputHashes);
await writeFile('docs/landing-build-graph.json',JSON.stringify({...result.metafile,inputHashes,outputHashes,stylesheet:{input:'Biblioteca.Web/Frontend/home-v4.css',output:'Biblioteca.Web/wwwroot/css/home-v4.css',bytes:Buffer.byteLength(stylesheet.code)}},null,2)+'\n');
execFileSync(process.execPath,['scripts/audit-assets.mjs'],{stdio:'inherit'});
console.log('Artefatos gerados obsoletos removidos:',removed);
