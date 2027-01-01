// Ouvert depuis l'appli iPhone (…#live) : les réglages sont déjà enregistrés, on ne montre qu'un bouton. L'écran est filmé, donc ni clé ni numéro de session à l'image.
const $ = (s) => document.querySelector(s), quand = (f, ok) => { const t = setInterval(() => { if (f()) { clearInterval(t); ok(); } }, 120); };
if (location.hash === '#live') quand(() => !$('#go').hidden, () => { $('#direct').click(); quand(() => !$('#reglage').hidden, () => {
  for (const s of ['#modes', '#parEuler', '#parNinja', '#nette']) $(s).style.display = 'none';
  $('#retour').textContent = 'Changer de jeu'; $('#retour').onclick = () => location.replace(new URL(/\/(leo|cap|patate)\/[^/]*$/.test(location.pathname) ? '../tel/' : 'tel/', location.href)); }); });
