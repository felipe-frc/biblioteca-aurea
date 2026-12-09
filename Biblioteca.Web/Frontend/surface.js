/**
 * Casebound-derived physically-inspired book surface shaders for Biblioteca Áurea.
 *
 * Adapted selectively from Casebound (https://github.com/OthmanAdi/casebound)
 * Copyright 2026 Ahmad Othman Ammar Adi (OthmanAdi) — Licensed under Apache License 2.0.
 *
 * Implements:
 *  - Wrapped diffuse + Estevez & Kulla (2017) inverted-Gaussian cloth sheen + Neubelt & Pettineo (2013) visibility
 *  - Mikkelsen unparametrised surface-gradient bump (cloth weave + bookbinding joint groove relief)
 *  - Selective view-dependent metallic gold foil reflection
 *  - 16-tap Vogel-disk soft shadows (eliminating 5-tap penumbra stipple)
 *  - Page gutter bounce light and fold shading
 *  - Page-edge contact occlusion along boards, head/tail, and spine
 */
import * as THREE from 'three';

export const JOINT = {
    corner: 1.25,
    drop: 0.024,
    start: 0.012,
    run: 0.12
};

export const CLOTH = {
    buckram: {
        wrap: 0.30,
        gloss: 0.32,
        sheen: 0.56,
        sheenRough: 0.54,
        weave: 0.16,
        fibre: 0.035,
        mottle: 0.010,
        relief: 0.72,
        exposure: 0.98
    },
    paper: {
        wrap: 0.16,
        gloss: 0.55,
        sheen: 0.12,
        sheenRough: 0.80,
        weave: 0.05,
        fibre: 0.015,
        mottle: 0.004,
        relief: 0.16,
        exposure: 1.04
    }
};

const SHADOW_TAPS = 16;
const SOFT_SHADOWS = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
    /shadow = \(\s*(?:texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( \d, 5, phi \) \* radius, shadowCoord\.z \) \)\s*\+?\s*){5}\) \* 0\.2;/,
    `float bSum = 0.0;
    for ( int i = 0; i < ${SHADOW_TAPS}; i ++ ) bSum += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, ${SHADOW_TAPS}, phi ) * radius, shadowCoord.z ) );
    shadow = bSum / ${SHADOW_TAPS}.0;`
);

