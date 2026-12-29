// Trees at three levels of detail: full mesh, light mesh, and a billboard photographed from the mesh.
import * as THREE from 'three';
import { Tree } from './vendor/eztree/tree.js';
import { presets } from './vendor/eztree/presets.js';
import { trees, ground, GRID, X, Z, along, roads, rng, shore } from './course.js';
import { MAP } from './mapdata.js';

const KINDS = [
  { kind: 'oak', preset: 'oak_large', tex: 'oak', tint: 0xb9c98f }, { kind: 'oak', preset: 'oak_medium', tex: 'oak', tint: 0xa9bf86 },
  { kind: 'ash', preset: 'ash_large', tex: 'ash', tint: 0xb6c79a }, { kind: 'ash', preset: 'ash_medium', tex: 'ash', tint: 0xc3cf9b },
  { kind: 'birch', preset: 'aspen_large', tex: 'birch', tint: 0xdbe3b4 }, { kind: 'birch', preset: 'aspen_medium', tex: 'birch', tint: 0xd2dba6 },
  { kind: 'bush', preset: 'bush_1', tex: 'ash', tint: 0x9fb181 },
];
const VIEWS = 8, NEAR = 36, MID = 92;

export function buildForest(renderer, scene, tex, wind) {
  const group = new THREE.Group(), casters = new THREE.Group(); scene.add(group);
  const list = trees.map((t) => ({ ...t }));
  // Woods and gardens around the course, so it does not end at the map edge.
  const R = rng(77), W = MAP.w, H = MAP.h;
  for (let i = 0; i < 2100; i++) {
    const px = -520 + R() * (W + 1040), py = -520 + R() * (H + 1040);
    if (px > 0 && px < W - 40 && py > 60 && py < H - 30) continue;
    const x = X(px), z = Z(py); if (roads.some((l) => along(l, [x, z]).d < 7)) continue;
    const out = Math.max(-px, px - W, -py, py - H, 0); if (R() < 0.25 - out / 2600) continue;
    const r = 3.2 + R() * 4.5, k = R(), h = 8 + r * 1.5 + R() * 3;
    list.push({ x, z, y: ground(x, z) - h * (0.1 + 0.16 * R()), r, h, kind: k < 0.4 ? 'oak' : k < 0.8 ? 'ash' : 'birch', v: (R() * 97) | 0, far: true });
  }
  const kinds = KINDS.map((k, row) => makeKind(k, row, tex, wind));
  for (const t of list) { const c = kinds.filter((k) => k.kind === t.kind); t.k = c[t.v % c.length]; t.yaw = (t.v * 0.61803) % 1 * 6.2832; t.m = matrix(t); t.seen = -1; t.k.all.push(t); }
  const atlas = photograph(renderer, kinds), M = new THREE.Matrix4();
  for (const k of kinds) {
    const make = (g, m, n, shadow) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.receiveShadow = shadow; o.count = 0; group.add(o); return o; };
    const n = k.all.filter((t) => !t.far).length || 1;
    k.near = [make(k.full.branches, k.bark, Math.min(n, 60), true), make(k.full.leaves, k.leaf, Math.min(n, 60), true)];
    k.mid = [make(k.lite.branches, k.barkLite, n, true), make(k.lite.leaves, k.leafLite, n, true)];
    k.cast = [new THREE.InstancedMesh(k.lite.branches, k.barkLite, n), new THREE.InstancedMesh(k.lite.leaves, k.leafCast, n)];
    let i = 0; for (const t of k.all) if (!t.far) { k.cast.forEach((c) => c.setMatrixAt(i, t.m)); i++; }
    k.cast.forEach((c) => { c.castShadow = true; c.count = i; c.frustumCulled = false; casters.add(c); });
  }
  const cards = billboards(list.length, atlas, kinds, wind); group.add(cards);
  const pos = cards.geometry.attributes.aPos, dim = cards.geometry.attributes.aDim, F = new THREE.Frustum(), S = new THREE.Sphere(), P = new THREE.Matrix4();
  let reach = 1;

  return {
    casters, group,
    set quality(q) { reach = q; },
    update(cam) {
      F.setFromProjectionMatrix(P.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      for (const k of kinds) { k.n0 = 0; k.n1 = 0; } let c = 0; const near = NEAR * reach, mid = MID * reach;
      for (const t of list) {
        S.center.set(t.x, t.y + t.h / 2, t.z); S.radius = t.h * 0.6 + t.r; if (!F.intersectsSphere(S)) continue;
        const d = Math.hypot(t.x - cam.position.x, t.z - cam.position.z, (cam.position.y - t.y - t.h / 2) * 0.7), k = t.k;
        if (!t.far && d < near && k.n0 < k.near[0].instanceMatrix.count) { k.near[0].setMatrixAt(k.n0, t.m); k.near[1].setMatrixAt(k.n0++, t.m); }
        else if (!t.far && d < mid) { k.mid[0].setMatrixAt(k.n1, t.m); k.mid[1].setMatrixAt(k.n1++, t.m); }
        else { pos.setXYZW(c, t.x, t.y, t.z, t.yaw); dim.setXYZW(c++, t.r / k.R0 * k.Rm, t.h, k.row, (t.v % 13) / 13); }
      }
      for (const k of kinds) { for (const o of k.near) { o.count = k.n0; o.instanceMatrix.needsUpdate = true; } for (const o of k.mid) { o.count = k.n1; o.instanceMatrix.needsUpdate = true; } }
      cards.geometry.instanceCount = c; pos.needsUpdate = dim.needsUpdate = true;
    },
  };

  function matrix(t) { const s = t.r / t.k.R0, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.yaw); return new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y - 0.05, t.z), q, new THREE.Vector3(s, t.h / t.k.H0, s)); }
}

