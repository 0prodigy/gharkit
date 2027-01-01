/**
 * All materials in one shader. Lengths are mm on the surface, and every pattern closes at the edge of
 * its repeat. `uOut` 0 gives the colour and 1 the slope of the surface.
 */
export const MATERIAL = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 color;
uniform int uKind, uOut; uniform vec2 uMm; uniform vec3 uHex, uA, uB, uC; uniform vec4 uP;
uniform vec4 uTile; uniform vec2 uVary; uniform vec3 uGrout, uFlute; uniform float uSeed; uniform vec2 uSize; uniform float uLift;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+uSeed*.017); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ return vec2(h1(p),h1(p+71.7)); }
// Noise that repeats after \`per\` cells.
float n(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  #define C(o) h1(mod(i+o,per))
  return mix(mix(C(vec2(0,0)),C(vec2(1,0)),f.x),mix(C(vec2(0,1)),C(vec2(1,1)),f.x),f.y)*2.-1.; }
float fbm(vec2 p,vec2 per,int o){ float v=0.,a=.5; for(int k=0;k<8;k++){ if(k>=o) break; v+=a*n(p,per); p*=2.; per*=2.; a*=.52; } return v; }
vec2 cells(vec2 want){ return max(vec2(1.),floor(uMm/want+.5)); }
struct S { vec3 c; float h; };
S wood(vec2 mm){
  // Leaves lie side by side like the pages of a book.
  float leaf=uMm.x/4., k=floor(mm.x/leaf), x=mod(mm.x,leaf); if(mod(k,2.)>.5) x=leaf-x;
  vec2 per=vec2(1.,cells(vec2(1.,800.)).y);
  float y=mm.y/uMm.y;
  float sway=fbm(vec2(x/leaf*1.4+7.,y*per.y),vec2(64.,per.y),3);
  float drift=fbm(vec2(x/leaf*4.,y*per.y*2.),vec2(64.,per.y*2.),3);
  float centre=leaf*.42+sway*leaf*.10;
  float arch=sqrt(pow((x-centre)/leaf,2.)*9.+pow(fract(y*per.y*.5+.13*sway)*2.-1.,2.)*uP.x*1.4);
  float ring=mix(x/leaf*3.2,arch*2.6,uP.x)+drift*.34+sway*.5;
  float band=ring*7.; float early=fract(band); early=smoothstep(0.,.72,early)*(1.-smoothstep(.86,1.,early));
  float fine=n(vec2(x*1.6,y*uMm.y/26.),vec2(4096.,floor(uMm.y/26.)))*.5+.5;
  float fibre=n(vec2(x*.55,y*uMm.y/120.),vec2(4096.,floor(uMm.y/120.)))*.5+.5;
  float pore=smoothstep(.80,.97,n(vec2(x*2.6,y*uMm.y/9.),vec2(4096.,floor(uMm.y/9.)))*.5+.5);
  float tone=n(vec2(ring*1.7,y*per.y),vec2(256.,per.y));
  float d=early*(.34+.5*uP.y)+ (fibre-.5)*.26 + tone*.16 + (fine-.5)*.12;
  float stripes=smoothstep(.1,.6,n(vec2(ring*5.,3.),vec2(512.)))*uP.y;
  d=clamp(d+stripes*.55,0.,1.);
  vec3 c=mix(uHex*1.07,uA,d); c*=1.-pore*.22; c*=1.+(h1(vec2(k,3.))-.5)*.05;
  return S(c,-pore*.05-early*.015+fine*.01);
}
// A crack is where the noise crosses zero; dividing by its slope keeps the line equally thin.
float crack(vec2 p,vec2 per,float wide){ float e=.01; float v=fbm(p,per,6);
  float g=length(vec2(fbm(p+vec2(e,0.),per,3)-fbm(p-vec2(e,0.),per,3),fbm(p+vec2(0.,e),per,3)-fbm(p-vec2(0.,e),per,3)))/(2.*e);
  return exp(-abs(v)/(max(g,.35)*wide)); }
