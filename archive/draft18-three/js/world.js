// The 3D park: sky, sun, terrain, grass, water, course furniture. Everything visual that is not a disc in play.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Water } from 'three/addons/objects/Water.js';
import { GRID, heights, ground, shelter, shore, holes, mandos, ponds, gravel, asphalt, roads, trees, along, rng, noise, TEES, WATER_Y, X, Z } from './course.js';
import { MAP } from './mapdata.js';
import { BASKET } from './sim.js';
import { buildForest } from './forest.js';

export const TEE_COLOR = { white: '#f4f4ef', yellow: '#f7d420', red: '#e2231a' };
export const TIMES = {
  morning: { alt: 24, az: 118, sun: 0xffd9a8, power: 3.0, sky: 0x9dbbe0, earth: 0x57603a, amb: 2.1, zen: [0.16, 0.34, 0.68], hor: [0.93, 0.83, 0.72], exp: 1.22 },
  midday: { alt: 47, az: 160, sun: 0xfff3df, power: 3.7, sky: 0xa9c8f2, earth: 0x5a6a3a, amb: 1.9, zen: [0.10, 0.28, 0.66], hor: [0.66, 0.80, 0.94], exp: 1.12 },
  evening: { alt: 17, az: 255, sun: 0xffb06a, power: 3.1, sky: 0x8ea4cf, earth: 0x5a5236, amb: 2.3, zen: [0.13, 0.24, 0.52], hor: [1.0, 0.70, 0.45], exp: 1.3 },
};

