// La reprise d'un morceau de la DS (mac/PLAN-SIMPLE.md, S217), avec le vrai moteur. Hors ligne : la démo telle que
// l'app l'ouvre, à l'Atelier, contre la console, piste par piste ; « DS original », à l'octet près ce que rendait un
// import d'avant. Dans l'app : reprendre, lire, cocher et décocher en jouant, exporter, enregistrer.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/simple-reprise
//
// Les écarts, piste par piste : mac/build/simple-reprise.txt.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, describe, expect, it } from 'vitest';

import { CADRE } from '../../src/interface/textes/cadre';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { REPRISE } from '../../src/interface/textes/simple-reprise';
import { aLaConsole, ecrireProjet, lesPistes, valeurDe, type Projet } from '../../src/modele';
import { auDepartDeCompo, ouvrirCompo, type Compo } from './compo';
import { MOTEUR } from './lancer';
import { auMorceauDe, BUILD, enTrames, importer, laDemo, laDemoReprise, projetFait, s, toutFermer } from './parcours';

const DOSSIER = join(BUILD, `simple-reprise-hors-ligne-${process.pid}`);
const O = REPRISE.original;
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));
afterEach(toutFermer);

function rendre(nom: string, projet: Projet, ...options: string[]): string {
  mkdirSync(DOSSIER, { recursive: true });
  const ou = join(DOSSIER, nom);
  const r = spawnSync(MOTEUR, ['--rendre', '-', ou, '--messages', ...options], {
    input: enTrames(projet),
    encoding: 'utf8',
  });
  expect(r.stderr).toBe('');
  return ou;
}
/** Un WAV en 32 bits flottants, deux voies entrelacées. */
function lire(fichier: string): Float32Array {
  const b = readFileSync(fichier);
  let o = 12;
  while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  return new Float32Array(new Uint8Array(b.subarray(o + 8, o + 8 + b.readUInt32LE(o + 4))).buffer);
}
const enDb = (e: number): number => 10 * Math.log10(e + 1e-20);
function niveau(son: Float32Array, de: number, a: number): number {
  let e = 0;
  for (let i = 2 * de; i < 2 * a; i++) e += (son[i] ?? 0) ** 2;
  return enDb(e / (2 * (a - de)));
}

/** L'énergie de chaque octave, de 63 Hz à 8 kHz : un passe-bande (celui du « RBJ cookbook ») centré sur chacune. */
const OCTAVES = [63, 125, 250, 500, 1000, 2000, 4000, 8000] as const;
function octave(son: Float32Array, hz: number): number {
  const w = (2 * Math.PI * hz) / 48_000;
  const alpha = Math.sin(w) / (2 * Math.SQRT2);
  const [b0, a1, a2] = [alpha / (1 + alpha), (-2 * Math.cos(w)) / (1 + alpha), (1 - alpha) / (1 + alpha)];
  let [x1, x2, y1, y2, e] = [0, 0, 0, 0, 0];
  for (let i = 0; i < son.length; i += 2) {
    const x = ((son[i] ?? 0) + (son[i + 1] ?? 0)) / 2;
    const y = b0 * (x - x2) - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    e += y * y;
  }
  return enDb(e / (son.length / 2));
}

