// The shader parts of the station materials.
// Above ground the scene lights them and lamps are added after dark. Below ground no scene light is used at all: lamp light is baked into the
// vertices and shiny things mirror a simple model of the hall (floor, ceiling with its lines of light, glass front with its lit strip, columns).
import { DETAIL } from '../../kit/textures.js';
import { LAMP } from './kit.js';

/** polished granite slabs, 0.6 m square: grain, a slightly different tone for each slab, fine joints that fade with distance */
const GRANITE = `
float gh(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*31.7);}
vec3 granite(vec3 c,vec2 q,out float joint){
  vec2 w=max(fwidth(q),vec2(1e-4)); float f=max(w.x,w.y);
  vec2 t=q/.6; float tone=gh(floor(t)+3.);
  c*=mix(1.,.93+.14*tone,1.-smoothstep(.15,.5,f));
  float g=gh(floor(q*140.)),g2=gh(floor(q*47.)+9.);
  c*=1.+((g-.5)*.34+(g2-.5)*.2)*(1.-smoothstep(.003,.014,f));
  vec2 e=abs(fract(t-.5)-.5)*.6; vec2 l=1.-smoothstep(vec2(.0025),vec2(.0025)+w*1.1,e);
  l*=clamp(.005/w,.0,1.)*.8+.2*step(f,.02); joint=max(l.x,l.y)*(1.-smoothstep(.06,.25,f));
  return c*(1.-.42*joint);
}`;
const VERTEX_COMMON = `#include <common>
attribute vec4 surf,sky; varying float vSky; varying vec4 vSurf; varying vec3 vWP; varying float vUp;`;
const VERTEX = `#include <begin_vertex>
vSurf=surf; vSky=sky.x; vWP=(modelMatrix*vec4(position,1.)).xyz; vUp=abs(normal.y);`;

/** moves the leaves of gates and doors: slide holds how far a vertex goes along x, y, z and which platform it belongs to */
const SLIDE_COMMON = 'attribute vec4 slide; uniform vec2 uGate;\n';
const SLIDE = '\ntransformed+=slide.xyz*(slide.w>.5?uGate.y:uGate.x);';

/** @param {{floor?: boolean, glass?: boolean, slide?: boolean, weather?: boolean}} o */
export const openAir = (o, uniforms) => (s) => {
  Object.assign(s.uniforms, uniforms);
  const local = o.floor ? 'varying vec2 vQ;' : '';
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `${VERTEX_COMMON}\n${o.slide ? SLIDE_COMMON : ''}${local}`)
    .replace('#include <begin_vertex>', VERTEX + (o.slide ? SLIDE : '') + (o.floor ? '\nvQ=uv;' : ''));
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
varying vec4 vSurf; varying vec3 vWP; varying float vUp,vSky; uniform float uLampOn,uDay,uWet; uniform vec3 uWarm;
${DETAIL}${o.floor ? `varying vec2 vQ;${GRANITE}` : ''}`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
float clear=vColor.a; diffuseColor.a=1.;
diffuseColor.rgb=mix(diffuseColor.rgb,grime(diffuseColor.rgb,vWP,smoothstep(.3,.8,vUp),uWet),vSurf.w);
${o.floor ? 'float joint; diffuseColor.rgb=granite(diffuseColor.rgb,vQ,joint);' : ''}`,
    )
    .replace('#include <roughnessmap_fragment>', `float roughnessFactor=vSurf.y${o.floor ? '+joint*.4' : ''};`)
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.z;')
    .replace(
      '#include <aomap_fragment>',
      `// under a roof there is less of the sky, and what light there is has come by way of floors and walls and lost its blue
      vec3 far=reflectedLight.indirectDiffuse; float grey=dot(far,vec3(.3,.5,.2))/max(dot(diffuseColor.rgb,vec3(.3,.5,.2)),.02);
      reflectedLight.indirectDiffuse=mix(diffuseColor.rgb*grey*vec3(1.04,1.,.94),far,vSky*vSky)*vSky;
      reflectedLight.indirectSpecular*=vSky;`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `totalEmissiveRadiance+=diffuseColor.rgb*(vSurf.x*${LAMP.toFixed(1)}*uLampOn*uWarm${o.glass ? '' : '+clear*uDay*vec3(.93,.98,1.05)'});`,
    );
  if (!o.glass) return;
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <opaque_fragment>',
      `float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),4.);
      float through=mix(clear,.82,rim); outgoingLight=(totalDiffuse*.4+totalEmissiveRadiance*.6)*through+totalSpecular*.8; diffuseColor.a=through;
      #include <opaque_fragment>`,
    )
    .replace('#include <premultiplied_alpha_fragment>', '');
};