S marble(vec2 mm){
  // Two slabs, opened like a book. A tile is cut from one of them.
  vec2 q=mm; if(uTile.x<=0.&&q.x>uMm.x*.5) q.x=uMm.x-q.x;
  float k=cells(vec2(uP.x)).y; vec2 p=q/uMm.y*k;
  // Veins draw across the slab: leaning by one height closes the repeat at the top.
  vec2 d=vec2(p.x+p.y,p.y), one=vec2(k);
  vec2 w=vec2(fbm(d*2.+3.1,one*2.,5),fbm(d*2.+19.7,one*2.,5));
  vec2 bent=d+w*.42;
  float thick=.5+.5*n(d*2.+61.,one*2.);
  float a=crack(vec2(bent.x*2.,bent.y),vec2(k*2.,k),.012+.05*thick*thick);
  float halo=crack(vec2(bent.x*2.,bent.y),vec2(k*2.,k),.20);
  float b=crack(vec2(bent.x*3.+7.3,bent.y*2.+w.y*.5),vec2(k*3.,k*2.),.016);
  float hair=crack(vec2(bent.x*7.+11.,d.y*4.+w.x),vec2(k*7.,k*4.),.022);
  float where=smoothstep(.55-uP.y,1.15-uP.y,fbm(d+17.,one,3)+.55);
  float soft=fbm(vec2(d.x*3.+w.x,d.y*2.+w.y),vec2(k*3.,k*2.),5);
  vec3 c=uHex*(1.+soft*.06);
  c=mix(c,mix(uHex,uA,.45),halo*.42*where);
  c=mix(c,uA,a*(.25+.65*where));
  c=mix(c,uB,b*.55*where);
  c=mix(c,mix(uA,uHex,.4),hair*.30*(.3+.7*where));
  return S(c,0.);
}
// The nearest of scattered points: its distance, the next one's, and its own number.
vec3 voro(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y),c=mod(i+o,per); vec2 r=o+h2(c)-f; float d=dot(r,r);
    if(d<a){ b=a; a=d; id=h1(c+13.1); } else if(d<b) b=d; }
  return vec3(sqrt(a),sqrt(b),id); }