const PARS = /* glsl */ `
varying vec3 vViewPosition;

struct BlinnPhongMaterial {
    vec3 diffuseColor;
    vec3 specularColor;
    float specularShininess;
    float specularStrength;
};

uniform float uWrap;
uniform float uGloss;
uniform float uSheen;
uniform float uSheenRough;
uniform float uSpecSpread;
uniform float uWeave;
uniform float uFibre;
uniform float uMottle;
uniform float uBumpGrain;
uniform vec2 uGrainRepeat;
uniform float uGrainScale;
uniform float uGrainRelief;
uniform sampler2D tGrain;
uniform sampler2D tFinish;
uniform vec3 uFoilColor;
uniform float uFoilOpacity;
uniform float uFoilSpecular;
uniform float uFoilDetail;
uniform float uGutter;
uniform float uBounce;
uniform float uBounceReach;
uniform float uBounceSharp;
uniform vec3 uBounceColor;
uniform float uGutterShade;
uniform float uTransmit;
uniform float uExposure;

float bCloth = 1.0;
float bFoil = 0.0;
float bLod = 1.0;
float bMottle = 0.0;

float bHash( vec2 p ) {
    p = fract( p * vec2( 123.34, 456.21 ) );
    p += dot( p, p + 45.32 );
    return fract( p.x * p.y );
}

float bNoise( vec2 p ) {
    vec2 i = floor( p );
    vec2 f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix(
        mix( bHash( i ), bHash( i + vec2( 1.0, 0.0 ) ), f.x ),
        mix( bHash( i + vec2( 0.0, 1.0 ) ), bHash( i + vec2( 1.0, 1.0 ) ), f.x ),
        f.y
    );
}

float bSheenD( float roughness, float NoH ) {
    float inv = 1.0 / max( roughness, 0.05 );
    float sin2 = max( 1.0 - NoH * NoH, 0.0078125 );
    return ( 2.0 + inv ) * pow( sin2, inv * 0.5 ) / ( 2.0 * PI );
}

float bSheenV( float NoV, float NoL ) {
    return 1.0 / ( 4.0 * ( NoL + NoV - NoL * NoV ) + 1e-4 );
}

vec3 bPerturb( vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir ) {
    vec3 sx = dFdx( surfPos );
    vec3 sy = dFdy( surfPos );
    vec3 r1 = cross( sy, surfNorm );
    vec3 r2 = cross( surfNorm, sx );
    float det = dot( sx, r1 ) * faceDir;
    vec3 grad = sign( det ) * ( dHdxy.x * r1 + dHdxy.y * r2 );
    return normalize( abs( det ) * surfNorm - grad );
}

float bFoilPhase( vec3 n ) {
    float ax = - n.x * uFoilDetail + vViewPosition.x * uFoilDetail * 0.12;
    float ay = - n.y * uFoilDetail + vViewPosition.y * uFoilDetail * 0.12;
    return 0.25 * ( sin( ay ) + cos( ax ) );
}

vec3 bFoilTone( float t ) {
    float metal = 0.84 + 0.24 * cos( 6.28318 * t );
    return uFoilColor * metal;
}

#ifdef CASEBOUND_JOINT
uniform vec4 uJoint;
uniform vec2 uHinge;
uniform vec4 uJointShape;
float bJointSlope( float u ) {
    float sb = ( uJoint.x - u ) * uJoint.w;
    float sf = ( u - uJoint.y ) * uJoint.w;
    float s = max( sb, sf );
    float bend = sf > sb ? uHinge.y : uHinge.x;
    float hl = max( uJoint.z * uJoint.w, 1e-4 );
    float p = clamp( s / hl, -1.0, 1.0 );
    float turn = min( 1.2, max( bend, 0.0 ) * 0.5 * ( 1.0 - abs( p ) ) );
    float corner = uJointShape.x * tan( turn ) * smoothstep( 0.0, 0.35, abs( p ) ) * ( p < 0.0 ? 1.0 : -1.0 ) * step( abs( s ), hl );
    float run = max( uJointShape.w, 1e-4 );
    float q = ( s - uJointShape.z ) / run;
    float groove = - uJointShape.y * PI / run * sin( 2.0 * PI * q ) * step( 0.0, q ) * step( q, 1.0 );
    return corner + groove;
}
#endif

void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
    float wrap = uWrap * bCloth;
    float rawNL = dot( geometryNormal, directLight.direction );
    float dotNL = saturate( ( rawNL + wrap ) / ( 1.0 + wrap ) );
    vec3 irradiance = dotNL * directLight.color;
    vec3 through = saturate( - rawNL ) * directLight.color * uTransmit;
    reflectedLight.directDiffuse += ( irradiance + through ) * BRDF_Lambert( material.diffuseColor );

    float shininess = material.specularShininess / ( 1.0 + uSpecSpread );
    float gloss = mix( 1.0, uGloss, bCloth );
    reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, shininess ) * material.specularStrength * gloss;

    vec3 halfDir = normalize( directLight.direction + geometryViewDir );
    float NoH = saturate( dot( geometryNormal, halfDir ) );
    float NoV = saturate( dot( geometryNormal, geometryViewDir ) );
    float NoL = saturate( rawNL );
    vec3 sheenColor = mix( material.diffuseColor, vec3( 1.0 ), 0.32 );
    reflectedLight.directSpecular += directLight.color * NoL * sheenColor * bSheenD( uSheenRough, NoH ) * bSheenV( NoV, NoL ) * uSheen * bCloth;
}

void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
    reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}

#define RE_Direct RE_Direct_BlinnPhong
#define RE_IndirectDiffuse RE_IndirectDiffuse_BlinnPhong
`;

