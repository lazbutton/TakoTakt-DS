// L'import d'un projet de la DS, d'après IMPORT.md.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { DEMO_7, DEMO_SDS_7 } from '../../essais/unitaires/demo';
import { coder } from '../gen/protocole';
import { ecrire, reglage, type IdReglage } from '../gen/registre';
import { importALaMain, importe, lireVecteur, SDS, VECTEURS, vecteurs } from './essais/exemples';
import { FauxMoteur } from './essais/faux_moteur';
import {
  aLaConsole,
  allumerLeContinu,
  avecLesMacrosDOffice,
  compiler,
  ecrireProjet,
  ErreurProjet,
  importerProjet,
  lireProjet,
  patchDs,
  valeurDe,
  vientDeLaDs,
  type Json,
} from './index';

describe('l’import écrit à la main', () => {
  const p = importe();
  const v = (tranche: number, rang: number, id: IdReglage): number => valeurDe(p, { tranche, rang, id });
  const dit = (tranche: number, rang: number, id: IdReglage): string => ecrire(reglage(id), v(tranche, rang, id)).texte;

  it('devient un projet valide', () => {
    expect(vientDeLaDs(p)).toBe(true);
    expect(lireProjet(ecrireProjet(p))).toEqual(p);
    new FauxMoteur('fil gardé').recevoir(compiler(p));
  });

  it('garde le morceau', () => {
    expect(p.nom).toBe('À la main');
    expect([v(255, 0, 'morceau.tempo'), v(255, 0, 'morceau.swing')]).toEqual([124, 57]);
    expect([dit(255, 0, 'morceau.tonique'), dit(255, 0, 'morceau.mode')]).toEqual(['B', 'Harm. min.']);
    expect([dit(255, 0, 'morceau.horloge'), dit(255, 0, 'morceau.depart')]).toEqual(['EXT', 'Cycle end']);
    expect([0, 1, 2].map((i) => dit(255, i, 'accord.fondamentale') + dit(255, i, 'accord.qualite'))).toEqual([
      'Bmaj7',
      'Bm7',
      'D5',
    ]);
    // L'octave 3 de la DS est celle de C3 = 60.
    expect([0, 1, 2].map((i) => v(255, i, 'accord.octave'))).toEqual([0, -1, 3]);
    expect([0, 1, 2].map((i) => v(255, i, 'accord.duree'))).toEqual([8, 4, 16]);
  });

  it('garde les scènes, bit par bit', () => {
    const joue = (rang: number): number[] =>
      (['accords', 'basse', 'arpege', 'melodie', 'batterie', 'fut1', 'fut2', 'fut3', 'fut4'] as const).map((c) =>
        v(255, rang, `scene.${c}`),
      );
    expect(p.morceau.scenes.slice(0, 2).map((s) => s.nom)).toEqual(['Intro', 'Refrain']);
    expect(joue(0)).toEqual([1, 0, 1, 1, 1, 1, 0, 1, 1]);
    expect(joue(1)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
  });

  it('garde les pistes : leur motif, leurs pas, leurs coupures', () => {
    // Deux impulsions sur vingt-quatre, à 124 à la noire.
    expect(v(0, 0, 'motif.egrenage')).toBeCloseTo((2 * 60_000) / (124 * 24), 9);
    expect([0, 1, 2, 3].map((t) => dit(t, 0, 'motif.sens'))).toEqual(['Chord', 'As played', 'Up-down', 'As played']);
    expect([0, 1, 2, 3].map((t) => v(t, 0, 'motif.suit'))).toEqual([1, 1, 1, 0]);
    expect([0, 1, 2, 3].map((t) => v(t, 0, 'motif.longueur'))).toEqual([16, 8, 16, 32]);
    expect([0, 1, 2, 3].map((t) => v(t, 0, 'motif.octave'))).toEqual([0, -1, 1, 0]);
    expect([v(2, 0, 'motif.octaves'), v(3, 0, 'tranche.muet'), v(0, 0, 'tranche.muet')]).toEqual([3, 1, 0]);
    expect([v(1, 5, 'pas.degre'), dit(1, 5, 'pas.degre')]).toEqual([5, 'b5']);
    expect([v(3, 5, 'pas.actif'), v(3, 5, 'pas.note'), v(3, 5, 'pas.velocite'), v(3, 5, 'pas.duree')]).toEqual([
      1, 65, 95, 2,
    ]);
    expect(v(0, 4, 'pas.chance')).toBe(50);
  });

  it('garde la batterie, et laisse les cinq autres fûts muets de tout pas', () => {
    expect([0, 4, 5].map((i) => v(4, i, 'frappe.actif'))).toEqual([1, 1, 0]);
    expect([64, 72, 128, 130].map((i) => v(4, i, 'frappe.actif'))).toEqual([1, 1, 1, 1]);
    expect([0, 1, 2].map((f) => v(4, f, 'fut.modele'))).toEqual([0, 1, 3]);
    expect([0, 1, 2].map((f) => v(4, f, 'fut_jeu.muet'))).toEqual([0, 0, 1]);
    expect([v(4, 1, 'fut.ds_accord'), v(4, 1, 'fut.ds_declin'), v(4, 1, 'fut.ds_timbre'), v(4, 1, 'fut.ds_volume')]).toEqual([70, 30, 90, 80]); // prettier-ignore
    expect([0, 1, 2, 3, 7].map((f) => v(4, f, 'fut.note'))).toEqual([36, 38, 42, 46, 51]);
    expect(p.pistes[4]?.futs[5]?.frappes.every((x) => Object.keys(x.reglages).length === 0)).toBe(true);
  });

  it('garde les sons de la DS tels quels, et le .sds', () => {
    const pistes = importALaMain().pistes as readonly { patch: number[] }[];
    for (let t = 0; t < 4; t++) expect(patchDs(p, t)).toEqual(pistes[t]?.patch);
    expect(patchDs(p, 4)).toBeNull();
    expect(p.pistes.map((x) => x.son.nom)).toEqual(['Flûte', '', 'Chœur', '', '']);
    expect(p.pistes[4]?.ds).toMatchObject({ modele: [0, 1, 3], echo: [0, 30, 0], volume: 110, envoi: 12 });
    expect([0, 1, 2, 3, 4].map((t) => v(t, 0, 'piste.cote'))).toEqual([1, 1, 1, 1, 1]);
    // C'est sa valeur par défaut : le fichier ne la dit pas.
    expect(p.pistes.map((x) => x.reglages)).toEqual([{}, {}, {}, {}, {}]);
    expect(p.origine).toMatchObject({ ds: 'a_la_main.sds', autres: { version: 6, echo_temps: 6, solo: 0 } });
    expect(compiler(p)[1]).toEqual({ type: 'ds_projet', sds: SDS });
  });
});

describe('le champ « atelier » (S14)', () => {
  it('se pose par-dessus, dans la forme d’un projet', () => {
    const atelier: Json = {
      pistes: [
        {
          reglages: { 'piste.cote': 0 },
          son: { reglages: { 'filtre1.coupure': 3300 }, fils: [{ source: 'lfo1', cible: 'filtre1.coupure' }] },
          tranche: { 'tranche.envoi_echo': 24 },
        },
        {},
        {},
        {},
        { futs: [null, { reglages: { 'fut_couleur.echo': 23 } }] },
      ],
      retours: [{ effets: [{ sorte: 'echo', reglages: { 'echo.synchro': 1 } }] }],
    };
    const p = importerProjet({ ...importALaMain(), atelier }, SDS);
    const v = (tranche: number, rang: number, id: IdReglage): number => valeurDe(p, { tranche, rang, id });
    expect([v(0, 0, 'piste.cote'), v(1, 0, 'piste.cote')]).toEqual([0, 1]);
    expect([v(0, 0, 'filtre1.coupure'), v(0, 0, 'tranche.envoi_echo'), v(4, 1, 'fut_couleur.echo')]).toEqual([3300, 24, 23]); // prettier-ignore
    expect(p.pistes[0]?.son.nom).toBe('Flûte');
    expect(v(4, 1, 'fut.ds_accord')).toBe(70);
    expect(p.retours[0]?.effets[0]?.sorte).toBe('echo');
    expect(lireProjet(ecrireProjet(p))).toEqual(p);
  });

  it('s’il est abîmé, l’import le dit', () => {
    expect(() => importerProjet({ ...importALaMain(), atelier: { pistes: [{ son: 3 }] } }, SDS)).toThrow(ErreurProjet);
  });
});

describe('« DS original » d’un morceau tout juste repris', () => {
  // Deux empreintes de ce que donnait l'import d'avant S217, ses cinq pistes à la console, relevées avec son code avant
  // qu'il change : les octets que reçoit le moteur, puis le fichier, aux noms des pistes près. Ces noms-là sont ceux de
  // leur sorte : ils suivent la langue de l'écran (en anglais depuis S201), et le moteur ne les reçoit pas.
  const cas: [string, unknown, Uint8Array, string, string][] = [
    [
      'la démo',
      DEMO_7,
      DEMO_SDS_7,
      '5093fe27966153fe1be070a7f57f08a6fbd67a789b421e522c00eab273e49c01',
      'e7b94af146e0609006919a8377384a8645519d841a8311dd8110b1f6a15ec73d',
    ],
    [
      'l’import écrit à la main',
      importALaMain(),
      SDS,
      '09fd9f190d615325120c2118f9d5062729bcf56a0caa2e3520e1558cdb186d3a',
      '5f931e35350e6a15ed7d73909e6a6d4b67720407d1584a0565775c6262419f5f',
    ],
  ];
  const empreinte = (x: string | Uint8Array): string => createHash('sha256').update(x).digest('hex');
  it.each(cas)(
    'est, octet pour octet, celui que l’import donnait à la console : %s',
    (_, vidage, sds, moteur, ecrit) => {
      const p = importerProjet(vidage, sds);
      const d = aLaConsole(p);
      expect(empreinte(Buffer.concat(compiler(d).map((m) => coder(m))))).toBe(moteur);
      expect(empreinte(ecrireProjet({ ...d, pistes: d.pistes.map((x) => ({ ...x, nom: '' })) }))).toBe(ecrit);
      // Ouvert par l'app, le coupe-continu allumé et ses macros posées : le moteur en reçoit les mêmes messages.
      const q = avecLesMacrosDOffice(allumerLeContinu(p));
      expect(aLaConsole(q)).toEqual(avecLesMacrosDOffice(aLaConsole(p)));
      expect(compiler(aLaConsole(q))).toEqual(compiler(avecLesMacrosDOffice(aLaConsole(p))));
    },
  );
});

describe('un import refusé', () => {
  const bon = importALaMain();
  const cas: [string, unknown, Uint8Array, string][] = [
    ['pas du JSON', '{"format": "takot', SDS, 'can’t be read'],
    ['un autre JSON', { format: 'autre' }, SDS, 'not the import'],
    ['rien', null, SDS, 'object'],
    ['un fichier qui n’est pas un .sds', bon, new Uint8Array([1, 2, 3, 4]), 'not a DS song'],
    ['un champ qui manque', { ...bon, tempo: undefined }, SDS, 'tempo'],
    ['un tempo en texte', { ...bon, tempo: '124' }, SDS, 'tempo'],
    ['moins d’accords que dit', { ...bon, nb_accords: 9 }, SDS, 'accords'],
    ['un son trop court', { ...bon, pistes: (bon.pistes as object[]).map((p) => ({ ...p, patch: [3, 1] })) }, SDS, 'pistes[0].patch'], // prettier-ignore
  ];
  it.each(cas)('%s', (_, vidage, sds, dit) => {
    let e: unknown;
    try {
      importerProjet(vidage, sds);
    } catch (x) {
      e = x;
    }
    expect(e).toBeInstanceOf(ErreurProjet);
    expect(e).toMatchObject({ code: 'import' });
    expect((e as ErreurProjet).message).toContain(dit);
  });
});

// Les vrais vidages du moteur (S01 les écrit) : lus dès qu'ils sont là, avec le nôtre pour que la liste existe.
describe('chaque vidage de vecteurs/', () => {
  const fichiers = [...vecteurs('import', '.json').map((f) => `import/${f}`), 'projets/import_a_la_main.json'];
  it.each(fichiers)('%s devient un projet valide', (f) => {
    const p = importerProjet(lireVecteur(f), SDS);
    expect(lireProjet(ecrireProjet(p))).toEqual(p);
    new FauxMoteur('fil remis à zéro').recevoir(compiler(p));
  });
});

it('les progressions de la DS sont les premières suites, à leurs lettres (S841)', () => {
  const sds = new Uint8Array(readFileSync(join(VECTEURS, 'import', 'progressions.sds')));
  const p = importerProjet(lireVecteur('import/progressions.json'), sds);
  const v = (id: IdReglage, rang = 0): number => valeurDe(p, { tranche: 255, rang, id });
  expect([0, 1, 2, 3].map((k) => v('scene.suite', k))).toEqual([0, 7, 1, 1]);
  expect([v('morceau.nb_accords'), v('morceau.nb_accords_b'), v('morceau.nb_accords_c'), v('morceau.nb_accords_h')]).toEqual([2, 2, 3, 16]); // prettier-ignore
  // Le second accord de B : (5 + 1) % 12, une octave au-dessus du premier.
  expect([v('accord.fondamentale', 17), v('accord.octave', 16), v('accord.octave', 17)]).toEqual([6, -1, 0]);
  // D n'est pas écrite : elle ne l'est pas ici non plus.
  expect(p.morceau.accords.slice(48, 64).every((a) => Object.keys(a).length === 0)).toBe(true);
  expect(p.ecran).toEqual({ 'compose.section': 1 });
  expect(compiler(lireProjet(ecrireProjet(p)))).toEqual(compiler(p));
});