const loadTex = async (base, onStep) => {
  const L = new THREE.TextureLoader(), out = {}, names = ['oak_bark', 'ash_bark', 'birch_bark', 'oak_bark_n', 'ash_bark_n', 'birch_bark_n', 'grass', 'grass_n', 'gravel', 'asphalt', 'litter', 'water_n'].map((n) => [n, n + '.jpg']).concat(['oak_leaf', 'ash_leaf', 'birch_leaf'].map((n) => [n, n + '.png']));
  await Promise.all(names.map(async ([n, f]) => { const t = await L.loadAsync(base + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (!/_n$/.test(n)) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; out[n] = t; onStep(1 / names.length); }));
  return out;
};
const tick = () => new Promise((r) => setTimeout(r, 0));

export async function buildWorld(canvas, opts, progress) {
  const low = opts.quality === 'low', renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.08, 2600); camera.layers.enable(1);
  const uniforms = { uT: { value: 0 }, uWind: { value: new THREE.Vector2(2, 1) }, uBack: { value: new THREE.Color(1, 1, 1) } };
  let done = 0; const tex = await loadTex('tex/', (k) => { done += k * 0.45; progress(done, 'Loading textures'); });

  // --- Light and sky -------------------------------------------------------------------------
  const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 1), sunDir = new THREE.Vector3(); scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.FogExp2(0xffffff, 0.0017);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 2048 : 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12; sun.shadow.radius = 2.2;
  const c = sun.shadow.camera; c.left = -270; c.right = 270; c.top = 270; c.bottom = -270; c.near = 50; c.far = 1100; sun.shadow.autoUpdate = false;
  const skyU = { uSun: { value: sunDir }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uT: uniforms.uT, uCloud: { value: 0.45 }, uDrift: uniforms.uWind };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 40, 24), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun,uZen,uHor,uSunC; uniform float uT,uCloud; uniform vec2 uDrift;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.1; a*=.5; } return s; }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); float mu=max(dot(d,uSun),0.);
        vec3 c=mix(uHor,uZen,1.-exp(-y*3.6)); c+=uSunC*(pow(mu,8.)*.10+pow(mu,90.)*.35)*(1.-uCloud*.5);
        c+=uSunC*smoothstep(.99955,.9998,mu)*14.*(1.-uCloud*.6);
        if(d.y>.015){ vec2 p=d.xz/(d.y+.12)*1.15+uDrift*uT*.0016; float f=fbm(p+fbm(p*.6)*.6); float k=smoothstep(.66-uCloud*.36,.92-uCloud*.22,f);
          float lit=smoothstep(.0,.35,f-fbm(p+uSun.xz*.09+.013)+.13); vec3 cc=mix(mix(uHor,uZen,.45)*.78,vec3(1.)*.45+uSunC*.62,lit); cc+=uSunC*pow(mu,14.)*.3*(1.-k);
          c=mix(c,cc,k*smoothstep(.015,.16,d.y)*.93); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer), env = { value: null };

  // --- Ground --------------------------------------------------------------------------------
  progress(0.47, 'Laying out the course'); await tick();
  const ctrl = paintControl(low ? 1024 : 2048); const hTex = new THREE.DataTexture(heights, GRID.w, GRID.h, THREE.RedFormat, THREE.FloatType); hTex.needsUpdate = true;
  const gx = GRID.w - 1, gz = GRID.h - 1, gu = { uCtrl: { value: ctrl }, uGrass: { value: tex.grass }, uGravel: { value: tex.gravel }, uAsphalt: { value: tex.asphalt }, uLitter: { value: tex.litter }, uGN: { value: tex.grass_n }, uBox: { value: new THREE.Vector4(GRID.x0, GRID.z0, gx, gz) } };
  const gmat = new THREE.MeshLambertMaterial();
  gmat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, gu);
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = `varying vec3 vW; uniform sampler2D uCtrl,uGrass,uGravel,uAsphalt,uLitter,uGN; uniform vec4 uBox;
      float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 w = vW.xz; vec4 k = texture2D(uCtrl, (w - uBox.xy) / uBox.zw); if (w.x < uBox.x || w.y < uBox.y || w.x > uBox.x + uBox.z || w.y > uBox.y + uBox.w) k = vec4(0., 0., .15, .6);
        float dist = length(vViewPosition), fa = smoothstep(6., 45., dist);
        vec3 g1 = texture2D(uGrass, w * .42).rgb, g2 = texture2D(uGrass, mat2(.8,.6,-.6,.8) * w * .11).rgb; vec3 g = mix(g1, sqrt(g1 * g2) , .5 + .35 * fa);
        float m = vn(w * .035) * .6 + vn(w * .13) * .4, m2 = vn(w * .5 + 9.);
        g = mix(vec3(dot(g, vec3(.3,.6,.1))), g, .80) * 1.12; g *= mix(vec3(.80,.86,.74), vec3(1.16,1.06,.90), smoothstep(.25,.8,m)); g = mix(g, g * vec3(1.28,1.10,.80), smoothstep(.62,.9, m * .7 + m2 * .3) * k.a * .7);
        g = mix(g * vec3(.70,.78,.66), g, k.a);
        float e = (m2 - .5) * .5; vec3 li = texture2D(uLitter, w * .5).rgb * 1.15; g = mix(g, li, smoothstep(.35, .85, k.b + e * .6) * .82);
        vec3 gr = texture2D(uGravel, w * .55).rgb * mix(.82, 1.06, m2); g = mix(g, gr, smoothstep(.36, .62, k.r + e * .35));
        vec3 as = texture2D(uAsphalt, w * .7).rgb * .72 * mix(.85, 1.08, m); g = mix(g, as, smoothstep(.40, .56, k.g + e * .12));
        float shoreD = smoothstep(${(WATER_Y + 0.32).toFixed(2)}, ${(WATER_Y - 0.02).toFixed(2)}, vW.y); g = mix(g, vec3(.075,.062,.040), shoreD * .85);
        diffuseColor.rgb = g;`)
      .replace('#include <normal_fragment_maps>', `
        { vec3 nt = texture2D(uGN, vW.xz * .42).xyz * 2. - 1.; float st = .55 * (1. - smoothstep(4., 40., length(vViewPosition))); vec3 nw = normalize(inverseTransformDirection(normal, viewMatrix) + vec3(nt.x, 0., -nt.y) * st); normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); }`);
  };
  buildTerrain(scene, gmat);

  // --- Trees -----------------------------------------------------------------------------------
  progress(0.56, 'Growing 612 trees'); await tick();
  const forest = buildForest(renderer, scene, tex, uniforms); forest.quality = low ? 0.62 : 1;
  progress(0.72, 'Mowing the fairways'); await tick();
  const grass = buildGrass(scene, uniforms, gu, hTex, opts.quality); buildReeds(scene, uniforms);

  // --- Water ------------------------------------------------------------------------------------
  const shapes = ponds.map((p) => { const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length; return new THREE.Shape(p.map(([x, z]) => { const d = Math.hypot(x - cx, z - cz); const k = 1 + 1.6 / d; return new THREE.Vector2(cx + (x - cx) * k, -(cz + (z - cz) * k)); })); });
  let water; const wgeo = new THREE.ShapeGeometry(shapes, 1);
  if (low) { water = new THREE.Mesh(wgeo, new THREE.MeshStandardMaterial({ color: 0x1b2b22, roughness: 0.08, metalness: 0.1, normalMap: tex.water_n, normalScale: new THREE.Vector2(0.15, 0.15) })); const p = wgeo.attributes.position, uv = wgeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 6, p.getY(i) / 6); }
  else {
    water = new Water(wgeo, { textureWidth: 768, textureHeight: 768, waterNormals: tex.water_n, sunDirection: sunDir, sunColor: 0xffffff, waterColor: 0x101a10, distortionScale: 0.55, fog: true, alpha: 0.96 });
    water.material.uniforms.size.value = 7; water.material.transparent = true;
  }
  water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y; scene.add(water);

  // --- Course furniture --------------------------------------------------------------------------
  progress(0.8, 'Hanging the chains'); await tick();
  const chainHit = { value: new THREE.Vector4(0, 0, 0, 0) }, props = buildProps(scene, env, uniforms, chainHit);

  const world = {
    renderer, scene, camera, sunDir, env, uniforms, chainHit, forest, water, props,
    time: 'midday',
    /** Sky, sun and shadows for a time of day; cloud 0..1. */
    async setLight(name, cloud = 0.4) {
      const T = TIMES[name]; this.time = name; const a = T.alt * Math.PI / 180, z = T.az * Math.PI / 180, dim = 1 - 0.55 * Math.max(0, cloud - 0.45) / 0.55;
      sunDir.set(Math.cos(a) * Math.cos(z), Math.sin(a), Math.cos(a) * Math.sin(z)); sun.position.copy(sunDir).multiplyScalar(500); sun.color.set(T.sun); sun.intensity = T.power * dim;
      hemi.color.set(T.sky); hemi.groundColor.set(T.earth); hemi.intensity = T.amb * (1 + (1 - dim) * 0.5);
      const grey = Math.max(0, cloud - 0.55) * 1.5; skyU.uZen.value.setRGB(...T.zen).lerp(new THREE.Color(0.36, 0.41, 0.47), grey); skyU.uHor.value.setRGB(...T.hor).lerp(new THREE.Color(0.66, 0.70, 0.74), grey); skyU.uSunC.value.set(T.sun).multiplyScalar(dim); skyU.uCloud.value = cloud;
      scene.fog.color.copy(skyU.uHor.value).lerp(skyU.uZen.value, 0.05); renderer.toneMappingExposure = T.exp; uniforms.uBack.value.set(T.sun).multiplyScalar(T.power * dim * 0.30);
      if (water.material.uniforms) { water.material.uniforms.sunColor.value.set(T.sun).multiplyScalar(dim); water.material.uniforms.sunDirection.value.copy(sunDir); }
      const s = new THREE.Scene(), old = sky.parent; s.add(sky); env.value?.dispose?.(); env.value = pmrem.fromScene(s, 0, 1, 3000).texture; old.add(sky);
      props.metal.envMap = props.chain.envMap = env.value; if (low) water.material.envMap = env.value; for (const m of world.envUsers) m.envMap = env.value;
      // One shadow render of the whole park; sun and trees stand still, so it is reused every frame.
      scene.add(forest.casters); sun.shadow.needsUpdate = true; const rt = new THREE.WebGLRenderTarget(8, 8); water.visible = false; renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); rt.dispose(); scene.remove(forest.casters); water.visible = true;
    },
    envUsers: new Set(),
    frame(t, windVec) {
      uniforms.uT.value = t; uniforms.uWind.value.copy(windVec); if (water.material.uniforms) water.material.uniforms.time.value = t * (0.25 + 0.05 * windVec.length());
      camera.updateMatrixWorld(); sky.position.copy(camera.position); forest.update(camera); grass.update(camera); renderer.render(scene, camera);
    },
    rattle(x, z, v, t) { chainHit.value.set(x, z, Math.min(1, v / 14), t); },
  };
  return world;
}

