// Faux public pour essayer le jeu sans live. En vrai live, les mêmes événements viennent de TikTok.
const NOMS = ['lea.bnt', 'Mathis_07', 'noah.zr', 'inès', 'Yanis93', 'chloe_x', 'TomTom', 'sarah.mlk', 'Enzo', 'lina', 'rayan_fc', 'Jade', 'Hugo_le_vrai', 'manon.d', 'Adam', 'zoé', 'kylian.b', 'Camille', 'Nino', 'Louane_', 'Mehdi', 'Emma.r', 'Sacha', 'lola', 'papi_jo', 'Ambre', 'Diego', 'nana.k', 'Théo', 'Maëlys', 'Ilyes', 'coco75', 'Rose', 'Malo', 'Anouk', 'Bilal', 'Eva', 'juju', 'Marius', 'Soline', 'Naël', 'lulu.p', 'Oscar', 'Tess', 'Kenza', 'Robin', 'Mila', 'Axel'];
export class FauxChat {
  constructor(envoyer, partie) { this.envoyer = envoyer; this.partie = partie; this.i = 1; this.f = null; this.restent = []; }
  static FOULES = [['vide', 0], ['normal', 14], ['foule', 46]];
  changer() { this.i = (this.i + 1) % 3; return FauxChat.FOULES[this.i][0]; }
  nom() { return NOMS[Math.floor(Math.random() * Math.max(1, FauxChat.FOULES[this.i][1]))]; }
  pas(dt) { const n = FauxChat.FOULES[this.i][1], p = this.partie(), r = Math.random; if (!n) return; const f = p.fourche, peur = p.charge > 0 || p.ecart < 25 || p.panne ? 1.8 : 1;
    if (f?.ouverte && f !== this.f) { this.f = f; this.restent = NOMS.slice(0, n).filter(() => r() < 0.7).map(nom => [nom, 1 + r() * 12]); } for (const q of this.restent) if ((q[1] -= dt) <= 0) this.envoyer({ type: 'chat', nom: q[0], texte: r() < 0.5 ? 'gauche' : 'droite' }); this.restent = this.restent.filter(q => q[1] > 0);
    if (p.phase === 'eau' && r() < n * 0.07 * dt) this.envoyer({ type: 'chat', nom: this.nom(), texte: 'hisse !!' });
    if (r() < n * 0.3 * peur * dt) this.envoyer({ type: 'like', nom: this.nom(), nombre: 1 + Math.floor(r() * 3) }); if (r() < n * 0.0025 * dt) this.envoyer({ type: 'abonne', nom: this.nom() }); if (r() < n * 0.003 * dt) this.envoyer({ type: 'cadeau', nom: this.nom(), pieces: [1, 1, 5, 1, 30, 10, 1, 99][Math.floor(r() * 8)], nombre: 1 }); }
}
