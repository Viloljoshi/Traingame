// Puts the figure into its posture on the graphics card. Every person is seven groups of four numbers: place, both feet, both hands,
// body and dress. Knees and elbows follow from where the feet and hands are, so a foot stays where it is put and a hand holds what it grips.
import * as THREE from 'three';
import { U } from '../env.js';
import { ANKLE, ARM, HIP, LEG, NECK, SHOULDER, WAIST } from './anatomy.js';
import { CLOTH, SKIN } from './wardrobe.js';

const f = (n) => Number(n).toFixed(4);
const palette = (list) => ({ value: list.map((c) => new THREE.Color(c)) });
const uniforms = { uCloth: palette(CLOTH), uSkin: palette(SKIN) };

const DECLARE = `
attribute vec3 bone; attribute vec2 cloth;
attribute vec4 iPlace, iFootL, iFootR, iHandL, iHandR, iBody, iDress;
uniform float uTime; uniform vec3 uCloth[${CLOTH.length}]; uniform vec3 uSkin[${SKIN.length}];
varying vec3 vTint, vRest, vAccent; varying vec3 vMark; varying float vLit;
vec3 pPos, pNor;
float hp(float n){ return fract(sin(n*91.7+3.1)*4731.3); }
/** upper body: twist, then lean forwards, then to the left */
vec3 bend(vec3 v, float w){
  float t=iBody.y*w, a=iHandL.w*w, b=iHandR.w*w;
  v.xy=vec2(v.x*cos(t)-v.y*sin(t), v.x*sin(t)+v.y*cos(t));
  v.xz=vec2(v.x*cos(a)+v.z*sin(a), v.z*cos(a)-v.x*sin(a));
  v.yz=vec2(v.y*cos(b)+v.z*sin(b), v.z*cos(b)-v.y*sin(b));
  return v;
}
/** the joint between two bones a and b that lead from A to B; B is pulled in if it is out of reach */
vec3 joint(vec3 A, inout vec3 B, float a, float b, vec3 pole){
  vec3 d=B-A; float l=max(length(d),1e-4), m=clamp(l,abs(a-b)+.03,(a+b)*.998); d/=l; B=A+d*m;
  float x=(a*a-b*b+m*m)/(2.*m); vec3 p=pole-d*dot(pole,d);
  return A+d*x+normalize(p+vec3(1e-4,0.,0.))*sqrt(max(0.,a*a-x*x));
}
/** a point measured along a bone from A towards B, with its bent side towards the pole */
void along(vec3 A, vec3 B, vec3 pole, vec3 p, vec3 n){
  vec3 D=normalize(B-A), F=normalize(pole-D*dot(pole,D)+vec3(1e-4,0.,0.)), L=cross(F,D);
  pPos=A+F*p.x+L*p.y+D*p.z; pNor=F*n.x+L*n.y+D*n.z;
}
vec3 legAt(vec3 A, vec3 K, vec3 B, float s){ return s<${f(LEG[0] / (LEG[0] + LEG[1]))}?mix(A,K,s/${f(LEG[0] / (LEG[0] + LEG[1]))}):mix(K,B,(s-${f(LEG[0] / (LEG[0] + LEG[1]))})/${f(LEG[1] / (LEG[0] + LEG[1]))}); }
void person(){
  int bn=int(bone.x+.5), pt=int(bone.y+.5); float sd=bone.z, seed=iDress.w;
  float kind=mod(iDress.x,8.), hair=mod(floor(iDress.x/8.),8.), grey=mod(floor(iDress.x/64.),4.), longs=floor(iDress.x/256.);
  float bag=mod(iDress.z,8.), phone=mod(floor(iDress.z/8.),2.), lit=mod(floor(iDress.z/16.),2.);
  vec3 top=uCloth[int(mod(iDress.y,32.))], low=uCloth[int(mod(floor(iDress.y/32.),32.))], skin=uSkin[int(mod(floor(iDress.y/1024.),8.))];
  vec3 extra=uCloth[int(mod(floor(iDress.z/32.),32.))];
  float print=floor(iDress.y/8192.);
  bool sari=kind==3., woman=kind==3.||kind==4.||kind==6.||kind==7.;
  float stout=(woman?.93:1.)*mix(.9,1.2,hp(seed)*hp(seed+2.));
  float drop=iBody.x; vec3 p=position, n=normal; vec3 waist=vec3(0.,0.,${f(WAIST)}-drop);
  float gust=floor(iBody.z)/32., ga=fract(iBody.z)*6.2832; vec3 wind=vec3(cos(ga),sin(ga),.15)*gust*(.72+.28*sin(uTime*23.+seed*50.+position.z*9.));
  float gone=0.;
  if(bn==0){
    if(pt==${0}||pt==18||pt==13||pt==19) p.xy*=mix(1.,stout,smoothstep(1.46,1.38,p.z));
    if(woman&&pt==0){ p.x+=.03*smoothstep(1.12,1.22,p.z)*smoothstep(1.38,1.28,p.z)*step(0.,p.x); p.y*=mix(1.,.9,smoothstep(1.25,1.4,p.z)); p.xy*=mix(.92,1.,smoothstep(.03,.12,abs(p.z-1.1))); }
    if(!woman&&pt==0) p.x+=.05*smoothstep(1.15,1.05,p.z)*step(0.,p.x)*hp(seed+6.);
    if(pt==13){ gone=(sari||kind==4.)?0.:1.; p+=wind*.3*smoothstep(.45,1.,cloth.y)*vec3(1.,1.,.6); if(kind==4.&&cloth.y>.6) p.z+=.12*(cloth.y-.6); }
    if(pt==14){ gone=(bag==1.||bag==2.)?0.:1.; if(bag==2.){ p.xy=-p.xy; p.z-=.05; n.xy=-n.xy; } if(kind>4.5&&kind<6.5) p.z+=.02; }
    if(pt==19){ gone=(bag==1.||bag==2.)?0.:1.; if(bag==2.){ p.xy=-p.xy; n.xy=-n.xy; } }
    if(pt==15) gone=bag==3.?0.:1.;
    float w=smoothstep(.9,1.22,p.z); if(pt==14||pt==15) w=pt==15?.3:.9;
    pPos=bend(p-vec3(0.,0.,${f(WAIST)}),w)+waist; pNor=bend(n,w);
  } else if(bn==1){
    if(pt==8&&hair==1.&&p.z>.14) p.xy*=.86;
    if(pt==9) gone=hair==2.?0.:1.;
    if(pt==10){ gone=hair==3.?0.:1.; p+=wind*.16*smoothstep(.1,-.29,p.z); }
    if(pt==11) gone=hair==4.?0.:1.;
    if(pt==8) p+=wind*.02*smoothstep(.13,.22,p.z);
    float a=iFootL.w, e=iFootR.w-iHandL.w*.45;
    p.xz=vec2(p.x*cos(e)+p.z*sin(e), p.z*cos(e)-p.x*sin(e)); n.xz=vec2(n.x*cos(e)+n.z*sin(e), n.z*cos(e)-n.x*sin(e));
    p.xy=vec2(p.x*cos(a)-p.y*sin(a), p.x*sin(a)+p.y*cos(a)); n.xy=vec2(n.x*cos(a)-n.y*sin(a), n.x*sin(a)+n.y*cos(a));
    pPos=bend(p,.75)+bend(vec3(0.,0.,1.478-${f(WAIST)}),1.)+waist; pNor=bend(n,.75);
  } else if(bn==2||bn==3||bn==8){
    vec3 S=bend(vec3(0.,sd*${f(SHOULDER.y)}*mix(1.,stout,.5)*(woman?.92:1.),${f(SHOULDER.z - WAIST)}),1.)+waist;
    float side=bn==8?(pt==17?-1.:1.):sd;
    if(bn==8) S=bend(vec3(0.,side*${f(SHOULDER.y)},${f(SHOULDER.z - WAIST)}),1.)+waist;
    vec3 H=side>0.?iHandL.xyz:iHandR.xyz; float up=smoothstep(-.15,.25,H.z-S.z);
    vec3 pole=normalize(mix(vec3(-.75,side*.5,-.35),vec3(.25,side*1.,-.35),up));
    vec3 E=joint(S,H,${f(ARM[0])},${f(ARM[1])},pole);
    float thick=woman?.88:mix(.95,1.08,hp(seed+8.));
    if(bn==2){ p.xy*=thick*(kind==2.||longs>0.?1.06:1.); if(kind==1.||kind==0.) p.xy*=1.04; along(S,E,-pole,p,n); }
    else if(bn==3){ if(pt==2){ p.xy*=thick; if(longs>0.) p.xy*=1.14; } along(E,H,vec3(0.,0.,1.)*.9+vec3(.5,0.,0.),p,n); }
    else { gone=pt==17?1.-phone:(bag==4.?0.:1.); if(pt==17){ pPos=H+vec3(p.x*.9-p.z*.4,p.y,p.z*.9+.02); pNor=n; } else { p.x+=.05*sin(uTime*2.+seed*20.)*step(p.z,-.1)*min(1.,gust+.25); pPos=H+p; pNor=n; } }
  } else {
    float y=${f(HIP.y)}; float tw=iBody.y*-.35;
    vec3 AL=vec3(-sin(tw)*y,cos(tw)*y,${f(HIP.z)}-drop), AR=vec3(sin(tw)*y,-cos(tw)*y,${f(HIP.z)}-drop);
    vec3 FL=iFootL.xyz, FR=iFootR.xyz;
    vec3 pl=vec3(1.,.14,0.), pr=vec3(1.,-.14,0.);
    vec3 KL=joint(AL,FL,${f(LEG[0])},${f(LEG[1])},pl), KR=joint(AR,FR,${f(LEG[0])},${f(LEG[1])},pr);
    if(bn==7){
      float len=sari?.985:kind==4.?.52:kind==2.?.47:kind==6.?.56:kind==7.?.3:kind==5.?0.:kind==1.?.1:(hp(seed+4.)<.45?.11:0.);
      gone=len==0.?1.:0.; float s=p.z*len;
      float an=cloth.x*6.2832; vec2 u=vec2(cos(an),sin(an));
      vec3 a=legAt(AL,KL,FL,s), b=legAt(AR,KR,FR,s), a2=legAt(AL,KL,FL,s+.03), b2=legAt(AR,KR,FR,s+.03);
      vec3 mid=(a+b)*.5, sep=(a-b)*.5, dn=normalize(a2+b2-a-b); vec3 fw=normalize(vec3(-dn.z,0.,dn.x));
      float g=kind==6.?.12:kind==7.||kind==2.?.045:.03, wide=(kind==2.||kind==4.)?.014:0.;
      vec3 out3=fw*u.x*(.12*stout+g*s+wide)+vec3(0.,1.,0.)*u.y*(.092*stout+g*s+wide);
      vec3 sn=normalize(sep); float k=clamp(dot(fw*u.x+vec3(0.,u.y,0.),sn)*1.6,-1.,1.);
      pPos=mid+out3+sep*k+wind*.12*s*s; pNor=normalize(fw*u.x+vec3(0.,u.y,0.)); pPos.z=max(pPos.z,.015);
      if(sari) pPos+=pNor*.008*sin(an*9.)*smoothstep(.2,1.,s)*step(cos(an),.99);
    } else {
      vec3 A=sd>0.?AL:AR, K=sd>0.?KL:KR, F=sd>0.?FL:FR, q=sd>0.?pl:pr;
      bool loose=kind==4.||kind==2.; float bare=(kind==5.||kind==6.)?1.:0.;
      if(bn==4){ p.xy*=mix(stout,1.,.4)*(loose?1.06:1.); if(sari) p.xy*=.8; p.xy*=mix(.8,1.,smoothstep(0.,.16,p.z)); along(A,K,q,p,n); }
      else if(bn==5){ p.xy*=loose?1.0+.25*smoothstep(0.,.3,p.z):sari?.75:bare>0.?.72:1.; if(!loose&&kind==1.) p.xy*=.9; along(K,F,q,p,n); }
      else {
        float lift=clamp((F.z-${f(ANKLE)})/.2,0.,1.), back=smoothstep(.12,-.12,F.x);
        float t=lift*mix(-.35,1.05,back); if(F.z<.02) t=.35;
        p.xz=vec2(p.x*cos(t)+p.z*sin(t), p.z*cos(t)-p.x*sin(t)); n.xz=vec2(n.x*cos(t)+n.z*sin(t), n.z*cos(t)-n.x*sin(t));
        float o=sd*.16; p.xy=vec2(p.x*cos(o)-p.y*sin(o), p.x*sin(o)+p.y*cos(o)); pPos=F+p*(woman?.92:1.); pNor=n;
      }
    }
  }
  if(gone>.5) pPos=vec3(0.,0.,.5);
  // colours
  vec3 hairC=grey>0.?mix(vec3(.16),vec3(.42),hp(seed+3.)):mix(vec3(.008),vec3(.03,.016,.01),hp(seed+3.));
  bool shorts=kind==5.;
  vec3 c=top;
  if(pt==1) c=sari?low*.75:top; else if(pt==2) c=longs>0.?top:skin; else if(pt==3||pt==7||pt==18) c=skin;
  else if(pt==4) c=low; else if(pt==5) c=(shorts&&p.z>.06)||kind==6.?(p.z>.27?vec3(.75):skin):low;
  else if(pt==6) c=(kind==1.||kind==5.)?(hp(seed+1.)>.5?vec3(.6):vec3(.03)):woman||kind==2.?mix(skin,vec3(.1,.05,.03),.55):vec3(.022,.016,.013);
  else if(pt==8||pt==9||pt==10) c=hairC; else if(pt==11) c=vec3(.8); else if(pt==12) c=kind==6.?low:top;
  else if(pt==13) c=sari?top*.92:low; else if(pt==14||pt==15||pt==19) c=extra*.8; else if(pt==16) c=hp(seed+5.)<.4?vec3(.55,.56,.57):mix(extra,vec3(.7,.68,.6),.5);
  else if(pt==17) c=vec3(.012);
  if(pt==0&&sari) c=position.z<1.13?skin:low*.75;
  vTint=c; vRest=vec3(cloth,position.z); vAccent=sari?low:c*(dot(c,vec3(.33))>.4?.55:1.7)+.02;
  // what is drawn on it: 1 print on cloth, 2 face, 3 hem of a sari, 4 belt; second the kind of print; third the seed
  float mark=(pt==0||pt==1||pt==12||pt==13||(pt==2&&longs>0.))?1.:pt==7?2.:0.;
  if(sari&&(pt==12||pt==13)) mark=3.;
  if(mark==2.) vRest=position;
  vMark=vec3(mark,print,seed+(woman?1.:0.)); vLit=lit;
  float size=iBody.w, c0=cos(iPlace.w), s0=sin(iPlace.w); vec3 q=pPos*size;
  pPos=vec3(q.x*c0-q.y*s0+iPlace.x, q.z+iPlace.z, -(q.x*s0+q.y*c0+iPlace.y));
  pNor=vec3(pNor.x*c0-pNor.y*s0, pNor.z, -(pNor.x*s0+pNor.y*c0));
}`;

