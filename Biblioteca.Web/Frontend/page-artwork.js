import * as THREE from 'three';

const INK = '#800e1b', MIDNIGHT = '#17293d', IVORY = '#f2e5d0', GOLD = '#c49a45';
function surface(width, height, background) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (background) {ctx.fillStyle = background; ctx.fillRect(0, 0, width, height);}
    ctx.textBaseline = 'alphabetic';
    return {canvas,ctx};
}
function texture(canvas, color = true) {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    map.anisotropy = 8;
    return map;
}
function lines(ctx, text, width) {
    const result = []; let line = '';
    for (const word of text.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > width) {result.push(line); line = word;}
        else line = next;
    }
    if (line) result.push(line);
    return result;
}

export function coverPrint() {
    const {canvas,ctx} = surface(1536, 2219);
    ctx.fillStyle = INK; ctx.textAlign = 'center';
    ctx.font = '400 169px "Cormorant Garamond"';
    ctx.fillText('Biblioteca', 768, 2219 * 242 / 310);
    ctx.font = '400 249px "Cormorant Garamond"';
    ctx.fillText('Áurea', 768, 2219 * 268 / 310);
    return texture(canvas);
}
export function spinePrint() {
    const {canvas,ctx} = surface(384, 2048);
    ctx.translate(192, 1024); ctx.rotate(Math.PI / 2);
    ctx.font = '400 189px "Cormorant Garamond"';
    ctx.fillStyle = INK; ctx.textAlign = 'center';
    ctx.fillText('Biblioteca Áurea', 0, 51);
    return texture(canvas);
}
export function endpaperPrint() {
    const {canvas,ctx} = surface(512, 768);
    ctx.fillStyle = '#917b54'; ctx.font = 'italic 400 92px "Cormorant Garamond"';
    ctx.textAlign = 'center'; ctx.fillText('Áurea', 256, 412);
    return texture(canvas);
}

export function editorialPages(root = document) {
    const width = 1536, height = 2304;
    const title = surface(width, height, IVORY);
    title.ctx.textAlign = 'center';
    title.ctx.fillStyle = MIDNIGHT; title.ctx.font = '400 192px "Cormorant Garamond"';
    title.ctx.fillText('Biblioteca', width / 2, height * .41);
    title.ctx.fillStyle = INK; title.ctx.font = '400 316px "Cormorant Garamond"';
    title.ctx.fillText('Áurea', width / 2, height * .54);
    title.ctx.fillStyle = GOLD; title.ctx.fillRect(width * .426, height * .585, width * .148, 4);
    title.ctx.fillStyle = '#746957'; title.ctx.font = 'italic 400 90px "Cormorant Garamond"';
    title.ctx.fillText('Uma biblioteca virtual', width / 2, height * .655);
    title.ctx.fillText('feita para você.', width / 2, height * .705);
    const letter = surface(width, height, IVORY), guide = surface(width, height, IVORY);
    const inset = 136, right = width - inset, contentWidth = right - inset;
    const bounds = {};
    function heading(ctx, text, italic) {
        ctx.fillStyle = italic ? INK : MIDNIGHT;
        ctx.font = `${italic ? 'italic ' : ''}400 173px "Cormorant Garamond"`;
        ctx.fillText(text, inset, 300);
    }
    const letterNode = root.querySelector('[data-paper="letter"]');
    const guideNode = root.querySelector('[data-paper="guide"]');
    if (!letterNode || !guideNode) throw new Error('O conteúdo editorial canônico não foi encontrado.');
    heading(letter.ctx, letterNode.querySelector('h2').textContent, true);
    let y = 424;
    for (const paragraph of letterNode.querySelectorAll('p')) {
        const signature = paragraph.classList.contains('signature');
        const salutation = paragraph.classList.contains('salutation');
        letter.ctx.font = `${signature || salutation ? 'italic ' : ''}400 ${signature ? 101 : 78}px "Cormorant Garamond"`;
        letter.ctx.fillStyle = signature ? INK : salutation ? '#746957' : '#403a32';
        for (const line of lines(letter.ctx, paragraph.textContent.trim(), contentWidth)) {
            letter.ctx.fillText(line, inset, y); y += signature ? 117 : 108;
        }
        y += salutation ? 12 : signature ? 0 : 53;
    }
    bounds.letterEnd = y / height;
    heading(guide.ctx, guideNode.querySelector('h2').textContent, false);
    guide.ctx.fillStyle = GOLD; guide.ctx.fillRect(inset, 361, 210, 4);
    y = 434;
    const steps = [...guideNode.querySelectorAll('li')];
    for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        guide.ctx.font = '400 76px "Cormorant Garamond"'; guide.ctx.fillStyle = INK;
        guide.ctx.fillText(step.querySelector('.roman').textContent.trim(), inset, y + 48);
        guide.ctx.font = '400 85px "Cormorant Garamond"'; guide.ctx.fillStyle = MIDNIGHT;
        guide.ctx.fillText(step.querySelector('h3').textContent.trim(), inset + 144, y + 48);
        y += 140;
        guide.ctx.font = '400 68px "Cormorant Garamond"'; guide.ctx.fillStyle = '#665e51';
        for (const line of lines(guide.ctx, step.querySelector('p').textContent.trim(), contentWidth - 144)) {
            guide.ctx.fillText(line, inset + 144, y); y += 92;
        }
        y += 62;
        if (i < steps.length - 1) {
            guide.ctx.strokeStyle = '#c6b99f'; guide.ctx.lineWidth = 2;
            guide.ctx.beginPath(); guide.ctx.moveTo(inset, y); guide.ctx.lineTo(right, y); guide.ctx.stroke();
        }
        y += 65;
    }
    bounds.guideEnd = y / height;
    if (Math.max(bounds.letterEnd, bounds.guideEnd) > .92) throw new Error('A diagramação ultrapassa a área editorial segura.');
    for (const [page, number, x] of [[letter, '01', inset], [guide, '02', right]]) {
        page.ctx.font = '400 55px "Cormorant Garamond"'; page.ctx.fillStyle = '#86765e';
        page.ctx.textAlign = number === '01' ? 'left' : 'right';
        page.ctx.fillText(number, x, height - 76);
    }
    return {title: texture(title.canvas), letter: texture(letter.canvas), guide: texture(guide.canvas), bounds};
}