const HALL = `
uniform vec4 uRoom,uPost; uniform vec3 uLine,uWall; uniform float uDoor;
float strip(float x,float w,float b){return smoothstep(w+b,max(0.,w-b),abs(x))*w/(w+b*.55);}
/* what a ray sees that starts at p (d, o, h over the platform) and goes along r; b = how blurred */
vec3 hall(vec3 p,vec3 r,float b){
  bool in_=abs(p.y)<uRoom.x+.02; float s=sign(p.y);
  float lo=in_?-uRoom.x:(s>0.?uRoom.x:-10.4),hi=in_?uRoom.x:(s>0.?10.4:-uRoom.x);
  float top=in_?uRoom.y:3.65,low=in_?0.:-1.9;
  float ty=r.y>0.?(hi-p.y)/max(r.y,1e-4):(lo-p.y)/min(r.y,-1e-4), tz=r.z>0.?(top-p.z)/max(r.z,1e-4):(low-p.z)/min(r.z,-1e-4);
  float t=min(ty,tz); vec3 q=p+r*t; float blur=b*t*.5; vec3 c;
  if(tz<ty){
    if(r.z>0.){ c=vec3(.42,.43,.44);
      if(in_){ float a=abs(q.y); c+=vec3(2.3,2.28,2.2)*(strip(a-uRoom.z,.07,blur)+strip(a-uRoom.w,.07,blur)); }
      else c=vec3(.10); }
    else c=in_?vec3(.27,.265,.255):vec3(.04);
  } else if(in_){
    float h=q.z; float e=.02+blur;
    c=vec3(.07,.08,.085); float m=abs(fract(q.x/uDoor)-.5)*uDoor; c+=vec3(.32)*strip(m-1.1,.05,blur)+vec3(.12)*strip(m-2.2,.05,blur);
    c=mix(c,mix(uLine,vec3(1.),.35)*1.15,smoothstep(2.15-e,2.15+e,h)); c=mix(c,vec3(.45,.46,.47),smoothstep(2.75-e,2.75+e,h));
  } else c=(abs(q.y)>9.?uWall*.55:vec3(.55,.57,.58));
  if(in_&&uPost.x>0.) for(int i=0;i<2;i++){
    float w=i==0?uPost.x:-uPost.x, k=(w-p.y)/(abs(r.y)<1e-4?1e-4:r.y);
    if(k>.05&&k<t){ vec3 z=p+r*k; float m=abs(fract(z.x/uPost.y+uPost.w)-.5)*uPost.y; float f=smoothstep(uPost.z+b*k*.4+.02,uPost.z-b*k*.4-.02,m); if(z.z>0.&&z.z<uRoom.y) c=mix(c,vec3(.5,.5,.49)*(1.-.35*m/uPost.z),f); }
  }
  return c*exp(-t*.012);
}`;

/** @param {{floor?: boolean, glass?: boolean, slide?: boolean}} o */
export const belowGround = (o, uniforms) => (s) => {
  Object.assign(s.uniforms, uniforms);
  s.vertexShader = s.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
attribute vec4 surf; attribute vec3 place; attribute vec2 axis; varying vec4 vSurf; varying vec3 vPl,vNs,vVs;\n${o.slide ? SLIDE_COMMON : ''}`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
${o.slide ? SLIDE : ''}
vSurf=surf; vPl=place-vec3(0.,0.,1.08); vNs=normal; vec3 vw=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
vVs=vec3(vw.x*axis.x-vw.z*axis.y,-vw.x*axis.y-vw.z*axis.x,vw.y);`,
    );
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec4 vSurf; varying vec3 vPl,vNs,vVs; uniform float uPower; ${HALL}${GRANITE}`)
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat clear=vColor.a; diffuseColor.a=1.;')
    .replace(
      '#include <opaque_fragment>',
      `vec3 v=normalize(vVs),n=normalize(vNs); if(dot(n,v)>0.) n=-n;
      vec3 base=diffuseColor.rgb; float rough=vSurf.y,metal=vSurf.z,joint=0.; ${o.floor ? 'base=granite(base,vPl.xy,joint); rough+=joint*.4;\n      float near=length(vec2((fract(vPl.x/uPost.y+uPost.w)-.5)*uPost.y,abs(vPl.y)-uPost.x)); base*=(.45+.55*smoothstep(uPost.z-.05,uPost.z+.75,near))*(.6+.4*smoothstep(0.,.55,uRoom.x-abs(vPl.y)));' : ''}
      float rim=pow(1.-abs(dot(n,v)),5.); float gloss=(1.-rough)*(1.-rough);
      vec3 seen=gloss>.02?hall(vPl,reflect(v,n),rough):vec3(0.);
      vec3 f0=mix(vec3(${o.floor ? '.085' : '.045'}),base,metal); vec3 f=(f0+(1.-f0)*rim)*mix(gloss,1.,metal*.8);
      outgoingLight=base*vSurf.x*${LAMP.toFixed(1)}*(1.-metal*.6);
      ${
        o.glass
          ? 'float through=clear; float k=min(1.,.05+rim*.5); outgoingLight=outgoingLight*through+seen*k; diffuseColor.a=max(through,k*.8);'
          : 'outgoingLight=mix(outgoingLight,seen,min(vec3(1.),f));'
      }
      outgoingLight*=uPower;
      #include <opaque_fragment>`,
    );
  if (o.glass) s.fragmentShader = s.fragmentShader.replace('#include <premultiplied_alpha_fragment>', '');
};
