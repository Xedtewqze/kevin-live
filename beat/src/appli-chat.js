// Troisième façon de lire le chat : l'appli « Live HD » du Chromebook contient le jeu dans un cadre, lit le chat elle-même et le passe ici.
// On n'écoute que la page qui nous contient, et seulement si elle tourne sur cet ordinateur.
export const ICI = /^http:\/\/(localhost|127\.0\.0\.1|penguin\.linux\.test)(:\d+)?$/;
const TYPES = new Set(['chat', 'like', 'abonne', 'partage', 'cadeau']);
const n = (v, max) => Math.max(1, Math.min(max, Math.round(+v) || 1));
export const propre = (e) => { if (!e || !TYPES.has(e.type)) return null; const r = { type: e.type, nom: String(e.nom || 'Quelqu’un').slice(0, 60) }; if (e.type === 'chat') { r.texte = String(e.texte ?? '').slice(0, 300); if (!r.texte) return null; } if (e.type === 'like') r.nombre = n(e.nombre, 1000); if (e.type === 'cadeau') { r.pieces = n(e.pieces, 1e6); r.nombre = n(e.nombre, 10000); r.cadeau = String(e.cadeau || '').slice(0, 60); } return r; };
export class AppliChat {
  constructor(envoyer, etat, commencer, fen = globalThis) { this.actif = false; this.dit = '';
    fen.addEventListener('message', (ev) => { const d = ev.data; if (fen.parent === fen || ev.source !== fen.parent || !ICI.test(ev.origin) || !d || d.livehd !== 1 || 'fin' in d || 'whip' in d) return;
      if (!d.marche) { if (this.actif) { this.actif = false; this.dit = ''; etat('coupe', 'Chat arrêté'); } return; }
      if (!this.actif) { this.actif = true; commencer(); }
      const code = d.etat === 'direct' ? 'direct' : d.etat === 'attente' ? 'attente' : 'coupe', phrase = String(d.phrase || '').slice(0, 160); if (phrase && this.dit !== code + phrase) { this.dit = code + phrase; etat(code, phrase); }
      for (const e of Array.isArray(d.evenements) ? d.evenements.slice(0, 500) : []) { const p = propre(e); if (p) envoyer(p); } }); }
  fermer() { this.actif = false; } reprendre() {}
}
