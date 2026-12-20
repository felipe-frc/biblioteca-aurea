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
const originalStars=[[906,215,42],[854,151,15],[815,200,12],[804,262,25],[829,282,10],[756,287,9],[975,248,8],[228,440,24],[465,424,11],[509,424,10],[614,427,8],[657,455,38],[749,473,11],[959,434,24],[941,485,10],[399,517,12],[595,533,24],[500,572,32],[270,452,8],[959,555,27],[891,623,32],[604,708,12],[409,634,8],[639,639,8],[876,843,10]];
const centers=originalStars.map(([x,y,r])=>{const p=project(inverse,x,y);return {x:p[0]*(width-1),y:p[1]*(height-1),r:r*width/(quad[1][0]-quad[0][0])};});
const stars=new PNG({width,height});
for(const {x,y,r} of centers)for(let Y=Math.max(0,Math.floor(y-r));Y<Math.min(height,y+r+1);Y++)for(let X=Math.max(0,Math.floor(x-r));X<Math.min(width,x+r+1);X++){
    const d=Math.hypot(X-x,Y-y)/r;if(d>=1)continue;
    const i=(Y*width+X)*4,light=(front.data[i]+front.data[i+1]+front.data[i+2])/765;
    const alpha=Math.round(180*Math.max(0,(light-.32)/.68)*(1-d*d));
    if(alpha>stars.data[i+3]){for(let c=0;c<3;c++)stars.data[i+c]=front.data[i+c];stars.data[i+3]=alpha;}
}
function cell(center){
    let polygon=[[0,0],[width,0],[width,height],[0,height]];
    for(const other of centers){
        if(other===center)continue;
        const a=2*(other.x-center.x),b=2*(other.y-center.y),c=other.x**2+other.y**2-center.x**2-center.y**2,result=[];
        for(let i=0;i<polygon.length;i++){
            const p=polygon[i],q=polygon[(i+1)%polygon.length],P=a*p[0]+b*p[1]-c,Q=a*q[0]+b*q[1]-c;
            if(P<=0)result.push(p);
            if((P<=0)!==(Q<=0)){const t=P/(P-Q);result.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]);}
        }
        polygon=result;
    }
    return polygon.map(p=>p.map(n=>+n.toFixed(3)).join(',')).join(' ');
}
const metadata={width,height,polygons:centers.map(cell)};
const directory='Biblioteca.Web/wwwroot/assets/home/categories/books/infantojuvenil';
const sourceDirectory='artwork-sources/categories/rasters/infantojuvenil';
await mkdir(sourceDirectory,{recursive:true});
await writeFile(`${sourceDirectory}/front.png`,PNG.sync.write(front));
await writeFile(`${directory}/front-stars.png`,PNG.sync.write(stars));
const cellsFile='artwork-sources/categories/star-cells.json';
const cells=JSON.parse(await readFile(cellsFile));cells.front=metadata;
await writeFile(cellsFile,JSON.stringify(cells,null,2)+'\n');
execFileSync('python',['-c','from PIL import Image;import sys;Image.open(sys.argv[1]).save(sys.argv[2],format="WEBP",lossless=True,method=6)',`${sourceDirectory}/front.png`,`${directory}/front.webp`]);
await mkdir('TestResults/consolidation-final',{recursive:true});
await writeFile('TestResults/consolidation-final/stellar-front.json',JSON.stringify({source,sha256:createHash('sha256').update(bytes).digest('hex'),quad,width,height,sourceWidth:image.width,sourceHeight:image.height,stars:centers},null,2));
console.log(JSON.stringify({width,height,stars:centers.length,quad}));
