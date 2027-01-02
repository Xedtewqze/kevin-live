// Les règles de Body Beat, sans affichage : le chat écrit une partie du corps, une touche tombe avec le pseudo, le dragon la danse.
export const REGLES = { niveaux: 5, temps: 144, vies: 3, demo: 1.35, pause: 24, ko: 24, stop: 17, objectif: 5, file: 30, gagne: 15 };
// mot à écrire, ce que dit le dragon, emplacement au choix (les épaules sont toujours là)
export const PARTIES = { e: { mot: 'ÉPAULE' }, m: { mot: 'MAINS' }, t: { mot: 'TÊTE' }, b: { mot: 'BRAS' }, g: { mot: 'GENOU' }, p: { mot: 'PIED' }, n: { mot: 'NEZ' } };
export const CHOIX = ['m', 't', 'b', 'g', 'p', 'n'], BPM = [112, 118, 124, 130, 136];
const MOTIFS = [['m', /\b(MAINS?|CLAPS?|TAPE)\b/], ['t', /\bTETES?\b/], ['b', /\bBRAS\b/], ['g', /\bGENOUX?\b/], ['p', /\bPIEDS?\b/], ['n', /\bNEZ\b/], ['e', /\bEPAULES?\b/]];
export const simple = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
export function partieDite(t) { const s = simple(t); let r = null, i = 1e9; for (const [p, m] of MOTIFS) { const k = s.search(m); if (k >= 0 && k < i) { r = p; i = k; } } return r; }
// « 3 », « 3 erreurs », « j'ai fait 12 fautes » ; pas « 1000 » ni une heure
export function erreursDites(t) { const m = simple(t).match(/(?:^|[^\d:H])(\d{1,2})(?![\d:H])/); if (m) return +m[1]; return /\b(ZERO|AUCUNE?)\b/.test(simple(t)) ? 0 : null; }
// une mesure = 4 temps ; 0 à 3 = colonne, + = en même temps, ~ = touche longue de 2 temps
const MESURES = [
  ['0:0 2:3', '0:0 1:3 2:0', '0:1 2:2', '0:0 2:1', '0:3 2:2', '0:1 1:1 2:2'],
  ['0:0 1:3 2:1 3:1', '0:1 1:2 2:1', '0:0 1:1 2:3 3:1', '0:2~', '0:0 1:2 2:3 3:2', '0:0+3 2:1'],
  ['0:0 1:1 2:3 3:2', '0:1 1:1 2:2 3:2', '0:0 .5:3 1:0 2:1 3:2', '0:1~ 3:0', '0:0+3 1:1 2:0+3 3:2', '0:3 1:2 2:0 3:1'],
  ['0:0 .5:3 1:1 2:0 2.5:3 3:2', '0:1 1:2 2:1 3:2', '0:0+1 2:3+1', '0:2~ 2:0 3:3', '0:0+3 1:1 2:2 3:0+3', '0:1 1:0 2:2 3:3'],
  ['0:0+1 1:2 2:3+1 3:2', '0:0 .5:3 1:0 1.5:3 2:1 3:2', '0:0+3 1:1 1.5:2 2:0+3 3:2', '0:1 1:2 2:0+1 3:3+1', '0:0 1:1 2:2 3:3', '0:1~ 2:0+3 3:2'] ];
