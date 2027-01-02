// Dans COMPOSE, à la souris devant le vrai moteur (PLAN-POSTS, session 1 ; S834) : KEEP garde le son d'un pas,
// le drapeau pose un point de retour et y ramène, HITS et OVER étalent des coups (SPREAD). Les photos : mac/build/bureau-photos/.
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { DEGRES } from '../../src/interface/bureau/compo/loi';
import { operationCharger } from '../../src/interface/ecrans/sonotheque/charger';
import { appliquer, lireFichierSon, type Projet } from '../../src/modele';
import { MENU } from '../../src/interface/textes/compose-aide';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert, type OptionsDuBureau } from './bureau';
import { MOTEUR } from './lancer';
import { BUILD, enTrames, laDemoReprise, projetFait, regle, s } from './parcours';

const PHOTOS = join(BUILD, '../bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `compose-${nom}.png`));
const ouvrir = (
  nom: string,
  taille: readonly [number, number] = TAILLES.portable,
  o: OptionsDuBureau = {},
): Promise<BureauOuvert> => ouvrirLeBureau(nom, taille, { ...o, lieu: 'compose' });

afterEach(toutFermer);

const A = `${ICI}.atelier`;
const E = `${ICI}.ecriture`;
const [BASSE, BATTERIE] = [1, 4] as const;
const COUPURE: IdReglage = 'filtre1.coupure';
/** Le premier des seize pas que COMPOSE montre : la lettre de la section qu'on regarde, ou celle de ce qu'on y essaie. */
const DEBUT = `16 * ${E}.vue.depart`;

const morceau = (b: BureauOuvert): Promise<string> =>
  b.app
    .page(`(() => { const r = (x) => Array.isArray(x) ? x.map(r) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, r(x[k])])) : x;
    const { ecran, ...p } = ${A}.projet; return JSON.stringify(r(p)); })()`);
const actifs = (
  b: BureauOuvert,
  ou = `${A}.projet`,
  rangee = `pistes[${BASSE}].pas`,
  id = 'pas.actif',
): Promise<number[]> =>
  b.app.page(`${ou}.${rangee}.slice(${DEBUT}).slice(0, 16).flatMap((x, j) => x.reglages['${id}'] ? [j] : [])`);

/** Deux mesures de ce morceau rendues hors ligne par le vrai moteur. */
async function rendre(projet: Projet): Promise<Float32Array> {
  const fichier = join(BUILD, `bureau-garder-${process.pid}.wav`);
  mkdirSync(BUILD, { recursive: true });
  const moteur = spawn(MOTEUR, ['--rendre', '-', fichier, '--messages', '--format', '32', '--mesures', '1'], { stdio: ['pipe', 'ignore', 'pipe'] }); // prettier-ignore
  let plaintes = '';
  moteur.stderr.on('data', (d: Buffer) => (plaintes += d.toString()));
  moteur.stdin.end(enTrames(projet));
  const code = await new Promise<number | null>((ok, non) => void moteur.on('error', non).on('close', ok));
  expect([code, plaintes]).toEqual([0, '']);
  const b = readFileSync(fichier);
  rmSync(fichier);
  let o = 12;
  while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  return new Float32Array(new Uint8Array(b.subarray(o + 8, o + 8 + b.readUInt32LE(o + 4))).buffer);
}
/** L'écart de « b » à « a », en dB sous « a ». */
function ecart(a: Float32Array, b: Float32Array): number {
  let [e, n] = [0, 1e-20];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    e += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2;
    n += (a[i] ?? 0) ** 2;
  }
  return 10 * Math.log10(e / n);
}

