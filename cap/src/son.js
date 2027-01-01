// Son : musique et bruitages fabriqués en direct, plus les phrases du présentateur (voix/*.mp3).
let A = null, M, V, S, bruit, coupe = false, file = [], parle = false, prochain = 0, pas = 0, mode = 'calme', tension = 0; const voix = {}, dernier = {}, frein = {};
const PHRASES = ['debut', 'rails', 'kraken', 'proche', 'attaque', 'naufrage', 'vote', 'mystere', 'coffre', 'recif', 'raccourci', 'lagon', 'volcan', 'glace', 'nuit', 'port', 'ciel', 'desert', 'sakura', 'gateau', 'eau', 'eau2', 'sorti', 'prime', 'likes', 'cadeaux1', 'cadeaux2', 'tresor', 'gagne', 'canon', 'or', 'voile', 'baleine', 'foudre', 'vole', 'abonne', 'suivre', 'suivre2', 'objectif', 'presque', 'derniere', 'adieu'], FOND = 0.3;
export function demarrer() {
  if (A) { A.resume(); return; } try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  A = new (window.AudioContext || window.webkitAudioContext)(); S = A.createDynamicsCompressor(); S.threshold.value = -14; S.ratio.value = 5; S.connect(A.destination); M = A.createGain(); M.gain.value = coupe ? 0 : FOND; { const P = A.createGain(); P.gain.value = 3.8; M.connect(P); P.connect(S); } V = A.createGain(); V.gain.value = 1.3; V.connect(S);
  bruit = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const p of PHRASES) fetch(`voix/${p}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => A.decodeAudioData(b)).then(b => { voix[p] = b; if (p === 'debut') dire('debut', 0); }).catch(() => {});
  prochain = A.currentTime + 0.1; setInterval(sequence, 40);
}
export function dire(p, repos = 12) { if (!A || !voix[p]) return false; const t = A.currentTime; if (t - (dernier[p] ?? -999) < repos || file.length > 1) return false; dernier[p] = t; file.push(p); if (!parle) suivant(); return true; }
export const libre = () => !parle && !file.length;
export const occupe = () => parle;
function suivant() { const p = file.shift(); if (!p) { parle = false; M.gain.setTargetAtTime(coupe ? 0 : FOND, A.currentTime, 0.25); return; } parle = true; M.gain.setTargetAtTime(coupe ? 0 : FOND * 0.28, A.currentTime, 0.06); const s = A.createBufferSource(); s.buffer = voix[p]; s.connect(V); s.onended = suivant; s.start(); }
export const regler = (m, t) => { mode = m; tension = t; }; export function muet(b) { coupe = b; if (A) M.gain.value = b ? 0 : FOND; }
const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }, hz = (n) => 440 * 2 ** ((n - 69) / 12);
function note(f, t, d, type, v, dst = M, f2) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, 0.006, d, v); o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + 0.05); }
function souffle(t, d, f, q, v, dst = M, f2, type = 'bandpass') { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = bruit; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; env(g, t, 0.004, d, v); s.connect(b); b.connect(g); g.connect(dst); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05); }
// musique : gigue de marins à trois temps, originale ; plus rapide et plus grave quand le Kraken charge
const ACC = [[38, 3], [34, 4], [36, 4], [38, 3], [31, 3], [34, 4], [33, 4], [38, 3]], MEL = [0, 3, 5, 7, null, 7, 8, 7, 5, 7, null, 3, 0, 3, 5, 7, 8, 10, 12, null, 10, 7, null, null, 12, 10, 8, 10, null, 5, 8, 7, 5, 7, null, 3, 5, 3, 2, 3, 5, 7, 2, -1, 2, 0, null, null];
function sequence() {
  if (A.state !== 'running') return; const chaud = mode === 'charge' || mode === 'attaque', d = 60 / (chaud ? 138 + tension * 16 : mode === 'fete' ? 126 : 112) / 3; if (prochain < A.currentTime - 0.5) prochain = A.currentTime + 0.05;
  while (prochain < A.currentTime + 0.18) { const i = pas % 6, m = Math.floor(pas / 6) % 8, tour = Math.floor(pas / 48) % 4, t = prochain, [b, tierce] = ACC[m], n = MEL[pas % 48];
    if (i === 0) { note(110, t, 0.2, 'sine', 0.95, M, 42); note(hz(b), t, d * 2.6, 'triangle', 0.62); } if (i === 3) { souffle(t, 0.1, 1700, 0.7, 0.34); note(hz(b + 7), t, d * 2.2, 'triangle', 0.5); } if (i % 3 === 2 || chaud) souffle(t, 0.03, 7600, 1, i % 3 === 2 ? 0.15 : 0.08); if (chaud && i % 3 === 0) { note(74, t, 0.16, 'sine', 0.9, M, 50); note(hz(26 + (m % 2)), t, d * 2.8, 'sawtooth', 0.16); }
    if (i % 3 !== 0) for (const q of [12, 12 + tierce, 19]) note(hz(b + 12 + q), t, d * 0.8, 'sawtooth', 0.026);
    if (n !== null && mode !== 'attaque' && (tour !== 2 || chaud || mode === 'fete')) { const f = hz(62 + n); note(f, t, d * 1.5, 'square', 0.05); note(f * 1.004, t, d * 1.7, 'sawtooth', 0.032); if (tour % 2 || mode === 'fete') note(f * 2, t, d * 0.9, 'triangle', 0.075); }
    pas++; prochain += d; }
}
const REPOS = { tape: 0.05, pose: 0.07, entre: 0.2, plouf: 0.15 };
export function bruitage(n) {
  if (!A || A.state !== 'running') return; const t = A.currentTime; if (t - (frein[n] ?? -9) < (REPOS[n] ?? 0.15)) return; frein[n] = t;
  if (n === 'tape') note(620 + Math.random() * 260, t, 0.06, 'triangle', 0.07, S, 1100); if (n === 'entre') { note(330, t, 0.09, 'square', 0.08, S, 660); note(660, t + 0.08, 0.12, 'triangle', 0.18, S, 990); }
  if (n === 'pose') { note(230 + Math.random() * 90, t, 0.07, 'triangle', 0.22, S, 130); souffle(t, 0.03, 2600, 1.4, 0.12, S); note(1900 + Math.random() * 500, t + 0.02, 0.08, 'sine', 0.035, S); }
  if (n === 'plouf') { note(190, t, 0.3, 'sine', 0.4, S, 50); souffle(t, 0.9, 2200, 0.4, 0.5, S, 500); } if (n === 'gain') [0, 4, 7, 12].forEach((k, i) => note(hz(76 + k), t + i * 0.055, 0.2, 'triangle', 0.24, S));
  if (n === 'coffre') { note(150, t, 0.16, 'sawtooth', 0.22, S, 260); for (let i = 0; i < 14; i++) note(1500 + Math.random() * 1700, t + 0.12 + i * 0.05, 0.14, 'sine', 0.12, S); [0, 4, 7, 12].forEach((k, i) => note(hz(72 + k), t + 0.15 + i * 0.09, 0.3, 'square', 0.1, S)); }
  if (n === 'canon') { souffle(t, 0.7, 900, 0.3, 1.2, S, 90, 'lowpass'); note(120, t, 0.5, 'sine', 1, S, 28); } if (n === 'choc') { souffle(t, 0.45, 1400, 0.4, 0.9, S, 200); note(95, t, 0.4, 'sawtooth', 0.45, S, 32); } if (n === 'aiguille') { note(880, t, 0.05, 'square', 0.12, S); souffle(t + 0.07, 0.09, 1800, 1.5, 0.5, S); note(240, t + 0.07, 0.16, 'square', 0.16, S, 110); }
  if (n === 'cloche') for (let k = 0; k < 2; k++) for (const [f, v] of [[1046, 0.22], [2093, 0.08], [2793, 0.05]]) note(f, t + k * 0.28, 0.9, 'sine', v, S); if (n === 'monstre') { note(64, t, 1.9, 'sawtooth', 0.6, S, 38); note(97, t, 1.7, 'sawtooth', 0.32, S, 45); souffle(t, 1.8, 260, 0.9, 1.1, S, 90); } if (n === 'foudre') { souffle(t, 0.13, 5200, 0.3, 1.1, S, 1200); souffle(t + 0.08, 2.2, 420, 0.3, 1.1, S, 60, 'lowpass'); note(70, t + 0.05, 1.4, 'sine', 0.8, S, 28); }
  if (n === 'baleine') for (const [q, f, g] of [[0, 210, 420], [0.7, 420, 250], [1.3, 260, 520]]) note(f, t + q, 0.9, 'sine', 0.3, S, g); if (n === 'vent') { souffle(t, 1.8, 300, 0.8, 0.9, S, 2600); [0, 7, 12, 16, 19, 24].forEach((k, i) => note(hz(62 + k), t + i * 0.1, 0.6, 'triangle', 0.2, S)); } if (n === 'turbo') souffle(t, 0.9, 500, 1, 0.6, S, 4200);
  if (n === 'victoire') [0, 0, 0, 7, 4, 7, 12, 12].forEach((k, i) => { const q = t + [0, 0.12, 0.24, 0.36, 0.6, 0.72, 0.84, 1.08][i]; note(hz(67 + k), q, 0.3, 'square', 0.13, S); note(hz(55 + k), q, 0.3, 'triangle', 0.26, S); }); if (n === 'triste') [0, -1, -2, -5].forEach((k, i) => note(hz(58 + k), t + i * 0.2, 0.32, 'sawtooth', 0.15, S)); if (n === 'gong') { for (const [f, v] of [[98, 0.5], [147, 0.3], [233, 0.18], [311, 0.1]]) note(f, t, 2.2, 'sine', v, S); souffle(t, 0.4, 900, 0.5, 0.3, S); }
}
