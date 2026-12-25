// Sons choisis par l'utilisateur pour les danses : ils restent sur le téléphone (IndexedDB), jamais dans le projet ni en ligne.
const base = () => new Promise((ok, non) => { const r = indexedDB.open('kfm', 1); r.onupgradeneeded = () => r.result.createObjectStore('sons'); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
const faire = async (mode, fn) => { const b = await base(); return new Promise((ok, non) => { const r = fn(b.transaction('sons', mode).objectStore('sons')); r.onsuccess = () => { ok(r.result); b.close(); }; r.onerror = () => { non(r.error); b.close(); }; }); };
export const lire = (cle) => faire('readonly', s => s.get(cle)).catch(() => null);
export const garder = (cle, nom, tampon) => faire('readwrite', s => s.put({ nom, tampon }, cle));
export const oublier = (cle) => faire('readwrite', s => s.delete(cle)).catch(() => {});
