// Ouvert depuis l'appli iPhone : les réglages sont déjà enregistrés, on ne montre qu'un bouton, et ni clé ni adresse à l'écran.
// Dans l'appli du Chromebook (le jeu est dans un cadre), c'est elle qui donne l'adresse WHIP par message.
// …#live : TikTok filme l'écran. …#envoi : la page envoie elle-même juste le jeu à Restream.
import { ICI } from './appli-chat.js';
const $ = (s) => document.querySelector(s), quand = (f, ok) => { const t = setInterval(() => { if (f()) { clearInterval(t); ok(); } }, 120); }, MENU = new URL(/\/(leo|cap|patate|beat)\/[^/]*$/.test(location.pathname) ? '../tel/' : 'tel/', location.href);
if (['#live', '#envoi'].includes(location.hash)) quand(() => !$('#go').hidden && window.jeu, async () => {
  let partir = null; if (location.hash === '#envoi') { const { preparer, adresse } = await import('./envoi.js'); let u = ''; try { u = adresse(localStorage.getItem('livehd-whip')); } catch {} if (!u) return location.replace(MENU); partir = preparer(u, MENU); }
  $('#direct').click(); quand(() => !$('#reglage').hidden, () => {
    for (const s of ['#modes', '#parEuler', '#parNinja', '#nette']) $(s).style.display = 'none';
    if (partir) { let parti = false; $('#reglage').addEventListener('submit', () => setTimeout(() => { if (!parti && $('#scene').classList.contains('endirect')) { parti = true; partir(); } })); }
    $('#retour').textContent = 'Changer de jeu'; $('#retour').onclick = () => location.replace(MENU); }); });
if (parent !== window) { const E = import('./envoi.js');   // chargé tout de suite : il doit être là avant le premier son
  addEventListener('message', async (ev) => { const d = ev.data; if (ev.source !== parent || !ICI.test(ev.origin) || d?.livehd !== 1 || !('whip' in d)) return; const { pourAppli, arreterAppli } = await E; if (!d.whip) return arreterAppli();
    pourAppli(d.whip, d.large === 720 ? 720 : 1080, (code, texte, m) => parent.postMessage({ livehd: 1, envoi: { code, texte, l: m?.l, h: m?.h, ips: m?.ips, mb: m?.mb } }, ev.origin)); }); }
