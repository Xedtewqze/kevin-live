// « Juste le jeu » : la page envoie elle-même l'image et le son du jeu à Restream (WHIP), sans filmer l'écran du téléphone.
// Ce qui part = la toile 3D + les panneaux redessinés, en 1080 × 1920. Les boutons ci-dessous, l'heure et les notifications n'y sont jamais.
import { Peintre } from './peintre.js';
const $ = (s) => document.querySelector(s), attendre = (ms) => new Promise(r => setTimeout(r, ms));
const DEBIT = 6e6;
// le son : tout ce qui va vers les haut-parleurs part aussi vers le live
let sortieSon = null; const relier = AudioNode.prototype.connect;
AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode) { if (!sortieSon || sortieSon.context !== d.context) sortieSon = d.context.createMediaStreamDestination(); relier.call(this, sortieSon); } return relier.call(this, d, ...a); };
// le profil H.264 annoncé par défaut s'arrête à 720p : on l'élargit, sinon l'iPhone limite les images par seconde en 1080p
export const elargir = (sdp) => sdp.replace(/(profile-level-id=[0-9a-f]{4})(1f|1e|20)/gi, '$128');
export const adresse = (t) => { try { const u = new URL(String(t).trim()); return u.protocol === 'https:' && /(^|\.)restream\.io$/.test(u.hostname) && /whip/i.test(u.pathname) ? u.href : ''; } catch { return ''; } };
export class Envoi {
  constructor({ scene, rendu, dire, url, large = 1080, fetch: f = (...a) => fetch(...a) }) {
    Object.assign(this, { scene, dire, url, fetch: f }); this.toile = rendu.domElement; this.marche = false; this.pc = null; this.ecran = document.createElement('canvas'); this.ecran.className = 'copie'; document.body.append(this.ecran); this.g = this.ecran.getContext('2d', { alpha: false });
    this.large = large; this.hud = document.createElement('canvas').getContext('2d'); this.tailler(large); this.peintre = new Peintre(scene); this.vu = 0; this.cout = 5; this.gris = 0;
    // juste après chaque image du jeu, tant que la toile 3D est encore lisible
    const r = rendu.render.bind(rendu); let prevu = false; rendu.render = (...a) => { r(...a); if (!prevu) { prevu = true; queueMicrotask(() => { prevu = false; this.composer(); }); } };
  }
  tailler(l) { this.l = l; this.h = l * 16 / 9; for (const c of [this.ecran, this.hud.canvas]) { c.width = this.l; c.height = this.h; } this.g.imageSmoothingQuality = 'high'; this.vu = 0; }
  composer() {
    if (!this.marche) return; this.images++; const g = this.g, L = this.l, H = this.h, t = performance.now(); g.drawImage(this.toile, 0, 0, L, H);
    if (this.scene.classList.contains('noir')) { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, L, H); g.globalCompositeOperation = 'source-over'; }
    if (t - this.vu > Math.max(66, Math.min(250, this.cout * 10))) { this.vu = t; this.peintre.peindre(this.hud, L); this.cout += (performance.now() - t - this.cout) * 0.2; }
    g.drawImage(this.hud.canvas, 0, 0);
  }
  // avant le live : on cherche la plus grande image que l'appareil tient, compression comprise. La taille ne change plus ensuite
  async essayer() {
    const regler = (l, sansOmbre) => { this.tailler(l); window.envoiLarge = l; window.envoiSansOmbre = sansOmbre; dispatchEvent(new Event('nettete')); }, peu = (navigator.hardwareConcurrency || 8) <= 4 && !/iPhone|iPad/.test(navigator.userAgent), max = Math.min(this.large, peu ? 900 : 1080);
    const pas = [[1080, false], [900, false], [720, false], [720, true], [600, true], [540, true]].filter(p => p[0] <= max);
    for (const [l, so] of pas) { if (!this.marche) return; regler(l, so); this.dire('attente', `J’essaie ${l} × ${l * 16 / 9}…`); const ips = await this.mesurer(); if (ips >= 26 || [l, so] + '' === pas.at(-1) + '') { this.essai = `${l} : ${Math.round(ips)} images/s`; return; } } }
  async mesurer() {   // deux liaisons dans la page, rien ne sort
    const a = new RTCPeerConnection(), b = new RTCPeerConnection(), f = this.ecran.captureStream(30), v = f.getVideoTracks()[0]; a.onicecandidate = e => b.addIceCandidate(e.candidate).catch(() => {}); b.onicecandidate = e => a.addIceCandidate(e.candidate).catch(() => {});
    try { const t = a.addTransceiver(v, { direction: 'sendonly', sendEncodings: [{ maxBitrate: DEBIT, maxFramerate: 30 }] }); this.preferer(t); await a.setLocalDescription({ type: 'offer', sdp: elargir((await a.createOffer()).sdp) }); await b.setRemoteDescription(a.localDescription); await b.setLocalDescription(await b.createAnswer()); await a.setRemoteDescription({ type: 'answer', sdp: elargir(b.localDescription.sdp) });
      try { const p = t.sender.getParameters(); p.degradationPreference = 'maintain-resolution'; await t.sender.setParameters(p); } catch {}
      for (let i = 0; i < 20 && a.connectionState !== 'connected'; i++) await attendre(150); await attendre(900); const lire = async () => { let n = 0; (await a.getStats()).forEach(x => { if (x.type === 'outbound-rtp' && x.kind === 'video') n = x.framesEncoded || 0; }); return [n, this.images, performance.now()]; };
      const [n0, i0, t0] = await lire(); await attendre(2600); const [n1, i1, t1] = await lire(), s = (t1 - t0) / 1000, jeu = (i1 - i0) / s, code = (n1 - n0) / s; return a.connectionState === 'connected' ? Math.min(jeu, code) : jeu; } catch { return 30; } finally { a.close(); b.close(); v.stop(); } }
  preferer(t) { try { const C = RTCRtpSender.getCapabilities('video').codecs, h = C.filter(c => /h264/i.test(c.mimeType)), a = C.filter(c => /vp8|rtx|red|ulpfec/i.test(c.mimeType)); if (h.length) t.setCodecPreferences([...h, ...a]); } catch {} }
  async demarrer() { if (this.marche) return; this.marche = true; this.images = 0; await this.essayer(); if (!this.marche) return; this.flux = this.ecran.captureStream(30); const v = this.flux.getVideoTracks()[0]; try { v.contentHint = 'motion'; } catch {} let rates = 0, deja = false;
    while (this.marche) { this.dire('attente', deja ? 'Coupure : je reconnecte…' : 'Connexion à Restream…'); let fin = 'coupure'; try { await this.brancher(v); deja = true; rates = 0; fin = await this.surveiller(); } catch (e) { fin = e.message; } this.couper(); if (!this.marche) return;
      if (fin === 'refus') { this.marche = false; return this.dire('refus', 'Restream refuse l’adresse. Recopie l’adresse WHIP dans Restream.'); } if (++rates > 8) { this.marche = false; return this.dire('refus', 'Impossible de joindre Restream. Vérifie ta connexion.'); } await attendre(Math.min(15000, 1500 * rates)); } }
  async brancher(v) {
    const pc = this.pc = new RTCPeerConnection({ bundlePolicy: 'max-bundle' }), son = sortieSon?.stream.getAudioTracks()[0], f = new MediaStream([v]); if (son) f.addTrack(son);
    const tv = pc.addTransceiver(v, { direction: 'sendonly', streams: [f], sendEncodings: [{ maxBitrate: DEBIT, maxFramerate: 30 }] }); pc.addTransceiver(son || 'audio', { direction: 'sendonly', streams: [f] }); this.video = tv.sender;
    this.preferer(tv);
    await pc.setLocalDescription({ type: 'offer', sdp: elargir((await pc.createOffer()).sdp) });
    if (pc.iceGatheringState !== 'complete') await Promise.race([new Promise(r => pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r())), attendre(2500)]);
    const r = await this.fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: pc.localDescription.sdp, credentials: 'omit' }); if (r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 409) throw Error('refus'); if (!r.ok) throw Error('coupure');
    await pc.setRemoteDescription({ type: 'answer', sdp: elargir(await r.text()) });
    try { const p = this.video.getParameters(); p.degradationPreference = 'maintain-resolution'; if (p.encodings?.[0]) { p.encodings[0].maxBitrate = DEBIT; p.encodings[0].maxFramerate = 30; } await this.video.setParameters(p); } catch {}
    for (let i = 0; i < 60 && pc.connectionState !== 'connected'; i++) { if (pc.connectionState === 'failed' || !this.marche) throw Error('coupure'); await attendre(250); } if (pc.connectionState !== 'connected') throw Error('coupure');
  }
  async surveiller() { const pc = this.pc, debut = Date.now(); let a = null, perdu = 0, lent = 0, reduit = false;
    while (this.marche) { await attendre(1000); if (!this.marche) return ''; const e = pc.connectionState; if (e === 'failed' || e === 'closed') return 'coupure'; perdu = e === 'connected' ? 0 : perdu + 1; if (perdu > 6) return 'coupure'; if (document.hidden) { a = null; continue; }
      let s = null; (await pc.getStats(this.video.track)).forEach(x => { if (x.type === 'outbound-rtp' && x.kind === 'video') s = x; }); if (!s) continue; const t = performance.now(), d = a ? (t - a.t) / 1000 : 0, ips = a ? (s.framesEncoded - a.n) / d : 0, mb = a ? (s.bytesSent - a.o) * 8 / d / 1e6 : 0; a = { t, n: s.framesEncoded, o: s.bytesSent }; if (!d) continue;
      lent = ips < 18 ? lent + 1 : 0; if (lent > 20 && !reduit) { reduit = true; lent = 0; try { const p = this.video.getParameters(); p.encodings[0].scaleResolutionDownBy = 1.5; await this.video.setParameters(p); } catch {} }   // l'envoi ne suit pas : 720p plutôt que saccadé
      const q = Math.floor((Date.now() - debut) / 1000); this.mesure = { l: s.frameWidth, h: s.frameHeight, ips, mb }; this.dire('direct', `EN DIRECT ${Math.floor(q / 60)}:${String(q % 60).padStart(2, '0')} · ${s.frameWidth || '?'} × ${s.frameHeight || '?'} · ${Math.round(ips)} images/s · ${mb.toFixed(1)} Mb/s`); } return ''; }
  couper() { try { this.pc?.close(); } catch {} this.pc = null; }
  arreter() { this.marche = false; this.mesure = null; this.couper(); this.flux?.getTracks().forEach(t => t.stop()); }
}
const CSS = `.envoi #scene{--w:min(100vw,56.25vh);--w:min(100vw,56.25dvh);inset:auto;left:50%;top:env(safe-area-inset-top);transform:translateX(-50%);width:var(--w);height:calc(var(--w)*16/9);--u:calc(var(--w)/100)}.envoi #hud{padding-top:calc(var(--u)*2.6)}.envoi #etat{top:calc(var(--u)*158);bottom:auto}
.copie{position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none;inset:auto 0 0 auto}#pilote{position:fixed;left:0;right:0;bottom:0;z-index:9;max-width:460px;margin:auto;padding:10px 12px calc(env(safe-area-inset-bottom) + 10px);background:rgba(20,18,28,.9);font:800 12px/1.35 M,system-ui,sans-serif;color:#fff;text-align:center}#pilote p{min-height:1.35em;margin-bottom:8px;font-variant-numeric:tabular-nums}#pilote div{display:flex;gap:8px}#pilote button{flex:1;font:inherit;font-size:14px;color:#fff;background:#3a3550;border:0;border-radius:12px;padding:13px 8px}#pilote .stop{background:#e0302a}#pilote #etatChat{display:block;width:100%;font-size:12px;padding:7px 8px;margin-bottom:7px;background:#2a2639;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#pilote #etatChat.bon{background:#14532f}#pilote #etatChat.mal{background:#7a1f29;white-space:normal}`;
const habiller = (oui, large = 1080) => { if (!$('#styleEnvoi')) { const st = document.createElement('style'); st.id = 'styleEnvoi'; st.textContent = CSS; document.head.append(st); } window.envoiLarge = large; document.body.classList.toggle('envoi', oui); dispatchEvent(new Event('resize')); dispatchEvent(new Event('nettete')); };
// dans l'appli du Chromebook : c'est elle qui a les boutons, le jeu envoie et raconte
let pc = null;
export function pourAppli(url, large, raconter) {
  const scene = $('#scene'), u = adresse(url); if (!u) return raconter('refus', 'Cette adresse n’est pas la bonne. Prends celle de l’onglet WHIP de Restream.'); if (scene.classList.contains('avant')) return raconter('avant', '');
  habiller(true, large); pc ||= new Envoi({ scene, rendu: window.jeu.R, large }); pc.arreter(); pc.large = large; pc.tailler(large); pc.url = u; pc.dire = (code, t) => raconter(code, t, pc.mesure); window.envoi = pc; setTimeout(() => pc.demarrer(), 400);
}
export function arreterAppli() { if (!pc) return; pc.arreter(); window.envoiSansOmbre = false; habiller(false); }
// le tableau de bord de l'iPhone : visible sur le téléphone, jamais dans le live
export function preparer(url, menu) {
  const jeu = window.jeu, scene = $('#scene'); habiller(true);
  let envoi = null, stop = 0; const barre = document.createElement('div'); barre.id = 'pilote'; barre.hidden = true; const mot = document.createElement('p'), rang = document.createElement('div'), finir = document.createElement('button'), arret = document.createElement('button'), chat = document.createElement('button'); chat.id = 'etatChat'; chat.onclick = () => jeu.vrai.relancer?.(); setInterval(() => { const v = jeu.vrai, ok = v.code === 'direct'; chat.className = ok ? 'bon' : v.code === 'coupe' ? 'mal' : ''; chat.textContent = ok ? `Chat connecté · ${v.recus} reçus${v.mot ? ' · ' + v.mot.slice(0, 40) : ''}` : 'Chat : ' + (v.dit || 'pas encore connecté') + (v.code === 'coupe' ? ' (toucher pour réessayer)' : ''); }, 700); mot.setAttribute('role', 'status'); finir.textContent = 'Finir la manche'; arret.textContent = 'Arrêter'; arret.className = 'stop'; rang.append(finir, arret); barre.append(chat, mot, rang); document.body.append(barre);
  const dire = (code, t) => { mot.textContent = t; if (code === 'refus') { arret.textContent = 'Retour'; finir.hidden = true; } }, couper = (t) => { clearInterval(stop); envoi?.arreter(); dire('fini', t); finir.hidden = true; arret.textContent = 'Retour'; envoi = null; };
  arret.onclick = () => { if (!envoi?.marche) return location.replace(menu); if (arret.dataset.sur) return couper('Envoi arrêté. Pense à terminer le live dans Restream.'); arret.dataset.sur = 1; arret.textContent = 'Toucher encore pour arrêter'; setTimeout(() => { delete arret.dataset.sur; if (envoi?.marche) arret.textContent = 'Arrêter'; }, 3000); };
  finir.onclick = () => { const f = jeu.finLive; if (f.voulu) { clearInterval(stop); f.annuler(); finir.textContent = 'Finir la manche'; return; } finir.textContent = 'Dernière manche… annuler'; f.demander((e) => { if (e !== 'fini') return; let s = 14; clearInterval(stop); stop = setInterval(() => { finir.textContent = `Fin dans ${s} s, annuler`; if (s-- <= 0) couper('Live terminé. Pense à le fermer dans Restream.'); }, 1000); }); };
  return () => { barre.hidden = false; setTimeout(() => { envoi = new Envoi({ scene, rendu: jeu.R, dire, url }); window.envoi = envoi; envoi.demarrer(); }, 300); };
}
