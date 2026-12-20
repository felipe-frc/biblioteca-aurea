// Loopback only. One public reading journey per virtual user, no writes.
import {get,Agent} from 'node:http';
import {writeFile} from 'node:fs/promises';
import {setTimeout as pause} from 'node:timers/promises';
const levels=[5,10,20,50,100,200,500,1000];
const paths=['/','/css/home-v4.css','/js/home/home.js','/assets/home/acervo/manifest.json'];
const rounds=[];
for(const users of levels){
    const agent=new Agent({keepAlive:true,maxSockets:users});
    let errors=0,bytes=0,active=0,peak=0;
    const times=[],codes={};
    function request(path){
        return new Promise(resolve=>{
            const start=performance.now();
            peak=Math.max(peak,++active);
            let finished=false;
            function end(status){
                if(finished)return;
                finished=true;
                active--;
                codes[status]=(codes[status]||0)+1;
                if(status!==200)errors++;
                times.push(performance.now()-start);
                resolve();
            }
            const req=get({host:'127.0.0.1',port:5140,path,agent,headers:{'Accept-Encoding':'br, gzip'}},res=>{
                res.on('data',chunk=>bytes+=chunk.length);
                res.on('error',()=>end('read-error'));
                res.on('end',()=>end(res.statusCode));
            });
            req.setTimeout(10000,()=>req.destroy());
            req.on('error',e=>end(e.code));
        });
    }
    const start=performance.now();
    await Promise.all(Array.from({length:users},async(_,i)=>{
        await pause(200*i/users);
        for(const path of paths){
            await request(path);
            if(path!==paths.at(-1))await pause(80);
        }
    }));
    agent.destroy();
    const seconds=(performance.now()-start)/1000;
    times.sort((a,b)=>a-b);
    const q=p=>times[Math.ceil(p*times.length)-1];
    const round={users,peak,seconds,requests:times.length,rps:times.length/seconds,errors,codes,bytes,p50:q(.5),p95:q(.95),p99:q(.99),max:q(1)};
    rounds.push(round);
    console.log(JSON.stringify(round));
    await writeFile(process.argv[2],JSON.stringify({paths,rounds},null,2));
    if(errors>times.length*.02||round.p95>5000)break;
    await pause(1000);
}
