// Attraper ce qui vient de passer (S511) : ce que le moteur en dit devient une boucle, et une boucle une piste, d'une seule
// opération.
import { describe, expect, it } from 'vitest';

import type { MsgAttrapee, MsgAttrapeeSon } from '../gen/protocole';
import { reglage, TRANCHE_MORCEAU, type IdReglage } from '../gen/registre';
import { importe, projetPlein } from './essais/exemples';
import {
  appliquer,
  attraper,
  aUnKit,
  BATTERIE,
  deBase64,
  ecrireProjet,
  ETATS_MAX,
  estUneBoucle,
  lireProjet,
  mesuresDeLaBoucle,
  poidsDesSamples,
  poidsDUneBoucle,
  pourquoiPasDeBoucle,
  projetNeuf,
  Rassemblee,
  SamplesTropLourds,
  sorteDe,
  trancheDeLaBoucle,
  valeurDe,
  versBase64,
  type Boucle,
  type Operation,
  type Projet,
} from './index';

const BASSE = 1;
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const octets = (n: number, v: number): Uint8Array => new Uint8Array(n).fill(v);
/** Une boucle dont chaque tranche dit laquelle elle est. */
const boucle = (mesures = 2, trames = 100): Boucle => ({
  mesures,
  mesure: 4,
  tempo: 120,
  frequence: 48_000,
  canaux: 2,
  gain: 4.5,
  tranches: Array.from({ length: 8 }, (_, k) => versBase64(octets(4 * trames, k + 1))),
});
const lue = (p: Projet, tranche: number, rang: number, id: IdReglage): number => valeurDe(p, { tranche, rang, id });
/** Les frappes que joue une piste : [fût, pas]. */
const joue = (p: Projet, tranche: number): (readonly [number, number])[] =>
  (p.pistes[tranche]?.futs ?? []).flatMap((f, k) =>
    f.frappes.flatMap((x, i) => (x.reglages['frappe.actif'] === 1 ? [[k, i] as const] : [])),
  );

describe('ce que le moteur en dit', () => {
  const dite: MsgAttrapee = {
    type: 'attrapee',
    jeton: 9,
    suite: 0,
    manque: 0,
    mesures: 2,
    tempo: 124,
    frequence: 48_000,
    canaux: 1,
    gain: 3.456789,
    trames: Array.from({ length: 8 }, () => 5),
  };
  const son = (tranche: number, o: Uint8Array, jeton = 9): MsgAttrapeeSon => ({
    type: 'attrapee_son',
    jeton,
    tranche,
    octets: o,
  });

  it('les morceaux se rassemblent dans l’ordre ; ceux d’une autre demande ne comptent pas', () => {
    const r = new Rassemblee(9);
    expect(r.prendre({ ...dite, jeton: 8, suite: 1 })).toBeNull();
    expect(r.prendre(dite)).toBeNull();
    expect(r.prendre({ type: 'attrapee_mesure', jeton: 8, mesure: 2 })).toBeNull();
    expect(r.prendre({ type: 'attrapee_mesure', jeton: 9, mesure: 13 })).toBeNull();
    for (let k = 0; k < 7; k++) expect(r.prendre(son(k, octets(10, k)))).toBeNull();
    expect(r.prendre(son(7, octets(10, 99), 8))).toBeNull();
    expect(r.prendre(son(7, octets(4, 70)))).toBeNull();
    const b = r.prendre(son(7, octets(6, 71)));
    if (b === null || 'pourquoi' in b) throw new Error('la boucle est entière');
    expect(b).toMatchObject({ mesures: 2, mesure: 13, tempo: 124, frequence: 48_000, canaux: 1, gain: 3.46 });
    expect(b.tranches.map((x) => deBase64(x).length)).toEqual([10, 10, 10, 10, 10, 10, 10, 10]);
    expect([...deBase64(b.tranches[7] ?? '')]).toEqual([70, 70, 70, 70, 71, 71, 71, 71, 71, 71]);
  });

  it('un refus se dit tout de suite, avec ce qui manque', () => {
    const refus = (suite: number, manque = 0): unknown =>
      new Rassemblee(9).prendre({ ...dite, suite, manque, trames: [] });
    expect(refus(1, 8)).toEqual({ pourquoi: 'arret', manque: 8 });
    expect(refus(2, 3.25)).toEqual({ pourquoi: 'tot', manque: 3.25 });
    expect(refus(3)).toEqual({ pourquoi: 'lent', manque: 0 });
  });
});

