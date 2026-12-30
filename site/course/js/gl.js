// Thin WebGL2 layer: programs, textures, targets, meshes. No engine underneath.
import { get } from './files.js';
export let gl;
export function initGL(canvas) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('This game needs WebGL 2.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This graphics card cannot render to HDR targets.');
  gl.getExtension('OES_texture_float_linear'); return gl;
}
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DArray;precision highp sampler2DArrayShadow;\n';
let bound = null;
export class Program {
  constructor(name, vs, fs, tf) {
    this.name = name; const p = this.p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, HEAD + s); gl.compileShader(o); gl.attachShader(p, o); this[t] = [o, s]; }
    gl.linkProgram(p); this.u = null;
  }
  ready() {
    if (this.u) return this; const p = this.p;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { let m = this.name + ': ' + gl.getProgramInfoLog(p); for (const t of [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER]) if (!gl.getShaderParameter(this[t][0], gl.COMPILE_STATUS)) { const l = gl.getShaderInfoLog(this[t][0]), n = +(l.match(/0:(\d+)/) || [])[1] - 3; m += '\n' + l + '\n' + this[t][1].split('\n').slice(Math.max(0, n - 1), n + 2).join('\n'); } throw new Error(m); }
    this.u = {}; let unit = 0; gl.useProgram(p); bound = this; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); this.tex = {};
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace(/\[0\]$/, ''), l = gl.getUniformLocation(p, a.name); if (!l) continue; this.u[k] = [l, a.type, a.size]; if ([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_ARRAY_SHADOW].includes(a.type)) { gl.uniform1i(l, unit); this.tex[k] = unit++; } }
    const b = gl.getUniformBlockIndex(p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0); return this;
  }
  use(set = {}) { this.ready(); if (bound !== this) { gl.useProgram(this.p); bound = this; } for (const k in set) this.set(k, set[k]); return this; }
  set(k, v) {
    if (this.tex[k] !== undefined) { gl.activeTexture(gl.TEXTURE0 + this.tex[k]); gl.bindTexture(v.target, v.t); return; } const q = this.u[k]; if (!q) return; const [l, t, n] = q;
    if (t === gl.FLOAT) n > 1 ? gl.uniform1fv(l, v) : gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); else if (t === gl.INT) gl.uniform1i(l, v); else if (t === gl.INT_VEC2) gl.uniform2iv(l, v);
  }
}
const FMT = () => ({ rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], r11: [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT], rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], srgb8: [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE], r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT], r32f: [gl.R32F, gl.RED, gl.FLOAT], r16: [gl.R16F, gl.RED, gl.FLOAT], depth: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT] });
export function texture(w, h, fmt, o = {}) {
  const [i, f, t] = FMT()[fmt], T = o.depth ? (o.array ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_3D) : gl.TEXTURE_2D, x = { t: gl.createTexture(), target: T, w, h, fmt }; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(T, x.t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flip);
  const lv = o.levels || (o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1);
  if (o.depth) gl.texStorage3D(T, lv, i, w, h, o.depth); else if (o.img) gl.texImage2D(T, 0, i, f, t, o.img); else gl.texStorage2D(T, lv, i, w, h);
  if (o.data) o.depth ? gl.texSubImage3D(T, 0, 0, 0, 0, w, h, o.depth, f, t, o.data) : gl.texSubImage2D(T, 0, 0, 0, w, h, f, t, o.data); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const lin = o.nearest ? gl.NEAREST : gl.LINEAR; gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, lin); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, lv > 1 || (o.img && o.mips) ? gl.LINEAR_MIPMAP_LINEAR : lin); const wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(T, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(T, gl.TEXTURE_WRAP_T, o.wrapT ?? wr); if (T === gl.TEXTURE_3D) gl.texParameteri(T, gl.TEXTURE_WRAP_R, wr);
  if (o.mips && (o.data || o.img)) gl.generateMipmap(T); if (o.aniso) { const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(T, e.TEXTURE_MAX_ANISOTROPY_EXT, o.aniso); }
  if (o.compare) { gl.texParameteri(T, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(T, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } return x;
}
export function target(colors, depth) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); colors.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.t, 0); if (colors.length) gl.drawBuffers(colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); else gl.drawBuffers([gl.NONE]); return { f, w: (colors[0] || depth).w, h: (colors[0] || depth).h, tex: colors, depth }; }
export function free(x) { if (!x) return; if (x.tex) x.tex.forEach(free); if (x.depth) free(x.depth); if (x.f) gl.deleteFramebuffer(x.f); if (x.t) gl.deleteTexture(x.t); }
export function bind(t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : gl.canvas.width, t ? t.h : gl.canvas.height); }
let empty; export function full() { empty ||= gl.createVertexArray(); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
export const FULL_VS = 'out vec2 vUV; void main(){ vUV = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUV * 2. - 1., 1., 1.); }';
export const buffer = (d, dyn) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; };
/** attrs: [location, buffer, size, type, normalized, stride, offset, divisor] */
export function vao(attrs, index) { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [l, b, n, t, z, s, o, d] of attrs) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, !!z, s || 0, o || 0); if (d) gl.vertexAttribDivisor(l, d); } let n = 0, it = 0; if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); n = index.length; it = index.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; } gl.bindVertexArray(null); return { v, n, it }; }
/** Deletes a mesh made by vao, with its buffers. */
export function drop(m) { if (!m) return; gl.bindVertexArray(m.v); const b = [gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING), ...[0, 1, 2, 3, 4, 5].map((i) => gl.getVertexAttrib(i, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING))]; gl.bindVertexArray(null); gl.deleteVertexArray(m.v); new Set(b).forEach((q) => q && gl.deleteBuffer(q)); }
/** The see-through part of a leaf picture is white. Smaller copies of it mix that in, and far trees turn pale: give it the mean colour of the leaf. */
function cut(b) { const g = Object.assign(document.createElement('canvas'), { width: b.width, height: b.height }).getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const m = g.getImageData(0, 0, b.width, b.height), d = m.data, s = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 230) { n++; for (let c = 0; c < 3; c++) s[c] += d[i + c]; } for (let i = 0; i < d.length; i += 4) if (d[i + 3] <= 230) for (let c = 0; c < 3; c++) d[i + c] = s[c] / n; return m; }
export async function image(url, o) { const b = await createImageBitmap(await (await get(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: o.flip ? 'flipY' : 'none' }); const t = texture(b.width, b.height, o.linear ? 'rgba8' : 'srgb8', { img: o.cut ? cut(b) : b, mips: true, repeat: true, aniso: 8, ...o, flip: false }); b.close(); return t; }
/** Unpacks the files written by tools/pack.mjs. */
export async function unpack(url) {
  if (!globalThis.DecompressionStream) throw Object.assign(new Error('This browser is too old for the game. Update it, then try again.'), { old: true });
  const j = await (await get(url)).json(), s = atob(j.data), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  const b = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(), T = { Int16Array, Uint8Array, Uint16Array, Uint32Array, Float32Array, Int8Array }, out = { meta: j.meta }; for (const [n, t, o, l] of j.idx) out[n] = new T[t](b, o, l); return out;
}
