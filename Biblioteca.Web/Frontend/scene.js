import * as THREE from 'three';
import {bindingMaterials} from './materials.js';
import {makeBook} from './binding.js';
import {mix,smooth,sampleStory} from './cinematics.js';
import {atmosphere} from './atmosphere.js';

// Keep input responsive between WebGL context creation, studio setup and shader compilation.
const yieldToBrowser=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0));

// Frozen RoomEnvironment (sigma .03), RGB + alpha, half float. CubeTexture
// uses reflected X compared with the original render target (baked into the file).
async function studioMap(buffer) {
    const bytes=await buffer;
    // r187 computes the diffuse LOD from the per-face mip chain, including
    // level zero. Its RGBA upload path keeps the half-float samples intact.
    const faces=Array.from({length:6},()=>({width:256,height:256,mipmaps:[]}));
    let offset=0;
    for(let size=256;size>=8;size>>=1){
        for(const face of faces){
            const data=new Uint16Array(bytes,offset,size*size*4);
            offset+=data.byteLength;
            face.mipmaps.push({data,width:size,height:size});
        }
    }
    const map=new THREE.CompressedCubeTexture(faces,THREE.RGBAFormat,THREE.HalfFloatType);
    map.isPMREMTexture=true;
    map.generateMipmaps=false;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.needsUpdate=true;
    return map;
}

export class BookScene {
    constructor(root,options) {
        this.root=root;
        this.options=options;
        this.canvas=root.querySelector('.books-canvas');
        this.ui=root.querySelector('.hero-interface');
        this.wrapper=root.querySelector('.institutional-scene');
        this.abort=new AbortController();
        this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
        this.renderer.autoClear=false;
        this.renderer.setClearColor(0x000000,0);
        this.renderer.shadowMap.enabled=true;
        this.renderer.shadowMap.autoUpdate=false;
        this.renderer.shadowMap.type=THREE.PCFShadowMap;
        this.scene=new THREE.Scene();
        this.scene.name='Áurea persistent studio';
        this.backdrop=new THREE.Scene();

        this.signature=root.querySelector('.reading-signature');
        this.light=new THREE.PointLight(0xffcc73,0,2);
        this.light.position.set(0,.18,.68);

        this.camera=new THREE.PerspectiveCamera(25,1,.1,60);
        this.orbit=new THREE.Vector2();
        this.target=new THREE.Vector2();
        this.studio={value:new THREE.Vector4(),opening:{value:0}};
        this.overCover=false;
        this.ray=new THREE.Raycaster();
        this.pivot=new THREE.Group();
        this.scene.add(this.pivot);
        this.pivot.add(this.light);
        this.sky=atmosphere(this.backdrop,this.pivot);
        this.key=new THREE.DirectionalLight(0xfff7ec,2.05);
        this.key.castShadow=true;
        const shadow=this.key.shadow;
        Object.assign(shadow.camera,{left:-2.75,right:2.75,top:2.75,bottom:-2.75,near:1,far:17});
        shadow.normalBias=.002;
        shadow.bias=-.00012;
        shadow.radius=2.8;
        shadow.mapSize.setScalar(innerWidth<760?1024:1536);
        const rim=new THREE.DirectionalLight(0xe3eeff,1.25);
        rim.position.set(2.4,3,-3);
        const fill=new THREE.DirectionalLight(0xecf3ff,.72);
        fill.position.set(4,-1,4);
        this.scene.add(this.key,rim,fill,new THREE.AmbientLight(0xffffff,.6));
        this.samples=new Float32Array(120);
        this.sampleCount=0;this.sampleTime=0;this.metrics={};
        this.box=new THREE.Box3();
        this.point=new THREE.Vector3();
        this.matrix=new THREE.Matrix4();
        this.center=new THREE.Vector3();
        this.spread=new THREE.Vector3();
        this.hits=[];
        this.elapsed=0;
        this.frame=0;
        this.focus=0;
        this.focusGoal=0;
    }

