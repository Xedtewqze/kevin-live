// Fabrique de décors : on empile des formes simples dans quelques gros maillages (peu d'appels de dessin, donc fluide sur téléphone).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const COURBE = { uB: { value: new THREE.Vector2(0, 0.0011) } };   // la route plonge et tourne au loin
export function courbe(m, grain = 0) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uB = COURBE.uB;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uB; varying vec3 vLp;')
      .replace('#include <project_vertex>', `vLp = position; vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      vec4 wB = modelMatrix * mvPosition; float qB = wB.z * wB.z; wB.x += uB.x * qB; wB.y -= uB.y * qB;
      mvPosition = viewMatrix * wB; gl_Position = projectionMatrix * mvPosition;`);
    if (grain) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLp;
      float hB(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float nB(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
        return mix(mix(mix(hB(i),hB(i+vec3(1,0,0)),f.x),mix(hB(i+vec3(0,1,0)),hB(i+vec3(1,1,0)),f.x),f.y),mix(mix(hB(i+vec3(0,0,1)),hB(i+vec3(1,0,1)),f.x),mix(hB(i+vec3(0,1,1)),hB(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= 1.0 + ${grain.toFixed(3)} * (nB(vLp * 1.7) + .7 * nB(vLp * 11.) - .85);`);
  };
  m.customProgramCacheKey = () => 'courbe' + grain; return m;
}
export const MAT = {
  mat: courbe(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), 0.22),
  brillant: courbe(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.05, envMapIntensity: 1.5 }), 0),
  metal: courbe(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.3 }), 0),
  verre: courbe(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.72, envMapIntensity: 1.3, emissive: '#ffffff', emissiveIntensity: 0.04 }), 0),
  feuille: courbe(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }), 0.2),
  lumiere: courbe(new THREE.MeshBasicMaterial({ vertexColors: true }), 0),
};
export function hasard(seed) { let a = (seed * 7919 + 13) | 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const lisse = (g) => { const n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)); n.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l); } return g; };
const G = {
  boite: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12), cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6), cone: new THREE.ConeGeometry(0.5, 1, 12), cone6: new THREE.ConeGeometry(0.5, 1, 6),
  boule: new THREE.IcosahedronGeometry(0.5, 1), grain: lisse(new THREE.IcosahedronGeometry(0.5, 0)), cyl5: new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, true), rond: new THREE.SphereGeometry(0.5, 14, 10),
  tuile: new THREE.CylinderGeometry(0.5, 0.42, 1, 5, 1, true, -Math.PI / 2, Math.PI),
  plan: new THREE.PlaneGeometry(1, 1), prisme: (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g; })(),
};
const RB = {};
function arrondi(w, h, d, r) { const k = [w, h, d, r].map(v => v.toFixed(2)).join('|'); return RB[k] || (RB[k] = new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01))); }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Matrix3(), _c = new THREE.Color();

export class Bati {
  constructor(seed = 1) { this.lots = {}; this.r = hasard(seed); this.pile = [new THREE.Matrix4()]; }
  // repère local : tout ce qui est ajouté dans fn est déplacé/tourné ensemble
  dans(x, y, z, ry, fn, s = 1) { const m = this.pile.at(-1).clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); this.pile.push(m); fn(this); this.pile.pop(); }
  geo(g, col, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, lot = 'mat', uv = null) {
    const L = this.lots[lot] || (this.lots[lot] = { p: [], n: [], c: [], i: [], u: [], k: 0 });
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)).premultiply(this.pile.at(-1)); _n.getNormalMatrix(_m); _c.set(col);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, j = lot === 'mat' ? 0.95 + this.r() * 0.1 : 1;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); L.p.push(_v.x, _v.y, _v.z);
      const ao = lot === 'mat' ? j * (0.72 + 0.28 * Math.min(1, Math.max(0, _v.y + 0.15) / 0.9)) : 1;   // coins sombres près du sol
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); L.n.push(_v.x, _v.y, _v.z);
      const k = _v.y < -0.5 && lot === 'mat' ? 0.6 : 1; L.c.push(_c.r * ao * k, _c.g * ao * k, _c.b * ao * k);
      if (uv) L.u.push(uv[0] + (uv[2] - uv[0]) * U.getX(i), uv[1] + (uv[3] - uv[1]) * U.getY(i));
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) L.i.push(L.k + g.index.getX(i)); else for (let i = 0; i < P.count; i++) L.i.push(L.k + i);
    L.k += P.count; return this;
  }
  bx(w, h, d, col, x, y, z, ry = 0, lot, rx = 0, rz = 0) { return this.geo(G.boite, col, x, y, z, rx, ry, rz, w, h, d, lot); }
  ra(w, h, d, col, x, y, z, ry = 0, r = 0.05, lot, rx = 0, rz = 0) { if (Math.min(w, h, d) < 0.2 || Math.max(w, h, d) < 0.5) return this.bx(w, h, d, col, x, y, z, ry, lot, rx, rz); return this.geo(arrondi(w, h, d, r), col, x, y, z, rx, ry, rz, 1, 1, 1, lot); }
  cy(r, h, col, x, y, z, rx = 0, rz = 0, lot, n = 12) { return this.geo(r < 0.06 ? G.cyl5 : n === 6 ? G.cyl6 : G.cyl, col, x, y, z, rx, 0, rz, r * 2, h, r * 2, lot); }
  co(r, h, col, x, y, z, rx = 0, rz = 0, lot, n = 12) { return this.geo(n === 6 ? G.cone6 : G.cone, col, x, y, z, rx, 0, rz, r * 2, h, r * 2, lot); }
  bo(r, col, x, y, z, sy = 1, lot, rond = false) { return this.geo(r < 0.12 ? G.grain : rond ? G.rond : G.boule, col, x, y, z, this.r() * 3, this.r() * 3, 0, r * 2, r * 2 * sy, r * 2, lot); }
  tu(w, l, col, x, y, z, rx, ry) { return this.geo(G.tuile, col, x, y, z, rx, ry, 0, w, l, w * 0.7); }
  pr(w, h, d, col, x, y, z, ry = 0) { return this.geo(G.prisme, col, x, y, z, 0, ry, 0, w, h, d); }
  txt(k, w, h, x, y, z, ry = 0, rx = 0, rz = 0) { return this.geo(G.plan, '#fff', x, y, z, rx, ry, rz, w, h, 1, 'texte', this.atlas[k] || [0, 0, 1, 1]); }
  // un maillage déjà coloré point par point
  brut(g, x = 0, y = 0, z = 0, ry = 0, s = 1, lot = 'mat') {
    const L = this.lots[lot] || (this.lots[lot] = { p: [], n: [], c: [], i: [], u: [], k: 0 }), P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color; _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(s, s, s)).premultiply(this.pile.at(-1)); _n.getNormalMatrix(_m);
    for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(_m); L.p.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); L.n.push(_v.x, _v.y, _v.z); L.c.push(K.getX(i), K.getY(i), K.getZ(i)); }
    if (g.index) for (let i = 0; i < g.index.count; i++) L.i.push(L.k + g.index.getX(i)); else for (let i = 0; i < P.count; i++) L.i.push(L.k + i); L.k += P.count; return this; }
  // -> liste de { geometry, lot }
  fin() { return Object.entries(this.lots).map(([lot, L]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(L.c, 3)); if (L.u.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(L.u, 2)); g.setIndex(L.i); return { geometry: g, lot }; }); }
}

// planche de textes : { cle: [texte, fond, encre, largeur/hauteur] } -> texture + coordonnées
export function planche(T, taille = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = taille; const g = c.getContext('2d'), uv = {}; let x = 0, y = 0, H = 0;
  for (const [k, [t, fond, encre, ratio = 4, style]] of Object.entries(T)) {
    const h = style === 'affiche' ? 190 : 84, w = Math.round(h * ratio); if (x + w > taille) { x = 0; y += H + 4; H = 0; } H = Math.max(H, h);
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = fond; g.fillRect(0, 0, w, h); g.strokeStyle = encre; g.lineWidth = 4; if (style !== 'nu') g.strokeRect(6, 6, w - 12, h - 12);
    const L = t.split('\n'); let s = (h * 0.74) / L.length; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = encre;
    for (;;) { g.font = `900 ${s}px M, sans-serif`; if (s < 9 || Math.max(...L.map(l => g.measureText(l).width)) < w * 0.88) break; s -= 2; }
    L.forEach((l, i) => g.fillText(l, w / 2, h * 0.52 + (i - (L.length - 1) / 2) * s * 1.08)); g.restore();
    uv[k] = [(x + 1) / taille, 1 - (y + h - 1) / taille, (x + w - 1) / taille, 1 - (y + 1) / taille]; x += w + 4;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { uv, mat: courbe(new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })) };
}
