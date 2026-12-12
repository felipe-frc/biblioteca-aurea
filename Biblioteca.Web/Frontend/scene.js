import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {loadInstitutionalBook} from './book-rig.js';
import {BookSubject} from './book-subject.js';
import {ContactShadow} from './contact-shadow.js';
import {SurfaceEffects} from './cover-effects.js';
import {mix,damp,clamp,sampleStory} from './cinematics.js';

export class BookScene {
    constructor(root,options) {
        Object.assign(this,{root,options,frame:0,disposed:false,progress:0,targetProgress:0,frameSamples:[],ticks:0});
        this.stage=root.querySelector('.visual-stage');this.canvas=root.querySelector('.books-canvas');this.interface=root.querySelector('.hero-interface');
        this.abort=new AbortController();this.signal=this.abort.signal;
        this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
        this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.NeutralToneMapping;this.renderer.toneMappingExposure=1;
        this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFShadowMap;
        this.scene=new THREE.Scene();this.scene.name='Áurea persistent studio';
        this.camera=new THREE.PerspectiveCamera(25,1,.1,60);
        this.key=new THREE.DirectionalLight('#f1f6ff',2.05);this.key.position.set(-3.5,5,6);this.key.castShadow=true;
        Object.assign(this.key.shadow.camera,{left:-3.5,right:3.5,top:3.5,bottom:-3.5,near:1,far:20});
        this.key.shadow.radius=3;this.key.shadow.bias=-.00015;this.key.shadow.normalBias=.007;
        this.fill=new THREE.DirectionalLight('#eef5ff',1.10);this.fill.position.set(4,1,5);
        this.rim=new THREE.DirectionalLight('#dce9f6',1.25);this.rim.position.set(1,4,-4);
        this.scene.add(this.key,this.fill,this.rim,new THREE.AmbientLight('#ffffff',.15));
        this.pointer=new THREE.Vector2();this.pointerTarget=new THREE.Vector2();this.box=new THREE.Box3();this.center=new THREE.Vector3();
        this.raycaster=new THREE.Raycaster();this.hitPointer=new THREE.Vector2();
    }
    async start() {
        const asset=await loadInstitutionalBook(this.renderer);
        if(this.disposed){asset.release();return;}
        this.subject=new BookSubject(asset);this.scene.add(this.subject.object);
        const room=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(this.renderer);
        this.environment=pmrem.fromScene(room,.04);this.scene.environment=this.environment.texture;this.scene.environmentIntensity=.28;room.dispose();pmrem.dispose();
        this.shadow=new ContactShadow(this.scene);
        this.effects=new SurfaceEffects(asset.materials);await this.effects.start();
        if(this.disposed)return;
        const passive={passive:true,signal:this.signal};
        window.addEventListener('scroll',()=>this.onScroll(),passive);
        window.addEventListener('resize',()=>{this.resize();this.onScroll();},passive);
        window.addEventListener('pointermove',event=>{
            if(this.targetProgress>.09||this.options.reduced)return;
            this.pointerTarget.set(event.clientX/this.width*2-1,1-event.clientY/this.height*2);
            this.hitPointer.copy(this.pointerTarget);this.raycaster.setFromCamera(this.hitPointer,this.camera);
            const surface=this.subject.object.getObjectByName('front-surface');const hit=this.raycaster.intersectObject(surface)[0];if(hit)this.effects.target.copy(hit.uv);this.wake();
        },passive);
        document.addEventListener('pointerleave',()=>{this.pointerTarget.set(0,0);this.wake();},passive);
        document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(this.frame);this.frame=0;this.previousTime=null;if(!document.hidden)this.wake();},{signal:this.signal});
        this.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.interface.inert=false;this.interface.style.removeProperty('opacity');this.options.onFailure();this.dispose();},{signal:this.signal});
        this.resize();this.ready=true;this.onScroll();this.progress=this.targetProgress;
        this.subject.articulate(sampleStory(this.progress));this.fitCamera(sampleStory(this.progress));await this.renderer.compileAsync(this.scene,this.camera);this.wake();
    }
    setReduced(value){this.options.reduced=value;this.pointerTarget.set(0,0);this.onScroll();}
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
        const state=sampleStory(this.progress),artActive=this.targetProgress<.27&&!this.options.reduced;
        this.effects.update(now,dt,artActive ? .55 : 0);this.subject.articulate(state);
        const movement=this.options.reduced?0:(1-state.approach);
        const breath=Math.sin(now*.0011)*.018*movement;
        this.subject.pose({y:state.y+breath,pitch:state.pitch+this.pointer.y*.012*movement,yaw:state.yaw+this.pointer.x*.025*movement,roll:state.roll});
        this.fitCamera(state);
        this.subject.object.position.y+=state.exit*(this.viewHeight+3);
        this.subject.object.visible=state.exit<.999;
        this.shadow.plane.visible=state.exit<.85;this.shadow.height=Math.max(.01,this.box.min.y+state.exit*(this.viewHeight+3)-this.shadow.plane.position.y);
        this.key.position.x=-3.5+this.pointer.x*.18*(1-state.approach);
        this.shadow.depth.uniforms.uLightSlope.value.set(-this.key.position.x/this.key.position.y,-this.key.position.z/this.key.position.y);
        this.interface.style.opacity=state.interface.toFixed(4);
        this.interface.inert=state.interface<.02;
        const categoryY=document.querySelector('#categorias').getBoundingClientRect().top;
        this.canvas.dataset.boundary='institutional-scene';
        if(categoryY<=0){this.subject.object.visible=false;this.shadow.plane.visible=false;}
        const theme=categoryY<this.navHeight?'midnight':state.cover>.5?'sobre':'hero';document.body.dataset.navTheme=theme;
        Object.assign(this.canvas.dataset,{phase:state.phase,design:'ophelia',progress:this.progress.toFixed(4),cover:state.cover.toFixed(4),leaf:state.leaf.toFixed(4)});
        if((this.ticks++%3===0||this.options.reduced||(state.approach===1&&Math.abs(this.progress-this.targetProgress)<.00015))&&state.exit<.85)this.shadow.update(this.renderer);
        this.renderer.render(this.scene,this.camera);
        if(this.frameSamples.length>=180)this.frameSamples.shift();this.frameSamples.push(elapsed);
        const avg=this.frameSamples.reduce((a,b)=>a+b,0)/this.frameSamples.length;
        if(avg>27&&this.frameSamples.length>100&&this.pixelRatio>1.25){this.pixelRatio=1.25;this.renderer.setPixelRatio(1.25);this.renderer.setSize(this.width,this.height,false);}
        window.__aureaMetrics={dpr:this.pixelRatio,drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,avgFrameMs:+avg.toFixed(2),maxFrameMs:Math.max(...this.frameSamples),bounds:this.frameBounds,navHeight:this.navHeight,scrollLength:this.scrollLength,editorial:this.subject.metadata.editorialBounds};
        const moving=Math.abs(this.progress-this.targetProgress)>.00015;
        this.canvas.dataset.motion=moving?'moving':'settled';
        if((state.approach<1&&state.exit<1&&!this.options.reduced)||moving)this.wake();else this.previousTime=null;
    }
    dispose(){
        if(this.disposed)return;this.disposed=true;cancelAnimationFrame(this.frame);this.abort.abort();this.effects?.dispose();this.subject?.dispose();this.shadow?.dispose();this.environment?.dispose();this.key.shadow.map?.dispose();this.key.shadow.mapPass?.dispose();this.scene.clear();this.renderer.renderLists.dispose();this.renderer.dispose();
    }
}
