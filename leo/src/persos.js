// Les personnages officiels (modèles détaillés, visages naturels), allégés pour tourner en direct, et leurs accessoires.
// Fichiers persos/*.bin : fabriqués par outils/cuire-persos.mjs à partir des modèles d'origine.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, fitText } from './dessin.js';
import { Bati, COURBE } from './bati.js';

let IDX = null, texVis, geoVis = {}; const FAITS = {}, MATS = {};
// matière : couleurs d'origine + trame du tissu, mèches et liseré de lumière, comme le moteur des vidéos
function matiere(map) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: !map, map: map || null, roughness: 0.8, envMapIntensity: 0.3 });
  m.onBeforeCompile = (s) => { s.uniforms.uB = COURBE.uB;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uB; varying vec3 vP0; varying vec3 vN0;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvN0 = objectNormal; vP0 = position;')
      .replace('#include <project_vertex>', 'vec4 wB = modelMatrix * vec4(transformed, 1.0); float qB = wB.z * wB.z; wB.x += uB.x * qB; wB.y -= uB.y * qB; vec4 mvPosition = viewMatrix * wB; gl_Position = projectionMatrix * mvPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP0; varying vec3 vN0;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 a = abs(normalize(vN0)); vec2 u = a.x > a.y && a.x > a.z ? vP0.zy : a.y > a.z ? vP0.xz : vP0.xy;
        #ifdef USE_COLOR_ALPHA
          float genre = vColor.a; float gros = sin(u.x * 23. + u.y * 17.) * sin(u.y * 29. - u.x * 11.);
          if (genre > .5 && genre < .8) { vec2 q = u * 95.; float net = clamp(1. - length(fwidth(q)) * .9, 0., 1.); diffuseColor.rgb *= (1. - .12 * net * (.5 + .5 * sin(q.x * 6.2832) * sin(q.y * 6.2832))) * (.96 + .07 * gros); }
          if (genre < .5) { float q = (a.x > a.z ? vP0.z : vP0.x) * 80. + 1.6 * sin(vP0.y * 22.); float net = clamp(1. - fwidth(q) * .8, 0., 1.); diffuseColor.rgb *= (1. - .24 * net * pow(.5 + .5 * sin(q * 6.2832), 2.)); }
        #endif
      }`)
      .replace('#include <opaque_fragment>', 'outgoingLight += pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 3.) * (diffuseColor.rgb * .6 + .08) * .32;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'perso' + !!map; return m;
}
export async function charger(suivi = () => {}) {
  IDX = await (await fetch('persos/persos.json')).json(); const ids = Object.keys(IDX.persos), L = new THREE.TextureLoader(); let n = 0;
  MATS.corps = matiere(); texVis = await L.loadAsync('persos/visages.webp'); texVis.colorSpace = THREE.SRGBColorSpace; texVis.flipY = false; texVis.anisotropy = 4;
  MATS.visage = new THREE.MeshStandardMaterial({ map: texVis, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, emissive: '#ffffff', emissiveMap: texVis, emissiveIntensity: 0.4 });
  { const base = matiere(texVis); MATS.visage.onBeforeCompile = base.onBeforeCompile; MATS.visage.customProgramCacheKey = () => 'visage'; }
  await Promise.all(ids.map(async (id) => { const f = IDX.persos[id], buf = await (await fetch('persos/' + id + '.bin')).arrayBuffer(); const o = { f, geos: {} };
    if (f.image) { const t = await L.loadAsync('persos/' + id + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; o.meches = matiere(t); o.meches.color.set(f.teinte || '#ffffff'); }
    for (const [k, l] of Object.entries(f.lots)) { const g = new THREE.BufferGeometry(), P = new Float32Array(l.nv * 3), S = new Int16Array(buf, l.p, l.nv * 3); for (let i = 0; i < P.length; i++) P[i] = S[i] / 16000; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, l.n, l.nv * 3), 3, true)); const c8 = new Uint8Array(buf, l.c, l.nv * 4), C = new Float32Array(l.nv * 4), lin = (x) => { x /= 255; return x < 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; for (let i = 0; i < C.length; i++) C[i] = i % 4 === 3 ? c8[i] / 255 : lin(c8[i]); if (k !== 'meches') g.setAttribute('color', new THREE.BufferAttribute(C, 4)); if (l.uv !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, l.uv, l.nv * 2), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, l.i, l.ni), 1)); o.geos[k] = g; }
    FAITS[id] = o; suivi(++n / ids.length); }));
}
// visage : même plan pour tous, on change juste la case de la planche d'expressions
function visageGeo(id, expr) { const k = id + expr; if (geoVis[k]) return geoVis[k]; const g = FAITS[id].geos.visage.clone(), u = g.attributes.uv.clone(), i = Math.max(0, IDX.visages.indexOf(expr)); g.deleteAttribute('color'); for (let q = 0; q < u.count; q++) u.setXY(q, ((i % 4) + 0.004 + u.getX(q) * 0.992) / 4, (Math.floor(i / 4) + 0.004 + u.getY(q) * 0.992) / 4); g.setAttribute('uv', u); return (geoVis[k] = g); }
export function perso(id, taille = 1.13) {
  const o = FAITS[id], F = o.f, V = (k, p) => new THREE.Vector3(...F.os[k]).sub(p ? new THREE.Vector3(...F.os[p]) : new THREE.Vector3()), G = () => new THREE.Group(), root = G(), body = G(), os = { torse: G(), tete: G(), bg: G(), bd: G(), jg: G(), jd: G() }; root.add(body); body.add(os.torse, os.jg, os.jd); os.torse.add(os.tete, os.bg, os.bd);
  os.torse.position.copy(V('torse')); for (const k of ['jg', 'jd']) os[k].position.copy(V(k)); for (const k of ['tete', 'bg', 'bd']) os[k].position.copy(V(k, 'torse')); let vis = null;
  for (const [k, g] of Object.entries(o.geos)) { if (k === 'visage') { vis = new THREE.Mesh(visageGeo(id, 'sourire'), MATS.visage); vis.renderOrder = 2; vis.frustumCulled = false; os.tete.add(vis); continue; } const m = new THREE.Mesh(g, k === 'meches' ? o.meches : MATS.corps); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; os[F.lots[k].os].add(m); }
  root.scale.setScalar(taille); const main = (k) => { const h = G(); h.position.set(...F.main[k]); os[k].add(h); return h; }; let ex = '';
  return { id, taille, root, body, torso: os.torse, head: os.tete, lArm: os.bg, rArm: os.bd, lLeg: os.jg, rLeg: os.jd, mainD: main('bd'), mainG: main('bg'), expr(e) { if (e !== ex) { ex = e; vis.geometry = visageGeo(id, e); } } };
}
// ---------- les accessoires
// matière : couleurs des blocs, grain léger du tissu et liseré de lumière sur les bords
function matiereObjet(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, envMapIntensity: 0.4, ...o });
  m.onBeforeCompile = (s) => { s.uniforms.uB = COURBE.uB;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uB; varying vec3 vP0; varying vec3 vN0;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvN0 = objectNormal; vP0 = position;')
      .replace('#include <project_vertex>', 'vec4 wB = modelMatrix * vec4(transformed, 1.0); float qB = wB.z * wB.z; wB.x += uB.x * qB; wB.y -= uB.y * qB; vec4 mvPosition = viewMatrix * wB; gl_Position = projectionMatrix * mvPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP0; varying vec3 vN0;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 a = abs(normalize(vN0)); vec2 u = a.x > a.y && a.x > a.z ? vP0.zy : a.y > a.z ? vP0.xz : vP0.xy; vec2 q = u * 70.; float net = clamp(1. - length(fwidth(q)) * .9, 0., 1.);
        diffuseColor.rgb *= (1. - .07 * net * (.5 + .5 * sin(q.x * 6.2832) * sin(q.y * 6.2832))) * (.97 + .05 * sin(u.x * 23. + u.y * 17.) * sin(u.y * 29. - u.x * 11.)); }`)
      .replace('#include <opaque_fragment>', 'outgoingLight += pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 3.) * (diffuseColor.rgb * .6 + .08) * .35;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'bloc'; return m;
}
const MATP = { mat: matiereObjet(), brillant: matiereObjet({ roughness: 0.22, envMapIntensity: 1.3 }), lumiere: new THREE.MeshBasicMaterial({ vertexColors: true }) };

