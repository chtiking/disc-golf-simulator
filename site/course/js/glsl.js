// Shared GLSL. Radiance is in scene units: the sun above the atmosphere gives an irradiance of 10,
// then everything is multiplied by a pre-exposure so moonlight and noon both fit half floats.
export const FRAME = `
layout(std140) uniform Frame {
  mat4 uVP, uIVP, uPVP; mat4 uSh[3];
  vec4 uCam, uSunD, uSunC, uWind, uWave[4], uWx, uSea, uFog, uCloud, uSplit, uL0P, uL0C, uL1P, uL1C, uL2P, uL2C, uPG, uPG2, uRes, uGlow, uBox;
};
// uCam xyz + time | uSunD direction of the key light (sun or moon) | uSunC irradiance, w cloud shadow strength
// uSplit reach of the three shadow maps, layer of the far one | uWind direction xz, speed, gust | uWave k, amplitude, phase, skew | uWx wet, puddle, snow (m), rain | uSea leaves on, autumn, fresh green, frost
// uRes size of the drawn picture, z sharper textures because frames add up | uFog density, height falloff, mist noise, night 0..1 | uCloud offset xy, cover, softness | uPG probe grid x0 z0 step nx | uPG2 nz, levels, sky ambient scale, frame
#define T uCam.w
#define PI 3.14159265
float h11(float n){ return fract(sin(n) * 43758.5453); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.5 + vn(p*2.03+7.1)*.27 + vn(p*4.1+3.7)*.15 + vn(p*8.3+1.3)*.08; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056,.00583715)))); }
/** Noise that differs from frame to frame: the picture is the sum of many, so it averages out. */
float noi(vec2 p){ return ign(p + 5.588238 * mod(uPG2.w, 64.)); }
/** True for infinite or invalid numbers. Reads the bits, because fast shader maths may assume they never happen. */
bool bad(vec3 c){ uvec3 b = floatBitsToUint(c) & 0x7f800000u; return b.x == 0x7f800000u || b.y == 0x7f800000u || b.z == 0x7f800000u; }
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
vec3 octD(vec2 e){ e = e*2.-1.; vec3 n = vec3(e.x, 1.-abs(e.x)-abs(e.y), e.y); if (n.y < 0.) n.xz = (1.-abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.); return normalize(n); }
/** Gust speed at a place: the same travelling waves that push the disc. */
float gust(vec2 w){ vec2 d = uWind.xy; float lx = dot(w, d), lz = -w.x*d.y + w.y*d.x, a = 0.; for (int i = 0; i < 4; i++){ vec4 q = uWave[i]; a += q.y * sin(q.x * (lx + q.w*lz - uWind.z*.8*T) + q.z); } return max(0., uWind.z * (1. + .24 * uWind.w * a)); }
`;
export const SKYFN = `
uniform sampler2D uTrans, uView, uCloudA, uCloudB; uniform float uCloudMix;
const float RG = 6360., RT = 6460.;
vec2 transUV(float h, float mu){ return vec2(.5 + .5 * sign(mu) * sqrt(abs(mu)), sqrt(clamp(h / 100., 0., 1.))); }
vec2 viewUV(vec3 d, vec3 s){ float el = asin(clamp(d.y, -1., 1.)); float v = .5 + .5 * sign(el) * sqrt(abs(el) / (PI*.5)); vec2 a = normalize(d.xz + 1e-6), b = normalize(s.xz + 1e-6); float c = acos(clamp(dot(a, b), -1., 1.)) / PI; return vec2(sqrt(c), v); }
vec2 cloudUV(vec3 d){ float r = sqrt(max(0., 1. - max(d.y, 0.))); return normalize(d.xz + 1e-6) * r * .5 * .985 + .5; }
vec4 cloudAt(vec3 d){ vec2 u = cloudUV(d); return mix(textureLod(uCloudA, u, 0.), textureLod(uCloudB, u, 0.), uCloudMix); }
/** Clear air plus clouds. sun.w > .5 also draws the disc. */
vec3 skyRad(vec3 d, vec3 s, bool clouds){
  vec3 c = textureLod(uView, viewUV(d, s), 0.).rgb;
  float cityA = exp(-max(d.y, 0.) * 5.) * (.55 + .45 * max(0., dot(normalize(d.xz + 1e-6), normalize(vec2(.55, -.83))))); c += uGlow.rgb * (.25 + 2.2 * cityA);   // Copenhagen lies to the north-east
  if (clouds) { vec4 k = cloudAt(d); float f = smoothstep(-.01, .07, d.y); c = mix(c, c * k.a + k.rgb, f); }
  return c; }
`;
export const CLOUDFN = `
uniform sampler2D uCov; uniform sampler3D uNoise;
/** 0..1 column density of cloud over a point in km. The sky dome and the shadows on the grass both use this. */
float column(vec2 km){ vec2 p = (km + uCloud.xy) / 14.; float n = textureLod(uCov, p, 0.).r * .62 + textureLod(uCov, p * 3.7 + .3, 0.).r * .38; float c = uCloud.z; float e = mix(.86, .12, c); return clamp((n - e) / mix(.16, .55, uCloud.w), 0., 1.); }
`;
export const LIGHT = `
uniform sampler2DArrayShadow uShadow; uniform sampler2D uSHr, uSHg, uSHb, uSkySH, uEnv; ` + CLOUDFN + `
const vec2 PD[8] = vec2[8](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893));
float cloudShade(vec3 P){ if (uSunD.y < .02) return 1. - .85 * smoothstep(.35, .9, uCloud.z); vec2 km = (P.xz + uSunD.xz / uSunD.y * 1500.) * .001; return mix(1., exp(-column(km) * 5.), uSunC.w); }
/** The far shadows are drawn into two layers in turn. */
float layer(int c){ return c == 2 ? uSplit.w : float(c); }
float shadowTap(vec3 P, int c, float bias){ vec4 q = uSh[c] * vec4(P, 1.); vec3 s = q.xyz * .5 + .5; if (any(lessThan(s, vec3(0.))) || any(greaterThan(s, vec3(1.)))) return 1.; return texture(uShadow, vec4(s.xy, layer(c), s.z - bias)); }

#ifndef TAPS
#define TAPS 8
#endif
float sunVis(vec3 P, vec3 N, vec2 fc){
  float d = distance(P, uCam.xyz); int c = d < uSplit.x ? 0 : d < uSplit.y ? 1 : 2; if (d > uSplit.z) return .55;
  float tx = c == 0 ? uSplit.x : c == 1 ? uSplit.y : uSplit.z; tx = tx * 2. / float(textureSize(uShadow, 0).x); P += N * tx * (1.4 + float(c) * .4); vec4 q = uSh[c] * vec4(P, 1.); vec3 s = q.xyz * .5 + .5; if (any(lessThan(s, vec3(0.))) || any(greaterThan(s, vec3(1.)))) return 1.;
  float a = noi(fc) * 6.283, r = (c == 0 ? 2.6 : 1.7) / float(textureSize(uShadow, 0).x); mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)); float v = 0.; for (int i = 0; i < TAPS; i++) v += texture(uShadow, vec4(s.xy + m * PD[i] * r, layer(c), s.z - .0004)); v /= float(TAPS);
  if (c < 2) { float e = c == 0 ? uSplit.x : uSplit.y, k = smoothstep(e * .85, e, d); if (k > 0.) v = mix(v, shadowTap(P + N * .1, c + 1, .0006), k); } return v; }
struct SH { vec4 r, g, b; };
SH skySH(){ return SH(texelFetch(uSkySH, ivec2(0,0), 0), texelFetch(uSkySH, ivec2(1,0), 0), texelFetch(uSkySH, ivec2(2,0), 0)); }
const float LV[6] = float[6](.35, 1.6, 3.6, 6.5, 10.5, 16.);
/** Bounced and sky light arriving at a point, from the relit probes. Beyond the baked area the outermost probes fade into plain sky, dimmed to what they see of it. */
SH probe(vec3 P, vec3 N, float gy){
  vec2 g = (P.xz + N.xz * .35 - uPG.xy) / uPG.z; vec2 n = vec2(uPG.w, uPG2.x); vec2 e = min(g, n - 1. - g); float in_ = smoothstep(-12., 1., min(e.x, e.y)); SH s = skySH(); float o = uPG2.z; s.r *= o; s.g *= o; s.b *= o; if (in_ <= 0.) return s;
  g = clamp(g, vec2(0.), n - 1.); float h = P.y - gy + N.y * .2; int l = h < LV[1] ? 0 : h < LV[2] ? 1 : h < LV[3] ? 2 : h < LV[4] ? 3 : 4; float f = clamp((h - LV[l]) / (LV[l+1] - LV[l]), 0., 1.);
  vec2 sz = vec2((uPG.w + 2.) * 6., uPG2.x), a = (vec2(float(l) * (uPG.w + 2.) + 1.5, .5) + g) / sz, b = a + vec2((uPG.w + 2.) / sz.x, 0.);
  SH q = SH(mix(textureLod(uSHr, a, 0.), textureLod(uSHr, b, 0.), f), mix(textureLod(uSHg, a, 0.), textureLod(uSHg, b, 0.), f), mix(textureLod(uSHb, a, 0.), textureLod(uSHb, b, 0.), f));
  return SH(mix(s.r, q.r, in_), mix(s.g, q.g, in_), mix(s.b, q.b, in_)); }
vec3 irr(SH s, vec3 n){ vec4 v = vec4(.886227, 1.023328 * n); return max(vec3(dot(s.r, v), dot(s.g, v), dot(s.b, v)), vec3(s.r.x, s.g.x, s.b.x) * .12); }
vec3 envAt(vec3 d, float rough){ vec2 u = vec2(atan(d.z, d.x) / 6.28318 + .5, acos(clamp(d.y, -1., 1.)) / PI); return textureLod(uEnv, u, rough * 5.).rgb; }
float ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2-1.)+1.; return a2 / (PI*d*d + 1e-5); }
vec3 aside = vec3(0.); // where the sun is tested from: what the player holds is not shaded by the player
struct Surf { vec3 P, N, alb, trans; float rough, f0, ao, gy, sun; };
vec3 lamp(vec4 p, vec4 c, Surf s, vec3 V){ vec3 l = p.xyz - s.P; float d2 = dot(l, l); if (c.a <= 0. || d2 > p.w * p.w) return vec3(0.); float d = sqrt(d2), w = 1. - d2 / (p.w*p.w); l /= d; float nl = dot(s.N, l); vec3 H = normalize(l + V); return c.rgb * w * w / (d2 + .004) * (s.alb * max(nl, 0.) / PI + s.trans * max(-nl, 0.) / PI + s.f0 * ggx(max(dot(s.N, H), 0.), max(.08, s.rough*s.rough)) * .25 * step(0., nl)); }
vec3 lamp1(vec4 p, vec4 c, vec3 P){ float d2 = dot(p.xyz-P, p.xyz-P); return d2 > p.w*p.w ? vec3(0.) : c.rgb*(1.-d2/(p.w*p.w))/(d2+.02); }
vec3 lamp3(vec3 P){ return lamp1(uL0P,uL0C,P)+lamp1(uL1P,uL1C,P)+lamp1(uL2P,uL2C,P); }
vec3 shade(Surf s, vec2 fc){
  vec3 V = normalize(uCam.xyz - s.P), L = uSunD.xyz; float nl = dot(s.N, L), vis = 0.; if (nl > 0. || lum(s.trans) > 0.) vis = sunVis(s.P + aside, nl > 0. ? s.N : -s.N, fc) * cloudShade(s.P) * s.sun;
  vec3 H = normalize(L + V); float a = max(.05, s.rough * s.rough), vh = max(dot(V, H), 0.), F = s.f0 + (1. - s.f0) * pow(max(1. - vh, 0.), 5.); float thin = step(1e-5, lum(s.trans)), nv = max(mix(dot(s.N, V), .45 + .55 * abs(dot(s.N, V)), thin), .05), k = a * .5 + .05;
  float spec = ggx(max(dot(s.N, H), 0.), a) * F * .25 / mix(max(nl, .02) * nv, 1., k) * max(nl, 0.);
  vec3 c = uSunC.rgb * vis * (s.alb / PI * max(nl, 0.) + min(spec, 40.) + s.trans / PI * (max(-nl, 0.) * .85 + .9 * pow(max(dot(-V, L), 0.), 6.)));
  SH q = probe(s.P, s.N, s.gy); vec3 E = irr(q, s.N), Eb = irr(q, -s.N); c += (s.alb * E + s.trans * Eb) / PI * s.ao;

#ifndef LITE
  float Fe = s.f0 + (max(1. - s.rough, s.f0) - s.f0) * pow(max(1. - nv, 0.), 5.); vec3 R = reflect(-V, s.N); float occ = clamp(lum(irr(q, R)) / (lum(irr(skySH(), R)) + 1e-9), 0., 1.); c += envAt(R, s.rough) * Fe * occ * s.ao * (1. - .45 * thin);

#else
  c += (s.f0 > .6 ? irr(q, reflect(-V, s.N)) * .5 : vec3(q.r.x, q.g.x, q.b.x) * .28) * (s.f0 + .10 * (1. - s.rough) * pow(max(1. - nv, 0.), 4.)) * s.ao;
#endif
  c += lamp(uL0P, uL0C, s, V) + lamp(uL1P, uL1C, s, V) + lamp(uL2P, uL2C, s, V); return c; }
/** Water film: darker, smoother. */
void wetten(inout Surf s, float w, float porous){ s.alb *= mix(1., mix(.72, .42, porous), w); s.trans *= mix(1., .85, w); s.rough = mix(s.rough, .16, w * .82); s.f0 = mix(s.f0, .035, w); }
void snowOn(inout Surf s, float k, vec2 w){ vec3 a = vec3(.80,.84,.89) * (.95 + .08 * vn(w * 9.)); s.alb = mix(s.alb, a, k); s.trans = mix(s.trans, vec3(.05), k); s.rough = mix(s.rough, .72, k); s.f0 = mix(s.f0, .03, k); }
`;
