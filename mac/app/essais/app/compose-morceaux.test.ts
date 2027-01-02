// Les morceaux en fiches et l'export qui s'annonce (S811), dans l'app entière devant le vrai moteur : cent morceaux
// fabriqués défilent, se cherchent et se trient ; le poids annoncé contre les fichiers écrits, l'intensité annoncée contre
// celle mesurée sur le fichier. Les photos : mac/build/compose-photos/morceaux-… et export-…
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { appliquer, auMorceau, ecrireProjet, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, laDemoReprise } from './parcours';

afterEach(toutFermer);

const PHOTOS = join(import.meta.dirname, '../../../build/compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  // L'image d'abord : c'est elle qui lance le fondu de la page d'avant, qu'on attend ensuite, sinon on les voit l'une
  // sur l'autre.
  await b.image();
  await b.attendre('le fondu', `getComputedStyle(document.querySelector('.voile')).opacity === '0'`);
  copyFileSync(await b.photo(nom), join(PHOTOS, `${nom}.png`));
};
const A = `${ICI}.atelier`;
const SORTIE = 'window.sortieDuBureau';
const COMBIEN = 100;

const regler = (p: Projet, id: IdReglage, valeur: number, s = 0): Projet =>
  appliquer(p, { op: 'regler', adresse: auMorceau(id, s), valeur }).projet;

const NOMS = ['Night Bus', 'Kelp', 'Harbour', 'Été à Paris', 'Moonrise', 'Tekno', 'Salt', 'Orchard'];

/** Un iCloud Drive de cent morceaux fabriqués : des tempos, des tonalités, des formes et des dates différents. */
function centMorceaux(): string {
  const racine = join(BUILD, `compose-morceaux-icloud-${process.pid}`);
  rmSync(racine, { recursive: true, force: true });
  const dossier = join(racine, 'TakoTakt');
  mkdirSync(dossier, { recursive: true });
  const demo = laDemoReprise();
  for (let i = 0; i < COMBIEN - 1; i++) {
    let p = regler(demo, 'morceau.tempo', 80 + ((i * 7) % 100));
    p = regler(p, 'morceau.tonique', (i * 5) % 12);
    const scenes = 1 + (i % 6);
    p = regler(p, 'morceau.nb_scenes', scenes);
    for (let s = 0; s < scenes; s++) p = regler(p, 'scene.cycle', [4, 8, 16][(i + s) % 3] ?? 8, s);
    const chemin = join(dossier, `${NOMS[i % NOMS.length]} ${i + 1}.atelier`);
    writeFileSync(chemin, ecrireProjet(p));
    const quand = Date.now() / 1000 - (i + 1) * 40_000;
    utimesSync(chemin, quand, quand);
  }
  return racine;
}

