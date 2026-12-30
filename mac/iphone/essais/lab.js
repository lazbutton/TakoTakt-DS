// Les sons à soi et TakoTakt Lab (S710, S711), dans le simulateur (iphone.sh --lab) : le corps d'une fonction asynchrone lancée
// dans la page (Atelier/Essai.swift). Ce que Chromium ne dit pas : WebKit lit chaque format, le Lab s'ouvre par-dessus la page
// pendant que le moteur dort, et tout repart au retour. Les fichiers viennent d'essais/sons.mjs.
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const quand = async (quoi, fait) => {
  for (let i = 0; i < 400; i++) {
    const r = await fait();
    if (r) return r;
    await attendre(50);
  }
  throw new Error(`jamais : ${quoi}`);
};
const juste = (quoi, vrai) => {
  if (!vrai) throw new Error(quoi);
};
await quand('les bras', () => window.brasOuverts);
const { atelier, bras, ecran, magasin, battement } = window.brasOuverts;
await quand('le morceau ouvert', () => atelier.places.length > 0);
await quand('le moteur prêt', () => document.documentElement.dataset.moteur === 'pret');
// Ce que le moteur refuse se dit ici : une sortie qui ne se rouvre pas, un son illisible.
magasin.entendre((m) => {
  if (m.type === 'erreur') dire(`le moteur : erreur ${m.code}, ${m.texte}`);
});
const image = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
const cible = (nom) => quand(`la cible ${nom}`, () => ecran.cibles.findLast((q) => q.nom === nom));
const toucher = async (nom, u = 0.5, v = 0.5) => {
  const q = await cible(nom);
  ecran.doigts.poser(1, q.x + u * q.l, q.y + v * q.h);
  ecran.doigts.lever(1, false);
  await image();
};
/** Le nom de ce rang dans la page : dix, sur deux colonnes. */
const nom = (rang) => toucher('les noms', (Math.floor(rang / 5) + 0.4) / 2, ((rang % 5) + 0.5) / 5);
const sonDuBras = () => atelier.projet.pistes[atelier.piste]?.son;

// Chaque format, sur la basse : WebKit le déplie, et le bras le prend.
bras.aller('sound');
await image();
await toucher('bras 2');
await toucher('la liste des sons');
await toucher('famille 10');
await quand('la feuille', () => bras.feuille === 'fichiers');
await quand('la liste lue', () => ecran.cibles.some((q) => q.nom === 'les noms'));
for (const [i, attendu] of ['Bell', 'Bell aiff', 'Bip flac', 'Bip m4a', 'Bip mp3'].entries()) {
  await nom(i);
  await quand(`${attendu} pris`, () => sonDuBras()?.nom === attendu);
  dire(`${attendu} : ${Math.round((sonDuBras().sample?.octets.length ?? 0) / 1024)} Ko`);
  juste(`${attendu} est vide`, (sonDuBras().sample?.octets.length ?? 0) > 5000);
}
await photographier('samples');

// Une boucle : le bras devient LOOP, et il sonne en lecture.
await toucher('rayon boucle');
await nom(0);
await quand('la boucle', () => sonDuBras()?.nom === 'Break 120');
await photographier('boucles');
const t = atelier.piste;
atelier.faireJouer();
await quand('elle sonne', () => (battement.direct.niveaux[t] ?? 0) > 0.05);
dire(`la boucle sonne, à ${(battement.direct.niveaux[t] ?? 0).toFixed(2)}`);

// Le Lab, pendant la lecture : elle s'arrête, le moteur dort, le Lab a le son.
await toucher('rayon lab');
await quand('son du Lab listé', () => ecran.cibles.some((q) => q.nom === 'les noms'));
const etatDuMoteur = async (quand) => {
  const m = await moteur();
  dire(`${quand} : dort ${m.dort}, ouverte ${m.ouverte}, lecture ${m.lecture} ; la page : position ${magasin.position?.lecture}, joue ${atelier.joue}`);
};
await etatDuMoteur('avant');
void toucher('ouvrir le Lab');
await quand('le Lab ouvert', async () => (await auLab('etat')).ouvert);
await quand('le moteur dort', async () => (await moteur()).dort === 1);
await etatDuMoteur('endormi');
juste('la lecture ne s’est pas arrêtée avant', (await moteur()).lecture === 0);
await quand('le Lab a le son', async () => (await auLab('etat')).sonne);
await attendre(1500);
let e = await auLab('etat');
juste('le Lab n’a plus le son', e.sonne);
dire(`le Lab : ${e.l} × ${e.h}, moteur endormi`);
await photographier('ouvert');
// Tourné, il reste debout.
orienter('gauche');
await attendre(1500);
e = await auLab('etat');
juste(`le Lab s’est couché : ${e.l} × ${e.h}`, e.h > e.l);
// Un son importé y arrive en WAV.
e = await auLab('importer:Samples/Kit/Bip m4a.m4a');
juste(`pas importé : ${e.rates}`, e.rates.length === 0);
await auLab('stylet:128,96');
await attendre(150);
await auLab('leve');
await attendre(600);
await photographier('touche');
await auLab('revenir');
await quand('le Lab fermé', async () => !(await auLab('etat')).ouvert);
await etatDuMoteur('au retour');
juste('le moteur dort encore', (await moteur()).dort === 0);

// Ouvert et refermé plusieurs fois, vite ou non, en lecture ou non : la sortie se rouvre à chaque fois.
for (const [joue, ms] of [
  [true, 100],
  [false, 900],
  [true, 1500],
]) {
  if (joue) atelier.faireJouer();
  await attendre(400);
  void toucher('ouvrir le Lab');
  await quand('rouvert', async () => (await auLab('etat')).ouvert);
  await attendre(ms);
  await auLab('revenir');
  await quand('refermé', async () => !(await auLab('etat')).ouvert);
  await quand('la page a repris la main', () => ecran.cibles.some((q) => q.nom === 'ouvrir le Lab'));
  await quand('réveillé', async () => (await moteur()).dort === 0);
  atelier.faireJouer();
  await quand('la sortie rouverte', async () => (await moteur()).ouverte === 1);
  await quand('elle rejoue', () => atelier.joue);
  atelier.arreter();
  await quand('arrêtée', () => !atelier.joue);
  dire(`rouvert ${ms} ms, ${joue ? 'en lecture' : 'à l’arrêt'} : la sortie revient`);
}
await quand('la page debout', () => window.brasOuverts !== undefined && innerHeight > innerWidth);
await photographier('retour');

// Et ce qu'on y a gardé se prend comme le reste.
{
  const b = window.brasOuverts;
  juste('la feuille est restée', b.bras.feuille === 'fichiers');
  await nom(0);
  await quand('le son du Lab pris', () => sonDuBras()?.sample !== undefined && sonDuBras()?.nom !== 'Break 120');
  dire(`le son du Lab : ${sonDuBras().nom}`);
  await toucher('fini');
  await photographier('sound');
  atelier.faireJouer();
  await quand('la lecture repart', () => magasin.position?.lecture === 1);
  await quand('il sonne', () => (battement.direct.niveaux[atelier.piste] ?? 0) > 0.01);
  dire('la lecture repart, et il sonne');
}