    async start() {
        const {materials,exterior,printPages}=bindingMaterials(this.renderer,this.studio,this.abort.signal);
        this.book=makeBook(materials);
        this.pivot.add(this.book.model);
        this.coverMesh=this.book.model.getObjectByName('front-surface');
        this.printed=['leaf-recto','leaf-verso','leaf-edge','left-guard','page-right'].map(name=>this.book.model.getObjectByName(name));
        if(this.disposed){this.release(this.scene);return;}
        this.env=await studioMap(this.options.environment);
        if(this.disposed){this.env.dispose();return;}
        this.scene.environment=this.env;
        this.scene.environmentIntensity=.46;
        this.resize();
        this.progress=this.goal;
        this.key.position.set(-3,4,6);
        await yieldToBrowser();
        if(this.disposed)return;
        const programs=Promise.all([this.renderer.compileAsync(this.scene,this.camera),this.renderer.compileAsync(this.backdrop,this.camera)]);
        await exterior;
        if(this.disposed)return;
        this.renderer.initTexture(this.env);
        this.options.environment=null;
        await programs;
        if(this.disposed)return;
        const passive={passive:true,signal:this.abort.signal};
        window.addEventListener('scroll',()=>this.track(),passive);
        window.addEventListener('resize',()=>this.resize(),passive);
        // Moving between displays can change density without changing CSS bounds.
        const watchDensity=()=>{
            matchMedia('(resolution: '+devicePixelRatio.toFixed(4)+'dppx)').addEventListener('change',()=>{
                this.resize();
                watchDensity();
            },{...passive,once:true});
        };
        watchDensity();
        window.addEventListener('pointermove',e=>{
            if(this.goal>.34||this.options.reduced||e.pointerType==='touch')return;
            this.target.set(e.clientX*2/this.w-1,1-e.clientY*2/this.h);
            this.pick=true;
            this.wake();
        },passive);
        document.addEventListener('pointerleave',()=>{this.pick=false;this.overCover=false;this.target.set(0,0);this.wake();},passive);
        document.addEventListener('visibilitychange',()=>{
            this.previous=null;
            if(!document.hidden)this.wake();
        },passive);
        this.canvas.addEventListener('webglcontextlost',e=>{
            e.preventDefault();
            this.options.onFailure();
            this.dispose();
        },passive);
        this.mountReadingControls();
        this.track();
        const prepare=async()=>{
            if(this.preparingPages)return;
            this.preparingPages=true;
            this.editorial=await printPages();
            if(!this.disposed)this.wake();
        };
        this.ensurePages=()=>{
            if(!this.disposed&&!this.preparingPages)prepare().catch(()=>{this.options.onFailure();this.dispose();});
        };
        await prepare();
        if(this.disposed)return;
        // Scroll restoration or an intentional anchor may have changed while
        // the assets were loading. The first visible pose uses that position.
        this.track();
        this.progress=this.goal;
        performance.mark('aurea:resources-ready');
        // Prepare the paper depth programs on the actual drawing buffer.
        // This synchronous pass is cleared before the canvas becomes visible.
        if(this.progress<.325){
            const initial=this.progress;
            this.progress=.6;
            const opened=sampleStory(.6);
            this.book.update(opened);
            this.frameBook(opened,4);
            this.renderer.clear();
            this.renderer.shadowMap.needsUpdate=true;
            this.renderer.render(this.scene,this.camera);
            this.progress=initial;
            this.book.update(sampleStory(initial));
            this.framed=false;
            this.renderer.shadowMap.needsUpdate=true;
        }
        this.ready=true;
        this.render(performance.now());
        await new Promise(resolve=>requestAnimationFrame(resolve));

    }

    mountReadingControls() {
        this.controls=document.createElement('div');
        this.controls.className='reading-zoom';
        this.controls.setAttribute('role','group');
        this.controls.setAttribute('aria-label','Ampliar a leitura');
        this.controls.hidden=true;
        for(const [page,label] of [[-1,'Carta'],[0,'Livro aberto'],[1,'Guia']]) {
            const button=document.createElement('button');
            button.type='button';
            button.textContent=label;
            button.setAttribute('aria-pressed',String(page===0));
            button.addEventListener('click',()=>{
                this.focusGoal=page;
                this.wake();
            },{signal:this.abort.signal});
            this.controls.append(button);
        }
        this.root.querySelector('#sobre').prepend(this.controls);
    }

    resize() {
        this.w=this.canvas.clientWidth;
        this.h=this.canvas.clientHeight;
        this.nav=document.querySelector('.press-header').getBoundingClientRect().height;
        this.length=Math.max(1,this.wrapper.offsetHeight-.34*this.h);
        const aspect=this.w/this.h;
        this.camera.aspect=aspect;
        this.camera.fov=aspect<.8?32:25;
        this.camera.updateProjectionMatrix();
        const budget=navigator.deviceMemory<=4?3200000:6200000;
        this.displayDpr=devicePixelRatio||1;
        const dpr=Math.min(this.displayDpr,2,Math.max(1,Math.sqrt(budget/(this.w*this.h))));
        this.framed=false;
        const sizeChanged=this.nativeDpr!==dpr||this.bufferWidth!==this.w||this.bufferHeight!==this.h;
        this.nativeDpr=dpr;
        if(sizeChanged){
            this.bufferWidth=this.w;
            this.bufferHeight=this.h;
            this.setResolution(dpr);
        }
        this.sky.aspect.value=aspect;
        this.canvas.dataset.engine='three.js r'+THREE.REVISION;
        this.track();
    }

