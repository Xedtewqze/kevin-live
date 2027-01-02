// Son : musique composée pour le jeu et calée sur les touches, bruitages fabriqués en direct, plus les phrases du narrateur (voix/*.mp3).
let A = null, M, V, bruit; const voix = {}, dernier = {}; let file = [], parle = false, coupe = false, cale = null, fait = -1;
const PHRASES = ['debut', 'partie', 'p_e', 'p_m', 'p_t', 'p_b', 'p_g', 'p_p', 'p_n', 'ecrire', 'liker', 'liker2', 'cadeaux1', 'cadeaux2', 'cadeaux3', 'bombe', 'sauve', 'boum', 'statue', 'erreurs', 'voter', 'niveau', 'final', 'ko', 'debout', 'vie', 'gagne', 'disco', 'abonne', 'suivre', 'suivre2', 'objectif', 'presque', 'derniere', 'adieu', 'record'];
export function demarrer() {
  if (A) { A.resume(); return; } try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  A = new (window.AudioContext || window.webkitAudioContext)(); const c = A.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.connect(A.destination); M = A.createGain(); M.gain.value = 0.42; M.connect(c); V = A.createGain(); V.gain.value = 1.25; V.connect(c); A.sortie = c;
  bruit = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const p of PHRASES) fetch(`voix/${p}.mp3`).then(r => r.arrayBuffer()).then(b => A.decodeAudioData(b)).then(b => { voix[p] = b; if (p === 'debut') dire('debut', 0); }).catch(() => {});
}
export function dire(p, repos = 12) { if (!A || !voix[p]) return; const t = A.currentTime; if (t - (dernier[p] ?? -99) < repos || file.length > 1) return; dernier[p] = t; file.push(p); if (!parle) suivant(); }
function suivant() { const p = file.shift(); if (!p) { parle = false; M.gain.setTargetAtTime(coupe ? 0 : 0.42, A.currentTime, 0.25); return; } parle = true; M.gain.setTargetAtTime(coupe ? 0 : 0.18, A.currentTime, 0.06); const s = A.createBufferSource(); s.buffer = voix[p]; s.connect(V); s.onended = suivant; s.start(); }
export const libre = () => !parle;
export function muet(b) { coupe = b; if (A) M.gain.value = b ? 0 : 0.42; }
const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function note(f, t, d, type, v, dst = M, f2) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, 0.006, d, v); o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + 0.05); }
function souffle(t, d, f, q, v, dst = M, f2, type = 'bandpass') { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = bruit; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; env(g, t, 0.004, d, v); s.connect(b); b.connect(g); g.connect(dst); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05); }
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

// ---------- la musique : 5 morceaux, un par niveau. Accords (4 mesures), mélodie (2 mesures), couleur
const MORCEAUX = [
  { b: [45, 41, 48, 43], mi: [45], l: [[12, , 15, , 12, , 10, 12, , 12, 15, , 19, , 17, ], [15, , 14, , 12, , 10, , 7, , 10, , 12, , , ]], o: 'square' },
  { b: [40, 48, 43, 50], mi: [40], l: [[12, , , 12, 15, , 19, , 17, , 15, , 14, , 15, ], [12, , , 12, 10, , 7, , 10, 12, , 14, 15, , 14, ]], o: 'sawtooth' },
  { b: [43, 46, 41, 48], mi: [43], l: [[7, , 10, 12, , 12, , 15, , 14, , 12, 10, , 7, ], [12, , 15, 17, , 17, , 19, , 17, , 15, 14, , 12, ]], o: 'square' },
  { b: [45, 45, 50, 52], mi: [45, 50, 52], l: [[12, 12, , 15, , 12, , 10, 12, , 17, , 15, , 12, ], [19, 19, , 17, , 15, , 14, 12, , 10, , 12, , , ]], o: 'sawtooth' },
  { b: [45, 50, 43, 48], mi: [45, 50], l: [[12, , , 15, , 14, , 12, 7, , 10, , 12, , 14, 15], [19, , 17, , 15, , 14, , 12, , , 10, 12, , , ]], o: 'sawtooth' } ];
