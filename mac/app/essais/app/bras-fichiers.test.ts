// FILES de l'iPhone debout devant le vrai moteur (S710), sous de vrais doigts : un sample devient l'instrument du bras, une
// boucle en fait un bras LOOP qui tombe juste, un fût prend un fichier ; importer, un bras de plus, le Lab ; ce que le moteur en
// rend, mesuré ; des gestes au hasard ; les photos (mac/build/bras-photos/fichiers-…).
import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import { compiler, ecrireSonLab, estUneBoucle, type Projet } from '../../src/modele';
import { wav } from '../unitaires/futs-sons';
import { ETAT, hasard, IPHONES, ouvrirLesBras, toutFermerLesCoques, type Bilan, type BrasOuverts } from './bras';
import { morceau } from './bras-hasard';
import { BASSE, BATTERIE, projetNu, regle } from './parcours';

afterEach(toutFermerLesCoques);

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
const PHOTOS = join(BUILD, 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BrasOuverts, nom: string): Promise<void> => {
  // Le dessin du haut se refait à l'image d'après.
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `fichiers-${nom}.png`));
};
const plaintes = (b: BrasOuverts): string[] => b.journal().split('\n').filter((l) => /bras, |Error|erreur/i.test(l)); // prettier-ignore
const A = `${ETAT}.atelier`;
const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

const F = 44_100;
const son = (secondes: number, g: (t: number) => number): number[] =>
  Array.from({ length: Math.round(F * secondes) }, (_, i) => g(i / F));
const note = (hz: number, secondes = 0.8) => wav([son(secondes, (t) => 0.7 * Math.sin(2 * Math.PI * hz * t) * Math.exp(-2 * t))], F); // prettier-ignore
/** Un clic à chaque noire de ce tempo, le premier de chaque mesure plus aigu. */
const boucle = (tempo: number, mesures: number) =>
  wav([
    son((mesures * 240) / tempo, (t) => {
      const u = t % (60 / tempo);
      const hz = t % (240 / tempo) < 60 / tempo ? 1500 : 800;
      return 0.8 * Math.sin(2 * Math.PI * hz * u) * Math.exp(-u * 50);
    }),
  ]);
const SONS = {
  'Samples/Bell A4.wav': note(440),
  'Samples/Clap 02.wav': wav([son(0.2, (t) => (((t * 91_237) % 1) - 0.5) * Math.exp(-t * 20))], F),
  'Samples/Voix très longue du grenier de mamie.wav': note(196, 1.5),
  'Loops/Break 120bpm.wav': boucle(120, 2),
  'Loops/Quatre 140.wav': boucle(140, 4),
};
/** Le nom de rang i dans la page : dix par page, sur deux colonnes. */
async function surLeNom(b: BrasOuverts, i: number): Promise<readonly [number, number]> {
  const q = await b.ou('les noms');
  return [q.x + (q.l * (Math.floor(i / 5) + 0.4)) / 2, q.y + (q.h * ((i % 5) + 0.5)) / 5];
}
async function prendre(b: BrasOuverts, i: number): Promise<void> {
  const [x, y] = await surLeNom(b, i);
  await b.doigts('touchStart', [[x, y]]);
  await b.doigts('touchEnd', []);
}
/** SOUND, la liste, FILES. */
async function ouvrir(b: BrasOuverts, bras: number): Promise<void> {
  await b.toucher('onglet sound');
  await b.toucher(`bras ${bras}`);
  await b.toucher('la liste des sons');
  await b.toucher('famille 10');
  await b.attendre('la liste', `${ETAT}.bras.feuille === 'fichiers'`);
}
const sonDe = (b: BrasOuverts, t: number): Promise<string> => b.page(`${A}.projet.pistes[${t}]?.son.nom ?? ''`);
const projetDe = (b: BrasOuverts): Promise<Projet> => b.page(`JSON.parse(JSON.stringify(${A}.projet))`);

