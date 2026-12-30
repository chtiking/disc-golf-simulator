// All sound is synthesised: no audio files.
let ac, out, windG, windF, whG, whF, on = true, noiseBuf;
export function initAudio() {
  if (ac) return ac.resume(); const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = on ? 0.8 : 0; out.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(0, Math.random() * 2); return [g, b]; };
  [windG, windF] = loop('lowpass', 420, 0.4); [whG, whF] = loop('bandpass', 700, 1.4); setTimeout(bird, 1500);
}
export function mute(m) { on = !m; if (out) out.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.05); }
export function ambience(wind, speed) { if (!ac) return; const t = ac.currentTime; windG.gain.setTargetAtTime(0.012 + Math.min(0.16, wind * wind * 0.0016), t, 0.3); windF.frequency.setTargetAtTime(260 + wind * 55, t, 0.4); whG.gain.setTargetAtTime(Math.min(0.16, speed * speed * 0.00022), t, 0.06); whF.frequency.setTargetAtTime(350 + speed * 34, t, 0.06); }
const burst = (dur, type, f, q, v, at = 0) => { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 2, dur + 0.05); };
const tone = (f, dur, v, at = 0, type = 'sine', to) => { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05); };
export function sound(type, v = 5) {
  if (!ac || !on) return; const k = Math.min(1, v / 16);
  if (type === 'chains') for (let i = 0; i < 34; i++) { const at = Math.random() ** 1.7 * 0.55; tone(1900 + Math.random() * 5200, 0.10 + Math.random() * 0.25, 0.035 * (0.5 + k) * (1 - at), at, i % 3 ? 'sine' : 'triangle'); if (i % 3 === 0) burst(0.05, 'highpass', 4200, 1, 0.09 * (1 - at), at); }
  if (type === 'tray' || type === 'band' || type === 'pole') { for (const f of [410, 655, 1130, 1790]) tone(f * (type === 'band' ? 1.3 : 1), 0.34, 0.07 * (0.5 + k)); burst(0.06, 'bandpass', 1500, 1, 0.3); }
  if (type === 'trunk') { tone(170, 0.13, 0.55 * (0.4 + k), 0, 'sine', 75); burst(0.07, 'bandpass', 950, 1.2, 0.8 * (0.3 + k)); }
  if (type === 'leaves') for (let i = 0; i < 5; i++) burst(0.13, 'highpass', 2600 + Math.random() * 2000, 0.6, 0.16 * (0.4 + k), i * 0.035 + Math.random() * 0.02);
  if (type === 'ground') { tone(110, 0.09, 0.25 * (0.3 + k), 0, 'sine', 60); burst(0.12, 'lowpass', 900, 0.6, 0.35 * (0.3 + k)); }
  if (type === 'hard') { burst(0.05, 'bandpass', 2100, 1.5, 0.6); tone(300, 0.06, 0.2); }
  if (type === 'snow') { burst(0.14, 'lowpass', 700, 0.6, 0.3); burst(0.1, 'bandpass', 2200, 0.8, 0.08); }
  if (type === 'splash') { burst(0.6, 'lowpass', 1400, 0.7, 0.6); burst(0.9, 'highpass', 2200, 0.5, 0.16, 0.05); tone(240, 0.25, 0.2, 0.02, 'sine', 90); }
  if (type === 'throw') burst(0.22, 'bandpass', 620, 0.9, 0.35 * (0.4 + k));
  if (type === 'perfect') { const f = 2 ** (Math.min(7, v - 1) / 12); [784, 988, 1175].forEach((n, i) => tone(n * f, 0.2, 0.06, i * 0.045, 'triangle')); } if (type === 'great') tone(784, 0.14, 0.05, 0, 'triangle');
  if (type === 'star') { const f = [880, 1109, 1319][v] || 880; tone(f, 0.35, 0.08, 0, 'triangle'); tone(f * 2, 0.3, 0.03, 0.02); } if (type === 'level') [523, 659, 784, 1047].forEach((n, i) => tone(n, 0.3, 0.07, i * 0.09, 'triangle'));
  // A handful of people clapping, each at their own beat. v: how many.
  if (type === 'crowd') for (let p = 0; p < v; p++) { const beat = 0.17 + Math.random() * 0.08, f = 900 + Math.random() * 900, n = 7 + Math.random() * 9 | 0, late = Math.random() * 0.45; for (let i = 0; i < n; i++) burst(0.035, 'bandpass', f, 1.6, 0.10 * (1 - i / n * 0.7) * (0.5 + Math.random() * 0.5), late + i * beat + Math.random() * 0.02); }
  if (type === 'tick') tone(880, 0.05, 0.06); if (type === 'good') { tone(660, 0.12, 0.07); tone(990, 0.18, 0.07, 0.09); }
}
function bird() { if (on && ac?.state === 'running' && Math.random() < birds) { const n = 2 + Math.random() * 5 | 0, f = 2300 + Math.random() * 2400, v = 0.006 + Math.random() * 0.012; for (let i = 0; i < n; i++) tone(f * (1 + Math.random() * 0.2), 0.09, v, i * (0.11 + Math.random() * 0.05), 'sine', f * (0.75 + Math.random() * 0.6)); } setTimeout(bird, 1400 + Math.random() * 5200); }
let rainG, rainF; export function rainSound(v, wet) { if (!ac) return; if (!rainG) { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; rainF = ac.createBiquadFilter(); rainF.type = 'highpass'; rainF.frequency.value = 1100; rainG = ac.createGain(); rainG.gain.value = 0; s.connect(rainF).connect(rainG).connect(out); s.start(); } rainG.gain.setTargetAtTime(v * 0.085, ac.currentTime, 0.6); void wet; }
export function footstep(kind, wet, snow) { if (!ac || !on) return; if (snow > 0.012) { burst(0.16, 'bandpass', 1900, 0.8, 0.16); burst(0.1, 'lowpass', 500, 0.6, 0.2, 0.03); } else if (kind === 'litter') { for (let i = 0; i < 4; i++) burst(0.06, 'highpass', 2300 + Math.random() * 2500, 0.7, 0.085 * (1 - wet * 0.6), i * 0.022); burst(0.08, 'lowpass', 420, 0.7, 0.16); } else if (kind === 'grass') burst(0.1, 'bandpass', 900, 0.6, 0.09); else { burst(0.07, 'lowpass', 700, 0.7, 0.2); burst(0.05, 'highpass', 3000, 0.7, 0.05); } if (wet > 0.7 && snow < 0.01) burst(0.09, 'bandpass', 1500, 2.5, 0.07, 0.02); }
export let birds = 1; export const setBirds = (v) => { birds = v; };