export class Partie {
  constructor(signal, hasard = Math.random, record = 0, victoires = 0) { Object.assign(this, { signal, hasard, record, victoires }); this.t = this.k = 0; this.parties = 0; this.abonnes = 0; this.suivis = new Set(); this.publics = new Map(); this.nouvelle(); }
  nouvelle() { this.parties++; this.niveau = 0; this.vies = REGLES.vies; this.energie = 100; this.combo = 0; this.heros = new Map(); this.votes = new Map(); this.erreurs = new Map(); this.cols = ['eg', 'm', 't', 'ed']; this.disco = this.turbo = this.statue = 0; this.bombe = null; this.vip = []; this.file = []; this.debit = 0; this.cote = 0; this.signal('debut', {}); this.demarrer(); }
  get bpm() { return BPM[this.niveau] * (this.turbo > 0 ? 1.18 : 1); }
  get danse() { return this.phase === 'danse'; }
  get parts() { return this.cols.slice(1, 3); }
  // le dragon montre les gestes un par un, puis ça part
  demarrer() { this.phase = 'demo'; this.reste = REGLES.demo * 4; this.pas4 = -1; this.notes = []; this.file = this.file.slice(-REGLES.file); this.bombe = null; this.statue = 0; this.prevus = this.niveau ? { fatigue: 22 + Math.floor(this.hasard() * 12), statue: 56 + Math.floor(this.hasard() * 16), bombe: 90 + Math.floor(this.hasard() * 20) } : { fatigue: 44, bombe: 92 }; this.fatigue = 0; }
  heroique(nom, v) { if (nom) this.heros.set(nom, (this.heros.get(nom) || 0) + v); }
  charger(v) { if (this.phase === 'danse' || this.phase === 'pause') this.energie = Math.min(100, this.energie + v); }
  recevoir(e) {
    const nom = String(e?.nom || '').slice(0, 30); if (!nom) return;
    if (e.type !== 'like') { this.publics.delete(nom); this.publics.set(nom, this.t); if (this.publics.size > 40) this.publics.delete(this.publics.keys().next().value); }
    if (e.type === 'like') this.like(nom, Math.max(1, Math.min(200, Math.round(+e.nombre) || 1)));
    else if (e.type === 'chat') this.lire(nom, String(e.texte || '').slice(0, 200));
    else if (e.type === 'cadeau') this.cadeau(nom, Math.max(1, +e.pieces || 1), Math.max(1, Math.min(1000, Math.round(+e.nombre) || 1)));
    else if (e.type === 'abonne') this.abonner(nom);
    else if (e.type === 'partage') { this.charger(12); this.heroique(nom, 8); this.signal('partage', { nom }); }
  }
  like(nom, n) { this.heroique(nom, n * 0.2); if (this.phase === 'ko') return this.aider(nom, n); this.debit += n; const v = n * 0.9 / (1 + this.debit / 5); this.charger(v); this.signal('like', { nom, v }); }
  aider(nom, n) { this.force += n; this.sauveurs.add(nom); this.signal('aide', { n }); if (this.force >= this.besoin) this.relever(nom); }
  lire(nom, texte) {
    const s = simple(texte); if (this.phase === 'ko') return this.aider(nom, /\b(DEBOUT|ALLEZ|GO)\b/.test(s) ? 3 : 1);
    if (this.bombe && /\b(STOP|NON+)\b/.test(s)) { this.bombe = null; this.heroique(nom, 15); this.charger(15); return this.signal('sauve', { nom }); }
    const p = partieDite(texte); if (this.phase === 'pause') { const n = erreursDites(texte); if (n !== null && !p) { this.erreurs.delete(nom); this.erreurs.set(nom, n); this.heroique(nom, 3); return this.signal('erreurs', { nom, n }); } }
    if (!p) return; if (p !== 'e') { this.votes.delete(nom); this.votes.set(nom, p); } this.heroique(nom, 4); this.charger(1.5);
    if (p === 'e' || this.parts.includes(p)) this.demander(nom, p); else this.signal('vote', { nom, p });
  }
  // une seule touche en attente par personne, pour que tout le monde passe
  demander(nom, p, or = false) { if (!or && this.file.some(f => f.nom === nom) || !or && this.file.length >= REGLES.file) return false; const f = { nom, p, or }; if (or) { const i = this.file.findIndex(x => !x.or); this.file.splice(i < 0 ? this.file.length : i, 0, f); } else this.file.push(f); this.signal('touche', f); return true; }
  compte() { const r = Object.fromEntries(CHOIX.map(p => [p, 0])); for (const p of this.votes.values()) r[p]++; return r; }
  cadeau(nom, pieces, nombre) {
    const total = pieces * nombre; this.heroique(nom, total * 4); let cle;
    if (pieces >= 500) { cle = 'disco'; this.disco = Math.min(90, this.disco + 30 * nombre); this.energie = 100; } else if (pieces >= 30) { cle = 'statue'; if (this.danse) this.figer(nom); else this.voulue = nom; } else if (pieces >= 10) { cle = 'vip'; this.monter(nom, 120); } else if (pieces >= 5) { cle = 'turbo'; this.turbo = Math.min(40, this.turbo + 14); } else { cle = 'or'; for (let i = 0; i < Math.min(3, nombre); i++) this.demander(nom, this.hasard() < 0.5 ? this.parts[i % 2] : 'e', true); }
    if (this.phase === 'ko') this.aider(nom, 8 + total * 2); else this.charger(8 + Math.min(60, total * 1.2)); this.signal('cadeau', { nom, cle, pieces, nombre });
  }
  monter(nom, duree, lunettes = false) { const v = this.vip.find(x => x.nom === nom); if (v) { v.reste = Math.max(v.reste, duree); return; } this.vip.push({ nom, reste: duree, lunettes, ne: this.t }); if (this.vip.length > 4) this.vip.shift(); }
  abonner(nom) { const id = nom.toLowerCase(); if (this.suivis.has(id)) return; this.suivis.add(id); this.abonnes++; this.heroique(nom, 20); this.monter(nom, 90, true); this.charger(20); if (this.phase === 'ko') this.aider(nom, 15); this.signal('abonne', { nom }); if (this.abonnes % REGLES.objectif === 0) { this.disco = Math.max(this.disco, 15); this.signal('fete', { nom }); } }
  megaFete() { this.disco = Math.max(this.disco, 30); this.energie = 100; this.vies = Math.min(REGLES.vies, this.vies + 1); if (this.phase === 'ko') this.relever(''); this.signal('mega', {}); }
  figer(nom) { if (this.statue > 0) return; this.statue = 5; this.signal('statue', { nom }); }
  relever(nom) { const n = this.sauveurs.size; this.phase = 'danse'; this.fatigue = 0; this.energie = 75; this.combo = 0; this.reculer(); this.signal('debout', { nom, nombre: n }); }
  reculer() { this.notes = this.notes.filter(n => n.k > this.k + 0.1); }
  avancement() { return this.phase === 'danse' || this.phase === 'ko' ? Math.max(0, Math.min(1, (this.k - this.k0) / REGLES.temps)) : this.phase === 'pause' ? 1 : 0; }
  composer() {   // toujours 3 mesures d'avance
    while (this.mesure * 4 + this.k0 < this.k + 12 && this.mesure * 4 < REGLES.temps - 2) { const L = MESURES[this.niveau], i = (this.derniere + 1 + Math.floor(this.hasard() * (L.length - 1))) % L.length; this.derniere = i; const debut = this.k0 + this.mesure * 4; if (this.mesure++ === 0) continue;
      for (const bout of L[i].split(' ')) { const [b, q] = bout.split(':'), d = q.includes('~') ? 1.5 : 0; for (const c of q.replace('~', '').split('+')) this.notes.push({ k: debut + +b, c: +c, p: this.cols[+c], d, nom: '', or: false, n: this.numero = (this.numero || 0) + 1 }); } }
    // les touches demandées prennent la prochaine place libre de leur colonne, à 3 temps au moins : on les voit tomber
    for (let i = 0; i < this.file.length; i++) { const f = this.file[i], n = this.notes.find(x => !x.nom && x.k > this.k + 3.2 && (f.p === 'e' ? x.p === 'eg' || x.p === 'ed' : x.p === f.p)); if (n) { n.nom = f.nom; n.or = f.or; this.file.splice(i--, 1); } }
  }
  pas(dt) {
    this.t += dt; this.debit *= Math.exp(-dt * 0.7); const q = (n) => { this[n] = Math.max(0, this[n] - dt); }; for (let i = this.vip.length - 1; i >= 0; i--) if ((this.vip[i].reste -= dt) <= 0) this.vip.splice(i, 1);
    if (this.statue > 0) { q('statue'); if (!this.statue) this.signal('finStatue', {}); return; }
    if (this.phase !== 'ko') this.k += dt * this.bpm / 60; if (this.phase === 'danse') { if (this.disco > 0) { q('disco'); if (!this.disco) this.signal('finDisco', {}); } q('turbo'); }
    this[{ demo: 'pasDemo', danse: 'pasDanse', pause: 'pasPause', ko: 'pasKo', gagne: 'pasGagne' }[this.phase]](dt);
  }
  pasDemo(dt) { this.reste -= dt; const i = Math.min(3, Math.floor(4 - this.reste / REGLES.demo)); if (i !== this.pas4 && this.reste > 0) { this.pas4 = i; this.signal('geste', { i, p: [this.cols[0], this.cols[3], this.cols[1], this.cols[2]][i] }); } if (this.reste <= 0) { this.phase = 'danse'; this.k0 = Math.ceil(this.k); this.mesure = 0; this.derniere = 0; this.signal('partie', {}); if (this.voulue) { const n = this.voulue; this.voulue = ''; this.figer(n); } } }
  pasDanse(dt) {
    this.composer(); const avant = this.k - dt * this.bpm / 60; for (const n of this.notes) if (n.k > avant && n.k <= this.k) { this.combo++; if (this.combo > this.record) { if (!this.batu && this.record > 30) { this.batu = true; this.signal('record', { combo: this.combo }); } this.record = this.combo; } this.signal('frappe', n); } this.notes = this.notes.filter(n => n.k + n.d > this.k - 2);
    const fait = this.k - this.k0; if (this.prevus.fatigue < fait) { this.prevus.fatigue = 999; this.fatigue = 11; this.signal('fatigue', {}); } this.fatigue = Math.max(0, this.fatigue - dt); if (this.prevus.statue < fait) { this.prevus.statue = 999; this.figer(''); } if (this.prevus.bombe < fait) { this.prevus.bombe = 999; this.bombe = { reste: REGLES.stop }; this.signal('bombe', {}); }
    if (this.bombe && (this.bombe.reste -= dt) <= 0) { this.bombe = null; this.combo = 0; this.energie = Math.max(8, this.energie - 30); this.signal('boum', {}); }
    if (this.disco <= 0) this.energie -= dt * (0.8 + this.niveau * 0.1 + Math.min(2.3, this.debit * 0.2)) * (this.fatigue > 0 ? 2.6 : 1); if (this.energie <= 0) { this.energie = 0; this.phase = 'ko'; this.reste = REGLES.ko; this.force = 0; this.sauveurs = new Set(); this.bombe = null; this.combo = 0; this.besoin = Math.round(Math.min(160, 7 + this.debit * 6 + this.publics.size * 0.1)); return this.signal('ko', {}); }
    if (fait >= REGLES.temps) { this.bombe = null; if (this.niveau === REGLES.niveaux - 1) { this.phase = 'gagne'; this.reste = REGLES.gagne; this.victoires++; return this.signal('gagne', { heros: this.podium() }); } this.phase = 'pause'; this.reste = REGLES.pause; this.erreurs.clear(); this.votes.clear(); this.signal('pause', { suivant: this.niveau + 1 }); }
  }
  podium(n = 3) { return [...this.heros].sort((a, b) => b[1] - a[1]).slice(0, n).map(([nom, v]) => [nom, Math.round(v)]); }
  pasPause(dt) { this.reste -= dt; if (this.reste > 0) return; this.choisir(); this.niveau++; this.energie = Math.max(70, this.energie); this.signal('niveau', { n: this.niveau }); this.demarrer(); }
  // les deux plus demandées passent ; sans vote, on change quand même
  choisir() { const c = this.compte(), h = new Map(CHOIX.map(p => [p, this.hasard() + (this.parts.includes(p) ? 0 : 1)])); const [a, b] = [...CHOIX].sort((x, y) => c[y] - c[x] || h.get(y) - h.get(x)); this.cols = ['eg', a, b, 'ed']; this.file = this.file.filter(f => f.p === 'e' || f.p === a || f.p === b); for (const [nom, p] of this.votes) if (p === a || p === b) this.demander(nom, p); }
  pasKo(dt) { this.reste -= dt; if (this.reste > 0) return; this.vies--; if (this.vies <= 0) { this.signal('perdu', { heros: this.podium() }); return this.nouvelle(); } this.energie = 100; this.signal('reprise', { vies: this.vies }); this.demarrer(); }
  pasGagne(dt) { this.reste -= dt; if (this.reste <= 0) { const f = this.file; this.nouvelle(); this.file = f.filter(x => x.or); } }
}
