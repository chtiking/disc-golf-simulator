// Global illumination: the baked rays say what every probe can see; each frame some of those surfaces are
// lit again with today's sun, sky, leaves and wetness, and gathered into the probes. Light from the last
// round is fed back in, so it keeps bouncing.
import { gl, Program, texture, target, bind, free, full, FULL_VS } from './gl.js';
import { FRAME, SKYFN, LIGHT } from './glsl.js';
export function makeGI(sky) {
  const W = 1024; let m, H, rays, rad, sh = [];
  const GEO = `uniform ivec2 uN; const float LY[6] = float[6](.35,1.6,3.6,6.5,10.5,16.); uniform sampler2D uRays, uHgt; vec3 rd(int i){ float y = 1.-2.*(float(i)+.5)/64., r = sqrt(1.-y*y), a = float(i)*2.399963; return vec3(cos(a)*r,y,sin(a)*r); }`;
  const pR = new Program('relight', FULL_VS, `in vec2 vUV; out vec4 o; ${FRAME} ${LIGHT} ${SKYFN} ${GEO} uniform vec3 uTrueSun, uLeafC[3], uBare; uniform vec4 uGrid;
    float gy(vec2 w){ return texture(uHgt, (w-uGrid.xy+.5)/uGrid.zw).r; }
    void main(){ ivec2 t = ivec2(gl_FragCoord.xy); int id = t.y*1024+t.x, pr = id>>6, ry = id&63; vec4 q = texelFetch(uRays, t, 0); int NX = uN.x, NZ = uN.y, l = pr/(NX*NZ), r = pr-l*NX*NZ, j = r/NX, i = r-j*NX; if (l > 5) { o = vec4(0.); return; }
      vec3 d = rd(ry); vec2 xz = uPG.xy+vec2(i,j)*uPG.z; vec3 P0 = vec3(xz.x, gy(xz)+LY[l], xz.y); int mt = int(q.g*255.+.5), m = mt&15, bk = mt>>4; vec3 up = d.y < .02 ? normalize(vec3(d.x,.02,d.z)) : d; vec3 S = m == 0 || (m >= 5 && m <= 7 && uSea.x < .999) ? skyRad(up, uTrueSun, true) : vec3(0.);
      if (m == 0) { o = vec4(d.y < 0. ? S*.12 : S, 1.); return; }
      float D = .1*pow(700., q.r); vec3 P = P0+d*D, N = octD(q.ba); float g = gy(P.xz); Surf s; s.P = P; s.N = N; s.trans = vec3(0.); s.rough = 1.; s.f0 = 0.; s.ao = 1.; s.gy = g; s.sun = 1.; float sn = smoothstep(.0, .03, uWx.z), w = uWx.x;
      vec3 gcol = m == 1 ? mix(vec3(.085,.062,.040), vec3(.13,.085,.045), uSea.y) : m == 2 ? uBare : m == 3 ? vec3(.115,.092,.068) : m == 9 ? vec3(.02,.03,.025) : vec3(.105,.088,.068); s.alb = gcol*mix(1.,.6,w);
      bool leaf = m >= 5 && m <= 7; if (leaf) { vec3 c = uLeafC[m-5]; s.alb = c*.55*mix(1.,.8,w); s.trans = c*vec3(1.02,1.14,.42)*.55; }
      s.alb = mix(s.alb, vec3(.8,.84,.89), sn*(m <= 3 ? 1. : max(0.,N.y)*.8));
      vec3 L = uSunD.xyz; float nl = dot(N,L), v = shadowTap(P+N*.12, 2, .0012)*cloudShade(P); vec3 c = uSunC.rgb*v*(s.alb*max(nl,0.)+s.trans*max(-nl,0.))/PI; SH b = probe(P,N,g); c += (s.alb*irr(b,N)+s.trans*irr(b,-N))/PI; vec3 V = -d;
      s.alb = max(s.alb, 0.); c += (lamp(uL0P,uL0C,s,V)+lamp(uL1P,uL1C,s,V)+lamp(uL2P,uL2C,s,V));
      if (leaf) { vec3 th = bk == 0 ? S : vec3(.09)*irr(b,-d)/PI; c = mix(th, c, uSea.x); } if (bad(c)) c = vec3(0.); o = vec4(min(c, vec3(200.)),1.); }`);
  const pG = new Program('gather', FULL_VS, `in vec2 vUV; layout(location=0) out vec4 r; layout(location=1) out vec4 g; layout(location=2) out vec4 b; ${GEO} uniform sampler2D uRad, uOr, uOg, uOb; uniform float uKeep; uniform int uSlice;
    void main(){ ivec2 t = ivec2(gl_FragCoord.xy); int NX = uN.x, NZ = uN.y, w = NX+2, l = t.x/w, i = clamp(t.x-l*w-1, 0, NX-1), j = t.y, pr = l*NX*NZ+j*NX+i; vec4 or = texelFetch(uOr,t,0), og = texelFetch(uOg,t,0), ob = texelFetch(uOb,t,0); if (uSlice >= 0 && ((j+l)&3) != uSlice) { r = or; g = og; b = ob; return; } r = g = b = vec4(0.);
      for (int k=0;k<64;k++){ int id = pr*64+k; vec3 c = texelFetch(uRad, ivec2(id&1023, id>>10), 0).rgb; vec4 y = vec4(.282095, .488603*rd(k)); r += y*c.r; g += y*c.g; b += y*c.b; } float n = 12.56637/64.; r = mix(r*n, or, uKeep); g = mix(g*n, og, uKeep); b = mix(b*n, ob, uKeep); }`);
  let cur = 0, f = 0;
  return {
    /** Takes the baked rays of another hole. */
    load(bake) { m = bake.meta; H = Math.ceil(m.nx * m.nz * 6 * 64 / W); [rays, rad, ...sh].forEach(free); const raw = new Uint8Array(W * H * 4); raw.set(bake.rays); rays = texture(W, H, 'rgba8', { data: raw, nearest: true }); rad = target([texture(W, H, 'rgba16f', { nearest: true })]); sh = [0, 1].map(() => target([0, 1, 2].map(() => texture((m.nx + 2) * 6, m.nz, 'rgba16f')))); },
    get meta() { return m; }, get tex() { const t = sh[cur].tex; return { uSHr: t[0], uSHg: t[1], uSHb: t[2] }; },
    /** common: uniforms shared by all lit programs. full: relight everything now. scale: change of pre-exposure since last time. */
    update(common, extra, all) { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const sl = all ? -1 : f++ & 3;
      bind(rad); if (!all) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, ((f & 1) * H) >> 1, W, (H + 1) >> 1); } pR.use({ ...common, ...this.tex, uN: [m.nx, m.nz], uRays: rays, uTrans: sky.trans, uView: sky.view, uCloudA: sky.a, uCloudB: sky.b, uCloudMix: sky.mix, ...extra }); full(); gl.disable(gl.SCISSOR_TEST);
      bind(sh[1 - cur]); pG.use({ uN: [m.nx, m.nz], uRad: rad.tex[0], uRays: rays, uOr: sh[cur].tex[0], uOg: sh[cur].tex[1], uOb: sh[cur].tex[2], uKeep: all ? 0 : 0.55, uSlice: sl }); full(); cur = 1 - cur; },
  };
}