const ALBEDO = /* glsl */ `
#include <map_fragment>
{
    vec2 gUv = vMapUv * uGrainRepeat;
    bLod = 1.0 - smoothstep( 1.0, 3.0, length( fwidth( gUv ) ) * 256.0 );
    #ifdef CASEBOUND_FINISH
        bFoil = texture2D( tFinish, vMapUv ).r * saturate( uFoilOpacity );
    #endif
    bCloth = 1.0 - bFoil;

    float grain = texture2D( tGrain, gUv ).r;
    float gaps = smoothstep( 0.52, 0.18, grain );
    diffuseColor.rgb *= 1.0 - uWeave * bCloth * bLod * gaps;

    float streak = bNoise( vMapUv * vec2( 900.0, 48.0 ) ) + bNoise( vMapUv * vec2( 48.0, 900.0 ) ) - 1.0;
    diffuseColor.rgb *= 1.0 + uFibre * bCloth * bLod * streak;

    vec2 mUv = gUv / max( uGrainScale, 0.1 ) * 6.0;
    bMottle = bNoise( mUv ) * 0.62 + bNoise( mUv * 2.9 + 17.0 ) * 0.38 - 0.5;
    diffuseColor.rgb *= 1.0 + uMottle * bCloth * bMottle * 1.8;
}
`;

const SPECULAR = /* glsl */ `
#include <specularmap_fragment>
specularStrength = max( 0.0, specularStrength + bFoil * uFoilSpecular / max( specular.r, 0.01 ) );
`;

const BUMP = /* glsl */ `
{
    vec2 gUv = vMapUv * uGrainRepeat;
    float g0 = texture2D( tGrain, gUv ).r;
    float gx = texture2D( tGrain, gUv + dFdx( gUv ) ).r;
    float gy = texture2D( tGrain, gUv + dFdy( gUv ) ).r;
    float gs = uBumpGrain * uGrainRelief * mix( 1.0, 0.3, bFoil );
    vec2 dH = vec2( gx - g0, gy - g0 ) * gs;

    #ifdef CASEBOUND_JOINT
        float jOn = step( 0.005, vMapUv.y ) * step( vMapUv.y, 0.995 );
        dH += vec2( dFdx( vMapUv.x ), dFdy( vMapUv.x ) ) * uJoint.w * bJointSlope( vMapUv.x ) * jOn;
    #endif

    normal = bPerturb( - vViewPosition, normal, dH, faceDirection );

    #ifdef CASEBOUND_FINISH
        diffuseColor.rgb = mix( diffuseColor.rgb, bFoilTone( bFoilPhase( normal ) ), bFoil * 0.55 );
    #endif
}
`;

const GUTTER = /* glsl */ `
if ( uGutter >= 0.0 ) {
    float fromSpine = mix( vMapUv.x, 1.0 - vMapUv.x, uGutter );
    float tilt = pow( saturate( 1.0 - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ) ), 1.5 );
    float near = pow( 1.0 - smoothstep( 0.0, max( 0.05, uBounceReach ), fromSpine ), max( 0.25, uBounceSharp ) );
    outgoingLight += uBounceColor * near * ( 0.7 + 0.5 * tilt ) * uBounce;
    float band = 1.0 - smoothstep( 0.0, 0.14, fromSpine );
    float core = 1.0 - smoothstep( 0.0, 0.042, fromSpine );
    float shade = min( 0.52, 0.15 * band * band * ( 0.6 + 0.4 * tilt ) + 0.30 * core * core * core );
    outgoingLight *= 1.0 - shade * uGutterShade;
}
#include <opaque_fragment>
`;

const FINAL = /* glsl */ `
gl_FragColor.rgb *= uExposure;
#include <dithering_fragment>
`;

// Original Hero-only finish. Its output stays in the authored colour domain, just like
// the reference book shader; neither the global renderer nor other books are modified.
const HERO_PARS = /* glsl */ `
uniform sampler2D tHeroSurface;
uniform float uHeroWeight;
float bHeroGlint = 0.0;
vec3 bHeroFilm( vec3 n, vec3 viewDirection ) {
    float nv = clamp( abs( dot( n, viewDirection ) ), 0.0, 1.0 );
    // Optical path through a thin clear coating over the metallic stamp (nanometres).
    float cosInside = sqrt( 1.0 - ( 1.0 - nv * nv ) / ( 1.48 * 1.48 ) );
    vec3 phase = 4.0 * PI * 1.48 * 235.0 * cosInside / vec3( 650.0, 530.0, 460.0 );
    return 0.64 + 0.36 * cos( phase );
}
`;

