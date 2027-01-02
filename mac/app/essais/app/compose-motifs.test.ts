// Seize sections, chacune son motif de deux mesures sur huit bras (S831), devant le vrai moteur : le morceau s'ouvre, se joue
// jusqu'à la lettre P, s'écrit là sans toucher au reste, et se réécrit à l'octet près, sur le Mac comme sur l'iPhone. Les
// photos : mac/build/compose-photos/motifs-….
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { ecrireProjet, lireProjet, variationJouee, type Projet } from '../../src/modele';
import { lireVecteur } from '../../src/modele/essais/exemples';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques } from './bras';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';

const PHOTOS = join(import.meta.dirname, '../../../build/compose-photos');
mkdirSync(PHOTOS, { recursive: true });
afterEach(async () => {
  await toutFermerLesCoques();
  await toutFermer();
});

const MELODIE = 3;
const P = 15;
const TEXTE = lireVecteur('projets/v10_seize_motifs.atelier');
/** Le fichier qu'écrirait ce qu'on a ouvert ; l'écran où l'on en est n'est pas le morceau. */
const fichier = (dit: string): string =>
  ecrireProjet({ ...(JSON.parse(dit) as Projet), ecran: lireProjet(TEXTE).ecran });
const lettres = (noms: readonly string[]): string =>
  noms.flatMap((nom) => (/^variation .$/.test(nom) ? [nom.slice(-1)] : [])).join('');

it('sur le Mac : il se joue jusqu’à P, on y écrit sans rien changer ailleurs, et il se réécrit tel quel', async () => {
  const b = await ouvrirLeBureau('compose-motifs', TAILLES.portable, { lieu: 'compose', projet: lireProjet(TEXTE) });
  const photo = async (nom: string): Promise<void> =>
    copyFileSync(await b.photo(`compose-motifs-${nom}`), join(PHOTOS, `motifs-${nom}.png`));
  const dit = (): Promise<string> => b.app.page(`JSON.stringify(${ICI}.atelier.projet)`);
  const montrer = (x: BureauOuvert): Promise<unknown> =>
    x.app.page(`(${ICI}.compose.montrer(${P}), ${ICI}.bureau.choisir(${MELODIE}), null)`);
  expect(fichier(await dit())).toBe(TEXTE);

  // La seizième section, aux trois tailles.
  await montrer(b);
  for (const taille of [TAILLES.petite, TAILLES.portable, TAILLES.grande]) {
    await b.aLaTaille(taille);
    await b.app.page('new Promise((ok) => setTimeout(ok, 700))');
    await photo(`section-${taille[0]}`);
  }
  await b.aLaTaille(TAILLES.portable);
  await montrer(b);
  // Le moteur y joue la lettre P, la dernière, et la tête de lecture passe dans la grille.
  await b.cliquer('lecture');
  await b.attendre('la seizième section joue sa lettre', `${ICI}.lecture.joue === ${P} && ${ICI}.ecriture.sEntend`);
  expect(await b.app.page(`${ICI}.magasin.variations.jouent.every((v) => v === ${P})`)).toBe(true);
  await b.cliquer('lecture');

  // Une note de plus : son motif est déjà à elle, rien ne se recopie, aucune autre section ne change.
  const avant = lireProjet(TEXTE);
  await b.cliquer('grille', { ou: [11.5 / 16, 0.5] });
  const apres = JSON.parse(await dit()) as Projet;
  expect(variationJouee(apres, MELODIE, P)).toBe(P);
  const changes = (apres.pistes[MELODIE]?.pas ?? []).flatMap((x, k) =>
    JSON.stringify(x) === JSON.stringify(avant.pistes[MELODIE]?.pas[k]) ? [] : [k],
  );
  expect(changes).toEqual([16 * P + 11]);
  await b.cliquer('défaire');

  // COMPO : les lettres passent quatre par quatre, sans rien lancer.
  await b.app.page(`(${ICI}.atelier.partirDe(0), ${ICI}.bureau.aller('compo'), null)`);
  await b.attendre('A', `${ICI}.ecriture.vue?.depart === 0`);
  const vues = async (): Promise<string> => {
    await b.image();
    return lettres((await b.cibles()).map((q) => q.nom));
  };
  const tour: string[] = [];
  for (let i = 0; i < 5; i++) {
    tour.push(await vues());
    if (i === 3) await photo('compo-lettres');
    await b.cliquer('les autres lettres');
  }
  expect(tour).toEqual(['ABCD', 'EFGH', 'IJKL', 'MNOP', 'ABCD']);
  expect(await b.hors()).toEqual([]);
  await b.app.page(`(${ICI}.bureau.aller('live'), null)`);
  await b.app.page('new Promise((ok) => setTimeout(ok, 900))');
  await photo('live');
  expect(fichier(await dit())).toBe(TEXTE);
  expect(await b.plaintes()).toEqual([]);
  await b.sansReproche();
});

it('sur l’iPhone : la feuille d’une scène va jusqu’à P, et le morceau se réécrit tel quel', async () => {
  const b = await ouvrirLesBras('compose-motifs-iphone', IPHONES.petit, { projet: lireProjet(TEXTE) });
  const dit = (): Promise<string> => b.page(`JSON.stringify(${ETAT}.atelier.projet)`);
  const vues = async (): Promise<string> => {
    await b.image();
    return lettres((await b.cibles()).map((q) => q.nom));
  };
  await b.page(`${ETAT}.bras.aller('steps')`);
  expect(await vues()).toBe('ABCD');
  await b.toucher('variation A');
  expect(await vues()).toBe('EFGH');
  await b.toucher('variation E');
  expect(await vues()).toBe('IJKL');
  copyFileSync(await b.photo('compose-motifs-steps'), join(PHOTOS, 'motifs-iphone-steps.png'));
  await b.page(`${ETAT}.bras.aller('scenes')`);
  await b.tenir('scène 1');
  const pages: string[] = [];
  for (const page of ['E–H', 'I–L', 'M–P', 'A–D']) {
    await b.toucher(page);
    await b.image();
    pages.push(lettres((await b.cibles()).flatMap((q) => (/^dit 1\.[A-P]$/.test(q.nom) ? [`variation ${q.nom.slice(-1)}`] : [])))); // prettier-ignore
    if (page === 'M–P')
      copyFileSync(await b.photo('compose-motifs-feuille'), join(PHOTOS, 'motifs-iphone-feuille.png'));
  }
  expect(pages).toEqual(['EFGH', 'IJKL', 'MNOP', 'ABCD']);
  expect(await b.hors()).toEqual([]);
  expect(fichier(await dit())).toBe(TEXTE);
});
