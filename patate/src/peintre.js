// Redessine l'affichage du jeu (les panneaux en HTML) dans une image, pour l'envoyer sans filmer l'écran.
// Chaque boîte est placée par son centre à l'écran et la somme des transformations de ses parents : ça marche aussi pour ce qui tourne ou grossit.
const px = (v) => parseFloat(v) || 0, SANS = new Set(['CANVAS', 'SCRIPT', 'STYLE', 'FORM', 'INPUT', 'DETAILS']), HORS = new Set(['regie', 'accueil', 'etat', 'fps', 'pouvoirs']);
const EMOJI = /\p{Extended_Pictographic}/u, transparent = (c) => !c || c === 'transparent' || /^rgba\(.*,\s*0\)$/.test(c);
// coupe « a, b(c, d), e » aux virgules de premier niveau
export const couper = (s) => { const r = []; let n = 0, d = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '(') n++; else if (c === ')') n--; else if (c === ',' && !n) { r.push(s.slice(d, i).trim()); d = i + 1; } } r.push(s.slice(d).trim()); return r; };
const arrets = (L) => { const r = []; for (const t of L) { const m = t.match(/^(rgba?\([^)]*\)|#\w+|\w+)\s*(.*)$/); if (!m) continue; const p = m[2].match(/-?[\d.]+(?=%)/g); if (p) for (const v of p) r.push([v / 100, m[1]]); else r.push([null, m[1]]); } if (!r.length) return r; r[0][0] ??= 0; r.at(-1)[0] ??= 1; for (let i = 1; i < r.length; i++) if (r[i][0] == null) { let j = i; while (r[j][0] == null) j++; const a = r[i - 1][0], b = r[j][0]; for (let k = i; k < j; k++) r[k][0] = a + (b - a) * (k - i + 1) / (j - i + 1); } return r; };
// un dégradé qui s'arrête à 110 % : on étire, le canvas ne connaît que 0 à 1
const poser = (g, A, max) => { let d = 0; for (const [p, c] of A) { d = Math.max(d, Math.min(1, Math.max(0, p / max))); g.addColorStop(d, c === 'transparent' ? 'rgba(0,0,0,0)' : c); } return g; };
export function rond(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); if (!r) { g.rect(x, y, w, h); return; } g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export class Peintre {
  constructor(scene) { this.scene = scene; this.svg = new Map(); }
  peindre(g, L) {
    const r = this.scene.getBoundingClientRect(); this.r0 = r; this.k = L / r.width; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, g.canvas.width, g.canvas.height); this.g = g;
    for (const e of this.scene.children) if (!HORS.has(e.id)) this.boite(e, [1, 0, 0, 1], 1);
  }
  placer(cx, cy, m) { const k = this.k; this.g.setTransform(m[0] * k, m[1] * k, m[2] * k, m[3] * k, (cx - this.r0.left) * k, (cy - this.r0.top) * k); }
  boite(e, m, op) {
    if (SANS.has(e.tagName)) return; const s = getComputedStyle(e); if (s.display === 'none') return; op *= +s.opacity; if (op < 0.01) return;
    if (s.transform && s.transform !== 'none') { const t = s.transform.match(/matrix\(([^)]*)\)/)?.[1].split(',').map(Number); if (t) m = [m[0] * t[0] + m[2] * t[1], m[1] * t[0] + m[3] * t[1], m[0] * t[2] + m[2] * t[3], m[1] * t[2] + m[3] * t[3]]; if (Math.abs(m[0] * m[3] - m[1] * m[2]) < 1e-5) return; }
    const g = this.g, b = e.getBoundingClientRect(), voit = s.visibility === 'visible', svg = e.tagName.toLowerCase() === 'svg', w = e.offsetWidth ?? b.width, h = e.offsetHeight ?? b.height, cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2, rb = s.borderTopLeftRadius, ray = rb.includes('%') ? px(rb) / 100 * Math.min(w, h) : px(rb);
    g.save();
    if (voit && w && h && b.width) { g.globalAlpha = op; this.placer(cx, cy, m); if (e.id === 'lignes') this.rayons(w, h); else if (svg) this.dessin(e, w, h); else this.fond(s, -w / 2, -h / 2, w, h, ray); }
    if (svg || e.id === 'lignes') { g.restore(); return; }
    if (s.overflowX !== 'visible' && w && h) { const bo = px(s.borderLeftWidth), bh = px(s.borderTopWidth); this.placer(cx, cy, m); rond(g, -w / 2 + bo, -h / 2 + bh, w - 2 * bo, h - 2 * bh, ray - bo); g.clip(); }
    for (const n of e.childNodes) { if (n.nodeType === 1) this.boite(n, m, op); else if (n.nodeType === 3 && voit && n.data.trim()) this.texte(n, s, m, op); }
    g.restore();
  }
  fond(s, x, y, w, h, r) {
    const g = this.g, om = s.boxShadow === 'none' ? [] : couper(s.boxShadow).map(t => { const c = t.match(/rgba?\([^)]*\)/)?.[0] || '#000', v = (t.replace(c, '').match(/-?[\d.]+px/g) || []).map(px); return { c, x: v[0] || 0, y: v[1] || 0, flou: v[2] || 0, plus: v[3] || 0, dedans: t.includes('inset') }; });
    for (const o of om) if (!o.dedans) { g.fillStyle = o.c; rond(g, x + o.x - o.plus, y + o.y - o.plus, w + 2 * o.plus, h + 2 * o.plus, r + o.plus); if (o.flou) { const a = g.globalAlpha; g.globalAlpha = a * 0.6; g.fill(); g.globalAlpha = a; } else g.fill(); }
    if (!transparent(s.backgroundColor)) { g.fillStyle = s.backgroundColor; rond(g, x, y, w, h, r); g.fill(); }
    if (s.backgroundImage !== 'none') for (const t of couper(s.backgroundImage).reverse()) this.degrade(t, x, y, w, h, r);
    for (const o of om) if (o.dedans && o.plus) { g.strokeStyle = o.c; g.lineWidth = o.plus; rond(g, x + o.plus / 2, y + o.plus / 2, w - o.plus, h - o.plus, r - o.plus / 2); g.stroke(); }
    const B = ['Top', 'Right', 'Bottom', 'Left'].map(q => s[`border${q}Style`] === 'none' ? 0 : px(s[`border${q}Width`]));
    if (B[0] && B.every(v => Math.abs(v - B[0]) < 0.6)) { if (!transparent(s.borderTopColor)) { g.strokeStyle = s.borderTopColor; g.lineWidth = B[0]; rond(g, x + B[0] / 2, y + B[0] / 2, w - B[0], h - B[0], r - B[0] / 2); g.stroke(); } }
    else { const f = (i, q, a) => { if (B[i] && !transparent(s[`border${q}Color`])) { g.fillStyle = s[`border${q}Color`]; g.fillRect(...a); } }; f(0, 'Top', [x, y, w, B[0]]); f(1, 'Right', [x + w - B[1], y, B[1], h]); f(2, 'Bottom', [x, y + h - B[2], w, B[2]]); f(3, 'Left', [x, y, B[3], h]); }
  }
  degrade(t, x, y, w, h, r) {
    const g = this.g, i = t.match(/^(repeating-)?(linear|radial)-gradient\((.*)\)$/s); if (!i || i[1]) return; const L = couper(i[3]), tete = /^(to |-?[\d.]+deg|circle|ellipse|at )/.test(L[0]) ? L.shift() : '', A = arrets(L), max = Math.max(1, ...A.map(a => a[0])); if (A.length < 2) return; g.save(); rond(g, x, y, w, h, r); g.clip();
    if (i[2] === 'linear') { const a = (tete.includes('deg') ? px(tete) : tete === 'to right' ? 90 : tete === 'to left' ? 270 : tete === 'to top' ? 0 : 180) * Math.PI / 180, l = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2, dx = Math.sin(a) * l, dy = -Math.cos(a) * l, cx = x + w / 2, cy = y + h / 2; g.fillStyle = poser(g.createLinearGradient(cx - dx, cy - dy, cx - dx + 2 * dx * max, cy - dy + 2 * dy * max), A, max); g.fillRect(x, y, w, h); }
    else { const p = tete.match(/at ([\d.]+)% ([\d.]+)%/), ux = p ? p[1] / 100 : 0.5, uy = p ? p[2] / 100 : 0.5, ex = Math.max(ux, 1 - ux) * w, ey = Math.max(uy, 1 - uy) * h, c = tete.includes('circle'), rx = c ? Math.hypot(ex, ey) : ex * Math.SQRT2, ry = c ? rx : ey * Math.SQRT2; g.translate(x + ux * w, y + uy * h); g.scale(rx, ry); g.fillStyle = poser(g.createRadialGradient(0, 0, 0, 0, 0, max), A, max); g.fillRect(-ux * w / rx, -uy * h / ry, w / rx, h / ry); }
    g.restore();
  }
  rayons(w, h) { const g = this.g, R = Math.hypot(w, h) / 2, d = g.createRadialGradient(0, h * 0.1, R * 0.3, 0, h * 0.1, R * 0.62); d.addColorStop(0, 'rgba(255,255,255,0)'); d.addColorStop(1, 'rgba(255,255,255,.45)'); g.fillStyle = d; g.beginPath(); for (let a = 0; a < 360; a += 11) { const u = (a + 5) * Math.PI / 180, v = (a + 6.3) * Math.PI / 180; g.moveTo(0, h * 0.1); g.lineTo(Math.cos(u) * R * 1.3, h * 0.1 + Math.sin(u) * R * 1.3); g.lineTo(Math.cos(v) * R * 1.3, h * 0.1 + Math.sin(v) * R * 1.3); } g.fill(); }
  dessin(e, w, h) { const t = e.outerHTML; let i = this.svg.get(t); if (!i) { const c = e.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', Math.round(w * 4)); c.setAttribute('height', Math.round(h * 4)); i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(c.outerHTML); if (this.svg.size > 8) this.svg.clear(); this.svg.set(t, i); } if (i.complete && i.naturalWidth) this.g.drawImage(i, -w / 2, -h / 2, w, h); }
  // un texte peut tenir sur plusieurs lignes : on retrouve les lignes mot par mot
  lignes(n) { const R = document.createRange(), t = n.data; R.selectNodeContents(n); const q = [...R.getClientRects()].filter(b => b.width > 0.1); if (!q.length) return []; if (q.length === 1) return [[t.replace(/\s+/g, ' ').trim(), q[0]]]; const L = []; for (const m of t.matchAll(/\S+/g)) { R.setStart(n, m.index); R.setEnd(n, m.index + m[0].length); const b = R.getBoundingClientRect(), d = L.at(-1); if (d && Math.abs(d.cy - (b.top + b.bottom) / 2) < b.height * 0.45) { d.t += ' ' + m[0]; d.g = Math.min(d.g, b.left); d.d = Math.max(d.d, b.right); d.h = Math.min(d.h, b.top); d.b = Math.max(d.b, b.bottom); } else L.push({ t: m[0], cy: (b.top + b.bottom) / 2, g: b.left, d: b.right, h: b.top, b: b.bottom }); } return L.map(l => [l.t, { left: l.g, right: l.d, top: l.h, bottom: l.b, width: l.d - l.g, height: l.b - l.h }]); }
  texte(n, s, m, op) {
    const g = this.g, T = px(s.fontSize), trait = px(s.webkitTextStrokeWidth), droit = Math.abs(m[1]) < 1e-3, avant = s.paintOrder?.startsWith('stroke'); g.globalAlpha = op;
    for (let [t, b] of this.lignes(n)) {
      if (s.textTransform === 'uppercase') t = t.toUpperCase(); this.placer((b.left + b.right) / 2, (b.top + b.bottom) / 2, m); g.font = `${s.fontWeight} ${T}px ${s.fontFamily}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
      const M = g.measureText(t), A = M.fontBoundingBoxAscent ?? T * 0.97, D = M.fontBoundingBoxDescent ?? T * 0.25, y = (A - D) / 2; if (droit && M.width > 1) { const z = b.width / Math.abs(m[0]) / M.width; if (z > 0.7 && z < 1.3) g.scale(z, 1); }
      const ombre = s.textShadow !== 'none', bord = () => { if (trait && !transparent(s.webkitTextStrokeColor) && !EMOJI.test(t)) { g.strokeStyle = s.webkitTextStrokeColor; g.lineWidth = trait; g.strokeText(t, 0, y); } };
      if (ombre) { g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText(t, 0, y + 1.5); } if (avant) bord(); g.fillStyle = s.color; g.fillText(t, 0, y); if (!avant) bord();
    }
  }
}