const GESTE = {   // le son de chaque geste, posé pile sur sa touche
  m(t) { for (const q of [0, 0.011, 0.022]) souffle(t + q, 0.1, 1500, 0.7, 0.55, A.sortie); }, eg(t) { souffle(Math.max(A.currentTime, t - 0.07), 0.16, 500, 1.3, 0.5, A.sortie, 2600); note(hz(76), t, 0.13, 'triangle', 0.2, A.sortie); }, ed(t) { souffle(Math.max(A.currentTime, t - 0.07), 0.16, 500, 1.3, 0.5, A.sortie, 2600); note(hz(81), t, 0.13, 'triangle', 0.2, A.sortie); },
  t(t) { note(430, t, 0.16, 'sine', 0.42, A.sortie, 820); }, b(t) { souffle(t, 0.28, 500, 1.2, 0.5, A.sortie, 5200); note(hz(83), t, 0.2, 'triangle', 0.14, A.sortie); }, g(t) { note(190, t, 0.2, 'triangle', 0.5, A.sortie, 640); }, p(t) { note(165, t, 0.2, 'sine', 0.9, A.sortie, 48); souffle(t, 0.07, 900, 0.7, 0.5, A.sortie); }, n(t) { note(920, t, 0.07, 'square', 0.1, A.sortie, 1500); note(1500, t + 0.07, 0.08, 'square', 0.09, A.sortie, 900); } };
function joue16(sol, i, m, t, d, niveau, mode) { const M = MORCEAUX[niveau], b = M.b[m % 4], plein = mode === 'danse' || mode === 'disco', partie = Math.floor(m / 4) % 4, L = M.l[m % 2][i], casse = plein && m % 8 === 7 && i >= 12;
  if (i % 4 === 0 && !casse) note(148, t, 0.19, 'sine', plein ? 0.95 : 0.6, sol, 43); if (casse) souffle(t, 0.07, 1500 + i * 130, 0.8, 0.4);
  if (i % 8 === 4) { souffle(t, 0.14, 1800, 0.7, plein ? 0.5 : 0.25); note(215, t, 0.08, 'triangle', 0.25, sol, 120); } if (i % 4 === 2) souffle(t, 0.1, 8200, 0.9, 0.24); else if (plein) souffle(t, 0.025, 9500, 1, 0.1);
  const basse = niveau % 2 ? [0, 3, 6, 8, 11, 14].includes(i) : i % 2 === 0; if (basse) note(hz(b - (i % 4 ? 0 : 12)), t, d * 1.6, 'sawtooth', 0.19);
  if ([3, 6, 11, 14].includes(i)) for (const q of M.mi.includes(b) ? [0, 3, 7, 10] : [0, 4, 7, 12]) note(hz(b + 12 + q), t, d * 0.9, 'square', 0.036);
  if (plein && partie !== 0 && L !== undefined) { const a = M.b[0]; note(hz(a + 12 + L), t, d * 2.1, M.o, M.o === 'square' ? 0.07 : 0.08); if (partie > 1 || mode === 'disco') note(hz(a + 24 + L) * 1.004, t, d * 2.1, 'sawtooth', 0.045); }
  if (mode === 'disco' && i % 2) note(hz(b + 36 + [0, 7, 12, 3][(i >> 1) % 4]), t, d * 0.7, 'square', 0.035); }