it('cent morceaux défilent, se cherchent et se trient', async () => {
  const b = await ouvrirLeBureau('compose-morceaux', TAILLES.portable, {
    env: { ATELIER_DOSSIER: centMorceaux() },
  });
  // Les longues tâches de la page pendant la lecture des cent, et pendant qu'on défile : c'est l'à-coup.
  await b.app.page(`(() => {
    window.longues = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.longues.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] });
  })()`);
  await b.cliquer('le morceau');
  const liste = `${ICI}.chansons.toutes`;
  await b.attendre('les cent', `${liste}.length === ${COMBIEN}`);
  // On défile pendant qu'ils se lisent.
  for (let i = 0; i < 12; i++) await b.rouler('les fiches', 300);
  await b.attendre('lus', `${liste}.every((l) => l.lu !== null)`, 60_000);
  for (let i = 0; i < 40; i++) await b.rouler('les fiches', -300);
  await b.attendre('en haut', `${ICI}.chansons.debut === 0`);
  const longues = await b.app.page<number[]>('window.longues');
  console.log(`longues tâches (ms) pendant la lecture et le défilement : ${JSON.stringify(longues)}`);
  expect(longues.filter((d) => d > 100)).toEqual([]);

  await photo(b, 'morceaux-portable');
  expect(await b.hors()).toEqual([]);
  expect(await b.petites()).toEqual([]);

  // À 2560 × 1440, une image sous 4 ms, en défilant et en choisissant.
  await b.aLaTaille(TAILLES.grande);
  await photo(b, 'morceaux-grande');
  const releve = (): Promise<[number, number]> => b.app.page(`[${ICI}.ecran.images, ${ICI}.ecran.cout]`);
  const couts: number[] = [];
  for (let i = 0; i < 40; i++) {
    const [n0, c0] = await releve();
    if (i % 2 === 0) await b.rouler('les fiches', 200);
    else await b.frapper('ArrowDown');
    const [n1, c1] = await releve();
    if (n1 > n0) couts.push((c1 - c0) / (n1 - n0));
  }
  couts.sort((x, y) => x - y);
  const mediane = couts[couts.length >> 1] ?? 0;
  const pire = couts[couts.length - 1] ?? 0;
  console.log(`une image à 2560 × 1440 : ${mediane.toFixed(2)} ms au milieu, ${pire.toFixed(2)} ms au pire (${couts.length} gestes)`); // prettier-ignore
  expect(mediane).toBeLessThan(4);
  expect(await b.hors()).toEqual([]);
  expect(await b.petites()).toEqual([]);

  // Chercher en tapant ; effacer rend tout.
  await b.aLaTaille(TAILLES.petite);
  for (const t of ['k', 'e', 'l', 'p']) await b.frapper(t);
  await b.attendre('cherché', `${ICI}.chansons.liste.length > 0 && ${ICI}.chansons.liste.every((l) => l.nom.startsWith('Kelp'))`); // prettier-ignore
  expect(await b.app.page(`${ICI}.chansons.liste.length`)).toBe(13);
  await photo(b, 'morceaux-petite-cherche');
  await b.frapper('Backspace');
  expect(await b.app.page(`${ICI}.chansons.cherche`)).toBe('kel');
  await b.cliquer('CLEAR');
  await b.attendre('tous', `${ICI}.chansons.liste.length === ${COMBIEN}`);
  await b.cliquer('tri tempo');
  await b.image();
  const tempos = await b.app.page<number[]>(`${ICI}.chansons.liste.map((l) => l.lu.tempo)`);
  expect(tempos).toEqual([...tempos].sort((x, y) => x - y));
  await b.cliquer('tri nom');
  await b.image();
  // « Été » se range à la lettre E, et « Song 2 » avant « Song 10 ».
  const noms = await b.app.page<string[]>(`${ICI}.chansons.liste.map((l) => l.nom)`);
  const ordre = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  expect(noms).toEqual([...noms].sort(ordre.compare));
  await photo(b, 'morceaux-petite-nom');
  await b.cliquer('tri recent');
  // Les flèches vont d'une fiche à l'autre, et la choisie se voit.
  for (let i = 0; i < 4; i++) await b.frapper('ArrowDown');
  await b.frapper('ArrowRight');
  expect(await b.app.page(`${ICI}.chansons.rang`)).toBe(9);
  await b.ou(`morceau ${await b.app.page<string>(`${ICI}.chansons.ici.nom`)}`);
  // Rien ne convient : ça se dit, et rien ne se jette.
  for (const t of ['z', 'z', 'z']) await b.frapper(t);
  await b.attendre('rien', `${ICI}.chansons.liste.length === 0`);
  await photo(b, 'morceaux-petite-rien');
  expect((await b.cibles()).filter((q) => /^morceau /.test(q.nom))).toEqual([]);
  await b.frapper('Escape');
  await b.attendre('tous encore', `${ICI}.chansons.liste.length === ${COMBIEN}`);
  expect(await b.app.page(`${ICI}.bureau.feuille`)).toBe('songs');
  // Un morceau ouvert s'en souvient.
  await b.cliquer('tri nom');
  await b.cliquer('morceau Été à Paris 4', { fois: 2 });
  await b.attendre('ouvert', `${A}.titre === 'Été à Paris 4'`);
  await b.cliquer('le morceau');
  await b.cliquer('tri recent');
  await b.image();
  expect(await b.app.page(`[${ICI}.chansons.liste[0].nom, ${ICI}.chansons.liste[0].ouvert]`)).toEqual(['Été à Paris 4', true]); // prettier-ignore
  await b.aLaTaille(TAILLES.portable);
  await photo(b, 'morceaux-portable-ouvert');
  expect(await b.plaintes()).toEqual([]);
});