function makeKind(def, row, tex, wind) {
  const t = new Tree(); t.options.copy(structuredClone(presets[def.preset])); if (def.kind !== 'bush') { t.options.leaves.sizeVariance = 0.6; t.options.leaves.size *= 1.22; }
  t.generate();
  const full = t.createGeometry({}), lite = t.createGeometry({ sectionStride: 3, segmentFactor: 0.6, leafStride: 3, leafScale: 1.72, billboard: 'single' });
  const p = full.leaves.attributes.position, rs = []; let H0 = 0, Rm = 0;
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); rs.push(r); H0 = Math.max(H0, p.getY(i)); Rm = Math.max(Rm, r); }
  rs.sort((a, b) => a - b); const R0 = rs[(rs.length * 0.86) | 0]; let low = 1e9; for (let i = 0; i < p.count; i++) low = Math.min(low, p.getY(i)); low = Math.max(0, low);
  // Soft canopy light: normals point out of the crown, inner leaves are darker.
  for (const g of [full.leaves, lite.leaves]) {
    const q = g.attributes.position, n = g.attributes.normal, ao = new Float32Array(q.count * 3), v = new THREE.Vector3(), cy = low + (H0 - low) * 0.42;
    for (let i = 0; i < q.count; i++) {
      v.set(q.getX(i) / R0, (q.getY(i) - cy) / (H0 - cy), q.getZ(i) / R0); const d = v.length(); v.y += 0.18; v.normalize();
      n.setXYZ(i, v.x, v.y, v.z); const a = 0.34 + 0.66 * THREE.MathUtils.smoothstep(d, 0.25, 1.0) * (0.72 + 0.28 * THREE.MathUtils.smoothstep(v.y, -0.7, 0.5)); ao[i * 3] = ao[i * 3 + 1] = ao[i * 3 + 2] = a;
    }
    g.setAttribute('color', new THREE.BufferAttribute(ao, 3));
  }
  const bark = def.tex === 'birch' ? 'birch' : def.tex;
  const barkMat = (normal) => new THREE.MeshLambertMaterial({ map: tex[bark + '_bark'], normalMap: normal ? tex[bark + '_bark_n'] : null, color: def.tex === 'birch' ? 0xd8d6cf : 0xb9b0a2 });
  const leafMat = (o = {}) => {
    const m = new THREE.MeshLambertMaterial({ map: tex[def.tex + '_leaf'], color: def.tint, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42, ...o });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, wind);
      s.vertexShader = 'uniform float uT; uniform vec2 uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 w = (instanceMatrix * vec4(0.,0.,0.,1.)).xyz; float k = position.y / ${H0.toFixed(1)}; float a = length(uWind);
          float g = sin(uT * .9 + w.x * .06 + w.z * .05) + .5 * sin(uT * 2.1 + w.x * .2 + position.y * .05);
          float f = sin(uT * 5.3 + position.x * .9 + position.z * .7 + w.x) + sin(uT * 7.1 + position.y * 1.1);
          transformed.xz += ${(H0 * 0.0022).toFixed(4)} * a * k * k * (1.6 + g) * vec2(uWind.x, uWind.y) / max(a, .1) + f * ${(H0 * 0.0006).toFixed(5)} * min(a, 9.); }`);
      s.fragmentShader = 'uniform vec3 uBack;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          { float b = max(0., dot(-normal, directionalLights[0].direction)) * .55 + pow(max(0., dot(normalize(vViewPosition), -directionalLights[0].direction)), 5.) * .9;
            reflectedLight.directDiffuse += diffuseColor.rgb * uBack * b * vColor.r; }
        #endif`);
    };
    return m;
  };
  return { ...def, row, full, lite, H0, R0, Rm, all: [], bark: barkMat(true), barkLite: barkMat(false), leaf: leafMat(), leafLite: leafMat(), leafCast: new THREE.MeshLambertMaterial({ map: tex[def.tex + '_leaf'], side: THREE.DoubleSide, alphaTest: 0.35 }) };
}