const RB = {}; const bloc = (b, w, h, d, col, x, y, z, o = {}) => { const k = [w, h, d, o.r ?? 0.035].map(v => v.toFixed(3)).join(); const g = RB[k] ||= new RoundedBoxGeometry(w, h, d, 2, Math.min(o.r ?? 0.035, w / 2.05, h / 2.05, d / 2.05)); b.geo(g, col, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, 1, 1, 1, o.lot || 'mat'); };
const sombre = (c, k = 0.78) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
const piece = (fn) => { const b = new Bati(3); b.pile = [new THREE.Matrix4().makeTranslation(0, 2, 0)]; fn(b); return b.fin().map(({ geometry, lot }) => { geometry.translate(0, -2, 0); return { geometry, lot }; }); };
const poser = (L) => { const g = new THREE.Group(); for (const { geometry, lot } of L) { const m = new THREE.Mesh(geometry, MATP[lot]); m.castShadow = lot !== 'lumiere'; m.receiveShadow = true; m.frustumCulled = false; g.add(m); } return g; };

// ---------- les outils
const outil = (fn) => poser(piece(fn)), met = '#c9ced8';
// l'aspirateur : le tube part de la main vers l'avant (axe -y), la brosse a des yeux et des dents
function yeuxFaches(b, x, y, z, k, ry = 0) { b.dans(x, y, z, ry, () => { for (const s of [-1, 1]) { b.bo(0.085 * k, '#ffffff', s * 0.11 * k, 0, 0, 1, 'brillant', true); b.bo(0.04 * k, '#14121c', s * 0.1 * k, -0.01 * k, 0.07 * k, 1, 'brillant', true); bloc(b, 0.17 * k, 0.045 * k, 0.05 * k, '#8f1620', s * 0.11 * k, 0.085 * k, 0.05 * k, { rz: s * 0.45, r: 0.01 }); } }); }
function brosse(b, y) { bloc(b, 0.62, 0.2, 0.3, '#e0302a', 0, y, 0, { r: 0.06, lot: 'brillant' }); bloc(b, 0.66, 0.06, 0.34, '#2b2b33', 0, y - 0.11, 0); bloc(b, 0.64, 0.03, 0.05, '#ffd23a', 0, y + 0.03, 0.15); for (let i = 0; i < 8; i++) { b.co(0.032, 0.09, '#ffffff', -0.26 + i * 0.074, y - 0.18, 0.13, Math.PI, 0, 'mat', 6); b.co(0.032, 0.09, '#ffffff', -0.26 + i * 0.074, y - 0.18, -0.13, Math.PI, 0, 'mat', 6); } b.dans(0, y, 0, 0, () => { for (const s of [-1, 1]) { b.bo(0.075, '#ffffff', s * 0.13, 0.05, 0.17, 1, 'brillant', true); b.bo(0.036, '#14121c', s * 0.12, 0.03, 0.235, 1, 'brillant', true); bloc(b, 0.15, 0.04, 0.05, '#7a1018', s * 0.13, 0.125, 0.2, { rz: s * 0.45, r: 0.01 }); } }); }
const aspirateur = () => outil(b => { b.cy(0.05, 0.62, met, 0, -0.28, 0, 0, 0, 'brillant'); b.cy(0.066, 0.1, '#2b2b33', 0, 0.02, 0); b.cy(0.066, 0.06, '#e0302a', 0, -0.3, 0); b.cy(0.075, 0.12, '#2b2b33', 0, -0.56, 0); brosse(b, -0.68); });
const cuve = () => outil(b => { bloc(b, 0.42, 0.2, 0.3, '#2b2b33', 0, 0.06, -0.33, { r: 0.05 }); b.cy(0.19, 0.34, '#9adcf2', 0, 0.32, -0.33, 0, 0, 'brillant'); b.cy(0.2, 0.05, '#e0302a', 0, 0.17, -0.33, 0, 0, 'brillant'); bloc(b, 0.42, 0.17, 0.34, '#e0302a', 0, 0.55, -0.33, { r: 0.07, lot: 'brillant' }); bloc(b, 0.2, 0.05, 0.04, '#ffd23a', 0, 0.56, -0.505); for (let i = 0; i < 9; i++) b.bo(0.045, ['#8a7a6a', '#ffd23a', '#ff7fa8', '#6a5f52'][i % 4], Math.cos(i * 2.4) * 0.1, 0.2 + i * 0.022, -0.33 + Math.sin(i * 2.4) * 0.1); for (const s of [-1, 1]) { bloc(b, 0.06, 0.06, 0.34, '#2b2b33', s * 0.17, 0.6, -0.02); bloc(b, 0.06, 0.4, 0.04, '#2b2b33', s * 0.17, 0.4, 0.165); } for (let i = 0; i < 9; i++) { const u = i / 8; b.cy(0.055, 0.07, i % 2 ? '#4a4a56' : '#2b2b33', 0.2 + Math.sin(u * 2.6) * 0.24, 0.5 - u * 0.42, -0.34 + u * 0.3, 0.7, 0.9 - u); } });
// la grande bouche d'aspiration, quand il est attrapé : ouverte vers -x
export const bouche = () => outil(b => { for (let i = 0; i < 5; i++) b.cy(0.37 - i * 0.045, 0.085, i % 2 ? '#c01f24' : '#e0302a', 0.04 + i * 0.08, 0, 0, 0, Math.PI / 2, 'brillant'); b.cy(0.41, 0.07, '#2b2b33', 0, 0, 0, 0, Math.PI / 2); b.cy(0.36, 0.075, '#3a0a10', -0.004, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.co(0.05, 0.13, '#ffffff', -0.07, Math.sin(a) * 0.35, Math.cos(a) * 0.35, 0, Math.PI / 2, 'mat', 6); } for (let i = 0; i < 17; i++) { const u = i / 16, q = 1 - u, x = q * q * 0.42 + 2 * q * u * 1.02 + u * u * 0.6, y = -2 * q * u * 0.42 + u * u * 0.36, dx = 2 * q * 0.6 + 2 * u * -0.42, dy = -2 * q * 0.42 + 2 * u * 0.78; b.cy(0.078, 0.085, i % 2 ? '#4a4a56' : '#2b2b33', x, y, 0, 0, Math.atan2(dy, dx) - Math.PI / 2); } b.cy(0.07, 0.34, met, 0.56, 0.44, 0, 0, 0.45, 'brillant'); for (const s of [-1, 1]) { b.bo(0.1, '#ffffff', 0.14 + s * 0.11, 0.3, 0.16, 1, 'brillant', true); b.bo(0.048, '#14121c', 0.12 + s * 0.11, 0.3, 0.245, 1, 'brillant', true); bloc(b, 0.19, 0.055, 0.06, '#7a1018', 0.14 + s * 0.12, 0.4, 0.2, { rz: s * 0.45, r: 0.01 }); } });
const rouleau = () => outil(b => { b.cy(0.09, 0.56, '#e0aa70', 0, -0.05, 0.1, 0, Math.PI / 2); for (const s of [-1, 1]) { b.cy(0.04, 0.17, '#a86a34', s * 0.36, -0.05, 0.1, 0, Math.PI / 2); b.cy(0.05, 0.03, '#d9302a', s * 0.29, -0.05, 0.1, 0, Math.PI / 2); } });
const louche = () => outil(b => { b.cy(0.032, 0.75, met, 0, 0, 0.3, Math.PI / 2, 0, 'brillant'); b.bo(0.16, met, 0, 0.02, 0.74, 0.7, 'brillant', true); b.cy(0.045, 0.18, '#d9302a', 0, 0, 0.0, Math.PI / 2); });
const balai = () => outil(b => { b.cy(0.04, 1.1, '#b87a40', 0, 0, 0.3, Math.PI / 2); bloc(b, 0.5, 0.12, 0.14, '#2f8ff0', 0, 0, 0.85); for (let i = 0; i < 7; i++) bloc(b, 0.06, 0.1, 0.28, i % 2 ? '#f2d38a' : '#ffe6ab', -0.2 + i * 0.066, 0, 1.02); });
const armer = (c, o) => { o.rotation.set(0.25, 0, 0); c.mainD.add(o); c.outil = o; return c; };

