import * as THREE from 'three';
// Depth-derived contact/projected shadow, softened only in its own render targets.
export class ContactShadow {
    constructor(scene,size=256) {
        this.scene=scene;this.size=size;this.height=.25;this.targets=[0,1].map(()=>new THREE.WebGLRenderTarget(size,size,{depthBuffer:true}));
        this.camera=new THREE.OrthographicCamera(-3.5,3.5,3.5,-3.5,.01,4.5);
        this.camera.position.set(-.12,-1.56,.30);this.camera.up.set(0,0,-1);this.camera.lookAt(-.12,0,.30);this.camera.layers.set(1);
        this.depth=new THREE.ShaderMaterial({side:THREE.DoubleSide,depthTest:true,depthWrite:true,uniforms:{uGround:{value:-1.57},uLightSlope:{value:new THREE.Vector2(.7,-1.2)}},
            vertexShader:'uniform float uGround;uniform vec2 uLightSlope;void main(){vec4 world=modelMatrix*vec4(position,1.);float height=max(0.,world.y-uGround);world.xz+=uLightSlope*height;gl_Position=projectionMatrix*viewMatrix*world;}',
            fragmentShader:'void main(){float a=pow(1.-gl_FragCoord.z,3.)*.30;gl_FragColor=vec4(.07,.09,.12,a);}'});
        this.blur=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{image:{value:null},direction:{value:new THREE.Vector2()}},
            vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
            fragmentShader:'uniform sampler2D image;uniform vec2 direction;varying vec2 vUv;void main(){vec4 c=texture2D(image,vUv)*.227027;c+=texture2D(image,vUv+direction*1.384615)*.316216;c+=texture2D(image,vUv-direction*1.384615)*.316216;c+=texture2D(image,vUv+direction*3.230769)*.070270;c+=texture2D(image,vUv-direction*3.230769)*.070270;gl_FragColor=c;}'});
        this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.blur);this.pass=new THREE.Scene();this.pass.add(this.quad);this.passCamera=new THREE.Camera();
        this.material=new THREE.MeshBasicMaterial({map:this.targets[0].texture,transparent:true,depthWrite:false,toneMapped:false});
        this.plane=new THREE.Mesh(new THREE.PlaneGeometry(7,7),this.material);this.plane.rotation.x=-Math.PI/2;this.plane.position.set(-.12,-1.57,.30);this.plane.name='Soft depth shadow';scene.add(this.plane);
    }
    update(renderer){
        this.material.opacity=THREE.MathUtils.clamp(1-this.height*.28,.25,1);
        const oldTarget=renderer.getRenderTarget(),oldOverride=this.scene.overrideMaterial,oldAlpha=renderer.getClearAlpha(),color=renderer.getClearColor(new THREE.Color());
        const oldShadow=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;
        this.scene.overrideMaterial=this.depth;renderer.setClearColor(0,0);renderer.setRenderTarget(this.targets[0]);renderer.clear();renderer.render(this.scene,this.camera);this.scene.overrideMaterial=oldOverride;
        for(const [a,b,x,y] of [[0,1,1,0],[1,0,0,1],[0,1,2,0],[1,0,0,2]]){
            this.blur.uniforms.image.value=this.targets[a].texture;const radius=THREE.MathUtils.clamp(.65+this.height*3,.7,4.5);this.blur.uniforms.direction.value.set(x*radius/this.size,y*radius/this.size);
            renderer.setRenderTarget(this.targets[b]);renderer.clear();renderer.render(this.pass,this.passCamera);
        }
        renderer.setRenderTarget(oldTarget);renderer.setClearColor(color,oldAlpha);renderer.shadowMap.autoUpdate=oldShadow;
    }
    dispose(){this.plane.removeFromParent();this.plane.geometry.dispose();this.material.dispose();this.quad.geometry.dispose();this.depth.dispose();this.blur.dispose();for(const target of this.targets)target.dispose();}
}
