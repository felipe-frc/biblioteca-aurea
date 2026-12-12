import * as THREE from 'three';
// Original, localized surface motion. Pigment/lettering and foil never change colour.
export class SurfaceEffects {
    constructor(materials){this.materials=materials;this.cursor=new THREE.Vector2(.55,.48);this.target=this.cursor.clone();this.maps=[];this.uniforms=[];}
    async start(){
        await Promise.all(this.materials.filter(m=>m.userData.motionMask).map(async material=>{
            const mask=await new THREE.TextureLoader().loadAsync(material.userData.motionMask+`?v=${__BOOK_VERSION__}`);mask.colorSpace=THREE.NoColorSpace;this.maps.push(mask);
            const uniforms={uArtTime:{value:0},uArtStrength:{value:0},uArtCursor:{value:this.cursor},uArtMask:{value:mask}};this.uniforms.push(uniforms);
            material.onBeforeCompile=shader=>{
                Object.assign(shader.uniforms,uniforms);
                shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uArtMask;uniform float uArtTime;uniform float uArtStrength;uniform vec2 uArtCursor;');
                const motion=`vec3 artMask=texture2D(uArtMask,vMapUv).rgb;
                    vec2 delta=vMapUv-uArtCursor;float distanceToPointer=length(delta);
                    float ripple=sin(distanceToPointer*105.-uArtTime*1.8)*exp(-distanceToPointer*5.);
                    vec2 artUv=vMapUv;
                    artUv.x+=uArtStrength*(artMask.r*.00065*(sin(vMapUv.y*155.+uArtTime*.7)+ripple)+artMask.g*.00012*sin(uArtTime*.8+vMapUv.y*5.)+artMask.b*.00032*sin(uArtTime*.55));
                    artUv.y+=uArtStrength*(artMask.r*.00035*sin(vMapUv.x*90.-uArtTime*.75)+artMask.b*.00025*cos(uArtTime*.55));`;
                shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',motion+'\n'+THREE.ShaderChunk.map_fragment.replaceAll('vMapUv','artUv'));
                shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
                    float waterNormal=texture2D(uArtMask,vMapUv).r*uArtStrength;
                    normal=normalize(normal+vec3(sin(vMapUv.y*185.+uArtTime*.8),cos(vMapUv.x*140.-uArtTime*.7),0.)*waterNormal*.012);
                    roughnessFactor=clamp(roughnessFactor+waterNormal*.018*sin(vMapUv.y*120.+uArtTime*.6),.18,1.);`);
                material.userData.artUniforms=uniforms;
            };
            material.customProgramCacheKey=()=> 'aurea-ophelia-water-v1';material.needsUpdate=true;
        }));
    }
    update(now,dt,strength){this.cursor.lerp(this.target,1-Math.exp(-3.8*dt));for(const uniforms of this.uniforms){uniforms.uArtTime.value=now*.001;uniforms.uArtStrength.value=strength;}}
    dispose(){for(const map of this.maps){map.source.data?.close?.();map.dispose();}this.maps.length=0;}
}
