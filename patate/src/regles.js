// Règles de « Sauve ta patate » : sans affichage, donc testables. Le jeu écoute les annonces par ev(nom, détails).
import { THEMES, CLES, BANQUE, DEBUT } from './questions.js';
export const SUBITE = 6;   // après cette manche, plus personne ne revient
export const COULEURS = [{ nom: 'ROUGE', hex: '#e8332c' }, { nom: 'BLEU', hex: '#1f7bea' }, { nom: 'VERT', hex: '#22a652' }, { nom: 'JAUNE', hex: '#f7b913' }];
// Ce que donne un cadeau selon sa valeur en pièces : on applique la plus grosse ligne atteinte
export const POUVOIRS = [[5000, 'legende', 'Trône + thème'], [1000, 'theme', 'Choisis le thème'], [500, 'contre', 'Tous frits sauf toi'], [199, 'roi', 'Monte sur le trône'], [99, 'retour', 'Tout le monde revient'], [30, 'geant', 'Patate géante'], [20, 'tempete', 'Tempête'], [5, 'or', 'Patate en or'], [1, 'rose', 'Ta patate revient']];
export const REGNE = 5, REGNE_GAGNANT = 3, SERIE_THEME = 10, SERIE_FINALE = 6;   // en manches
// GRACE : l'image du live arrive en retard chez les gens. Le compteur affiche 0, mais on accepte encore leurs messages pendant ce temps.
export const GRACE = 4, ABSENCE = 2;   // une patate cuite saute 2 manches puis revient toute seule (sauf en mort subite)
export const T = { theme: 50, contre: 14, salon: 22, choix: 24, quiz: 5, suspense: 2.6, chute: 3.4, fin: 9 };
export const MAX = 64, ROBOTS = 14, FINALE = 4, LIKES_BOUCLIER = 40, JAUGE = 120, TITRES = ['Petite patate', 'Patate douce', 'Bonne patate', 'Grosse patate', 'Patate dorée', 'Patate royale', 'Légende'], SEUILS = [0, 60, 180, 400, 800, 1500, 3000];
// pseudos inventés des robots qui remplissent la partie (ils gardent leur antenne, et ne comptent jamais dans les classements)
const PSEUDOS = ['FriteFolle', 'PatateDu59', 'ChipsMaster', 'Puree_Royale', 'MisterFrite', 'PatatoZ', 'Croustillo', 'SuperTuber', 'MayoBoy', 'Ketchup_77', 'LaGrosseFrite', 'Patatator', 'GratinGamer', 'Frito_Lito', 'Potatoes_X', 'DocteurPatate', 'Raclette38', 'ChipsetteTV', 'Roi_du_Sel', 'PatateVolante', 'FriteTurbo', 'BarbeQ', 'TartiFlex', 'MiniFrite', 'Croquetto', 'PatateNinja', 'Huile_Chaude', 'RostiGang'];
const JOUR = 24 * 60;   // en minutes
const empreinte = (q, r) => { let h = 5381; for (const c of q + '|' + r) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
export const TYPES = { une: 'UNE COULEUR TOMBE', deux: 'DEUX COULEURS TOMBENT', seule: 'UNE SEULE COULEUR SURVIT', pleine: 'LA PLUS REMPLIE TOMBE', quiz: 'QUESTION', contre: 'SEUL CONTRE TOUS' };
export const niveau = (xp) => { let n = 0; while (n + 1 < SEUILS.length && xp >= SEUILS[n + 1]) n++; return n; };
export const simple = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
const EMOJIS = [/🔴|🟥|❤|♥|🍅|🍎|🌹/u, /🔵|🟦|💙|🫐|🐳/u, /🟢|🟩|💚|🥒|🐸/u, /🟡|🟨|💛|🍌|⭐|🌞/u], MOTS = [/\b(rouges?|roug|rouj|red)\b/, /\b(bleue?s?|ble|blue)\b/, /\b(verte?s?|ver|green)\b/, /\b(jaunes?|jaun|jone|yellow)\b/];
// lit une couleur dans un message : mot, numéro, initiale, émoji, ou la réponse du quiz elle-même
export function lire(texte, reponses) {
  const s = simple(texte).trim(), brut = String(texte ?? ''); if (reponses) { const nu = (x) => simple(x).replace(/^(du|de la|de l|des|de|d|un|une|le|la|les|l) /, '').trim(), k = reponses.findIndex(r => nu(r) === nu(s)); if (k >= 0) return k;
    const n = s.match(/^\D*(\d+)\D*$/); if (n && !/^[1-4]$/.test(n[1])) { const L = reponses.map((r, i) => [parseInt(simple(r).replace(/(\d) (?=\d{3})/g, '$1')), i]).filter(x => x[0] === +n[1]); if (L.length === 1) return L[0][1]; } }   // « 90 » pour « 90 minutes »
  let k = -1, ou = 1e9; MOTS.forEach((m, i) => { const x = s.search(m); if (x >= 0 && x < ou) { ou = x; k = i; } }); if (k >= 0) return k;
  EMOJIS.forEach((m, i) => { const x = brut.search(m); if (x >= 0 && x < ou) { ou = x; k = i; } }); if (k >= 0) return k;
  const c = s.match(/^\W*([1-4])\1*\W*$/); if (c) return +c[1] - 1; const l = s.match(/^\W*([rbvj])\1*\W*$/); return l ? 'rbvj'.indexOf(l[1]) : -1;
}
// lit un thème dans un message : son nom, un mot qui le désigne (le plus précis gagne), son numéro (la place dans CLES), ou un nom mal écrit
const plat = (t) => simple(t).replace(/[^a-z0-9]+/g, ' ').trim(), NOMS = CLES.map(c => plat(THEMES[c].nom)), SERRES = NOMS.map(n => n.replace(/ /g, ''));
const ecart = (a, b) => { let L = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const M = [i]; for (let k = 1; k <= b.length; k++) M[k] = Math.min(L[k] + 1, M[k - 1] + 1, L[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); L = M; } return L[b.length]; };
export function lireTheme(t) {
  const s = plat(t), nu = s.replace(/\b(je|veux|prends|choisis|le|la|les|l|un|une|de|du|des|sur|theme|numero|stp|svp|please|merci)\b/g, ' ').replace(/ +/g, ''); let ou = -1, long = 0;
  NOMS.forEach((n, i) => { const m = (' ' + s + ' ').includes(' ' + n + ' ') ? n.length + 0.5 : s.match(THEMES[CLES[i]].mots)?.[0].trim().length || 0; if (m > long) { long = m; ou = i; } }); if (ou >= 0) return CLES[ou];
  const n = s.match(/\d+/g); if (n) return n.length === 1 ? CLES[+n[0] - 1] || null : null; if (nu.length < 4) return null;
  const D = SERRES.map(x => ecart(nu, x)), m = Math.min(...D); return m <= (nu.length > 7 ? 2 : 1) ? CLES[D.indexOf(m)] : null;
}
export class Partie {
  constructor(ev = () => {}, { hasard = Math.random, stock = {}, memoire = {}, heure = null } = {}) {
    this.ev = ev; this.r = hasard; this.stock = stock; this.joueurs = new Map(); this.partie = 0; this.jauge = 0; this.but = JAUGE; this.tJauge = 0; this.tBaisse = 90; this.temps = 0; this.nRobot = 0; this.memoire = memoire; this.heure = heure || (() => this.temps / 60); this.roi = null; this.futurRoi = null; this.theme = null; this.menu = null; this.maitre = null; this.contre = null; this.tempete = null; this.attente = []; this.reine = null; this.votes = [0, 0, 0, 0]; this.manche = 0; this.type = 'une'; this.quiz = null; this.tombent = []; this.salon();
  }
  tous() { return [...this.joueurs.values()]; } get vivants() { return this.tous().filter(j => j.vivant); } get vrais() { return this.tous().filter(j => !j.robot); }
  get finale() { return this.partie % FINALE === 0; } get avantFinale() { return (FINALE - this.partie % FINALE) % FINALE; } get subite() { return this.enJeu && this.manche > SUBITE; } get enJeu() { return ['theme', 'choix', 'suspense', 'chute'].includes(this.phase); } get frites() { return this.vrais.filter(j => !j.vivant && !j.roi); }
  compte() { const c = [0, 0, 0, 0]; for (const j of this.joueurs.values()) if (j.vivant) c[j.zone]++; return c; }
  de(n) { return Math.floor(this.r() * n) % n; }
  place(pourVrai) { const pris = new Set(this.tous().map(j => j.slot)); for (let i = 0; i < MAX; i++) if (!pris.has(i)) return i; if (pourVrai) { const b = this.tous().find(j => j.robot); if (b) { this.retirer(b); return b.slot; } } return -1; }
  retirer(j) { this.joueurs.delete(j.id); this.ev('sort', { j }); }
  // un nouveau joue tout de suite, même en pleine partie, sur une couleur qui ne tombe pas. Sauf en mort subite, pendant un « seul contre tous », ou si la partie vient d'être gagnée
  accueille(robot) {
    if (this.phase === 'salon' || ((this.phase === 'choix' || this.phase === 'theme') && this.manche <= 1)) return true; if (robot || !this.enJeu || this.subite || (this.type === 'contre' && this.phase !== 'chute')) return false;
    return this.phase !== 'chute' || (this.manche < SUBITE && this.vivants.length > 1);
  }
  creer(nom, robot = false) {
    const id = robot ? 'robot:' + ++this.nRobot : simple(nom), s = robot ? null : this.stock[id], slot = this.place(!robot); if (robot && slot < 0) return null;
    const j = { id, nom, robot, slot, zone: this.de(4), vivant: false, rep: false, dort: 0, bouclier: false, toque: false, or: false, geant: false, xp: s?.x || 0, gains: s?.g || 0, pts: 0, likes: 0, serie: 0, vote: -1, vu: this.temps, prevu: -1, cuite: this.manche };
    this.joueurs.set(id, j); if (slot >= 0 && this.accueille(robot)) { j.vivant = true; if (this.phase === 'suspense' || this.phase === 'chute') { const bon = [0, 1, 2, 3].filter(i => !this.tombent.includes(i)); j.zone = bon[this.de(bon.length)]; } } this.ev('entre', { j }); return j;
  }
  joueur(nom) { const j = this.joueurs.get(simple(nom)) || this.creer(nom); j.vu = this.temps; return j; }
  gagner(j, n) { if (j.robot) return; if (this.finale) n *= 2; const a = niveau(j.xp); j.xp += n; j.pts += n; this.stock[j.id] = { x: j.xp, g: j.gains, t: Date.now() }; const b = niveau(j.xp); if (b > a) this.ev('niveau', { j, n: b }); }
  // ---------- phases
  salon() {
    this.partie++; if (this.theme && (!this.theme.reste || !this.theme.par)) this.theme = null; this.phase = 'salon'; this.reste = T.salon; this.manche = 0; this.votes = [0, 0, 0, 0]; this.tombent = []; this.quiz = null; this.retourDu = false;
    for (const j of this.tous()) { if (j.robot || this.temps - j.vu > 150) { if (j.roi) { this.roi = null; j.roi = false; } if (this.futurRoi === j.id) this.futurRoi = null; this.retirer(j); continue; } if (j.slot < 0) j.slot = this.place(true); Object.assign(j, { vivant: j.slot >= 0 && !j.roi, reviendra: false, rep: true, dort: 0, vote: -1, or: false, geant: false, zone: this.de(4) }); }
    this.contre = this.contreApres || null; this.contreApres = this.tempete = null; this.menu = this.finale && !this.theme && !this.roi && !this.attente.some(a => a.k === 'theme') ? this.carte() : null; this.robots(); this.ev('salon', {});
    if (!this.finale && !this.roi && this.futurRoi) { const j = this.joueurs.get(this.futurRoi); this.futurRoi = null; if (j) this.couronner(j, REGNE_GAGNANT, false); }
  }
  carte() { const L = [...CLES]; for (let i = L.length - 1; i > 0; i--) { const k = this.de(i + 1); [L[i], L[k]] = [L[k], L[i]]; } return L.slice(0, 4); }
  // ---------- le trône : le roi ne joue pas, il choisit la couleur qui tombe
  couronner(j, n, paye = true) {
    if (this.roi?.id === j.id) { this.roi.reste += n; this.roi.paye ||= paye; this.ev('regne', { j, n }); return; }
    if (this.roi) this.descendre('remplace'); if (this.theme && !this.theme.par) this.theme = null; if (this.phase === 'salon') this.menu = null; if (j.vote >= 0) this.retirerVote(j);
    Object.assign(j, { vivant: false, roi: true, dort: 0, reviendra: false }); this.roi = { id: j.id, nom: j.nom, reste: n, fait: 0, ordre: -1, paye }; this.ev('roi', { j, paye });
  }
  descendre(raison) { const j = this.joueurs.get(this.roi.id); this.roi = null; if (!j) return; j.roi = false; j.vivant = raison !== 'revolution' && !this.subite && j.slot >= 0 && this.phase !== 'fin'; j.rep = true; j.dort = 0; if (this.phase === 'chute') { j.reviendra = j.vivant; j.vivant = false; } this.ev(raison === 'revolution' ? 'revolution' : 'descend', { j, raison }); }
  // ---------- le thème choisi par un gros cadeau, ou voté par tous avant la finale
  demanderTheme() { const j = this.joueurs.get(this.attente.shift().id); if (!j) return this.choix(); this.phase = 'theme'; this.reste = T.theme; this.manche = Math.min(this.manche, 1); this.menu = null; this.maitre = j.id; this.quiz = null; this.type = 'une'; this.tombent = []; this.viderVotes(); this.ev('menu', { j }); for (const f of this.frites) this.revivre(f); }
  lancerTheme(cle, n, par) { this.theme = { cle, nom: THEMES[cle].nom, reste: n, total: n, par }; this.menu = null; this.maitre = null; this.ev('theme', { theme: this.theme }); }
  suite() {
    if (this.menu && this.phase === 'salon') { const v = [0, 0, 0, 0]; for (const j of this.vrais) if (j.vivant && j.choisi === this.partie) v[j.zone]++; const m = Math.max(...v), L = [0, 1, 2, 3].filter(i => v[i] === m); this.lancerTheme(this.menu[L[this.de(L.length)]], SERIE_FINALE, null); }
    if (this.phase === 'theme') { if (this.maitre) this.lancerTheme(CLES[this.de(CLES.length)], SERIE_THEME, this.joueurs.get(this.maitre)?.nom || null); return this.choix(); }
    if (this.theme && !this.theme.reste) { this.theme = null; this.ev('finTheme', {}); }
    if (!this.theme?.par && this.attente.length) { this.theme = null; return this.demanderTheme(); } return this.choix();
  }
  viderVotes() { this.votes = [0, 0, 0, 0]; for (const j of this.joueurs.values()) j.vote = -1; }
  retirerVote(j) { if (this.type !== 'quiz') this.votes[j.vote]--; j.vote = -1; }
  pseudo() { const pris = new Set(this.tous().map(j => simple(j.nom))), L = PSEUDOS.filter(n => !pris.has(simple(n))); return L.length ? L[this.de(L.length)] : 'Patate ' + (this.nRobot + 1); }
  robots() { const veut = Math.max(0, ROBOTS - this.vrais.length), R = this.tous().filter(j => j.robot); for (let i = R.length; i < veut; i++) this.creer(this.pseudo(), true); if (this.phase === 'salon') for (let i = veut; i < R.length; i++) this.retirer(R[i]); }
  choisirType() { const v = this.vivants, n = this.manche; if (this.contre) return 'contre'; if (this.theme?.reste) return 'quiz'; if (n === 1) return 'une'; if (n > SUBITE + 1 || (this.vrais.length && !this.roi && !v.some(j => !j.robot) && !this.vrais.some(j => this.vaRevenir(j)))) return 'seule'; if (v.length <= 4) return this.type === 'deux' && !this.roi ? 'quiz' : 'deux'; const s = ['une', 'une', 'quiz', 'quiz', 'quiz', 'deux', 'deux', 'pleine', 'pleine', ...(n > 3 ? ['seule'] : [])].filter(x => (x !== this.type || x === 'une') && !(this.roi && (x === 'quiz' || x === 'pleine'))); return s[this.de(s.length)]; }
  // une question posée ne revient pas avant 24 h, même si la page est rechargée
  posee(q, r) { const t = this.memoire[empreinte(q, r)]; return t !== undefined && this.heure() - t < JOUR; }
  neuves(cle) { return BANQUE[cle].filter(([q, r]) => !this.posee(q, r)); }
  question(cle) {   // on pioche parmi les questions pas encore posées : pas de répétition avant d'en avoir fait le tour
    let q, bonne, f; const libre = !cle; if (libre) { for (let i = 0; i < 40; i++) { const L = this.r() < 0.5 ? DEBUT : CLES; cle = L[this.de(L.length)]; if (cle !== this.dernierTheme && !THEMES[cle].repris && (THEMES[cle].fab || this.neuves(cle).length)) break; } this.dernierTheme = cle; }
    if (THEMES[cle].fab) { for (let i = 0; i < 30; i++) { [q, bonne, f] = THEMES[cle].fab((n) => this.de(n)); if (!this.posee(q, bonne)) break; } } else {
      let P = this.neuves(cle); if (!P.length) { const age = ([a, b]) => this.memoire[empreinte(a, b)] || 0, t = BANQUE[cle].map(age).sort((a, b) => a - b)[Math.floor(BANQUE[cle].length / 4)]; P = BANQUE[cle].filter(x => age(x) <= t); } [q, bonne, f] = P[this.de(P.length)]; f = [...f]; while (f.length > 3) f.splice(this.de(f.length), 1); }
    this.memoire[empreinte(q, bonne)] = this.heure(); const r = [bonne, ...f]; for (let i = 3; i > 0; i--) { const k = this.de(i + 1); [r[i], r[k]] = [r[k], r[i]]; } return { q, reponses: r, bonne: r.indexOf(bonne), theme: THEMES[cle].nom };
  }
  choix() {
    this.phase = 'choix'; if (this.roi && !this.theme) { if (this.roi.reste <= 0) this.descendre('fini'); else { this.roi.reste--; this.roi.fait++; } } if (this.roi) this.roi.ordre = -1;
    this.manche++; this.tombent = []; for (const j of this.vrais) if (j.reviendra || (this.manche - j.cuite > ABSENCE && this.vaRevenir(j))) { j.reviendra = false; this.revivre(j); } const seul = this.joueurs.get(this.contre); if (seul && !seul.vivant) { if (seul.roi) this.descendre('contre'); seul.vivant = true; seul.dort = 0; this.ev('revient', { j: seul }); } this.type = this.choisirType(); this.quiz = this.type === 'quiz' ? this.question(this.theme?.cle) : null; if (this.quiz && this.theme) this.theme.reste--; this.reste = this.type === 'contre' ? T.contre : T.choix + (this.quiz ? T.quiz : 0); this.votes = [0, 0, 0, 0]; this.tombent = []; this.robots();
    for (const j of this.joueurs.values()) { j.rep = false; j.vote = -1; j.prevu = j.robot ? 1.5 + this.r() * (this.reste - 3) : -1; } this.ev('manche', { type: this.type }); if (this.orDu) this.pluieOr(); if (this.retourDu) { this.retourDu = false; const F = this.frites; for (const j of F) this.revivre(j); if (F.length) this.ev('retour', { par: null, nombre: F.length }); }
  }
  suspense() { this.phase = 'suspense'; this.reste = T.suspense; const dort = []; for (const j of this.vivants) if (!j.robot) { if (j.rep) j.dort = 0; else if (++j.dort >= 2) dort.push(j); } if (this.tempete && !this.quiz && this.type !== 'contre') { for (const j of this.vivants) j.zone = this.de(4); this.ev('tempete', { par: this.tempete }); this.tempete = null; } this.tombent = this.tirer(); this.ev('suspense', { dort }); }
  tirer() {
    const c = this.compte(), p = c.map((n, i) => (n ? 1 : 0.15) + this.votes[i] * 0.6); if (this.type === 'quiz') return [0, 1, 2, 3].filter(i => i !== this.quiz.bonne); if (this.type === 'contre') { const z = this.joueurs.get(this.contre)?.zone; return [0, 1, 2, 3].filter(i => i !== z); }
    if (this.type === 'pleine') { const s = c.map((n, i) => n + this.votes[i] + this.r() * 0.5); return [s.indexOf(Math.max(...s))]; }
    const out = [], roi = this.roi?.ordre ?? -1; if (roi >= 0) { out.push(roi); p[roi] = 0; } const n = { une: 1, deux: 2, seule: 3 }[this.type]; while (out.length < n) { let x = this.r() * p.reduce((a, b) => a + b, 0), k = 0; while (k < 3 && x >= p[k]) x -= p[k++]; if (p[k] > 0) { out.push(k); p[k] = 0; } else { const q = p.findIndex(v => v > 0); out.push(q); p[q] = 0; } } return out;
  }
  chute() {
    this.phase = 'chute'; this.reste = T.chute; let morts = [], sauves = []; const v = this.vivants, bon = [0, 1, 2, 3].filter(i => !this.tombent.includes(i));
    const personne = this.type === 'quiz' && !v.some(j => j.zone === this.quiz.bonne); if (personne) this.tombent = [];
    if (this.type === 'contre') morts = v.filter(j => j.id !== this.contre); else for (const j of v) { const endormi = j.dort >= 3; if (!endormi && !this.tombent.includes(j.zone)) continue; if (j.bouclier && !endormi && this.manche <= SUBITE + 2) { j.bouclier = false; j.zone = bon[this.de(bon.length)]; sauves.push(j); } else morts.push(j); }
    for (const j of morts) { j.vivant = false; j.serie = 0; j.cuite = this.manche; } for (const j of v) if (j.vivant) { j.serie++; this.gagner(j, 10); } const ordre = this.type !== 'quiz' && this.roi?.ordre >= 0 ? this.roi.ordre : -1; if (ordre >= 0) { const r = this.joueurs.get(this.roi.id), n = morts.filter(j => !j.robot && j.zone === ordre).length; if (r && n) this.gagner(r, Math.min(50, n * 5)); } for (const j of morts) if (this.type === 'contre' && !j.robot) { j.bouclier = true; this.gagner(j, 10); } for (const j of this.vrais) if (!j.vivant && !j.roi && j.vote >= 0) { if (this.type === 'quiz' ? j.vote === this.quiz.bonne : this.tombent.includes(j.vote)) { this.gagner(j, 15); j.reussi = true; if (this.theme && this.type === 'quiz') j.reviendra = true; } }
    this.derniers = morts; this.ev('chute', { zones: this.tombent, morts, sauves, personne, ordre, contre: this.type === 'contre' ? this.joueurs.get(this.contre) : null }); if (this.type === 'contre') this.contre = null;
  }
  fin(gagnants) { this.phase = 'fin'; if (this.contre) { this.contreApres = this.contre; this.contre = null; } this.reste = T.fin; this.gagnants = gagnants; const seul = gagnants.length === 1; for (const j of gagnants) { if (!j.robot) { j.gains++; this.gagner(j, seul ? 100 : 40); } } const encore = seul && this.reine === gagnants[0].id; this.reine = seul ? gagnants[0].id : null; if (seul && !gagnants[0].robot) this.futurRoi = this.reine; this.ev('fin', { gagnants, encore }); }
  pas(dt) {
    this.temps += dt; this.tJauge += dt; if (this.tJauge > this.tBaisse) { this.tBaisse += 20; this.but = Math.min(this.but, Math.round(Math.max(80, this.jauge + 25, this.but * 0.6))); } this.reste -= dt; if (this.phase === 'choix') for (const j of this.joueurs.values()) if (j.robot && j.vivant && j.prevu >= 0 && this.reste < j.prevu) { j.prevu = -1; const z = this.quiz && this.r() < 0.5 ? this.quiz.bonne : this.de(4); this.bouger(j, z); }
    if (this.reste > 0) return; if (this.phase === 'salon' || this.phase === 'theme') return this.suite(); if (this.phase === 'choix') return this.suspense(); if (this.phase === 'suspense') return this.chute(); if (this.phase === 'fin') return this.salon();
    const v = this.vivants; if (v.length + (this.manche < SUBITE ? this.vrais.filter(j => j.reviendra).length : 0) > 1) return this.suite(); this.fin(v.length ? v : this.derniers.length ? this.derniers : this.tous().slice(0, 1));
  }
  bouger(j, z) { j.rep = true; j.dort = 0; const a = j.zone; j.zone = z; this.ev('bouge', { j, de: a }); }
  // ---------- messages du public
  recevoir(e) {
    if (!e?.nom) return; if (e.type === 'like') return this.like(e); const neuf = !this.joueurs.has(simple(e.nom)), j = this.joueur(e.nom);
    if (e.type === 'chat') {
      if (this.phase === 'theme' && j.id === this.maitre) { const c = lireTheme(e.texte); if (c) { this.lancerTheme(c, SERIE_THEME, j.nom); this.reste = 2.8; } else this.ev('pasTheme', { j }); return; }
      const z = lire(e.texte, this.phase === 'choix' ? this.quiz?.reponses : null); if (/\bdans(e|er|es)\b/.test(simple(e.texte))) this.ev('danse', { j });
      if (j.roi) { if (z >= 0 && this.phase === 'choix' && !this.quiz) { this.roi.ordre = z; this.ev('ordre', { j, z }); } return; }
      if (z < 0) { if (j.vivant) { j.dort = 0; if (this.phase === 'choix' && !this.quiz) j.rep = true; } if (!neuf) this.ev('parle', { j }); return; }
      if (j.vivant) { if (['choix', 'salon', 'theme'].includes(this.phase)) { j.choisi = this.partie; this.bouger(j, z); } return; }
      if (this.phase === 'choix') { if (j.vote >= 0) this.votes[j.vote]--; j.vote = z; if (this.type !== 'quiz') this.votes[z]++; else if (j.vote >= 0) this.votes = [0, 0, 0, 0]; this.ev('vote', { j, z }); }
    } else if (e.type === 'abonne') { j.toque = true; j.bouclier = true; this.revivre(j); this.gagner(j, 30); this.ev('abonne', { j }); }
    else if (e.type === 'cadeau') this.cadeau(j, (e.pieces || 1) * (e.nombre || 1));
    else if (e.type === 'partage') { j.bouclier = true; this.gagner(j, 20); this.ev('partage', { j }); }
  }
  cadeau(j, p) {
    // une série de petits dons s'additionne : 5 roses de suite valent un don de 5
    const avant = this.temps - (j.donA ?? -99) < 20 ? j.cumul : 0; j.cumul = avant + p; j.donA = this.temps; const seul = POUVOIRS.find(x => p >= x[0]), serie = POUVOIRS.find(x => j.cumul >= x[0] && avant < x[0]), k = (serie && serie[0] > seul[0] ? serie : seul)[1]; j.bouclier = true; if (j.cumul >= 5) j.or = true; if (j.cumul >= 30) j.geant = true;
    if (j.slot < 0) { const f = [...this.frites, ...(p >= 30 ? this.vrais : [])].find(x => x.slot >= 0 && !x.or && !x.roi); if (f) { f.vivant = false; j.slot = f.slot; f.slot = -1; this.ev('sort', { j: f }); this.ev('entre', { j }); } }
    if (k !== 'roi' && k !== 'legende') this.revivre(j); this.gagner(j, Math.min(200, 10 + p)); this.ev('cadeau', { j, p, k });
    if (k === 'retour') this.retour(j.nom); if (k === 'tempete') this.tempete = j.nom; if (k === 'roi') this.couronner(j, REGNE); if (k === 'legende') this.couronner(j, REGNE * 2); if (k === 'theme' || k === 'legende') this.attente.push({ k: 'theme', id: j.id }); if (k === 'contre') this.contreTous(j);
  }
  // tout le monde tombe sauf lui : tout de suite si on est en train de choisir, sinon à la manche suivante
  contreTous(j) {
    if (this.roi?.id === j.id) this.descendre('contre'); if (j.slot < 0) return; const vite = this.phase === 'choix'; this.contre = j.id; if (this.phase === 'fin') { this.contreApres = j.id; return; }
    if (!j.vivant && this.phase !== 'salon') { if (this.phase === 'chute') j.reviendra = true; else { j.vivant = true; j.dort = 0; j.rep = true; if (j.vote >= 0) this.retirerVote(j); this.ev('revient', { j }); } }
    if (vite) { if (this.quiz && this.theme) this.theme.reste++; this.type = 'contre'; this.quiz = null; this.reste = T.contre; this.viderVotes(); } this.ev('contre', { j, vite });
  }
  // objectif d'abonnés atteint : tout le monde revient, en or, avec un bouclier. Si ce n'est pas le moment, ça tombe à la prochaine manche possible
  pluieOr() { this.orDu = this.phase !== 'choix' || this.subite || !!this.contre; if (this.orDu) return; for (const j of this.vrais) { if (!j.roi && j.slot >= 0) { this.revivre(j); j.or = j.bouclier = true; } this.gagner(j, 50); } this.ev('pluieOr', {}); }
  // toujours devant l'écran, et son retour tombe avant la mort subite : on ne presse pas la fin de la partie sans lui
  vaRevenir(j) { return !j.vivant && !j.roi && j.slot >= 0 && this.temps - j.vu < 150 && j.cuite + ABSENCE < SUBITE; }
  revivre(j) { if (j.vivant || j.roi || this.subite || !this.enJeu || this.phase === 'chute' || j.slot < 0) return false; j.vivant = true; j.dort = 0; j.rep = true; const bon = [0, 1, 2, 3].filter(i => !this.tombent.includes(i)); j.zone = bon[this.de(bon.length)]; if (j.vote >= 0) this.retirerVote(j); this.ev('revient', { j }); return true; }
  retour(par) { if (!par && this.roi && this.roi.fait >= 3) this.descendre('revolution'); const F = this.frites; if (this.phase === 'choix' && !this.subite && F.length) { for (const j of F) this.revivre(j); this.ev('retour', { par, nombre: F.length }); } else if (!this.subite && ['suspense', 'chute'].includes(this.phase)) this.retourDu = true; else { for (const j of this.vrais) j.bouclier = true; this.ev('boucliers', { par }); } }   // jauge pleine pendant une chute : le retour se fait au début de la manche suivante
  like(e) {
    const n = Math.max(1, Math.min(200, e.nombre || 1)), j = this.joueurs.get(simple(e.nom)); if (j) { j.vu = this.temps; if (j.vivant) j.dort = 0; j.likes += n; if (j.likes >= LIKES_BOUCLIER) { j.likes %= LIKES_BOUCLIER; if (!j.bouclier) { j.bouclier = true; this.ev('bouclier', { j }); } } }
    this.jauge += n; this.ev('like', { j, n }); if (this.jauge >= this.but) { this.jauge = 0; this.but = Math.round(Math.max(80, Math.min(6000, this.but * (this.tJauge < 60 ? 1.6 : this.tJauge > 180 ? 0.8 : 1.1)))); this.tJauge = 0; this.tBaisse = 90; this.retour(null); }
  }
  classement(n = 3) { return this.vrais.filter(j => j.pts > 0).sort((a, b) => b.pts - a.pts).slice(0, n); }
}
// garde les questions des dernières 24 h
export function rafraichir(memoire, heure) { for (const k in memoire) if (!(heure - memoire[k] < JOUR && memoire[k] <= heure)) delete memoire[k]; return memoire; }
// garde seulement les joueurs les plus récents, pour ne pas remplir la mémoire de l'appareil
export function alleger(stock, max = 2000) { const k = Object.keys(stock); if (k.length <= max) return stock; return Object.fromEntries(k.map(x => [x, stock[x]]).sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(0, max)); }
