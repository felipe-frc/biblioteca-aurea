import * as THREE from 'three';
import { BookResources,BOOK } from './book.js';
import { landscape } from './art.js';

const clamp=THREE.MathUtils.clamp;
const mix=THREE.MathUtils.lerp;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

export class BookScene {
  constructor(root,categories,options) {
    this.root=root;this.categories=categories;this.options=options;
    this.canvas=root.querySelector('.books-canvas');this.background=root.querySelector('.landscape-canvas');
    this.backgroundContext=this.background.getContext('2d',{alpha:false});
    this.window=root.querySelector('.scene-window');
    this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,antialias:true,alpha:true,powerPreference:'low-power'});
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFShadowMap;
    this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(34,1,.1,40);this.camera.position.set(0,0,9.6);
    this.scene.add(new THREE.HemisphereLight('#fff8e5','#5b6654',1.6));
    const key=new THREE.DirectionalLight('#fff5da',2.4);key.position.set(-3,8,5);key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-6;key.shadow.camera.right=6;key.shadow.camera.top=6;key.shadow.camera.bottom=-6;
    key.shadow.normalBias=.025;key.shadow.bias=-.0003;key.shadow.radius=3;this.scene.add(key);
    const fill=new THREE.DirectionalLight('#d3dfed',1.1);fill.position.set(5,2,-3);this.scene.add(fill);
    this.resources=new BookResources(this.renderer);
    this.institutional=this.resources.make({name:'Biblioteca Áurea',theme:'aurea',index:0},true);
    this.scene.add(this.institutional.group);
    this.shelf=new THREE.Group();this.scene.add(this.shelf);this.books=[];
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.ShadowMaterial({opacity:.06}));
    floor.rotation.x=-Math.PI/2;floor.position.y=-2.18;floor.receiveShadow=true;this.scene.add(floor);this.floor=floor;
    this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2(3,3);
    this.motionPointer=new THREE.Vector2();this.selected=-1;this.activeTheme='aurea';this.mixTheme=0;
    this.backgrounds=new Map();this.oldBackground=this.getBackground('aurea');this.newBackground=this.oldBackground;
    this.progress=0;this.targetProgress=0;this.intro=options.reduced?1:0;this.needsFrame=true;this.disposed=false;
    this.abort=new AbortController();this.signal=this.abort.signal;this.idleJobs=new Set();
    this.onScroll=()=>{this.targetProgress=scrollY/this.height;this.wake();};
    this.onResize=()=>{this.resize();this.onScroll();};
    this.onVisibility=()=>{if(document.hidden){cancelAnimationFrame(this.frame);this.frame=0;}else this.wake();};
    this.onPointer=e=>this.pointerMove(e);
    this.onLeave=()=>{this.pointer.set(3,3);this.motionPointer.set(0,0);this.release();};
    this.onClick=e=>this.click(e);
  }
  start() {
    const o={passive:true,signal:this.signal};
    window.addEventListener('scroll',this.onScroll,o);window.addEventListener('resize',this.onResize,o);
    document.addEventListener('visibilitychange',this.onVisibility,{signal:this.signal});
    this.canvas.addEventListener('pointermove',this.onPointer,o);this.canvas.addEventListener('pointerleave',this.onLeave,o);
    this.canvas.addEventListener('pointerup',this.onClick,{signal:this.signal});
    this.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.options.onFailure();this.dispose();},{signal:this.signal});
    this.resize();this.onScroll();this.progress=this.targetProgress;
    // Page content and shelf geometry are prepared only as their chapter approaches.
    this.observer=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){if(e.target.id==='sobre')this.institutional.prepareInside();if(e.target.id==='categorias')this.prepareShelf();}
    },{rootMargin:'100% 0px'});
    this.observer.observe(document.querySelector('#sobre'));this.observer.observe(document.querySelector('#categorias'));
    this.wake();
  }
  resize() {
    this.width=innerWidth;this.height=innerHeight;this.mobile=this.width<=760;
    this.pixelRatio=Math.min(devicePixelRatio||1,this.mobile?1.35:1.7);
    this.renderer.setPixelRatio(this.pixelRatio);this.renderer.setSize(this.width,this.height,false);
    this.camera.aspect=this.width/this.height;this.camera.updateProjectionMatrix();
    const rect=this.window.getBoundingClientRect();this.background.width=Math.min(1440,Math.round(rect.width));this.background.height=Math.min(900,Math.round(rect.height));
    this.aboutStart=document.querySelector('#sobre').offsetTop/this.height;
    this.shelfStart=document.querySelector('#categorias').offsetTop/this.height;
    this.backgroundDirty=true;
  }
  getBackground(theme) {
    if(this.backgrounds.has(theme))return this.backgrounds.get(theme);
    const art=landscape(theme,1080,640);this.backgrounds.set(theme,art);
    // Keep only three background canvases; book textures have their own independent lifecycle.
    if(this.backgrounds.size>3){const key=[...this.backgrounds.keys()].find(k=>k!==this.activeTheme&&k!==theme&&k!=='aurea');if(key)this.backgrounds.delete(key);}
    return art;
  }
  changeBackground(theme) {
    if(this.activeTheme===theme)return;
    this.activeTheme=theme;this.oldBackground=this.newBackground;this.newBackground=this.getBackground(theme);this.mixTheme=0;
  }
  prepareShelf() {
    if(this.preparing)return;this.preparing=true;
    const next=()=>{
      if(this.disposed||this.books.length>=this.categories.length)return;
      const index=this.books.length,book=this.resources.make(this.categories[index]);
      book.group.userData.index=index;book.group.traverse(o=>o.userData.index=index);this.books.push(book);this.shelf.add(book.group);this.wake();
      if(this.books.length<this.categories.length)this.schedule(next);
    };
    next();
  }
  schedule(callback) {
    const id=setTimeout(()=>{this.idleJobs.delete(id);callback();},32);this.idleJobs.add(id);
  }
  select(index,transient=true) {this.selected=transient?index:-1;this.preview=index;this.wake();}
  release() { this.selected=-1;this.wake(); }
  pointerMove(event) {
    const r=this.canvas.getBoundingClientRect();this.pointer.set((event.clientX-r.left)/r.width*2-1,-(event.clientY-r.top)/r.height*2+1);
    this.motionPointer.set(this.pointer.x,this.pointer.y);
    if(this.progress>this.shelfStart-.25) {
      this.raycaster.setFromCamera(this.pointer,this.camera);
      const hit=this.raycaster.intersectObjects(this.shelf.children,true)[0];
      if(hit){const i=hit.object.userData.index;if(i!==this.selected)this.options.onSelect(i);this.canvas.style.cursor=this.categories[i].url?'pointer':'grab';}
      else {this.canvas.style.cursor='default';this.release();}
    } else this.canvas.style.cursor='default';
    this.wake();
  }
  click(event) {
    if(this.progress<this.shelfStart-.25)return;
    this.pointerMove(event);this.raycaster.setFromCamera(this.pointer,this.camera);
    const hit=this.raycaster.intersectObjects(this.shelf.children,true)[0];
    if(hit)this.options.onVisit(hit.object.userData.index);
  }
  wake() {if(!this.frame&&!this.disposed&&!document.hidden)this.frame=requestAnimationFrame(t=>this.render(t));}
  render(now) {
    this.frame=0;if(this.disposed)return;
    const dt=Math.min((now-(this.previousTime||now-16))/1000,.25);this.previousTime=now;
    const lerp=this.options.reduced?1:1-Math.exp(-dt*9);
    this.progress=mix(this.progress,this.targetProgress,lerp);
    this.startedAt??=now;this.intro=this.options.reduced?1:clamp((now-this.startedAt)/1200,0,1);
    let open,shelf,about;
    if(this.options.reduced) {
      const y=this.targetProgress;about=y>=this.aboutStart-.3&&y<this.shelfStart-.3?1:0;
      open=about;shelf=y>=this.shelfStart-.3?1:0;
    } else {
      about=smooth(this.aboutStart-.7,this.aboutStart+.25,this.progress);
      open=smooth(this.aboutStart-.55,this.aboutStart+.5,this.progress)*(1-smooth(this.shelfStart-.85,this.shelfStart-.2,this.progress));
      shelf=smooth(this.shelfStart-.65,this.shelfStart+.1,this.progress);
    }
    if(open>.01)this.institutional.prepareInside();if(shelf>.001)this.prepareShelf();
    const heroScale=this.mobile?.66:.89,openScale=this.mobile?.43:.72;
    const bookScale=mix(heroScale,openScale,open)*(1-shelf*.65);
    const book=this.institutional;
    book.group.visible=shelf<.7;
    book.group.scale.setScalar(bookScale);
    const entrance=1-smooth(0,1,this.intro);
    book.group.position.set(mix(0,this.mobile?0:-1.18,about)+open*BOOK.width/2*bookScale,-.2+open*(this.mobile?.26:-.25)-shelf*1.6-entrance*.4,-entrance*2);
    const reactive=this.options.reduced?0:1;
    book.group.rotation.set(mix(-.1,.02,open)+this.motionPointer.y*.025*reactive,mix(.38,0,open)+shelf*1.3+this.motionPointer.x*.035*reactive,mix(-.105,0,open)+entrance*.16);
    book.open(open);
    this.shelf.visible=shelf>.001;
    const n=this.books.length,scale=this.mobile?.48:.72;
    const spacing=this.mobile?.44:.50;
    this.shelf.position.set(this.mobile?0:1.2,this.mobile?.22:-.42,0);
    this.shelf.scale.setScalar(scale);
    const selected=this.selected;
    this.books.forEach((b,i)=>{
      const selectedAmount=selected===i?1:0;
      b.amount=mix(b.amount||0,selectedAmount,lerp);
      const insert=smooth(0,.75,shelf-i*.025);
      let x=(i-(n-1)/2)*spacing;
      if(selected>=0&&selected!==i)x+=(i<selected?-.72:.72);
      const targetX=x;
      b.x=mix(b.x??targetX,targetX,lerp);b.group.position.set(b.x,-(1-insert)*(3+i*.12),b.amount*1.7);
      b.group.rotation.set(0,mix(Math.PI/2,.05,b.amount),0);
      b.group.scale.setScalar(mix(.9,1,b.amount));
    });
    const theme=shelf>.5?(this.categories[this.preview||0]?.theme||'romance'):'aurea';
    this.changeBackground(theme);this.mixTheme=this.options.reduced?1:Math.min(1,this.mixTheme+dt*1.5);
    if(this.mixTheme<1||this.backgroundDirty||this.lastBackgroundTheme!==this.activeTheme) {
      const x=this.backgroundContext,w=this.background.width,h=this.background.height;
      x.globalAlpha=1;x.drawImage(this.oldBackground,0,0,w,h);x.globalAlpha=smooth(0,1,this.mixTheme);x.drawImage(this.newBackground,0,0,w,h);x.globalAlpha=1;
      this.backgroundDirty=false;this.lastBackgroundTheme=this.activeTheme;
    }
    this.window.style.opacity=String(mix(1,.15,about)*(1-shelf)+.38*shelf);
    this.root.querySelector('.scene-index').textContent=shelf>.5?`Á / ${String((this.preview||0)+1).padStart(2,'0')}`:'Á / 01';
    this.floor.visible=shelf>.4;
    this.renderer.render(this.scene,this.camera);
    if(!this.firstFrame){performance.mark('aurea:first-frame');this.firstFrame=true;}
    // Adapt once after sustained slow frames; do not oscillate resolution during interaction.
    if(dt>.032&&this.intro===1)this.slowFrames=(this.slowFrames||0)+1;
    if(this.slowFrames>12&&this.pixelRatio>1){this.pixelRatio=1;this.renderer.setPixelRatio(1);this.renderer.setSize(this.width,this.height,false);this.slowFrames=0;}
    const loading=this.preparing&&this.books.length<this.categories.length;
    const animating=loading||Math.abs(this.progress-this.targetProgress)>.0002||this.intro<1||this.mixTheme<1||this.books.some(b=>Math.abs((b.amount||0)-(selected===this.books.indexOf(b)?1:0))>.001);
    this.canvas.dataset.motion=animating?'moving':'settled';
    if(animating)this.wake();
  }
  dispose() {
    if(this.disposed)return;this.disposed=true;
    cancelAnimationFrame(this.frame);this.abort.abort();this.observer?.disconnect();
    this.idleJobs.forEach(clearTimeout);this.idleJobs.clear();
    this.resources.dispose();this.floor.geometry.dispose();this.floor.material.dispose();
    this.scene.clear();this.renderer.renderLists.dispose();this.renderer.dispose();
    this.backgrounds.clear();this.oldBackground=null;this.newBackground=null;
  }
}
