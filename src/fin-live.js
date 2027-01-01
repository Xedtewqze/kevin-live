// « Finir après cette manche » : le bouton est dans l'appli Live HD, hors de l'image. Le jeu termine sa manche, dit au revoir, puis prévient l'appli qui coupe le live.
import { ICI } from './appli-chat.js';
export class FinLive {
  constructor(prevenir, adieu, reprendre, fen = globalThis) { this.voulu = this.fini = false; this.adieu = adieu; this.dire = () => {};
    fen.addEventListener('message', (ev) => { const d = ev.data; if (fen.parent === fen || ev.source !== fen.parent || !ICI.test(ev.origin) || d?.livehd !== 1 || typeof d.fin !== 'boolean') return;
      const dire = (etat) => fen.parent.postMessage({ livehd: 1, fin: etat }, ev.origin); if (d.fin) this.demander(dire); else { this.dire = dire; this.annuler(); } });
    this.prevenir = prevenir; this.reprendre = reprendre; }
  demander(dire) { this.dire = dire; if (!this.voulu) { this.voulu = true; this.prevenir(); } this.dire(this.fini ? 'fini' : 'prevu'); }
  annuler() { if (this.fini) this.reprendre(); this.voulu = this.fini = false; this.dire('annule'); }
  // appelé à chaque image : vrai une seule fois, quand la manche en cours vient de se terminer
  pas(mancheFinie) { if (!this.voulu || this.fini || !mancheFinie) return; this.fini = true; this.adieu(); this.dire('fini'); }
}
