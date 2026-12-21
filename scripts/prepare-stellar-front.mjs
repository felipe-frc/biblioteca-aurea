// Rectify only the approved front board. The existing spine/back never enter this pipeline.
import {PNG} from 'pngjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const source=process.argv[2];
if(!source)throw Error('Informe o arquivo aprovado da capa frontal.');
const bytes=await readFile(source),image=PNG.sync.read(bytes);
const width=896,height=1284;
const quad=[[151,72],[1038,81],[1040,1371],[149,1370]];
function homography(from,to){
    const rows=[];
    for(let i=0;i<4;i++){
        const [x,y]=from[i],[u,v]=to[i];
        rows.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]);
    }
    for(let col=0;col<8;col++){
        let pivot=col;for(let row=col+1;row<8;row++)if(Math.abs(rows[row][col])>Math.abs(rows[pivot][col]))pivot=row;
        [rows[col],rows[pivot]]=[rows[pivot],rows[col]];
        const scale=rows[col][col];for(let j=col;j<9;j++)rows[col][j]/=scale;
        for(let row=0;row<8;row++)if(row!==col){const factor=rows[row][col];for(let j=col;j<9;j++)rows[row][j]-=rows[col][j]*factor;}
    }
    return rows.map(row=>row[8]);
}
const unit=[[0,0],[1,0],[1,1],[0,1]],forward=homography(unit,quad),inverse=homography(quad,unit);
function project(matrix,x,y){const d=matrix[6]*x+matrix[7]*y+1;return [(matrix[0]*x+matrix[1]*y+matrix[2])/d,(matrix[3]*x+matrix[4]*y+matrix[5])/d];}
const front=new PNG({width,height});
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const [sx,sy]=project(forward,x/(width-1),y/(height-1));
    const X=Math.floor(sx),Y=Math.floor(sy),dx=sx-X,dy=sy-Y;
    const channels=[0,0,0];let alpha=0;
    for(const [u,v,w] of [[0,0,(1-dx)*(1-dy)],[1,0,dx*(1-dy)],[0,1,(1-dx)*dy],[1,1,dx*dy]]){
        const p=((Y+v)*image.width+X+u)*4,a=image.data[p+3]/255;
        alpha+=w*a;for(let c=0;c<3;c++)channels[c]+=image.data[p+c]*w*a;
    }
    const i=(y*width+x)*4;for(let c=0;c<3;c++)front.data[i+c]=Math.round(channels[c]/Math.max(.0001,alpha));front.data[i+3]=Math.round(alpha*255);
}
const directory='Biblioteca.Web/wwwroot/assets/home/categories/books/infantojuvenil';
const sourceDirectory='artwork-sources/categories/rasters/infantojuvenil';
await mkdir(sourceDirectory,{recursive:true});
await writeFile(`${sourceDirectory}/front.png`,PNG.sync.write(front));
execFileSync('python',['-c','from PIL import Image;import sys;Image.open(sys.argv[1]).save(sys.argv[2],format="WEBP",lossless=True,method=6)',`${sourceDirectory}/front.png`,`${directory}/front.webp`]);
await mkdir('TestResults/consolidation-final',{recursive:true});
await writeFile('TestResults/consolidation-final/stellar-front.json',JSON.stringify({source,sha256:createHash('sha256').update(bytes).digest('hex'),quad,width,height,sourceWidth:image.width,sourceHeight:image.height},null,2));
console.log(JSON.stringify({width,height,quad}));