describe('hors ligne, sur la démo de la DS', () => {
  it('reprise, elle sonne à l’Atelier comme à la console, piste par piste', () => {
    const [ds, atelier] = [laDemo(), laDemoReprise()].map((p, i) =>
      rendre(i === 0 ? 'console' : 'atelier', p, '--pistes', '--format', '32'),
    ) as [string, string];
    const temps = Math.floor((48_000 * 60) / 124);
    const releve = ['piste | tout le morceau (dB) | pire temps (dB) | pire octave (dB, Hz)'];
    // Les cinq pistes et l'écho, par leur numéro : leur nom est au moteur.
    const fichiers = readdirSync(ds)
      .filter((f) => /^[1-6] .*\.wav$/.test(f))
      .sort();
    expect(fichiers).toHaveLength(6);
    for (const fichier of fichiers) {
      const piste = fichier.replace('.wav', '');
      const [a, b] = [lire(join(ds, fichier)), lire(join(atelier, fichier))];
      const combien = Math.floor(Math.min(a.length, b.length) / 2 / temps);
      const tout = niveau(b, 0, combien * temps) - niveau(a, 0, combien * temps);
      let pire = 0;
      for (let k = 0; k < combien; k++) {
        const la = niveau(a, k * temps, (k + 1) * temps);
        // Une queue qui s'éteint sous −60 dB ne compte pas.
        const e = niveau(b, k * temps, (k + 1) * temps) - la;
        if (la > -60 && Math.abs(e) > Math.abs(pire)) pire = e;
      }
      // Une octave à plus de 40 dB sous la plus forte de la piste ne compte pas.
      const forces = OCTAVES.map((hz) => octave(a, hz));
      const parOctave = OCTAVES.flatMap((hz, i) =>
        (forces[i] ?? -200) < Math.max(...forces) - 40 ? [] : [{ hz, e: octave(b, hz) - (forces[i] ?? 0) }],
      );
      const pireOctave = parOctave.reduce((x, y) => (Math.abs(y.e) > Math.abs(x.e) ? y : x));
      releve.push(`${piste} | ${tout.toFixed(2)} | ${pire.toFixed(2)} | ${pireOctave.e.toFixed(2)} à ${pireOctave.hz}`);
      expect(niveau(b, 0, combien * temps), piste).toBeGreaterThan(-60);
      expect(Math.abs(tout), piste).toBeLessThan(0.6);
      expect(Math.abs(pire), piste).toBeLessThan(2);
    }
    writeFileSync(join(BUILD, '..', 'simple-reprise.txt'), `${releve.join('\n')}\n`);
  });

  it('« DS original » rend, octet pour octet, ce que rendait un import d’avant', () => {
    const avant = readFileSync(rendre('avant.wav', laDemo()));
    expect(readFileSync(rendre('original.wav', aLaConsole(laDemoReprise()))).equals(avant)).toBe(true);
    expect(readFileSync(rendre('reprise.wav', laDemoReprise())).equals(avant)).toBe(false);
  });
});

const MARQUE = `document.querySelector('header .projet .ds')`;
const ouvrirLeMenu = async (c: Compo, titre: string): Promise<string[]> => {
  await c.toucher(CADRE.barre.projet(titre));
  await c.attendre('le menu', `document.querySelector('[popover] [role=option]') !== null`);
  return c.app.page(`[...document.querySelectorAll('[popover] [role=option]')].map((o) => o.innerText.trim())`);
};
const cocher = async (c: Compo, titre: string, oui: boolean): Promise<void> => {
  expect(await ouvrirLeMenu(c, titre)).toContain(O.nom);
  await c.option(O.nom);
  await c.attendre(oui ? 'la marque' : 'plus de marque', `(${MARQUE} !== null) === ${oui}`);
  await c.attendre('l’annonce', `document.body.innerText.includes(${s(oui ? O.allume : O.eteint)})`);
};
/** Exporte le morceau en WAV par la feuille, et rend ses octets. */
async function exporter(c: Compo, nom: string): Promise<Buffer> {
  const wav = join(c.dossier, `${nom}.wav`);
  const bouton = (dit: string): string =>
    `[...document.querySelectorAll('[data-feuille] button')].find((b) => b.innerText.trim() === ${s(dit)})`;
  await c.app.demander({ faire: 'dialogues', chemins: [wav] });
  await c.toucher(CADRE.barre.exporter);
  await c.attendre('où', `(document.querySelector('[data-chemin]')?.innerText ?? '') !== ''`);
  await c.app.page(`${bouton(EXPORTER.changer)}.click()`);
  await c.attendre('le fichier choisi', `document.querySelector('[data-chemin]').title === ${s(wav)}`);
  await c.app.page(`${bouton(EXPORTER.exporter)}.click()`);
  await c.attendre('l’export', `document.body.innerText.includes(${s(CADRE.annonces.exporte(`${nom}.wav`))})`);
  if ((await c.ou()).feuille !== null) await c.touche('Escape');
  await c.feuille(null);
  return readFileSync(wav);
}