/** What covers the ground: R gravel, G asphalt, B leaf litter, A mown short. */
function paintControl(n) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(n / (GRID.w - 1), n / (GRID.h - 1)); g.translate(-GRID.x0, -GRID.z0); g.lineCap = g.lineJoin = 'round'; return g; };
  const a = mk(), b = mk(), stroke = (g, l, w, s) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); l.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); };
  a.fillStyle = '#000'; a.fillRect(-999, -999, 1999, 1999); a.globalCompositeOperation = 'lighter';
  for (const t of trees) if (t.kind !== 'bush') { const r = t.r * 1.05, f = a.createRadialGradient(t.x, t.z, 0, t.x, t.z, r); f.addColorStop(0, 'rgba(0,0,255,.75)'); f.addColorStop(0.45, 'rgba(0,0,255,.42)'); f.addColorStop(1, 'rgba(0,0,255,0)'); a.fillStyle = f; a.beginPath(); a.arc(t.x, t.z, r, 0, 7); a.fill(); }
  a.globalCompositeOperation = 'multiply'; for (const h of holes) for (const t in TEES) stroke(a, h.route[t], 5, 'rgb(255,255,150)');
  a.globalCompositeOperation = 'lighter'; const soft = (l, w, s) => { stroke(a, l, w + 0.9, s.replace('255', '120')); stroke(a, l, w - 0.2, s.replace('255', '150')); };
  for (const h of holes) for (const t in TEES) { const [x, z] = h.tee[t], r = h.route[t][1], d = Math.hypot(r[0] - x, r[1] - z), u = [(r[0] - x) / d, (r[1] - z) / d]; a.lineCap = 'butt'; stroke(a, [[x + u[0] * 0.5, z + u[1] * 0.5], [x - u[0] * 2.7, z - u[1] * 2.7]], 1.6, 'rgb(150,0,0)'); a.lineCap = 'round'; }
  gravel.forEach((l) => soft(l, 2.1, 'rgb(255,0,0)')); asphalt.forEach((l) => soft(l, 2.5, 'rgb(0,255,0)')); roads.forEach((l) => soft(l, 5.8, 'rgb(0,255,0)'));
  b.fillStyle = '#b4b4b4'; b.fillRect(-999, -999, 1999, 1999);
  for (const t of trees) if (shelter(t.x, t.z) > 0.42) { b.fillStyle = 'rgba(20,20,20,.55)'; b.beginPath(); b.arc(t.x, t.z, t.r * 1.15, 0, 7); b.fill(); }
  b.filter = 'blur(3px)'; for (const h of holes) { for (const t in TEES) stroke(b, h.route[t], 9, '#fff'); b.fillStyle = '#fff'; b.beginPath(); b.arc(...h.basket, 8, 0, 7); b.fill(); }
  const p = a.getImageData(0, 0, n, n).data, q = b.getImageData(0, 0, n, n).data; for (let i = 0; i < p.length; i += 4) p[i + 3] = q[i];
  const t = new THREE.DataTexture(new Uint8Array(p.buffer), n, n); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

