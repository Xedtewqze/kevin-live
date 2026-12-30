// Son : musique et bruitages fabriqués en direct, plus les phrases du présentateur (voix/*.mp3).
let A = null, M, V, S, bruit, coupe = false, file = [], parle = false, prochain = 0, pas = 0, mode = 'salon', tension = 0; const voix = {}, dernier = {}, frein = {};
const PHRASES = ['debut', 'choix', 'chute', 'deux', 'seule', 'pleine', 'quiz', 'trois', 'gagne', 'egalite', 'prochaine', 'frites', 'dodo', 'abonne', 'cadeau', 'retour', 'tapote', 'finale', 'serie', 'seul'], FOND = 0.3;
export function demarrer() {
  if (A) { A.resume(); return; } try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  A = new (window.AudioContext || window.webkitAudioContext)(); S = A.createDynamicsCompressor(); S.threshold.value = -14; S.ratio.value = 5; S.connect(A.destination); M = A.createGain(); M.gain.value = coupe ? 0 : FOND; M.connect(S); V = A.createGain(); V.gain.value = 1.3; V.connect(S);
  bruit = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const p of PHRASES) fetch(`voix/${p}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => A.decodeAudioData(b)).then(b => { voix[p] = b; if (p === 'debut') dire('debut', 0); }).catch(() => {});
  prochain = A.currentTime + 0.1; setInterval(sequence, 40);
}
export function dire(p, repos = 12) { if (!A || !voix[p]) return false; const t = A.currentTime; if (t - (dernier[p] ?? -999) < repos || file.length > 1) return false; dernier[p] = t; file.push(p); if (!parle) suivant(); return true; }
export const occupe = () => parle;
function suivant() { const p = file.shift(); if (!p) { parle = false; M.gain.setTargetAtTime(coupe ? 0 : FOND, A.currentTime, 0.25); return; } parle = true; M.gain.setTargetAtTime(coupe ? 0 : 0.11, A.currentTime, 0.06); const s = A.createBufferSource(); s.buffer = voix[p]; s.connect(V); s.onended = suivant; s.start(); }
export const regler = (m, t) => { mode = m; tension = t; }; export function muet(b) { coupe = b; if (A) M.gain.value = b ? 0 : FOND; }
const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }, hz = (n) => 440 * 2 ** ((n - 69) / 12);
function note(f, t, d, type, v, dst = M, f2) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, 0.006, d, v); o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + 0.05); }
function souffle(t, d, f, q, v, dst = M, f2, type = 'bandpass') { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = bruit; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; env(g, t, 0.004, d, v); s.connect(b); b.connect(g); g.connect(dst); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05); }
// musique : fanfare de cuisine à contretemps ; plus tendue pendant le choix, presque muette pendant le suspense
const BAS = [36, 41, 43, 36, 33, 38, 43, 43], ACC = [[0, 4, 7], [0, 4, 7], [0, 4, 10], [0, 4, 7], [0, 3, 7], [0, 3, 7], [0, 4, 7], [0, 4, 10]], MEL = [[12, null, 16, 19, null, 16, 21, null, 19, null, 16, null, 12, 14, 16, null], [17, null, 21, 24, null, 21, 17, null, 24, null, 21, null, 17, 19, 21, null]];
function sequence() {
  if (A.state !== 'running') return; const d = 60 / (mode === 'choix' ? 126 + tension * 22 : 116) / 4; if (prochain < A.currentTime - 0.5) prochain = A.currentTime + 0.05;
  while (prochain < A.currentTime + 0.18) { const i = pas % 16, m = Math.floor(pas / 16) % 8, t = prochain, b = BAS[m];
    if (mode === 'suspense') { if (i % 2 === 0) note(hz(36 + (pas % 32) / 4), t, d * 1.6, 'sawtooth', 0.16); souffle(t, 0.05, 1500 + (pas % 32) * 90, 1, 0.3); if (i % 4 === 0) note(90, t, 0.13, 'sine', 0.9, M, 45); }
    else { if (i % 8 === 0) note(140, t, 0.17, 'sine', 0.9, M, 44); if (i % 8 === 4) { souffle(t, 0.11, 1800, 0.7, 0.4); note(230, t, 0.07, 'triangle', 0.26, M, 150); } if (i % 2 === 0) souffle(t, 0.03, 8200, 1, i % 4 === 2 ? 0.17 : 0.08);
      if (i % 8 === 0 || i === 6 || i === 14) note(hz(b + (i === 6 || i === 14 ? 7 : 0)), t, d * 2.2, 'triangle', 0.6); if (i % 4 === 2) for (const q of ACC[m]) note(hz(b + 24 + q), t, d * 0.9, 'square', 0.055);
      const n = MEL[m % 2][i]; if (n !== null && (mode !== 'choix' || m % 4 > 1)) { note(hz(b + 24 + n - (m % 2 ? 5 : 0)), t, d * 1.5, 'square', 0.06); note(hz(b + 36 + n - (m % 2 ? 5 : 0)), t, d * 0.8, 'triangle', 0.07); } if (mode === 'choix' && tension > 0.6 && i % 4 === 0) note(i % 8 ? 880 : 1175, t, 0.05, 'square', 0.12); }
    pas++; prochain += d; }
}
const REPOS = { tape: 0.05, pose: 0.06, plouf: 0.05, clap: 0.08, roue: 0.03 };
export function bruitage(n) {
  if (!A || A.state !== 'running') return; const t = A.currentTime; if (t - (frein[n] ?? -9) < (REPOS[n] ?? 0.15)) return; frein[n] = t;
  if (n === 'tape') note(620 + Math.random() * 260, t, 0.06, 'triangle', 0.08, S, 1100); if (n === 'entre') { note(330, t, 0.09, 'square', 0.1, S, 660); note(660, t + 0.08, 0.12, 'triangle', 0.2, S, 990); } if (n === 'pose') { note(170 + Math.random() * 60, t, 0.09, 'sine', 0.35, S, 90); souffle(t, 0.04, 900, 0.8, 0.14, S); }
  if (n === 'plouf') { note(190 + Math.random() * 80, t, 0.22, 'sine', 0.5, S, 60); souffle(t, 0.55, 2600, 0.4, 0.42, S, 700); for (let i = 0; i < 5; i++) souffle(t + 0.08 + i * 0.07, 0.05, 5000 + Math.random() * 3000, 2, 0.18, S); } if (n === 'clap') note(420, t, 0.07, 'sine', 0.15, S, 240);
  if (n === 'roue') { note(1250, t, 0.035, 'square', 0.13, S); souffle(t, 0.025, 4200, 1, 0.22, S); } if (n === 'trappe') { souffle(t, 0.13, 1800, 0.4, 0.9, S, 300); note(210, t, 0.35, 'sawtooth', 0.32, S, 48); note(90, t + 0.05, 0.4, 'sine', 0.8, S, 32); }
  if (n === 'gain') [0, 4, 7, 12].forEach((k, i) => note(hz(76 + k), t + i * 0.055, 0.2, 'triangle', 0.24, S)); if (n === 'bouclier') { note(520, t, 0.35, 'sine', 0.25, S, 1400); note(780, t + 0.06, 0.35, 'sine', 0.16, S, 2100); } if (n === 'manche') [0, 7, 12].forEach((k, i) => note(hz(67 + k), t + i * 0.09, 0.16, 'square', 0.12, S)); if (n === 'gong') { for (const [f, v] of [[98, 0.5], [147, 0.3], [233, 0.18], [311, 0.1]]) note(f, t, 2.2, 'sine', v, S); souffle(t, 0.4, 900, 0.5, 0.3, S); }
  if (n === 'retour') { souffle(t, 0.9, 400, 1, 0.6, S, 5000); [0, 4, 7, 12, 16, 19, 24].forEach((k, i) => note(hz(60 + k), t + 0.15 + i * 0.07, 0.35, 'triangle', 0.26, S)); } if (n === 'victoire') [0, 0, 0, 7, 4, 7, 12, 12].forEach((k, i) => { const q = t + [0, 0.12, 0.24, 0.36, 0.6, 0.72, 0.84, 1.08][i]; note(hz(67 + k), q, 0.3, 'square', 0.13, S); note(hz(55 + k), q, 0.3, 'triangle', 0.26, S); }); if (n === 'triste') [0, -1, -2, -5].forEach((k, i) => note(hz(58 + k), t + i * 0.2, 0.32, 'sawtooth', 0.15, S));
}