const PAINT = `
vec3 cc=vTint; float mk=floor(vMark.x+.5), pr=floor(vMark.y+.5);
if(mk==1.&&pr>0.){
  float fw=clamp(1.-fwidth(vRest.y)*34.,0.,1.);
  if(pr<1.5){ vec2 g=abs(fract(vec2(vRest.x*26.,vRest.z*17.))-.5); cc=mix(cc,vAccent,.42*fw*(step(.38,g.x)+step(.38,g.y))*.7); }
  else if(pr<2.5) cc=mix(cc,vAccent,.4*fw*step(.3,abs(fract(vRest.x*30.)-.5)));
  else if(pr<3.5) cc=mix(cc,vAccent,.8*step(.25,abs(fract(vRest.z*5.)-.5)));
  else { vec2 g=fract(vec2(vRest.x*16.+step(.5,fract(vRest.z*5.))*.5,vRest.z*10.))-.5; cc=mix(cc,vAccent,.6*fw*smoothstep(.3,.2,length(g))); }
}
if(mk==3.){ float e=vRest.y; cc=mix(cc,vAccent,step(.93,e)); if(pr>3.5){ vec2 g=fract(vec2(vRest.x*14.,e*9.))-.5; cc=mix(cc,vAccent,.5*smoothstep(.24,.16,length(g))); } }
if(mk==2.&&vRest.x>.02){
  float male=step(vMark.z,1.), sd=fract(vMark.z); vec2 e=vec2(abs(vRest.y)-.031,vRest.z-.118);
  float eye=smoothstep(1.15,.85,length(e/vec2(.0165,.0075)));
  cc=mix(cc,vec3(.42,.38,.35),eye*.85); cc=mix(cc,vec3(.01),smoothstep(1.2,.8,length(e/vec2(.0066,.0078))));
  cc=mix(cc,vec3(.015),.6*smoothstep(1.25,.8,length((e-vec2(.001,.0225))/vec2(.021,.0042))));
  cc=mix(cc,cc*vec3(.62,.36,.34),smoothstep(1.2,.8,length((vRest.yz-vec2(0.,.041))/vec2(.024,.0065))));
  if(male>.5&&sd>.42) cc=mix(cc,vec3(.015),.9*smoothstep(1.25,.8,length((vRest.yz-vec2(0.,.056))/vec2(.03,.0062))));
  if(male>.5&&sd>.72) cc=mix(cc,vec3(.02),.75*smoothstep(.05,.03,vRest.z)*step(.012,abs(vRest.z-.041)+.004));
  if(male<.5&&sd>.35) cc=mix(cc,vec3(.45,.01,.02),smoothstep(1.2,.8,length((vRest.yz-vec2(0.,.151))/vec2(.0048))));
}
diffuseColor.rgb*=cc;`;

/** the material everybody is drawn with, and the one for their shadows */
export function materials() {
  const paint = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  paint.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { uTime: U.uTime, uNight: U.uNight });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${DECLARE}`)
      .replace('#include <beginnormal_vertex>', 'person(); vec3 objectNormal=pNor;')
      .replace('#include <begin_vertex>', 'vec3 transformed=pPos;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint, vRest, vAccent; varying vec3 vMark; varying float vLit; uniform float uNight;')
      .replace('#include <color_fragment>', PAINT)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(.05+.3*uNight)*(.35+.65*vLit);');
  };
  const shade = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  shade.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { uTime: U.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${DECLARE}`).replace('#include <begin_vertex>', 'person(); vec3 transformed=pPos;');
  };
  return { paint, shade };
}