function buildTerrain(scene, mat) {
  const N = 33, w = GRID.w, h = GRID.h;
  for (let cj = 0; cj < h - 1; cj += N) for (let ci = 0; ci < w - 1; ci += N) {
    const a = Math.min(N, w - 1 - ci), b = Math.min(N, h - 1 - cj), pos = new Float32Array((a + 1) * (b + 1) * 3), nor = new Float32Array(pos.length), idx = []; let k = 0;
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) {
      const x = GRID.x0 + ci + i, z = GRID.z0 + cj + j; pos[k] = x; pos[k + 1] = heights[(cj + j) * w + ci + i]; pos[k + 2] = z;
      const dx = ground(x - 1, z) - ground(x + 1, z), dz = ground(x, z - 1) - ground(x, z + 1), l = Math.hypot(dx, 2, dz); nor[k] = dx / l; nor[k + 1] = 2 / l; nor[k + 2] = dz / l; k += 3;
      if (i < a && j < b) { const p = j * (a + 1) + i, q = p + a + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
  }
  const far = new THREE.Mesh(new THREE.RingGeometry(200, 2400, 48, 1), mat); far.rotation.x = -Math.PI / 2; far.position.y = -1.6; scene.add(far);
}

/** Tufts of real blades that follow the camera. Heights and cover are read from the course textures. */
function buildGrass(scene, wind, gu, hTex, quality) {
  const N = { low: 9000, medium: 34000, high: 64000 }[quality] || 30000, R = quality === 'low' ? 12 : 21, g = new THREE.InstancedBufferGeometry(), pos = [], uv = [], idx = [], r = rng(5), blades = quality === 'high' ? 6 : 5;
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.28, d = 0.02 + r() * 0.1, cx = Math.cos(a * 3) * d, cz = Math.sin(a * 3) * d, w = 0.0042 + r() * 0.003, h = 0.65 + r() * 0.5, lean = 0.25 + r() * 0.7, o = pos.length / 3;
    for (let s = 0; s <= 2; s++) { const t = s / 2, ww = w * (1 - t * t * 0.97), bx = cx + Math.cos(a) * lean * t * t * 0.6, bz = cz + Math.sin(a) * lean * t * t * 0.6; pos.push(bx - Math.sin(a) * ww, h * t, bz + Math.cos(a) * ww, bx + Math.sin(a) * ww, h * t, bz - Math.cos(a) * ww); uv.push(b / blades, t, b / blades, t); if (s < 2) { const i = o + s * 2; idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); } }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
  const off = new Float32Array(N * 4); for (let i = 0; i < N; i++) { off[i * 4] = r(); off[i * 4 + 1] = r(); off[i * 4 + 2] = r(); off[i * 4 + 3] = r(); } g.setAttribute('aO', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = N;
  const U = { uCam: { value: new THREE.Vector3() }, uH: { value: hTex }, uR: { value: R } }, m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, gu, wind);
    s.vertexShader = `attribute vec4 aO; uniform vec3 uCam; uniform sampler2D uH, uCtrl; uniform vec4 uBox; uniform float uR, uT; uniform vec2 uWind; varying float vH; varying vec3 vTint;
      float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
      float hgt(vec2 w){ vec2 p = clamp(w - uBox.xy, vec2(0.), uBox.zw - .001); ivec2 i = ivec2(p); vec2 f = fract(p); return mix(mix(texelFetch(uH,i,0).r, texelFetch(uH,i+ivec2(1,0),0).r, f.x), mix(texelFetch(uH,i+ivec2(0,1),0).r, texelFetch(uH,i+ivec2(1,1),0).r, f.x), f.y); }\n` + s.vertexShader
      .replace('#include <begin_vertex>', `
        vec2 cell = aO.xy * 2. * uR, w = cell + floor((uCam.xz - cell) / (2. * uR) + .5) * 2. * uR; vec4 k = texture2D(uCtrl, (w - uBox.xy) / uBox.zw); float d = distance(w, uCam.xz);
        float mac = vn(w * .13), len = mix(.30, .085, smoothstep(.55, .9, k.a)) * mix(.65, 1.4, aO.z) * mix(.75, 1.25, mac);
        float keep = (1. - smoothstep(.30, .55, k.r)) * (1. - smoothstep(.25, .5, k.g)) * (1. - smoothstep(.55, .95, k.b + aO.w * .3) * .92) * (1. - smoothstep(uR * .62, uR, d + aO.w * uR * .25));
        float y0 = hgt(w); keep *= smoothstep(${(WATER_Y + 0.08).toFixed(2)}, ${(WATER_Y + 0.2).toFixed(2)}, y0);
        float a = aO.w * 6.2832, c = cos(a), n0 = sin(a); vec3 q = vec3(position.x * c - position.z * n0, position.y, position.x * n0 + position.z * c); float wide = mix(1., 2.6, smoothstep(4., uR, d));
        q.xz *= mix(wide, len / .12 + .35, smoothstep(0.02, .4, length(position.xz))); vH = position.y;
        float gust = .5 + .5 * sin(uT * 1.7 - dot(w, normalize(uWind + .001)) * .55 + mac * 4.) ; vec2 bend = uWind * (.012 + .022 * gust) * vH * vH + .02 * vH * sin(uT * 6. + aO.w * 40.) * min(1., length(uWind) * .2);
        vec3 transformed = vec3(w.x + q.x, y0 - .012 + q.y * len * step(.12, keep) * min(1., keep * 1.6), w.y + q.z); transformed.xz += bend * len * 5.;
        if (keep < .12) transformed = vec3(0., -50., 0.);
        vTint = mix(vec3(.074,.112,.028), vec3(.150,.170,.052), mac * .6 + aO.z * .4); if (aO.w > .93) vTint = vec3(.23,.20,.095); vTint *= mix(.78, 1.06, smoothstep(.5,.95,k.a));`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);');
    s.fragmentShader = 'varying float vH; varying vec3 vTint; uniform vec3 uBack;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = vTint * mix(.42, 1.55, smoothstep(0., 1., vH));')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse *= 1. + pow(max(0., dot(normalize(vViewPosition), -directionalLights[0].direction)), 3.) * 1.4 * vH;
        #endif`);
  };
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.layers.set(1); scene.add(o);
  return { update(cam) { const f = cam.getWorldDirection(U.uCam.value.clone()); U.uCam.value.set(cam.position.x + f.x * R * 0.55, cam.position.y, cam.position.z + f.z * R * 0.55); o.visible = cam.position.y - ground(cam.position.x, cam.position.z) < 14; } };
}

