import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {loadInstitutionalBook} from './book-rig.js';
import {BookSubject} from './book-subject.js';
import {ContactShadow} from './contact-shadow.js';
import {Aurora} from './aurora.js';
import {mix,damp,clamp,sampleStory} from './cinematics.js';

export class BookScene {
    constructor(root,options) {
        Object.assign(this,{root,options,frame:0,disposed:false,progress:0,targetProgress:0,frameSamples:[],ticks:0});
        this.stage=root.querySelector('.visual-stage');this.canvas=root.querySelector('.books-canvas');this.interface=root.querySelector('.hero-interface');this.word=root.querySelector('#hero-title');
        this.abort=new AbortController();this.signal=this.abort.signal;
        this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
        this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.NeutralToneMapping;this.renderer.toneMappingExposure=1;
        this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFShadowMap;
        this.scene=new THREE.Scene();this.scene.name='Áurea persistent studio';
        this.camera=new THREE.PerspectiveCamera(25,1,.1,60);
        this.key=new THREE.DirectionalLight('#fff4e3',1.8);this.key.position.set(-3.5,5,6);this.key.castShadow=true;
        Object.assign(this.key.shadow.camera,{left:-3.5,right:3.5,top:3.5,bottom:-3.5,near:1,far:20});
        this.key.shadow.radius=3;this.key.shadow.bias=-.00015;this.key.shadow.normalBias=.007;
        this.fill=new THREE.DirectionalLight('#e3ecf4',.65);this.fill.position.set(4,1,5);
        this.rim=new THREE.DirectionalLight('#fff3d7',1.4);this.rim.position.set(1,4,-4);
        this.sweepLight=new THREE.SpotLight('#fff0d5',0,0,.5,.95,0);this.sweepLight.position.set(-5,3,5);
        this.scene.add(this.key,this.fill,this.rim,this.sweepLight,this.sweepLight.target,new THREE.AmbientLight('#ffffff',.15));
        this.pointer=new THREE.Vector2();this.pointerTarget=new THREE.Vector2();this.box=new THREE.Box3();this.center=new THREE.Vector3();
        this.aurora=new Aurora(root,options.reduced,()=>this.wake(),this.signal);
    }
    async start() {
        const asset=await loadInstitutionalBook(this.renderer);
        if(this.disposed){asset.release();return;}
        this.subject=new BookSubject(asset);this.scene.add(this.subject.object);
        const room=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(this.renderer);
        this.environment=pmrem.fromScene(room,.04);this.scene.environment=this.environment.texture;this.scene.environmentIntensity=.16;room.dispose();pmrem.dispose();
        this.shadow=new ContactShadow(this.scene);
        this.categoryColor=await this.readCategoryColor();
        if(this.disposed)return;
        const passive={passive:true,signal:this.signal};
        window.addEventListener('scroll',()=>this.onScroll(),passive);
        window.addEventListener('resize',()=>{this.resize();this.onScroll();},passive);
        window.addEventListener('pointermove',event=>{
            if(this.targetProgress>.09||this.options.reduced)return;
            this.pointerTarget.set(event.clientX/this.width*2-1,1-event.clientY/this.height*2);this.wake();
        },passive);
        document.addEventListener('pointerleave',()=>{this.pointerTarget.set(0,0);this.wake();},passive);
        document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(this.frame);this.frame=0;this.previousTime=null;this.aurora.lastNow=performance.now();this.aurora.deadline=performance.now()+6000;if(!document.hidden)this.wake();},{signal:this.signal});
        this.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.interface.inert=false;this.interface.style.removeProperty('opacity');this.word.style.removeProperty('opacity');this.word.style.removeProperty('transform');this.options.onFailure();this.dispose();},{signal:this.signal});
        this.resize();this.ready=true;this.onScroll();this.progress=this.targetProgress;
        this.renderer.compile(this.scene,this.camera);this.wake();
    }
    async readCategoryColor(){
        // Sample the existing category paper and composite its actual CSS overlay.
        const css=getComputedStyle(document.querySelector('#categorias')).backgroundImage;
        const overlay=css.match(/rgba?\([^)]+\)/)?.[0]||'rgb(245,245,242)';
        const imageUrl=css.match(/url\(["']?([^"')]+)/)?.[1];
        const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d');
        if(imageUrl){const image=new Image();image.src=imageUrl;await image.decode();ctx.drawImage(image,0,0,1,1);}
        ctx.fillStyle=overlay;ctx.fillRect(0,0,1,1);const [r,g,b]=ctx.getImageData(0,0,1,1).data;
        return new THREE.Color(`rgb(${r},${g},${b})`);
    }
    setReduced(value){this.options.reduced=this.aurora.reduced=value;this.pointerTarget.set(0,0);this.onScroll();}
    resize(){
        this.width=innerWidth;this.height=innerHeight;this.navHeight=document.querySelector('.press-header').getBoundingClientRect().height;
        this.pixelRatio=Math.min(devicePixelRatio||1,this.width<760?1.5:1.75);this.renderer.setPixelRatio(this.pixelRatio);this.renderer.setSize(this.width,this.height,false);
        this.camera.aspect=this.width/this.height;this.camera.updateProjectionMatrix();this.key.shadow.mapSize.setScalar(this.width<760?1024:1536);
        if(this.key.shadow.map){this.key.shadow.map.dispose();this.key.shadow.map=null;}
        this.categoryTop=document.querySelector('#categorias').offsetTop;
        this.scrollLength=Math.max(this.height,this.categoryTop-this.height*.34);
        this.canvas.dataset.engine=`three.js r${THREE.REVISION}`;
    }
    onScroll(){this.targetProgress=clamp(scrollY/this.scrollLength);this.canvas.dataset.motion='moving';this.wake();}
    wake(){if(this.ready&&!this.frame&&!this.disposed&&!document.hidden)this.frame=requestAnimationFrame(now=>this.render(now));}
    fitCamera(state){
        // Exact world-space AABB of the articulated/deformed geometry. The resulting
        // perspective frustum contains every corner; no nonuniform model scaling.
        this.subject.object.updateMatrixWorld(true);this.box.setFromObject(this.subject.object);this.box.getCenter(this.center);
        const b=this.box,c=this.center,tan=Math.tan(THREE.MathUtils.degToRad(12.5));
        const margin=this.width<600?18:32,top=this.navHeight+22,bottom=mix(this.width<760?180:110,32,state.approach);
        const availableH=Math.max(80,this.height-top-bottom),availableW=this.width-margin*2;
        const share=mix(Math.min(.62,availableH/this.height*.84),availableH/this.height*.92,state.approach);
        const ideal=(b.max.y-b.min.y)/(2*tan*share);
        let distance=ideal;
        // Reserve margins in normalized image space, including the depth nearest camera.
        for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
            const dx=Math.abs(x-c.x),dy=Math.abs(y-c.y),dz=z-c.z;
            distance=Math.max(distance,dz+dx/(tan*this.camera.aspect*(availableW/this.width)),dz+dy/(tan*(availableH/this.height)));
        }
        distance+=.08;
        const offset=(top-bottom)/(2*this.height)*(2*tan*distance);
        this.camera.position.set(c.x,c.y+offset,c.z+distance);this.camera.lookAt(c.x,c.y+offset,c.z);this.camera.updateMatrixWorld();
        this.viewHeight=2*tan*distance;
        this.frameBounds={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
        for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
            const p=new THREE.Vector3(x,y,z).project(this.camera),px=(p.x+1)*this.width/2,py=(1-p.y)*this.height/2;
            this.frameBounds.left=Math.min(this.frameBounds.left,px);this.frameBounds.right=Math.max(this.frameBounds.right,px);
            this.frameBounds.top=Math.min(this.frameBounds.top,py);this.frameBounds.bottom=Math.max(this.frameBounds.bottom,py);
        }
    }
    render(now){
        this.frame=0;if(this.disposed)return;
        const elapsed=this.previousTime?now-this.previousTime:16.67,dt=Math.min(elapsed/1000,.05);this.previousTime=now;
        this.progress=this.options.reduced?this.targetProgress:damp(this.progress,this.targetProgress,9,dt);
        this.pointer.lerp(this.pointerTarget,this.options.reduced?1:1-Math.exp(-4*dt));
        const state=sampleStory(this.progress),inHero=this.targetProgress<.003;
        const finish=this.aurora.update(now,inHero),kick=this.aurora.sweep;
        this.subject.appearance(finish,.1+kick*.16);this.subject.articulate(state);
        const movement=this.options.reduced?0:(1-state.approach);
        const breath=Math.sin(now*.0011)*.018*movement;
        this.subject.pose({y:state.y+breath,pitch:state.pitch+this.pointer.y*.012*movement,yaw:state.yaw+this.pointer.x*.025*movement+kick*.035,roll:state.roll});
        this.fitCamera(state);
        this.subject.object.position.y+=state.exit*(this.viewHeight+3);
        this.subject.object.visible=state.exit<.999;
        this.shadow.plane.visible=state.exit<.85;
        this.sweepLight.position.set(mix(-5,5,this.aurora.progress),3,6);this.sweepLight.intensity=kick*1.8;
        this.sweepLight.target.position.set(0,0,0);
        const bg=finish.ambient.clone().lerp(this.categoryColor,state.environment);
        this.stage.style.setProperty('--ambient-light',`#${bg.getHexString()}`);
        this.word.style.color=`#${finish.word.getHexString()}`;
        this.interface.style.opacity=state.interface.toFixed(4);this.word.style.opacity=state.title.toFixed(4);
        this.stage.style.setProperty('--ambient-glow',String((1-state.environment)*.45));
        const parallax=this.options.reduced?0:this.progress*32;
        this.word.style.transform=`translate(-50%,${-50-parallax}%) scale(${1+(this.options.reduced?0:this.progress*.20)})`;
        this.interface.inert=state.interface<.02;
        const categoryY=document.querySelector('#categorias').getBoundingClientRect().top;
        this.canvas.style.clipPath=`inset(0 0 ${clamp(this.height-categoryY,0,this.height)}px 0)`;
        const theme=categoryY<this.navHeight?'midnight':state.cover>.5?'sobre':'hero';document.body.dataset.navTheme=theme;
        Object.assign(this.canvas.dataset,{phase:state.phase,finish:this.aurora.selected,colorProgress:this.aurora.progress.toFixed(3),progress:this.progress.toFixed(4),cover:state.cover.toFixed(4),leaf:state.leaf.toFixed(4)});
        if((this.ticks++%3===0||this.options.reduced||(state.approach===1&&Math.abs(this.progress-this.targetProgress)<.00015))&&state.exit<.85)this.shadow.update(this.renderer);
        this.renderer.render(this.scene,this.camera);
        if(this.frameSamples.length>=180)this.frameSamples.shift();this.frameSamples.push(elapsed);
        const avg=this.frameSamples.reduce((a,b)=>a+b,0)/this.frameSamples.length;
        if(avg>27&&this.frameSamples.length>100&&this.pixelRatio>1.25){this.pixelRatio=1.25;this.renderer.setPixelRatio(1.25);this.renderer.setSize(this.width,this.height,false);}
        window.__aureaMetrics={dpr:this.pixelRatio,drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,avgFrameMs:+avg.toFixed(2),maxFrameMs:Math.max(...this.frameSamples),bounds:this.frameBounds,navHeight:this.navHeight,scrollLength:this.scrollLength,editorial:this.subject.metadata.editorialBounds};
        const moving=Math.abs(this.progress-this.targetProgress)>.00015||this.aurora.active&&inHero;
        this.canvas.dataset.motion=moving?'moving':'settled';
        if((state.approach<1&&state.exit<1&&!this.options.reduced)||moving)this.wake();else this.previousTime=null;
    }
    dispose(){
        if(this.disposed)return;this.disposed=true;cancelAnimationFrame(this.frame);this.abort.abort();this.aurora.dispose();this.subject?.dispose();this.shadow?.dispose();this.environment?.dispose();this.key.shadow.map?.dispose();this.key.shadow.mapPass?.dispose();this.scene.clear();this.renderer.renderLists.dispose();this.renderer.dispose();
    }
}