// appelé à chaque image : le jeu donne son temps (k, en temps de musique), on prépare le prochain quart de seconde
export function battement(k, bpm, niveau, mode, notes = []) {
  if (!A || A.state !== 'running') return; const s = 60 / bpm, zero = A.currentTime - k * s; if (!cale || cale.bpm !== bpm || Math.abs(zero - cale.zero) > 0.09) { cale = { bpm, zero }; } else cale.zero += (zero - cale.zero) * 0.04;
  const loin = k + 0.24 / s, quand = (x) => Math.max(A.currentTime, cale.zero + x * s + 0.03); if (fait < k * 4 - 2 || fait > loin * 4 + 2) fait = Math.ceil(k * 4) - 1;
  while ((fait + 1) / 4 < loin) { fait++; joue16(M, ((fait % 16) + 16) % 16, Math.floor(fait / 16), quand(fait / 4), s / 4, niveau, mode); }
  for (const n of notes) if (!n.sonne && n.k < loin) { n.sonne = true; if (n.k > k - 0.3) { GESTE[n.p]?.(quand(n.k)); if (n.or) note(hz(95), quand(n.k) + 0.03, 0.3, 'triangle', 0.16, A.sortie); } }
}
export function geste(p) { if (A && A.state === 'running') GESTE[p]?.(A.currentTime + 0.02); }
export function bruitage(n) {
  if (!A || A.state !== 'running') return; const t = A.currentTime, S = A.sortie;
  if (n === 'tape') note(620 + Math.random() * 260, t, 0.06, 'triangle', 0.09, S, 1100); if (n === 'clac') { souffle(t, 0.09, 2400, 0.5, 1.1, S); note(320, t, 0.12, 'square', 0.4, S, 70); souffle(t + 0.09, 0.3, 500, 0.6, 0.35, S, 120); }
  if (n === 'gain') [0, 4, 7, 12].forEach((k, i) => note(hz(76 + k), t + i * 0.055, 0.2, 'triangle', 0.24, S)); if (n === 'rate') [0, -3, -6, -11].forEach((k, i) => note(hz(62 + k), t + i * 0.12, 0.2, 'sawtooth', 0.17, S)); if (n === 'vite') souffle(t, 0.7, 400, 1.2, 0.6, S, 4200);
  if (n === 'gong') { for (const [f, v] of [[98, 0.5], [147, 0.3], [233, 0.18], [311, 0.1]]) note(f, t, 2.2, 'sine', v, S); souffle(t, 0.4, 900, 0.5, 0.3, S); } if (n === 'ressort') note(180, t, 0.45, 'triangle', 0.5, S, 900); if (n === 'victoire') [0, 4, 7, 12, 7, 12, 16, 19].forEach((k, i) => { note(hz(72 + k), t + i * 0.13, 0.35, 'square', 0.13, S); note(hz(60 + k), t + i * 0.13, 0.35, 'triangle', 0.25, S); });
  if (n === 'rayure') { souffle(t, 0.16, 900, 2, 0.9, S, 3800); souffle(t + 0.16, 0.2, 3200, 2, 0.8, S, 500); } if (n === 'cot') [0, 0.13, 0.25].forEach((q, i) => note(480 + i * 90, t + q, 0.09, 'sawtooth', 0.14, S, 640 + i * 150));
  if (n === 'aspire') { souffle(t, 1.15, 260, 1.4, 0.75, S, 1500); note(95, t, 1.15, 'sawtooth', 0.2, S, 215); note(190, t, 1.15, 'triangle', 0.14, S, 420); } if (n === 'pop') { note(240, t, 0.16, 'sine', 0.8, S, 1100); souffle(t, 0.1, 1800, 0.6, 0.5, S); } if (n === 'plouf') { souffle(t, 0.7, 1500, 0.5, 0.8, S, 260); note(300, t, 0.3, 'sine', 0.35, S, 90); }
  if (n === 'boum') { note(120, t, 0.7, 'sine', 0.9, S, 28); souffle(t, 0.5, 700, 0.4, 0.5, S, 90, 'lowpass'); } if (n === 'cri') { note(520, t, 0.55, 'sawtooth', 0.17, S, 880); note(524, t, 0.55, 'square', 0.1, S, 860); } if (n === 'papier') for (let i = 0; i < 4; i++) souffle(t + i * 0.05, 0.05, 3000 + i * 800, 1, 0.35, S); if (n === 'coeur') { note(62, t, 0.14, 'sine', 0.6, S, 40); note(58, t + 0.17, 0.16, 'sine', 0.45, S, 36); }
}
