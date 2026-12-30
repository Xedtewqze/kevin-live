// Règles de « Sauve ta patate » : sans affichage, donc testables. Le jeu écoute les annonces par ev(nom, détails).
import { QUESTIONS } from './questions.js';
export const SUBITE = 8;   // après cette manche, plus personne ne revient
export const COULEURS = [{ nom: 'ROUGE', hex: '#e8332c' }, { nom: 'BLEU', hex: '#1f7bea' }, { nom: 'VERT', hex: '#22a652' }, { nom: 'JAUNE', hex: '#f7b913' }];
export const T = { salon: 15, choix: 12, suspense: 2.6, chute: 3.4, fin: 9 };
export const MAX = 64, ROBOTS = 14, FINALE = 4, LIKES_BOUCLIER = 40, JAUGE = 120, TITRES = ['Petite patate', 'Patate douce', 'Bonne patate', 'Grosse patate', 'Patate dorée', 'Patate royale', 'Légende'], SEUILS = [0, 60, 180, 400, 800, 1500, 3000];
export const TYPES = { une: 'UNE COULEUR TOMBE', deux: 'DEUX COULEURS TOMBENT', seule: 'UNE SEULE COULEUR SURVIT', pleine: 'LA PLUS REMPLIE TOMBE', quiz: 'QUESTION' };
export const niveau = (xp) => { let n = 0; while (n + 1 < SEUILS.length && xp >= SEUILS[n + 1]) n++; return n; };
const simple = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
const EMOJIS = [/🔴|🟥|❤|♥|🍅|🍎|🌹/u, /🔵|🟦|💙|🫐|🐳/u, /🟢|🟩|💚|🥒|🐸/u, /🟡|🟨|💛|🍌|⭐|🌞/u], MOTS = [/\b(rouges?|roug|rouj|red)\b/, /\b(bleue?s?|ble|blue)\b/, /\b(verte?s?|ver|green)\b/, /\b(jaunes?|jaun|jone|yellow)\b/];
// lit une couleur dans un message : mot, numéro, initiale, émoji, ou la réponse du quiz elle-même
export function lire(texte, reponses) {
  const s = simple(texte).trim(), brut = String(texte ?? ''); if (reponses) { const nu = (x) => simple(x).replace(/^(du|de la|de l|des|de|d|un|une|le|la|les|l) /, '').trim(), k = reponses.findIndex(r => nu(r) === nu(s)); if (k >= 0) return k; }
  let k = -1, ou = 1e9; MOTS.forEach((m, i) => { const x = s.search(m); if (x >= 0 && x < ou) { ou = x; k = i; } }); if (k >= 0) return k;
  EMOJIS.forEach((m, i) => { const x = brut.search(m); if (x >= 0 && x < ou) { ou = x; k = i; } }); if (k >= 0) return k;
  const c = s.match(/^\W*([1-4])\1*\W*$/); if (c) return +c[1] - 1; const l = s.match(/^\W*([rbvj])\1*\W*$/); return l ? 'rbvj'.indexOf(l[1]) : -1;
}
export class Partie {
  constructor(ev = () => {}, { hasard = Math.random, stock = {} } = {}) {
    this.ev = ev; this.r = hasard; this.stock = stock; this.joueurs = new Map(); this.partie = 0; this.jauge = 0; this.but = JAUGE; this.tJauge = 0; this.tBaisse = 90; this.temps = 0; this.nRobot = 0; this.paquet = []; this.reine = null; this.votes = [0, 0, 0, 0]; this.manche = 0; this.type = 'une'; this.quiz = null; this.tombent = []; this.salon();
  }
  tous() { return [...this.joueurs.values()]; } get vivants() { return this.tous().filter(j => j.vivant); } get vrais() { return this.tous().filter(j => !j.robot); }
  get finale() { return this.partie % FINALE === 0; } get avantFinale() { return (FINALE - this.partie % FINALE) % FINALE; } get subite() { return this.enJeu && this.manche > SUBITE; } get enJeu() { return ['choix', 'suspense', 'chute'].includes(this.phase); }
  compte() { const c = [0, 0, 0, 0]; for (const j of this.joueurs.values()) if (j.vivant) c[j.zone]++; return c; }
  de(n) { return Math.floor(this.r() * n) % n; }
  place(pourVrai) { const pris = new Set(this.tous().map(j => j.slot)); for (let i = 0; i < MAX; i++) if (!pris.has(i)) return i; if (pourVrai) { const b = this.tous().find(j => j.robot); if (b) { this.retirer(b); return b.slot; } } return -1; }
  retirer(j) { this.joueurs.delete(j.id); this.ev('sort', { j }); }
  creer(nom, robot = false) {
    const id = robot ? 'robot:' + ++this.nRobot : simple(nom), s = robot ? null : this.stock[id], slot = this.place(!robot); if (robot && slot < 0) return null;
    const j = { id, nom, robot, slot, zone: this.de(4), vivant: false, rep: false, dort: 0, bouclier: false, toque: false, or: false, geant: false, xp: s?.x || 0, gains: s?.g || 0, pts: 0, likes: 0, serie: 0, vote: -1, vu: this.temps, prevu: -1 };
    this.joueurs.set(id, j); if (slot >= 0 && (this.phase === 'salon' || (this.phase === 'choix' && this.manche === 1))) j.vivant = true; this.ev('entre', { j }); return j;
  }
  joueur(nom) { const j = this.joueurs.get(simple(nom)) || this.creer(nom); j.vu = this.temps; return j; }
  gagner(j, n) { if (j.robot) return; if (this.finale) n *= 2; const a = niveau(j.xp); j.xp += n; j.pts += n; this.stock[j.id] = { x: j.xp, g: j.gains, t: Date.now() }; const b = niveau(j.xp); if (b > a) this.ev('niveau', { j, n: b }); }
  // ---------- phases
  salon() {
    this.partie++; this.phase = 'salon'; this.reste = T.salon; this.manche = 0; this.votes = [0, 0, 0, 0]; this.tombent = []; this.quiz = null; this.deja = false;
    for (const j of this.tous()) { if (j.robot || this.temps - j.vu > 150) { this.retirer(j); continue; } if (j.slot < 0) j.slot = this.place(true); Object.assign(j, { vivant: j.slot >= 0, rep: true, dort: 0, vote: -1, or: false, geant: false, zone: this.de(4) }); }
    this.robots(); this.ev('salon', {});
  }
  robots() { const veut = Math.max(0, ROBOTS - this.vrais.length), R = this.tous().filter(j => j.robot); for (let i = R.length; i < veut; i++) this.creer('Robot ' + (this.nRobot % 99 + 1), true); if (this.phase === 'salon') for (let i = veut; i < R.length; i++) this.retirer(R[i]); }
  choisirType() { const v = this.vivants, n = this.manche; if (n === 1) return 'une'; if (n > 9 || (this.vrais.length && !v.some(j => !j.robot))) return 'seule'; if (v.length <= 4) return this.type === 'deux' ? 'quiz' : 'deux'; const s = ['une', 'une', 'quiz', 'quiz', 'quiz', 'deux', 'deux', 'pleine', 'pleine', ...(n > 3 ? ['seule'] : [])].filter(x => x !== this.type || x === 'une'); return s[this.de(s.length)]; }
  question() { if (!this.paquet.length) { this.paquet = QUESTIONS.map((_, i) => i); for (let i = this.paquet.length - 1; i > 0; i--) { const k = this.de(i + 1); [this.paquet[i], this.paquet[k]] = [this.paquet[k], this.paquet[i]]; } } const [q, bonne, ...f] = QUESTIONS[this.paquet.pop()], r = [bonne, ...f]; for (let i = 3; i > 0; i--) { const k = this.de(i + 1); [r[i], r[k]] = [r[k], r[i]]; } return { q, reponses: r, bonne: r.indexOf(bonne) }; }
  choix() {
    this.manche++; this.type = this.choisirType(); this.quiz = this.type === 'quiz' ? this.question() : null; this.phase = 'choix'; this.reste = T.choix + (this.quiz ? 3 : 0); this.votes = [0, 0, 0, 0]; this.tombent = []; this.robots();
    for (const j of this.joueurs.values()) { j.rep = false; j.vote = -1; j.prevu = j.robot ? 1.5 + this.r() * (this.reste - 3) : -1; } this.ev('manche', { type: this.type });
  }
  suspense() { this.phase = 'suspense'; this.reste = T.suspense; const dort = []; for (const j of this.vivants) if (!j.robot) { if (j.rep) j.dort = 0; else if (++j.dort >= 2) dort.push(j); } this.tombent = this.tirer(); this.ev('suspense', { dort }); }
  tirer() {
    const c = this.compte(), p = c.map((n, i) => (n ? 1 : 0.15) + this.votes[i] * 0.6); if (this.type === 'quiz') return [0, 1, 2, 3].filter(i => i !== this.quiz.bonne);
    if (this.type === 'pleine') { const s = c.map((n, i) => n + this.votes[i] + this.r() * 0.5); return [s.indexOf(Math.max(...s))]; }
    const out = [], n = { une: 1, deux: 2, seule: 3 }[this.type]; while (out.length < n) { let x = this.r() * p.reduce((a, b) => a + b, 0), k = 0; while (k < 3 && x >= p[k]) x -= p[k++]; if (p[k] > 0) { out.push(k); p[k] = 0; } else { const q = p.findIndex(v => v > 0); out.push(q); p[q] = 0; } } return out;
  }
  chute() {
    this.phase = 'chute'; this.reste = T.chute; let morts = [], sauves = []; const v = this.vivants, bon = [0, 1, 2, 3].filter(i => !this.tombent.includes(i));
    const personne = this.type === 'quiz' && !v.some(j => j.zone === this.quiz.bonne); if (personne) this.tombent = [];
    for (const j of v) { const endormi = j.dort >= 3; if (!endormi && !this.tombent.includes(j.zone)) continue; if (j.bouclier && !endormi && this.manche <= SUBITE + 2) { j.bouclier = false; j.zone = bon[this.de(bon.length)]; sauves.push(j); } else morts.push(j); }
    for (const j of morts) { j.vivant = false; j.serie = 0; } for (const j of v) if (j.vivant) { j.serie++; this.gagner(j, 10); } for (const j of this.vrais) if (!j.vivant && j.vote >= 0) { if (this.type === 'quiz' ? j.vote === this.quiz.bonne : this.tombent.includes(j.vote)) { this.gagner(j, 15); j.reussi = true; } }
    this.derniers = morts; this.ev('chute', { zones: this.tombent, morts, sauves, personne });
  }
  fin(gagnants) { this.phase = 'fin'; this.reste = T.fin; this.gagnants = gagnants; const seul = gagnants.length === 1; for (const j of gagnants) { if (!j.robot) { j.gains++; this.gagner(j, seul ? 100 : 40); } } const encore = seul && this.reine === gagnants[0].id; this.reine = seul ? gagnants[0].id : null; this.ev('fin', { gagnants, encore }); }
  pas(dt) {
    this.temps += dt; this.tJauge += dt; if (this.tJauge > this.tBaisse) { this.tBaisse += 20; this.but = Math.min(this.but, Math.round(Math.max(80, this.jauge + 25, this.but * 0.6))); } this.reste -= dt; if (this.phase === 'choix') for (const j of this.joueurs.values()) if (j.robot && j.vivant && j.prevu >= 0 && this.reste < j.prevu) { j.prevu = -1; const z = this.quiz && this.r() < 0.5 ? this.quiz.bonne : this.de(4); this.bouger(j, z); }
    if (this.reste > 0) return; if (this.phase === 'salon') return this.choix(); if (this.phase === 'choix') return this.suspense(); if (this.phase === 'suspense') return this.chute(); if (this.phase === 'fin') return this.salon();
    const v = this.vivants; if (v.length > 1) return this.choix(); this.fin(v.length ? v : this.derniers);
  }
  bouger(j, z) { j.rep = true; j.dort = 0; const a = j.zone; j.zone = z; this.ev('bouge', { j, de: a }); }
  // ---------- messages du public
  recevoir(e) {
    if (!e?.nom) return; if (e.type === 'like') return this.like(e); const neuf = !this.joueurs.has(simple(e.nom)), j = this.joueur(e.nom);
    if (e.type === 'chat') {
      const z = lire(e.texte, this.phase === 'choix' ? this.quiz?.reponses : null); if (/\bdans(e|er|es)\b/.test(simple(e.texte))) this.ev('danse', { j });
      if (z < 0) { if (j.vivant) { j.dort = 0; if (this.phase === 'choix' && !this.quiz) j.rep = true; } if (!neuf) this.ev('parle', { j }); return; }
      if (j.vivant) { if (this.phase === 'choix' || this.phase === 'salon') this.bouger(j, z); return; }
      if (this.phase === 'choix') { if (j.vote >= 0) this.votes[j.vote]--; j.vote = z; if (this.type !== 'quiz') this.votes[z]++; else if (j.vote >= 0) this.votes = [0, 0, 0, 0]; this.ev('vote', { j, z }); }
    } else if (e.type === 'abonne') { j.toque = true; j.bouclier = true; this.revivre(j); this.gagner(j, 30); this.ev('abonne', { j }); }
    else if (e.type === 'cadeau') { const p = (e.pieces || 1) * (e.nombre || 1); j.bouclier = true; if (p >= 5) j.or = true; if (p >= 30) j.geant = true; this.revivre(j); this.gagner(j, Math.min(200, 10 + p)); this.ev('cadeau', { j, p }); if (p >= 100) this.retour(j.nom); }
    else if (e.type === 'partage') { j.bouclier = true; this.gagner(j, 20); this.ev('partage', { j }); }
  }
  revivre(j) { if (j.vivant || this.subite || !this.enJeu || this.phase === 'chute' || j.slot < 0) return false; j.vivant = true; j.dort = 0; j.rep = true; const bon = [0, 1, 2, 3].filter(i => !this.tombent.includes(i)); j.zone = bon[this.de(bon.length)]; if (j.vote >= 0) { if (this.type !== 'quiz') this.votes[j.vote]--; j.vote = -1; } this.ev('revient', { j }); return true; }
  retour(par) { const F = this.vrais.filter(j => !j.vivant); if (this.phase === 'choix' && !this.deja && !this.subite && F.length) { this.deja = true; for (const j of F) this.revivre(j); this.ev('retour', { par, nombre: F.length }); } else { for (const j of this.vrais) j.bouclier = true; this.ev('boucliers', { par }); } }
  like(e) {
    const n = Math.max(1, Math.min(200, e.nombre || 1)), j = this.joueurs.get(simple(e.nom)); if (j) { j.vu = this.temps; if (j.vivant) j.dort = 0; j.likes += n; if (j.likes >= LIKES_BOUCLIER) { j.likes %= LIKES_BOUCLIER; if (!j.bouclier) { j.bouclier = true; this.ev('bouclier', { j }); } } }
    this.jauge += n; this.ev('like', { j, n }); if (this.jauge >= this.but) { this.jauge = 0; this.but = Math.round(Math.max(80, Math.min(6000, this.but * (this.tJauge < 60 ? 1.6 : this.tJauge > 180 ? 0.8 : 1.1)))); this.tJauge = 0; this.tBaisse = 90; this.retour(null); }
  }
  classement(n = 3) { return this.vrais.filter(j => j.pts > 0).sort((a, b) => b.pts - a.pts).slice(0, n); }
}
// garde seulement les joueurs les plus récents, pour ne pas remplir la mémoire de l'appareil
export function alleger(stock, max = 2000) { const k = Object.keys(stock); if (k.length <= max) return stock; return Object.fromEntries(k.map(x => [x, stock[x]]).sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(0, max)); }