/** La basse seule à jouer, une note au premier pas, tenue toute la mesure, sa coupure à elle. */
function uneNote(): Projet {
  const muettes = laDemoReprise().pistes.flatMap((p, t) => (p !== undefined && t !== BASSE ? [t] : []));
  return projetFait(laDemoReprise(), [
    ...muettes.map((t) => ({ op: 'retirer_piste', tranche: t }) as const),
    { op: 'vider_motif', tranche: BASSE },
    regle(BASSE, 'motif.longueur', 16),
    regle(BASSE, 'pas.actif', 1),
    regle(BASSE, 'pas.duree', 16),
    { op: 'verrouiller', tranche: BASSE, pas: 0, cible: COUPURE, valeur: 600 },
  ]);
}

describe('à la souris, devant le vrai moteur', () => {
  it('KEEP : le son d’un pas va dans « mes sons », et rend le même son que le pas', async () => {
    const p = uneNote();
    const b = await ouvrir('bureau-garder-son', TAILLES.portable, { projet: p });
    await b.cliquer('ligne 1');
    const miens = (): Promise<{ id: string; fichier: string }[]> =>
      b.app.page(`JSON.parse(localStorage.getItem('mes-sons') ?? '[]')`);
    const [avant, neuf] = [(await miens()).length, await morceau(b)];
    expect((await b.cibles()).map((q) => q.nom)).not.toContain('keep step sound');
    // Un clic sur la note : la ligne dit ce qu'on peut en faire, KEEP au bout.
    // La basse d'une suite d'accords : une ligne par degré de l'accord.
    const hauteur = await b.app.page<number>(`${E}.notes[0].hauteur`);
    const l = DEGRES.indexOf(hauteur as (typeof DEGRES)[number]);
    await b.cliquer('grille', { ou: [0.5 / 16, (l + 0.5) / DEGRES.length] });
    await photo(b, 'garder-son');
    await b.cliquer('keep step sound');
    await b.attendre('le son est rangé', `JSON.parse(localStorage.getItem('mes-sons') ?? '[]').length > ${avant}`);
    await b.app.page('new Promise((ok) => setTimeout(ok, 500))');
    await photo(b, 'garder-son-fait');
    const apres = await miens();
    expect(apres).toHaveLength(avant + 1);
    // Rien n'est écrit au morceau : il n'y a rien à défaire.
    expect(await morceau(b)).toBe(neuf);

    // Le morceau ouvert, inchangé : rendu tel qu'on l'a donné (la page, elle, ne rend pas les places vides).
    const joue = p;
    const son = lireFichierSon(apres.at(-1)?.fichier ?? '');
    const charge = appliquer(joue, operationCharger(joue, BASSE, 'miens/essai', son, true).operation).projet;
    const sans = projetFait(charge, [{ op: 'verrouiller', tranche: BASSE, pas: 0, cible: COUPURE, valeur: null }]);
    const nu = projetFait(joue, [{ op: 'verrouiller', tranche: BASSE, pas: 0, cible: COUPURE, valeur: null }]);
    const [duPas, garde, sansLui] = [await rendre(joue), await rendre(sans), await rendre(nu)];
    console.log(`son gardé contre le pas : ${ecart(duPas, garde).toFixed(1)} dB ; sans le réglage du pas : ${ecart(duPas, sansLui).toFixed(1)} dB`); // prettier-ignore
    expect(ecart(duPas, garde)).toBeLessThan(-60);
    expect(ecart(duPas, sansLui)).toBeGreaterThan(-20);
    expect(await b.plaintes()).toEqual([]);
  });

  it('le point de retour : posé, le morceau y revient en jouant, d’un seul « défaire » ; le bouton droit le repose', async () => {
    const b = await ouvrir('bureau-garder-point', TAILLES.petite, { projet: uneNote() });
    await b.cliquer('ligne 1');
    const neuf = await morceau(b);
    const passes = (): Promise<number> => b.app.page(`${ICI}.battement.direct.pas`);
    await b.cliquer('lecture');
    await b.cliquer('return point');
    expect(await morceau(b)).toBe(neuf);
    await b.cliquer('PATTERN');
    await b.tirer('réglage motif.swing', 0, -60);
    const change = await morceau(b);
    expect(change).not.toBe(neuf);
    await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 4`);
    await photo(b, 'point-de-retour');
    const avant = await passes();
    await b.cliquer('return point');
    expect(await morceau(b)).toBe(neuf);
    await b.attendre('elle continue', `${ICI}.battement.direct.pas > ${avant + 3}`);
    expect(await b.app.page(`${A}.joue`)).toBe(true);
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(change);
    // Reposé ici : un clic n'a plus rien à ramener.
    await b.auMenu('return point', MENU.point);
    await b.cliquer('return point');
    expect(await morceau(b)).toBe(change);
    // Les mêmes, au menu Edit.
    await b.app.demander({ faire: 'menu', id: 'point-poser' });
    await b.tirer('réglage motif.swing', 0, -40);
    expect(await morceau(b)).not.toBe(change);
    await b.app.demander({ faire: 'menu', id: 'point-revenir' });
    await b.attendre('revenu', `${A}.retour === null`);
    expect(await morceau(b)).toBe(change);
    await b.cliquer('lecture');
    // Rien de ce qu'on a posé n'est plus petit qu'un doigt, dans la plus petite fenêtre.
    expect((await b.petites()).filter((x) => /^(return point|HITS|OVER) /.test(x))).toEqual([]);
    expect(await b.hors()).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });

  it('SPREAD : HITS et OVER s’entendent en pointillé ; KEEP l’écrit d’un « défaire », BACK le rend', async () => {
    const b = await ouvrir('bureau-garder-spread', TAILLES.portable);
    await b.cliquer('ligne 2');
    await b.cliquer('PATTERN');
    const neuf = await morceau(b);
    await b.cliquer('HITS');
    expect(await morceau(b)).toBe(neuf);
    const propose = await actifs(b, `${A}.essai`);
    const noms = (await b.cibles()).map((q) => q.nom);
    expect(noms).toContain('KEEP');
    expect(noms).not.toContain('ANOTHER');
    await b.tirer('HITS', 0, -40);
    const plus = await actifs(b, `${A}.essai`);
    expect(plus.length).toBeGreaterThan(propose.length);
    expect(await morceau(b)).toBe(neuf);
    await photo(b, 'spread');
    await b.cliquer('KEEP');
    expect(await actifs(b)).toEqual(plus);
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(neuf);
    await b.cliquer('OVER');
    await b.tirer('OVER', 0, 120);
    await b.cliquer('BACK');
    expect(await morceau(b)).toBe(neuf);
    expect(await b.app.page(`${A}.essai`)).toBeNull();

    // Sur un kit, le fût choisi seul.
    await b.cliquer('ligne 5');
    await b.cliquer('PATTERN');
    const fut = await b.app.page<number>(`${ICI}.atelier.projet && ${E}.case >> 7`);
    const futs = (ou: string): Promise<string> =>
      b.app.page(
        `JSON.stringify(${ou}.pistes[${BATTERIE}].futs.map((f) => f.frappes.slice(${DEBUT}).slice(0, 16).map((x) => x.reglages['frappe.actif'] ? 1 : 0).join('')))`,
      );
    const avant = JSON.parse(await futs(`${A}.projet`)) as string[];
    await b.cliquer('HITS');
    await b.tirer('HITS', 0, -40);
    const essai = JSON.parse(await futs(`${A}.essai`)) as string[];
    const changes = essai.flatMap((x, f) => (x === avant[f] ? [] : [f]));
    expect(changes).toHaveLength(1);
    await photo(b, 'spread-kit');
    await b.cliquer('KEEP');
    expect(JSON.parse(await futs(`${A}.projet`))).toEqual(essai);
    await b.cliquer('défaire');
    expect(JSON.parse(await futs(`${A}.projet`))).toEqual(avant);
    expect(fut).toBeGreaterThanOrEqual(0);
    expect(await b.plaintes()).toEqual([]);
    expect(s(await b.hors())).toBe('[]');
  });
});
