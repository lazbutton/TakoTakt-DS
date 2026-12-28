// Les quatre variations d'une piste (S510) : la loi, ce qu'en disent les scènes, ce qu'en écrivent les opérations, et le
// fichier d'un morceau qui ne s'en sert pas.
import { describe, expect, it } from 'vitest';

import { reglage, TRANCHE_MORCEAU, type IdReglage } from '../gen/registre';
import { importe, projetPlein } from './essais/exemples';
import {
  appliquer,
  BATTERIE,
  compiler,
  compilerOperation,
  ecrireProjet,
  enTour,
  jeuDuKit,
  lireProjet,
  VARIATIONS_PAR_PISTE,
  oreille,
  pasDe,
  pasEcrit,
  projetNeuf,
  tranchePour,
  TRANCHES_DE_PISTE,
  valeurDe,
  variationDeScene,
  variationJouee,
  type Operation,
  type Projet,
} from './index';

const MELODIE = 3;
const regler = (tranche: number, rang: number, id: IdReglage, valeur: number): Operation => ({
  op: 'regler',
  adresse: { tranche, rang, id },
  valeur,
});
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const scene = (p: Projet, rang: number, id: IdReglage): number => valeurDe(p, { tranche: TRANCHE_MORCEAU, rang, id });

describe('la loi', () => {
  it('quatre variations de seize pas, qui se partagent les soixante-quatre et reprennent au premier', () => {
    expect(VARIATIONS_PAR_PISTE).toBe(reglage('motif.depart').choix.length);
    expect([0, 1, 2, 3].map((v) => pasEcrit(v, 0))).toEqual([0, 16, 32, 48]);
    // Trente-deux pas depuis D : D, puis A.
    expect([15, 16, 31].map((k) => pasEcrit(3, k))).toEqual([63, 0, 15]);
    const pas = Array.from({ length: 64 }, (_, k) => k);
    for (const v of [0, 1, 2, 3]) expect(enTour(pas, v)).toEqual(pas.map((k) => pasEcrit(v, k)));
    expect(enTour(pas, 0)).toBe(pas);
  });

  it('une scène en dit une autre, ou laisse la piste jouer la sienne', () => {
    expect(TRANCHES_DE_PISTE.map(variationDeScene)).toEqual(
      ['accords', 'basse', 'arpege', 'melodie', 'batterie', 'piste6', 'piste7', 'piste8'].map(
        (x) => `scene.variation_${x}`,
      ),
    );
    expect(variationDeScene(5)).toBeNull();
    const p = faire(
      projetNeuf(''),
      regler(MELODIE, 0, 'motif.depart', 2),
      regler(TRANCHE_MORCEAU, 1, 'scene.variation_melodie', 1),
    );
    expect([null, 0, 1].map((s) => variationJouee(p, MELODIE, s))).toEqual([2, 2, 0]);
    expect(variationJouee(p, 8, 1)).toBe(0);
  });
});

describe('dans le projet', () => {
  it('ne change ni la version, ni un octet d’un morceau qui ne s’en sert pas', () => {
    for (const p of [projetNeuf('Neuf'), importe(), projetPlein()]) {
      const ecrit = ecrireProjet(p);
      expect(ecrit).not.toMatch(/motif\.depart|scene\.variation/);
      expect(ecrireProjet(lireProjet(ecrit))).toBe(ecrit);
      // Ni un message de plus.
      expect(JSON.stringify(compiler(p))).not.toMatch(
        new RegExp(`"id":(${reglage('motif.depart').code}|78[6-9]|79[0-3])\\b`),
      );
      const avec = faire(p, regler(0, 0, 'motif.depart', 3), regler(TRANCHE_MORCEAU, 0, 'scene.variation_basse', 2));
      const relu = lireProjet(ecrireProjet(avec));
      expect(relu).toEqual(avec);
      expect(ecrireProjet(avec).match(/"version":\s*\d+/)?.[0]).toBe(ecrit.match(/"version":\s*\d+/)?.[0]);
      // Revenu en arrière, le fichier aussi.
      const rendu = faire(
        avec,
        regler(0, 0, 'motif.depart', 0),
        regler(TRANCHE_MORCEAU, 0, 'scene.variation_basse', 0),
      );
      expect(ecrireProjet(rendu)).toBe(ecrit);
    }
  });

  it('suit la piste qu’on duplique, et s’en va avec celle qu’on retire', () => {
    const p = faire(projetNeuf(''), regler(TRANCHE_MORCEAU, 1, 'scene.variation_batterie', 3));
    const copie = tranchePour(p, 'batterie') ?? -1;
    const q = faire(p, { op: 'dupliquer_piste', tranche: BATTERIE });
    const id = variationDeScene(copie);
    if (id === null) throw new Error('pas une piste');
    expect(scene(q, 1, id)).toBe(3);
    const r = compilerOperation(q, { op: 'retirer_piste', tranche: BATTERIE });
    expect(scene(r.projet, 1, 'scene.variation_batterie')).toBe(0);
    expect(appliquer(r.projet, r.inverse).projet).toEqual(q);
  });
});

