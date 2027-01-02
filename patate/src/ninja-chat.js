// Deuxième façon de lire le chat : l'extension Chrome Social Stream Ninja (gratuite, libre, non officielle).
// L'extension lit la page du live sur un ordinateur et l'envoie à son relais ; le jeu l'écoute avec le numéro de session, gardé sur l'appareil.
import { VraiChat } from './vrai-chat.js';
const RELAIS = 'wss://io.socialstream.ninja/join/';
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
// les messages arrivent en HTML (émojis en images) : on ne garde que le texte
export const brut = (h) => String(h ?? '').replace(/<[^>]*>/g, ' ').replace(/&(#x?[\da-f]+|\w+);/gi, (m, c) => { if (c[0] !== '#') return ENT[c.toLowerCase()] ?? m; const n = c[1].toLowerCase() === 'x' ? parseInt(c.slice(2), 16) : +c.slice(1); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' '; }).replace(/\s+/g, ' ').trim();

export class TraducteurNinja {
  constructor() { this.series = new Map(); this.suivis = new Set(); }
  lire(d) {
    if (d?.overlayNinja) d = d.overlayNinja; if (!d || typeof d !== 'object') return null;
    const nom = brut(d.chatname) || 'Quelqu’un', id = String(d.userid || nom), ev = String(d.event || '').toLowerCase(), m = d.meta && typeof d.meta === 'object' ? d.meta : {}, texte = d.textonly ? String(d.chatmessage ?? '').trim() : brut(d.chatmessage);
    if (ev === 'gift' || (!ev && d.hasDonation)) {   // une série de roses arrive en plusieurs messages (1, 2, 3…) : on ne compte que les nouvelles
      const total = Math.max(1, Math.round(+m.tiktokGiftCount || +(texte.match(/[x×]\s*(\d+)/i) || [])[1] || 1)), dit = String(d.hasDonation || '').match(/^([\d., ]+)\s*(coin|💎)/i);
      const pieces = Math.max(1, Math.round(+m.diamondsPerGift || +m.coinsPerGift || (dit ? +dit[1].replace(/[., ]/g, '') / total : (+d.donoValue || 0) * 100 / total) || 1));
      let nombre = total; const s = m.tiktokGiftStreakId; if (s) { const deja = this.series.get(s) || 0; nombre = total - deja; this.series.set(s, Math.max(total, deja)); if (this.series.size > 500) this.series.delete(this.series.keys().next().value); }
      return nombre > 0 ? { type: 'cadeau', nom, pieces, nombre, cadeau: String(m.giftName || '') } : null;
    }
    if (ev === 'liked' || ev === 'like') return { type: 'like', nom, nombre: Math.max(1, +m.likeCount || 1) };
    if (/^(new_)?follow(ed|er)?$/.test(ev)) { if (this.suivis.has(id)) return null; this.suivis.add(id); return { type: 'abonne', nom }; }
    if (/^shared?$/.test(ev)) return { type: 'partage', nom };
    return !ev && texte && d.chatname ? { type: 'chat', nom, texte } : null;
  }
}

export class NinjaChat extends VraiChat {
  constructor(envoyer, etat, WS) { super(envoyer, etat, WS); this.tr = new TraducteurNinja(); }
  // selon la version de l'extension, seuls les messages arrivent : on le dit au lieu de laisser croire que le live est mou
  bilan() { const c = this.compte; return super.bilan() + (c.chat >= 12 && !c.like ? ' · Ninja n’envoie pas les likes, choisis « TikTok direct »' : ''); }
  // accepte le numéro seul ou un lien de l'extension qui le contient
  static session(t) { t = String(t).trim(); const m = t.match(/[?&](?:session|s|id)=([^&#\s]+)/); const s = m ? decodeURIComponent(m[1]) : t; return /^[\w-]{4,80}$/.test(s) ? s : ''; }
  connecter(session, serveur = RELAIS) { this.fermer(); this.session = NinjaChat.session(session); this.serveur = serveur; this.actif = true; this.rates = 0; this.ouvrir(); }
  ouvrir() {
    clearTimeout(this.minuteur); this.etat('attente', 'Connexion à Ninja…'); let ouvert = false, ws;
    try { ws = this.ws = new this.WS(`${this.serveur}${encodeURIComponent(this.session)}/4`); } catch { return this.apres(null, false); }
    ws.binaryType = 'arraybuffer'; ws.onopen = () => { if (ws !== this.ws) return; ouvert = true; this.rates = 0; this.etat('direct', this.vu ? 'Ninja est revenu' : 'Ninja relié : écris un message pour tester'); };
    ws.onmessage = ({ data }) => { if (ws !== this.ws) return; let e = null; try { e = this.tr.lire(JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data))); } catch {} if (!e) return; if (!this.vu) { this.vu = true; this.etat('direct', 'Le chat arrive bien !'); } this.envoyer(e); };
    ws.onclose = () => { if (ws !== this.ws) return; this.ws = null; this.apres(0, ouvert); };
  }
}
