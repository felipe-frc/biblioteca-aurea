import * as THREE from 'three';

const INK = '#831d30', MIDNIGHT = '#17283c', GOLD = '#c49a45';
const BASE_W = 1536, BASE_H = 2304;
function surface(width, height, paper) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(paper,0,0,BASE_W,BASE_H);
    ctx.textBaseline = 'alphabetic';
    return {canvas,ctx};
}
function texture(canvas) {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.flipY = false;
    return map;
}
function print(ctx, text, x, y) {
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.strokeText(text,x,y);
    ctx.fillText(text,x,y);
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

function illustratedGuard(paper,reader,width,height) {
    const page=surface(width,height,paper);
    const w=Math.round((BASE_W-2*154)*.78),h=Math.round(w*reader.height/reader.width);
    const sw=Math.round(w*(width/BASE_W)),sh=Math.round(h*(height/BASE_H));
    const sketch=document.createElement('canvas');
    sketch.width=sw;sketch.height=sh;
    const ctx=sketch.getContext('2d');
    ctx.drawImage(reader,0,0,sw,sh);
    // Fade the edges where the graphite reaches the PNG boundary.
    ctx.globalCompositeOperation='destination-in';
    for(const fade of [ctx.createLinearGradient(0,0,sw,0),ctx.createLinearGradient(0,0,0,sh)]){
        fade.addColorStop(0,'transparent');
        fade.addColorStop(.075,'black');
        fade.addColorStop(.95,'black');
        fade.addColorStop(1,'transparent');
        ctx.fillStyle=fade;
        ctx.fillRect(0,0,sw,sh);
    }
    page.ctx.globalCompositeOperation='multiply';
    page.ctx.drawImage(sketch,(BASE_W-w)/2,(BASE_H-h)/2,w,h);
    return texture(page.canvas);
}

const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));

export async function editorialPages(root, photos, reader, signal) {
    const width = BASE_W, height = BASE_H;
    const title = surface(width, height, photos.title.image);
    title.ctx.textAlign = 'center';
    title.ctx.fillStyle = MIDNIGHT; title.ctx.font = '400 228px Allura';
    title.ctx.fillText('Biblioteca', width / 2, height * .41);
    title.ctx.fillStyle = INK; title.ctx.font = '400 325px Allura';
    title.ctx.fillText('Áurea', width / 2, height * .54);
    title.ctx.fillStyle = GOLD; title.ctx.fillRect(width * .426, height * .585, width * .148, 4);
    title.ctx.fillStyle = '#526064'; title.ctx.font = '400 80px "Brygada 1918"';
    title.ctx.fillText('Uma biblioteca virtual', width / 2, height * .655);
    title.ctx.fillText('feita para você.', width / 2, height * .705);
    await nextFrame();
    if (signal?.aborted) return null;
    const letter = surface(width, height, photos.letter.image);
    const inset = 154, right = width - inset, contentWidth = right - inset;
    const bounds = { pageResolution: `${width}x${height}` };
    function heading(ctx, text, ruby) {
        ctx.fillStyle = ruby ? INK : MIDNIGHT;
        ctx.font = '400 170px Allura';
        print(ctx, text, inset, 300);
    }
    const letterNode = root.querySelector('[data-paper="letter"]');
    const guideNode = root.querySelector('[data-paper="guide"]');
    if (!letterNode || !guideNode) throw new Error('O conteúdo editorial canônico não foi encontrado.');
    heading(letter.ctx, letterNode.querySelector('h2').textContent, true);
    let y = 436;
    for (const paragraph of letterNode.querySelectorAll('p')) {
        const signature = paragraph.classList.contains('signature');
        const salutation = paragraph.classList.contains('salutation');
        letter.ctx.font = signature ? '400 116px Allura' : '400 70px "Brygada 1918"';
        letter.ctx.fillStyle = signature ? INK : salutation ? '#526064' : '#162735';
        for (const line of lines(letter.ctx, paragraph.textContent.trim(), contentWidth)) {
            print(letter.ctx, line, inset, y); y += signature ? 112 : 94;
        }
        y += salutation ? 12 : signature ? 0 : 50;
    }
    bounds.letterEnd = y / height;
    await nextFrame();
    if (signal?.aborted) return null;
    const guide = surface(width, height, photos.guide.image);
    heading(guide.ctx, guideNode.querySelector('h2').textContent, false);
    guide.ctx.fillStyle = GOLD; guide.ctx.fillRect(inset, 361, 210, 4);
    y = 434;
    const steps = [...guideNode.querySelectorAll('li')];
    for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        guide.ctx.font = '400 69px "Brygada 1918"'; guide.ctx.fillStyle = INK;
        print(guide.ctx, step.querySelector('.roman').textContent.trim(), inset, y + 48);
        guide.ctx.font = '500 73px "Brygada 1918"'; guide.ctx.fillStyle = MIDNIGHT;
        print(guide.ctx, step.querySelector('h3').textContent.trim(), inset + 144, y + 48);
        y += 140;
        guide.ctx.font = '400 65px "Brygada 1918"'; guide.ctx.fillStyle = '#1c2a31';
        for (const line of lines(guide.ctx, step.querySelector('p').textContent.trim(), contentWidth - 144)) {
            print(guide.ctx, line, inset + 144, y); y += 84;
        }
        y += 48;
        if (i < steps.length - 1) {
            guide.ctx.strokeStyle = '#c6b99f'; guide.ctx.lineWidth = 2;
            guide.ctx.beginPath(); guide.ctx.moveTo(inset, y); guide.ctx.lineTo(right, y); guide.ctx.stroke();
        }
        y += 48;
    }
    bounds.guideEnd = y / height;
    if (Math.max(bounds.letterEnd, bounds.guideEnd) > .92) throw new Error('A diagramação ultrapassa a área editorial segura.');
    await nextFrame();
    if (signal?.aborted) return null;
    return {illustration: illustratedGuard(photos.guard.image,reader,width,height),title: texture(title.canvas), letter: texture(letter.canvas), guide: texture(guide.canvas), bounds};
}
