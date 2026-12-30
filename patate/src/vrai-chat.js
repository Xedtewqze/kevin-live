// Le vrai chat TikTok, lu en direct par la page grâce à Euler Stream (service gratuit, non officiel).
// La clé est tapée sur le téléphone et reste dessus : elle ne doit jamais être écrite dans les fichiers du projet.
const SERVEUR = 'wss://ws.eulerstream.com';
const texteCle = (d) => [d.common?.displayText?.key, d.common?.displayText?.displayType, d.event?.eventDetails?.displayType, d.displayType].filter(Boolean).join(' ').toLowerCase();

// traduit un message TikTok en événement du jeu (ou null)
export class Traducteur {
  constructor() { this.series = new Map(); this.suivis = new Set(); }
  lire(type, d) {
    if (!d) return null; const u = d.user || {}, id = String(u.uniqueId || u.userId || u.nickname || ''), nom = String(u.nickname || u.uniqueId || '').trim() || 'Quelqu’un';
    if (type === 'WebcastChatMessage') { const texte = String(d.comment ?? d.content ?? ''); return texte ? { type: 'chat', nom, texte } : null; }
    if (type === 'WebcastLikeMessage') return { type: 'like', nom, nombre: Math.max(1, +(d.likeCount ?? d.count) || 1) };
    if (type === 'WebcastGiftMessage') {   // une série de roses arrive en plusieurs messages (1, 2, 3… puis la fin) : on ne compte que les nouvelles
      const g = d.giftDetails || d.gift || {}, pieces = +(g.diamondCount ?? d.diamondCount) || 1, genre = +(g.giftType ?? g.type ?? d.giftType), total = Math.max(1, +(d.repeatCount ?? d.comboCount) || 1), cle = [id, d.giftId, d.groupId].join('|'), fin = !!d.repeatEnd;
      let nombre = total; if (genre === 1) { nombre = total - (this.series.get(cle) || 0); if (fin) this.series.delete(cle); else this.series.set(cle, Math.max(total, this.series.get(cle) || 0)); if (this.series.size > 500) this.series.delete(this.series.keys().next().value); }
      return nombre > 0 ? { type: 'cadeau', nom, pieces, nombre, cadeau: String(g.giftName ?? g.name ?? d.giftName ?? '') } : null;
    }
    if (type === 'WebcastSocialMessage') { const t = texteCle(d), a = String(d.action ?? '');
      if (t.includes('follow') || (!t && a === '1')) { if (this.suivis.has(id)) return null; this.suivis.add(id); return { type: 'abonne', nom }; }   // se désabonner puis revenir ne compte pas deux fois
      if (t.includes('share') || (!t && a === '3')) return { type: 'partage', nom }; }
    return null;
  }
}

export class VraiChat {
  // envoyer(evenement) ; etat(code, phrase) avec code = attente | direct | coupe | refus
  constructor(envoyer, etat, WS = globalThis.WebSocket) { this.envoyer = envoyer; this.etat = etat; this.WS = WS; this.tr = new Traducteur(); this.ws = null; this.minuteur = 0; this.actif = false; this.rates = 0; }
  connecter(pseudo, cle, serveur = SERVEUR) { this.fermer(); this.pseudo = VraiChat.pseudo(pseudo); this.cle = cle.trim(); this.serveur = serveur; this.actif = true; this.rates = 0; this.ouvrir(); }
  static pseudo(t) { const m = String(t).trim().match(/@?([\w.]+)(?:\/live)?\/?(?:\?.*)?$/); return m ? m[1] : ''; }
  fermer() { this.actif = false; clearTimeout(this.minuteur); const w = this.ws; this.ws = null; try { w?.close(); } catch {} }
  reprendre() { if (this.actif && (!this.ws || this.ws.readyState > 1)) this.ouvrir(); }   // retour sur la page après un passage dans TikTok
  ouvrir() {
    clearTimeout(this.minuteur); this.etat('attente', 'Connexion au chat…'); let ouvert = false, ws;
    try { ws = this.ws = new this.WS(`${this.serveur}?uniqueId=${encodeURIComponent(this.pseudo)}&apiKey=${encodeURIComponent(this.cle)}&schemaVersion=v2`); } catch { return this.apres(null, false); }
    ws.binaryType = 'arraybuffer'; ws.onopen = () => { ouvert = true; };
    ws.onmessage = ({ data }) => { if (ws !== this.ws) return; let j; try { j = JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data)); } catch { if (!this.vu) this.etat('coupe', 'Chat reçu, mais illisible'); return; } if (!this.vu) { this.vu = true; this.rates = 0; this.etat('direct', 'Chat connecté : @' + this.pseudo); } for (const m of j.messages || [j]) { let e = null; try { e = this.tr.lire(m.type, m.data); } catch {} if (e) this.envoyer(e); } };
    ws.onclose = (e) => { if (ws !== this.ws) return; this.ws = null; this.vu = false; this.apres(e.code, ouvert); };
    this.vu = false;
  }
  apres(code, ouvert) {
    if (!this.actif) return; const encore = (s, etat, phrase) => { this.etat(etat, phrase); this.minuteur = setTimeout(() => this.ouvrir(), s * 1000); };
    if (code === 4400 || code === 4401 || code === 4403) { this.actif = false; return this.etat('refus', 'Le pseudo ou la clé est refusé. Vérifie les deux.'); }
    if (code === 4404) return encore(20, 'attente', 'En attente de ton live…'); if (code === 4005) return encore(20, 'attente', 'Live terminé'); if (code === 4429) return encore(60, 'coupe', 'Trop de connexions, nouvel essai dans 1 min');
    this.rates++; if (!ouvert && this.rates >= 4) { this.actif = false; return this.etat('refus', 'Impossible de joindre le chat depuis cette page.'); }
    encore(Math.min(30, 2 ** this.rates), 'coupe', 'Chat coupé, je me reconnecte…');
  }
}
