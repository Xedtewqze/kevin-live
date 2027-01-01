// Les règles de Cap Corail, sans image ni son (testées par tests/regles.test.mjs).
// Le bateau roule sur des rails au-dessus de la mer. Les likes posent les rails, le chat choisit le côté aux aiguillages, le Kraken poursuit.
// Tout ce qui vient du live passe par recevoir({ type:'like'|'chat'|'cadeau'|'abonne'|'partage', nom, texte, pieces, nombre }).
export const REGLES = { monde: 360, etapes: 4, depart0: 'lagon', pirates: ['port', 'ciel', 'sakura', 'desert', 'gateau'], classiques: ['volcan', 'glace', 'nuit'], reserve: 110, depart: 40, crabes: 2.3, parLike: 1.2, vies: 3, charge: { periode: 48, duree: 12, v: 10.6, like: 0.35 }, ecart: 60, ecartDepart: 48, kraken: 3.5, plusVite: 0.28,
  fourche: 180, premiere: 150, longue: 46, objet: 23, large: 3.5, vote: 150, ferme: 7, equipage: 400 };
REGLES.arrivee = REGLES.monde * REGLES.etapes;
// Ce que donne un cadeau selon sa valeur en pièces : la plus grosse ligne atteinte. Les petits dons rapprochés s'additionnent.
export const CADEAUX = [[1000, 'vole', 'Le bateau vole'], [500, 'foudre', 'Foudre : le Kraken fuit'], [99, 'baleine', 'Une baleine vous pousse'], [30, 'voile', 'Ton nom sur la voile'], [10, 'or', 'Rails en or'], [1, 'canon', 'Coup de canon']];
export const DUREES = { attaque: 4.5, naufrage: 8, arrivee: 15, vole: 14, baleine: 10, foudre: 45, voile: 75, turbo: 6, or: 14, eau: 15 };
// le bateau tombe à l'eau : il faut assez de likes pour le remonter (selon ce que tape la salle), HISSE dans le chat compte aussi
export const EAU = { mini: 18, maxi: 900, effort: 7, hisse: 4, repos: 45 }; const HISSE = /\bh+i+s+e*\b|\bho+ *hi+s/;
const simple = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
// un nom affiché en grand sur la voile : on écarte les gros mots
const SALE = /pute|merde|nazi|hitler|fuck|salope|encul|nigg|negre|pedo|bougnoul|connard|batard|\bbite\b|\bcul\b/; export const propreNom = (n) => { const s = simple(n); return !s || SALE.test(s) || SALE.test(s.replace(/[^a-z]/g, '')) ? 'Moussaillon' : [...String(n).trim()].slice(0, 14).join(''); };
const GAUCHE = /^(1|g+|gauche|gauch|goche|left|⬅️?|👈.*)$/, DROITE = /^(2|d+|droite|droit|droitte|right|➡️?|👉.*)$/;
export function cote(texte) { const L = simple(texte).split(/[^a-z0-9⬅➡👈👉]+/u).filter(Boolean), g = L.some(m => GAUCHE.test(m)), d = L.some(m => DROITE.test(m)); return g === d ? 0 : g ? -1 : 1; }
const doux = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
// décalage de la voie à l'intérieur d'un aiguillage : on s'écarte, on longe l'objet, on revient
export const ecartVoie = (s) => REGLES.large * (doux(s / 15) - doux((s - 31) / 15));
export class Partie {
  constructor(signal = () => {}, alea = Math.random) { this.signal = signal; this.alea = alea; this.marins = new Map(); this.voyage = 0; this.gardes = []; this.temps = 0; this.rythme = 0; this.dernierPlouf = -99; this.sac = []; this.suivant = this.tracer(); this.nouveau(); }
  melanger(L) { for (let i = L.length - 1; i > 0; i--) { const k = Math.floor(this.alea() * (i + 1)); [L[i], L[k]] = [L[k], L[i]]; } return L; }
  // un voyage : le lagon, puis deux mers de pirates et une autre, dans un ordre au hasard. On voit toutes les mers de pirates avant d'en revoir une.
  tracer() { const P = []; while (P.length < 2) { if (!this.sac.length) this.sac = this.melanger([...REGLES.pirates]); const k = this.sac.findIndex(x => !P.includes(x)); P.push(...this.sac.splice(k < 0 ? 0 : k, 1)); } const c = REGLES.classiques; return [REGLES.depart0, ...this.melanger([...P, c[Math.floor(this.alea() * c.length)]])]; }
  nouveau() {
    this.ordre = this.suivant; this.suivant = this.tracer();
    this.voyage++; this.phase = 'course'; this.reste = 0; this.distance = 0; this.reserve = REGLES.depart; this.ecart = REGLES.ecartDepart; this.vies = REGLES.vies; this.elan = 0; this.coffres = 0; this.v = 0;
    this.turbo = this.or = this.vole = this.baleine = this.foudre = this.voileT = 0; this.capitaine = null; this.charge = 0; this.avantCharge = 42; this.cote = 1; this.mystere = this.alea() < 0.5 ? 0 : 1; this.fourches = []; this.nFourche = 0; this.prevenu = 0; for (const m of this.marins.values()) m.pts = m.bons = 0;
    for (let i = 0; i < 3; i++) this.ajouterFourche(); this.numero = 0; this.signal('debut', { monde: this.monde }); }
  get monde() { return this.mondeA(this.distance); } mondeA(d) { return this.ordre[Math.max(0, Math.min(this.ordre.length - 1, Math.floor(d / REGLES.monde)))]; }
  ajouterFourche() { const n = this.nFourche++, pos = REGLES.premiere + n * REGLES.fourche; if (pos + 60 > REGLES.arrivee) return;
    const t = ['recif', 'mystere', 'raccourci'][(n + this.mystere) % 3], L = t === 'mystere' ? ['mystere', 'mystere'] : ['coffre', t]; if (this.alea() < 0.5) L.reverse();
    this.fourches.push({ pos, cotes: L, votes: new Map(), choix: 0, ouverte: false, fait: false, n, suite: null }); }
  get fourche() { return this.fourches.find(f => !f.fait) || null; }
  compte(f = this.fourche) { let g = 0, d = 0; if (f) for (const v of f.votes.values()) v < 0 ? g++ : d++; return [g, d]; }
  // où est la voie du bateau à cette distance (les deux branches existent tant que le choix n'est pas fait)
  voie(pos, sens = 0) { for (const f of this.fourches) { const s = pos - f.pos; if (s > 0 && s < REGLES.longue) return (sens || f.choix || this.cote) * ecartVoie(s); } return 0; }
  marin(nom) { const id = simple(nom) || 'x'; let m = this.marins.get(id); if (!m) { if (this.marins.size >= REGLES.equipage) { let v = null; for (const [k, x] of this.marins) if (!v || x.vu < v[1].vu) v = [k, x]; this.marins.delete(v[0]); } m = { id, nom: String(nom || 'Quelqu’un').slice(0, 24), pts: 0, bons: 0, or: false, vu: 0, cumul: 0, donA: -99 }; this.marins.set(id, m); this.signal('monte', { m }); } m.vu = this.temps; return m; }
  classement(n = 3) { return [...this.marins.values()].filter(m => m.pts > 0).sort((a, b) => b.pts - a.pts).slice(0, n); }
  poser(m) { this.reserve += m; }
  recevoir(e) {
    if (!e?.type) return; const m = this.marin(e.nom);
    if (e.type === 'like') this.tapes = (this.tapes || 0) + Math.max(1, Math.min(50, e.nombre || 1));
    if (this.phase === 'eau') { const n = e.type === 'like' ? Math.max(1, Math.min(50, e.nombre || 1)) : e.type === 'chat' ? (HISSE.test(simple(e.texte)) && !this.hisseurs.has(m.id) ? EAU.hisse : 0) : Infinity; if (n) { if (e.type === 'chat') m.pts += 5; this.hisseurs.set(m.id, (this.hisseurs.get(m.id) || 0) + (n === Infinity ? 1e6 : n)); this.force = Math.min(this.besoin, this.force + n); this.signal('hisse', { m, n }); } }
    if (this.phase !== 'course' && e.type !== 'chat' && e.type !== 'like') { if (this.gardes.length < 200) this.gardes.push(e); return; }   // un don n'est jamais perdu : il agit dès que le bateau repart
    if (e.type === 'like') { const n = Math.max(1, Math.min(50, e.nombre || 1)); m.pts += n; if (this.phase !== 'course') return; const g = n * REGLES.parLike / (1 + this.elan * 0.35); this.poser(g); this.brut = (this.brut || 0) + g; if (this.charge > 0) this.ecart = Math.min(REGLES.ecart, this.ecart + g * REGLES.charge.like); this.signal('like', { m, n, g }); return; }
    if (e.type === 'chat') { const c = cote(e.texte), f = this.fourche; if (c && f?.ouverte && !f.choix) { const neuf = !f.votes.has(m.id); f.votes.set(m.id, c); if (neuf) m.pts += 2; this.signal('vote', { m, c }); } return; }
    if (e.type === 'partage') { this.poser(12); m.pts += 20; this.signal('partage', { m }); return; }
    if (e.type === 'abonne') { m.or = true; m.pts += 30; this.poser(25); this.ecart = Math.min(REGLES.ecart, this.ecart + 8); this.signal('abonne', { m }); return; }
    if (e.type === 'cadeau') { const p = (e.pieces || 1) * (e.nombre || 1), avant = this.temps - m.donA < 20 ? m.cumul : 0; m.cumul = avant + p; m.donA = this.temps; m.pts += p * 5;
      const seul = CADEAUX.find(x => p >= x[0]) || CADEAUX.at(-1), serie = CADEAUX.find(x => m.cumul >= x[0] && avant < x[0]), k = (serie && serie[0] > seul[0] ? serie : seul)[1]; this.poser(Math.min(60, 6 + p)); this.effet(k, m, p); this.signal('cadeau', { m, p, k }); }
  }
  effet(k, m, p = 1) {
    if (k === 'canon') this.ecart = Math.min(REGLES.ecart, this.ecart + Math.min(40, 9 + p * 2)); if (k === 'or') { this.or = DUREES.or; this.poser(35); }
    if (k === 'voile') this.turbo = Math.max(this.turbo, DUREES.turbo); if (['voile', 'baleine', 'foudre', 'vole'].includes(k)) { this.capitaine = propreNom(m.nom); this.voileT = DUREES.voile; }
    if (k === 'baleine') { this.baleine = DUREES.baleine; this.ecart = REGLES.ecart; } if (k === 'foudre') { this.foudre = DUREES.foudre; this.ecart = REGLES.ecart; this.poser(40); } if (k === 'vole') { this.vole = DUREES.vole; this.ecart = REGLES.ecart; } }
  // objectif d'abonnés atteint
  pluie() { this.vies = REGLES.vies; this.foudre = Math.max(this.foudre, 30); this.ecart = REGLES.ecart; this.or = 20; this.reserve = REGLES.reserve; for (const m of this.marins.values()) m.pts += 50; this.signal('pluie'); }
  pas(dt) {
    this.temps += dt; this.rythme += ((this.tapes || 0) / Math.max(dt, 1e-3) - this.rythme) * (1 - Math.exp(-dt / 8)); this.tapes = 0;
    if (this.phase === 'eau') { this.v = 0; this.reste -= dt; this.force += this.besoin / DUREES.eau * 0.55 * dt; this.ecart = Math.max(7, this.ecart - 0.9 * dt); if (this.force >= this.besoin || this.reste <= 0) this.remonter(); return; }
    if (this.phase !== 'course') { this.reste -= dt; this.v = 0; if (this.reste <= 0) { const ph = this.phase; if (ph === 'attaque') this.repartir(); else this.nouveau(); } return; }
    if (this.gardes.length) for (const e of this.gardes.splice(0)) this.recevoir(e);
    for (const k of ['turbo', 'or', 'vole', 'baleine', 'foudre', 'voileT']) this[k] = Math.max(0, this[k] - dt); if (!this.voileT) this.capitaine = null;
    this.elan += ((this.brut || 0) / Math.max(dt, 1e-3) - this.elan) * (1 - Math.exp(-dt / 2.5)); this.brut = 0;
    this.poser(REGLES.crabes * dt); if (this.reserve > REGLES.reserve) { this.reserve = REGLES.reserve; if (!this.turbo) { this.turbo = DUREES.turbo; this.signal('plein'); } }
    const libre = this.vole > 0 || this.baleine > 0; let veut = this.reserve > 0.6 || libre ? 5.4 + Math.min(3, this.reserve * 0.045) + (this.turbo > 0 ? 3 : 0) : 0; if (libre) veut = this.vole > 0 ? 15 : 12; this.v += (veut - this.v) * (1 - Math.exp(-dt * (veut < this.v ? 5 : 1.6)));
    let a = this.v * dt; if (!libre) { a = Math.min(a, this.reserve); this.reserve -= a; } const f = this.fourche;
    this.distance += a; const arrete = !libre && this.reserve <= 0.05 && this.v < 4; if (arrete && !this.panne) { if (this.temps - this.dernierPlouf > EAU.repos && this.distance > 60) { this.tomber('rails'); return; } this.signal('panne'); } this.panne = arrete || (this.panne && this.reserve < 6 && !libre);
    if (f) { const d = f.pos - this.distance; if (!f.ouverte && d < REGLES.vote) { f.ouverte = true; this.signal('ouvre', { f }); } if (!f.choix && d < REGLES.ferme) { const [g, r] = this.compte(f); this.cote = f.choix = g === r ? (this.alea() < 0.5 ? -1 : 1) : g > r ? -1 : 1; this.signal('choix', { f, g, d: r }); } if (d < -REGLES.objet) { this.objet(f); if (this.phase === 'eau') return; } }
    this.fourches = this.fourches.filter(q => this.distance < q.pos + REGLES.longue + 20); while (this.fourches.length < 3 && REGLES.premiere + this.nFourche * REGLES.fourche + 60 <= REGLES.arrivee) this.ajouterFourche();
    // le Kraken
    // de temps en temps il charge : les likes le repoussent
    if (this.charge > 0) { this.charge = Math.max(0, this.charge - dt); if (!this.charge) this.signal('finCharge'); } else if (!libre && !this.foudre && (this.avantCharge -= dt) <= 0) { this.avantCharge = REGLES.charge.periode; this.charge = REGLES.charge.duree; this.signal('charge'); } if (libre || this.foudre) this.charge = 0;
    const vK = this.foudre > 0 ? 0 : this.charge > 0 && this.ecart > 9 ? REGLES.charge.v : REGLES.kraken + this.numero * REGLES.plusVite; this.ecart = Math.min(REGLES.ecart, this.ecart + a - vK * dt); if (this.ecart < 20 && this.temps > this.prevenu) { this.prevenu = this.temps + 14; this.signal('proche'); }
    const n = Math.min(this.ordre.length - 1, Math.floor(this.distance / REGLES.monde)); if (n !== this.numero) { this.numero = n; this.signal('monde', { monde: this.ordre[n], n }); }
    if (!this.presque && this.distance > REGLES.arrivee - 130) { this.presque = true; this.signal('presque'); }
    if (this.distance >= REGLES.arrivee) { this.distance = REGLES.arrivee; this.phase = 'arrivee'; this.reste = DUREES.arrivee; this.presque = false; for (const m of this.marins.values()) if (m.pts) m.pts += 25; this.signal('arrivee', { top: this.classement(5) }); return; }
    if (this.ecart <= 0) { this.vies--; this.phase = this.vies > 0 ? 'attaque' : 'naufrage'; this.reste = DUREES[this.phase]; this.signal(this.phase); if (this.phase === 'naufrage') this.presque = false; }
  }
  objet(f) { f.fait = true; let k = f.cotes[f.choix < 0 ? 0 : 1]; if (k === 'mystere') { const x = this.alea(); k = x < 0.6 ? 'coffre' : x < 0.8 ? 'raccourci' : 'recif'; } if (k === 'recif' && (this.vole > 0 || this.baleine > 0)) k = 'evite'; f.suite = k; const gagnants = [];
    if (k !== 'recif') for (const [id, c] of f.votes) { const m = this.marins.get(id); if (m && c === f.choix) { m.pts += 10; m.bons++; gagnants.push(m); } }
    if (k === 'coffre') { this.coffres++; this.poser(40); if (this.coffres % 3 === 0 && this.vies < REGLES.vies) { this.vies++; this.signal('coeur'); } } if (k === 'raccourci') { this.turbo = DUREES.turbo; this.poser(35); } if (k === 'recif') { this.ecart = Math.max(8, this.ecart - 16); this.reserve = Math.min(this.reserve, 14); this.v *= 0.3; }
    this.signal('objet', { f, k, gagnants }); if (k === 'recif') this.tomber('recif'); }
  tomber(cause) { this.phase = 'eau'; this.cause = cause; this.reste = DUREES.eau; this.force = 0; this.besoin = Math.round(Math.max(EAU.mini, Math.min(EAU.maxi, this.rythme * EAU.effort))); this.hisseurs = new Map(); this.turbo = this.charge = this.v = 0; this.panne = false; this.signal('eau', { cause }); }
  remonter() { const L = [...this.hisseurs].sort((a, b) => b[1] - a[1]), m = L.length ? this.marins.get(L[0][0]) : null; if (m) m.pts += 20; this.phase = 'course'; this.dernierPlouf = this.temps; this.reserve = Math.max(this.reserve, REGLES.depart + 10); this.ecart = Math.max(this.ecart, 22); this.force = 0; this.signal('sorti', { m, nombre: L.length }); }
  repartir() { this.phase = 'course'; this.distance = Math.max(this.numero * REGLES.monde, this.distance - 30); for (const f of this.fourches) if (!f.fait && f.pos > this.distance) { f.choix = 0; } this.reserve = Math.max(this.reserve, REGLES.depart); this.ecart = REGLES.ecartDepart; this.foudre = 6; this.turbo = this.v = 0; this.signal('repart'); }
}
