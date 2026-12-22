import * as THREE from 'three';
import {loadImage,prepareImages} from './assets.js';

// Keep photographed pigment in linear light. The microfacet highlight moves
// independently of the diffuse contribution already present in the pictures.
function photograph(map,stock) {
    const m=new THREE.MeshStandardMaterial({
        map,roughness:.86,bumpMap:stock??map,bumpScale:.00026,
        side:THREE.DoubleSide
    });
    m.name=map.name;

    const paper=!!stock;
    const leftSide=map.name==='letter'||map.name==='illustration';
    if(paper)m.roughness=.94;
    m.customProgramCacheKey=()=>paper?(map.name==='illustration'?'graphite':leftSide?'letter':'right'):'cut';
    m.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader
            .replace('#include <map_fragment>',paper
                ? `vec4 ink=texture2D(map,vMapUv,-.55);
                   vec3 stock=texture2D(bumpMap,vBumpMapUv).rgb;
                   diffuseColor.rgb*=${map.name==='illustration'?'stock*ink.rgb':'mix(stock,ink.rgb,ink.a)'};`
                : '#include <map_fragment>')
            .replace('#include <metalnessmap_fragment>',`
                #include <metalnessmap_fragment>
                vec3 pigment=diffuseColor.rgb;
                float foil=${paper?'smoothstep(.14,.32,pigment.r-pigment.b)*smoothstep(.11,.28,pigment.g)':'0.'};
                // Ink and gilded illustration are pigment on matte paper.
                // Keep the board's metallic film in silver(), away from these normals.
                roughnessFactor=roughness;
                metalnessFactor=0.;
            `)
            .replace('#include <opaque_fragment>',`
                outgoingLight=pigment*(.49+.28*foil)+.436*totalDiffuse+
                    totalSpecular*(.12+.88*foil);
                ${paper?`float edge=min(vMapUv.x,1.-vMapUv.x);
                float gutter=${leftSide?'1.-vMapUv.x':'vMapUv.x'};
                float contact=1.-.15*exp(-edge*110.)-.17*exp(-gutter*24.);
                outgoingLight=contact*(.69*totalDiffuse+.045*pigment+
                    (.035)*totalSpecular+.29*foil*pigment);
                // Soft shoulder retains the engraved highlights, including pale feather tips.
                vec3 peak=max(outgoingLight-.78,vec3(0.));
                outgoingLight-=peak-peak/(1.+4.6*peak);`:''}
                #include <opaque_fragment>
            `);
    };
    return m;
}

