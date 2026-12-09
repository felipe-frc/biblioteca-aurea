// Original procedural artwork. No remote images, reference textures, or copied assets.
export const palettes = {
  aurea:['#e5dfc9','#9ba58b','#3c5447','#c8b482','#263a30'],
  romance:['#eed9cb','#c5a08c','#786d60','#ac6057','#f4dfbf'],
  fantasia:['#d6dfce','#8faaa1','#304e48','#335c51','#e4d6a1'],
  ficcao:['#c4d3dc','#829ba8','#3d5368','#263b54','#d8e5dc'],
  misterio:['#dbdcd2','#a3aaa2','#5b6664','#b5b7a5','#343d38'],
  terror:['#b9aeac','#79736f','#373c3b','#613d3c','#ead8ba'],
  aventura:['#e9d5b9','#c99d7f','#946e51','#bc754c','#f4e1be'],
  classicos:['#e7dfc9','#c1b395','#7d8268','#dbcca0','#394e43'],
  infantojuvenil:['#dfdfbd','#b3c594','#72986e','#d8b45f','#284b43']
};
function rng(seed) { return () => { seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; }; }
export function canvas(width,height) { const c=document.createElement('canvas'); c.width=width;c.height=height;return c; }
export function landscape(theme='aurea',width=1440,height=760) {
  const c=canvas(width,height),x=c.getContext('2d'),p=palettes[theme]||palettes.aurea;
  const random=rng(831+Object.keys(palettes).indexOf(theme)*531);
  const sky=x.createLinearGradient(0,0,0,height); sky.addColorStop(0,p[0]);sky.addColorStop(.65,p[1]);sky.addColorStop(1,p[2]);
  x.fillStyle=sky;x.fillRect(0,0,width,height);
  // Atmospheric light, deliberately independent from the book geometry.
  const sun=x.createRadialGradient(width*.7,height*.25,0,width*.7,height*.25,width*.36);
  sun.addColorStop(0,'#faf1d27f');sun.addColorStop(1,'#faf1d200');x.fillStyle=sun;x.fillRect(0,0,width,height);
  for(let layer=0;layer<7;layer++) {
    const points=[];
    for(let i=0;i<=100;i++) {
      const u=i/100;
      const wave=Math.sin(u*5+layer*.8)*.13+Math.sin(u*13+layer)*.035+Math.cos(u*23+layer*.5)*.012;
      const peak=theme==='fantasia'?Math.abs(Math.sin(u*9+layer))*.14:0;
      points.push([u*width,height*(.38+layer*.083+wave-peak)]);
    }
    x.beginPath();x.moveTo(0,height);points.forEach(v=>x.lineTo(...v));x.lineTo(width,height);x.closePath();
    x.fillStyle=p[2];x.globalAlpha=.07+layer*.055;x.fill();x.globalAlpha=1;
    x.save();x.clip();
    // Fine broken strokes give the hills an engraved, textile-like surface.
    for(let i=0;i<500;i++) {
      const px=random()*width,py=height*(.25+random()*.75);
      x.strokeStyle=i%3===0?'#f6f1d729':p[2]+'24';x.lineWidth=.5+random();
      x.beginPath();x.moveTo(px,py);x.lineTo(px+3+random()*11,py-2-random()*8);x.stroke();
    }
    x.restore();
  }
  // A meandering river ties the landscape to the editorial cover.
  x.beginPath();x.moveTo(width*.59,height*.52);x.bezierCurveTo(width*.45,height*.64,width*.76,height*.72,width*.42,height);x.lineTo(width*.58,height);x.bezierCurveTo(width*.82,height*.7,width*.5,height*.61,width*.59,height*.52);x.fillStyle=p[0]+'80';x.fill();
  if(['aurea','fantasia','terror','aventura'].includes(theme)) {
    for(let i=0;i<30;i++) {
      const px=(i<15?random()*.3:.78+random()*.22)*width,py=height*(.6+random()*.4),h=35+random()*height*.3;
      x.fillStyle=p[2];x.globalAlpha=.1+random()*.32;
      x.beginPath();x.moveTo(px,py-h);x.lineTo(px-h*.18,py);x.lineTo(px+h*.18,py);x.closePath();x.fill();
    } x.globalAlpha=1;
  }
  if(theme==='ficcao') {
    x.strokeStyle='#e3e9d4b3';x.lineWidth=2;x.beginPath();x.ellipse(width*.75,height*.3,width*.19,height*.04,-.35,0,Math.PI*2);x.stroke();
    x.fillStyle='#e1e1ca';x.beginPath();x.arc(width*.75,height*.3,height*.12,0,Math.PI*2);x.fill();
    for(let i=0;i<100;i++){x.fillStyle='#eff5e9';x.fillRect(random()*width,random()*height*.5,1,1);}
  }
  if(theme==='misterio'||theme==='classicos') {
    x.fillStyle=p[2]+'45';
    for(let i=0;i<7;i++){const px=width*(.04+i*.15);x.fillRect(px,height*.38,width*.04,height*.62);x.beginPath();x.arc(px+width*.08,height*.42,width*.08,Math.PI,0);x.lineTo(px+width*.16,height*.47);x.arc(px+width*.08,height*.47,width*.055,0,Math.PI,true);x.fill();}
  }
  if(theme==='infantojuvenil') {
    for(let i=0;i<8;i++){x.beginPath();x.ellipse(width*(.1+random()*.8),height*(.13+random()*.23),25+random()*40,9,0,0,Math.PI*2);x.fillStyle='#fff9e170';x.fill();}
  }
  // Deterministic paper grain, no per-frame noise work.
  const pixels=x.getImageData(0,0,width,height);
  for(let i=0;i<pixels.data.length;i+=4){const n=(random()-.5)*14;pixels.data[i]+=n;pixels.data[i+1]+=n;pixels.data[i+2]+=n;}
  x.putImageData(pixels,0,0);
  return c;
}
export function coverArt(name,theme,index=0,institutional=false) {
  const c=canvas(768,1088),x=c.getContext('2d'),p=palettes[theme]||palettes.aurea;
  x.fillStyle=p[3];x.fillRect(0,0,768,1088);
  const random=rng(187+index);
  for(let i=0;i<1200;i++){x.fillStyle=i%2?'#ffffff09':'#00000009';x.fillRect(random()*768,random()*1088,1,1+random()*3);}
  x.fillStyle=p[4];x.font='18px "DM Mono"';x.fillText('BIBLIOTECA ÁUREA',58,67);
  x.fillText(institutional?'UMA PÁGINA EM COMUM':`COLEÇÃO LITERÁRIA / ${String(index+1).padStart(2,'0')}`,58,1019);
  x.font=institutional?'151px "Instrument Serif"':'92px "Instrument Serif"';
  const title=institutional?['Biblioteca','Áurea']:wrap(name,17);
  title.forEach((line,i)=>x.fillText(line,55,228+i*(institutional?143:94)));
  const top=institutional?446:400;
  x.save();x.beginPath();x.rect(56,top,656,490);x.clip();
  x.drawImage(landscape(theme,768,600),0,top-25,768,600);
  // Thin architectural arch: an opening into the collection, not a decorative frame.
  x.strokeStyle=p[4]+'a0';x.lineWidth=2;
  for(let i=0;i<9;i++){x.beginPath();x.ellipse(384,top+295,225-i*14,250-i*12,0,Math.PI,Math.PI*2);x.stroke();}
  x.restore();
  x.fillStyle=p[4];x.font='32px "Instrument Serif"';x.fillText('Á',693,1059);
  return c;
}
export function spineArt(name,theme,index=0) {
  const c=canvas(128,1088),x=c.getContext('2d'),p=palettes[theme]||palettes.aurea;
  x.fillStyle=p[3];x.fillRect(0,0,128,1088);
  const shade=x.createLinearGradient(0,0,128,0);shade.addColorStop(0,'#0000002a');shade.addColorStop(.4,'#ffffff0a');shade.addColorStop(1,'#0000002a');x.fillStyle=shade;x.fillRect(0,0,128,1088);
  x.fillStyle=p[4];x.font='28px "DM Mono"';x.textAlign='center';x.fillText(String(index+1).padStart(2,'0'),64,80);
  x.save();x.translate(80,160);x.rotate(Math.PI/2);x.textAlign='left';x.font='49px "Instrument Serif"';x.fillText(name,0,0,720);x.restore();
  x.font='63px "Instrument Serif"';x.fillText('Á',64,1005);return c;
}
export function pageEdges() {
  const c=canvas(128,512),x=c.getContext('2d');x.fillStyle='#e4ddc6';x.fillRect(0,0,128,512);
  for(let i=0;i<512;i+=3){x.fillStyle=i%9===0?'#b9b29e':'#f2ecd8';x.fillRect(0,i,128,1);}return c;
}
export function insideArt(left=false) {
  const c=canvas(768,1088),x=c.getContext('2d');x.fillStyle='#eee9d8';x.fillRect(0,0,768,1088);
  x.fillStyle='#344538';x.font='18px "DM Mono"';x.fillText('BIBLIOTECA ÁUREA',58,68);
  if(left){
    // An original illustration of books, explicitly not a photograph of a physical location.
    x.fillStyle='#c1c8af';x.fillRect(58,130,652,726);
    for(let row=0;row<4;row++) {
      const y=205+row*155;
      x.fillStyle='#52634f';x.fillRect(92,y+98,580,9);
      for(let i=0;i<13;i++){x.fillStyle=['#a78257','#435d50','#d6c99b','#8b9778'][((i+row)*7)%4];x.fillRect(105+i*42,y+(i%3)*13,31,98-(i%3)*13);x.fillStyle='#eee3bf';x.fillRect(113+i*42,y+28+(i%3)*13,14,2);}
    }
    x.font='italic 41px "Instrument Serif"';x.fillStyle='#344538';x.fillText('O acervo em perspectiva.',58,930);
    x.font='14px "DM Mono"';x.fillText('ILUSTRAÇÃO ORIGINAL / ÁUREA',58,980);
  } else {
    x.font='81px "Instrument Serif"';x.fillText('Uma página',60,216);x.fillText('em comum.',60,300);
    x.font='35px "Instrument Serif"';let y=415;
    for(const paragraph of ['A Biblioteca Áurea reúne livros e leitores em um mesmo lugar. Explore o catálogo, conheça as obras e consulte sua disponibilidade.','Cada leitura é uma possibilidade de ampliar o mundo.']){
      for(const line of wrap(paragraph,41)){x.fillText(line,62,y);y+=47;}y+=34;
    }
    x.strokeStyle='#99a18a';x.beginPath();x.moveTo(62,950);x.lineTo(706,950);x.stroke();x.font='16px "DM Mono"';x.fillText('UM UNIVERSO ENTRE PÁGINAS.',62,993);
  }
  x.font='18px "DM Mono"';x.fillText(left?'02':'03',690,1044);
  return c;
}
function wrap(text,max) { const lines=['']; for(const word of text.split(' ')){const last=lines.length-1;if((lines[last]+word).length>max&&lines[last]) lines.push(word+' ');else lines[last]+=word+' ';}return lines.map(l=>l.trim()); }
