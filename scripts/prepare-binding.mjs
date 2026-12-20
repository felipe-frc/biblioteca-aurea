// node scripts/prepare-binding.mjs <diretório dos originais aprovados>
// Amostragem 1:1 das áreas internas, sem correção de cor ou de iluminação.
import {PNG} from 'pngjs';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

const target='Biblioteca.Web/wwwroot/assets/home/institutional/ophelia';
const sources=[];
async function source(name, role) {
    const bytes=await readFile(join(process.argv[2],name+'.png'));
    sources.push({name:name+'.png',role,sha256:createHash('sha256').update(bytes).digest('hex')});
    return PNG.sync.read(bytes);
}
async function extract(name,image,x,y,width,height,slope=0) {
    const out=new PNG({width,height});
    for(let col=0;col<width;col++) {
        const top=y+Math.round(slope*col);
        PNG.bitblt(image,out,x+col,top,1,height,col,0);
    }
    // A transparência parcial de algumas fotos pertence à máscara de recorte.
    // Todos os pixels da área útil ficam dentro do tecido/papel.
    await writeFile(join(target,name+'.png'),PNG.sync.write(out,{colorType:2,inputHasAlpha:true}));
}
await source('Apresentação da Biblioteca Áurea em Detalhes-2','juntas, cabeceado e proporções');
await source('Capa Botânica da Biblioteca Áurea','encaixe e relevo');
await source('background-hero','paisagem');
await writeFile(join(target,'background-hero.png'),await readFile(join(process.argv[2],'background-hero.png')));
await extract('front-albedo',await source('Biblioteca Áurea_ Jardim de Lírios-1','frente'),132,23,933,1390);
await extract('back-albedo',await source('Capa Bordada de Lagoa de Lótus-3','verso'),16,17,1021,1405);
await extract('spine-albedo',await source('lombada','dorso'),322,28,248,1705);
await extract('head',await source('Imagem do ChatGPT 14 de dez. de 2026, 17_50_20','corte superior'),355,420,895,385,-.39);
await extract('fore',await source('Imagem do ChatGPT 14 de dez. de 2026, 17_50_34','corte lateral'),0,258,1080,938,-.135);
await extract('tail',await source('Detalhes Dourados de um Livro Floral','corte inferior'),654,701,815,148,-.475);
await extract('folds',await source('Close-up do livro de páginas onduladas','cadernos'),236,100,550,1310);
await extract('gutter',await source('Livro Antigo Aberto com Páginas em Branco-1','vinco'),734,39,68,948);
await extract('guard',await source('Livro Aberto com Ornamentos Clássicos-1','guarda'),51,35,709,948);
await extract('title',await source('Livro Aberto com Moldura Ornamental Vintage-2','folha de rosto'),774,35,717,954);
const spread=await source('Livro Aberto com Molduras Ornamentais','carta e guia');
await extract('letter',spread,47,42,676,994);
await extract('guide',spread,726,42,675,994);
await writeFile(join(target,'artwork.json'),JSON.stringify({design:'ophelia',sources},null,2)+'\n');