describe('dans l’app, avec le vrai moteur', () => {
  it('reprise, la démo sonne à l’Atelier ; « DS original » passe à la console en jouant, et revient sans note pendue', async () => {
    const c = await auDepartDeCompo('reprise');
    await importer(c);
    const pistes = [0, 1, 2, 3, 4];
    await c.lire();
    for (const t of pistes) await c.sonne(t, 40);
    const avant = await c.enregistrer('Reprise');
    expect(pistes.map((t) => valeurDe(avant.projet, { tranche: t, rang: 0, id: 'piste.cote' }))).toEqual([1, 1, 1, 1, 1]); // prettier-ignore
    for (const { piste } of lesPistes(avant.projet)) expect(piste.son.macros.map((m) => m.nom)).not.toContain('');

    await cocher(c, 'Reprise', true);
    await c.photo('original');
    for (const t of pistes) await c.entendre(t, true);
    await cocher(c, 'Reprise', false);
    for (const t of pistes) await c.entendre(t, true);
    // Dix allers et retours pendant que ça joue, puis l'arrêt : tout se tait, l'écho aussi.
    for (let i = 0; i < 5; i++) {
      await cocher(c, 'Reprise', true);
      await cocher(c, 'Reprise', false);
    }
    await c.arreter();
    for (const t of [...pistes, 5]) await c.tait(t, 10);
    // Et coché, à la console : rien ne pend non plus.
    await c.lire();
    await cocher(c, 'Reprise', true);
    await c.releves(10);
    await c.arreter();
    for (const t of [...pistes, 5]) await c.tait(t, 10);
    // Rien ne s'est écrit : ni au fichier, ni dans l'annulation.
    expect(await c.app.page(`window.elements(${s(CADRE.barre.annuler)})[0].disabled`)).toBe(true);
    expect((await c.enregistrer('Reprise')).texte).toBe(avant.texte);
    await c.sansReproche();
  });

  it('l’export suit : coché, celui de la console, octet pour octet ; décoché, celui de l’Atelier', async () => {
    // Une scène de quatre mesures : l'Atelier rend le morceau entier en une minute. (Le morceau entier, à la console :
    // atelier.test.ts.)
    const court = projetFait(laDemoReprise(), [auMorceauDe('morceau.nb_scenes', 1), auMorceauDe('scene.cycle', 4)]);
    const c = await ouvrirCompo('reprise-export', undefined, { projet: court });
    const { projet } = await c.enregistrer('Export');
    await cocher(c, 'Export', true);
    // Coché, il l'est dans la liste aussi.
    await ouvrirLeMenu(c, 'Export');
    expect(await c.app.page(`document.querySelector('[popover] [aria-selected=true]')?.innerText.trim()`)).toBe(O.nom);
    await c.photo('menu');
    await c.touche('Escape', {}, '[popover] [aria-selected=true]');
    expect(
      (await exporter(c, 'console')).equals(readFileSync(rendre('export-ds.wav', aLaConsole(projet), '--deroule'))),
    ).toBe(true);
    await cocher(c, 'Export', false);
    expect((await exporter(c, 'atelier')).equals(readFileSync(rendre('export.wav', projet, '--deroule')))).toBe(true);
    await c.sansReproche();
  });

  it('un morceau repris avant S217 reste à la console : rien ne lui est proposé, et il se réécrit tel quel', async () => {
    const c = await ouvrirCompo('reprise-avant', undefined, { projet: laDemo() });
    expect(await ouvrirLeMenu(c, 'Départ')).not.toContain(O.nom);
    await c.touche('Escape', {}, '[popover] [role=option]');
    const un = await c.enregistrer('Un');
    expect(ecrireProjet({ ...un.projet, ecran: {} })).toBe(ecrireProjet(laDemo()));
    await c.ouvrir(un.chemin);
    await c.lire();
    await c.sonne(4, 20);
    expect((await c.enregistrer('Deux')).texte).toBe(un.texte);
    await c.sansReproche();
  });

  it('un morceau neuf n’a pas « DS original »', async () => {
    const c = await ouvrirCompo('reprise-neuf', undefined, { projet: null });
    expect(await ouvrirLeMenu(c, CADRE.sansTitre)).not.toContain(O.nom);
  });
});