    setResolution(dpr) {
        if(this.renderer.getPixelRatio()!==dpr||this.canvas.width!==Math.floor(this.w*dpr)||this.canvas.height!==Math.floor(this.h*dpr))
            this.renderer.setDrawingBufferSize(this.w,this.h,dpr);
        this.lastResolution=performance.now();
        this.sky.ratio.value=dpr;
        this.samples.fill(0);
        this.sampleCount=0;
        this.sampleTime=0;
    }

    track() {
        const rect=this.wrapper.getBoundingClientRect();
        if(this.outside&&rect.bottom<=0)return;
        this.goal=THREE.MathUtils.clamp(-rect.top/this.length,0,1);
        this.outside=rect.bottom<=0;
        const theme=rect.bottom<this.nav?'midnight':this.goal>.49?'sobre':'hero';
        if(document.body.dataset.navTheme!==theme)document.body.dataset.navTheme=theme;
        if(this.goal>.05)this.ensurePages?.();

        this.wake();
    }

    setReduced(value) {
        this.framed=false;
        this.options.reduced=value;
        this.target.set(0,0);
        this.orbit.set(0,0);
        this.track();
    }

    wake() {
        if(this.ready&&!this.disposed&&!this.frame&&!document.hidden)
            this.frame=requestAnimationFrame(time=>this.render(time));
    }

