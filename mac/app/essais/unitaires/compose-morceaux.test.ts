// Les morceaux en fiches et l'export qui s'annonce (S811) : les lois sans écran, puis le poids annoncé contre les fichiers
// que le moteur écrit, sur des morceaux fabriqués. À l'écran : essais/app/compose-morceaux.test.ts.
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { octets, poidsDit, queueDUnEffet, queues, tempsDit } from '../../src/interface/bureau/feuilles/export/loi';
import { convient, duree, forme, ranger, type ATrier } from '../../src/interface/bureau/feuilles/songs/loi';
import { MESURES_DE_LA_BOUCLE } from '../../src/interface/feuilles/exporter/plan';
import type { IdReglage } from '../../src/gen/registre';
import { appliquer, auMorceau, lesSections, secondes, type Effet, type Operation, type Projet } from '../../src/modele';
import { MOTEUR } from '../app/lancer';
import { enTrames, laDemoReprise } from '../app/parcours';

const regler = (p: Projet, tranche: number, id: IdReglage, valeur: number, rang = 0): Projet =>
  appliquer(p, { op: 'regler', adresse: { tranche, rang, id }, valeur }).projet;
const scene = (p: Projet, id: IdReglage, valeur: number, s = 0): Projet =>
  appliquer(p, { op: 'regler', adresse: auMorceau(id, s), valeur }).projet;
const faire = (p: Projet, op: Operation): Projet => appliquer(p, op).projet;

describe('les morceaux qu’on cherche et qu’on trie', () => {
  const liste: readonly (ATrier & { readonly rang: number })[] = [
    { rang: 0, nom: 'Été à Paris', quand: 100, tempo: 128, ton: 'F# MIN', secondes: 210 },
    { rang: 1, nom: 'Song 10', quand: 300, tempo: 90, ton: 'C MAJ', secondes: 100 },
    { rang: 2, nom: 'Song 2', quand: 200, tempo: 174, ton: 'A MIN', secondes: 61 },
    { rang: 3, nom: 'Pas lu', quand: Infinity },
  ];
  const rangs = (x: readonly { readonly rang: number }[]): number[] => x.map((q) => q.rang);

  it('récents : le morceau ouvert, puis le dernier ouvert ou changé', () =>
    expect(rangs(ranger(liste, 'recent'))).toEqual([3, 1, 2, 0]));
  it('par le nom, « Song 2 » avant « Song 10 »', () => expect(rangs(ranger(liste, 'nom'))).toEqual([0, 3, 2, 1]));
  it('par le tempo et par la durée, ce qu’on n’a pas lu à la fin', () => {
    expect(rangs(ranger(liste, 'tempo'))).toEqual([1, 0, 2, 3]);
    expect(rangs(ranger(liste, 'duree'))).toEqual([2, 1, 0, 3]);
  });
  it('se cherche sans accent ni casse, par le nom, le tempo ou la tonalité, tous les mots', () => {
    const trouves = (t: string): number[] => rangs(liste.filter((q) => convient(q, t)));
    expect(trouves('ete')).toEqual([0]);
    expect(trouves('SONG')).toEqual([1, 2]);
    expect(trouves('min 174')).toEqual([2]);
    expect(trouves('f#')).toEqual([0]);
    expect(trouves('90 bpm')).toEqual([1]);
    expect(trouves('song zzz')).toEqual([]);
  });
  it('dit les durées', () => expect([duree(7.7), duree(184), duree(3729)]).toEqual(['0:07', '3:04', '1:02:09']));
  it('dessine la forme : chaque section à sa part, aucune trop fine, la largeur entière', () => {
    const blocs = forme([8, 16, 1], 103, 2, 3);
    expect(blocs.map((b) => b.l)).toEqual([3 + (90 * 8) / 25, 3 + (90 * 16) / 25, 3 + 90 / 25]);
    const dernier = blocs[blocs.length - 1];
    expect((dernier?.x ?? 0) + (dernier?.l ?? 0)).toBeCloseTo(103);
    expect(forme([4], 40)).toEqual([{ x: 0, l: 40 }]);
  });
});

