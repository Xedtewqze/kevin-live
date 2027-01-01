// Son : musique de poursuite et bruitages fabriqués en direct, plus les phrases du narrateur (voix/*.mp3).
let A = null, M, V, bruit; const voix = {}, dernier = {}; let file = [], parle = false, prochain = 0, pas = 0, monde = 'ville', tension = 0, coupe = false;
const PHRASES = ['debut', 'suivre', 'suivre2', 'objectif', 'presque', 'derniere', 'adieu', 'proche', 'attrape', 'tenu', 'libere', 'portes', 'piege', 'bonne', 'devoirs', 'ville', 'record', 'nom', 'papa', 'abonne', 'noir', 'rire', 'mamie', 'gagne', 'mere2', 'geant', 'vie', 'fete', 'dragon', 'ressort', 'allo', 'soleil'];
export function demarrer() {
  if (A) { A.resume(); return; } try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  A = new (window.AudioContext || window.webkitAudioContext)(); const c = A.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.connect(A.destination); M = A.createGain(); M.gain.value = 0.30; M.connect(c); V = A.createGain(); V.gain.value = 1.25; V.connect(c); A.sortie = c;
  bruit = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const p of PHRASES) fetch(`voix/${p}.mp3`).then(r => r.arrayBuffer()).then(b => A.decodeAudioData(b)).then(b => { voix[p] = b; if (p === 'debut') dire('debut', 0); }).catch(() => {});
  for (const k in perso) if (perso[k] instanceof ArrayBuffer) { const t = perso[k]; delete perso[k]; sonPerso(k, t).catch(() => {}); }
  prochain = A.currentTime + 0.1; setInterval(sequence, 40);
}
export function dire(p, repos = 12) { if (!A || !voix[p]) return; const t = A.currentTime; if (t - (dernier[p] ?? -99) < repos || file.length > 1) return; dernier[p] = t; file.push(p); if (!parle) suivant(); }
function suivant() { const p = file.shift(); if (!p) { parle = false; M.gain.setTargetAtTime(coupe ? 0 : 0.30, A.currentTime, 0.25); return; } parle = true; M.gain.setTargetAtTime(coupe ? 0 : 0.13, A.currentTime, 0.06); const s = A.createBufferSource(); s.buffer = voix[p]; s.connect(V); s.onended = suivant; s.start(); }
export const regler = (m, t) => { monde = m; tension = t; };
export function muet(b) { coupe = b; if (A) M.gain.value = b ? 0 : 0.30; }
const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function note(f, t, d, type, v, dst = M, f2) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, 0.006, d, v); o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + 0.05); }
function souffle(t, d, f, q, v, dst = M, f2, type = 'bandpass') { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = bruit; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; env(g, t, 0.004, d, v); s.connect(b); b.connect(g); g.connect(dst); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05); }
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const ACC = { ville: [45, 45, 41, 43], devoirs: [40, 41, 40, 47], dragon: [45, 48, 43, 50], rire: [48, 45, 41, 43], noir: [43, 48, 50, 43], mamie: [41, 46, 48, 41] }, MEL = { ville: [0, 7, 12, 15, 14, 12, 7, 10, 12, 15, 19, 15, 14, 12, 10, 7], devoirs: [0, 12, 1, 13, 7, 12, 6, 7, 0, 12, 15, 13, 12, 7, 6, 1], dragon: [0, 7, 10, 12, 15, 12, 10, 7, 0, 5, 7, 10, 12, 17, 15, 12], rire: [0, 4, 7, 12, 9, 7, 4, 7, 0, 4, 9, 12, 16, 12, 9, 7], noir: [0, 4, 7, 9, 10, 9, 7, 4, 0, 4, 7, 9, 12, 9, 7, 4], mamie: [0, 4, 7, 11, 12, 11, 7, 4, 0, 5, 9, 12, 14, 12, 9, 5] };
// musiques des danses : composées pour le jeu, sauf si un son est choisi sur le téléphone (voir musiques.js)
export const BPM = { allo: 140, soleil: 104 }; let danse = null; const perso = {}; let lu = null;
export const aSonPerso = (cle) => !!perso[cle]?.duration, bpm = (cle) => aSonPerso(cle) ? { allo: 161.5, soleil: 129.2 }[cle] : BPM[cle];   // le rythme des morceaux choisis pour ce live
export function sonPerso(cle, tampon) { if (!tampon) { delete perso[cle]; return Promise.resolve(); } if (!A) { perso[cle] = tampon; return Promise.resolve(); } return A.decodeAudioData(tampon.slice(0)).then(b => { perso[cle] = b; }); }
export function danser(cle, duree) { if (!A) return; danse = cle; pas = 0; prochain = A.currentTime + 0.04; const b = perso[cle]; if (b && b.duration) { lu = { s: A.createBufferSource(), g: A.createGain() }; const t = A.currentTime; lu.s.buffer = b; lu.g.gain.setValueAtTime(coupe ? 0 : 1, t); lu.g.gain.setValueAtTime(coupe ? 0 : 1, t + duree - 0.4); lu.g.gain.linearRampToValueAtTime(0.0001, t + duree); lu.s.connect(lu.g); lu.g.connect(A.destination); lu.s.start(t); lu.s.stop(t + duree + 0.05); } }
export function finDanse() { danse = null; pas = 0; if (lu) { try { lu.s.stop(); } catch {} lu = null; } if (A) prochain = A.currentTime + 0.05; }
export function bouclDanse(cle, i, m, t, d) {   // i = double croche, m = mesure
  if (cle === 'soleil') { const b = [50, 50, 46, 48][m % 4], L = [0, null, 3, null, 7, null, 7, 8, 7, null, 5, 3, 5, null, 3, null][i];   // cuivres et tambours
    if (i % 4 === 0) note(140, t, 0.2, 'sine', 0.95, M, 40); if ([3, 6, 10, 14].includes(i)) note(220, t, 0.1, 'triangle', 0.32, M, 150); if (i % 8 === 4) souffle(t, 0.15, 1700, 0.7, 0.5); if (i % 2) souffle(t, 0.03, 7500, 1, 0.14); if (i % 4 !== 1) note(hz(b - 12), t, d * 1.4, 'sawtooth', 0.17);
    if (L !== null) for (const [o, v] of [[12, 0.1], [24, 0.06], [7, 0.045]]) note(hz(b + L + o), t, d * 1.8, 'sawtooth', v); if (i === 0 || i === 6 || i === 12) for (const q of [0, 3, 7]) note(hz(b + 12 + q), t, d * 1.6, 'square', 0.05); }
  else { const b = [45, 45, 41, 43][m % 4], L = [12, null, 12, 15, null, 12, null, 10, 12, null, 12, 17, null, 15, 12, null][i];   // sonnerie qui rebondit
    if (i % 4 === 0) note(150, t, 0.18, 'sine', 0.95, M, 42); if (i === 3 || i === 11) note(150, t, 0.12, 'sine', 0.5, M, 48); if (i % 8 === 4) { souffle(t, 0.12, 2100, 0.7, 0.5); } if (i % 2 === 0) souffle(t, 0.03, 9000, 1, 0.16); if ([0, 3, 6, 8, 11, 14].includes(i)) note(hz(b - 12), t, d * 2, 'triangle', 0.5);
    if (L !== null) { note(hz(b + 24 + L), t, d * 1.1, 'square', 0.07); note(hz(b + 12 + L), t, d * 1.4, 'triangle', 0.12); } if (m % 2 && i > 11) note(i % 2 ? 1400 : 1100, t, d * 0.9, 'sine', 0.12); } }
