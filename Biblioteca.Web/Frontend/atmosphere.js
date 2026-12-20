import * as THREE from 'three';

// The clip-space gradient precedes opaque meshes in the same render list.
// Alpha blending keeps the approved photographic studio below the glass.
export function atmosphere(scene,pivot) {
    const uniforms={
        magic:{value:0},clock:{value:0},pointer:{value:new THREE.Vector2()},aspect:{value:1},
        density:{value:1},reveal:{value:0},ratio:{value:1},foot:{value:new THREE.Vector2()},
        spread:{value:new THREE.Vector4()}
    };
    const background=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
        uniforms,depthWrite:false,depthTest:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.OneFactor,
        vertexShader:`
            varying vec2 p;
            void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}
        `,
        fragmentShader:`
            varying vec2 p;
            uniform vec2 pointer,foot;
            uniform vec4 spread;
            uniform float clock,aspect,reveal;
            void main(){
                vec2 q=p-vec2(.22*sin(clock*.25),.17*cos(clock*.21))-.36*pointer;
                float dusk=smoothstep(.1,1.8,length(q*vec2(1.,.74)))+.15*sin(2.8*q.x+q.y);
                vec2 dCore=(p-foot-vec2(.006,.004))*vec2(aspect*3.35,29.);
                vec2 dSoft=(p-foot-vec2(.012,-.004))*vec2(aspect*1.65,12.5);
                float lift=.94+.06*sin(clock*1.2);
                float occlusion=(.34*exp(-dot(dCore,dCore))+.20*exp(-dot(dSoft,dSoft)))*lift*(1.-reveal);
                vec2 delta=abs(p-spread.xy-vec2(.012,-.031))-spread.zw;
                delta*=vec2(aspect,1.);
                float edge=length(max(delta,0.))+min(max(delta.x,delta.y),0.);
                float shade=smoothstep(.82,1.,reveal)*(
                    .26*(1.-smoothstep(-.105,.135,edge))+
                    .16*(1.-smoothstep(-.044,.052,edge)));
                // Sub-LSB interleaved dithering keeps the studio gradient smooth.
                float dither=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;
                gl_FragColor=vec4(.08,.14,.22,max(0.,dusk*.24+occlusion+shade+dither));
            }
        `
    }));
    background.renderOrder=-3;
    background.frustumCulled=false;
    const geometry=new THREE.BufferGeometry();
    const count=640,values=new Float32Array(count*4*3);
    let seed=415;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<count;i++) {
        const a=random(),b=random();
        for(let k=0;k<4;k++)values.set([a,b,k],(i*4+k)*3);
    }
    geometry.setAttribute('position',new THREE.BufferAttribute(values,3));
    const points=new THREE.Points(geometry,new THREE.ShaderMaterial({
        uniforms,transparent:true,depthTest:true,depthWrite:false,
        vertexShader:`
            uniform vec2 pointer;
            uniform float clock,aspect,reveal,ratio,magic;
            varying vec4 tint;
            void main(){
                float seed=position.x, r=position.y, trail=position.z;
                float t=clock-trail*.058;
                float angle=seed*6.283+t*(.022+.038*r)+reveal*2.5;
                float z=.5+.5*sin(3.*angle+17.*r);
                float distance=.41+1.56*r*r+.17*sin(3.*angle+t*.12);
                vec2 loc=vec2(cos(angle)*distance,sin(angle)*(.32+.53*r));
                loc+=.09*vec2(cos(26.*r+t*.3),sin(82.*seed+t*.38));
                loc+=pointer*(.04+.12*z);
                loc.x/=aspect;
                gl_Position=vec4(loc,.99999,1.);
                gl_PointSize=ratio*(1.4+3.6*z*z)*(1.-.14*trail);
                float flare=pow(z,8.);
                tint=vec4(1.,.72,.24,(.25+.7*flare)*exp(-trail*.85));
                if(seed<.42 && magic>0.){
                    if(seed>.105){tint.a*=1.-smoothstep(0.,.45,magic);return;}
                    float age=fract(t*.16+r*19.);
                    vec2 plume=vec2((seed-.0525)*.75+.018*sin(12.*r+t*.8),-.24+age*.98);
                    vec4 spark=projectionMatrix*modelViewMatrix*vec4(plume.x*1.6,plume.y*1.55,.22+.48*r,1.);
                    gl_Position=mix(gl_Position,spark,smoothstep(0.,.45,magic));
                    gl_Position.xy+=vec2(.003*trail*sin(seed*300.),0.)*spark.w;
                    gl_PointSize=ratio*(1.5+2.3*z)*(1.-.2*trail);
                    tint=mix(tint,vec4(.96,.86,.66,magic*sin(age*3.14159)*exp(-trail*.55)),smoothstep(0.,.45,magic));
                }
            }
        `,
        fragmentShader:`
            uniform float density,magic;
            varying vec4 tint;
            void main(){
                float falloff=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
                gl_FragColor=vec4(tint.rgb,tint.a*falloff*max(density,magic));
            }
        `
    }));
    points.frustumCulled=false;
    points.renderOrder=-2;
    scene.add(background);
    pivot.add(points);
    return {...uniforms,background};
}