export const leo = () => perso(LEO, 1.13);
export const maman = () => { const c = perso('chloe', 1.27), a = aspirateur(); a.scale.setScalar(1.1); c.mainD.add(a); c.outil = a; c.aspi = true; const v = cuve(); v.position.z = 0.03; c.torso.add(v); return c; };
export const papa = () => perso('oscar', 4.6);
export const papi = () => perso('andre', 1.2);
const AUTRES = [['salma', rouleau], ['leonie', louche], ['salma', balai]]; let nm = 0; const OUTILS = {};
// les pièces des outils des autres mères sont partagées : rien à refaire (ni à jeter) à chaque abonné
export function autreMere(nom) { const [id, f] = AUTRES[nm++ % 3], c = armer(perso(id, 1.2), (OUTILS[nm % 3] ||= f()).clone()); c.etiquette = etiquette('Mère de ' + nom, '#ff7a6a'); c.root.add(c.etiquette); c.expr('explosion'); return c; }
const LEO = 'tom', COPAINS = ['eva', 'axel', 'lila', 'ilyes', 'yumi', 'theo', 'jules']; let nb = 0;
export function coureur(nom) { const c = perso(COPAINS[nb++ % COPAINS.length], 1.0); c.etiquette = etiquette(nom); c.root.add(c.etiquette); c.expr(nb % 2 ? 'euphorie' : 'fou-rire'); return c; }
export function etiquette(nom, fond = '#ffd23a') {
  const t = canvasTex(512, 128, (g, W, H) => { g.font = '900 58px M'; const w = Math.min(W - 8, g.measureText(nom).width + 64); g.fillStyle = '#14121c'; g.beginPath(); g.roundRect((W - w) / 2, 14, w, 100, 30); g.fill(); g.fillStyle = fond; g.beginPath(); g.roundRect((W - w) / 2 + 8, 22, w - 16, 84, 24); g.fill(); fitText(g, nom, W / 2, 67, w - 40, 56, 900, '#14121c'); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, toneMapped: false, fog: false })); s.scale.set(1.3, 0.325, 1); s.position.y = 2.05; return s;
}
// course : p = phase, k = énergie ; o : panique, arme, frappe, regard
export function courir(c, p, k = 1, o = {}) {
  const s = Math.sin(p), a = 1.05 * k; c.lLeg.rotation.x = s * a; c.rLeg.rotation.x = -s * a; c.body.position.y = Math.abs(Math.cos(p)) * 0.1 * k; c.torso.rotation.set(0.18 * k, s * 0.1, Math.cos(p) * 0.035);
  if (o.panique) { c.lArm.rotation.set(-2.75 + Math.sin(p * 2) * 0.3, 0, -0.25); c.rArm.rotation.set(-2.75 + Math.cos(p * 2) * 0.3, 0, 0.25); } else { c.lArm.rotation.set(-s * 1.15 * k, 0, -0.08); c.rArm.rotation.set(s * 1.15 * k, 0, 0.08); }
  if (o.arme && c.aspi) { const b = Math.sin(p * 0.5) * 0.22; c.rArm.rotation.set(-1.2 - (o.frappe || 0) * 0.35, 0, -0.18 + b); c.lArm.rotation.set(-1.25, 0, 0.62 + b); } else if (o.arme) c.rArm.rotation.set(-2.5 + Math.sin(p * 0.5) * 0.35 + (o.frappe || 0) * 1.6, 0, 0.12);
  c.head.rotation.set(-0.12 + Math.sin(p * 2) * 0.04, o.regard || 0, Math.sin(p) * 0.04);
}
// danses : p = temps en battements ; meneur = devant, sinon danseur du fond
export function danser(c, cle, p, meneur = true) {
  const s = Math.sin(p * Math.PI), r = Math.abs(s); for (const o of [c.torso, c.body, c.head, c.lLeg, c.rLeg, c.lArm, c.rArm]) o.rotation.set(0, 0, 0);
  if (cle === 'disco') {   // le doigt en l'air puis vers le sol, la hanche suit
    const m = Math.floor(p / 4) % 2 ? -1 : 1, haut = Math.floor(p) % 2 === 0, u = Math.min(1, (p % 1) * 4), v = haut ? u : 1 - u, B = m > 0 ? c.rArm : c.lArm, A = m > 0 ? c.lArm : c.rArm; c.body.position.y = -0.04 + Math.abs(Math.cos(p * Math.PI)) * 0.06; c.body.rotation.z = -s * 0.07; c.torso.rotation.set(0.02, m * (v - 0.5) * 0.5, m * (0.5 - v) * 0.22);
    B.rotation.set(-0.35 - v * 0.3, 0, m * (-0.55 + v * 3.1)); A.rotation.set(0.35, 0, -m * 0.75); c.lLeg.rotation.set(-0.15 - (m > 0 ? 0 : r * 0.35), 0, -0.24); c.rLeg.rotation.set(-0.15 - (m > 0 ? r * 0.35 : 0), 0, 0.24); c.head.rotation.set(-0.08 - v * 0.14, m * (v - 0.3) * 0.55, s * 0.08); if (!meneur) c.body.position.y += r * 0.05;
  } else {   // le robot : tout bouge par à-coups, un membre à la fois
    const q = (x) => { const a = Math.floor(x), f = Math.min(1, (x - a) * 5); return [a, f]; }, [n, f] = q(p), P = [[-1.57, 0, 1.57, 0], [-1.57, -1.57, 0, 0.35], [0, -1.57, -1.57, -0.35], [1.1, 0, -1.57, 0], [-2.9, 0, 0, 0.3], [0, 0, -2.9, -0.3], [-1.57, 0, -1.57, 0], [0.6, 0, 0.6, 0]], a = P[((n + 7) % 8)], b = P[n % 8], k = (i) => a[i] + (b[i] - a[i]) * f, t = Math.sin(Math.min(1, f) * 3.14) * 0.03;
    c.lArm.rotation.set(k(0), 0, -0.1); c.rArm.rotation.set(k(2), 0, 0.1); c.torso.rotation.set(0, k(3), t); c.head.rotation.set(0, -k(3) * 1.5, 0); c.body.rotation.y = k(3) * 0.6; c.body.position.y = (n % 2 ? 0.03 : 0) - t; c.lLeg.rotation.x = n % 2 ? -0.3 * f : -0.3 * (1 - f); c.rLeg.rotation.x = n % 2 ? -0.3 * (1 - f) : -0.3 * f; }
}
export function danseur(id) { const c = perso(id, 1.1); c.expr('euphorie'); return c; }
// le caddie fou du supermarché
export function caddie() {
  const g = new THREE.Group(), f = outil(b => { const fer = '#dfe4ec'; for (let j = 0; j < 5; j++) { for (const s of [-1, 1]) b.bx(0.03, 0.03, 1.0 + j * 0.03, fer, s * (0.34 + j * 0.018), 0.55 + j * 0.13, 0, 0, 'brillant'); for (const s of [-1, 1]) b.bx(0.7 + j * 0.036, 0.03, 0.03, fer, 0, 0.55 + j * 0.13, s * (0.5 + j * 0.015), 0, 'brillant'); } for (let i = 0; i < 9; i++) { for (const s of [-1, 1]) b.bx(0.02, 0.54, 0.02, fer, s * 0.375, 0.81, -0.48 + i * 0.12, 0, 'brillant'); if (i < 7) for (const s of [-1, 1]) b.bx(0.02, 0.54, 0.02, fer, -0.33 + i * 0.11, 0.81, s * 0.53, 0, 'brillant'); } b.bx(0.7, 0.03, 1.0, fer, 0, 0.53, 0, 0, 'brillant'); bloc(b, 0.86, 0.09, 0.1, '#e0302a', 0, 1.15, -0.62); for (const s of [-1, 1]) { b.bx(0.04, 0.16, 0.14, fer, s * 0.38, 1.1, -0.55, 0, 'brillant'); b.bx(0.05, 0.05, 0.95, '#9aa2b0', s * 0.28, 0.24, 0, 0, 'brillant'); for (const q of [-1, 1]) { b.bx(0.04, 0.3, 0.04, fer, s * 0.28, 0.39, q * 0.42); b.cy(0.1, 0.07, '#2b2b33', s * 0.28, 0.1, q * 0.44, 0, Math.PI / 2); b.cy(0.05, 0.08, '#ffd23a', s * 0.28, 0.1, q * 0.44, 0, Math.PI / 2); } }
    [['#ffd23a', 0.26, 0.5, 0.18], ['#e0302a', 0.24, 0.42, 0.2], ['#2fae5a', 0.3, 0.36, 0.2], ['#3fc1ff', 0.2, 0.55, 0.16], ['#ff8fb5', 0.28, 0.4, 0.2]].forEach(([c, w, h, d], i) => bloc(b, w, h, d, c, -0.18 + (i % 3) * 0.19, 0.9 + (i % 2) * 0.1, -0.25 + Math.floor(i / 2) * 0.24, { rz: (i - 2) * 0.1, ry: i })); b.cy(0.08, 0.5, '#e8b46a', 0.2, 1.2, 0.2, 0.3, 0.3); b.bo(0.13, '#5fae44', -0.2, 1.12, 0.32); b.cy(0.07, 0.3, '#ffffff', 0.05, 1.2, -0.2);
    bloc(b, 0.74, 0.3, 0.08, '#8f1620', 0, 0.72, 0.56, { r: 0.05 }); for (let i = 0; i < 7; i++) { b.co(0.05, 0.13, '#ffffff', -0.29 + i * 0.097, 0.8, 0.61, Math.PI, 0, 'mat', 6); b.co(0.05, 0.13, '#ffffff', -0.29 + i * 0.097, 0.63, 0.61, 0, 0, 'mat', 6); } yeuxFaches(b, 0, 1.06, 0.58, 1.7); }); g.add(f); g.userData = { f }; return g;
}
export function animCaddie(g, p) { const f = g.userData.f, s = Math.sin(p); f.rotation.set(-Math.max(0, s) * 0.28, 0, Math.cos(p * 0.5) * 0.09); f.position.y = Math.max(0, s) * 0.16; }
