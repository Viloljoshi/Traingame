// Colours of the open land: soil and turf close by, scrub, forest and bare rock on the hills, haze over the far ranges.
import * as THREE from 'three';
import { U } from './uniforms.js';
import { soilTex, turfTex } from './textures.js';

const NOISE = `
  float h1(vec2 p){p=mod(p,1024.);return fract(sin(dot(p,vec2(12.7,78.2)))*4375.5);}
  float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
  /* fades out whatever is finer than a pixel */
  float seen(float size,float px){return 1.-smoothstep(.3,.9,px/size);}
  /* tree crowns, scrub and rock bands; slope 0 flat to 1 upright, z height in metres */
  vec3 hillside(vec3 low,vec2 p,float z,float slope,float px,float wet){
    float big=n1(p*.006),mid=n1(p*.024+7.),crown=mix(.5,n1(p*.13),seen(8.,px)),leaf=mix(.5,n1(p*.42+3.),seen(2.4,px));
    float lush=mix(.86,1.,wet);
    vec3 grass=mix(vec3(.19,.2,.075),vec3(.12,.19,.055),wet)*(.8+.4*mid);
    vec3 wood=mix(vec3(.034,.062,.022),vec3(.075,.115,.036),crown*.7+leaf*.3)*(.8+.45*big);
    float trees=smoothstep(.2,.46,mid*.45+big*.3+slope*.75+min(z,300.)*.0006);
    vec3 c=mix(grass,wood,trees*lush);
    float band=sin(z*.115+3.*n1(p*.011)+1.3*mid);
    float cliff=smoothstep(.40,.62,slope+.1*band+.1*(mid-.5));
    float layer=mix(.5,n1(vec2(z*.55,p.x*.02+p.y*.02)),seen(3.,px));
    vec3 rock=mix(vec3(.105,.092,.078),vec3(.2,.175,.15),layer)*(.75+.5*leaf);
    c=mix(c,rock,cliff*(1.-.35*trees));
    return mix(low,c,smoothstep(.05,.2,slope+min(max(z-70.,0.),120.)*.0012));
  }`;

/** the city seen from far away: roofs, streets and tree tops as a mosaic. Hills and the wet flats along the creeks keep their own colours */
const TOWN = `
  vec3 roofs(vec2 p,float px){
    vec2 q=vec2(p.x*.96+p.y*.28,p.y*.96-p.x*.28);float near=seen(26.,px),fine=seen(9.,px);
    vec2 id=floor(q/vec2(24.,17.)),sub_=floor(q/vec2(9.,8.));float a=mix(.5,h1(id),near),b=mix(.5,h1(sub_+31.),fine),big=n1(p*.004+9.);
    vec3 pale=vec3(.42,.4,.36),warm=vec3(.33,.25,.19),grey=vec3(.25,.25,.25),blue_=vec3(.16,.25,.36);
    vec3 c=mix(vec3(.335,.31,.275),a<.42?pale:a<.66?grey:a<.88?warm:blue_,near);c*=.72+.56*b;
    float leaf=smoothstep(.5,.72,n1(p*.019)*.55+n1(p*.07+4.)*.45+big*.12);c=mix(c,vec3(.06,.095,.035)*(.7+.6*b),leaf*.8);
    float lane=near*max(step(.86,fract(q.x/48.)),step(.88,fract(q.y/68.)));return mix(c,vec3(.13,.13,.13),lane*.55);
  }`;
/** thinner air over the hills than over the city, so that near slopes and far ranges belong together */
const HAZE = `float thick=vFogDepth*(uWet>.5?.00019:.00009)*mix(1.25,.72,smoothstep(20.,520.,vW.y));
        float haze=1.-exp(-thick-thick*thick*.35);`;

