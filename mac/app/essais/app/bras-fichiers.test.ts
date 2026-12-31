// FILES de l'iPhone debout devant le vrai moteur (S710), sous de vrais doigts : un sample devient l'instrument du bras, une
// boucle en fait un bras LOOP qui tombe juste, un fût prend un fichier ; importer, un bras de plus, le Lab ; ce que le moteur en
// rend, mesuré ; des gestes au hasard ; les photos (mac/build/bras-photos/fichiers-…).
import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import { compiler, ecrireSonLab, estUneBoucle, lireProjet, lireSonLab, type Projet } from '../../src/modele';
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

  it('GRAIN : lu par grains, étiré, il sonne encore ; une table d’ondes s’ouvre sur WAVES (S751)', async () => {
    const depart = projetNu(regle(BASSE, 'pas.actif', 1, 0), regle(BASSE, 'pas.duree', 16, 0));
    const cycles = Array.from({ length: 16 * 2048 }, (_, i) => {
      let v = 0;
      for (let h = 1; h <= 1 + Math.floor(i / 2048); h++) v += Math.sin((2 * Math.PI * h * i) / 2048) / h;
      return 0.4 * v;
    });
    const b = await ouvrirLesBras('fichiers-grain', IPHONES.pro, {
      projet: depart,
      fichiers: { 'Samples/Bell A4.wav': note(440), 'Samples/Table.wav': wav([cycles], F) },
    });
    await ouvrir(b, 2);
    await prendre(b, 0);
    await b.attendre('il est pris', `${A}.projet.pistes[${BASSE}].son.nom === 'Bell A4'`);
    await b.toucher('fini');
    const fort = async (nom: string): Promise<number> => {
      const x = await rendre(await projetDe(b), join(b.dossier, `${nom}.wav`), 1);
      // La seconde seconde, stéréo entrelacée : la cloche d'un trait n'y est presque plus.
      return 20 * Math.log10(crete(x.subarray(96_000, 190_000)) + 1e-9);
    };
    const avant = await fort('trait');
    for (let k = 0; k < 2; k++) await b.toucher('groupe osc');
    await photo(b, 'grain-trait');
    await b.glisser('réglage nuage.lecture@0', 60);
    await b.attendre('par grains', `${A}.projet.pistes[${BASSE}].son.reglages['nuage.lecture'] === 1`);
    await b.glisser('réglage nuage.vitesse@0', -14);
    // Sur le ruban, le doigt emmène l'endroit où naissent les grains.
    await b.glisser('dessin', 80);
    expect(await b.page<number>(`${A}.projet.pistes[${BASSE}].son.reglages['nuage.place'] ?? 0`)).toBeGreaterThan(5);
    await photo(b, 'grain');
    expect((await b.petites()).filter((x) => !x.startsWith('touche '))).toEqual([]);
    expect(await b.hors()).toEqual([]);
    expect(await fort('grains')).toBeGreaterThan(avant + 6);
    await b.toucher('groupe osc');
    await photo(b, 'grain-suite');
    await b.toucher('la liste des sons');
    await prendre(b, 1);
    await b.attendre('la table', `${A}.projet.pistes[${BASSE}].son.reglages['nuage.lecture'] === 2`);
    await b.toucher('fini');
    for (let k = 0; k < 2; k++) await b.toucher('groupe osc');
    await photo(b, 'table');
    expect(await fort('table')).toBeGreaterThan(-30);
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

  it('CHOP : le break se coupe à ses coups et se rejoue ; ses tranches se jouent, se glissent, s’ajoutent, se mélangent', async () => {
    const coups = [0, 2, 3, 4, 6.5, 8, 10, 11, 12, 14];
    const brise = son(2, (t) =>
      coups.reduce((x, c, k) => {
        const v = t - c * 0.125;
        return v < 0
          ? x
          : x + (0.45 + 0.05 * (k % 4)) * Math.sin(2 * Math.PI * (200 + 130 * ((k * 3) % 7)) * v) * Math.exp(-v * 40);
      }, 0),
    );
    const fichiers = { ...SONS, 'Loops/Amen 120.wav': wav([brise, brise.map((x) => 0.7 * x)], F) };
    const b = await ouvrirLesBras('fichiers-chop', IPHONES.petit, { projet: projetNu(regle(255, 'morceau.tempo', 120)), fichiers }); // prettier-ignore
    const neuf = await morceau(b);
    await ouvrir(b, 2);
    await b.toucher('rayon boucle');
    await b.toucher('façon decoupe');
    await prendre(b, 0);
    await b.attendre(
      'il est découpé',
      `${A}.projet.pistes[${A}.piste]?.son.nom === 'Amen 120' && ${ETAT}.fichiers.occupe !== true`,
    );
    await b.image();
    await photo(b, 'chop-files');
    expect(await b.petites()).toEqual([]);
    expect(await b.hors()).toEqual([]);
    const t = await b.page<number>(`${A}.piste`);
    const notes = async (): Promise<number[]> => b.page(`${A}.projet.pistes[${t}].pas.slice(0, 16).filter((p) => p.reglages['pas.actif']).map((p) => (p.reglages['pas.note'] ?? 60) - 48)`); // prettier-ignore
    const octets = (): Promise<number> => b.page(`${A}.projet.pistes[${t}].son.sample.octets.length`);
    expect(await notes()).toEqual(coups.map((_, i) => i));
    expect(await b.valeur({ tranche: t, rang: 0, id: 'motif.longueur' })).toBe(16);
    // Ce que le moteur en rend : une attaque à chaque coup, sur ses deux tours.
    const x = await rendre(await projetDe(b), join(b.dossier, 'chop.wav'), 2);
    const seuil = crete(x) * 0.3;
    const attaques: number[] = [];
    for (let i = 0; i < x.length / 2; i++)
      if (Math.abs(x[2 * i] ?? 0) > seuil && i - (attaques.at(-1) ?? -1e9) > 4000) attaques.push(i);
      else if (Math.abs(x[2 * i] ?? 0) > seuil && attaques.length > 0 && i - (attaques.at(-1) ?? 0) < 0) break;
    const lesCoups = [...coups, ...coups.map((c) => c + 16)].map((c) => c * 6000);
    for (const c of lesCoups) {
      // Le premier dépassement dans la fenêtre du coup, contre celui du premier de tous.
      const de = Math.round(c + (attaques[0] ?? 0));
      let i = de - 700;
      while (i < de + 700 && Math.abs(x[2 * i] ?? 0) < seuil * 0.8) i++;
      expect([c, Math.abs(i - de) < 160]).toEqual([c, true]);
    }
    await b.toucher('fini');
    await photo(b, 'chop-sound');
    expect(await b.petites()).toEqual([]);
    expect(await b.hors()).toEqual([]);
    // Une touche par tranche ; la toucher la choisit.
    await b.toucher('tranche 5');
    await b.toucher('réglage coupe');
    await photo(b, 'chop-coupe');
    // Glisser sur le ruban, près d'une coupe : elle suit le doigt, d'un seul « défaire ».
    const q = await b.ou('dessin');
    const avant = await morceau(b);
    const poids = await octets();
    const la = (part: number): number => q.x + (q.l * (8 + 111 * part)) / 128;
    const [y, c4] = [q.y + q.h / 2, 6.5 / 16];
    await b.doigts('touchStart', [[la(c4), y]]);
    for (let k = 1; k <= 8; k++) await b.doigts('touchMove', [[la(c4 - 0.005 * k), y]]);
    await attendre(300);
    await photo(b, 'chop-glisse');
    await b.doigts('touchEnd', []);
    await attendre(300);
    const decale = await b.page<number>(`${A}.projet.pistes[${t}].pas.find((p) => p.reglages['pas.note'] === 52).reglages['pas.decalage']`); // prettier-ignore
    expect(Math.abs(decale)).toBeGreaterThan(8);
    expect(await octets()).toBe(poids);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);
    // SPLIT, JOIN, EVEN, HITS, SHUFFLE.
    await b.toucher('tranche 1');
    await b.toucher('geste ajouter');
    expect(await notes()).toHaveLength(coups.length + 1);
    await b.toucher('geste oter');
    expect(await notes()).toEqual(coups.map((_, i) => i));
    await b.toucher('geste parts');
    expect(await notes()).toEqual(Array.from({ length: 16 }, (_, i) => i));
    await photo(b, 'chop-parts');
    await b.toucher('geste coups');
    expect(await notes()).toEqual(coups.map((_, i) => i));
    await b.toucher('geste melanger');
    expect((await notes()).toSorted((m, n) => m - n)).toEqual(coups.map((_, i) => i));
    expect(await notes()).not.toEqual(coups.map((_, i) => i));
    await photo(b, 'chop-melange');
    // STEPS : une ligne par tranche, la première en haut ; un doigt y pose et y ôte.
    await b.toucher('onglet steps');
    await photo(b, 'chop-steps');
    expect(await b.petites()).toEqual([]);
    const g = await b.ou('grille');
    const pose = await notes();
    await b.doigts('touchStart', [[g.x + (g.l * 1.5) / 16, g.y + g.h * 0.05]]);
    await b.doigts('touchEnd', []);
    expect((await notes()).length).toBe(pose.length + 1);
    expect((await notes())[1]).toBe(0);
    // En lecture, on le règle encore.
    await b.toucher('onglet sound');
    await b.page(`${A}.lire()`);
    await attendre(300);
    for (const x_ of ['geste parts', 'geste melanger', 'geste coups', 'geste ajouter']) await b.toucher(x_);
    await photo(b, 'chop-joue');
    await b.page(`${A}.arreter()`);
    for (let k = 0; k < 14 && (await morceau(b)) !== neuf; k++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('KEYS : un nom amène sa série, et huit fichiers font un piano où chaque note est la sienne', async () => {
    const notes = [['C1', 36], ['G1', 43], ['C2', 48], ['G2', 55], ['C3', 60], ['G3', 67], ['C4', 72], ['G4', 79]] as const; // prettier-ignore
    const pianos = Object.fromEntries(notes.map(([nom, n], i) => [`Samples/Piano ${nom}.wav`, wav([son(1.2, (t) => (0.15 + 0.1 * i) * Math.sin(2 * Math.PI * 440 * 2 ** ((n - 69) / 12) * t) * Math.exp(-1.5 * t))], F)])); // prettier-ignore
    const b = await ouvrirLesBras('fichiers-touches', IPHONES.petit, { projet: projetNu(), fichiers: { ...SONS, ...pianos } }); // prettier-ignore
    const neuf = await morceau(b);
    await ouvrir(b, 4);
    await b.toucher('rayon sample');
    await b.toucher('façon touches');
    await prendre(b, 3);
    const coches = (): Promise<string[]> => b.page(`${ETAT}.fichiers.coches.map((x) => x.nom)`);
    await photo(b, 'touches');
    expect(await b.petites()).toEqual([]);
    expect(await b.hors()).toEqual([]);
    expect(await coches()).toHaveLength(8);
    expect(await morceau(b)).toBe(neuf);
    await prendre(b, 0);
    expect(await coches()).toHaveLength(9);
    await prendre(b, 0);
    expect(await coches()).toHaveLength(8);
    await b.toucher('prendre les touches');
    await b.attendre('le piano', `${A}.projet.pistes[${A}.piste].son.nom === 'Piano'`);
    await b.toucher('fini');
    await photo(b, 'touches-sound');
    const t = await b.page<number>(`${A}.piste`);
    const p = await projetDe(b);
    const lu = lireSonLab(Uint8Array.from(Buffer.from(p.pistes[t]?.son.sample?.octets ?? '', 'base64')));
    expect(lu?.zones.map((z) => Math.round(z.racine))).toEqual(notes.map(([, n]) => n));
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('LONG (S731) : une minute sur un bras, vingt secondes sur un fût, une longue découpe ; serrés, rouverts, ils jouent pareil', async () => {
    const nappe = (hz: number) => (t: number): number => (0.3 + 0.2 * Math.sin(2 * Math.PI * 0.4 * t)) * (Math.sin(2 * Math.PI * hz * t) + 0.4 * Math.sin(4.02 * Math.PI * hz * t)); // prettier-ignore
    const coups = son(8, (t) => 0.8 * Math.sin(2 * Math.PI * (300 + 90 * (Math.floor(2 * t) % 5)) * (t % 0.5)) * Math.exp(-(t % 0.5) * 30)); // prettier-ignore
    const fichiers = {
      'Samples/Mer.wav': wav([son(62, nappe(220)), son(62, nappe(221))], F),
      'Samples/Vent.wav': wav([son(20, nappe(330))], F),
      'Loops/Marche 120.wav': wav([coups], F),
    };
    const depart = projetNu(regle(255, 'morceau.tempo', 120), regle(BASSE, 'pas.actif', 1), regle(BASSE, 'pas.duree', 16)); // prettier-ignore
    const b = await ouvrirLesBras('fichiers-long', IPHONES.pro, { projet: depart, fichiers });
    await ouvrir(b, 2);
    const debut = Date.now();
    await prendre(b, 0);
    await b.attendre(
      'la minute est prise',
      `${A}.projet.pistes[${BASSE}].son.nom === 'Mer' && !${ETAT}.fichiers.occupe`,
    );
    const pris = Date.now() - debut;
    await photo(b, 'long-pris');
    await b.toucher('fini');
    await photo(b, 'long-sound');
    // Le fût choisi.
    await b.toucher('bras 5');
    await b.toucher('groupe fut');
    await b.toucher('la liste des sons');
    await b.toucher('rayon 3');
    await b.toucher('rayon sample');
    await prendre(b, 1);
    await b.attendre('le fût', `${A}.projet.pistes[${BATTERIE}].futs[0].echantillon?.nom === 'Vent'`);
    await b.toucher('fini');
    await photo(b, 'long-fut');
    // CHOP, sur un bras de plus.
    await b.toucher('un bras de plus');
    await b.toucher('FILES');
    await b.toucher('rayon boucle');
    await b.toucher('façon decoupe');
    await prendre(b, 0);
    await b.attendre(
      'la découpe',
      `${A}.projet.pistes[${A}.piste]?.son.nom === 'Marche 120' && !${ETAT}.fichiers.occupe`,
    );
    await b.page(`${A}.arreter()`);
    await b.toucher('fini');
    const t = await b.page<number>(`${A}.piste`);
    const flux = async (): Promise<unknown> => {
      const { son: s } = (await projetDe(b)).pistes[t] ?? {};
      return lireSonLab(Uint8Array.from(Buffer.from(s?.sample?.octets ?? '', 'base64')))?.flux;
    };
    const aac = await flux();
    await b.toucher('tranche 3');
    await b.toucher('réglage coupe');
    const q = await b.ou('dessin');
    const g = Date.now();
    await b.doigts('touchStart', [[q.mx, q.my]]);
    for (let i = 1; i <= 8; i++) await b.doigts('touchMove', [[q.mx + 4 * i, q.my]]);
    await b.doigts('touchEnd', []);
    const glisse = (Date.now() - g) / 8;
    await photo(b, 'long-chop');
    expect(await flux()).toEqual(aac);
    // Enregistré, rouvert : le même morceau, en version 9, et rien n'y est resté en clair.
    await b.page(`${A}.enregistrer()`);
    const p = await projetDe(b);
    const nom = await b.page<string>(`${A}.fichier.chemin ?? ${A}.fichier`);
    const texte = readFileSync(join(b.fichiers, nom), 'utf8');
    expect(JSON.parse(texte)).toMatchObject({ version: 9 });
    const relu = lireProjet(texte);
    expect(p.pistes[BATTERIE]?.futs[0]?.echantillon?.serre?.trames).toBeGreaterThan(19 * F);
    const lu = lireSonLab(Uint8Array.from(Buffer.from(p.pistes[BASSE]?.son.sample?.octets ?? '', 'base64')));
    expect([lu?.flux !== undefined, Math.round((lu?.zones[0]?.tete ?? 0) / 32_728)]).toEqual([true, 60]);
    console.log(`une minute prise en ${pris} ms, une coupe qu'on glisse : ${glisse.toFixed(0)} ms par pas ; ${(texte.length / 1e6).toFixed(2)} Mo`); // prettier-ignore
    expect(texte.length).toBeLessThan(4.5e6);
    const [x, y] = [
      await rendre(
        { ...p, pistes: p.pistes.map((v) => (v as Projet['pistes'][number] | null) ?? undefined) } as Projet,
        join(b.dossier, 'long.wav'),
        4,
      ),
      await rendre(relu, join(b.dossier, 'relu.wav'), 4),
    ];
    expect(crete(x)).toBeGreaterThan(0.01);
    expect(y).toEqual(x);
    // Le morceau rouvert, plus rien n'est déplié d'avance : le ruban se dessine quand même.
    const c = await ouvrirLesBras('fichiers-long-rouvert', IPHONES.pro, { projet: relu });
    await c.toucher('onglet sound');
    await c.toucher('bras 2');
    await c.toucher('groupe osc');
    await c.toucher('réglage sample.fin@0');
    await attendre(800);
    await photo(c, 'long-rouvert');
    expect(c.journal()).not.toMatch(/ down /);
    expect(plaintes(c)).toEqual([]);
    expect(b.journal()).not.toMatch(/ down /);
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

  it('SAMPLE (S712) : ce qu’on en garde, sur le ruban et sur sa case ; il se rejoue, et le moteur le rend', async () => {
    const depart = projetNu(
      ...[0, 8].flatMap((k) => [regle(BASSE, 'pas.actif', 1, k), regle(BASSE, 'pas.duree', 4, k)]),
    );
    const b = await ouvrirLesBras('fichiers-coupes', IPHONES.pro, { projet: depart, fichiers: SONS });
    await ouvrir(b, 2);
    await prendre(b, 2);
    await b.attendre('il est pris', `${A}.projet.pistes[${BASSE}].son.nom.startsWith('Voix')`);
    await b.toucher('fini');
    // SOUND s'ouvre sur ce qu'on peut en faire.
    await b.ou('réglage sample.debut@0');
    await photo(b, 'coupes');
    expect(await b.petites(/^touche/)).toEqual([]);
    expect(await b.hors()).toEqual([]);
    const pris = await morceau(b);
    const tel = await projetDe(b);
    const sample = { tranche: BASSE, rang: 0 } as const;
    // Sur le ruban, le doigt prend la coupe la plus proche, START, et l'emmène vers la droite.
    const r = await b.ou('dessin');
    await b.doigts('touchStart', [[r.x + r.l * 0.08, r.my]]);
    for (let i = 1; i <= 8; i++) await b.doigts('touchMove', [[r.x + r.l * (0.08 + 0.03 * i), r.my]]);
    await b.doigts('touchEnd', []);
    const debut = await b.valeur({ ...sample, id: 'sample.debut' });
    expect(debut).toBeGreaterThan(0);
    expect(await b.valeur({ ...sample, id: 'sample.fin' })).toBe(100);
    // À l'arrêt, ce qu'on taille se rejoue.
    await b.attendre('il se rejoue', `${ETAT}.battement.direct.niveaux[${BASSE}] > 0.01`);
    // Sur sa case, END de près : le ruban montre une demi-seconde, et la course est longue.
    const fin = await b.ou('réglage sample.fin@0');
    await b.doigts('touchStart', [[fin.mx, fin.my]]);
    for (let i = 1; i <= 8; i++) await b.doigts('touchMove', [[fin.mx - 5 * i, fin.my]]);
    await photo(b, 'coupes-de-pres');
    await b.doigts('touchEnd', []);
    const bout = await b.valeur({ ...sample, id: 'sample.fin' });
    expect(bout).toBeLessThan(100);
    expect(bout).toBeGreaterThan(debut);
    // LOOP : il tourne, et FROM s'allume.
    await b.glisser('réglage sample.boucle@0', 40);
    expect(await b.valeur({ ...sample, id: 'sample.boucle' })).toBeGreaterThanOrEqual(2);
    await photo(b, 'coupes-boucle');
    expect(await b.petites(/^touche/)).toEqual([]);
    // Ce qu'on a coupé arrive au moteur : le rendu n'est plus le même, et reste du son.
    const avant = await rendre(tel, join(b.dossier, 'tel.wav'), 1);
    const apres = await rendre(await projetDe(b), join(b.dossier, 'coupe.wav'), 1);
    expect([avant, apres].every((x) => x.every(Number.isFinite) && crete(x) > 0.01 && crete(x) < 1)).toBe(true);
    expect(apres).not.toEqual(avant);
    for (let k = 0; k < 3; k++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(pris);
    expect(plaintes(b)).toEqual([]);
  });

  it('ALLURE (S712) : /2, X2, START, et FIT quand le tempo a changé ; la boucle suit, d’un « défaire » chaque fois', async () => {
    const depart = projetNu(regle(255, 'morceau.tempo', 120));
    const b = await ouvrirLesBras('fichiers-allure', IPHONES.petit, { projet: depart, fichiers: SONS });
    const neuf = await morceau(b);
    await ouvrir(b, 4);
    await b.toucher('rayon boucle');
    await prendre(b, 0);
    await b.attendre('la boucle est là', `${A}.projet.pistes[${A}.piste]?.futs.length === 8`);
    await b.toucher('fini');
    const t = await b.page<number>(`${A}.piste`);
    const origine = `${A}.projet.pistes[${t}].son.origine`;
    const longueur = (): Promise<number> => b.valeur({ tranche: t, rang: 0, id: 'motif.longueur' });
    expect(await longueur()).toBe(32);
    await photo(b, 'allure');
    expect(await b.petites()).toEqual([]);
    expect(await b.hors()).toEqual([]);
    expect((await b.cibles()).some((q) => q.nom === 'FIT')).toBe(false);
    await b.toucher('/2');
    await b.attendre('deux fois moins vite', `${origine}.endsWith('//16+0')`);
    expect(await longueur()).toBe(64);
    await b.toucher('X2');
    await b.attendre('revenue', `${origine}.endsWith('//8+0')`);
    await b.toucher('X2');
    await b.attendre('deux fois plus vite', `${origine}.endsWith('//4+0')`);
    expect(await longueur()).toBe(16);
    await b.toucher('partir plus tard');
    await b.attendre('une double croche plus tard', `${origine}.endsWith('//4+1')`);
    // Le moteur : la même boucle, deux fois plus vite, une attaque à chaque croche de 120, et chacune à sa force.
    const x = await rendre(await projetDe(b), join(b.dossier, 'vite.wav'), 2);
    const seuil = crete(x) * 0.35;
    const croche = (48_000 * 30) / 120;
    const attaques: number[] = [];
    for (let i = 0; i < x.length / 2; i++)
      if (Math.abs(x[2 * i] ?? 0) > seuil && (attaques.length === 0 || i - (attaques.at(-1) ?? 0) > croche * 0.6))
        attaques.push(i);
    expect(attaques.length).toBe(16);
    for (const [k, a] of attaques.entries()) {
      expect(Math.abs(a - (attaques[0] ?? 0) - k * croche) / 48).toBeLessThan(12);
      expect(crete(x.subarray(2 * a, 2 * (a + 480)))).toBeGreaterThan(crete(x) * 0.8);
    }
    // Le tempo change : FIT paraît, et la remet au sien.
    const octets = `${A}.projet.pistes[${t}].futs[0].echantillon.octets.length`;
    const avant = await b.page<number>(octets);
    await b.page(`${A}.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, 100)`);
    await b.toucher('FIT');
    await b.attendre('à 100', `${octets} > ${avant} * 1.15`);
    await b.image();
    expect((await b.cibles()).some((q) => q.nom === 'FIT')).toBe(false);
    await photo(b, 'allure-vite');
    expect(await b.petites()).toEqual([]);
    for (let k = 0; k < 7; k++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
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
