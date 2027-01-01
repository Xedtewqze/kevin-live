// Les règles du jeu, sans image ni son (testées par tests/regles.test.mjs).
// Tout ce qui vient du live passe par recevoir({ type:'like'|'chat'|'cadeau'|'abonne'|'partage', nom, texte, pieces, nombre }).
export const REGLES = { depart: 25, max: 60, monde: 420, porte: 210, premierePorte: 175, vote: 165, devoir: 20, vies: 3, objectif: 5, nbMondes: 5, milieu: ['devoirs', 'dragon', 'rire', 'noir'] };   // une partie = la ville, 3 mondes qui changent à chaque fois, puis mamie
// danses lancées par le chat : tout le monde s'arrête et danse, puis chaque danse se recharge
export const DANSES = { duree: 6, recharge: 15, pause: 8, mots: { allo: /\bal+o+\W*d+ou+d+ou+/, soleil: /\bsoleil\b/ } };
REGLES.arrivee = REGLES.monde * REGLES.nbMondes;
export const CADEAUX = [   // du plus cher au moins cher : un cadeau inconnu prend l'effet du palier juste en dessous
  { pieces: 1000, cle: 'papa' }, { pieces: 30, cle: 'nom' }, { pieces: 10, cle: 'coureur' }, { pieces: 5, cle: 'turbo' }, { pieces: 1, cle: 'echappe' }];
