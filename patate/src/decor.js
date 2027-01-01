// La friterie : friteuse géante, comptoirs, mur carrelé, quatre spatules qui basculent.
import * as THREE from 'three'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Bati, MAT, planche, hasard } from './bati.js'; import { COULEURS } from './regles.js';
export const CENTRES = [[-2.38, -2.6], [2.38, -2.6], [-2.38, 2.25], [2.38, 2.25]], HAUT = 2.3, BORD = 4.72, COTE = 4.5, FOND = 3.8;
const V = THREE.Vector3;
export function toile(w, h, dessin) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); dessin(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { c, g }; return t; }
export function ambiance(R) {   // reflets : grande pièce claire avec des néons au plafond
  const s = new THREE.Scene(), b = (c, x, y, z, w, h, d, i = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  b('#caa67c', 0, 0, 0, 40, 26, 40, 0.75); b('#fff3d8', -7, 12, 0, 3, 0.4, 26, 7); b('#fff3d8', 7, 12, 0, 3, 0.4, 26, 7); b('#bfe3ff', -19, 3, 4, 0.4, 12, 14, 3); b('#ff9a3a', 0, -12, 0, 30, 0.4, 30, 1.6); b('#ff6b52', 18, 2, -8, 0.4, 5, 8, 2.5);
  return new THREE.PMREMGenerator(R).fromScene(s, 0.035).texture;
}
// ---------- huile : bouillonnement animé dans le shader
export function huile() {
  const m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, chaud: { value: 0 } }, vertexShader: 'varying vec3 p; varying vec3 v; void main(){ p = position; vec4 w = modelMatrix * vec4(position,1.); v = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 p; varying vec3 v; uniform float t, chaud;
    vec2 h2(vec2 x){ x = vec2(dot(x,vec2(127.1,311.7)),dot(x,vec2(269.5,183.3))); return fract(sin(x)*43758.5453); }
    float h1(vec2 x){ return fract(sin(dot(x,vec2(41.3,289.1)))*45758.5453); }
    float n(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
    float bulles(vec2 x, float s){ vec2 i=floor(x), f=fract(x); float o=0.; for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++){ vec2 g=vec2(a,b), r=h2(i+g); float vie=fract(t*(.35+.5*r.x)*s+r.y); float R=.1+.32*vie*r.x+.06; float d=length(g+r*.7+.15-f); o=max(o, smoothstep(.055,.0,abs(d-R))*(1.-vie)*1.1 + smoothstep(R,.0,d)*.16*(1.-vie)); } return o; }
    void main(){ vec2 q=p.xz; float a=n(q*.55+vec2(t*.22,-t*.17)), b=n(q*1.3-vec2(t*.35,t*.2)+a*2.), c=n(q*3.1+b*2.4+t*.5);
      vec3 col=mix(vec3(.3,.085,.002),vec3(.66,.25,.012),smoothstep(.15,.95,a*.45+b*.55)); col=mix(col,vec3(.86,.42,.05),smoothstep(.62,.95,b*.6+c*.45)*.75);
      float bord=min(min(5.1-abs(p.x), p.z+6.1), 9.1-p.z); float mousse=smoothstep(1.1,.05,bord+c*.7-.25); col=mix(col,vec3(.92,.6,.24),mousse*.6);
      float bu=bulles(q*1.15,1.)+.7*bulles(q*2.4+7.,1.4); col+=vec3(.8,.48,.13)*bu*(.5+chaud*.4);
      vec3 N=normalize(vec3((n(q*1.7+t*.4)-.5)*.5,1.,(n(q*1.7+9.-t*.4)-.5)*.5)), H=normalize(normalize(v)+normalize(vec3(-.25,1.,-.55))); col+=vec3(1.,.8,.45)*pow(max(dot(N,H),0.),700.)*.55; col=min(col,vec3(1.,.62,.22))*(1.+chaud*.18);
      gl_FragColor=vec4(col,1.); 
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const g = new THREE.PlaneGeometry(10.4, 15.4); g.rotateX(-Math.PI / 2); g.translate(0, 0, 1.5); return new THREE.Mesh(g, m);
}
// ---------- spatules
function plaque() { const w = COTE / 2, h = FOND / 2, r = 0.55, s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; }
export function spatules() {
  const forme = plaque(); for (let i = -2; i <= 2; i++) { const t = new THREE.Path(), x = i * 0.78, l = 1.1; t.absarc(x, l, 0.13, 0, Math.PI); t.absarc(x, -l, 0.13, Math.PI, 0); t.closePath(); forme.holes.push(t); }
  const G = new THREE.ExtrudeGeometry(forme, { depth: 0.16, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 10 }); G.rotateX(-Math.PI / 2); G.translate(0, -0.2, 0);
  const a = plaque(), b = plaque().getPoints(10).map(p => p.multiplyScalar(0.93)); a.holes.push(new THREE.Path(b.reverse())); const L = new THREE.ExtrudeGeometry(a, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 }); L.rotateX(-Math.PI / 2); L.translate(0, -0.02, 0);
  const acier = new THREE.MeshStandardMaterial({ color: '#dfe5ea', metalness: 0.95, roughness: 0.2 });
  return COULEURS.map((c, i) => {
    const [x, z] = CENTRES[i], cote = Math.sign(x), g = new THREE.Group(); g.position.set(cote * BORD, HAUT, z); const mat = new THREE.MeshStandardMaterial({ color: c.hex, roughness: 0.34, metalness: 0.05, emissive: c.hex, emissiveIntensity: 0.05 }), m = new THREE.Mesh(G, mat), l = new THREE.Mesh(L, acier); m.position.x = l.position.x = x - cote * BORD; m.castShadow = m.receiveShadow = l.castShadow = l.receiveShadow = true; g.add(m, l);
    const k = new Bati(i + 3); k.cy(0.17, 1.9, '#e6ebef', cote * 0.75, -0.02, 0, 0, Math.PI / 2, 'metal'); k.ra(2.6, 0.42, 0.62, c.hex, cote * 2.9, 0, 0, 0, 0.18, 'brillant'); for (const q of [2.1, 2.9, 3.7]) k.cy(0.09, 0.46, '#e6ebef', cote * q, 0, 0, 0, 0, 'metal'); k.ra(0.5, 0.36, 1.5, '#e6ebef', cote * -0.12, -0.05, 0, 0, 0.1, 'metal'); for (const q of [-0.5, 0, 0.5]) k.cy(0.09, 0.4, '#aab4bd', cote * -0.12, -0.02, q, 0, 0, 'metal'); for (const { geometry, lot } of k.fin()) { const e = new THREE.Mesh(geometry, MAT[lot]); e.castShadow = true; g.add(e); }
    const tx = toile(768, 176, () => {}), p = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.985), new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false, depthTest: false })); p.position.set(x - cote * BORD, -0.02, FOND / 2 + 0.42); p.rotation.x = -0.8; p.renderOrder = 1e6; g.add(p);   // toujours lisible, même derrière une toque
    const S = { g, mat, cote, panneau: p, angle: 0, tombe: -1, tremble: 0, allume: 0, tx, couleur: c, texte: null }; ecrire(S, i, c.nom, 0, 0); return S;
  });
}
export function ecrire(S, i, t, n, votes, quiz) {   // le panneau devant la spatule : numéro, couleur (ou réponse du quiz), nombre de patates et de votes
  const cle = [t, n, votes, quiz].join('|'); if (S.texte === cle) return; S.texte = cle; const { c, g } = S.tx.userData, w = c.width, h = c.height; g.clearRect(0, 0, w, h); const rr = (x, y, a, b, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, a, b, r); g.fill(); };
  rr(4, 4, w - 8, h - 8, 46, '#17131f'); rr(16, 16, w - 32, h - 32, 36, S.couleur.hex); rr(28, 28, 108, h - 56, 26, '#fff'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = S.couleur.hex; g.font = '900 108px M, sans-serif'; g.fillText(i + 1, 82, h / 2 + 6);
  const fin = quiz ? w - 26 : w - 152, large = fin - 152, x = 146 + (fin - 146) / 2; if (!quiz) { rr(w - 146, 28, 118, h - 56, 26, '#17131f'); g.fillStyle = '#fff'; g.font = `900 ${votes ? 62 : 82}px M, sans-serif`; g.fillText(n, w - 87, votes ? 66 : h / 2 + 5); if (votes) { g.fillStyle = '#ffcb2e'; g.font = '900 44px M, sans-serif'; g.fillText('−' + votes, w - 87, 118); } }
  let L = [t], s = 0; const mots = t.split(' '); const taille = (L, m) => { let s = m; do { g.font = `900 ${s}px M, sans-serif`; s -= 3; } while (Math.max(...L.map(q => g.measureText(q).width)) > large && s > 24); return s + 3; }; s = taille(L, 104);
  if (mots.length > 1 && s < 78) { let bon = null; for (let k = 1; k < mots.length; k++) { const q = [mots.slice(0, k).join(' '), mots.slice(k).join(' ')], z = taille(q, 72); if (!bon || z > bon[1]) bon = [q, z]; } if (bon[1] > s) [L, s] = bon; } g.font = `900 ${s}px M, sans-serif`;
  g.lineJoin = 'round'; g.lineWidth = 15; g.strokeStyle = '#17131f'; g.fillStyle = '#fff'; L.forEach((q, k) => { const y = h / 2 + 6 + (k - (L.length - 1) / 2) * s * 0.98; g.strokeText(q, x, y); g.fillText(q, x, y); }); S.tx.needsUpdate = true;
}
// ---------- le reste de la cuisine
function patateCrue(k, x, y, z, s) { const c = ['#c8934f', '#b87f42', '#d8a862', '#a8684a'][Math.floor(k.r() * 4)]; k.geo(new THREE.SphereGeometry(0.5, 9, 7), c, x, y, z, k.r() * 3, k.r() * 3, k.r(), s, s * 0.74, s * 0.8); }
function cornet(k, x, y, z, s, incl = 0) {
  k.dans(x, y, z, k.r() * 6, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, b = a + 0.5236; k.bx(0.3, 0.95, 0.05, i % 2 ? '#e8332c' : '#fff6e6', Math.sin(b) * 0.36, 0.47, Math.cos(b) * 0.36, b, 'mat', 0.2); } k.cy(0.24, 0.05, '#c92a24', 0, 0.03, 0);
    for (let i = 0; i < 15; i++) { const a = k.r() * 6.283, r = k.r() * 0.3; k.bx(0.1, 0.75 + k.r() * 0.35, 0.1, ['#ffd257', '#f6b93b', '#ffdf7e', '#eaa42c'][i % 4], Math.cos(a) * r, 0.95 + k.r() * 0.15, Math.sin(a) * r, k.r() * 3, 'mat', Math.sin(a) * 0.3, -Math.cos(a) * 0.3); } }, s);
}
function sauce(k, x, z, y, col, bouchon, s = 1) { k.dans(x, y, z, k.r() * 2, () => { k.cy(0.36, 1.25, col, 0, 0.63, 0, 0, 0, 'brillant'); k.cy(0.385, 0.1, col, 0, 0.06, 0, 0, 0, 'brillant'); k.cy(0.39, 0.42, '#fff6e6', 0, 0.68, 0); k.cy(0.3, 0.14, col, 0, 1.31, 0, 0, 0, 'brillant'); k.cy(0.25, 0.14, bouchon, 0, 1.44, 0, 0, 0, 'brillant'); k.co(0.17, 0.5, bouchon, 0, 1.74, 0, 0, 0, 'brillant'); k.bo(0.16, '#d92d25', 0, 0.68, 0.33, 1.1); }, s); }
export function cuisine() {
  const G = new THREE.Group(), k = new Bati(5), r = hasard(12);
  const P = planche({ enseigne: ['SAUVE TA PATATE', '#c5221c', '#ffe9b8', 6.2], menu: ['MENU DU JOUR\n\nPATATE\nPATATE\nENCORE PATATE', '#26332c', '#f4efe0', 0.8, 'affiche'], huile: ['HUILE 180°', '#17131f', '#ffb52e', 3.4], regle: ['INTERDIT\nDE DORMIR', '#f7b913', '#17131f', 1.5, 'affiche'], prix: ['FRITES\nGRATUITES\n(COURAGE)', '#fff6e6', '#c5221c', 1.05, 'affiche'], sel: ['SEL', '#fff', '#1f5fae', 2.2] }); k.atlas = P.uv;
  // cuve chromée : parois, rebord rond, rivets
  for (const [w, d, x, z] of [[0.5, 16.4, -5.42, 1.5], [0.5, 16.4, 5.42, 1.5], [11.3, 0.5, 0, -6.45], [11.3, 0.5, 0, 9.45]]) { k.ra(w, 1.7, d, '#cfd6dc', x, -0.05, z, 0, 0.1, 'metal'); k.ra(w + 0.26, 0.26, d + 0.26, '#eef2f5', x, 0.86, z, 0, 0.12, 'metal'); }
  for (let z = -5.6; z < 9.2; z += 0.92) for (const x of [-5.42, 5.42]) k.bo(0.085, '#9aa5ae', x, 1, z, 0.7, 'metal', true); for (let x = -4.6; x < 5; x += 0.92) for (const z of [-6.45, 9.45]) k.bo(0.085, '#9aa5ae', x, 1, z, 0.7, 'metal', true);
  for (const [x, z] of CENTRES) { const c = Math.sign(x); for (const q of [-0.95, 0.95]) { k.ra(0.55, 1.75, 0.3, '#b9c3cb', c * 5.35, 1.6, z + q, 0, 0.08, 'metal'); k.cy(0.21, 0.4, '#8d98a1', c * 5.35, 2.28, z + q, Math.PI / 2, 0, 'metal'); } }
  // comptoirs : bois à lattes, damier, façade avec boutons
  for (const c of [-1, 1]) for (let i = 0; i < 7; i++) k.ra(0.66, 0.5, 26, ['#a9693a', '#b87643', '#9c5d31', '#c08250'][i % 4], c * (6.05 + i * 0.68), 0.42, -1.5, 0, 0.05);
  for (let i = 0; i < 26; i++) for (let q = 0; q < 6; q++) k.bx(0.72, 0.1, 0.72, (i + q) % 2 ? '#f4ead6' : '#c5312a', -9 + i * 0.72, 0.68, -7.25 - q * 0.72, 0, 'brillant'); k.bx(19, 0.6, 4.6, '#7a4a28', 0, 0.35, -9.1);
  k.ra(15, 0.5, 5.4, '#d6dce1', 0, 0.55, 12.4, 0, 0.12, 'metal'); for (let i = 0; i < 5; i++) { const x = -3.9 + i * 1.95; k.cy(0.62, 0.12, '#97a2ab', x, 0.86, 11.3, 0, 0, 'metal'); k.cy(0.46, 0.42, ['#e8332c', '#1f7bea', '#22a652', '#f7b913', '#17131f'][i], x, 1.06, 11.3, 0, 0, 'brillant'); k.bx(0.1, 0.06, 0.4, '#fff', x + Math.sin(i) * 0.14, 1.29, 11.3 - Math.cos(i) * 0.14, -i, 'mat'); for (let q = -4; q <= 4; q++) k.bx(0.04, 0.02, 0.14, '#17131f', x + Math.sin(q * 0.55) * 0.78, 0.81, 11.3 - Math.cos(q * 0.55) * 0.78, -q * 0.55); }
  // objets sur les comptoirs
  const pose = 0.7; sauce(k, -7.1, -5.2, pose, '#d3231c', '#fff6e6', 1.5); sauce(k, 7.2, -5.6, pose, '#f3b20e', '#fff6e6', 1.5); sauce(k, -7.9, -7.4, pose, '#f3b20e', '#d3231c', 1.35); sauce(k, 8, -7.8, pose, '#5a8f3a', '#fff6e6', 1.35); cornet(k, -6.75, -2.4, pose, 1.35); cornet(k, 6.8, -2.6, pose, 1.35); cornet(k, -6.9, 1.2, pose, 1.25); cornet(k, 6.9, 0.7, pose, 1.3); cornet(k, -3.6, -8.2, 0.73, 1.45); cornet(k, 3.7, -8.4, 0.73, 1.45); cornet(k, 0.2, -8.9, 0.73, 1.3);
  for (const [x, z] of [[-6.2, -9.3], [6.4, -9.6]]) { for (let i = 0; i < 5; i++) for (const q of [-0.95, 0.95]) k.ra(2.5, 0.2, 0.1, '#c08a4e', x, 0.86 + i * 0.27, z + q, 0, 0.03); for (const a of [-1.2, 1.2]) for (const q of [-0.9, 0.9]) k.bx(0.16, 1.45, 0.16, '#8a5a2c', x + a, 1.35, z + q); for (let i = 0; i < 5; i++) for (const a of [-1.24, 1.24]) k.bx(0.1, 0.2, 1.9, '#b57d42', x + a, 0.86 + i * 0.27, z); for (let i = 0; i < 26; i++) patateCrue(k, x - 1 + r() * 2, 1.75 + r() * 0.55, z - 0.7 + r() * 1.4, 0.62 + r() * 0.25); }
  k.dans(-2, 0.73, -10.4, 0.2, () => { k.cy(0.5, 1.5, '#eaf3f8', 0, 0.75, 0, 0, 0, 'brillant'); k.cy(0.53, 0.4, '#d6dce1', 0, 1.65, 0, 0, 0, 'metal'); k.txt('sel', 0.8, 0.36, 0, 0.75, 0.52); for (let i = 0; i < 7; i++) k.bo(0.04, '#17131f', Math.cos(i) * 0.25, 1.86, Math.sin(i) * 0.25); }); for (let i = 0; i < 70; i++) k.bo(0.035 + r() * 0.03, '#fff', -2.6 + r() * 2, 0.75, -9.6 + r() * 1.4);
  for (let i = 0; i < 34; i++) { const c = r() < 0.5 ? -1 : 1; k.bx(0.13, 0.13, 0.9 + r() * 0.5, ['#ffd257', '#f6b93b', '#ffe08a'][i % 3], c * (6.1 + r() * 1.8), 0.76, -4 + r() * 12, r() * 3); }
  for (const [x, z, c] of [[-6.7, 4.6, '#d3231c'], [6.75, 4.3, '#f3dfa8'], [-6.6, 7, '#f3b20e'], [6.6, 6.8, '#6a2d18']]) { k.cy(0.62, 0.34, '#fff6e6', x, 0.86, z, 0, 0, 'brillant'); k.cy(0.52, 0.06, c, x, 1.02, z, 0, 0, 'brillant'); k.bx(0.13, 0.13, 1.3, '#ffd257', x + 0.12, 1.25, z - 0.2, 0.6, 'mat', 0.65); }
  // mur : étagères, bocaux, ustensiles, affiches
  for (const y of [4.3, 7.1]) { k.ra(15.5, 0.24, 1.35, '#8c5630', 0, y, -12.4, 0, 0.05); for (const x of [-6.6, -2.2, 2.2, 6.6]) { k.bx(0.16, 0.85, 0.16, '#3a2a20', x, y - 0.5, -12.9); k.bx(0.16, 0.16, 1, '#3a2a20', x, y - 0.22, -12.5); } }
  for (let i = 0; i < 17; i++) { const x = -7.2 + i * 0.9, y = 4.42, t = i % 5; if (t === 0) sauce(k, x, -12.4, y, ['#d3231c', '#f3b20e', '#5a8f3a'][i % 3], '#fff6e6', 0.9); else if (t === 1) { k.cy(0.36, 0.95, '#cfe6ea', x, y + 0.48, -12.4, 0, 0, 'brillant'); k.cy(0.38, 0.16, '#c5312a', x, y + 1.02, -12.4); for (let q = 0; q < 6; q++) patateCrue(k, x + (r() - 0.5) * 0.4, y + 0.2 + q * 0.12, -12.1, 0.24); } else if (t === 2) { for (let q = 0; q < 6; q++) k.cy(0.46 - q * 0.012, 0.07, q % 2 ? '#fff6e6' : '#dfe7ea', x, y + 0.05 + q * 0.09, -12.4, 0, 0, 'brillant'); } else if (t === 3) { k.cy(0.3, 0.46, '#b5623a', x, y + 0.23, -12.4); for (let q = 0; q < 14; q++) k.bo(0.14 + r() * 0.1, ['#3f8a3a', '#57a648', '#2f6f35'][q % 3], x + (r() - 0.5) * 0.55, y + 0.55 + r() * 0.5, -12.4 + (r() - 0.5) * 0.4); } else cornet(k, x, y, -12.4, 0.85); }
  k.cy(0.06, 15, '#b9c3cb', 0, 3.45, -12.6, 0, Math.PI / 2, 'metal'); for (let i = 0; i < 9; i++) { const x = -6.4 + i * 1.6; k.cy(0.04, 1.1, '#8d98a1', x, 2.9, -12.5, 0, 0, 'metal'); if (i % 3 === 0) { k.cy(0.52, 0.14, '#2a2730', x, 1.95, -12.5, Math.PI / 2, 0, 'metal'); k.cy(0.44, 0.16, '#4a4650', x, 1.95, -12.48, Math.PI / 2, 0, 'metal'); } else if (i % 3 === 1) k.bo(0.34, '#dfe5ea', x, 2.15, -12.5, 0.8, 'metal', true); else for (let q = -2; q <= 2; q++) k.bx(0.05, 0.7, 0.04, '#dfe5ea', x + q * 0.1, 2.05, -12.5, 0, 'metal'); }
  k.txt('menu', 2.1, 2.6, -8.3, 8.9, -13.1); k.txt('regle', 2.6, 1.75, 8.1, 9.1, -13.1); k.txt('prix', 1.9, 1.8, 8.1, 5.9, -13.1); k.ra(10.6, 2, 0.3, '#7a1712', 0, 9.2, -13, 0, 0.1, 'brillant'); k.txt('enseigne', 9.6, 1.55, 0, 9.2, -12.8); k.txt('huile', 2.6, 0.76, 0, 0.88, 12.95, 0, -Math.PI / 2);
  for (let i = 0; i <= 20; i++) { const a = i / 20; k.bo(0.13, ['#ffe08a', '#ff8d6b', '#8fe0ff', '#b7f08a'][i % 4], -5.2 + a * 10.4, 8.02, -12.75, 1, 'lumiere', true); k.bo(0.13, ['#ffe08a', '#ff8d6b', '#8fe0ff', '#b7f08a'][(i + 2) % 4], -5.2 + a * 10.4, 10.38, -12.75, 1, 'lumiere', true); }
  for (const { geometry, lot } of k.fin()) { const m = new THREE.Mesh(geometry, lot === 'texte' ? P.mat : MAT[lot]); m.receiveShadow = true; m.castShadow = lot !== 'lumiere' && lot !== 'texte'; m.matrixAutoUpdate = false; G.add(m); }
  // carrelage du mur, un carreau à la fois
  const tg = new RoundedBoxGeometry(1.14, 0.56, 0.16, 1, 0.05), T = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ roughness: 0.2, envMapIntensity: 0.9 }), 19 * 20), M = new THREE.Matrix4(), C = new THREE.Color(); let n = 0; for (let y = 0; y < 20; y++) for (let x = 0; x < 19; x++) { M.makeTranslation(-10.8 + x * 1.2 + (y % 2) * 0.6, 0.9 + y * 0.62, -13.35); T.setMatrixAt(n, M); C.set(y < 5 ? '#1f8a86' : '#f3ead8').offsetHSL(0, 0, (r() - 0.5) * 0.07); T.setColorAt(n++, C); } T.receiveShadow = true; G.add(T);
  const joint = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), new THREE.MeshStandardMaterial({ color: '#a99c86', roughness: 1 })); joint.position.set(0, 6, -13.42); G.add(joint); return G;
}
// ---------- le trône de frites : colonne dorée qui sort de l'huile, au fond, au milieu
export const TRONE = [0, 3.1, -5.25], GRAND = 1.3;   // là où le roi s'assoit
export function trone() {
  const G = new THREE.Group(), k = new Bati(31), or = '#ffc526', rouge = '#c3141f', z = -5.05;
  k.cy(0.95, 5.2, or, 0, 0.2, z, 0, 0, 'metal'); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; k.cy(0.09, 5, '#ffe9a0', Math.cos(a) * 0.96, 0.2, z + Math.sin(a) * 0.96, 0, 0, 'metal'); } k.cy(1.55, 0.26, or, 0, 2.62, z, 0, 0, 'metal'); k.cy(1.36, 0.3, '#fff6e6', 0, 2.82, z, 0, 0, 'brillant'); k.cy(1.22, 0.12, rouge, 0, 3, z);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; k.bo(0.1, i % 2 ? '#ff4040' : '#4ab8ff', Math.cos(a) * 1.55, 2.62, z + Math.sin(a) * 1.55, 1, 'brillant', true); }
  k.ra(1.75, 0.34, 1.35, rouge, 0, 3.18, z, 0, 0.14); for (const c of [-1, 1]) { k.ra(0.3, 0.85, 1.4, or, c * 1.02, 3.5, z, 0, 0.12, 'metal'); k.ra(0.36, 0.16, 1.5, rouge, c * 1.02, 3.98, z, 0, 0.07); k.bo(0.24, or, c * 1.02, 4.06, z + 0.75, 1, 'metal', true); }
  // dossier : un grand cornet rouge et blanc, et des frites géantes en éventail
  for (let i = 0; i < 7; i++) k.ra(0.31, 1.75, 0.3, i % 2 ? '#fff6e6' : '#e8332c', -0.93 + i * 0.31, 4.1, z - 0.72, 0, 0.05, 'brillant'); k.ra(2.4, 0.2, 0.42, or, 0, 5, z - 0.72, 0, 0.08, 'metal');
  for (let i = 0; i < 9; i++) { const c = i - 4, h = 2.15 - Math.abs(c) * 0.2; k.dans(c * 0.235, 4.75, z - 0.74 - (i % 2) * 0.16, 0, () => k.geo(new RoundedBoxGeometry(0.27, h, 0.27, 2, 0.05), ['#ffd257', '#ffdf7e', '#f8bd3c'][i % 3], c * 0.16, h / 2, 0, 0, 0, -c * 0.085)); }
  for (const c of [-1, 1]) { k.cy(0.16, 1.7, or, c * 1.24, 4.3, z - 0.72, 0, 0, 'metal'); k.bo(0.27, '#ff3b30', c * 1.24, 5.3, z - 0.72, 1, 'brillant', true); }
  for (const { geometry, lot } of k.fin()) { const m = new THREE.Mesh(geometry, MAT[lot]); m.castShadow = m.receiveShadow = true; m.scale.setScalar(GRAND); m.position.set(0, TRONE[1] - 3.35 * GRAND, TRONE[2] + 5.05 * GRAND); G.add(m); } G.position.y = -8.4; G.visible = false; return G;
}