function buildReeds(scene, wind) {
  const r = rng(21), pts = [];
  ponds.forEach((p, k) => { for (let i = 0; i < p.length; i++) for (let j = 0; j < 9; j++) { const a = p[i], b = p[(i + 1) % p.length], t = r(), x = a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 1.6, z = a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 1.6; if (noise(x * 0.22 + k * 9, z * 0.22) > 0.5) pts.push([x, z]); } });
  const pos = [], idx = [], col = []; for (let b = 0; b < 7; b++) { const a = r() * 6.28, d = r() * 0.16, h = 0.7 + r() * 0.5, l = 0.08 + r() * 0.35, o = pos.length / 3; for (let s = 0; s <= 3; s++) { const t = s / 3, w = 0.011 * (1 - t * 0.92), x = Math.cos(a) * (d + l * t * t), z = Math.sin(a) * (d + l * t * t); pos.push(x - Math.sin(a) * w, h * t, z + Math.cos(a) * w, x + Math.sin(a) * w, h * t, z - Math.cos(a) * w); const c = 0.4 + 0.6 * t; col.push(0.17 * c, 0.23 * c, 0.07 * c, 0.17 * c, 0.23 * c, 0.07 * c); if (s < 3) { const i = o + s * 2; idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, wind); s.vertexShader = 'uniform float uT; uniform vec2 uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec3 w = (instanceMatrix * vec4(0.,0.,0.,1.)).xyz; transformed.xz += uWind * .02 * position.y * position.y * (1. + sin(uT * 1.9 + w.x * .8 + w.z)); }'); };
  const o = new THREE.InstancedMesh(g, m, pts.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  pts.forEach(([x, z], i) => o.setMatrixAt(i, M.compose(new THREE.Vector3(x, Math.max(ground(x, z), WATER_Y - 0.3) - 0.03, z), Q.setFromAxisAngle(Y, r() * 6.28), new THREE.Vector3(1, 0.9 + r() * 0.8, 1)))); o.receiveShadow = true; scene.add(o);
  // Stone rims drawn on the map around the ponds.
  const sg = new THREE.IcosahedronGeometry(1, 2), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(sp, i), k = 0.72 + 0.5 * noise(v.x * 1.7 + 5, v.y * 1.7 + v.z * 1.3 + 9); sp.setXYZ(i, v.x * k, v.y * k * 0.7, v.z * k); } sg.computeVertexNormals();
  const arcs = [[0, 0.62, 1.08], [1, 0.52, 1.02], [2, 0.82, 1.02], [3, 0.1, 0.24]], st = [];
  for (const [k, a, b] of arcs) { const p = ponds[k], n = p.length; for (let t = a; t < b; t += 0.0065) { const q = p[Math.floor(t * n) % n], u = p[(Math.floor(t * n) + 1) % n], f = (t * n) % 1; for (let j = 0; j < 2; j++) st.push([q[0] + (u[0] - q[0]) * f + (r() - 0.5) * 0.7, q[1] + (u[1] - q[1]) * f + (r() - 0.5) * 0.7, 0.16 + r() * 0.24]); } }
  const so = new THREE.InstancedMesh(sg, new THREE.MeshLambertMaterial({ color: 0x8d8a82 }), st.length), C = new THREE.Color(); st.forEach(([x, z, s], i) => { so.setMatrixAt(i, M.compose(new THREE.Vector3(x, Math.max(ground(x, z), WATER_Y - 0.1) + s * 0.2, z), Q.setFromAxisAngle(Y, r() * 6.28), new THREE.Vector3(s, s, s))); so.setColorAt(i, C.setScalar(0.65 + r() * 0.5)); }); so.receiveShadow = so.castShadow = true; scene.add(so);
}