// --- L'export ----------------------------------------------------------------------------------------------------------

/** L'intensité d'un WAV stéréo 24 bits à 48 kHz, en LUFS, comme la mesure la norme (ITU-R BS.1770, portes comprises). */
function lufsDuFichier(chemin: string): number {
  const o = readFileSync(chemin);
  let i = 12;
  let donnees = o.subarray(0, 0);
  while (i + 8 <= o.length) {
    const taille = o.readUInt32LE(i + 4);
    if (o.toString('ascii', i, i + 4) === 'data') donnees = o.subarray(i + 8, i + 8 + taille);
    i += 8 + taille + (taille % 2);
  }
  const trames = Math.floor(donnees.length / 6);
  const filtres = [
    { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [-1.69065929318241, 0.73248077421585] },
    { b: [1, -2, 1], a: [-1.99004745483398, 0.99007225036621] },
  ] as const;
  const carres = new Float64Array(trames);
  for (const canal of [0, 1]) {
    let x = new Float64Array(trames);
    for (let n = 0; n < trames; n++) x[n] = donnees.readIntLE(n * 6 + canal * 3, 3) / 8_388_608;
    for (const { b, a } of filtres) {
      const y = new Float64Array(trames);
      for (let n = 0; n < trames; n++)
        y[n] = b[0] * (x[n] ?? 0) + b[1] * (x[n - 1] ?? 0) + b[2] * (x[n - 2] ?? 0) - a[0] * (y[n - 1] ?? 0) - a[1] * (y[n - 2] ?? 0); // prettier-ignore
      x = y;
    }
    for (let n = 0; n < trames; n++) carres[n] = (carres[n] ?? 0) + (x[n] ?? 0) ** 2;
  }
  const [bloc, pas] = [19_200, 4800];
  const blocs: number[] = [];
  for (let d = 0; d + bloc <= trames; d += pas) {
    let somme = 0;
    for (let n = d; n < d + bloc; n++) somme += carres[n] ?? 0;
    blocs.push(somme / bloc);
  }
  const lufs = (e: number): number => -0.691 + 10 * Math.log10(e);
  const moyenne = (x: readonly number[]): number => x.reduce((a, e) => a + e, 0) / x.length;
  const absolus = blocs.filter((e) => lufs(e) > -70);
  const seuil = lufs(moyenne(absolus)) - 10;
  return lufs(moyenne(absolus.filter((e) => lufs(e) > seuil)));
}

