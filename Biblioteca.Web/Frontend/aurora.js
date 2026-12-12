import * as THREE from 'three';
import {clamp,mix,smooth} from './cinematics.js';
export const FINISHES=Object.freeze({
    midnight:{name:'Midnight',color:'#17293D',word:'#17293D',ambient:'#e7e7e0',metal:.015,roughness:.69},
    vinho:{name:'Vinho',color:'#800E1B',word:'#65232E',ambient:'#e8dfdc',metal:.015,roughness:.67},
    dourado:{name:'Dourado',color:'#C49A45',word:'#91713E',ambient:'#e8e2d3',metal:.035,roughness:.62}
});
export class Aurora {
    constructor(root,reduced,wake,signal) {
        Object.assign(this,{root,reduced,wake,selected:'midnight',paused:false,active:false,progress:1,sweep:0});
        this.current=this.values(FINISHES.midnight);this.to=this.values(FINISHES.midnight);
        this.buttons=[...root.querySelectorAll('button[data-finish]')];this.control=root.querySelector('[data-auto-colors]');
        this.deadline=performance.now()+6000;
        for(const button of this.buttons){button.disabled=false;button.addEventListener('click',()=>this.select(button.dataset.finish),{signal});}
        this.control.disabled=false;
        this.control.addEventListener('click',()=>{this.paused=!this.paused;this.deadline=performance.now()+6000;this.sync();wake();},{signal});
        this.sync();
    }
    values(finish){return {color:new THREE.Color(finish.color),word:new THREE.Color(finish.word),ambient:new THREE.Color(finish.ambient),metal:finish.metal,roughness:finish.roughness};}
    sync(){
        for(const button of this.buttons)button.setAttribute('aria-pressed',String(button.dataset.finish===this.selected));
        this.root.querySelector('[data-finish-name]').textContent=FINISHES[this.selected].name;
        this.control.setAttribute('aria-pressed',String(this.paused));
        const label=this.paused?'Retomar alternância automática de cores':'Pausar alternância automática de cores';
        this.control.setAttribute('aria-label',label);this.control.title=label;
        this.control.querySelector('.auto-symbol').textContent=this.paused?'▷':'Ⅱ';
    }
    select(key){
        this.deadline=performance.now()+6000;
        if(!FINISHES[key]||key===this.selected)return;
        this.selected=key;this.from={};
        for(const [name,value] of Object.entries(this.current))this.from[name]=value?.isColor?value.clone():value;
        this.to=this.values(FINISHES[key]);this.started=performance.now();this.active=true;
        this.sync();this.wake();
    }
    update(now,inHero){
        if(inHero&&!this.inHero)this.deadline=now+6000;
        this.inHero=inHero;
        if(inHero&&!this.reduced&&!this.paused&&!this.active&&now>=this.deadline){
            const keys=Object.keys(FINISHES);this.select(keys[(keys.indexOf(this.selected)+1)%keys.length]);
        }
        // Freeze pigment at the beginning of scroll, including a mid-blend colour.
        if(!inHero&&this.active)this.started+=now-(this.lastNow??now);
        const t=this.active?(this.reduced?1:clamp((now-this.started)/1200)):1;
        if(this.active&&inHero){
            const blend=smooth(0,1,t);
            for(const key of ['color','word','ambient'])this.current[key].lerpColors(this.from[key],this.to[key],blend);
            for(const key of ['metal','roughness'])this.current[key]=mix(this.from[key],this.to[key],blend);
            if(t===1){this.active=false;this.deadline=now+6000;}
        }
        this.lastNow=now;this.progress=t;this.sweep=inHero&&this.active&&!this.reduced?Math.sin(t*Math.PI)**2:0;
        return this.current;
    }
    dispose(){for(const button of [...this.buttons,this.control])button.disabled=true;}
}