const MAJ = { rire: 4, noir: 4, mamie: 4 };
function sequence() {
  if (A.state !== 'running') return; if (danse && perso[danse]?.duration) { prochain = A.currentTime + 0.05; return; } const bpm = danse ? BPM[danse] : 144 + tension * 26, d = 60 / bpm / 4; if (prochain < A.currentTime - 0.5) prochain = A.currentTime + 0.05;
  while (prochain < A.currentTime + 0.18) { const i = pas % 16, m = Math.floor(pas / 16), b = ACC[monde][m % 4], t = prochain;
    if (danse) { bouclDanse(danse, i, m, t, d); pas++; prochain += d; continue; }
    if (i % 4 === 0) { note(150, t, 0.16, 'sine', 0.85, M, 42); } if (i % 8 === 4) { souffle(t, 0.13, 1900, 0.7, 0.42); note(210, t, 0.09, 'triangle', 0.3, M, 120); } if (i % 2 === 0) souffle(t, 0.035, 8500, 1, i % 4 === 2 ? 0.2 : 0.1);
    if (i % 2 === 0) note(hz(b - (i % 4 === 2 ? 0 : 12)), t, d * 1.7, 'sawtooth', 0.17); if (m % 8 > 1 || i % 2 === 0) { const n = b + 12 + MEL[monde][(i + (m % 2) * 3) % 16]; note(hz(n), t, d * 1.5, 'square', 0.085); note(hz(n + 12), t + d * 0.5, d, 'triangle', 0.05); }
    if (i === 0) for (const q of [0, MAJ[monde] || 3, 7]) note(hz(b + 12 + q), t, d * 7, 'triangle', 0.07); if (tension > 0.6 && i % 4 === 2) note(hz(b + 25), t, d, 'sawtooth', 0.07); pas++; prochain += d; }
}
export function bruitage(n) {
  if (!A || A.state !== 'running') return; const t = A.currentTime, S = A.sortie;
  if (n === 'tape') note(620 + Math.random() * 260, t, 0.06, 'triangle', 0.09, S, 1100); if (n === 'clac') { souffle(t, 0.09, 2400, 0.5, 1.1, S); note(320, t, 0.12, 'square', 0.4, S, 70); souffle(t + 0.09, 0.3, 500, 0.6, 0.35, S, 120); }
  if (n === 'gain') [0, 4, 7, 12].forEach((k, i) => note(hz(76 + k), t + i * 0.055, 0.2, 'triangle', 0.24, S)); if (n === 'rate') [0, -3, -6, -11].forEach((k, i) => note(hz(62 + k), t + i * 0.12, 0.2, 'sawtooth', 0.17, S)); if (n === 'vite') souffle(t, 0.7, 400, 1.2, 0.6, S, 4200);
  if (n === 'gong') { for (const [f, v] of [[98, 0.5], [147, 0.3], [233, 0.18], [311, 0.1]]) note(f, t, 2.2, 'sine', v, S); souffle(t, 0.4, 900, 0.5, 0.3, S); } if (n === 'ressort') note(180, t, 0.45, 'triangle', 0.5, S, 900); if (n === 'victoire') [0, 4, 7, 12, 7, 12, 16, 19].forEach((k, i) => { note(hz(72 + k), t + i * 0.13, 0.35, 'square', 0.13, S); note(hz(60 + k), t + i * 0.13, 0.35, 'triangle', 0.25, S); });
  if (n === 'boum') { note(120, t, 0.7, 'sine', 0.9, S, 28); souffle(t, 0.5, 700, 0.4, 0.5, S, 90, 'lowpass'); } if (n === 'cri') { note(520, t, 0.55, 'sawtooth', 0.17, S, 880); note(524, t, 0.55, 'square', 0.1, S, 860); } if (n === 'papier') for (let i = 0; i < 4; i++) souffle(t + i * 0.05, 0.05, 3000 + i * 800, 1, 0.35, S); if (n === 'coeur') { note(62, t, 0.14, 'sine', 0.6, S, 40); note(58, t + 0.17, 0.16, 'sine', 0.45, S, 36); }
}
