// The picture. Everything here is drawn from what the simulation returned: the same height patch, the same
// cross-section, the same contact forces. Nothing here feeds back into the physics.
import { gl, initGL, Program, buffer, vao, image } from './gl.js';
import { tile, profile, groundHeight, condition } from './skip.js';
import { SURFACES } from './tune.js';
export const IDS = Object.keys(SURFACES); // the order is the material number used in the shaders
const persp = (f, a, n, r) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const look = (e, t) => { const f = nrm(sub(t, e)), r = nrm(crs(f, [0, 1, 0])), u = crs(r, f); return [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1]; };
const rnd = (i, k) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const SUN = nrm([-0.35, 0.62, 0.55]);
const COMMON = `
uniform mat4 uVP; uniform vec3 uEye, uSun; uniform float uWet, uFrost, uPond, uCover;
vec3 sky(vec3 d){ float h=max(d.y,0.); vec3 c=mix(vec3(.80,.86,.90),vec3(.24,.44,.74),pow(h,.55)); c=mix(c,vec3(.72,.76,.79),.35); float s=max(dot(d,uSun),0.); return c+vec3(1.,.86,.62)*(pow(s,900.)*22.+pow(s,24.)*.22); }
vec3 done(vec3 c,float dist){ vec3 fog=vec3(.76,.82,.86); c=mix(c,fog,1.-exp(-dist*dist*.00011)); c*=1.08; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;
const GROUND = `${COMMON}
uniform sampler2D uHA,uHB,uGrass,uDirt,uGravel,uAsphalt,uLitter; uniform vec4 uTA,uTB; uniform vec4 uCA,uCB; uniform vec2 uOff; uniform int uA,uB; uniform float uCut; uniform vec4 uDisc[2]; uniform vec2 uSlope;
`;
// uTA: 1/size, texel, cell, -   uCA: wet, pond(m), cover(m), frost
const GVS = `${GROUND} layout(location=0) in vec2 aP; uniform vec3 uAt; uniform float uSpan, uShell, uShells; out vec3 vW; out float vH;
void main(){ vec2 q=sign(aP)*pow(abs(aP),vec2(2.4))*uSpan+uAt.xz; bool b=q.x>=uCut; vec2 t=q+uOff; float h=b?textureLod(uHB,t*uTB.x,0.).r:textureLod(uHA,t*uTA.x,0.).r; float k=uShells>0.?(float(gl_InstanceID)+1.)/uShells:0.; vH=k; float c=b?uCB.z:uCA.z; vec3 w=vec3(q.x,h+dot(q,uSlope)+k*c,q.y); vW=w; gl_Position=uVP*vec4(w,1.); }`;
const GFS = `${GROUND} in vec3 vW; in float vH; out vec4 o; uniform float uShells;
vec3 lin(vec3 c){ return c*c; }
void main(){
  bool b=vW.x+ (noise(vW.xz*9.)-.5)*.05>=uCut; int m=b?uB:uA; vec4 C=b?uCB:uCA, T=b?uTB:uTA; vec2 p=vW.xz; float dist=length(vW-uEye); vec3 V=(uEye-vW)/dist;
  vec2 t=(p+uOff)*T.x; float e=T.y; float h, hx, hy; if(b){ h=texture(uHB,t).r; hx=texture(uHB,t+vec2(e,0)).r-texture(uHB,t-vec2(e,0)).r; hy=texture(uHB,t+vec2(0,e)).r-texture(uHB,t-vec2(0,e)).r; } else { h=texture(uHA,t).r; hx=texture(uHA,t+vec2(e,0)).r-texture(uHA,t-vec2(e,0)).r; hy=texture(uHA,t+vec2(0,e)).r-texture(uHA,t-vec2(0,e)).r; }
  float fade=exp(-dist*.06); vec3 N=normalize(vec3(-hx/(2.*T.z)*fade-uSlope.x,1.,-hy/(2.*T.z)*fade-uSlope.y));
  float big=noise(p*.6)*.6+noise(p*2.3)*.4, fine=noise(p*140.)*.5+noise(p*61.)*.5; vec3 a; float rough=.9, por=.55;
  if(m==0||m==4||m==1){ a=lin(texture(uGrass,p*(m==4?1.3:.7)).rgb); if(m==0) a=mix(a,vec3(.075,.12,.03),.62)*(.54+.38*big); if(m==1) a=mix(a,vec3(.11,.13,.045),.6)*(.45+.5*big); if(m==4){ a=vec3(.035,.16,.05)*(.75+.5*fine)+.012; a*= mod(floor(p.x/2.5),2.)<.5?1.:1.13; } por=.7; }
  else if(m==2||m==8){ a=lin(texture(uDirt,p*.8).rgb)*vec3(1.15,1.05,.92)*(.85+.35*big); if(m==8){ float r=smoothstep(.007,.016,h); a=mix(a,vec3(.13,.10,.075)*(.6+.7*noise(vec2(p.x*22.,p.y*160.))),r); } por=.5; }
  else if(m==3){ a=lin(texture(uDirt,p*.6).rgb)*vec3(.52,.44,.36)*(.7+.5*big); por=.75; rough=.55; }
  else if(m==5){ a=lin(texture(uGravel,p*1.4).rgb)*1.05; por=.62; }
  else if(m==6){ a=lin(texture(uAsphalt,p*1.1).rgb)*(.85+.25*big); por=.5; }
  else if(m==7){ a=lin(texture(uLitter,p*.75).rgb)*1.05*(.8+.4*big); por=.6; }
  else if(m==9){ a=vec3(.60,.49,.335)*(.86+.2*fine+.1*big); por=.55; }
  else { a=vec3(.82,.86,.92)*(.95+.05*fine); por=.9; }
  // Distance marks every five metres, painted on the ground.
  float wet=C.x; if(m==3) wet=.35+.65*wet; float gray=dot(a,vec3(.3,.5,.2));
  a*=mix(1.,por,smoothstep(0.,.75,wet)); if(m!=10) a=mix(a,a*a*2.2+a*.4,wet*.35);
  rough=mix(rough,m==10?.7:.34,smoothstep(.15,.9,wet));
  float lvl=(h-.0)*1000.; float hollow=smoothstep(.5,-3.5,lvl+(noise(p*3.1)-.5)*4.); float pool=C.y>.0002?clamp(smoothstep(0.,.004,C.y)*1.6-1.+hollow*1.1+.1,0.,1.):0.; pool=smoothstep(.25,.6,pool);
  vec3 L=uSun; float nl=max(dot(N,L),0.); float ao=clamp(1.+h*14.,.62,1.);
  float sh=1.; for(int i=0;i<1;i++){ vec3 c=uDisc[0].xyz; float r=uDisc[0].w; if(r>0.){ vec3 dn=uDisc[1].xyz; float k=dot(dn,L); if(abs(k)>.02){ float s=dot(c-vW,dn)/k; vec3 q=vW+L*s-c; float d=length(q); float soft=.004+max(s,0.)*.012; sh=s>-.02?smoothstep(r-soft,r+soft,d):1.; } float contact=length(vW-c); sh*=1.; ao*=mix(1.,smoothstep(.02,.22,contact),.45); } }
  if(C.w>0.){ a=mix(a,vec3(.72,.78,.84),C.w*.24*smoothstep(.45,.85,noise(p*90.)*.6+noise(p*7.)*.5)*(m==10?0.:1.)); rough=mix(rough,.5,C.w); }
  vec3 amb=mix(vec3(.20,.19,.16),vec3(.52,.62,.76),N.y*.5+.5); vec3 col=a*(amb*ao+vec3(2.5,2.2,1.75)*nl*sh);
  vec3 H=normalize(L+V); float g=mix(900.,6.,pow(rough,.35)); float F=.03+.97*pow(clamp(1.-dot(N,V),0.,1.),5.); col+=vec3(2.6,2.3,1.9)*pow(max(dot(N,H),0.),g)*(g+8.)*.012*nl*sh*(1.-rough); col=mix(col,sky(reflect(-V,N)),F*(1.-rough)*.75);
  if(pool>0.){ vec3 Np=normalize(vec3((noise(p*24.)-.5)*.02,1.,(noise(p*24.+7.)-.5)*.02)); float Fp=.02+.98*pow(clamp(1.-dot(Np,V),0.,1.),5.); vec3 rf=sky(reflect(-V,Np)); vec3 w=mix(col*.55,rf*mix(.55,1.,sh),Fp); w+=vec3(2.6,2.3,1.9)*pow(max(dot(Np,H),0.),700.)*6.*sh; col=mix(col,w,pool*(1.-C.w)); if(C.w>0.) col=mix(col,vec3(.62,.70,.77),pool*C.w*.6); }
  float mk=abs(fract(p.x/5.+.5)-.5)*5.; float lw=.02+dist*.0011; float ln=p.x>.5?(1.-smoothstep(lw*.6,lw*1.4,mk))*smoothstep(46.,30.,dist):0.; col=mix(col,vec3(1.25)*(.35+.65*sh),ln*.62*smoothstep(6.,5.7,abs(p.y)));
  o=vec4(done(col,dist),1.);
}`;
const SFS = `${GROUND} in vec3 vW; in float vH; out vec4 o; uniform float uShells;
void main(){ bool b=vW.x>=uCut; int m=b?uB:uA; vec4 C=b?uCB:uCA; if(m!=0&&m!=1&&m!=4) discard; vec2 p=vW.xz; float dist=length(vW-uEye);
  float cell=m==1?.0085:m==4?.0042:.0046; float lean=vH*vH*C.z*(m==1?.9:.55); float w=noise(p*(m==1?5.:9.))*6.28; vec2 q=p-vec2(cos(w),sin(w))*lean*(1.+C.x*.6); vec2 g=q/cell, id=floor(g), f=fract(g)-.5; float r=h21(id), tall=.45+.55*h21(id+17.); if(r<(m==1?.35:.12)||vH>tall) discard; float th=(1.-vH/tall)*.42+.12; vec2 j=(vec2(h21(id+3.),h21(id+9.))-.5)*.5; if(length(f-j)>th) discard;
  float far=smoothstep(m==1?7.:4.,m==1?4.5:2.2,dist); if(h21(id+31.)>far) discard;
  vec3 a=m==4?mix(vec3(.02,.13,.035),vec3(.07,.30,.09),vH):mix(vec3(.05,.085,.02),mix(vec3(.16,.27,.06),vec3(.36,.34,.13),step(.8,h21(id+5.))*.8+(m==1?.25:0.)),vH); a*=(.8+.4*h21(id+11.))*1.18; a=mix(a,vec3(.12,.19,.045)*(.62+.42*(noise(p*.6)*.6+noise(p*2.3)*.4))*1.1,smoothstep(1.2,m==1?6.:3.6,dist)*.75); a*=mix(1.,.72,C.x);
  if(C.w>0.) a=mix(a,vec3(.75,.82,.88),C.w*.4*vH*step(.35,h21(id+23.)));
  vec3 L=uSun; float sh=1.; { vec3 c=uDisc[0].xyz; float rr=uDisc[0].w; vec3 dn=uDisc[1].xyz; float k=dot(dn,L); if(rr>0.&&abs(k)>.02){ float s=dot(c-vW,dn)/k; float d=length(vW+L*s-c); sh=s>0.?smoothstep(rr-.006,rr+.006,d):1.; } }
  vec3 V=normalize(uEye-vW); float back=pow(max(dot(-V,L),0.),3.); vec3 col=a*(vec3(.52,.62,.72)*(.35+.65*vH)+vec3(2.4,2.1,1.6)*sh*(.25+.6*vH+back*.8)); col+=C.x*vec3(.55,.6,.65)*pow(vH,3.)*step(.80,h21(id+41.))*(.3+sh); // droplets
  o=vec4(done(col,dist),1.); }`;
const DVS = `${COMMON} layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uM; out vec3 vW,vN,vP; void main(){ vP=aP; vec4 w=uM*vec4(aP,1.); vW=w.xyz; vN=mat3(uM)*aN; gl_Position=uVP*w; }`;
const DFS = `${COMMON} in vec3 vW,vN,vP; out vec4 o; uniform vec4 uCol; uniform float uWear,uMud,uFilm,uR,uTop; void main(){ vec3 V=normalize(uEye-vW),N=normalize(vN); if(dot(N,V)<0.) N=-N; float r=length(vP.xz),an=atan(vP.z,vP.x); vec3 a=uCol.rgb; if(vP.y>uTop*.5){ float ring=smoothstep(.0012,.0004,abs(r-uR*.63)); float w=step(.965,cos(an))*step(uR*.2,r)*step(r,uR*.56)+step(.0,sin(an*3.))*step(uR*.40,r)*step(r,uR*.46); a=mix(a,vec3(.03,.04,.05),clamp(ring+w,0.,1.)*.9); }
  float n=noise(vec2(an*40.,r*900.)); a=mix(a,a*.55,uWear*.7*smoothstep(uR*.86,uR,r)*step(.45,n)); float md=uMud*smoothstep(.35,.75,noise(vec2(an*7.,r*90.))+smoothstep(uR*.7,uR,r)*.35); a=mix(a,vec3(.10,.07,.045),clamp(md,0.,1.));
  vec3 L=uSun; float nl=max(dot(N,L),0.),thr=max(dot(-N,L),0.)*.22; vec3 amb=mix(vec3(.25,.27,.2),vec3(.55,.64,.76),N.y*.5+.5); vec3 c=a*(amb+vec3(2.4,2.1,1.7)*(nl+thr)); float gl=mix(.35,.75,uFilm)*(1.-.6*uWear)*(1.-clamp(md,0.,1.)); vec3 H=normalize(L+V); float F=.04+.96*pow(clamp(1.-dot(N,V),0.,1.),5.); c+=vec3(2.5)*pow(max(dot(N,H),0.),mix(40.,220.,uFilm))*gl*.8; c=mix(c,sky(reflect(-V,N)),F*gl); o=vec4(done(c,length(uEye-vW)),1.); }`;
const LVS = `${COMMON} layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; uniform vec2 uPx; uniform float uW,uNow,uLift; out float vT; void main(){ vec4 a=uVP*vec4(aA.xyz+vec3(0,uLift,0),1.),b=uVP*vec4(aB.xyz+vec3(0,uLift,0),1.); float w=float(gl_VertexID&1)*2.-1.; bool e=gl_VertexID>1; vec4 p=e?b:a; vec2 d=normalize((b.xy/max(b.w,.01)-a.xy/max(a.w,.01))*uPx+1e-6); p.xy+=vec2(-d.y,d.x)*w*uW/uPx*p.w; vT=e?aB.w:aA.w; if(a.w<.02||b.w<.02) p=vec4(2.,2.,2.,1.); gl_Position=p; }`;
const LFS = `${COMMON} in float vT; out vec4 o; uniform vec4 uCol; uniform float uNow; void main(){ o=vec4(uCol.rgb,uCol.a*(vT<=uNow?1.:.0)); if(o.a<.01) discard; }`;
const MVS = `${COMMON} layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; uniform float uNow,uLift; out vec2 vQ; out float vK,vS; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vQ=q; vK=aA.w<=uNow?aB.w:0.; vS=aB.x; float c=cos(aB.z),s=sin(aB.z); vec2 l=q*vec2(aB.x,aB.y); vec3 w=aA.xyz+vec3(l.x*c-l.y*s,uLift,l.x*s+l.y*c); gl_Position=uVP*vec4(w,1.); gl_Position.z-=.0006*gl_Position.w; }`;
const MFS = `${COMMON} in vec2 vQ; in float vK,vS; out vec4 o; uniform vec4 uCol; void main(){ float r=length(vQ); if(r>1.||vK<=0.) discard; o=vec4(uCol.rgb,uCol.a*vK*smoothstep(1.,.35,r)); }`;
const PVS = `${COMMON} layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; uniform float uNow; uniform vec3 uR,uU; out vec2 vQ; out vec4 vC; void main(){ float a=uNow-aA.w; vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vQ=q; if(a<0.||aC.w<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; } float dr=aB.w>1.?1.4:5.; float k=(1.-exp(-dr*a))/dr; vec3 p=aA.xyz+aB.xyz*k; p.y-=(9.81/dr)*(a-k); bool down=p.y<.004; if(down) p.y=.004; float sz=fract(aB.w); float al=abs(aC.w); if(aB.w>=2.) al*=down?0.:1.; else al*=1.-smoothstep(2.,5.,a)*.0; vC=vec4(aC.rgb,al); vec3 st=normalize(aB.xyz+1e-5); vec3 w=p+(uR*q.x+uU*q.y)*sz; gl_Position=uVP*vec4(w,1.); }`;
const PFS = `${COMMON} in vec2 vQ; in vec4 vC; out vec4 o; void main(){ float r=length(vQ); if(r>1.) discard; vec3 c=vC.rgb*(.75+.4*(1.-vQ.y*vQ.y*.4)); o=vec4(done(c,1.),vC.a*smoothstep(1.,.6,r)); }`;
const BVS = `${COMMON} out vec2 vQ; void main(){ vQ=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; gl_Position=vec4(vQ,.9999,1.); }`, BFS = `${COMMON} in vec2 vQ; out vec4 o; uniform vec3 uF,uRt,uUp; void main(){ vec3 d=normalize(uF+uRt*vQ.x+uUp*vQ.y); vec3 c=sky(d); float n=noise(d.xz/max(d.y,.03)*1.6)*.6+noise(d.xz/max(d.y,.03)*4.1)*.4; c=mix(c,vec3(1.05,1.05,1.04),smoothstep(.45,.8,n)*smoothstep(.02,.25,d.y)*.75); float tl=.035+.03*noise(vec2(atan(d.z,d.x)*14.,1.))+.015*noise(vec2(atan(d.z,d.x)*60.,4.)); c=mix(vec3(.20,.27,.20)*mix(1.,1.7,smoothstep(0.,.06,d.y)),c,smoothstep(tl,tl+.004,d.y)); o=vec4(done(c,14.),1.); }`;

const TINT = { 'Short grass': [.12, .085, .05], 'Long grass': [.12, .09, .05], 'Packed dirt': [.17, .12, .08], Mud: [.055, .04, .028], 'Artificial turf': [.02, .03, .02], Gravel: [.16, .14, .12], Asphalt: [.85, .30, .06], 'Leaf litter': [.06, .042, .028], Roots: [.15, .10, .065], Sand: [.33, .25, .16], Snow: [.42, .50, .62] };
const DUST = { 'Short grass': [[.13, .20, .05], [.12, .085, .05]], 'Long grass': [[.20, .24, .08], [.14, .10, .05]], 'Packed dirt': [[.34, .26, .18], [.25, .18, .12]], Mud: [[.10, .07, .045], [.13, .09, .06]], 'Artificial turf': [[.03, .03, .03], [.05, .16, .06]], Gravel: [[.42, .39, .35], [.30, .28, .25]], Asphalt: [[.5, .5, .5], [.4, .4, .4]], 'Leaf litter': [[.34, .19, .07], [.24, .14, .06]], Roots: [[.30, .22, .15], [.2, .14, .09]], Sand: [[.72, .60, .42], [.62, .5, .34]], Snow: [[1, 1, 1.05], [.92, .96, 1.02]] };

export async function makeView(canvas) {
  initGL(canvas); const P = {}; for (const [n, v, f] of [['ground', GVS, GFS], ['shell', GVS, SFS], ['disc', DVS, DFS], ['line', LVS, LFS], ['mark', MVS, MFS], ['dust', PVS, PFS], ['sky', BVS, BFS]]) P[n] = new Program(n, v, f); for (const n in P) P[n].ready();
  const tx = Object.fromEntries(await Promise.all([['uGrass', 'grass'], ['uDirt', 'dirt'], ['uGravel', 'gravel'], ['uAsphalt', 'asphalt'], ['uLitter', 'litter']].map(async ([u, f]) => [u, await image('tex/' + f + '.jpg', { linear: true })])));
  const mesh = (n) => { const v = new Float32Array((n + 1) * (n + 1) * 2), ix = new Uint32Array(n * n * 6); let k = 0; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { v[k++] = i / n * 2 - 1; v[k++] = j / n * 2 - 1; } k = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.set([a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2], k); k += 6; } return vao([[0, buffer(v), 2, gl.FLOAT]], ix); };
  const G = mesh(200), S = mesh(60), empty = gl.createVertexArray(), H = new Map();
  const heights = (name) => { const T = tile(name); let h = H.get(name); if (h && h.key === T.key) return h; const t = h?.t || gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, T.n, T.n, 0, gl.RED, gl.FLOAT, T.h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, a, b); h = { key: T.key, t, target: gl.TEXTURE_2D, size: T.size, cell: T.cell }; H.set(name, h); return h; };
  const meshes = new Map(); let D = null;
  const setDisc = (d) => { const key = JSON.stringify(d.nodes); D = meshes.get(key); if (D) return; if (meshes.size > 40) meshes.clear(); const N = d.nodes, m = 96, pos = [], nor = [], ix = []; let base = 0; for (let j = 0; j < N.length - 1; j++) { const [r0, z0] = N[j], [r1, z1] = N[j + 1], l = Math.hypot(r1 - r0, z1 - z0), nr = (z1 - z0) / l, nz = -(r1 - r0) / l; for (let i = 0; i <= m; i++) { const c = Math.cos(i / m * 2 * Math.PI), s = Math.sin(i / m * 2 * Math.PI); pos.push(r0 * c, z0, r0 * s, r1 * c, z1, r1 * s); nor.push(nr * c, nz, nr * s, nr * c, nz, nr * s); if (i < m) ix.push(base, base + 1, base + 2, base + 2, base + 1, base + 3); base += 2; } }
    const smoothN = new Map(); for (let i = 0; i < pos.length; i += 3) { const k = pos[i].toFixed(5) + pos[i + 1].toFixed(5) + pos[i + 2].toFixed(5), a = smoothN.get(k) || [0, 0, 0]; a[0] += nor[i]; a[1] += nor[i + 1]; a[2] += nor[i + 2]; smoothN.set(k, a); } for (let i = 0; i < pos.length; i += 3) { const a = nrm(smoothN.get(pos[i].toFixed(5) + pos[i + 1].toFixed(5) + pos[i + 2].toFixed(5))); const f = [nor[i], nor[i + 1], nor[i + 2]]; if (dot(a, f) > .75) { nor[i] = a[0]; nor[i + 1] = a[1]; nor[i + 2] = a[2]; } }
    D = { v: vao([[0, buffer(new Float32Array(pos)), 3, gl.FLOAT], [1, buffer(new Float32Array(nor)), 3, gl.FLOAT]], new Uint32Array(ix)), d, top: N[N.length - 1][1] }; meshes.set(key, D); };

  /** Turns one result into line, mark and spray buffers. */
  function load(lane) {
    const r = lane.r, g = lane.g, Q = r.path, n = Q.length / 10, t0 = r.first ? r.first.t0 : 0; lane.gl?.forEach((b) => gl.deleteBuffer(b)); const line = []; for (let i = 0; i < n; i++) { if (i && i < n - 1 && Q[i * 10] - line[line.length - 1] - t0 < .006) continue; line.push(Q[i * 10 + 1], Q[i * 10 + 2], Q[i * 10 + 3], Q[i * 10] - t0); }
    const lb = buffer(new Float32Array(line)); lane.ln = line.length / 4 - 1; lane.lv = vao([[0, lb, 4, gl.FLOAT, false, 16, 0, 1], [1, lb, 4, gl.FLOAT, false, 16, 16, 1]]);
    lane.ang = new Float32Array(n); for (let i = 1; i < n; i++) lane.ang[i] = lane.ang[i - 1] - (Q[i * 10 + 7] + Q[i * 10 - 3]) / 2 * (Q[i * 10] - Q[i * 10 - 10]);
    const M = r.marks, mk = [], dA = [], dB = [], dC = []; let id = 0; const push = (p, v, t, size, kind, c, a) => { if (dA.length > 14000) return; dA.push(p[0], p[1], p[2], t); dB.push(v[0], v[1], v[2], kind + size); dC.push(c[0], c[1], c[2], a); };
    for (let i = 0; i < M.length; i += 12) { const [t, x, y, z, gouge, base, water, cover, slip, zi, vx, vz] = M.slice(i, i + 12), Z = g.z[Math.max(0, zi)], nm = Z.name, sp = Math.hypot(vx, vz), gy = groundHeight(g, x, z), hard = nm === 'Asphalt' || nm === 'Artificial turf';
      const soft = nm === 'Snow' || nm === 'Sand' || nm === 'Mud'; const k = Math.min(1, hard ? base / 260 : gouge * (soft ? 60 : 140) + base / 900 + (nm === 'Snow' ? cover / 60 : 0) + (nm === 'Leaf litter' ? cover / 90 : 0)); if (k > .03) mk.push(x, gy, z, t - t0, .02 + sp * .0022 + (soft ? .03 : 0), hard ? .0035 + base * .00002 : .006 + gouge * .9 + (nm === 'Snow' || nm === 'Leaf litter' ? .03 : 0), Math.atan2(vz, vx), Math.min(.95, k));
      const go = (q, scale) => { const a = rnd(id, q) * 6.283, u = (.25 + .75 * rnd(id, q + 1)) * scale; id++; return [vx * (.18 + .5 * rnd(id, 3)) + Math.cos(a) * u, u * (.5 + 1.1 * rnd(id, 4)), vz * (.18 + .5 * rnd(id, 5)) + Math.sin(a) * u]; }, at = () => [x + (rnd(id, 6) - .5) * .06, gy + .006, z + (rnd(id, 7) - .5) * .06];
      const film = Z.film * (Z.frost ? 1 - Z.frost : 1), drops = Math.min(9, water / 14 + film * (base + cover) / 90 * Math.min(1, sp / 6)); for (let q = 0; q < drops; q++) if (rnd(id++, 9) < drops - q) push(at(), go(11, .6 + sp * .16), t - t0, .0016 + .0035 * rnd(id, 12) * rnd(id, 13), 2, [.78, .86, .92], .75);
      const dirt = hard ? base / 900 : Math.min(8, gouge * (soft ? 260 : 420) * Math.min(1, sp / 5) + (cover / (nm === 'Snow' ? 14 : 34)) * Math.min(1, sp / 6)); for (let q = 0; q < dirt; q++) if (rnd(id++, 19) < dirt - q) { const c = DUST[nm][rnd(id, 21) < .6 ? 0 : 1], big = nm === 'Leaf litter' ? .010 : nm === 'Gravel' ? .005 : .0022; push(at(), go(22, .35 + sp * .11), t - t0, big + .004 * rnd(id, 23) * rnd(id, 24), nm === 'Leaf litter' ? 0 : 1, c.map((v) => v * (.8 + .4 * rnd(id, 25)) * (1 - .4 * film)), 1); } }
    const mb = buffer(new Float32Array(mk)), a = buffer(new Float32Array(dA)), b = buffer(new Float32Array(dB)), c = buffer(new Float32Array(dC)); lane.mn = mk.length / 8; lane.mv = vao([[0, mb, 4, gl.FLOAT, false, 32, 0, 1], [1, mb, 4, gl.FLOAT, false, 32, 16, 1]]); lane.dn = dA.length / 4; lane.dv = vao([[0, a, 4, gl.FLOAT, false, 0, 0, 1], [1, b, 4, gl.FLOAT, false, 0, 0, 1], [2, c, 4, gl.FLOAT, false, 0, 0, 1]]); lane.gl = [lb, mb, a, b, c];
    lane.tint = TINT[g.z[0].name];
  }
  /** Where the disc is at time t (0 = first touch). */
  function pose(lane, t) { const Q = lane.r.path, n = Q.length / 10, T = t + (lane.r.first?.t0 || 0); let lo = 0, hi = n - 1; if (T >= Q[hi * 10]) lo = hi; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (Q[m * 10] <= T) lo = m; else hi = m; } const i = Math.min(lo, n - 1), j = Math.min(i + 1, n - 1), d = Q[j * 10] - Q[i * 10], f = d > 0 ? Math.max(0, Math.min(1, (T - Q[i * 10]) / d)) : 0, m = (k) => Q[i * 10 + k] * (1 - f) + Q[j * 10 + k] * f; return { p: [m(1), m(2), m(3)], n: nrm([m(4), m(5), m(6)]), ang: lane.ang[i] * (1 - f) + lane.ang[j] * f, spin: m(7), speed: m(9), touch: Q[i * 10 + 8], T }; }

  /** cam: { eye, at, fov }. rect: x, y, w, h in device pixels from the top left. */
  function draw(lane, cam, rect, now, col, opt) {
    const [x, y, w, h] = rect, cw = canvas.height; gl.viewport(x, cw - y - h, w, h); gl.scissor(x, cw - y - h, w, h); gl.enable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const V = look(cam.eye, cam.at), VP = mul(persp(cam.fov, w / h, .02, 400), V), g = lane.g, A = g.z[0], B = g.z[1] || A, hA = heights(A.name), hB = heights(B.name), q = pose(lane, now), base = { uVP: VP, uEye: cam.eye, uSun: SUN };
    const F = nrm(sub(cam.at, cam.eye)), R = nrm(crs(F, [0, 1, 0])), U = crs(R, F), th = Math.tan(cam.fov / 2); gl.depthFunc(gl.LEQUAL); P.sky.use({ ...base, uF: F, uRt: R.map((v) => v * th * w / h), uUp: U.map((v) => v * th) }); gl.bindVertexArray(empty); gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    const common = { ...base, ...tx, uHA: hA, uHB: hB, uTA: [1 / hA.size, .7 / 256, hA.cell, 0], uTB: [1 / hB.size, .7 / 256, hB.cell, 0], uCA: [A.wet, A.pond, A.T, A.frost], uCB: [B.wet, B.pond, B.T, B.frost], uOff: [g.ox, g.oz], uA: IDS.indexOf(A.name), uB: IDS.indexOf(B.name), uCut: g.z[1] ? g.z[1].from : 1e6, uSlope: [g.sx, g.sz], uDisc: [...q.p, lane.d.R, ...q.n, 0], uAt: [cam.at[0], 0, cam.at[2]], uSpan: 170, uShells: 0 };
    P.ground.use(common); gl.bindVertexArray(G.v); gl.drawElements(gl.TRIANGLES, G.n, G.it, 0);
    const lift = (Z) => /Snow|Leaf/.test(Z.name) ? 0 : 0;
    if (lane.mn) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); const c = TINT[A.name], e = (v) => Math.pow(v, 1 / 2.2); P.mark.use({ ...base, uNow: now, uLift: .003 + lift(A), uCol: [e(c[0]) * (1 - .3 * A.wet), e(c[1]) * (1 - .3 * A.wet), e(c[2]) * (1 - .3 * A.wet), A.name === 'Asphalt' ? .5 : .8] }); gl.bindVertexArray(lane.mv.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lane.mn); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (opt.grass && [A, B].some((Z) => /grass|turf/.test(Z.name))) { const ns = A.name === 'Long grass' || B.name === 'Long grass' ? 26 : 12; P.shell.use({ ...common, uSpan: A.name === 'Long grass' ? 8 : 5, uShells: ns }); gl.bindVertexArray(S.v); gl.drawElementsInstanced(gl.TRIANGLES, S.n, S.it, 0, ns); }
    setDisc(lane.d); { const N = q.n; let ax = nrm(crs(Math.abs(N[1]) > .9 ? [1, 0, 0] : [0, 1, 0], N)), az = crs(ax, N); const c = Math.cos(q.ang), s = Math.sin(q.ang), X = ax.map((v, i) => v * c + az[i] * s), Z = ax.map((v, i) => -v * s + az[i] * c); const M = Float32Array.of(...X, 0, ...N, 0, ...Z, 0, ...q.p, 1); const later = q.T > (lane.r.first?.t0 || 0) ? 1 : 0; P.disc.use({ ...base, uM: M, uCol: opt.disc, uWear: lane.d.wear, uMud: Math.min(1, (later ? lane.r.end.mud : lane.mud0 || 0) / 5), uFilm: later ? lane.r.end.film : lane.film0 || 0, uR: lane.d.R, uTop: D.top }); gl.bindVertexArray(D.v.v); gl.drawElements(gl.TRIANGLES, D.v.n, D.v.it, 0); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (lane.dn) { P.dust.use({ ...base, uNow: now, uR: R, uU: U }); gl.bindVertexArray(lane.dv.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lane.dn); }
    P.line.use({ ...base, uPx: [w, h], uW: 4.2 * opt.dpr, uLift: 0, uNow: opt.whole ? 1e6 : now, uCol: [1, 1, 1, .55] }); gl.bindVertexArray(lane.lv.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lane.ln); P.line.use({ uW: 2.2 * opt.dpr, uCol: [...col, 1] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lane.ln);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); return { VP, q };
  }
  return { load, draw, pose, gl };
}
export const project = (VP, p) => { const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [(VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w, (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w, w]; };
