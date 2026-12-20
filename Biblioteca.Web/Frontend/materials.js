import * as THREE from 'three';
import {loadImage} from './assets.js';

// Keep photographed pigment in linear light. The microfacet highlight moves
// independently of the diffuse contribution already present in the pictures.
function photograph(map) {
    const m=new THREE.MeshStandardMaterial({
        map,roughness:.86,bumpMap:map,bumpScale:.00026,
        side:THREE.DoubleSide
    });
    m.name=map.name;

    const paper=['letter','guide','guard','title'].includes(map.name);
    const leftSide=map.name==='letter'||map.name==='guard';
    if(paper)m.roughness=.94;
    m.customProgramCacheKey=()=>paper?(leftSide?'printed-L':'printed-R'):'cut';
    m.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader
            .replace('#include <map_fragment>',paper
                ? 'diffuseColor *= texture2D(map, vMapUv);'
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
        iridescence:.65,iridescenceIOR:1.42,iridescenceThicknessRange:[210,560],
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
                normal=normalize(normal+silverMask*slope.x*normalize(dFdx(vViewPosition))
                                       +silverMask*slope.y*normalize(dFdy(vViewPosition)));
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

// Build the program variants while the images decode. A closed binding only
// needs the boards and cut edges; the printed faces are uploaded separately.
export function bindingMaterials(renderer,light,signal) {
    const materials={},photos={};
    const anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy());
    const silverPath='/assets/home/institutional/silver/';
    const image=(file,priority='auto')=>loadImage(file.includes('?')?file:file+'?v='+__BOOK_VERSION__,{priority,signal,critical:true});
    const exterior=Promise.all(['front-albedo','spine-albedo','back-albedo','head','tail','fore','folds','gutter'].map(async name=>{
        const board=name.endsWith('albedo');
        const map=new THREE.Texture();
        Object.assign(map,{name,flipY:false,colorSpace:THREE.SRGBColorSpace,anisotropy});
        photos[name]=map;
        materials[name]=board?silver(map,light):photograph(map);
        const path=board?silverPath+name+'.webp':'/assets/home/institutional/ophelia/'+name+'.webp';
        map.image=await image(board?path:path+'?v='+__BOOK_VERSION__,board?'high':'auto');
        map.needsUpdate=true;
        if(!signal.aborted)renderer.initTexture(map);
    }));
    const guardMap=new THREE.Texture();
    Object.assign(guardMap,{name:'guard',flipY:false,colorSpace:THREE.SRGBColorSpace,anisotropy});
    photos.guard=guardMap;
    materials.guard=photograph(guardMap);
    materials.gold=new THREE.MeshStandardMaterial({color:0xd9ac5e,metalness:.76,roughness:.3,side:THREE.DoubleSide});
    const faces=['title','illustration','letter','guide'];
    for(const face of faces){
        const map=new THREE.Texture();
        map.name=face==='illustration'?'guard':face;
        map.colorSpace=THREE.SRGBColorSpace;
        materials[face==='illustration'?'illustratedGuard':face]=photograph(map);
    }
    exterior.catch(()=>{});
    const printedPages=exterior.then(()=>Promise.all([
            image(silverPath+'left-page.webp','low'),
            image(silverPath+'right-page.webp','low'),
            fetch(silverPath+'editorial/manifest.json?v='+__BOOK_VERSION__).then(r=>{
                if(!r.ok)throw new Error('Diagramação editorial indisponível');
                return r.json();
            }),
            ...faces.map(face=>image(silverPath+'editorial/'+face+'.webp?v='+__BOOK_VERSION__,'low'))
    ]));
    printedPages.catch(()=>{});
    async function printPages() {
        const [left,right,manifest,...printed]=await printedPages;
        if(signal.aborted)return;
        guardMap.image=left;
        guardMap.needsUpdate=true;
        renderer.initTexture(guardMap);
        await new Promise(resolve=>requestAnimationFrame(resolve));
        if(signal.aborted)return;
        photos.letter=photos.guard;
        const rightPaper=new THREE.Texture(right);
        Object.assign(rightPaper,{flipY:false,colorSpace:THREE.SRGBColorSpace,anisotropy,needsUpdate:true});
        photos.guide=photos.title=rightPaper;
        if(signal.aborted)return;
        renderer.initTexture(rightPaper);
        await new Promise(resolve=>requestAnimationFrame(resolve));
        if(signal.aborted){rightPaper.dispose();return;}
        for(const face of faces){
            if(signal.aborted)return;
            const material=materials[face==='illustration'?'illustratedGuard':face];
            const map=new THREE.Texture(printed[faces.indexOf(face)]);
            Object.assign(map,{flipY:false,colorSpace:THREE.SRGBColorSpace,needsUpdate:true});
            map.anisotropy=anisotropy;
            map.name=material.map.name;
            material.map.dispose();
            // Keep the printed glyphs out of the relief. Both shader slots were
            // already present during compilation, so only the samplers change.
            material.map=map;
            material.bumpMap=face==='letter'||face==='illustration'?guardMap:rightPaper;
            renderer.initTexture(map);
            if(face!==faces.at(-1))await new Promise(resolve=>requestAnimationFrame(resolve));
        }
        return manifest.bounds;
    }
    return {materials,exterior,printPages};
}