const HERO_BUMP = /* glsl */ `
{
    vec2 uvStep = 1.0 / vec2( textureSize( tHeroSurface, 0 ) );
    vec2 relief = vec2(
        texture2D( tHeroSurface, vMapUv + vec2( uvStep.x, 0.0 ) ).g - texture2D( tHeroSurface, vMapUv - vec2( uvStep.x, 0.0 ) ).g,
        texture2D( tHeroSurface, vMapUv + vec2( 0.0, uvStep.y ) ).g - texture2D( tHeroSurface, vMapUv - vec2( 0.0, uvStep.y ) ).g
    ) / ( 2.0 * uvStep );
    vec2 screenHeight = vec2( dot( relief, dFdx( vMapUv ) ), dot( relief, dFdy( vMapUv ) ) );
    normal = bPerturb( -vViewPosition, normal, screenHeight * 0.006 * uHeroWeight, faceDirection );
}
`;

const HERO_FINAL = /* glsl */ `
// Only illuminated metal picks up the coating colour. The printed stock is never hue shifted.
float stampLight = 1.0 - exp( -bHeroGlint * 1.8 );
vec3 coating = bHeroFilm( normal, normalize( vViewPosition ) );
gl_FragColor.rgb *= mix( vec3( 1.0 ), coating, bFoil * stampLight * 0.48 * uHeroWeight );
gl_FragColor.rgb *= mix( uExposure, 1.0, uHeroWeight );
#include <dithering_fragment>
`;

export function createCaseboundMaterial(options) {
    // Keep authored sRGB values directly (Casebound S-REN-3) for faithful artwork & bright paper
    if (options.map) options.map.colorSpace = THREE.NoColorSpace;

    const cloth = options.cloth || CLOTH.buckram;
    const mat = new THREE.MeshPhongMaterial({
        map: options.map,
        color: 0xffffff,
        specular: new THREE.Color().setScalar(options.reflectiveness ?? 0.22),
        shininess: options.shininess ?? 26,
        side: options.side ?? THREE.FrontSide
    });
    mat.toneMapped = false;

    if (options.polygonOffset) {
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = options.polygonOffset;
        mat.polygonOffsetUnits = options.polygonOffset;
    }

    const uniforms = {
        uWrap: { value: cloth.wrap },
        uGloss: { value: cloth.gloss },
        uSheen: { value: cloth.sheen },
        uSheenRough: { value: cloth.sheenRough },
        uSpecSpread: { value: 3.1 },
        uWeave: { value: cloth.weave },
        uFibre: { value: cloth.fibre },
        uMottle: { value: cloth.mottle ?? 0 },
        uBumpGrain: { value: options.bumpGrain ?? 0.012 },
        uGrainRepeat: { value: new THREE.Vector2(...(options.grainRepeat ?? [16, 12])) },
        uGrainScale: { value: options.grainPerUnit ?? 2.6 },
        uGrainRelief: { value: cloth.relief ?? 0.65 },
        tGrain: { value: options.grain },
        tFinish: { value: options.finish ?? null },
        uFoilColor: { value: new THREE.Color(options.foilColor ?? '#dfb868').convertLinearToSRGB() },
        uFoilOpacity: { value: options.foilOpacity ?? 0.85 },
        uFoilSpecular: { value: options.foilSpecular ?? 0.45 },
        uFoilDetail: { value: options.foilDetail ?? 2.6 },
        uGutter: { value: options.gutter ?? -1 },
        uBounce: { value: 0.14 },
        uBounceReach: { value: 0.26 },
        uBounceSharp: { value: 1.8 },
        uBounceColor: { value: new THREE.Color(0.95, 0.92, 0.86) },
        uGutterShade: { value: options.gutterShade ?? 0.9 },
        uTransmit: { value: options.transmit ?? 0 },
        uExposure: { value: options.exposure ?? cloth.exposure ?? 0.98 },
        uJoint: {
            value: options.joint
                ? new THREE.Vector4(options.joint.back, options.joint.front, options.joint.half, options.joint.length)
                : new THREE.Vector4()
        },
        uHinge: { value: new THREE.Vector2(Math.PI / 2, Math.PI / 2) },
        uJointShape: { value: new THREE.Vector4(JOINT.corner, JOINT.drop, JOINT.start, JOINT.run) }
    };

    mat.userData.uniforms = uniforms;
    if (options.heroSurface) {
        uniforms.tHeroSurface = { value: options.heroSurface };
        uniforms.uHeroWeight = { value: 1 };
    }
    mat.defines = { ...(mat.defines ?? {}) };
    if (options.joint) mat.defines.CASEBOUND_JOINT = '';
    if (options.finish) mat.defines.CASEBOUND_FINISH = '';

    mat.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        let pars = PARS;
        let albedo = ALBEDO;
        let bump = BUMP;
        let specular = SPECULAR;
        if (options.heroSurface) {
            pars = HERO_PARS + pars;
            pars = pars.replace(
                'reflectedLight.directDiffuse += ( irradiance + through )',
                'reflectedLight.directDiffuse += mix( 1.0, 1.48, uHeroWeight ) * ( irradiance + through )'
            ).replace(
                'reflectedLight.indirectDiffuse += irradiance',
                'reflectedLight.indirectDiffuse += mix( 1.0, 1.20, uHeroWeight ) * irradiance'
            ).replace(
                'float NoH = saturate( dot( geometryNormal, halfDir ) );',
                `float NoH = saturate( dot( geometryNormal, halfDir ) );
                bHeroGlint += pow( NoH, 12.0 ) * saturate( rawNL ) * dot( directLight.color, vec3( 0.2126, 0.7152, 0.0722 ) );`
            );
            albedo = albedo.replace('bCloth = 1.0 - bFoil;', `
                bFoil = mix( bFoil, texture2D( tHeroSurface, vMapUv ).r * saturate( uFoilOpacity ), uHeroWeight );
                bCloth = 1.0 - bFoil;`);
            bump = bump.replace('    #ifdef CASEBOUND_FINISH', HERO_BUMP + '\n    #ifdef CASEBOUND_FINISH');
            specular = specular.replace('bFoil * uFoilSpecular', 'bFoil * mix( uFoilSpecular, 0.12, uHeroWeight )');
        }
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <shadowmap_pars_fragment>', SOFT_SHADOWS)
            .replace('#include <lights_phong_pars_fragment>', pars)
            .replace('#include <map_fragment>', albedo)
            .replace('#include <specularmap_fragment>', specular)
            .replace('#include <normal_fragment_maps>', bump)
            .replace('#include <opaque_fragment>', GUTTER)
            .replace('#include <colorspace_fragment>', '')
            .replace('#include <dithering_fragment>', options.heroSurface ? HERO_FINAL : FINAL);
        if (options.heroSurface) shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>', '');
    };

    mat.customProgramCacheKey = () =>
        `aurea-casebound-${options.joint ? 'j' : ''}${options.finish ? 'f' : ''}${options.gutter !== undefined ? 'g' : ''}${options.heroSurface ? 'hero-optical' : ''}`;

    return mat;
}

