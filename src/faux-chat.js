// Faux public pour les tests. En vrai live, ces événements viendront de TikTok.
const NOMS = ['lea.bnt', 'Mathis_07', 'noah.zr', 'inès', 'Yanis93', 'chloe_x', 'TomTom', 'sarah.mlk', 'Enzo', 'lina', 'rayan_fc', 'Jade', 'Hugo_le_vrai', 'manon.d', 'Adam', 'zoé', 'kylian.b', 'Camille', 'Nino', 'Louane_', 'Mehdi', 'Emma.r', 'Sacha', 'lola'];
const DIT = ['cours kevin !!', 'mdrrr la mère', 'elle arrive', 'tapotez tous', 'ptdr la pantoufle', 'c’est quoi ce jeu', 'allez allez', 'TAPOTEZ', 'ma mère pareil', 'nooon', 'gauche gauche', 'on bat le record', 'allo doudou', 'ALLÔ DOUDOU', 'soleil !!', 'SOLEIL'];
export class FauxChat {
  constructor(envoyer, partie) { this.envoyer = envoyer; this.partie = partie; this.i = 1; this.vague = 1; this.t = 0; }
  static FOULES = [['vide', 0, 0, 0, 0], ['normal', 7, 0.55, 0.03, 0.03], ['foule', 32, 1.8, 0.12, 0.08]];
  changer() { this.i = (this.i + 1) % 3; return FauxChat.FOULES[this.i][0]; }
  nom() { return NOMS[Math.floor(Math.random() * NOMS.length)]; }
  pas(dt) {
    const [, likes, mots, cadeaux, abos] = FauxChat.FOULES[this.i], p = this.partie(), r = Math.random; this.t -= dt; if (this.t < 0) { this.t = 4 + r() * 7; this.vague = 0.35 + r() * 1.5; } const peur = p.avance < 10 ? 1.7 : 1;
    if (r() < likes * dt * this.vague * peur) this.envoyer({ type: 'like', nom: this.nom(), nombre: 1 + Math.floor(r() * 2) });
    if (r() < mots * dt) { const q = p.porte.ouverte && r() < 0.6 ? (r() < 0.5 ? '1' : '2') : p.monstre && r() < 0.35 ? 'FAIT' : r() < 0.08 ? 'PARDON MAMAN' : DIT[Math.floor(r() * DIT.length)]; this.envoyer({ type: 'chat', nom: this.nom(), texte: q }); }
    if (r() < cadeaux * dt) this.envoyer({ type: 'cadeau', nom: this.nom(), pieces: [1, 1, 1, 5, 5, 10, 30][Math.floor(r() * 7)] }); if (r() < abos * dt) this.envoyer({ type: 'abonne', nom: this.nom() });
  }
}