it('l’export annonce son poids à 5 % près, et l’intensité à 1 LUFS', async () => {
  const court = regler(regler(laDemoReprise(), 'morceau.nb_scenes', 1), 'scene.cycle', 8);
  // Dans LIVE : COMPOSE garderait la section en boucle.
  const b = await ouvrirLeBureau('compose-export', TAILLES.portable, { lieu: 'live', projet: court });
  // Le morceau entier, scène après scène, comme LIVE le joue (huit mesures : 15,5 s) : il s'arrête de lui-même.
  await b.app.page(`${A}.lireLeMorceau(0)`);
  await b.attendre('la lecture', `${A}.joueLeMorceau`);
  await b.attendre('la fin', `!${A}.joue`, 40_000);

  await b.app.page(`void ${ICI}.clavier.enfoncer(new KeyboardEvent('keydown', { key: 'e', metaKey: true }))`);
  await b.attendre('la feuille', `${ICI}.bureau.feuille === 'export' && ${SORTIE}.chemin !== null`);
  await photo(b, 'export-portable');
  const annonce = (): Promise<{ poids: number; lufs: number | null; temps: number | null; chemin: string }> =>
    b.app.page(`({ poids: ${SORTIE}.poids, lufs: ${SORTIE}.entendu?.lufs ?? null, temps: ${SORTIE}.temps, chemin: ${SORTIE}.chemin })`); // prettier-ignore
  const exporter = async (): Promise<void> => {
    await b.cliquer('exporter');
    await b.attendre('parti', `${A}.exporte`);
    await b.attendre('écrit', `!${A}.exporte && ${SORTIE}.faite`, 300_000);
  };
  const ecart = (dit: number, vrai: number): string => `${((100 * (dit - vrai)) / vrai).toFixed(1)} %`;

  // Le morceau entier.
  const morceau = await annonce();
  expect(morceau.temps).toBe(null);
  await exporter();
  const taille = statSync(morceau.chemin).size;
  const lufs = lufsDuFichier(morceau.chemin);
  console.log(`morceau : poids annoncé ${morceau.poids}, écrit ${taille} (${ecart(morceau.poids, taille)}) ; intensité annoncée ${morceau.lufs}, du fichier ${lufs.toFixed(2)}`); // prettier-ignore
  expect(Math.abs(morceau.poids - taille) / taille).toBeLessThan(0.05);
  expect(Math.abs((morceau.lufs ?? -99) - lufs)).toBeLessThanOrEqual(1);

  // La boucle n'a pas encore joué : son intensité ne se devine pas.
  await b.cliquer('sortir boucle');
  await b.image();
  expect((await annonce()).lufs).toBe(null);
  await b.cliquer('CLOSE');
  // « Lire » joue le morceau dans LIVE, la boucle dans MIX.
  await b.app.page(`void ${ICI}.bureau.aller('mix')`);
  await b.image();
  await b.cliquer('lecture');
  await b.attendre('la boucle joue', `${A}.joue && !${A}.joueLeMorceau`);
  await new Promise((ok) => setTimeout(ok, 16_000));
  await b.cliquer('lecture');
  await b.attendre('l’arrêt', `!${A}.joue`);
  await b.app.page(`void ${ICI}.clavier.enfoncer(new KeyboardEvent('keydown', { key: 'e', metaKey: true }))`);
  // Après un premier export, le temps s'annonce : à peu près celui qu'on vient de voir.
  await b.attendre(
    'la boucle',
    `${SORTIE}.choix === 'boucle' && ${SORTIE}.chemin !== null && ${SORTIE}.temps !== null`,
  );
  const boucle = await annonce();
  await photo(b, 'export-portable-apres');
  const debut = Date.now();
  await exporter();
  const lufsBoucle = lufsDuFichier(boucle.chemin);
  const pris = (Date.now() - debut) / 1000;
  const taillebis = statSync(boucle.chemin).size;
  console.log(`boucle : poids annoncé ${boucle.poids}, écrit ${taillebis} (${ecart(boucle.poids, taillebis)}) ; temps annoncé ${boucle.temps?.toFixed(1)} s, pris ${pris.toFixed(1)} s`); // prettier-ignore
  console.log(`boucle : intensité annoncée ${boucle.lufs}, du fichier ${lufsBoucle.toFixed(2)}`);
  expect(Math.abs(boucle.poids - taillebis) / taillebis).toBeLessThan(0.05);
  expect(Math.abs((boucle.lufs ?? -99) - lufsBoucle)).toBeLessThanOrEqual(1);

  // Les pistes une à une : la somme des fichiers.
  await b.cliquer('sortir pistes');
  await b.attendre(
    'les pistes',
    `${SORTIE}.choix === 'pistes' && ${SORTIE}.chemin !== null && !${SORTIE}.chemin.endsWith('.wav')`,
  );
  const pistes = await annonce();
  await exporter();
  const fichiers = readdirSync(pistes.chemin).filter((f) => f.endsWith('.wav'));
  const somme = fichiers.reduce((s, f) => s + statSync(join(pistes.chemin, f)).size, 0);
  console.log(`pistes : ${fichiers.length} fichiers, annoncé ${pistes.poids}, écrit ${somme} (${ecart(pistes.poids, somme)})`); // prettier-ignore
  expect(Math.abs(pistes.poids - somme) / somme).toBeLessThan(0.05);

  // Le morceau changé après l'écoute : ce qu'on a entendu n'est plus ce qui sortira.
  await b.cliquer('sortir boucle');
  await b.image();
  expect((await annonce()).lufs).not.toBe(null);
  await b.app.page(`${A}.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, 130)`);
  await b.image();
  expect((await annonce()).lufs).toBe(null);

  await b.aLaTaille(TAILLES.petite);
  await photo(b, 'export-petite');
  expect(await b.hors()).toEqual([]);
  expect(await b.petites()).toEqual([]);
  await b.aLaTaille(TAILLES.grande);
  await photo(b, 'export-grande');
  expect(await b.plaintes()).toEqual([]);
});
