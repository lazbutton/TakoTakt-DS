// Le parcours du simulateur (iphone.sh --simulateur), dans la page une fois dessinée : le corps d'une fonction asynchrone.
// Le même aux deux lancements : le premier trouve la démo dans le dossier, le second retrouve le morceau qu'on a laissé.
// Ce qu'il rend s'affiche ; ce qu'il lève est un échec.
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const quand = async (quoi, fait) => {
  for (let i = 0; i < 300; i++) {
    const r = await fait();
    if (r) return r;
    await attendre(50);
  }
  throw new Error(`jamais : ${quoi}`);
};
const pont = window.atelier;

const moteur = await quand('le moteur répond', async () => {
  const e = await pont.moteur.etat();
  return e.etat === 'pret' && e;
});
const [recent] = await pont.fichiers.recents();
if (recent === undefined) throw new Error('aucun morceau récent');
await quand(`« ${recent.nom} » à l'écran`, () => document.body.innerText.includes(recent.nom));

const recus = { lots: 0, messages: 0, crete: -Infinity };
let position = null;
pont.moteur.recevoir((lot) => {
  recus.lots++;
  recus.messages += lot.length;
  for (const m of lot) {
    if (m.type === 'position') position = m;
    if (m.type === 'niveaux') for (const t of m.tranches) recus.crete = Math.max(recus.crete, ...Object.values(t).filter(Number.isFinite));
  }
});
const espace = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
espace();
const debut = await quand('la lecture part', () => position?.lecture === 1 && position);
const [t0, avant] = [performance.now(), { ...recus }];
await attendre(5000);
const secondes = (performance.now() - t0) / 1000;
const pas = position.pas_morceau - debut.pas_morceau;
const attendu = (secondes * position.tempo * 4) / 60;
if (position.lecture !== 1 || Math.abs(pas - attendu) > 2) {
  throw new Error(`la position n'avance pas comme le tempo : ${pas.toFixed(2)} pas en ${secondes.toFixed(2)} s, ${attendu.toFixed(2)} attendus`);
}
const n = (x) => x.toFixed(1).replace('.', ',');
return [
  `moteur prêt, version ${moteur.version}, ${moteur.reglages} réglages`,
  `morceau : ${recent.nom} (${recent.chemin})`,
  `la position avance : ${n(pas)} pas en ${n(secondes)} s à ${n(position.tempo)} (${n(attendu)} attendus)`,
  `reçu : ${n((recus.messages - avant.messages) / secondes)} messages et ${n((recus.lots - avant.lots) / secondes)} lots par seconde, crête ${n(recus.crete)}`,
  `la page : ${innerWidth} × ${innerHeight}, ${document.documentElement.scrollWidth} × ${document.documentElement.scrollHeight} de contenu`,
].join('\n');
