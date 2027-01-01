// CAPTURE sur le Mac, sans écran : ce qu'on a joué sans REC s'écrit dans la variation qu'on entendait, comme REC l'aurait
// écrit, et rien que le dernier tour.
import { describe, expect, it } from 'vitest';

import { reprise } from '../../src/interface/bureau/rec/reprendre';
import type { NotePrise } from '../../src/interface/etat/capture';
import { appliquer, importerProjet, rangDeFrappe, type Operation, type Projet } from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const [MELODIE, KIT] = [3, 4];
const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, o).projet);
const longueur = (tranche: number, n: number): Operation => ({ op: 'regler', adresse: { tranche, rang: 0, id: 'motif.longueur' }, valeur: n }); // prettier-ignore
const vider = (p: Projet, tranche: number): Projet =>
  faire(p, { op: 'poser_pas', tranche, rang: 0, pas: Array.from({ length: 128 }, () => ({ reglages: {}, verrous: {} })) }); // prettier-ignore
const NU = vider(importerProjet(DEMO, DEMO_SDS), MELODIE);
const note = (tranche: number, n: number, debut: number, fin: number | null = debut + 1): NotePrise => ({
  tranche,
  note: n,
  velocite: 90,
  debut,
  fin,
});
const ICI = { variation: 0, ici: 0, libre: null };
const actifs = (p: Projet): number[] => (p.pistes[MELODIE]?.pas ?? []).flatMap((x, i) => ((x.reglages['pas.actif'] ?? 0) === 1 ? [i] : [])); // prettier-ignore

describe('une mélodie', () => {
  const p = faire(NU, longueur(MELODIE, 16));
  it('tombe au pas le plus proche, dans la variation qu’on entend', () => {
    const notes = [note(MELODIE, 60, 32.2), note(MELODIE, 64, 35.9, 38.1)];
    expect(actifs(faire(p, reprise(p, MELODIE, notes, ICI)))).toEqual([0, 4]);
    const c = faire(p, reprise(p, MELODIE, notes, { ...ICI, variation: 2 }));
    expect(actifs(c)).toEqual([32, 36]);
    expect(c.pistes[MELODIE]?.pas[36]?.reglages['pas.duree']).toBe(2);
  });
  it('ne garde que le dernier tour, et d’un pas la plus haute', () => {
    const notes = [note(MELODIE, 70, 1), note(MELODIE, 60, 17), note(MELODIE, 67, 17.1), note(MELODIE, 62, 20)];
    const q = faire(p, reprise(p, MELODIE, notes, ICI));
    expect(actifs(q)).toEqual([1, 4]);
    const plus = Number(p.pistes[MELODIE]?.motif['motif.octave'] ?? 0);
    expect(Number(q.pistes[MELODIE]?.pas[1]?.reglages['pas.note']) + 12 * plus).toBe(67);
  });
  it('sur huit mesures, la cinquième s’écrit en cinquième', () => {
    const long = faire(NU, longueur(MELODIE, 128));
    expect(actifs(faire(long, reprise(long, MELODIE, [note(MELODIE, 60, 68)], ICI)))).toEqual([68]);
  });
  it('FREE, chacune garde son retard ; au pas, non', () => {
    const ecart = (libre: number | null): unknown =>
      faire(p, reprise(p, MELODIE, [note(MELODIE, 60, 4.25)], { ...ICI, libre })).pistes[MELODIE]?.pas[4]?.reglages['pas.decalage']; // prettier-ignore
    expect([ecart(null), ecart(120)]).toEqual([undefined, 31]);
  });
  it('une note qui tient encore va jusqu’où l’on en est ; sans note, rien', () => {
    const q = faire(p, reprise(p, MELODIE, [note(MELODIE, 60, 2, null)], { ...ICI, ici: 7 }));
    expect(q.pistes[MELODIE]?.pas[2]?.reglages['pas.duree']).toBe(5);
    expect(reprise(p, MELODIE, [], ICI)).toBe(null);
    expect(reprise(p, MELODIE, [note(KIT, 0, 2)], ICI)).toBe(null);
  });
});

it('un kit : chaque coup sur son fût, jusque dans la seconde moitié', () => {
  const p = faire(importerProjet(DEMO, DEMO_SDS), longueur(KIT, 128));
  const o = reprise(p, KIT, [note(KIT, 2, 3), note(KIT, 5, 3), note(KIT, 2, 70)], ICI);
  const rangs = o?.op === 'ensemble' ? o.operations.map((x) => (x.op === 'poser_pas' ? x.rang : -1)) : [];
  expect(rangs).toEqual([rangDeFrappe(2, 3), rangDeFrappe(5, 3), rangDeFrappe(2, 70)]);
});