// mot à écrire dans chaque monde (en plus de PARDON MAMAN)
export const MOTS = { ville: ['cours'], devoirs: ['fait'], dragon: ['energie'], noir: ['action'], rire: ['mdr', 'ptdr', 'haha', 'lol'], mamie: ['miam'] };
// ce qui peut arriver quand quelqu'un s'abonne : [effet, chances]
export const SURPRISES = [['mere', 42], ['copain', 18], ['geant', 14], ['ressort', 13], ['pluie', 13]];
// attrapé : toute la salle tapote pour le libérer. Il faut taper un peu plus fort que d'habitude ; LIBRE dans le chat compte aussi, un cadeau libère tout de suite
export const SAUVER = { duree: 9, mini: 15, maxi: 900, effort: 8, encore: 1.35, mot: 4, avance: 16 };
const simple = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
export class Partie {
  constructor(signal = () => {}, alea = Math.random, record = 0, victoires = 0) { this.signal = signal; this.alea = alea; this.record = record; this.victoires = victoires; this.scores = new Map(); this.niveau = 1; this.abonnes = 0; this.parties = 0; this.gardes = []; this.danse = null; this.recharge = { allo: 0, soleil: 0 }; this.rythme = 0; this.sauvetages = 0; this.nouvelle(); }
  nouvelle() { const M = REGLES.milieu; this.ordre = ['ville', ...[0, 1, 2].map(i => M[(this.parties + i) % M.length]), 'mamie']; this.parties++; this.vies = REGLES.vies; this.t = 0; this.pardon = this.dit = -99; this.elan = 0.6; this.scores.clear(); this.recordBattu = false; this.repartir(0); this.signal('debut'); }
  repartir(distance) { this.phase = 'course'; this.sauvetages = 0; this.danse = null; this.avance = REGLES.depart; this.distance = distance; this.turbo = this.fonce = this.papa = this.geant = this.pluie = this.fete = 0; this.meres = []; this.prochaineRuee = 26; this.monde = this.mondeA(distance); this.monstre = null; this.prochainMonstre = 6; this.nouvellePorte(distance + REGLES.premierePorte); }
  nouvellePorte(pos) { if (Math.floor(pos / REGLES.monde) !== Math.floor((pos - REGLES.porte) / REGLES.monde)) pos = Math.floor(pos / REGLES.monde) * REGLES.monde + REGLES.premierePorte; this.porte = { pos, votes: new Map(), piege: this.alea() < 0.5 ? 1 : 2, choix: 0, ouverte: false }; }
  numero(d) { return Math.max(0, Math.min(REGLES.nbMondes - 1, Math.floor(d / REGLES.monde))); }
  mondeA(d) { return this.ordre[this.numero(d)]; }
  compte(n) { let k = 0; for (const v of this.porte.votes.values()) if (v === n) k++; return k; }
  gagner(m) { this.avance = Math.min(REGLES.max, this.avance + m); }
  get intouchable() { return this.geant > 0 || this.fete > 0; }
  get vitesse() { return this.phase !== 'course' || this.danse ? 0 : 6.6 + Math.min(2.4, this.elan * 0.7) + (this.turbo > 0 ? 3.2 : 0) + (this.papa > 0 || this.fete > 0 ? 3 : 0); }
  surprise() { const L = SURPRISES.filter(([k]) => k !== 'mere' || this.meres.length < 4), tot = L.reduce((a, l) => a + l[1], 0); let x = this.alea() * tot; for (const [k, p] of L) if ((x -= p) < 0) return k; return 'copain'; }
  // objectif d'abonnés atteint : 20 s intouchable et géant, avance au maximum, une vie de plus, plus aucune autre mère
  megaFete() { this.mega = this.phase !== 'course' || !!this.danse; if (this.mega) return; this.fete = 20; this.geant = 20; this.meres = []; this.pluie = this.fonce = 0; this.avance = REGLES.max; this.vies = Math.min(REGLES.vies, this.vies + 1); this.signal('mega'); }
  recevoir(e) {
    const nom = String(e.nom || 'Quelqu’un').slice(0, 22);
    if (e.type === 'like') this.tapes = (this.tapes || 0) + Math.min(50, e.nombre || 1);
    if (this.phase === 'attrape' && this.sauveurs) { const n = e.type === 'like' ? Math.min(50, e.nombre || 1) : e.type === 'chat' ? (/\blib(re|erez?)\b/.test(simple(e.texte)) && !this.sauveurs.has(nom) ? SAUVER.mot : 0) : Infinity; if (n) { this.sauveurs.set(nom, (this.sauveurs.get(nom) || 0) + (n === Infinity ? 1e6 : n)); this.scores.set(nom, (this.scores.get(nom) || 0) + Math.min(50, n)); this.force = Math.min(this.besoin, this.force + n); this.signal('aide', { nom, n }); } }
    if (e.type === 'abonne') { this.abonnes++; if (this.phase !== 'course') return;
      if (this.abonnes % REGLES.objectif === 0) { this.fete = Math.max(this.fete, 11); this.meres = []; this.gagner(12); this.signal('fete', { nom }); return; }
      const k = this.surprise(); if (k === 'mere') this.meres.push({ nom, reste: 45 }); if (k === 'copain') this.gagner(5); if (k === 'geant') this.geant = 9; if (k === 'ressort') this.gagner(10); if (k === 'pluie') this.pluie = 6; this.signal('abonne', { nom, effet: k }); return; }
    if (this.phase !== 'course') { if (e.type === 'cadeau' && this.gardes.length < 200) this.gardes.push(e); return; }   // un don n'est jamais perdu : il agit dès que Kevin recourt
    if (e.type === 'partage') { this.gagner(6); this.signal('partage', { nom }); }
    if (e.type === 'like') { const n = Math.min(50, e.nombre || 1), g = 0.34 * n / (1 + this.elan * 0.45); this.gagner(g); this.brut = (this.brut || 0) + g; this.scores.set(nom, (this.scores.get(nom) || 0) + n); this.signal('like', { nom, g }); }
    if (e.type === 'chat') { const t = simple(e.texte);
      if (!this.danse) for (const k in DANSES.mots) if (this.recharge[k] <= 0 && DANSES.mots[k].test(t)) { this.danse = { cle: k, reste: DANSES.duree }; this.signal('danse', { nom, cle: k }); break; }
      if ((t === '1' || t === '2') && this.porte.ouverte) { this.porte.votes.set(nom, +t); this.signal('vote', { nom, n: +t }); }
      if (t.includes('pardon') && this.t - this.pardon > 12) { this.pardon = this.t; this.gagner(4); this.signal('pardon', { nom }); }
      if (t.split(/[^a-z0-9]+/).some(m => MOTS[this.monde].includes(m))) {
        if (this.monde === 'devoirs') { if (this.monstre) { this.monstre = null; this.prochainMonstre = 12 + this.alea() * 8; this.gagner(3); this.signal('efface', { nom }); } }
        else if (this.t - this.dit > 9) { this.dit = this.t; this.gagner(4); this.signal('mot', { nom, monde: this.monde }); } } }
    if (e.type === 'cadeau') { const c = CADEAUX.find(c => (e.pieces || 1) >= c.pieces) || CADEAUX.at(-1), n = Math.max(1, Math.min(20, e.nombre || 1)); let mere = null;
      if (c.cle === 'echappe') { for (let i = 0; i < n; i++) { const m = this.meres.shift(); if (m) mere = m.nom; } this.gagner(5 * n); } if (c.cle === 'turbo') { this.turbo = Math.min(14, this.turbo + 5); this.gagner(9); } if (c.cle === 'coureur') this.gagner(12); if (c.cle === 'nom') this.avance = Math.max(3, this.avance * 0.5); if (c.cle === 'papa') { this.papa = 12; this.gagner(35); }
      this.scores.set(nom, (this.scores.get(nom) || 0) + (e.pieces || 1) * 5 * n); this.signal('cadeau', { nom, cle: c.cle, mere }); }
  }
  pas(dt) {
    if (this.phase === 'course' && this.gardes.length) for (const e of this.gardes.splice(0)) this.recevoir(e);
    this.rythme += ((this.tapes || 0) / dt - this.rythme) * Math.min(1, dt / 8); this.tapes = 0;
    this.t += dt; for (const k in this.recharge) this.recharge[k] = Math.max(0, this.recharge[k] - dt);
    if (this.danse && this.phase === 'course') { this.brut = 0; const f = this.danse; f.reste -= dt; if (f.reste <= 0) { this.danse = null; for (const k in this.recharge) this.recharge[k] = Math.max(this.recharge[k], k === f.cle ? DANSES.recharge : DANSES.pause); this.signal('finDanse'); } return; }   // la poursuite est en pause
    if (this.phase === 'attrape') { this.pause -= dt; if (this.sauveurs && this.force >= this.besoin) { this.liberer(); return; } if (this.pause <= 0) { this.vies--; this.sauveurs = null; if (this.vies > 0) { this.repartir(this.numero(this.distance) * REGLES.monde); this.signal('reprise', { vies: this.vies }); } else this.nouvelle(); } return; }
    if (this.phase === 'gagne') { this.pause -= dt; if (this.pause <= 0) { this.niveau++; this.nouvelle(); } return; }
    if (this.mega) this.megaFete();
    const inst = (this.brut || 0) / dt; this.brut = 0; this.elan += (inst - this.elan) * Math.min(1, dt / 7);   // énergie moyenne du chat (m/s)
    for (const k of ['turbo', 'fonce', 'papa', 'geant', 'pluie', 'fete']) this[k] = Math.max(0, this[k] - dt);
    for (const m of this.meres) m.reste -= dt; this.meres = this.meres.filter(m => m.reste > 0);
    this.prochaineRuee -= dt; if (this.prochaineRuee < 0) { this.prochaineRuee = 24 + this.alea() * 14; if (this.elan > 0.3 && this.avance > 10) { this.fonce = 4; this.signal('ruee'); } }
    // la mère s'adapte au chat : une petite salle tient, une grosse salle a quand même peur
    let perte = 0.95 * (0.2 + 0.95 * this.elan + (this.distance % REGLES.arrivee) / 9000) * (1 + 0.05 * Math.min(8, this.niveau - 1)); if (this.elan < 0.25) perte = this.avance > 9 ? 0.3 : 0.07;
    if (this.fonce > 0) perte += 1.5; if (this.pluie > 0) perte += 0.8; perte += 0.2 * this.meres.length; if (this.papa > 0 || this.turbo > 0) perte *= 0.3; if (this.intouchable) perte = 0; this.avance -= perte * dt; this.distance += this.vitesse * dt;
    if (this.distance > this.record) { if (!this.recordBattu && this.record > 60) { this.recordBattu = true; this.signal('record'); } this.record = this.distance; }
    if (this.distance >= REGLES.arrivee) { this.phase = 'gagne'; this.pause = 11; this.victoires++; this.meres = []; this.signal('gagne', { victoires: this.victoires, heros: this.classement(3) }); return; }
    const p = this.porte; if (!p.ouverte && p.pos - this.distance < REGLES.vote) { p.ouverte = true; this.signal('portes'); }
    if (p.ouverte && !p.choix && p.pos - this.distance < 14) { const a = this.compte(1), b = this.compte(2); p.choix = a === b ? (this.alea() < 0.5 ? 1 : 2) : a > b ? 1 : 2; this.signal('choix', { n: p.choix }); }
    if (this.distance >= p.pos) { const rate = p.choix === p.piege; if (rate) { if (!this.intouchable) this.avance -= 7; } else this.gagner(12); this.signal(rate ? 'piege' : 'bonne', { n: p.choix }); this.nouvellePorte(p.pos + REGLES.porte); }
    const m = this.mondeA(this.distance); if (m !== this.monde) { this.monde = m; this.monstre = null; this.prochainMonstre = 6; this.signal('monde', { m }); }
    if (m === 'devoirs') { if (!this.monstre) { this.prochainMonstre -= dt; if (this.prochainMonstre < 0) { this.monstre = { reste: REGLES.devoir }; this.signal('monstre'); } } else { this.monstre.reste -= dt; if (this.monstre.reste < 0) { this.monstre = null; this.prochainMonstre = 14 + this.alea() * 8; if (!this.intouchable) this.avance -= 4; this.signal('mord'); } } }
    if (this.avance <= 0) { this.avance = 0; this.phase = 'attrape'; this.pause = SAUVER.duree; this.meres = []; this.force = 0; this.sauveurs = new Map(); this.besoin = Math.round(Math.max(SAUVER.mini, Math.min(SAUVER.maxi, this.rythme * SAUVER.effort)) * SAUVER.encore ** this.sauvetages); this.signal('attrape', { distance: this.distance, vies: this.vies - 1 }); }
  }
  // le public l'a libéré : pas de vie perdue, il repart là où il était
  liberer() { const L = [...this.sauveurs].sort((a, b) => b[1] - a[1]); this.sauveurs = null; this.sauvetages++; this.phase = 'course'; this.avance = SAUVER.avance; this.fonce = 0; this.prochaineRuee = Math.max(this.prochaineRuee, 12); this.signal('libere', { nom: L[0]?.[0], nombre: L.length }); }
  classement(n = 3) { return [...this.scores].sort((a, b) => b[1] - a[1]).slice(0, n); }
}