S granite(vec2 mm){
  vec2 per=cells(vec2(uP.x)); vec2 p=mm/uMm*per; p+=vec2(fbm(p*2.,per*2.,2),fbm(p*2.+31.,per*2.+31.,2))*.35;
  vec3 v=voro(p,per), u=voro(p*2.3+.5,floor(per*2.3));
  float big=fbm(mm/uMm*cells(vec2(uP.x*14.)),cells(vec2(uP.x*14.)),3);
  float pick=v.z+big*.25; vec3 c=pick<.30?uA:pick<.58?uB:pick<.66?uC:uHex;
  c=mix(c,u.z<.18?uA:u.z>.93?uC:c,.75); c*=.95+.12*u.z; c=mix(c,uA,smoothstep(.12,.0,v.y-v.x)*.18);
  return S(c,0.);
}
S terrazzo(vec2 mm){
  vec3 c=uHex*(1.+n(mm/uMm*cells(vec2(3.)),cells(vec2(3.)))*.03); float h=0.;
  for(int k=0;k<3;k++){ float size=uP.x*(k==0?1.9:k==1?1.:.5); vec2 per=cells(vec2(size)); vec3 v=voro(mm/uMm*per+float(k)*3.3,per);
    float edge=v.y-v.x, r=.16+.16*h1(vec2(v.z*91.,float(k))); float chip=smoothstep(r,r+.05,edge)*step(v.z,k==2?.55:.42);
    float t=fract(v.z*17.); vec3 own=t<.38?uA:t<.72?uC:uB; c=mix(c,own*(.93+.14*fract(v.z*53.)),chip); }
  return S(c,h);
}
S cloudy(vec2 mm){
  vec2 per=cells(vec2(uP.y)); vec2 p=mm/uMm*per; vec2 w=vec2(fbm(p+5.,per+0.,4),fbm(p+vec2(0.,13.),per,4));
  float v=fbm(p+w*1.9*min(1.,uP.x+.2),per,7); float sweep=fbm(vec2(p.x*3.,p.y)+w*1.2,vec2(per.x*3.,per.y),5);
  float t=smoothstep(-.55,.6,v+sweep*.35); vec3 c=mix(uHex*1.03,uA,t*uP.x);
  float grit=n(mm/uMm*cells(vec2(2.4)),cells(vec2(2.4)));
  return S(c*(1.+grit*.02),v*.25+grit*.10);
}
S body(vec2 mm){
  if(uKind==1) return wood(mm); if(uKind==2) return marble(mm); if(uKind==3) return granite(mm);
  if(uKind==4) return terrazzo(mm); if(uKind==5) return cloudy(mm);
  return S(uHex,n(mm/uMm*cells(vec2(5.)),cells(vec2(5.)))*.012);
}
S surface(vec2 mm){
  float out_=0.,shade=1.,gap=0.,tint=0.; vec2 at=mm;
  if(uTile.x>0.){ float row,column,x=mm.x,y=mm.y;
    // Rows of bricks go on sideways, planks along their length.
    if(uTile.y>uTile.x){ column=floor(x/uTile.x); y+=mod(column*uVary.x,1.)*uTile.y; row=floor(y/uTile.y); }
    else { row=floor(y/uTile.y); x+=row*uVary.x*uTile.x; column=floor(x/uTile.x); }
    vec2 count=floor(uMm/uTile.xy+.5); vec2 id=mod(vec2(column,row),count);
    vec2 f=vec2(mod(x,uTile.x),mod(y,uTile.y)); float d=min(min(f.x,uTile.x-f.x),min(f.y,uTile.y-f.y));
    gap=1.-smoothstep(uTile.z*.5,uTile.z*.5+.9,d); out_+=smoothstep(0.,uTile.z*.5+1.6,d)*min(1.2,uTile.z*.35);
    // Each tile is cut from another place, and no two are burnt alike.
    at=mod(f+h2(id)*uMm,uMm); tint=(h1(id+5.5)-.5)*2.*uVary.y;
    if(uVary.y>.1) out_+=fbm(f/uTile.xy*2.+id*7.,vec2(512.),3)*.9; }
  S s=body(at); s.c*=1.+tint;
  if(uFlute.x>0.){ float u=mod(mm.x,uFlute.x)/uFlute.x; 
    if(uFlute.z>.5){ float slat=smoothstep(.0,.05,u)*(1.-smoothstep(.62,.67,u)); out_+=slat*uFlute.y; shade=mix(.10,1.,slat); }
    else { float r=sin(u*3.14159); out_+=sqrt(max(r,0.))*uFlute.y; shade=mix(.42,1.,smoothstep(.0,.55,r)); } }
  s.c*=shade; s.c=mix(s.c,uGrout*(.97+.05*n(mm,vec2(4096.))),gap); s.h+=out_; return s;
}
void main(){ vec2 mm=vec2(vUv.x,1.-vUv.y)*uMm;
  if(uOut==0){ vec3 c=pow(clamp(surface(mm).c,0.,1.),vec3(2.2)); float low=min(c.r,min(c.g,c.b)); color=vec4(pow(c+min(uLift,low*1.1),vec3(1./2.2)),1.); return; }
  vec2 e=uMm/uSize; float a=surface(mm-vec2(e.x,0.)).h,b=surface(mm+vec2(e.x,0.)).h,c=surface(mm-vec2(0.,e.y)).h,d=surface(mm+vec2(0.,e.y)).h;
  vec3 v=normalize(vec3((a-b)/(2.*e.x),(c-d)/(2.*e.y),1.)); color=vec4(v*.5+.5,1.); }`;