async function rendre(p: Projet, ou: string, mesures: number): Promise<Float32Array> {
  await new Promise<void>((ok, non) => {
    const options = ['--rendre', '-', ou, '--messages', '--format', '32', '--mesures', String(mesures)];
    const e = execFile(join(BUILD, 'moteur', 'atelier-moteur'), options, (x) => (x === null ? ok() : non(new Error(x.message)))); // prettier-ignore
    e.stdin?.end(Buffer.concat(compiler(p).map((m) => coder(m))));
  });
  const o = readFileSync(ou);
  const d = o.subarray(o.indexOf('data') + 8);
  return new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + (d.length & ~3)));
}
const crete = (x: Float32Array): number => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('FILES', () => {
  it('SAMPLE : on l’entend sans l’écrire, on le prend d’un seul « défaire », et il sonne à sa note', async () => {
    const depart = projetNu(
      ...[0, 8].flatMap((k) => [regle(BASSE, 'pas.actif', 1, k), regle(BASSE, 'pas.duree', 2, k)]),
    );
    const b = await ouvrirLesBras('fichiers-sample', IPHONES.pro, { projet: depart, fichiers: SONS });
    const neuf = await morceau(b);
    await ouvrir(b, 2);
    await photo(b, 'samples');
    // Tenu, il s'entend ; sorti de la liste, il n'en reste rien.
    const [x, y] = await surLeNom(b, 0);
    await b.doigts('touchStart', [[x, y]]);
    await b.attendre('il s’essaie', `${A}.essai !== null`);
    await b.attendre('il sonne', `${ETAT}.battement.direct.niveaux[${BASSE}] > 0.02`);
    await photo(b, 'essai');
    expect(await morceau(b)).toBe(neuf);
    await b.doigts('touchMove', [[x, y - 300]]);
    await b.attendre('il est rendu', `${A}.essai === null`);
    await b.doigts('touchEnd', []);
    expect(await morceau(b)).toBe(neuf);
    await prendre(b, 0);
    await b.attendre('il est pris', `${A}.projet.pistes[${BASSE}].son.nom === 'Bell A4'`);
    await photo(b, 'pris');
    expect(await b.petites()).toEqual([]);
    expect(await b.hors()).toEqual([]);
    // Ce que le moteur en rend : un La, au niveau des sons de l'app.
    const p = await projetDe(b);
    expect(p.pistes[BASSE]?.son.sample?.octets.length).toBeGreaterThan(10_000);
    const rendu = await rendre(p, join(b.dossier, 'sample.wav'), 1);
    expect(20 * Math.log10(crete(rendu))).toBeGreaterThan(-24);
    expect(20 * Math.log10(crete(rendu))).toBeLessThan(-4);
    await b.toucher('fini');
    await photo(b, 'sound');
    // ‹ › vont à celui d'à côté dans le dossier.
    await b.toucher('son d’après');
    await b.attendre('le suivant', `${A}.projet.pistes[${BASSE}].son.nom === 'Clap 02'`);
    // Son nom ouvre ses fichiers ; de là, on revient aux sons de l'app, et l'un d'eux reprend la place.
    await b.toucher('la liste des sons');
    expect(await b.page(`${ETAT}.bras.feuille`)).toBe('fichiers');
    await b.toucher('les sons de l’app');
    expect(await b.page(`${ETAT}.bras.feuille`)).toBe('sons');
    await b.toucher('famille 2');
    await prendre(b, 0);
    await b.attendre('un son de l’app', `${A}.projet.pistes[${BASSE}].son.origine.startsWith('basses/')`);
    expect(await b.page(`${A}.projet.pistes[${BASSE}].son.sample === undefined`)).toBe(true);
    for (let k = 0; k < 3; k++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('BOUCLE : le bras devient LOOP au tempo du morceau, et tombe juste ; un sample en refait un instrument', async () => {
    const depart = projetNu(regle(255, 'morceau.tempo', 126));
    const b = await ouvrirLesBras('fichiers-boucle', IPHONES.petit, { projet: depart, fichiers: SONS });
    const neuf = await morceau(b);
    await ouvrir(b, 4);
    await b.toucher('rayon boucle');
    await prendre(b, 0);
    await b.attendre(
      'la boucle est là',
      `${ETAT}.bras.feuille === 'fichiers' && ${A}.projet.pistes[${A}.piste].futs.length === 8`,
    );
    await b.image();
    await photo(b, 'boucles');
    expect(await b.petites()).toEqual([]);
    expect(await b.hors()).toEqual([]);
    const t = await b.page<number>(`${A}.piste`);
    const p = await projetDe(b);
    expect(estUneBoucle(p, t)).toBe(true);
    expect(await sonDe(b, t)).toBe('Break 120bpm');
    // Une attaque à chaque noire de 126, à quatre millisecondes près, sur ses deux mesures et sur les deux d'après.
    const x = await rendre(p, join(b.dossier, 'boucle.wav'), 4);
    const seuil = crete(x) * 0.35;
    const noire = (48_000 * 60) / 126;
    const attaques: number[] = [];
    for (let i = 0; i < x.length / 2; i++)
      if (Math.abs(x[2 * i] ?? 0) > seuil && (attaques.length === 0 || i - (attaques.at(-1) ?? 0) > noire * 0.6))
        attaques.push(i);
    const ecarts = attaques.slice(0, 16).map((a, k) => ((a - (attaques[0] ?? 0) - k * noire) / 48).toFixed(1));
    expect(attaques.length).toBeGreaterThanOrEqual(16);
    for (const e of ecarts) expect(Math.abs(Number(e))).toBeLessThan(12);
    expect(20 * Math.log10(crete(x))).toBeLessThan(0);
    // Quatre mesures : ses huit tranches vont jusqu'à D.
    await prendre(b, 1);
    await b.attendre('l’autre', `${A}.projet.pistes[${A}.piste].son.nom === 'Quatre 140'`);
    expect(await b.valeur({ tranche: t, rang: 0, id: 'motif.longueur' })).toBe(64);
    await b.toucher('fini');
    await photo(b, 'boucle-sound');
    expect(await b.petites()).toEqual([]);
    await b.toucher('onglet steps');
    await photo(b, 'boucle-steps');
    await b.toucher('onglet sound');
    await b.toucher('la liste des sons');
    await b.toucher('rayon sample');
    await prendre(b, 0);
    await b.attendre('un instrument', `${A}.projet.pistes[${A}.piste]?.son.nom === 'Bell A4' && ${A}.projet.pistes[${A}.piste].futs.length === 0`); // prettier-ignore
    for (let k = 0; k < 3; k++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('RESTE : un fût, un bras de plus, importer, et le Lab', async () => {
    const b = await ouvrirLesBras('fichiers-reste', IPHONES.pro, { fichiers: SONS });
    // Le fût choisi, et lui seul.
    await b.toucher('onglet sound');
    await b.toucher('bras 5');
    await b.toucher('groupe fut');
    await b.toucher('la liste des sons');
    await photo(b, 'rayons');
    await b.toucher('rayon 3');
    await prendre(b, 1);
    await b.attendre('le fût', `${A}.projet.pistes[${BATTERIE}].futs[0].echantillon?.nom === 'Clap 02'`);
    expect(await b.page(`${A}.projet.pistes[${BATTERIE}].futs.filter((f) => f.echantillon !== undefined).length`)).toBe(
      1,
    );
    await b.toucher('fini');
    // Un bras de plus, d'une boucle : les autres jouent encore.
    const places = await b.page<number[]>(`${A}.places`);
    await b.toucher('un bras de plus');
    await photo(b, 'neuf');
    await b.toucher('FILES');
    await b.toucher('rayon boucle');
    await prendre(b, 0);
    await b.attendre('un bras de plus', `${A}.places.length === ${places.length + 1}`);
    await b.attendre('choisi', `${A}.piste === ${A}.places.at(-1)`);
    expect(await b.page(`${A}.places.every((t) => ${A}.valeur({ tranche: t, rang: 0, id: 'tranche.muet' }) === 0)`)).toBe(true); // prettier-ignore
    // Le suivant remplace celui-ci : on n'en ajoute pas un second.
    await prendre(b, 1);
    await b.attendre('à sa place', `${A}.projet.pistes[${A}.piste].son.nom === 'Quatre 140'`);
    expect(await b.page(`${A}.places.length`)).toBe(places.length + 1);
    // Importer : refermé, rien ; un seul fichier, il est pris ; il est dans le dossier.
    await b.toucher('rayon sample');
    await b.toucher('importer');
    expect(await b.page(`${ETAT}.bras.feuille`)).toBe('fichiers');
    b.systeme.choisir({ nom: 'Zither.wav', contenu: note(330) });
    await b.toucher('importer');
    await b.attendre('importé et pris', `${A}.projet.pistes[${A}.piste].son.nom === 'Zither'`);
    expect(readFileSync(join(b.fichiers, 'Samples', 'Zither.wav')).length).toBe(note(330).length);
    // Un fichier qui n'est pas un son le dit, et ne change rien.
    const avant = await morceau(b);
    b.systeme.choisir({ nom: 'casse.wav', contenu: new Uint8Array(500) });
    await b.toucher('importer');
    await b.attendre('elle le dit', `${ETAT}.briques.passage !== null `);
    await attendre(300);
    await photo(b, 'refus');
    expect(await morceau(b)).toBe(avant);
    expect(existsSync(join(b.fichiers, 'Samples', 'casse.wav'))).toBe(false);
    // Le Lab : cette coque-ci ne l'a pas, puis si.
    await b.toucher('rayon lab');
    await photo(b, 'lab-vide');
    await b.toucher('ouvrir le Lab');
    await attendre(200);
    const zone = { racine: 60, derniere: 127, tete: 20_000, boucle: 0, octets: new Uint8Array(40_000).map((_, i) => (i % 2 === 1 ? (i % 200 < 100 ? 30 : 226) : 0)) }; // prettier-ignore
    b.systeme.auLab({ 'ma_prise.son': ecrireSonLab({ nom: 'Ma prise', canaux: 1, zones: [zone] }) });
    await b.toucher('ouvrir le Lab');
    await b.attendre('il est revenu', `${ETAT}.ecran.cibles.some((q) => q.nom === 'les noms')`);
    await photo(b, 'lab');
    await prendre(b, 0);
    await b.attendre('le son du Lab', `${A}.projet.pistes[${A}.piste].son.nom === 'Ma prise'`);
    expect(await b.page(`${A}.projet.pistes[${A}.piste].son.sample !== undefined`)).toBe(true);
    // Le morceau se rouvre avec ses sons, sans leurs fichiers.
    expect(plaintes(b).filter((l) => !/refuse|illisible/.test(l))).toEqual([]);
  });

  it('HASARD : des gestes, dans la feuille', async () => {
    const b = await ouvrirLesBras('fichiers-hasard', IPHONES.petit, { fichiers: SONS });
    await ouvrir(b, 2);
    const bilan = await b.page<Bilan>(
      hasard(Number(process.env['BRAS_GRAINE'] ?? 1), 1500, IPHONES.petit.h, 'sound').replace(
        'ecran.image();',
        "if (al() < 0.25 && bras.feuille !== 'fichiers') bras.ouvrir('fichiers'); ecran.image();",
      ),
    );
    expect(bilan.erreurs).toEqual([]);
    expect(bilan.dehors).toEqual([]);
    expect(bilan.n).toBe(1500);
  });
});
