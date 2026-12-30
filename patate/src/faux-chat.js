import { THEMES, CLES } from './questions.js';
// Faux public pour essayer le jeu sans live. En vrai live, les mêmes événements viennent de TikTok.
const NOMS = ['lea.bnt', 'Mathis_07', 'noah.zr', 'inès', 'Yanis93', 'chloe_x', 'TomTom', 'sarah.mlk', 'Enzo', 'lina', 'rayan_fc', 'Jade', 'Hugo_le_vrai', 'manon.d', 'Adam', 'zoé', 'kylian.b', 'Camille', 'Nino', 'Louane_', 'Mehdi', 'Emma.r', 'Sacha', 'lola', 'papi_jo', 'Ambre', 'Diego', 'nana.k', 'Théo', 'Maëlys', 'Ilyes', 'coco75', 'Rose', 'Malo', 'Anouk', 'Bilal', 'Eva', 'juju', 'Marius', 'Soline', 'Naël', 'lulu.p', 'Oscar', 'Tess', 'Kenza', 'Robin', 'Mila', 'Axel'];
const COUL = ['rouge', 'bleu', 'vert', 'jaune'], DIVERS = ['patate !!', 'mdrrr', 'danse', 'c’est quoi ce jeu', 'nooon ma patate', 'je suis une frite', 'allez'];
export class FauxChat {
  constructor(envoyer, partie) { this.envoyer = envoyer; this.partie = partie; this.i = 1; this.dit = new Map(); this.phase = ''; }
  static FOULES = [['vide', 0], ['normal', 14], ['foule', 46]];
  changer() { this.i = (this.i + 1) % 3; return FauxChat.FOULES[this.i][0]; }
  nom() { return NOMS[Math.floor(Math.random() * Math.max(1, FauxChat.FOULES[this.i][1]))]; }
  pas(dt) {
    const n = FauxChat.FOULES[this.i][1], p = this.partie(), r = Math.random; if (!n) return; if (p.phase !== this.phase) { this.phase = p.phase; this.dit.clear(); if (p.phase === 'choix' || p.phase === 'salon' || p.phase === 'theme') for (let i = 0; i < n; i++) if (r() < 0.8) this.dit.set(NOMS[i], 1 + r() * (p.reste - 2)); }
    for (const [nom, t] of this.dit) if (p.reste < t) { this.dit.delete(nom); const z = p.quiz && r() < 0.6 ? p.quiz.bonne : Math.floor(r() * 4); this.envoyer({ type: 'chat', nom, texte: r() < 0.3 ? String(z + 1) : p.quiz && r() < 0.4 ? p.quiz.reponses[z] : COUL[z] }); }
    const roi = p.roi && p.joueurs.get(p.roi.id), m = p.phase === 'theme' && p.joueurs.get(p.maitre); if (roi && NOMS.includes(roi.nom) && p.phase === 'choix' && r() < 0.3 * dt) this.envoyer({ type: 'chat', nom: roi.nom, texte: COUL[Math.floor(r() * 4)] }); if (m && NOMS.includes(m.nom) && p.reste < 12) { const k = Math.floor(r() * CLES.length); this.envoyer({ type: 'chat', nom: m.nom, texte: r() < 0.5 ? String(k + 1) : THEMES[CLES[k]].nom.toLowerCase() }); }
    if (r() < n * 0.35 * dt) this.envoyer({ type: 'like', nom: this.nom(), nombre: 1 + Math.floor(r() * 5) }); if (r() < n * 0.012 * dt) this.envoyer({ type: 'chat', nom: this.nom(), texte: DIVERS[Math.floor(r() * DIVERS.length)] }); if (r() < n * 0.0025 * dt) this.envoyer({ type: 'abonne', nom: this.nom() }); if (r() < n * 0.0025 * dt) this.envoyer({ type: 'cadeau', nom: this.nom(), pieces: !p.roi && r() < 0.06 ? 199 : [1, 1, 5, 1, 30, 20, 1, 1][Math.floor(r() * 8)], nombre: 1 });
  }
}