/** ground of the near tiles; uv.x says how built-up a place is */
export function groundMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { tSoil: { value: soilTex() }, tTurf: { value: turfTex() } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW,vUp;varying float vUrb,vFar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUrb=uv.x;vFar=uv.y;vUp=normal;vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW,vUp;varying float vUrb,vFar;uniform float uWet;uniform sampler2D tSoil,tTurf;${NOISE}${TOWN}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 gp=vW.xz;float px=max(length(dFdx(gp)),length(dFdy(gp)));
        float a=n1(gp*.045),b=n1(gp*.31),c=mix(.5,n1(gp*2.7),seen(.4,px));
        float g=smoothstep(.3,.58,a*.6+b*.32+c*.08+.13+uWet*.16-vUrb*.42);
        vec2 u1=gp/4.3,u2=vec2(gp.y+gp.x*.31,gp.x-gp.y*.31)/11.7;float near=1.-smoothstep(60.,420.,vFogDepth);
        vec3 so=mix(texture2D(tSoil,u2).rgb,texture2D(tSoil,u1).rgb,.35+.3*near),tu=mix(texture2D(tTurf,u2).rgb,texture2D(tTurf,u1).rgb,.35+.3*near);
        tu=mix(vec3(dot(tu,vec3(.3,.6,.1))),tu,.74)*vec3(.8,.96,.72);
        vec3 tone=diffuseColor.rgb/vec3(.33,.26,.15);
        vec3 flat_=mix(so*mix(vec3(1.),tone,.6),tu*mix(vec3(1.),vec3(.72,.95,.6),uWet),g)*(.6+.32*a+.22*b)*(1.-uWet*.22);
        /* yards: cement slabs, paving blocks, tar patches, trodden earth with weeds at the edges */
        float yard=n1(gp*.021+11.),slab=mix(.5,h1(floor(gp/3.1)),seen(2.6,px)),seam=seen(.12,px)*max(step(.985,fract(gp.x/3.1)),step(.985,fract(gp.y/3.1))),grain=clamp(dot(so,vec3(1.7)),.55,1.5);
        vec2 bk=vec2(gp.x/.42+.5*mod(floor(gp.y/.21),2.),gp.y/.21);float block=mix(.5,h1(floor(bk)),seen(.3,px));
        vec3 cement=vec3(.3,.29,.27)*(.86+.1*slab+.2*b)*(1.-.45*seam)*mix(1.,grain,.75),paved_=mix(vec3(.29,.2,.17),vec3(.27,.265,.26),step(.55,n1(gp*.013+5.)))*(.78+.4*block)*mix(1.,grain,.5),tar=vec3(.115,.115,.118)*(.8+.5*b)*mix(1.,grain,.6);
        vec3 ground_=yard<.42?cement:yard<.6?paved_:yard<.7?tar:so*.86*(.7+.5*b);
        float weeds=smoothstep(.66,.76,a*.4+c*.3+b*.42+uWet*.08);ground_=mix(ground_,tu*.85,weeds*.8);
        flat_=mix(flat_,ground_,smoothstep(.12,.5,vUrb)*.92);
        float slope=1.-clamp(normalize(vUp).y,0.,1.);
        float rise=sqrt(slope*(2.-slope));
        flat_=mix(flat_,roofs(gp,px),vFar*smoothstep(2.2,4.2,vW.y+2.*n1(gp*.004))*(1.-smoothstep(38.,60.,vW.y))*(1.-smoothstep(.02,.07,slope)));
        diffuseColor.rgb=mix(hillside(flat_,gp,vW.y,rise,px,uWet),flat_,vUrb*.8*(1.-smoothstep(.12,.3,rise)));`,
      )
      .replace(
        '#include <fog_fragment>',
        `vec3 clear_=gl_FragColor.rgb;
        #include <fog_fragment>
        ${HAZE}
        gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(clear_,fogColor*mix(vec3(1.),vec3(.8,.88,.98),(1.-haze)*.8),haze),smoothstep(.06,.24,rise));`,
      );
  };
  return m;
}
/** the land beyond the tiles: the same hills, but with a thinner haze of their own, so that one range stands behind another up to the horizon */
export function rangeMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW,vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp=normal;vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW,vUp;uniform float uWet;${NOISE}${TOWN}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 gp=vW.xz;float px=max(length(dFdx(gp)),length(dFdy(gp)));
        vec3 plain_=mix(vec3(.17,.15,.095),vec3(.11,.14,.055),n1(gp*.009)*.7+.3*uWet)*(.8+.4*n1(gp*.05));
        plain_=mix(plain_,vec3(.05,.08,.03),smoothstep(.5,.75,n1(gp*.021+4.))*.7);
        float slope=1.-clamp(normalize(vUp).y,0.,1.);
        float settled=smoothstep(2.2,4.2,vW.y+2.*n1(gp*.004))*(1.-smoothstep(38.,60.,vW.y))*(1.-smoothstep(.012,.05,slope))*(1.-smoothstep(9000.,15000.,gp.x)*smoothstep(.3,.6,n1(gp*.0011)));
        plain_=mix(plain_,roofs(gp,px),settled);
        diffuseColor.rgb=hillside(plain_,gp,vW.y,sqrt(slope*(2.-slope))*1.25,px,uWet);`,
      )
      .replace(
        '#include <fog_fragment>',
        `${HAZE}
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*mix(vec3(1.),vec3(.8,.88,.98),(1.-haze)*.8),haze);`,
      );
  };
  return m;
}
