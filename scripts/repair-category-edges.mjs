// Remove only neutral-white boundary contamination next to darker cover pixels.
// No resampling, cropping, dimension changes or modification of external originals.
import {PNG} from 'pngjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {CATEGORY_BOOKS} from '../Biblioteca.Web/Frontend/category-artwork.js';

const report=[];
for(const book of CATEGORY_BOOKS) {
    for(const side of ['front','back','spine']) {
        const source=book.faces[side].match(/src="([^"]+\.png)"/)?.[1];
        if(!source)continue;
        const file='Biblioteca.Web/wwwroot'+source;
        const image=PNG.sync.read(await readFile(file));
        const {width,height,data}=image;
        const original=Buffer.from(data);
        const offset=(x,y)=>(y*width+x)*4;
        const white=i=>original[i+3]>240&&Math.min(original[i],original[i+1],original[i+2])>238&&Math.max(original[i],original[i+1],original[i+2])-Math.min(original[i],original[i+1],original[i+2])<24;
        let pixels=0;
        function boundary(length,depth,point) {
            const limit=Math.max(2,Math.floor(depth*.018));
            for(let row=0;row<length;row++) {
                const first=offset(...point(row,0));
                if(!white(first))continue;
                let count=0;
                while(count<=limit&&white(offset(...point(row,count))))count++;
                if(count>limit)continue;
                const inside=offset(...point(row,Math.min(limit+2,count+3)));
                const brightness=(original[inside]+original[inside+1]+original[inside+2])/3;
                if(brightness>=170||original[inside+3]<250)continue;
                for(let column=0;column<count;column++) {
                    const i=offset(...point(row,column));
                    data.set(original.subarray(inside,inside+3),i);
                    pixels++;
                }
            }
        }
        boundary(height,width,(row,d)=>[d,row]);
        boundary(height,width,(row,d)=>[width-1-d,row]);
        boundary(width,height,(row,d)=>[row,d]);
        boundary(width,height,(row,d)=>[row,height-1-d]);
        if(pixels)await writeFile(file,PNG.sync.write(image));
        report.push({genre:book.key,side,source,pixels,width,height});
    }
}
await mkdir('TestResults/editorial',{recursive:true});
await writeFile('TestResults/editorial/edges.json',JSON.stringify(report,null,2));
console.log(report.filter(row=>row.pixels));