describe('ce qui lit un motif lit la variation qu’il joue', () => {
  it('le jeu d’un kit, et « Write it »', () => {
    const frappe = pasDe({ 'frappe.actif': 1 });
    const p = faire(
      projetNeuf(''),
      { op: 'poser_pas', tranche: BATTERIE, rang: 36, pas: [frappe] },
      { op: 'poser_pas', tranche: BATTERIE, rang: 0, pas: [frappe] },
    );
    const joues = (variation?: number): (readonly [number, number])[] =>
      (jeuDuKit(p, BATTERIE, variation === undefined ? {} : { variation }).futs[0] ?? []).flatMap((x, k) =>
        x === null || k >= 16 ? [] : [[k, x.pas] as const],
      );
    expect(joues()).toEqual([[0, 0]]);
    expect(joues(2)).toEqual([[4, 36]]);
  });

  it('l’oreille écrit dans la variation que joue la piste, et ne touche pas aux autres', () => {
    const p = faire(projetNeuf(''), regler(MELODIE, 0, 'motif.depart', 2), {
      op: 'poser_pas',
      tranche: MELODIE,
      rang: 0,
      pas: [pasDe({ 'pas.actif': 1, 'pas.note': 62 })],
    });
    const x = oreille.idee(p, MELODIE, 7);
    if (x === null) throw new Error('aucune idée');
    expect(x.notes.length).toBeGreaterThan(2);
    expect(x.notes.every((n) => n.pas >= 32 && n.pas < 48)).toBe(true);
    const q = faire(p, x.operation);
    const actifs = (r: Projet): number[] =>
      (r.pistes[MELODIE]?.pas ?? []).flatMap((s, k) => (s.reglages['pas.actif'] === 1 ? [k] : []));
    expect(actifs(q)).toEqual([0, ...x.notes.map((n) => n.pas)]);
    // La même idée que depuis la première variation, trente-deux pas plus loin.
    const depuisA = oreille.idee(projetNeuf(''), MELODIE, 7);
    expect(x.notes.map((n) => ({ ...n, pas: n.pas - 32 }))).toEqual(depuisA?.notes);
    // Une suite qui passe le dernier pas reprend au premier.
    const d = faire(p, x.operation, regler(MELODIE, 0, 'motif.depart', 3), {
      op: 'poser_pas',
      tranche: MELODIE,
      rang: 48,
      pas: [pasDe({ 'pas.actif': 1, 'pas.note': 60 }), pasDe({}), pasDe({ 'pas.actif': 1, 'pas.note': 64 })],
    });
    const suite = oreille.repondre(d, MELODIE);
    if (suite === null) throw new Error('aucune réponse');
    expect(suite.longueur).toBe(32);
    expect(suite.notes.some((n) => n.pas < 16)).toBe(true);
    expect(actifs(faire(d, suite.operation)).filter((k) => k >= 32 && k < 48)).toEqual(x.notes.map((n) => n.pas));
  });
});
