// Runs without npm dependencies, also in the packaging verification stage.
import {readFile,readdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,relative,sep} from 'node:path';
import {CATEGORY_BOOKS} from '../Biblioteca.Web/Frontend/category-artwork.js';
const root=resolve('Biblioteca.Web/wwwroot'),errors=[];
const hash=async path=>createHash('sha256').update(await readFile(path)).digest('hex');
async function files(path){
    const result=[];
    for(const file of await readdir(path,{withFileTypes:true})){
        const child=resolve(path,file.name);
        if(file.isDirectory())result.push(...await files(child));else result.push(child);
    }
    return result;
}
const graph=JSON.parse(await readFile('docs/landing-build-graph.json'));
if(!graph.inputHashes||!graph.outputHashes)errors.push('Build graph has no integrity evidence; run npm run build.');
for(const [path,expected] of Object.entries({...graph.inputHashes,...graph.outputHashes})){
    // Restored npm inputs are checked when present; source and outputs always are.
    try{if(await hash(path)!==expected)errors.push('Stale build: '+path);}
    catch(e){if(!path.startsWith('node_modules/'))errors.push('Missing build input/output: '+path);}
}
const manifest=JSON.parse(await readFile('docs/landing-bundle-manifest.json'));
const live=new Set(manifest.files);
for(const name of await readdir(resolve(root,'js/home')))if(!live.has(name))errors.push('Orphan bundle: '+name);
for(const name of live)try{await stat(resolve(root,'js/home',name));}catch{errors.push('Missing bundle: '+name);}
const references=new Set();
function collect(value){
    if(typeof value==='string'){
        for(const match of value.matchAll(/(?:src|href)="(\/assets\/[^"?]+)(?:\?[^" ]*)?"/g))references.add(match[1]);
        if(/^\/assets\//.test(value))references.add(value.split('?')[0]);
    }else if(value&&typeof value==='object')for(const child of Object.values(value))collect(child);
}
collect(CATEGORY_BOOKS);
for(const book of CATEGORY_BOOKS)references.add('/assets/home/categories/backgrounds/'+book.key+'.webp');
for(const path of ['assets/home/acervo/manifest.json','assets/home/acervo/materiais/materials-manifest.json'])collect(JSON.parse(await readFile(resolve(root,path))));
const sourceFiles=[...await files(resolve('Biblioteca.Web/Frontend')),...await files(resolve('Biblioteca.Web/Views')),...await files(resolve(root,'css'))];
for(const path of sourceFiles){
    const text=await readFile(path,'utf8');
    if(/\/assets\/home\/institutional\/ophelia\//i.test(text))errors.push('Legacy dependency: '+path);
    for(const match of text.matchAll(/(?:url\(['"]?|(?:src|href)=["']~?)(\/(?:assets|images|fonts|lib|css|js)\/[^\s'"?)]+)(?:\?[^'" )]*)?/g))references.add(match[1]);
}
for(const file of ['front-albedo','spine-albedo','back-albedo','head','tail','fore','folds','gutter','left-page','right-page','pearl-studio'])references.add('/assets/home/institutional/silver/'+file+'.webp');
for(const name of ['title','letter','guide','illustration'])references.add('/assets/home/institutional/silver/editorial/'+name+'.webp');
for(const name of ['studio-r187.bin','rig.bin','editorial/manifest.json'])references.add('/assets/home/institutional/silver/'+name);
references.add('/assets/home/categories/books/infantojuvenil/stars-atlas.png');
const publicFiles=await files(root);
const expectedPublic=new Set(Object.keys(graph.outputHashes||{}).filter(path=>resolve(path).startsWith(root+sep)).map(path=>resolve(path)));
for(const file of publicFiles){
    const path=relative(root,file).split(sep).join('/');
    if(/(?:^|\/)(?:ophelia|original|Frontend|node_modules)(?:\/|$)|\.map$|galeria.*\.html$/.test(path))errors.push('Development/legacy file in public root: '+path);
    if(!expectedPublic.has(file))errors.push('Public file is outside the verified build inventory: '+path);
}
for(const url of references){
    const path=resolve(root,'.'+url);
    if(!path.startsWith(root+sep)){errors.push('Asset outside public root: '+url);continue;}
    try{if(!(await stat(path)).isFile())errors.push('Asset is not a file: '+url);}catch{errors.push('Missing referenced asset: '+url);}
}
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
else console.log('Assets verified:',publicFiles.length,'public files;',references.size,'resolved resource references; exact live bundle graph.');
