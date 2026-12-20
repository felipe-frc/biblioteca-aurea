import {signatureTracks} from './generated/signature-data.js';

export async function sign(link, reduced){
    if(!link||link.dataset.signatureState)return;
    link.dataset.signatureState='preparing';
    const ink=link.querySelector('text');
    const pen=link.querySelector('img');
    const template=link.querySelector('path');
    const isFooter=link.classList.contains('wordmark-name');
    if(reduced.matches){ink.removeAttribute('mask');link.dataset.signatureState='complete';return;}
    try { await Promise.all([document.fonts.load('100px Allura'),pen.decode()]); }
    catch { ink.removeAttribute('mask');link.dataset.signatureState='complete';return; }
    if(reduced.matches){ink.removeAttribute('mask');link.dataset.signatureState='complete';return;}
    const tracks=(isFooter?signatureTracks.institution:signatureTracks.library).map(track=>{
        const {d,length,points}=track;
        const path=template.cloneNode();
        template.after(path);
        path.setAttribute('d',d);
        path.style.strokeDasharray=length+1;
        path.style.strokeDashoffset=length+1;
        return {path,length,points};
    });
    ink.setAttribute('mask','url(#'+template.parentNode.id+')');
    const total=tracks.reduce((a,t)=>a+t.length,0);
    const tip=isFooter?614:620;
    let start=0,cursor=0,offset=0;
    let boxW,boxH,frame;
    link.classList.add('is-writing');
    link.dataset.signatureState='writing';
    function draw(now){
        if(!start){
            start=now;
            boxW=link.clientWidth||1;
            boxH=link.clientHeight||1;
            pen.style.left='0';
            pen.style.top='0';
        }
        const elapsed=reduced.matches?2500:now-start;
        const distance=total*Math.min(1,elapsed/2010);
        while(cursor<tracks.length-1 && distance>=offset+tracks[cursor].length){
            tracks[cursor].path.style.strokeDashoffset=0;
            offset+=tracks[cursor++].length;
        }
        const {path,length,points}=tracks[cursor];
        const local=distance-offset;
        path.style.strokeDashoffset=Math.max(0,length-local);
        const position=Math.min(points.length-1,Math.max(0,local/length*(points.length-1)));
        const lower=Math.floor(position),upper=Math.min(points.length-1,lower+1),t=position-lower;
        const x=points[lower][0]+(points[upper][0]-points[lower][0])*t;
        const y=points[lower][1]+(points[upper][1]-points[lower][1])*t;
        const lift=Math.min(1,Math.max(0,(elapsed-2080)/310));
        const px=((x+(638-tip)*lift)/630)*boxW;
        const py=((y-9*Math.sin(Math.PI*lift))/120)*boxH;
        const deg=4*Math.sin(distance*.025)*(1-lift)+9*lift;
        pen.style.transform=`translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0)`;
        pen.style.rotate=deg.toFixed(2)+'deg';
        if(elapsed<2390)frame=requestAnimationFrame(draw);
        else {
            ink.removeAttribute('mask');
            link.classList.remove('is-writing');
            link.dataset.signatureState='complete';
            pen.style.removeProperty('left');
            pen.style.removeProperty('top');
            pen.style.removeProperty('transform');
            pen.style.removeProperty('rotate');
        }
    }
    frame=requestAnimationFrame(draw);
    window.addEventListener('pagehide',e=>{if(!e.persisted){cancelAnimationFrame(frame);ink.removeAttribute('mask');link.classList.remove('is-writing');}},{once:true});
}
