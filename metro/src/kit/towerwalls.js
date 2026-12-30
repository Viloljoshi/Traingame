// Outsides of towers and landmarks as shader text for kit/facade.js: curtain walls, balconied flats, carcasses, arched stone, malls, ribbon windows.
// Each takes the wall colour in col and the second colour of the building in vSec, and works in metres like the others there.
export const TOWER_WALLS = `
/* glass with the sky in it; tilt makes every pane a little different */
vec3 pane(vec3 tint,float tilt,float y){float up=clamp(.34+.4*tilt+min(y,120.)*.0022,0.,1.);return mix(tint*tint*.62,uSkyC*(.55+.55*tint),up*.72);}
float story(float y,float f){return floor(y/f);}
/* one floor in seven is an open refuge floor */
float refuge(float y,float f){return step(6.5,mod(story(y,f),8.))*step(20.,y);}
/* and only some of its bays are left open */
float gap(float x,float bay,float sd,float px){return mix(.42,step(.58,hh(vec2(floor(x/bay),sd*91.))),1.-smoothstep(.3,1.,px/bay));}
void curtain(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z;vec2 sz=vec2(1.5,3.9),q=vec2(x,y)/sz,id=floor(q),c=fract(q),w=px/sz;float k=1.-smoothstep(.3,.9,max(w.x,w.y));
  float r=mix(.5,hh(id+sd*57.),k),big=vn(vec2(x*.05+sd*30.,y*.03));
  vec3 glass=pane(vSec,r*.35+big*.75,y);float spandrel=cov(.0,.24,c.y,w.y);
  vec3 blind=mix(glass,col*.75,.45*step(.7,r)*step(.62,c.y)*k);
  vec3 g=mix(blind,mix(vSec*.42,col*.5,.35),spandrel*.8);
  float mull=cov(.0,.05,c.x,w.x),sill=cov(.0,.035,c.y,w.y);float fin=cov(.0,.03,fract(x/9.),px.x/9.);
  g=mix(g,col*.82,max(mull*.55,sill*.7));g=mix(g,col*.98,fin);
  float open_=refuge(y,3.9)*gap(x,9.,sd,px.x)*.8;g=mix(g,vec3(.05,.055,.06)+col*.12,open_*cov(.3,.95,c.y,w.y));
  float busy=step(1.-uNight*(.1+.34*fract(sd*13.)),mix(.5,hh(vec2(floor(x/6.),id.y)+sd*7.),1.-smoothstep(.5,1.4,px.x/6.)));
  gLit=mix(vec3(1.,.86,.62),vec3(.8,.92,1.),step(.45,fract(sd*31.)))*busy*(1.-spandrel)*(1.-mull)*uNight*(.22+.4*r);
  col=g;
}
void flats(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z;vec2 sz=vec2(4.4,3.3),q=vec2(x,y)/sz,id=floor(q),c=fract(q),w=px/sz;float k=1.-smoothstep(.3,.9,max(w.x,w.y)),r=mix(.5,hh(id+sd*57.),k);
  vec3 wall=weather(col,x,y,sd,px);wall=mix(wall,col*.95,.55);
  bool deep=mod(id.x,3.)>1.5;float slab=cov(.0,.075,c.y,w.y),side=cov(.0,.07,c.x,w.x);
  vec3 room=behind(vec2(c.x,c.y),r,k);vec3 glass=mix(pane(vSec,r*.6,y),room,.42);
  float frame=max(cov(.33,.345,c.x,w.x),cov(.65,.665,c.x,w.x));glass=mix(glass,vec3(.1),frame*.7);
  vec3 g=glass;
  if(deep){float rail=cov(.09,.4,c.y,w.y);g=mix(g*.55,mix(uSkyC*.6,vSec,.45),rail*.55);g=mix(g,vec3(.5),cov(.39,.415,c.y,w.y)*.8);g*=1.-.3*cov(.8,1.,c.y,w.y);
    vec3 dye;float cloth=washing(x,(c.y-.42)*2.6,id.y+sd*19.,dye)*step(.8,r);g=mix(g,dye*.8,cloth*k*.7);}
  else g=mix(g,wall,1.-cov(.12,.88,c.x,w.x)*cov(.24,.92,c.y,w.y));
  g=mix(g,wall,max(slab,side));
  float strip=cov(.0,.11,fract(x/(4.4*6.)+sd),px.x/26.);g=mix(g,vSec*.7+.1,strip*.8);
  float open_=refuge(y,3.3)*gap(x,13.2,sd,px.x);g=mix(g,mix(wall*.22,wall,max(slab,cov(.0,.3,c.y,w.y))),open_);
  float lit=mix(uNight*.27,step(1.-uNight*(.2+.16*sd),fract(r*61.7)),k);
  gLit=mix(vec3(1.,.74,.42),vec3(.86,.93,1.),step(.7,fract(r*19.)))*lit*(1.-slab)*(1.-side)*(deep?.75:cov(.12,.88,c.x,w.x)*cov(.24,.92,c.y,w.y))*uNight*(.3+.5*fract(r*77.))*(1.-open_)*(1.-strip);
  col=g;
}
/* the common tower: painted bays, some with dry balconies, bands in the second colour */
void homes(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z,own=fract(sd*17.3);vec2 sz=vec2(3.5,3.1),q=vec2(x,y)/sz,id=floor(q),c=fract(q),w=px/sz;float k=1.-smoothstep(.25,.8,max(w.x,w.y)),r=mix(.5,hh(id+sd*57.),k);
  float bay=mod(id.x+floor(own*5.),4.);bool dry=bay>2.5,second=bay<.5;
  vec3 paint_=second?mix(vSec,col,own<.4?.15:.6):col;vec3 wall=weather(paint_,x,y,sd,px);wall=mix(wall,paint_*.94,.35);
  float band=own>.55?step(mod(id.y,6.),.5)*cov(.0,.3,c.y,w.y):0.;wall=mix(wall,vSec,band*.8);
  vec3 g;float win;
  if(dry){win=cov(.08,.92,c.x,w.x)*cov(.08,.9,c.y,w.y);vec3 deep=mix(vec3(.05,.052,.05),wall*.34,.5);deep=mix(deep,behind(c,r,k),cov(.3,.7,c.x,w.x)*cov(.0,.78,c.y,w.y)*.9);
    vec3 dye;float cloth=washing(x,(c.y-.4)*2.4,id.y+sd*19.,dye)*step(.55,r);deep=mix(deep,dye*.9,cloth*k*.85);
    float rail=cov(.08,.38,c.y,w.y);deep=mix(deep,own>.5?mix(wall,vSec,.3):vec3(.2,.21,.21),rail*(own>.5?1.:.35+.5*bars(x,7.,.3,px.x)));g=mix(wall,deep,win);}
  else{float hw=second?.2:.31;win=cov(.5-hw,.5+hw,c.x,w.x)*cov(.27,.78,c.y,w.y);vec2 o=vec2((c.x-.5)/hw*.5+.5,(c.y-.27)/.51);
    vec3 in_=mix(behind(o,r,k),pane(vec3(.4,.5,.53),r,y),.35);in_=mix(in_,vec3(.62),(1.-smoothstep(.0,.03+w.x*2.,abs(o.x-.5)))*.6*k);
    g=mix(wall,in_,win*.96);float hood=cov(.5-hw-.05,.5+hw+.05,c.x,w.x);g*=1.-.35*hood*cov(.74,.79,c.y,w.y);g=mix(g,wall*1.08,hood*cov(.79,.83,c.y,w.y));
    float ac=cov(.5+hw+.02,min(.99,.5+hw+.17),c.x,w.x)*cov(.27,.43,c.y,w.y)*mix(.3,step(.6,fract(r*41.)),k);g=mix(g,vec3(.6,.6,.57)*(1.-.4*k*bars(y,14.,.5,px.y)),ac);}
  g=mix(g,wall*.72,cov(.0,.03,c.y,w.y));g*=1.-.45*cov(.0,.02,c.x,w.x);
  float open_=refuge(y,3.1)*gap(x,7.,sd,px.x);g=mix(g,wall*(.2+.8*cov(.0,.34,c.y,w.y)),open_);
  float lit=mix(uNight*.3,step(1.-uNight*(.24+.16*sd),fract(r*61.7)),k);
  gLit=mix(vec3(1.,.72,.38),vec3(.78,.9,1.),step(.6,fract(r*19.)))*win*lit*uNight*(.35+.5*fract(r*77.))*(1.-open_)*(dry?.7:1.);
  col=g;
}
void carcass(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z;vec2 sz=vec2(5.2,3.2),q=vec2(x,y)/sz,id=floor(q),c=fract(q),w=px/sz;float k=1.-smoothstep(.3,.9,max(w.x,w.y)),r=mix(.5,hh(id+sd*57.),k);
  vec3 raw=weather(col,x,y,sd,px);float hole=cov(.09,.97,c.x,w.x)*cov(.09,.96,c.y,w.y);
  vec3 dark=mix(vec3(.07,.068,.062),raw*.3,.3+.3*c.y);vec3 brick=vec3(.42,.2,.13)*(.85+.3*vn(vec2(x*3.,y*6.)));
  float props=bars(x,1.1,.06,px.x);dark=mix(dark,vec3(.36,.24,.12),props*step(.55,r)*k*.9);
  float infill=step(.5,fract(r*7.))*step(y,48.*(.5+fract(sd*5.)));dark=mix(dark,mix(brick,raw*1.02,step(.6,fract(r*3.))),infill*cov(.09,.97,c.x,w.x));
  col=mix(raw,dark,hole);gLit=vec3(1.,.9,.7)*hole*step(.93,r)*uNight*.5;
}
/* green or blue sheets round the top floors */
void netting(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z;float fold=vn(vec2(x*.9+sd*20.,y*.12)),sheet_=hh(floor(vec2(x/3.,y/6.))+sd*9.),k=1.-smoothstep(.4,1.4,px.x);
  vec3 n=vSec*(.6+.42*mix(.5,fold,k)+.18*mix(.5,sheet_,k));n=mix(n,vec3(.2,.2,.19),cov(.0,.06,fract(y/3.2),px.y/3.2)*.6);n=mix(n,col*.4,step(.9,sheet_)*k);col=n;
}
/* cream stone with arched windows, a cornice at every floor and corner blocks; tall windows for the old town */
void arches(inout vec3 col,vec2 px,float old){
  float x=vWall.x,y=vWall.y,sd=vWall.z,f=mix(3.2,5.2,old);vec2 sz=vec2(mix(3.,2.6,old),f),q=vec2(x,y)/sz,id=floor(q),c=fract(q),w=px/sz;float k=1.-smoothstep(.25,.8,max(w.x,w.y)),r=mix(.5,hh(id+sd*57.),k);
  vec3 wall=weather(col,x,y,sd,px);wall=mix(wall,col*.97,.5+.1*old);
  float course=cov(.0,.07,fract(y/.62),px.y/.62);wall*=1.-(.1+.12*old)*course*(1.-smoothstep(.2,.7,px.y));
  float hw=.21,top=mix(.7,.64,old),u=(c.x-.5)/hw;float arch=top+.12*sqrt(max(0.,1.-u*u))*(1.+old*.5);
  float in_=cov(.5-hw,.5+hw,c.x,w.x)*clamp((arch-c.y)/max(w.y,.01)+.5,0.,1.)*cov(mix(.2,.14,old),1.1,c.y,w.y);
  float ring=cov(.5-hw-.06,.5+hw+.06,c.x,w.x)*clamp((arch+.07-c.y)/max(w.y,.01)+.5,0.,1.)*cov(.14,1.1,c.y,w.y);
  vec3 trim=mix(col*1.14,vSec*1.05,old*.6);vec3 g=mix(wall,trim,ring*.85);
  g=mix(g,mix(behind(vec2(c.x,c.y),r,k),vec3(.2,.16,.12),old*.5),in_*.95);g=mix(g,trim*.8,in_*cov(.485,.515,c.x,w.x)*.8);
  float led=cov(.93,1.,c.y,w.y);g=mix(g,trim,led);g*=1.-.34*cov(.88,.93,c.y,w.y);
  float pil=cov(.0,.07,fract(q.x/3.),w.x/3.);g=mix(g,trim*.97,pil*.8);
  float lit=mix(uNight*.28,step(1.-uNight*.32,fract(r*61.7)),k);
  gLit=vec3(1.,.74,.42)*in_*lit*uNight*(.3+.4*fract(r*77.))+old*g*vec3(1.,.72,.4)*uNight*.34*exp(-y*.03);
  col=g;
}
void bazaar(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z;vec2 sz=vec2(3.6,2.4),q=vec2(x,y)/sz,id=floor(q),c=fract(q),w=px/sz;float k=1.-smoothstep(.3,.9,max(w.x,w.y));
  float zone=fract(floor(x/21.+sd*9.)*.618+sd);vec3 panel_=zone<.3?mix(vSec,col,.08):col;panel_*=.93+.1*mix(.5,hh(id+sd*9.),k);panel_=mix(panel_,weather(panel_,x,y,sd,px),.35);
  vec3 g=panel_*(1.-.3*max(cov(.0,.02,c.x,w.x),cov(.0,.03,c.y,w.y)));
  float glazed=step(.3,zone)*step(zone,.52)*step(5.2,y);vec3 gl=pane(mix(vec3(.35,.47,.52),vSec,.25),hh(id+sd*3.),y);gl=mix(gl,vec3(.8),max(cov(.0,.03,c.x,w.x),cov(.0,.035,c.y,w.y))*.6);g=mix(g,gl,glazed);
  vec3 poster=paint(fract(floor(x/21.)*.37+sd*3.))*1.25;float ph=step(.52,zone)*step(zone,.8)*cov(.16,.84,fract(x/7.),px.x/7.)*step(7.,y)*step(y,16.);
  poster=mix(poster,vec3(.85,.8,.7),smoothstep(.35,.0,length((vec2(fract(x/7.),(y-7.)/9.)-vec2(.5,.55))*vec2(1.,1.3))));g=mix(g,poster*.85,ph);
  if(y<4.8){float e=hh(vec2(floor(x/5.4),sd*31.)),s=fract(x/5.4);vec3 shop=mix(vec3(.55,.5,.42),paint(fract(e*5.))*1.3+.12,.5)*(.55+.5*vn(vec2(x*2.2,y*2.4)));float open_=cov(.03,.97,s,px.x/5.4)*step(.25,y)*step(y,3.7);
    g=mix(panel_*.75,shop*.8,open_);vec3 fascia=paint(fract(e*9.))*1.3;float fa=step(3.7,y);g=mix(g,fascia,fa*.8);gLit=(open_*shop*1.3+fa*fascia*.7)*uNight;}
  else gLit=(glazed*vec3(1.,.86,.62)*.32+ph*poster*.7+vec3(zone<.3?.1:.03)*vSec)*uNight;
  col=g;
}
void ribbons(inout vec3 col,vec2 px){
  float x=vWall.x,y=vWall.y,sd=vWall.z;vec2 sz=vec2(2.2,3.6),q=vec2(x,y)/sz,id=floor(q),c=fract(q),w=px/sz;float k=1.-smoothstep(.25,.8,max(w.x,w.y)),r=mix(.5,hh(id+sd*57.),k);
  vec3 wall=weather(col,x,y,sd,px);float win=cov(.34,.78,c.y,w.y)*cov(.04,.96,c.x,w.x)*(1.-cov(.0,.09,fract(x/13.2),px.x/13.2));
  vec3 in_=mix(behind(c,r,k),pane(mix(vec3(.4,.5,.52),vSec,.3),r,y),.4);in_=mix(in_,vec3(.55),cov(.48,.52,c.x,w.x)*.6);
  vec3 g=mix(wall,in_,win*.95);g*=1.-.4*cov(.72,.79,c.y,w.y);g=mix(g,wall*1.1,cov(.79,.86,c.y,w.y));g=mix(g,vSec*.8,cov(.0,.07,c.y,w.y)*step(.5,fract(sd*7.))*.8);
  g=mix(g,vSec*.85,cov(.0,.07,fract(x/13.2),px.x/13.2)*step(fract(sd*11.),.45));
  gLit=vec3(.86,.94,1.)*win*mix(uNight*.3,step(1.-uNight*.36,fract(r*61.7)),k)*uNight*.5;col=g;
}
void grown(inout vec3 c,float kind,vec2 px){
  if(kind<10.5)curtain(c,px);else if(kind<11.5)flats(c,px);else if(kind<12.5)homes(c,px);else if(kind<13.5)carcass(c,px);else if(kind<14.5)netting(c,px);
  else if(kind<15.5)arches(c,px,0.);else if(kind<16.5)arches(c,px,1.);else if(kind<17.5)bazaar(c,px);else ribbons(c,px);
}
`;
/** the numbers by which these walls are asked for */
export const KIND = { CURTAIN: 10, FLATS: 11, HOMES: 12, CARCASS: 13, NET: 14, NEO: 15, STONE: 16, MALL: 17, RIBBON: 18 };
