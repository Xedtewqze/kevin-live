// Ouvert depuis l'appli iPhone : les réglages sont déjà enregistrés, on ne montre qu'un bouton, et ni clé ni adresse à l'écran.
// …#live : TikTok filme l'écran. …#envoi : la page envoie elle-même juste le jeu à Restream.
const $ = (s) => document.querySelector(s), quand = (f, ok) => { const t = setInterval(() => { if (f()) { clearInterval(t); ok(); } }, 120); }, MENU = new URL(/\/(leo|cap|patate)\/[^/]*$/.test(location.pathname) ? '../tel/' : 'tel/', location.href);
if (['#live', '#envoi'].includes(location.hash)) quand(() => !$('#go').hidden && window.jeu, async () => {
  let partir = null; if (location.hash === '#envoi') { const { preparer, adresse } = await import('./envoi.js'); let u = ''; try { u = adresse(localStorage.getItem('livehd-whip')); } catch {} if (!u) return location.replace(MENU); partir = preparer(u, MENU); }
  $('#direct').click(); quand(() => !$('#reglage').hidden, () => {
    for (const s of ['#modes', '#parEuler', '#parNinja', '#nette']) $(s).style.display = 'none';
    if (partir) { let parti = false; $('#reglage').addEventListener('submit', () => setTimeout(() => { if (!parti && $('#scene').classList.contains('endirect')) { parti = true; partir(); } })); }
    $('#retour').textContent = 'Changer de jeu'; $('#retour').onclick = () => location.replace(MENU); }); });