export function createCaseboundEdgeMaterial(map, tint = '#f7f3eb') {
    if (map) map.colorSpace = THREE.NoColorSpace;
    const mat = new THREE.MeshPhongMaterial({
        map,
        color: new THREE.Color(tint),
        specular: new THREE.Color(0.06, 0.06, 0.06),
        shininess: 10,
        side: THREE.DoubleSide
    });
    mat.toneMapped = false;

    mat.onBeforeCompile = shader => {
        shader.uniforms.uEdgeEnds = { value: new THREE.Color('#dfd5c3') };
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying float vEdgeEnd;\nvarying vec2 vEdgeUv;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdgeEnd = abs( normal.y );\nvEdgeUv = uv;');
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying float vEdgeEnd;\nvarying vec2 vEdgeUv;\nuniform vec3 uEdgeEnds;')
            .replace(
                '#include <map_fragment>',
                `#include <map_fragment>
                diffuseColor.rgb *= mix( vec3( 1.0 ), uEdgeEnds, vEdgeEnd * 0.48 );
                float edgeBorder = 1.0 - smoothstep( 0.0, 0.12, min( vEdgeUv.x, 1.0 - vEdgeUv.x ) );
                diffuseColor.rgb *= 1.0 - 0.24 * edgeBorder * edgeBorder;`
            )
            .replace('#include <colorspace_fragment>', '');
    };
    mat.customProgramCacheKey = () => 'aurea-casebound-edge';
    return mat;
}
