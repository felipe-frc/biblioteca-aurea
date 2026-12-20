import {readFile,readdir,stat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,relative,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync,brotliDecompressSync} from 'node:zlib';
const published=resolve(process.argv[2]||'publish');
const source=resolve('Biblioteca.Web/wwwroot'),publicRoot=resolve(published,'wwwroot');
async function list(path){const all=[];for(const f of await readdir(path,{withFileTypes:true})){const p=resolve(path,f.name);if(f.isDirectory())all.push(...await list(p));else all.push(p);}return all;}
const hash=b=>createHash('sha256').update(b).digest('hex');
const expected=new Map(await Promise.all((await list(source)).map(async p=>[relative(source,p),hash(await readFile(p))])));
const issues=[],files=[],seen=new Set();let compressed=0,publicBytes=0;
for(const path of await list(published)){
    const name=relative(published,path).split(sep).join('/'),bytes=await readFile(path);
    files.push({path:name,bytes:bytes.length});
    if(/(?:^|\/)(?:Frontend|ophelia|original|Logs|DataProtection-Keys|node_modules|artwork-sources)(?:\/|$)|\.db(?:-shm|-wal)?$|\.map$|appsettings\.(?:Development|example)\.json$/.test(name))issues.push('Forbidden package file: '+name);
    if(!path.startsWith(publicRoot+sep))continue;
    publicBytes+=bytes.length;
    const key=relative(publicRoot,path),encoding=key.endsWith('.br')?'br':key.endsWith('.gz')?'gz':null;
    const original=encoding?key.slice(0,encoding==='br'?-3:-3):key;
    const decoded=encoding==='br'?brotliDecompressSync(bytes):encoding==='gz'?gunzipSync(bytes):bytes;
    if(!expected.has(original)||expected.get(original)!==hash(decoded))issues.push('Unrecognized or outdated public content: '+key);
    if(encoding)compressed++;else seen.add(key);
}
for(const key of expected.keys())if(!seen.has(key))issues.push('Missing published asset: '+key);
const report={published,fileCount:files.length,bytes:files.reduce((n,f)=>n+f.bytes,0),publicFiles:seen.size,compressedVariants:compressed,publicBytes,issues,files};
await mkdir('TestResults/sanitation',{recursive:true});
await writeFile('TestResults/sanitation/publish-audit.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,files:undefined}));
if(issues.length)process.exitCode=1;