// Facet boundaries in the rectified cover UVs. Keep ink and gold out of the film.
function silver(map,light){
    const spine=map.name==='spine-albedo';
    const m=new THREE.MeshPhysicalMaterial({
        map,bumpMap:map,bumpScale:.00075,roughness:.42,metalness:.52,
        iridescence:.65,iridescenceIOR:1.42,iridescenceThicknessMinimum:210,iridescenceThicknessMaximum:560,
        side:THREE.DoubleSide
    });
    m.name=map.name;
    m.userData.fixedPigment=true;
    m.customProgramCacheKey=()=>'silver-binding';
    m.onBeforeCompile=shader=>{
        shader.uniforms.uStudio=light;
        shader.uniforms.uOpening=light.opening;
        shader.uniforms.uIsSpine={value:spine?1.:0.};
        shader.fragmentShader='uniform float uOpening; uniform float uIsSpine; uniform vec4 uStudio;\n'+shader.fragmentShader
            .replace('#include <normal_fragment_maps>',`
                #include <normal_fragment_maps>
                vec2 p=vMapUv;
                float facet=0.;
                if(p.y<.34*p.x) facet=1.;
                if(p.y<.207*p.x-.043) facet=2.;
                if(p.y>.207*p.x-.043 && p.y<.14+2.12*(p.x-.754)) facet=3.;
                if(p.y>.34-.94*(p.x-.845) && p.y<.14+2.12*(p.x-.754)) facet=4.;
                if(p.y>.638+.303*p.x) facet=5.;
                if(p.y>.8-.672*(p.x-.54)) facet=6.;
                if(p.y>.8+.5*(p.x-.54)) facet=7.;
                if(p.y>.8-.20*(p.x-.54) && p.y<.8+.05*(p.x-.54)) facet=8.;
                if(p.y>.8-.19*(p.x-.54) && p.y<.75+1.55*(p.x-.84) && p.x>.84) facet=9.;
                facet*=(1.-uIsSpine);
                vec3 pigment=diffuseColor.rgb;
                float foil=smoothstep(.045,.19,pigment.r-pigment.b);
                float silverMask=(1.-foil)*smoothstep(.055,.27,pigment.g);
                vec2 slope=vec2(cos(2.4*facet),sin(2.4*facet))*.14*step(.5,facet);
                // Tangents follow the binding through the entire revolution.
                vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);
                vec2 du=dFdx(p),dv=dFdy(p);
                vec3 tangent=normalize(dx*dv.y-dy*du.y);
                vec3 bitangent=normalize(dy*du.x-dx*dv.x);
                normal=normalize(normal+silverMask*(slope.x*tangent-slope.y*bitangent));
                metalnessFactor=.52*silverMask+.76*foil;
                roughnessFactor=mix(.52,.34,silverMask+foil);
            `)
            .replace('#include <lights_physical_fragment>',`
                #include <lights_physical_fragment>
                material.iridescence*=silverMask;
                material.iridescenceThickness=345.+105.*sin(facet*2.1+dot(p,vec2(1.1,1.6)));
            `)
            .replace('#include <opaque_fragment>',`
                vec3 viewDir=normalize(vViewPosition);
                vec3 reflected=reflect(-viewDir,normal);
                float fresnel=pow(1.-clamp(dot(viewDir,normal),0.,1.),3.);
                vec3 source=normalize(vec3(uStudio.xy,1.));
                float incidence=clamp(dot(normal,normalize(viewDir+source)),0.,1.);
                float opticalPath=2.84*material.iridescenceThickness*sqrt(.5+.5*incidence*incidence);
                vec3 spectrum=.5+.5*cos(6.283185*opticalPath/vec3(650.,530.,445.));
                spectrum.g=mix(spectrum.g,.5,.42);
                float sweep=dot(reflected,source)+dot(p-.5,vec2(.48,-.36))+.15*sin(uStudio.z);
                float glint=exp(-9.*pow(abs(sweep-.65),2.));
                float film=silverMask*(.5+.5*glint)*(.32+.26*uStudio.w+.18*fresnel)*mix(1.,.42,1.-step(.5,facet));
                outgoingLight=.62*pigment+.36*totalDiffuse+(.18+.20*foil)*totalSpecular;
                outgoingLight*=1.+film*(spectrum-.45);
                outgoingLight+=film*glint*spectrum*.23;
                float alignment=dot(reflected,normalize(vec3(-.48,.42,.76)));
                float ray=exp(-60.*abs(alignment+.12*dot(p-.5,slope)-.78));
                float flash=uOpening*silverMask*(.32+.68*glint+.48*fresnel);
                outgoingLight+=flash*(spectrum*(.42+.6*ray)+.13*ray);
                #include <opaque_fragment>
            `);
    };
    return m;
}

// Allocate each sampler once. All variants can compile before decoding ends.
export function bindingMaterials(renderer,light,signal){
    const materials={},maps=new Map();
    const anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy());
    const root='/assets/home/institutional/silver/';
    function sampler(name,path=name){
        const map=new THREE.Texture();
        Object.assign(map,{name,flipY:false,colorSpace:THREE.SRGBColorSpace,anisotropy});
        maps.set(path,map);
        return map;
    }
    for(const name of ['front-albedo','back-albedo','spine-albedo'])materials[name]=silver(sampler(name),light);
    const left=sampler('left-page'),right=sampler('right-page');
    materials.guard=photograph(left);
    for(const face of ['title','illustration','letter','guide']){
        const stock=face==='letter'||face==='illustration'?left:right;
        materials[face==='illustration'?'illustratedGuard':face]=photograph(sampler(face,'editorial/'+face),stock);
    }
    for(const name of ['head','tail','fore','folds','gutter'])materials[name]=photograph(sampler(name));
    materials.gold=new THREE.MeshStandardMaterial({color:0xd9ac5e,metalness:.76,roughness:.3,side:THREE.DoubleSide});
    async function upload([path,map]){
        const cover=document.querySelector('.hero-fallback img');
        if(path==='front-albedo'&&cover){
            await cover.decode();
            map.image=cover;
        }else map.image=await loadImage(root+path+'.webp?v='+__BOOK_VERSION__,{signal,priority:'high'});
        if(signal.aborted){map.image.close?.();return;}
        map.needsUpdate=true;
        renderer.initTexture(map);
    }
    return {materials,prepare:()=>prepareImages([...maps],upload,signal)};
}
