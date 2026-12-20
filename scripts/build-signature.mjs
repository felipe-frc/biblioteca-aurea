import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {strokes,institution} from '../Biblioteca.Web/Frontend/signature-paths.js';

const hash=createHash('sha256').update(JSON.stringify({strokes,institution})).update('step-0.75').digest('hex');
const file='Biblioteca.Web/Frontend/generated/signature-data.js';
const header='// Generated SVG arc-length samples '+hash+'\n';
try{if((await readFile(file,'utf8')).startsWith(header))process.exit(0)}catch{}
const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'chrome':undefined});
try{
    const page=await browser.newPage();
    const data=await page.evaluate(groups=>Object.fromEntries(Object.entries(groups).map(([name,paths])=>[name,paths.flatMap(d=>d.split(/ (?=M)/)).map(d=>{
        const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);
        const length=path.getTotalLength(),count=Math.ceil(length/.75),points=[];
        for(let i=0;i<=count;i++){
            const p=path.getPointAtLength(length*i/count);
            points.push([+p.x.toFixed(4),+p.y.toFixed(4)]);
        }
        return {d,length,points};
    })])),{library:strokes,institution});
    await mkdir('Biblioteca.Web/Frontend/generated',{recursive:true});
    await writeFile(file,header+'export const signatureTracks='+JSON.stringify(data)+';\n');
}finally{await browser.close()}
