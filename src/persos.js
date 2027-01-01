// Les personnages officiels de la série (modèles du quartier, visages naturels), allégés pour tourner en direct.
// Fichiers persos/*.bin : fabriqués par outils/cuire-persos.mjs à partir des modèles d'origine.
import * as THREE from 'three';
import { canvasTex, fitText } from './dessin.js';
import { MAT, Bati, COURBE } from './bati.js';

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
const lot = (b) => { const g = new THREE.Group(); for (const { geometry, lot } of b.fin()) { geometry.translate(0, -1, 0); const m = new THREE.Mesh(geometry, MAT[lot]); m.castShadow = true; g.add(m); } return g; };
const outil = (fn) => { const b = new Bati(3); b.pile = [new THREE.Matrix4().makeTranslation(0, 1, 0)]; fn(b); return lot(b); };
export const pantoufle = () => outil(b => { b.ra(0.24, 0.07, 0.56, '#f7d9e6', 0, 0, 0, 0, 0.035); b.ra(0.27, 0.2, 0.3, '#ff6fa5', 0, 0.09, 0.13, 0, 0.08); for (let i = 0; i < 16; i++) b.bo(0.045, '#fff3f8', Math.sin(i / 16 * 6.28) * 0.12, 0.1 + Math.cos(i / 16 * 6.28) * 0.08, -0.03); b.bo(0.08, '#ffffff', 0, 0.22, 0.15); });
const rouleau = () => outil(b => { b.cy(0.1, 0.62, '#d9a066', 0, 0, 0.1, 0, Math.PI / 2); for (const s of [-1, 1]) b.cy(0.045, 0.2, '#a86a34', s * 0.4, 0, 0.1, 0, Math.PI / 2); });
const louche = () => outil(b => { b.cy(0.035, 0.8, '#c9ccd6', 0, 0, 0.3, Math.PI / 2, 0, 'brillant'); b.bo(0.17, '#c9ccd6', 0, 0.02, 0.76, 0.7, 'brillant', true); });
const balai = () => outil(b => { b.cy(0.04, 1.2, '#a86a34', 0, 0, 0.3, Math.PI / 2); b.ra(0.5, 0.12, 0.14, '#d9302a', 0, 0, 0.9, 0, 0.04); for (let i = 0; i < 6; i++) b.bx(0.07, 0.1, 0.3, '#f2d38a', -0.2 + i * 0.08, 0, 1.08); });
const armer = (c, o, k = 1.25) => { o.scale.setScalar(k); o.position.set(0, -0.04, 0.1); o.rotation.set(0.25, 0, 0); c.mainD.add(o); c.outil = o; return c; };
export const kevin = () => perso('liam', 1.13);
export const maman = () => armer(perso('nora', 1.26), pantoufle(), 1.5);
export const papa = () => perso('idris', 4.6);
export const mamie = () => perso('rita', 1.2);
const AUTRES = [['chloe', rouleau], ['salma', louche], ['yumi', balai]]; let nm = 0;
export function autreMere(nom) { const [id, f] = AUTRES[nm++ % 3], c = armer(perso(id, 1.2), f(), 1.2); c.etiquette = etiquette('Mère de ' + nom, '#ff7a6a'); c.root.add(c.etiquette); c.etiquette.position.y = 1.95; c.expr('explosion'); return c; }
const COPAINS = ['mila', 'yanis', 'nina', 'malo', 'yara', 'tao', 'romy', 'awa']; let nb = 0;
export function coureur(nom) { const c = perso(COPAINS[nb++ % COPAINS.length], 1.0); c.etiquette = etiquette(nom); c.etiquette.position.y = 1.95; c.root.add(c.etiquette); c.expr(nb % 2 ? 'euphorie' : 'fou-rire'); return c; }
export function etiquette(nom, fond = '#ffd23a') {
  const t = canvasTex(512, 128, (g, W, H) => { g.font = '900 58px M'; const w = Math.min(W - 8, g.measureText(nom).width + 64); g.fillStyle = '#14121c'; g.beginPath(); g.roundRect((W - w) / 2, 14, w, 100, 30); g.fill(); g.fillStyle = fond; g.beginPath(); g.roundRect((W - w) / 2 + 8, 22, w - 16, 84, 24); g.fill(); fitText(g, nom, W / 2, 67, w - 40, 56, 900, '#14121c'); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, toneMapped: false, fog: false })); s.scale.set(1.7, 0.425, 1); s.position.y = 1.98; return s;
}
// course : p = phase, k = énergie ; o : panique, arme, frappe, regard
export function courir(c, p, k = 1, o = {}) {
  const s = Math.sin(p), a = 1.0 * k; c.lLeg.rotation.x = s * a; c.rLeg.rotation.x = -s * a; c.body.position.y = Math.abs(Math.cos(p)) * 0.1 * k; c.torso.rotation.set(0.18 * k, s * 0.1, Math.cos(p) * 0.035);
  if (o.panique) { c.lArm.rotation.set(-2.75 + Math.sin(p * 2) * 0.3, 0, -0.25); c.rArm.rotation.set(-2.75 + Math.cos(p * 2) * 0.3, 0, 0.25); } else { c.lArm.rotation.set(-s * 1.15 * k, 0, -0.08); c.rArm.rotation.set(s * 1.15 * k, 0, 0.08); }
  if (o.arme) c.rArm.rotation.set(-2.5 + Math.sin(p * 0.5) * 0.35 + (o.frappe || 0) * 1.6, 0, 0.12);
  c.head.rotation.set(-0.12 + Math.sin(p * 2) * 0.04, o.regard || 0, Math.sin(p) * 0.04);
}
// danses : p = temps en battements ; meneur = devant, sinon danseur du fond
export function danser(c, cle, p, meneur = true) {
  const s = Math.sin(p * Math.PI), r = Math.abs(s), q = Math.sin(p * Math.PI * 2); c.torso.rotation.set(0, 0, 0); c.body.rotation.set(0, 0, 0); c.head.rotation.set(0, 0, 0); c.lLeg.rotation.set(0, 0, 0); c.rLeg.rotation.set(0, 0, 0);
  if (cle === 'soleil' && meneur) {   // genou levé, buste qui bascule, grand bras tendu
    c.body.position.y = -0.17 + r * 0.13; c.body.rotation.z = 0.1 + s * 0.17; c.body.rotation.y = -0.18 + s * 0.12; c.torso.rotation.set(0.1 - r * 0.1, s * 0.2, s * 0.12);
    c.lLeg.rotation.set(-1.0 - s * 0.35, 0, -0.32); c.rLeg.rotation.set(-0.15 + s * 0.25, 0, 0.62); c.lArm.rotation.set(-0.5 + q * 0.2, 0, -1.0 - s * 0.25); c.rArm.rotation.set(-0.45, 0, 1.75 + s * 0.3); c.head.rotation.set(-0.12, s * 0.12, -s * 0.16);
  } else if (cle === 'soleil') {   // au fond : un bras en l'air, puis l'autre
    c.body.position.y = r * 0.1; c.body.rotation.z = s * 0.1; c.lArm.rotation.set(-0.15, 0, -1.35 - s * 1.35); c.rArm.rotation.set(-0.15, 0, 1.35 - s * 1.35); c.lLeg.rotation.z = -0.14; c.rLeg.rotation.z = 0.14; c.head.rotation.z = -s * 0.12;
  } else {   // « allô doudou » : jambes bien écartées, mains sur les cuisses, tout le corps rebondit d'un côté à l'autre
    const b = Math.abs(q); c.body.position.y = -0.1 - b * 0.06; c.body.position.x = s * 0.09; c.body.rotation.z = -s * 0.07; c.body.rotation.y = s * 0.1; c.torso.rotation.set(0.17 + b * 0.05, s * 0.1, s * 0.13);
    c.lLeg.rotation.set(-0.25 - b * 0.1, 0, -0.56 + s * 0.12); c.rLeg.rotation.set(-0.25 - b * 0.1, 0, 0.56 + s * 0.12); c.lArm.rotation.set(-0.5 - b * 0.08, 0, -0.3 - s * 0.1); c.rArm.rotation.set(-0.5 - b * 0.08, 0, 0.3 - s * 0.1); c.head.rotation.set(-0.12 + b * 0.05, -s * 0.12, -s * 0.12); }
}
export function danseur(id, lunettes = true) { const c = perso(id, 1.1); c.expr('euphorie'); if (!lunettes) return c; const l = outil(b => { for (const x of [-1, 1]) b.ra(0.2, 0.13, 0.05, '#14121c', x * 0.12, 0, 0, 0, 0.02); b.bx(0.1, 0.03, 0.04, '#14121c', 0, 0.03, 0); }); c.head.add(l); c.lunettes = l; return c; }
// devoir oublié : une copie avec des dents
export function monstre() {
  const g = new THREE.Group(), t = canvasTex(256, 330, (q, W, H) => { q.fillStyle = '#fffdf4'; q.fillRect(0, 0, W, H); q.fillStyle = 'rgba(110,150,220,.55)'; for (let y = 24; y < H; y += 20) q.fillRect(0, y, W, 2); q.fillStyle = 'rgba(230,60,70,.8)'; q.fillRect(34, 0, 4, H); fitText(q, '0/20', W * 0.72, 40, 110, 50, 900, '#d9302a');
    for (const s of [-1, 1]) { q.fillStyle = '#fff'; q.strokeStyle = '#14121c'; q.lineWidth = 7; q.beginPath(); q.ellipse(W / 2 + s * 46, 122, 32, 38, 0, 0, 7); q.fill(); q.stroke(); q.fillStyle = '#d9302a'; q.beginPath(); q.arc(W / 2 + s * 40, 130, 15, 0, 7); q.fill(); q.fillStyle = '#14121c'; q.beginPath(); q.arc(W / 2 + s * 40, 130, 7, 0, 7); q.fill(); q.lineWidth = 12; q.beginPath(); q.moveTo(W / 2 + s * 86, 66); q.lineTo(W / 2 + s * 18, 92); q.stroke(); }
    q.fillStyle = '#5a1414'; q.beginPath(); q.roundRect(44, 186, 168, 104, 34); q.fill(); q.fillStyle = '#e8606a'; q.beginPath(); q.ellipse(W / 2, 276, 52, 22, 0, 0, 7); q.fill(); q.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { const x = 52 + i * 26; q.beginPath(); q.moveTo(x, 186); q.lineTo(x + 26, 186); q.lineTo(x + 13, 220); q.fill(); q.beginPath(); q.moveTo(x, 290); q.lineTo(x + 26, 290); q.lineTo(x + 13, 262); q.fill(); } });
  const f = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.22, 0.07), [0, 0, 0, 0, 1, 1].map(i => i ? new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }) : new THREE.MeshStandardMaterial({ color: '#e8e0cc' }))); f.position.y = 1.0; f.castShadow = true; g.add(f);
  const mb = new THREE.MeshStandardMaterial({ color: '#14121c', roughness: 0.6 }), mem = (x, y, l) => { const p = new THREE.Group(); p.position.set(x, y, 0); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, l, 6), mb); c.position.y = -l / 2; p.add(c); const b = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.2), mb); b.position.set(0, -l, 0.05); p.add(b); g.add(p); return p; };
  g.userData = { f, ll: mem(-0.2, 0.45, 0.42), rl: mem(0.2, 0.45, 0.42), la: mem(-0.48, 1.15, 0.45), ra: mem(0.48, 1.15, 0.45) }; return g;
}
export function animMonstre(g, p) { const u = g.userData, s = Math.sin(p); u.ll.rotation.x = s; u.rl.rotation.x = -s; u.la.rotation.set(-1.7 + s * 0.4, 0, -0.5); u.ra.rotation.set(-1.7 - s * 0.4, 0, 0.5); u.f.position.y = 1.0 + Math.abs(Math.cos(p)) * 0.12; u.f.rotation.z = s * 0.12; }