describe('ce que l’export annonce', () => {
  it('compte les secondes de chaque section à son tempo', () => {
    let p = laDemoReprise();
    p = scene(p, 'morceau.tempo', 120);
    p = scene(p, 'morceau.nb_scenes', 2);
    p = scene(p, 'scene.cycle', 4, 0);
    p = scene(p, 'scene.cycle', 8, 1);
    p = scene(p, 'scene.tempo', 60, 1);
    expect(lesSections(p).map((s) => [s.nom !== '', s.debut, s.mesures])).toEqual([[true, 0, 4], [true, 4, 8]]); // prettier-ignore
    expect(secondes(p, 0)).toBeCloseTo(8);
    expect(secondes(p, 1)).toBeCloseTo(32);
    expect(secondes(p)).toBeCloseTo(40);
    // Le moteur ne joue rien sous 40.
    expect(secondes(scene(p, 'scene.tempo', 20, 1), 1)).toBeCloseTo(48);
  });
  it('fait durer l’écho et la réverbe, jamais au-delà de 30 s', () => {
    const echo = (retour: number): Effet => ({ sorte: 'echo', reglages: { 'echo.retour': retour, 'echo.melange': 100 } }); // prettier-ignore
    expect(queueDUnEffet(echo(0), 124, 0.5)).toBeCloseTo((6 * 15) / 124);
    expect(queueDUnEffet(echo(60), 124, 0.5)).toBeGreaterThan(queueDUnEffet(echo(20), 124, 0.5));
    expect(queueDUnEffet(echo(100), 124, 0.5)).toBe(30);
    expect(queueDUnEffet(echo(60), 124, 0)).toBe(0);
  });
  it('dit le poids, le temps', () => {
    expect(octets(10, 48_000, 0)).toBe(44 + 480_000 * 6);
    expect(octets(10, 44_100, 2)).toBe(44 + 441_000 * 4);
    expect([poidsDit(840_000), poidsDit(2_880_044), poidsDit(34_400_000)]).toEqual(['840 KB', '2.9 MB', '34 MB']);
    expect([tempsDit(0.3), tempsDit(41.2), tempsDit(200)]).toEqual(['1 S', '41 S', '3 MIN']);
  });
});

// Le moteur écrit chaque morceau, et le poids annoncé doit tomber à 5 % près.
describe('le poids annoncé, contre le fichier écrit', () => {
  const DOSSIER = mkdtempSync(join(tmpdir(), 'compose-poids-'));
  afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));
  beforeEach(() => vi.useRealTimers());

  /** La démo sur quatre mesures, ses envois fermés : on n'en ouvre qu'un à la fois. */
  function base(): Projet {
    let p = laDemoReprise();
    for (let t = 0; t <= 4; t++) p = regler(regler(p, t, 'tranche.envoi_echo', 0), t, 'tranche.envoi_reverbe', 0);
    for (let k = 0; k < 8; k++) p = regler(regler(p, 4, 'fut_couleur.echo', 0, k), 4, 'fut_couleur.reverbe', 0, k);
    return scene(scene(p, 'morceau.nb_scenes', 1), 'scene.cycle', MESURES_DE_LA_BOUCLE);
  }
  const echo = (p: Projet, id: IdReglage, v: number): Projet => regler(p, 5, id, v);
  const auxEchos = (p: Projet): Projet => regler(p, 0, 'tranche.envoi_echo', 50);
  const reverbe = (ms: number): Projet =>
    faire(regler(base(), 0, 'tranche.envoi_reverbe', 50), {
      op: 'poser_effet',
      tranche: 6,
      emplacement: 0,
      effet: { sorte: 'reverbe', reglages: { 'reverbe.melange': 100, 'reverbe.duree': ms } },
    });
  const CAS: readonly (readonly [string, () => Projet])[] = [
    ['sans effet', base],
    ['écho à 20 %', () => echo(auxEchos(base()), 'echo.retour', 20)],
    ['écho à 60 %', () => echo(auxEchos(base()), 'echo.retour', 60)],
    ['écho libre de 500 ms', () => echo(echo(echo(auxEchos(base()), 'echo.synchro', 0), 'echo.temps', 500), 'echo.retour', 50)], // prettier-ignore
    ['réverbe de 1,8 s', () => reverbe(1800)],
    ['réverbe de 6 s', () => reverbe(6000)],
    ['la démo telle quelle', laDemoReprise],
  ];

  it.each(CAS)(
    '%s',
    async (nom, faireLe) => {
      const p = faireLe();
      const sortie = join(DOSSIER, `${CAS.findIndex(([n]) => n === nom)}.wav`);
      const fils = promisify(execFile)(MOTEUR, ['--rendre', '-', sortie, '--messages', '--deroule', '--format', '24', '--frequence', '48000'], { maxBuffer: 1 << 24 }); // prettier-ignore
      fils.child.stdin?.end(enTrames(p));
      await fils;
      const ecrit = statSync(sortie).size;
      const retours = [5, 6];
      const [queue = 0] = queues(p, 'morceau', [0, 1, 2, 3, 4], retours);
      const dit = octets(secondes(p) + queue, 48_000, 0);
      console.log(`${nom} : annoncé ${poidsDit(dit)}, écrit ${poidsDit(ecrit)}, écart ${((100 * (dit - ecrit)) / ecrit).toFixed(1)} % (queue ${queue.toFixed(2)} s)`); // prettier-ignore
      expect(Math.abs(dit - ecrit) / ecrit).toBeLessThan(0.05);
    },
    300_000,
  );
});