// Clean material data: woven relief and roughness, not a lit photograph.
export function clothMaps() {
    const size = 256, normal = surface(size,size), rough = surface(size,size), albedo = surface(size,size);
    const n = normal.ctx.createImageData(size,size), r = rough.ctx.createImageData(size,size), a = albedo.ctx.createImageData(size,size);
    const heightAt = (x,y) => {
        const u = x / size * Math.PI * 32, v = y / size * Math.PI * 32;
        return Math.sin(u)*.34 + Math.cos(v)*.30 + Math.sin(u*2+Math.cos(v))*.045;
    };
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
        const i=(y*size+x)*4, h=heightAt(x,y);
        const dx=(heightAt(x+1,y)-heightAt(x-1,y))*1.2, dy=(heightAt(x,y+1)-heightAt(x,y-1))*1.2;
        const length=Math.hypot(dx,dy,1);
        n.data.set([Math.round(128-dx/length*127),Math.round(128-dy/length*127),Math.round(128+127/length),255],i);
        const rv=Math.round(196+h*16); r.data.set([rv,rv,rv,255],i);
        const av=Math.round(247+h*3); a.data.set([av,av,av,255],i);
    }
    normal.ctx.putImageData(n,0,0); rough.ctx.putImageData(r,0,0); albedo.ctx.putImageData(a,0,0);
    const maps={normal:texture(normal.canvas,false),roughness:texture(rough.canvas,false),albedo:texture(albedo.canvas)};
    for (const map of Object.values(maps)) {map.wrapS=map.wrapT=THREE.RepeatWrapping; map.repeat.set(6,8);}
    return maps;
}
export function paperMaps() {
    const {canvas,ctx}=surface(256,256); const data=ctx.createImageData(256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++) {
        const i=(y*256+x)*4, v=128+Math.round(Math.sin(x*12.9898+y*78.233)*7);
        data.data.set([128+(v-128)*.4,128+(v-128)*.4,254,255],i);
    }
    ctx.putImageData(data,0,0);const normal=texture(canvas,false);normal.wrapS=normal.wrapT=THREE.RepeatWrapping;normal.repeat.set(9,13);
    const edge=surface(512,128,'#eee5d6');
    for(let x=0;x<512;x++) {const v=Math.round(208+Math.sin(x*2.399)*12);edge.ctx.fillStyle=`rgb(${v},${v-7},${v-18})`;edge.ctx.fillRect(x,0,Math.sin(x*4.37)>.3?1:.3,128);}
    return {normal,edge:texture(edge.canvas)};
}