    frameBook(state,time) {
        const {camera,pivot,book,orbit}=this;
        const motion=this.options.reduced?0:1-smooth(.005,.36,this.progress);
        const intro=motion*(1-smooth(0,1.55,time));
        const azimuth=motion*orbit.x*.52;
        const altitude=motion*orbit.y*.30;
        camera.position.setFromSphericalCoords(1,Math.PI/2-altitude,azimuth);
        camera.lookAt(0,0,0);
        camera.updateMatrixWorld();
        pivot.rotation.set(state.pitch+.11*intro,state.yaw+.36*intro,state.roll,'ZXY');
        book.model.position.x=-.5*1.94*(1-state.cover);
        pivot.updateMatrixWorld(true);

        // Project support points into the rotating camera basis. A world
        // bounding box would pump the zoom when the book passes edge-on.
        const {box,point:p,matrix}=this;
        box.makeEmpty();
        for(const group of book.model.children) {
            matrix.multiplyMatrices(camera.matrixWorldInverse,group.matrixWorld);
            if(group.isGroup) {
                if(group.name==='binding')continue;
                for(const x of [-.12,1.94])for(const y of [-1.45,1.45])for(const z of [-.18,.18])
                    box.expandByPoint(p.set(x,y,z).applyMatrix4(matrix));
            } else if(group.name==='leaf-recto'&&state.leaf>0&&state.leaf<1) {
                const attr=group.geometry.attributes.position;
                for(let i=0;i<attr.count;i+=4) box.expandByPoint(p.fromBufferAttribute(attr,i).applyMatrix4(matrix));
            }
        }
        const center=box.getCenter(this.center);
        const spread=box.getSize(this.spread);
        const narrow=this.w<=760;
        const top=this.nav+mix(25,58,state.approach);
        const bottom=mix(narrow?270:106,narrow?95:84,state.approach);
        const maxH=Math.max(90,this.h-top-bottom);
        const maxW=this.w-(narrow?32:72);
        const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov*.5));
        const zoom=Math.abs(this.focus);
        const envelope=Math.max(spread.y*this.h/maxH,mix(spread.x,1.95,zoom)*this.h/maxW);
        center.x+=this.focus*.945;
        const distance=Math.max(envelope,3.97-.82*state.approach)/(2*tan)+spread.z*.5+intro*.85;
        center.z+=distance;
        camera.position.copy(center.applyMatrix4(camera.matrixWorld));
        const free=Math.max(0,(maxH-spread.y*this.h/(2*tan*(distance-spread.z*.5)))/2);
        this.baseY=(top-bottom)/2+Math.min(free,state.drop*this.h);
        this.bob=motion*3;
        camera.updateMatrixWorld();
        const halfHeight=tan*distance;
        this.sky.spread.value.set(-.945*this.focus/(halfHeight*camera.aspect),0,
            1.91/(halfHeight*camera.aspect),1.42/halfHeight);
        this.baseFoot=-spread.y/(2*halfHeight)-.082;
        this.key.position.set(-3.25+orbit.x*2.1*motion+1.55*Math.sin(state.turn*2*Math.PI),4+orbit.y*motion,6);
    }

    render(time) {
        this.frame=0;
        if(document.hidden||this.disposed)return;
        if(this.displayDpr!==devicePixelRatio)this.resize();
        const ms=this.previous?time-this.previous:16.67;
        this.previous=time;
        const dt=Math.min(ms/1000,.10);
        if(!this.options.reduced)this.elapsed+=dt;
        this.progress=mix(this.progress,this.goal,1-Math.exp(-8*dt));
        if(this.options.reduced||this.outside||Math.abs(this.progress-this.goal)<.00013)this.progress=this.goal;
        this.orbit.lerp(this.target,1-Math.exp(-5.6*dt));
        if(this.orbit.distanceToSquared(this.target)<1e-9)this.orbit.copy(this.target);
        if(this.pick&&(!this.lastPick||time-this.lastPick>=32)){
            this.pick=false;this.lastPick=time;this.hits.length=0;
            this.ray.setFromCamera(this.target,this.camera);
            this.overCover=this.ray.intersectObject(this.coverMesh,false,this.hits).length>0;
        }
        const studio=this.studio.value;
        const hover=this.overCover&&!this.options.reduced&&this.progress<.34;
        studio.w=mix(studio.w,hover?1:0,1-Math.exp(-7*dt));
        studio.z=this.elapsed*.56;
        studio.x=.85*Math.sin(studio.z)+this.orbit.x*2.7;
        studio.y=.56*Math.cos(studio.z*.81)+this.orbit.y*1.7;
        const state=sampleStory(this.progress);
        const canRead=(this.w<=900||this.w/Math.max(1,this.h)<.95)&&state.phase==='reading'&&this.goal>=.704&&this.goal<.88;
        if(this.controls.hidden===canRead)this.controls.hidden=!canRead;
        if(!canRead)this.focusGoal=this.focus=0;
        if(canRead) {
            for(const [index,button] of [...this.controls.children].entries()) {
                const selected=String(this.focusGoal===index-1);
                if(button.getAttribute('aria-pressed')!==selected)button.setAttribute('aria-pressed',selected);
            }
        }
        this.focus=mix(this.focus,this.focusGoal,1-Math.exp(-10*dt));
        if(this.options.reduced||Math.abs(this.focusGoal-this.focus)<.001)this.focus=this.focusGoal;
        const moving=this.progress!==this.goal||this.focus!==this.focusGoal;
        this.pivot.visible=!this.outside;
        for(const mesh of this.printed)mesh.visible=state.cover>0&&!!this.editorial;
        const sky=this.sky;
        const pulse=this.options.reduced?0:Math.sin(Math.PI*(state.cover*.6+state.leaf*.4));
        this.studio.opening.value=Math.sin(Math.PI*state.cover)*(1-state.leaf);
        sky.magic.value=pulse;
        this.light.intensity=pulse*.31;
        const opacity=smooth(.63,.71,this.progress);
        if(this.signatureOpacity!==opacity){this.signatureOpacity=opacity;this.signature.style.opacity=opacity;}
        sky.clock.value=this.elapsed;
        sky.pointer.value.copy(this.orbit).multiplyScalar(1-state.approach);
        sky.reveal.value=state.approach;
        sky.density.value=(1-state.approach)*.91;
        const renderer=this.renderer;
        const readingStill=state.phase==='reading'&&!moving;
        if((readingStill||this.options.reduced)&&renderer.getPixelRatio()!==this.nativeDpr)this.setResolution(this.nativeDpr);
        renderer.clear();
        if(!this.outside) {
            if(this.lastCover!==state.cover||this.lastLeaf!==state.leaf){
                this.book.update(state);
                this.lastCover=state.cover;
                this.lastLeaf=state.leaf;
            }
            const intro=!this.options.reduced&&this.elapsed<1.55;
            if(!this.framed||intro||this.intro||this.lastProgress!==this.progress||
                this.lastFocus!==this.focus||this.orbitX!==this.orbit.x||this.orbitY!==this.orbit.y){
                this.frameBook(state,this.elapsed);
                this.lastY=undefined;
                this.framed=true;
                this.intro=intro;
                this.lastProgress=this.progress;
                this.lastFocus=this.focus;
                this.orbitX=this.orbit.x;
                this.orbitY=this.orbit.y;
            }
            const dy=this.baseY+this.bob*Math.sin(this.elapsed*1.2);
            if(dy!==this.lastY){
                this.camera.setViewOffset(this.w,this.h,0,-dy,this.w,this.h);
                sky.spread.value.y=-dy*2/this.h;
                sky.foot.value.set(.035,sky.spread.value.y+this.baseFoot);
                this.lastY=dy;
            }
            const shadows=renderer.shadowMap,key=this.key.position;
            // Deformed leaves must sample the shadow map from the same pose.
            if(this.shadowCover!==state.cover||this.shadowLeaf!==state.leaf||
                this.shadowYaw!==this.pivot.rotation.y||this.shadowPitch!==this.pivot.rotation.x||
                this.shadowRoll!==this.pivot.rotation.z||
                this.shadowX!==key.x||this.shadowY!==key.y){
                shadows.needsUpdate=true;
                this.shadowCover=state.cover;this.shadowLeaf=state.leaf;
                this.shadowYaw=this.pivot.rotation.y;this.shadowPitch=this.pivot.rotation.x;
                this.shadowRoll=this.pivot.rotation.z;
                this.shadowX=key.x;this.shadowY=key.y;
            }
            const refresh=shadows.needsUpdate;
            // The backdrop pass has no shadow casters. Keep the pending update for the binding.
            shadows.needsUpdate=false;
            renderer.render(this.backdrop,this.camera);
            shadows.needsUpdate=refresh;
        }
        renderer.render(this.scene,this.camera);
        if(state.ui!==this.uiOpacity){
            this.uiOpacity=state.ui;
            this.ui.style.opacity=state.ui;
            this.ui.inert=state.ui<.02;
        }
        if(this.reportedProgress!==this.progress||this.reportedMotion!==moving){
            this.reportedProgress=this.progress;this.reportedMotion=moving;
            Object.assign(this.canvas.dataset,{design:'silver',phase:state.phase,progress:this.progress.toFixed(4),
                cover:state.cover.toFixed(4),leaf:state.leaf.toFixed(4),boundary:'institutional-scene',motion:moving?'moving':'settled'});
        }
        const index=this.sampleCount++%this.samples.length;
        this.sampleTime+=ms-this.samples[index];
        this.samples[index]=ms;
        const info=renderer.info;
        if(this.reading!==(this.progress>=.63)){
            this.reading=this.progress>=.63;
            this.options.onChapterChange();
        }
        const avgMs=this.sampleTime/Math.min(this.sampleCount,this.samples.length);
        // Require a full sampling window and a cooldown. Keep the last stable
        // resolution through short spikes, including the initial shader upload.
        if(this.sampleCount>=90&&!readingStill&&!this.outside&&!this.options.reduced&&time-this.lastResolution>2500){
            const current=renderer.getPixelRatio();
            const floor=Math.max(1,this.nativeDpr*.8);
            const step=.1;
            if(avgMs>25&&current>floor)this.setResolution(Math.max(floor,current-step));
            else if(avgMs<18&&current<this.nativeDpr)this.setResolution(Math.min(this.nativeDpr,current+step));
        }
        window.__aureaMetrics=this.metrics;
        Object.assign(this.metrics,{scrollLength:this.length,navHeight:this.nav,editorial:this.editorial,
            dpr:renderer.getPixelRatio(),drawCalls:info.render.calls,triangles:info.render.triangles,
            geometries:info.memory.geometries,textures:info.memory.textures,
            avgFrameMs:avgMs});
        if(!this.outside&&(moving||(!this.options.reduced&&state.approach<1)))this.wake();
        else this.previous=null;
    }

    release(scene) {
        const materials=new Set(),textures=new Set();
        scene.traverse(node=>{
            node.geometry?.dispose();
            if(node.material)materials.add(node.material);
        });
        for(const material of materials) {
            if(material.bumpMap)textures.add(material.bumpMap);
            if(material.map)textures.add(material.map);
            material.dispose();
        }
        for(const texture of textures){texture.image?.close?.();texture.dispose();}
        scene.clear();
    }

    dispose() {
        if(this.disposed)return;
        this.disposed=true;
        cancelAnimationFrame(this.frame);
        this.abort.abort();
        this.controls?.remove();
        this.ui.inert=false;
        this.ui.style.removeProperty('opacity');
        this.release(this.scene);
        this.release(this.backdrop);
        this.key.shadow.dispose();
        this.env?.dispose();
        this.renderer.dispose();
    }
}