function textPlane(w, h, px, draw) { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); draw(c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide })); }

function buildProps(scene, env, wind, chainHit) {
  const B = BASKET, cyl = (r0, r1, h, y, s = 14) => { const g = new THREE.CylinderGeometry(r0, r1, h, s, 1); g.translate(0, y, 0); return g; }, ring = (r, t, y) => { const g = new THREE.TorusGeometry(r, t, 6, 40); g.rotateX(Math.PI / 2); g.translate(0, y, 0); return g; };
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, metalness: 0.85, roughness: 0.42 }), yellow = new THREE.MeshStandardMaterial({ color: 0xf2c80f, roughness: 0.5 });
  const wires = [cyl(0.03, 0.03, 1.5, 0.75), ring(B.r, 0.008, B.rim), ring(B.r - 0.01, 0.006, B.tray + 0.1), ring(B.r - 0.03, 0.007, B.tray), ring(0.2, 0.005, B.tray), ring(0.1, 0.005, B.tray), ring(0.28, 0.007, B.chainTop + 0.01), ring(0.16, 0.005, B.chainTop + 0.01)];
  const bar = (a, b, r) => { const v = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, v.length(), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (r, y) => new THREE.Vector3(c * r, y, s * r); wires.push(bar(q(B.r - 0.03, B.tray), q(B.r, B.rim), 0.0035), bar(q(0.03, B.tray), q(B.r - 0.03, B.tray), 0.0035)); if (i % 4 === 0) wires.push(bar(q(0.03, B.chainTop + 0.02), q(0.29, B.chainTop + 0.02), 0.006)); }
  const band = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 40, 1, true); band.translate(0, 1.385, 0); const lid = cyl(0.3, 0.3, 0.006, 1.436, 40);
  yellow.side = THREE.DoubleSide;
  // Chains: crossed strips with a link texture.
  const cc = document.createElement('canvas'); cc.width = 32; cc.height = 128; const x = cc.getContext('2d'); for (let i = 0; i < 4; i++) { x.strokeStyle = '#e6e8ea'; x.lineWidth = 6; if (i % 2) { x.beginPath(); x.ellipse(16, i * 32 + 16, 8, 18, 0, 0, 7); x.stroke(); } else { x.fillStyle = '#c9ccd0'; x.fillRect(13, i * 32 - 3, 7, 38); } }
  const ct = new THREE.CanvasTexture(cc); ct.wrapT = THREE.RepeatWrapping; ct.colorSpace = THREE.SRGBColorSpace; ct.anisotropy = 8;
  const pos = [], uv = [], idx = []; const strand = (a, r0, r1, y1) => { for (let k = 0; k < 2; k++) { const o = pos.length / 3, tx = -Math.sin(a) * (1 - k) + Math.cos(a) * k, tz = Math.cos(a) * (1 - k) + Math.sin(a) * k; for (let s = 0; s <= 10; s++) { const t = s / 10, r = r0 + (r1 - r0) * (1 - (1 - t) ** 1.7), y = B.chainTop + (y1 - B.chainTop) * t, w = 0.0085; pos.push(Math.cos(a) * r - tx * w, y, Math.sin(a) * r - tz * w, Math.cos(a) * r + tx * w, y, Math.sin(a) * r + tz * w); uv.push(0, t * 7 + k * 0.25, 1, t * 7 + k * 0.25); if (s < 10) { const i = o + s * 2; idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); } } } };
  for (let i = 0; i < 16; i++) strand(i / 16 * Math.PI * 2, 0.275, 0.06, 0.72); for (let i = 0; i < 8; i++) strand((i + 0.5) / 8 * Math.PI * 2, 0.155, 0.045, 0.76);
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cg.setIndex(idx); cg.computeVertexNormals();
  const chain = new THREE.MeshStandardMaterial({ map: ct, alphaTest: 0.35, side: THREE.DoubleSide, metalness: 0.75, roughness: 0.35, color: 0xffffff });
  chain.onBeforeCompile = (s) => { s.uniforms.uT = wind.uT; s.uniforms.uHit = chainHit; s.uniforms.uWind = wind.uWind; s.vertexShader = 'uniform float uT; uniform vec4 uHit; uniform vec2 uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 w = (instanceMatrix * vec4(0.,0.,0.,1.)).xyz; float k = sin(clamp((1.32 - position.y) / .6, 0., 1.) * 3.1416), a = atan(position.z, position.x), e = uT - uHit.w; float h = step(distance(w.xz, uHit.xy), .5) * uHit.z * exp(-max(e, 0.) * 2.3);
        transformed.xz += k * (h * .11 * vec2(sin(e * 31. + a * 3.), cos(e * 27. + a * 5.)) + uWind * .0016 * sin(uT * 2. + a)); }`); };
  const all = (g, m, cast = true) => { const o = new THREE.InstancedMesh(g, m, holes.length), M = new THREE.Matrix4(); holes.forEach((h, i) => { M.makeTranslation(h.basket[0], ground(...h.basket), h.basket[1]); o.setMatrixAt(i, M); }); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; scene.add(o); };
  const plain = (l) => mergeGeometries(l.map((g) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; }));
  all(plain(wires), metal); all(plain([band, lid]), yellow); all(cg, chain);

  // Tee pads: turf mat in a wooden frame with a coloured post on each side.
  const turf = new THREE.MeshLambertMaterial({ color: 0x3c6b3a }), wood = new THREE.MeshLambertMaterial({ color: 0x7a5d3e }), signs = new THREE.Group(); scene.add(signs);
  for (const h of holes) for (const t in TEES) {
    const [x0, z0] = h.tee[t], r = h.route[t][1], a = Math.atan2(r[1] - z0, r[0] - x0), g = new THREE.Group(); g.position.set(x0, ground(x0, z0), z0); g.rotation.y = -a;
    if (t === 'yellow' && h.n === 2) { continue; }
    const mat = new THREE.Mesh(new THREE.BoxGeometry(3, 0.05, 1.5), turf); mat.position.set(-1.1, 0.015, 0); mat.receiveShadow = true; g.add(mat);
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.075, 0.07), wood); f.position.set(-1.1, 0.015, s * 0.78); f.receiveShadow = true; g.add(f); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 10), new THREE.MeshLambertMaterial({ color: TEE_COLOR[t] })); p.position.set(0.35, 0.22, s * 0.95); p.castShadow = true; g.add(p); }
    // Hole sign beside the tee, facing the thrower.
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 8), wood); post.position.set(0.6, 0.7, -1.75); post.castShadow = true; g.add(post);
    const s = textPlane(0.62, 0.62, 256, (c, w) => { c.fillStyle = '#17301f'; c.fillRect(0, 0, w, w); c.fillStyle = TEE_COLOR[t]; c.fillRect(0, w * 0.8, w, w * 0.2); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 ${w * 0.5}px "Barlow Condensed", sans-serif`; c.fillText(h.n, w * 0.5, w * 0.48); c.font = `600 ${w * 0.17}px "Barlow Condensed", sans-serif`; c.fillText(`Par ${h.par[t]}   ${h.m[t]} m`, w * 0.5, w * 0.7); });
    s.position.set(0.55, 1.3, -1.75); s.rotation.y = -Math.PI / 2 - 0.25; s.castShadow = true; g.add(s); signs.add(g);
  }
  // Mando arrows on their trees, turned towards the tee.
  for (const m of mandos) {
    const h = holes[m.hole - 1], line = h.route.white, a = along(line, m.p), i = a.i, d = [line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]], l = Math.hypot(...d), rightward = (-d[1] * m.dir[0] + d[0] * m.dir[1]) / l > 0;
    const p = textPlane(0.56, 0.56, 128, (c, w) => { c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.49, 0, 7); c.fill(); c.fillStyle = '#fff'; c.save(); c.translate(w / 2, w / 2); if (!rightward) c.scale(-1, 1); c.beginPath(); c.moveTo(-w * 0.34, -w * 0.1); c.lineTo(w * 0.04, -w * 0.1); c.lineTo(w * 0.04, -w * 0.27); c.lineTo(w * 0.36, 0); c.lineTo(w * 0.04, w * 0.27); c.lineTo(w * 0.04, w * 0.1); c.lineTo(-w * 0.34, w * 0.1); c.fill(); c.restore(); });
    p.material.transparent = true; p.material.side = THREE.FrontSide; p.material.emissive.set(0x552200); const tr = trees.reduce((q, t) => { const e = Math.hypot(t.x - m.p[0], t.z - m.p[1]); return e < q[0] ? [e, t] : q; }, [9, { tr: 0.2 }])[1], back = tr.tr + 0.06;
    p.position.set(m.p[0] - d[0] / l * back, ground(...m.p) + 2.3, m.p[1] - d[1] / l * back); p.rotation.y = Math.atan2(-d[0], -d[1]); scene.add(p);
  }
  // Drop zones.
  for (const h of holes) if (h.dz) { const p = textPlane(0.7, 0.45, 128, (c, w, k) => { c.fillStyle = '#17301f'; c.fillRect(0, 0, w, k); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 ${k * 0.8}px "Barlow Condensed", sans-serif`; c.fillText('DZ', w / 2, k * 0.78); }); const a = Math.atan2(h.basket[0] - h.dz[0], h.basket[1] - h.dz[1]); p.position.set(h.dz[0] - Math.cos(a) * 1.2, ground(...h.dz) + 0.5, h.dz[1] + Math.sin(a) * 1.2); p.rotation.y = a + Math.PI; scene.add(p); }
  // Benches from the map.
  for (const [px, py, a] of [[806, 390, 0], [758, 672, 0.1], [84, 724, 1.5], [418, 1377, 1.0]]) { const g = new THREE.Group(), x = X(px), z = Z(py); g.position.set(x, ground(x, z), z); g.rotation.y = a; for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.045, 0.12), wood); b.position.set(0, 0.45, -0.15 + i * 0.15); const q = new THREE.Mesh(b.geometry, wood); q.position.set(0, 0.6 + i * 0.14, -0.27 - i * 0.03); q.rotation.x = 1.35; g.add(b, q); } for (const s of [-0.7, 0.7]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.4), new THREE.MeshLambertMaterial({ color: 0x2c2f2e })); l.position.set(s, 0.02, -0.05); g.add(l); } g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); scene.add(g); }
  return { metal, chain };
}

/** A disc with the mold's real diameter, height, rim width and rim depth. */
export function discMesh(d, color, world) {
  const R = d.dia / 200, h = d.height / 100, w = Math.min(d.rim / 100, R * 0.3), rd = Math.min(d.rimDepth / 100, h - 0.002), V = (x, y) => new THREE.Vector2(x, y - h * 0.45);
  const p = [V(0.0001, h), V(R * 0.45, h * 0.995), V(R - w * 1.5, h * 0.965), V(R - w * 0.9, h * 0.88), V(R - w * 0.35, h * 0.66), V(R - w * 0.06, h * 0.46), V(R, h * 0.36), V(R - w * 0.08, h * 0.22), V(R - w * 0.45, h * 0.05), V(R - w * 0.8, 0), V(R - w, h * 0.03), V(R - w, rd * 0.85), V(R - w * 1.2, rd), V(R * 0.4, rd * 1.02), V(0.0001, rd * 1.02)];
  const g = new THREE.LatheGeometry(p.reverse(), 56), q = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, 0.5 + q.getX(i) / R / 2, 0.5 - q.getZ(i) / R / 2);
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512); x.fillStyle = 'rgba(20,24,30,.82)'; x.textAlign = 'center'; let s = 92; x.font = `italic 700 ${s}px "Barlow Condensed", sans-serif`; while (x.measureText(d.name).width > 300) x.font = `italic 700 ${(s -= 4)}px "Barlow Condensed", sans-serif`;
  x.fillText(d.name, 256, 256 + s * 0.3); x.font = '600 30px "Barlow Condensed", sans-serif'; x.fillText(`${d.speed}  ${d.glide}  ${d.turn}  ${d.fade}`, 256, 336); x.lineWidth = 7; x.strokeStyle = 'rgba(20,24,30,.6)'; x.beginPath(); x.arc(256, 256, 176, -2.6, -0.54); x.stroke(); x.beginPath(); x.arc(256, 256, 176, 0.6, 2.54); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshPhysicalMaterial({ map: t, color, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3, envMap: world.env.value, envMapIntensity: 0.6, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.07 }); world.envUsers.add(m);
  const o = new THREE.Mesh(g, m); o.userData.free = () => { world.envUsers.delete(m); t.dispose(); m.dispose(); g.dispose(); }; return o;
}
