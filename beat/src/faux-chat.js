// Faux public pour les tests. En vrai live, ces événements viennent de TikTok.
const NOMS = ['lea.bnt', 'Mathis_07', 'noah.zr', 'inès', 'Yanis93', 'chloe_x', 'TomTom', 'sarah.mlk', 'Enzo', 'lina', 'rayan_fc', 'Jade', 'Hugo_le_vrai', 'manon.d', 'Adam', 'zoé', 'kylian.b', 'Camille', 'Nino', 'Louane_', 'Mehdi', 'Emma.r', 'Sacha', 'lola'];
const MOTS = ['tête', 'mains', 'MAINS', 'épaule', 'bras', 'genou', 'PIED', 'nez', 'NEZ !!', 'la tête', 'epaule'], DIT = ['mdrrr la poule', 'je transpire', 'trop dur', 'j’ai raté', 'tapotez', 'ma mère me regarde', 'le dragon il danse trop'];
export class FauxChat {
  constructor(envoyer, partie) { this.envoyer = envoyer; this.partie = partie; this.i = 1; this.vague = 1; this.t = 0; }
  static FOULES = [['vide', 0, 0, 0, 0], ['normal', 6, 0.9, 0.05, 0.03], ['foule', 30, 3.2, 0.15, 0.08]];
  changer() { this.i = (this.i + 1) % 3; return FauxChat.FOULES[this.i][0]; }
  nom() { return NOMS[Math.floor(Math.random() * NOMS.length)]; }
  pas(dt) {
    const [, likes, mots, cadeaux, abos] = FauxChat.FOULES[this.i], p = this.partie(), r = Math.random; this.t -= dt; if (this.t < 0) { this.t = 4 + r() * 7; this.vague = 0.35 + r() * 1.5; }
    if (r() < likes * dt * this.vague * (p.phase === 'ko' ? 1.6 : 1)) this.envoyer({ type: 'like', nom: this.nom(), nombre: 1 + Math.floor(r() * 2) });
    if (r() < mots * dt * (p.phase === 'pause' ? 2 : 1)) { const q = p.bombe && r() < 0.15 ? 'STOP' : p.phase === 'pause' && r() < 0.5 ? String(Math.floor(r() * r() * 12)) : r() < 0.75 ? MOTS[Math.floor(r() * MOTS.length)] : DIT[Math.floor(r() * DIT.length)]; this.envoyer({ type: 'chat', nom: this.nom(), texte: q }); }
    if (r() < cadeaux * dt) this.envoyer({ type: 'cadeau', nom: this.nom(), pieces: [1, 1, 1, 5, 5, 10, 30][Math.floor(r() * 7)] }); if (r() < abos * dt) this.envoyer({ type: 'abonne', nom: this.nom() });
  }
}
