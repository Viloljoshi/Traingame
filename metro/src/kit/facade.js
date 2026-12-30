// The outside of every building: windows, grilles, galleries, shops, sheets and painted walls, worked out per pixel.
// Every repeating part is averaged over the pixel it falls in, so that a far wall turns to its mean colour and never shimmers.
import * as THREE from 'three';
import { U } from './uniforms.js';
import { signSheet } from './signs.js';
import { TOWER_WALLS } from './towerwalls.js';

/** colour of the sky low down, for reflections */
export const skyC = { value: new THREE.Color('#9fb6cc') };
export const facade = new THREE.MeshLambertMaterial({ vertexColors: true });

const TOOLS = `
varying vec4 vWall;varying vec3 vSec;uniform float uNight,uWet;uniform vec3 uSkyC;uniform sampler2D tSign;
vec3 gLit;
float hh(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.17);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
/* share of a pixel of width w round x that lies between a and b, for a pattern that repeats every 1 */
float cov(float a,float b,float x,float w){w=max(w,1e-4);return mix(clamp((min(x+w*.5,b)-max(x-w*.5,a))/w,0.,1.),b-a,smoothstep(.45,1.1,w));}
float bars(float x,float n,float duty,float w){return cov(.5-duty*.5,.5+duty*.5,fract(x*n),w*n);}
/* paints as they are sold here, sun-bleached: green, ochre, blue, brick, cream, pink */
vec3 paint(float h){h*=6.;return h<1.?vec3(.16,.34,.27):h<2.?vec3(.56,.38,.13):h<3.?vec3(.17,.31,.45):h<4.?vec3(.45,.16,.1):h<5.?vec3(.6,.54,.41):vec3(.5,.25,.27);}
vec3 board(vec2 slot,vec2 size,vec2 f,vec2 dx,vec2 dy){vec2 at=(slot+vec2(f.x,1.-f.y))*size;return textureGrad(tSign,vec2(at.x,1.-at.y),dx*size,dy*size).rgb;}
`;
const WALLS = `
/* black damp running down from ledges, patches of newer paint */
vec3 weather(vec3 col,float x,float y,float sd,vec2 px){
  float fine=1.-smoothstep(.25,.9,px.x);
  float run=mix(.27,vn(vec2(x*1.3+sd*90.,y*.11))*vn(vec2(x*3.7,y*.23+sd*20.)),fine);
  float patch_=vn(vec2(x*.16+sd*31.,y*.21));
  col*=mix(vec3(1.),vec3(.45,.43,.40),smoothstep(.24,.62,run)*.8);
  col*=.86+.2*patch_;
  return mix(col,col*vec3(.66,.64,.58),smoothstep(1.3,.0,y)*.55);
}
/* glass, curtain or darkness behind a window; c 0..1 in the opening */
vec3 behind(vec2 c,float r,float k){
  vec3 room=mix(vec3(.035,.04,.042),vec3(.1,.095,.085),r);
  vec3 cloth=mix(room,paint(fract(r*7.3))*.6+.05,.75);
  room=mix(room,cloth,k*step(.55,r)*smoothstep(.5,.54,abs(c.x-.5)*2.*(.7+r*.6)));
  return mix(room,uSkyC*.62,(.1+.3*fract(r*5.7))*smoothstep(.1,.9,c.y));
}
/* washing on a line: garments of different width and length */
float washing(float x,float y,float id,out vec3 dye){float n=floor(x*2.3);float h=hh(vec2(n,id));dye=h<.35?vec3(.62,.6,.56):paint(fract(h*3.7))*1.15;return step(.3,h)*step(fract(x*2.3),.86)*step(1.-(.45+.55*fract(h*9.)),y)*step(y,1.);}
void rooms(inout vec3 col,float kind,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z;bool hut=kind>.5&&kind<1.5,shed=kind>1.5&&kind<2.5,tower=kind>2.5;
  vec2 sz=tower?vec2(2.75,3.05):vec2(3.1,3.1);vec2 q=vec2(x,y)/sz,id=floor(q),c=fract(q),w=px/sz;
  float k=1.-smoothstep(.25,.7,max(w.x,w.y));float r=hh(id+sd*57.);
  float hw=mix(.25,.19+.11*hh(vec2(mod(id.x,3.),sd*91.)),k);
  vec3 base=weather(col,x,y,sd,px);
  if(shed){float g=cov(.62,.84,c.y,w.y)*bars(x,1.,.86,px.x);float rib=bars(x,3.2,.5,px.x);col=mix(base*(.9+.16*rib),vec3(.11,.13,.13)+uSkyC*.1,g*.8);gLit=vec3(1.,.84,.58)*g*uNight*.35;return;}
  float up=tower?.8:.77,down=tower?.22:.3;
  float wide=cov(.5-hw,.5+hw,c.x,w.x),win=wide*cov(down,up,c.y,w.y);
  if(hut){float some=mix(.45,step(.5,r),k);win*=some;float door=cov(.36,.62,c.x,w.x)*cov(.0,.62,c.y,w.y)*(1.-some)*step(id.y,.5);base=mix(base,paint(fract(r*9.1))*.55,door);}
  vec2 o=vec2((c.x-.5)/hw*.5+.5,(c.y-down)/(up-down));
  col=base;
  if(!hut){
    col*=1.-.2*cov(.0,.035,c.y,w.y);
    float hood=cov(.5-hw-.05,.5+hw+.05,c.x,w.x)*cov(up+.035,up+.075,c.y,w.y);
    float under=cov(.5-hw-.04,.5+hw+.04,c.x,w.x)*cov(up-.02,up+.035,c.y,w.y);
    col*=1.-.42*under;col=mix(col,vSec*.55+col*.5,hood*.6);
    float drip=wide*cov(down-.2,down-.02,c.y,w.y);col*=1.-.24*drip*mix(.5,fract(r*3.9),k);
    float pipe=cov(.02,.034,fract(x/7.4+sd),px.x/7.4);col*=1.-.4*pipe;
  }
  vec3 in_=behind(o,r,k);
  in_=mix(in_,vec3(.42,.42,.4),(1.-smoothstep(.0,.02+w.x*2.,abs(o.x-.5)))*.55*k);
  float cage=tower||hut?0.:step(.42,fract(r*13.7));
  if(cage>0.){
    float box=cov(.5-hw-.035,.5+hw+.035,c.x,w.x)*cov(down-.07,up-.03,c.y,w.y);
    float net=max(bars(x,5.6,.13,px.x),bars(y,3.2,.1,px.y));
    vec3 iron=mix(vec3(.5,.48,.44),mix(vec3(.23,.13,.09),vec3(.12,.24,.2),step(.8,fract(r*31.))),step(.45,fract(r*17.)));
    vec3 inner=mix(col*.42,in_,win);vec3 dye;float cloth=washing(x,(c.y-down)/(up-down)*1.5,id.y+sd*37.,dye)*step(.6,fract(r*23.));
    inner=mix(inner,dye,cloth*k*.85);
    inner=mix(inner,mix(vec3(.07,.13,.04),vec3(.14,.21,.07),hh(floor(vec2(x,y)*9.))),k*step(c.y,down+.03)*step(.62,fract(r*29.)));
    col=mix(col,mix(inner,iron,net*mix(.7,.8,k)),box);
  } else col=mix(col,in_,win*.96);
  float ac=cov(.5+hw+.03,min(.99,.5+hw+.2),c.x,w.x)*cov(down,down+.17,c.y,w.y)*mix(.2,step(.78,fract(r*41.)),k)*(hut?0.:1.);
  col=mix(col,vec3(.52,.52,.49)*(1.-.45*k*bars(y,14.,.5,px.y)),ac);
  float lit=mix(uNight*.5,step(1.-uNight*.52,fract(r*61.7)),k);
  gLit=mix(vec3(1.,.7,.36),vec3(.74,.88,1.),step(.62,fract(r*19.)))*win*lit*uNight*(.4+.5*fract(r*77.))*(1.-.4*cage*k);
}
void gallery(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z;vec2 sz=vec2(3.,3.1);vec2 q=vec2(x,y)/sz,id=floor(q),c=fract(q),w=px/sz;float k=1.-smoothstep(.25,.7,max(w.x,w.y)),r=hh(id+sd*57.);
  vec3 wall=weather(col,x,y,sd,px);
  float open_=cov(.06,.9,c.y,w.y),post=cov(.47,.53,c.x,w.x),rail=cov(.06,.34,c.y,w.y);
  vec3 deep=mix(wall*.3,vec3(.05,.045,.04),.35);float door=cov(.14,.36,c.x,w.x)*cov(.0,.74,c.y,w.y),pane=cov(.64,.86,c.x,w.x)*cov(.34,.72,c.y,w.y);
  deep=mix(deep,mix(vec3(.08,.17,.15),vec3(.19,.1,.06),step(.5,r)),door*.8);deep=mix(deep,vec3(.03),pane);
  vec3 dye;float cloth=washing(x,(c.y-.34)*1.9,id.y+sd*13.,dye)*step(.55,hh(id+sd*7.));deep=mix(deep,dye*.8,cloth*k*.9);
  vec3 wood=vSec*.6;float slat=bars(x,5.,.55,px.x);
  col=mix(wall,mix(deep,mix(deep,wood,.35+.65*slat),rail),open_*(1.-post));
  col=mix(col,wall*.72,cov(.0,.06,c.y,w.y));
  gLit=vec3(1.,.7,.36)*open_*(1.-post)*(1.-rail*.6)*mix(uNight*.4,step(1.-uNight*.6,r),k)*uNight*.42;
}
void shops(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z;
  if(y>3.55){rooms(col,0.,px);return;}
  float n=x/3.4,i=floor(n),f=fract(n),e=hh(vec2(i,sd*31.)),w=px.x/3.4,k=1.-smoothstep(.2,.7,w);
  vec3 wall=weather(col,x,y,sd,px);float bay=cov(.04,.96,f,w);
  vec3 shut=mix(vec3(.3,.32,.32),paint(fract(e*5.3))*.8,.45)*(.82+.24*bars(y,7.,.5,px.y));
  float shelf=.6+.4*bars(y,2.6,.8,px.y);vec3 goods=mix(vec3(.2,.16,.12),paint(hh(floor(vec2(x*3.4,y*2.6))+sd))*1.1,k*.8)*shelf;
  goods=mix(goods,vec3(.05,.04,.035),smoothstep(1.4,2.5,y)*.55);
  bool open_=e>.38;vec3 front=open_?goods:shut;
  float slot=floor(hh(vec2(i,sd*77.))*16.);vec2 dx=vec2(dFdx(x)/3.4,dFdx(y)/.86),dy=vec2(dFdy(x)/3.4,dFdy(y)/.86);
  vec3 sign_=board(vec2(mod(slot,2.),8.+floor(slot*.5)),vec2(.5,.0625),vec2(f,clamp((y-2.55)/.86,0.,1.)),dx,dy)*.78;
  float isSign=cov(2.55/4.,3.41/4.,y/4.,px.y/4.);
  col=mix(wall,front,bay*(1.-step(2.5,y)));col=mix(col,sign_,bay*isSign);
  col=mix(col,wall*.5,cov(.0,.03,y/4.,px.y/4.));
  gLit=(isSign>.5?sign_*.75*step(.25,e):open_?goods*vec3(1.1,.95,.75)*(y<2.5?1.2:0.):vec3(0.))*bay*uNight;
}
void balcony(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z;vec2 sz=vec2(3.,3.1);vec2 q=vec2(x,y)/sz,id=floor(q),c=fract(q),w=px/sz;float k=1.-smoothstep(.25,.7,max(w.x,w.y)),r=hh(id+sd*57.);
  vec3 wall=weather(col,x,y,sd,px);float slab=cov(.0,.07,c.y,w.y),open_=cov(.36,.9,c.y,w.y);
  vec3 in_=mix(vec3(.05,.052,.05),wall*.3,.4+.2*r);float glazed=step(.62,fract(r*7.));
  in_=mix(in_,behind(c,r,k),glazed);
  vec3 dye;float cloth=washing(x,(c.y-.36)*2.3,id.y+sd*19.,dye)*step(.5,fract(r*11.));in_=mix(in_,dye*.9,cloth*k*(1.-glazed)*.9);
  float net=max(bars(x,6.2,.13,px.x),bars(y,3.4,.1,px.y));vec3 iron=mix(vec3(.5,.48,.43),vec3(.2,.12,.08),step(.5,fract(r*17.)));
  in_=mix(in_,iron,net*.75);
  in_=mix(in_,mix(vec3(.06,.12,.035),vec3(.13,.2,.07),hh(floor(vec2(x,y)*9.))),k*step(c.y,.44)*step(.6,fract(r*29.)));
  col=mix(wall,wall*.6+vSec*.25,slab*.8);col=mix(col,in_,open_);
  gLit=vec3(1.,.72,.4)*open_*(1.-net*.7)*mix(uNight*.4,step(1.-uNight*.5,fract(r*61.)),k)*uNight*.55;
}
void sheets(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z;vec2 at=floor(vec2(x/1.05,(y+sd*3.)/1.9));float k=1.-smoothstep(.3,1.,max(px.x,px.y)),p=mix(.5,hh(at+sd*17.),k);
  float grey=dot(col,vec3(.33));vec3 tin=mix(col,vec3(grey)*vec3(1.02,1.,.96),.3);
  float rust=smoothstep(.38,.74,mix(.45,vn(vec2(x*.9,y*1.7+sd*40.))*.6+vn(vec2(x*3.1,y*.5+sd*9.))*.5,k));
  tin=mix(tin,vec3(.2,.095,.05),rust*.75);tin*=(.8+.34*p)*(1.-.24*(1.-bars(x,9.,.55,px.x)));
  if(p>.93)tin=vec3(.045,.13,.3)*(.8+.4*fract(p*70.));
  col=tin*(1.-.35*k*cov(.0,.03,fract((y+sd*3.)/1.9),px.y/1.9));
}
void compound(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z,n=x/6.4+sd*5.,i=floor(n),f=fract(n),e=hh(vec2(i,sd*41.));
  vec3 wall=col*.82;
  if(e>.45&&y>.28&&y<1.78){float slot=floor(fract(e*37.)*8.);vec2 dx=vec2(dFdx(x)/6.4,dFdx(y)/1.5),dy=vec2(dFdy(x)/6.4,dFdy(y)/1.5);
    vec3 ad=board(vec2(mod(slot,2.),floor(slot*.5)),vec2(.5,.125),vec2(f,(y-.28)/1.5),dx,dy);wall=mix(wall,ad*.72,.9);}
  float brick=1.-.16*(1.-bars(y,5.,.86,px.y));if(e<.16)wall=vec3(.3,.13,.085)*brick;
  wall*=.78+.36*vn(vec2(x*.5+sd*9.,y*.8));
  col=mix(wall,vec3(.07,.065,.05),smoothstep(1.,.0,y)*.62*(.4+.6*vn(vec2(x*1.1,sd*30.))));
  col=mix(col,vec3(.06,.065,.05),smoothstep(1.45,1.95,y)*.5*vn(vec2(x*2.1+7.,sd)));
}
void screen_(inout vec3 col,vec2 px){float y=vWall.y;vec3 wall=weather(col,vWall.x,y,vWall.z,px);float hole=bars(vWall.x,3.2,.62,px.x)*bars(y,3.2,.62,px.y)*cov(.18,.9,fract(y/3.1),px.y/3.1);col=mix(wall,wall*.22,hole);gLit=vec3(1.,.8,.5)*hole*uNight*.14;}
`;
const PICK = `
gLit=vec3(0.);
{vec2 px=vec2(length(vec2(dFdx(vWall.x),dFdy(vWall.x))),length(vec2(dFdx(vWall.y),dFdy(vWall.y))));
 float kind=vWall.w,own=hh(vec2(vWall.z*97.,3.));vec3 c=diffuseColor.rgb;
 float grey=dot(c,vec3(.3,.55,.15));if(kind<9.5)c=mix(c,vec3(grey)*vec3(1.03,1.,.93),.1+.28*own)*(.7+.22*fract(own*7.));
 if(kind<-.5){c*=.72+.42*vn(vWall.xy*.55)*vn(vWall.xy*.13+5.)+.1;}
 else if(kind<3.5)rooms(c,kind,px);else if(kind<4.5)gallery(c,px);else if(kind<5.5)shops(c,px);else if(kind<6.5)balcony(c,px);
 else if(kind<7.5)sheets(c,px);else if(kind<8.5)compound(c,px);else if(kind<9.5)screen_(c,px);else grown(c,kind,px);
 gLit+=c*vec3(1.,.8,.55)*exp(-max(vWall.y,0.)*.2)*.3*uNight; // street lamps on the lower floors
 diffuseColor.rgb=c*(1.-.18*uWet);}
`;
facade.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, U, { uSkyC: skyC, tSign: { value: signSheet() } });
  s.vertexShader = s.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute vec4 wall;attribute vec3 tone;varying vec4 vWall;varying vec3 vSec;
      #ifdef USE_INSTANCING
      attribute float iSeed;attribute vec3 iCol2;attribute vec2 sec;
      #endif`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vWall=wall;vSec=dot(tone,vec3(1.))>0.?tone:vec3(.6);
      #ifdef USE_INSTANCING
      vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      // counted from left to right as seen from outside, so that shop signs can be read on every side
      float turned=(wall.x>.5?normal.z:-normal.x)<-.3?-1.:1.;
      vWall=vec4(turned*dot(wall.xy,position.xz*sc.xz)+sc.x*.5,position.y*sc.y,iSeed,wall.w);
      vColor.rgb=mix(vColor.rgb,iCol2,sec.x)*sec.y;vSec=iCol2;
      #endif`,
    );
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\n${TOOLS}${WALLS}${TOWER_WALLS}`)
    .replace('#include <color_fragment>', `#include <color_fragment>\n${PICK}`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gLit;');
};