/** Renders every tree kind from eight sides into one picture (colour only; light is added live). */
function photograph(renderer, kinds) {
  const px = 256, rt = new THREE.WebGLRenderTarget(px * VIEWS, px * kinds.length, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace, samples: 4 });
  const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, 0, 0.1, 2000), old = renderer.toneMapping, clear = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), ac = renderer.autoClear;
  renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt); renderer.setClearColor(0x2c3a1c, 0); renderer.clear(); renderer.autoClear = false;
  for (const k of kinds) {
    const b = new THREE.Mesh(k.full.branches, new THREE.MeshBasicMaterial({ map: k.bark.map, color: new THREE.Color(k.bark.color).multiplyScalar(0.8) }));
    const l = new THREE.Mesh(k.full.leaves, new THREE.MeshBasicMaterial({ map: k.leaf.map, color: k.tint, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.35 }));
    s.add(b, l); Object.assign(cam, { left: -k.Rm, right: k.Rm, top: k.H0, bottom: 0 }); cam.updateProjectionMatrix();
    for (let v = 0; v < VIEWS; v++) { const a = v / VIEWS * Math.PI * 2; cam.position.set(Math.cos(a) * 600, 0, Math.sin(a) * 600); cam.lookAt(0, 0, 0); rt.viewport.set(v * px, k.row * px, px, px); rt.scissor.set(v * px, k.row * px, px, px); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(s, cam); }
    s.remove(b, l);
  }
  rt.scissorTest = false; rt.viewport.set(0, 0, px * VIEWS, px * kinds.length); renderer.setRenderTarget(null); renderer.toneMapping = old; renderer.setClearColor(clear, ca); renderer.autoClear = ac;
  return rt.texture;
}

function billboards(n, atlas, kinds, wind) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 1); q.translate(0, 0.5, 0);
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('normal', q.attributes.normal); g.setAttribute('uv', q.attributes.uv);
  for (const a of ['aPos', 'aDim']) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.MeshLambertMaterial({ alphaTest: 0.33, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uAtlas = { value: atlas }; Object.assign(s.uniforms, wind);
    s.vertexShader = 'attribute vec4 aPos, aDim; varying vec2 vA, vB; varying vec3 vRight; varying float vVar;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      vec2 to = cameraPosition.xz - aPos.xz; to = normalize(to); vec3 right = vec3(to.y, 0., -to.x);
      vec3 transformed = aPos.xyz + right * position.x * aDim.x + vec3(0., position.y * aDim.y, 0.);
      float ang = atan(to.y, to.x) + aPos.w; float view = mod(floor(ang / 6.28318 * ${VIEWS}. + .5), ${VIEWS}.);
      vA = vec2((view + clamp(uv.x, .004, .996)) / ${VIEWS}., (aDim.z + clamp(uv.y, .004, .996)) / ${kinds.length}.); vB = uv * 2. - 1.; vRight = right; vVar = aDim.w;`);
    s.fragmentShader = 'uniform sampler2D uAtlas; uniform vec3 uBack; varying vec2 vA, vB; varying vec3 vRight; varying float vVar;\n' + s.fragmentShader
      .replace('#include <map_fragment>', 'vec4 tx = texture2D(uAtlas, vA); diffuseColor = vec4(tx.rgb / max(tx.a, .2) * mix(vec3(.86,.9,.84), vec3(1.1,1.04,.96), vVar), tx.a);')
      .replace('#include <normal_fragment_begin>', `vec3 fw = normalize(cross(vRight, vec3(0.,1.,0.))); vec3 nw = normalize(vRight * vB.x * .95 + vec3(0., vB.y * .8 + .12, 0.) + fw * -sqrt(max(0.05, 1. - dot(vB, vB) * .7)) * -1.);
        vec3 normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); vec3 nonPerturbedNormal = normal;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse *= .8; reflectedLight.directDiffuse += diffuseColor.rgb * uBack * (max(0., dot(-normal, directionalLights[0].direction)) * .4 + pow(max(0., dot(normalize(vViewPosition), -directionalLights[0].direction)), 5.) * .6);
        #endif`);
  };
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}
