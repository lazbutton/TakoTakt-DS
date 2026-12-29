// L'app ouvre un morceau du Mac à plugins, dans le simulateur (iphone.sh --imprime) : le corps d'une fonction asynchrone
// lancée dans la page (Atelier/Essai.swift). La démo joue ; « Plein » (sept bras imprimés, au plafond des 6 Mo) s'ouvre par
// « Ouvrir avec », joue ses boucles ; une note changée et le bras joue ses voix, défaite et il rejoue sa boucle ; il
// s'exporte ; la démo revient ; un projet de la DS se reprend. « photographier » attend la capture, et la mémoire que relève
// iphone.sh.
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const quand = async (quoi, fait, tours = 1200) => {
  for (let i = 0; i < tours; i++) {
    const r = await fait();
    if (r) return r;
    await attendre(25);
  }
  throw new Error(`jamais : ${quoi}`);
};
const pont = window.atelier;
const { atelier } = await quand('les bras', () => window.brasOuverts);
const titre = () => atelier.titre.normalize('NFC');
let position = null;
let crete = -Infinity;
const [erreurs, exports] = [[], []];
pont.moteur.recevoir((lot) => {
  for (const m of lot) {
    if (m.type === 'position') position = m;
    if (m.type === 'niveaux') crete = Math.max(crete, m.vraie_crete);
    if (m.type === 'erreur') erreurs.push(m.texte);
    if (m.type === 'export_fini') exports.push(m);
  }
});
// Ouvrir un morceau arrête la lecture. La position qu'on a peut dater d'avant : sans attendre, on croirait qu'il joue.
const arretee = () => quand("la lecture arrêtée par l'ouverture", () => position?.lecture === 0);
const espace = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
const jouer = async (quoi) => {
  crete = -Infinity;
  if (position?.lecture !== 1) espace();
  await quand(`${quoi} joue`, () => position?.lecture === 1 && position.pas_morceau > 4);
  await attendre(1500);
  if (!(crete > -60)) throw new Error(`${quoi} : rien ne sonne, crête ${crete}`);
};

const [demo] = await quand('la démo dans le dossier', () => pont.fichiers.recents());
await quand('la démo ouverte', () => titre() === demo.nom && atelier.places.length > 0);
await jouer('la démo');
await photographier('memoire-demo');
dire('fichiers ?');
await quand('les morceaux posés', async () => (await pont.fichiers.recents()).some((r) => r.chemin === 'Plein.atelier'), 4800);

// Il s'ouvre pendant que la démo joue. Combien de temps, et le son pendant ce temps : ses rappels, ses décrochages.
const avant = await moteur();
const debut = performance.now();
let [trou, vus, instant] = [0, avant.appels, debut];
let ouvre = true;
const veilleur = (async () => {
  while (ouvre) {
    const e = await moteur();
    const t = performance.now();
    if (e.appels !== vus) [vus, instant] = [e.appels, t];
    trou = Math.max(trou, t - instant);
    await attendre(4);
  }
})();
await ouvrirAvec('Plein.atelier');
await quand('« Plein » ouvert', () => titre() === 'Plein');
const vu = performance.now() - debut;
ouvre = false;
await veilleur;
dire(`« Plein » s'ouvre en ${Math.round(vu)} ms ; la démo ${position?.lecture === 1 ? 'joue encore' : "s'est arrêtée"} ; le plus long sans rappel du son : ${Math.round(trou)} ms, ${(await moteur()).decrochages - avant.decrochages} décrochages`);
await arretee();
await jouer('« Plein »');
const imprimes = atelier.places.filter((t) => atelier.impressions.joue(t));
if (imprimes.length !== 7) throw new Error(`${imprimes.length} bras jouent leur impression : ${imprimes.join()}`);
dire(`il joue : crête ${crete.toFixed(1)} dB ; ses sept bras imprimés jouent leurs boucles (${imprimes.join(', ')})`);
await photographier('memoire-plein');

// Une note de moins : ses voix. Défaite : sa boucle.
const bras = imprimes[1];
const eteint = structuredClone(atelier.projet.pistes[bras].pas[0] ?? { reglages: {}, verrous: {} });
eteint.reglages = { ...eteint.reglages, 'pas.actif': (eteint.reglages['pas.actif'] ?? 0) === 1 ? 0 : 1 };
atelier.faire({ op: 'poser_pas', tranche: bras, rang: 0, pas: [eteint] });
await attendre(600);
if (atelier.impressions.joue(bras) || !atelier.impressions.etat(bras).autresNotes) throw new Error('ses notes ont changé, et il joue encore sa boucle');
await jouer('« Plein », une note changée');
atelier.annuler();
await attendre(600);
if (!atelier.impressions.joue(bras)) throw new Error('la note revenue, il ne rejoue pas sa boucle');
dire('une note changée : ses voix ; défaite : sa boucle');

const parti = await pont.fichiers.exporter({ nom: 'Plein', quoi: 0, format: 0, frequence: 48000, mesures: 1 });
if (!parti.ok) throw new Error(`l'export ne part pas : ${parti.raison} ${parti.detail}`);
const t = performance.now();
const [fini] = await quand('la fin de l’export', () => exports.length > 0 && exports);
if (fini.ok !== 1) throw new Error(`l'export : ${fini.texte}`);
dire(`exporté pendant qu'il joue, en ${Math.round(performance.now() - t)} ms : ${fini.chemin}`);
await photographier('memoire-export');

await ouvrirAvec(demo.chemin);
await quand('la démo revenue', () => titre() === demo.nom);
await arretee();
await jouer('la démo revenue');
await attendre(3000);
await photographier('memoire-apres');

await ouvrirAvec('Carte.sds');
await quand('le projet de la DS repris', () => titre() !== demo.nom).catch((e) => {
  throw new Error(`${e.message} : ${document.body.innerText.slice(0, 200)}`);
});
await arretee();
await jouer('le projet de la DS');
dire(`un projet de la DS en version 10, repris : « ${titre()} », ${atelier.places.length} bras, crête ${crete.toFixed(1)} dB`);
await photographier('ds');
if (erreurs.length > 0) throw new Error(`le moteur a dit : ${erreurs.join(' ; ')}`);
