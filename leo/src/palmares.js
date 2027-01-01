// Les meilleurs donateurs et likeurs du live, et le rappel « abonne-toi ». Sans affichage, donc testable.
const nombre = (v, max) => Math.max(1, Math.min(max, Math.round(+v) || 1)), MAX = 1500, OUBLI = 3600e3;   // le live reprend ses totaux si la page a été rechargée il y a moins d'une heure
export const abrege = (n) => n < 10000 ? String(n) : n < 1e6 ? String(Math.floor(n / 100) / 10).replace('.', ',') + 'k' : String(Math.floor(n / 1e5) / 10).replace('.', ',') + 'M';
// l'objectif d'abonnés du live : 10, 25, 50, 100, puis tous les 50
export function palier(n) { const L = [0, 10, 25, 50, 100], i = L.findIndex(x => x > n); return i > 0 ? { de: L[i - 1], but: L[i], reste: L[i] - n } : { de: Math.floor(n / 50) * 50, but: Math.floor(n / 50) * 50 + 50, reste: 50 - n % 50 }; }
export class Palmares {
  constructor() { this.dons = new Map(); this.likes = new Map(); this.suivis = new Set(); this.abonnes = 0; this.cle = null; this.n = 0; }
  recevoir(e) { if (!e?.nom) return; if (e.type === 'cadeau') this.ajouter(this.dons, e.nom, nombre(e.pieces, 1e6) * nombre(e.nombre, 10000)); else if (e.type === 'like') this.ajouter(this.likes, e.nom, nombre(e.nombre, 1000)); }
  // un abonné ne compte qu'une fois par live ; dit si un palier vient d'être atteint, ou s'il n'en manque plus qu'un
  abonner(nom) { const id = String(nom).toLowerCase(); if (this.suivis.has(id)) return null; this.suivis.add(id); this.abonnes++; this.n++; const p = palier(this.abonnes); return p.de === this.abonnes ? 'atteint' : p.reste === 1 ? 'presque' : 'plus'; }
  ajouter(M, nom, v) { const id = String(nom).toLowerCase(), x = M.get(id); this.n++; if (x) { x.v += v; return; } if (M.size >= MAX) { const L = [...M].sort((a, b) => b[1].v - a[1].v); for (const [k] of L.slice(MAX / 2)) M.delete(k); } M.set(id, { nom: String(nom), v }); }
  top(quoi, n = 3) { return [...this[quoi].values()].sort((a, b) => b.v - a.v).slice(0, n); }
  // au premier passage en live : on oublie le public d'essai, et on reprend les totaux d'avant si la page vient d'être rechargée
  direct(cle, stock = globalThis.localStorage, t = Date.now()) { if (this.cle) return; this.cle = cle; this.dons.clear(); this.likes.clear(); this.suivis.clear(); this.abonnes = 0; try { const s = JSON.parse(stock.getItem(cle) || 'null'); if (s && t - s.t < OUBLI) { this.suivis = new Set(s.suivis || []); this.abonnes = Math.max(0, Math.round(+s.abonnes) || 0); for (const q of ['dons', 'likes']) for (const [nom, v] of s[q]) if (v > 0) this.ajouter(this[q], nom, +v); } } catch {} this.n = 0; }
  garder(stock = globalThis.localStorage, t = Date.now()) { if (!this.cle || !this.n) return; this.n = 0; const f = (q) => this.top(q, 200).map(x => [x.nom, x.v]); try { stock.setItem(this.cle, JSON.stringify({ t, dons: f('dons'), likes: f('likes'), abonnes: this.abonnes, suivis: [...this.suivis].slice(-3000) })); } catch {} }
}
// toutes les 5 minutes, dès qu'il y a un moment calme (au pire 90 s plus tard)
export class Rappel {
  constructor(periode = 300, attente = 90) { this.periode = periode; this.attente = attente; this.t = 0; this.fois = 0; }
  pas(dt, calme) { this.t += dt; if (this.t < this.periode || (!calme && this.t < this.periode + this.attente)) return false; this.t = calme ? Math.min(this.t - this.periode, this.attente) : 0; this.fois++; return true; }
}