describe('une boucle devient une piste', () => {
  it('neuve : un kit de huit tranches, un pas par tranche, sur les variations A et B', () => {
    const p = projetNeuf('');
    const T = trancheDeLaBoucle(p) ?? -1;
    const { projet: q, inverse } = appliquer(p, attraper(p, boucle()));
    expect([T, q.places.at(-1), aUnKit(q, T), q.pistes[T]?.nom]).toEqual([8, 8, true, 'Loop']);
    expect(joue(q, T)).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k, 4 * k]));
    expect(q.pistes[T]?.futs.map((f) => deBase64(f.echantillon?.octets ?? '')[0])).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (let f = 0; f < 8; f++) {
      expect(lue(q, T, f, 'fut_echantillon.actif')).toBe(1);
      expect(lue(q, T, f, 'fut_echantillon.gain')).toBe(4.5);
      expect(lue(q, T, f, 'fut.groupe')).toBe(1);
      expect(q.pistes[T]?.futs[f]?.frappes[4 * f]?.reglages['frappe.velocite']).toBe(127);
    }
    expect([lue(q, T, 0, 'motif.longueur'), lue(q, T, 0, 'motif.depart')]).toEqual([32, 0]);
    expect([estUneBoucle(q, T), estUneBoucle(q, BATTERIE), mesuresDeLaBoucle(q, T)]).toEqual([true, false, 2]);
    // Rien d'autre n'a bougé, et un seul « défaire » rend le morceau d'avant.
    expect(q.pistes.slice(0, 5)).toEqual(p.pistes);
    expect(appliquer(q, inverse).projet).toEqual(p);
    expect(faire(q, attraper(q, boucle())).pistes[9]?.nom).toBe('Loop 2');
  });

  it('d’une mesure : un pas sur deux, sur la seule variation A', () => {
    const p = projetNeuf('');
    const q = faire(p, attraper(p, boucle(1)));
    expect(joue(q, 8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k, 2 * k]));
    expect([lue(q, 8, 0, 'motif.longueur'), mesuresDeLaBoucle(q, 8)]).toEqual([16, 1]);
  });

  it('à la place d’une piste, elle joue nue, et la piste retrouve son type d’un geste', () => {
    let p = importe();
    p = faire(
      p,
      { op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'tranche.pano' }, valeur: 40 },
      { op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'motif.swing' }, valeur: 60 },
      { op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'motif.depart' }, valeur: 2 },
      { op: 'regler', adresse: { tranche: TRANCHE_MORCEAU, rang: 1, id: 'scene.variation_basse' }, valeur: 4 },
    );
    const q = faire(p, attraper(p, boucle(), { tranche: BASSE }));
    const piste = q.pistes[BASSE];
    expect([q.places, piste?.nom, piste?.teinte]).toEqual([p.places, p.pistes[BASSE]?.nom, p.pistes[BASSE]?.teinte]);
    expect(piste?.effets.every((e) => e === null)).toBe(true);
    expect([piste?.tranche, piste?.motif]).toEqual([{}, { 'motif.longueur': 32 }]);
    expect(lue(q, TRANCHE_MORCEAU, 1, 'scene.variation_basse')).toBe(0);
    expect([joue(q, BASSE).length, estUneBoucle(q, BASSE)]).toEqual([8, true]);
    const r = faire(q, { op: 'changer_sorte', tranche: BASSE, sorte: 'basse' });
    expect([sorteDe(r, BASSE), r.pistes[BASSE]?.son]).toEqual(['basse', p.pistes[BASSE]?.son]);
  });

  it('sur la batterie, ses fûts jouent tous, quoi qu’en disaient les scènes ; ceux d’une boucle se remplacent', () => {
    const p = faire(projetNeuf(''), {
      op: 'regler',
      adresse: { tranche: TRANCHE_MORCEAU, rang: 0, id: 'scene.fut3' },
      valeur: 0,
    });
    const q = faire(p, attraper(p, boucle(), { tranche: BATTERIE }));
    expect(lue(q, TRANCHE_MORCEAU, 0, 'scene.fut3')).toBe(1);
    const r = faire(q, attraper(q, boucle(1, 50), { tranche: BATTERIE }));
    expect(poidsDesSamples(r)).toBe(8 * versBase64(octets(200, 1)).length);
    expect([joue(r, BATTERIE).length, mesuresDeLaBoucle(r, BATTERIE)]).toEqual([8, 1]);
  });

  it('elle s’enregistre et se rouvre telle quelle', () => {
    const p = importe();
    const q = faire(p, attraper(p, boucle()));
    const relu = lireProjet(ecrireProjet(q));
    expect(relu).toEqual(q);
    expect(estUneBoucle(relu, 8)).toBe(true);
  });
});

describe('est-ce possible ?', () => {
  it('pas quand les huit pistes sont prises, sauf à la place de l’une d’elles', () => {
    const p = projetPlein();
    const pleines = p.places.length === 8 ? p : faire(p, ...Array.from({ length: 8 - p.places.length }, (): Operation => ({ op: 'ajouter_piste', sorte: 'melodie' }))); // prettier-ignore
    expect(pourquoiPasDeBoucle(pleines, 1e6)).toBe('pistes');
    expect(() => appliquer(pleines, attraper(pleines, boucle()))).toThrow();
    expect(pourquoiPasDeBoucle(projetNeuf(''), 1e6, { tranche: 9 })).toBe('pistes');
    expect(pourquoiPasDeBoucle(projetNeuf(''), 1e6, { tranche: BASSE })).toBeNull();
  });

  it('pas quand le morceau pèserait trop ; ce qu’elle remplace ne compte plus', () => {
    const grosse = boucle(2, 24_048 * 5);
    const poids = grosse.tranches.reduce((n, x) => n + x.length, 0);
    expect(poids * 2).toBeGreaterThan(ETATS_MAX);
    const p = faire(projetNeuf(''), attraper(projetNeuf(''), grosse));
    expect(pourquoiPasDeBoucle(p, poids)).toBe('poids');
    expect(() => appliquer(p, attraper(p, grosse))).toThrow(SamplesTropLourds);
    expect(pourquoiPasDeBoucle(p, poids, { tranche: 8 })).toBeNull();
    expect(estUneBoucle(faire(p, attraper(p, grosse, { tranche: 8 })), 8)).toBe(true);
  });

  it('ce qu’elle pèsera se prévoit : autour d’un mégaoctet, à 48 kHz ; à 32 quand le tempo est lent', () => {
    const Mo = [60, 82, 124, 180].map((t) => Math.round(poidsDUneBoucle(t) / 1e4) / 100);
    expect(Mo).toEqual([1.37, 1.5, 0.99, 0.68]);
    expect(poidsDUneBoucle(124, 1)).toBeLessThan(poidsDUneBoucle(124) / 1.9);
    expect(reglage('fut_echantillon.gain').max).toBe(24);
  });
});
