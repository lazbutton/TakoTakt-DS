// Le coupe-continu du général suit le côté des pistes : il s'allume avec la première qui passe à l'Atelier, se coupe
// avec la dernière qui revient à la DS, dans la même annulation, et reste à l'utilisateur entre les deux.
import { describe, expect, it } from 'vitest';

import { DEMO, DEMO_SDS } from '../../essais/unitaires/demo';
import { aLaConsole, allumerLeContinu, aLAtelier, avecLeContinu } from './continu';
import { Historique } from './historique';
import { importerProjet } from './importer';
import { compilerEcart } from './compiler';
import { appliquer, type Operation } from './operations';
import { ecrireProjet } from './ecrire';
import { lireProjet } from './lire';
import { tranchePour } from './pistes';
import { BATTERIE, projetNeuf, valeurDe, type Projet } from './projet';

/** La démo reprise, à l'Atelier ; et telle qu'un import d'avant S217 la laissait, à la console. */
const reprise = importerProjet(DEMO, DEMO_SDS);
const demo = aLaConsole(reprise);
const continu = (p: Projet): number => valeurDe(p, { tranche: 7, rang: 0, id: 'general.continu' });
const cote = (tranche: number, valeur: number): Operation => ({
  op: 'regler',
  adresse: { tranche, rang: 0, id: 'piste.cote' },
  valeur,
});
const couper: Operation = { op: 'regler', adresse: { tranche: 7, rang: 0, id: 'general.continu' }, valeur: 0 };

/** Un projet mené comme par l'app : toute opération passe par avecLeContinu. */
class Mene {
  readonly h: Historique;
  constructor(p: Projet) {
    this.h = new Historique(p);
  }
  faire(o: Operation, geste?: string): number {
    this.h.faire(avecLeContinu(this.h.projet, o), geste);
    return continu(this.h.projet);
  }
}

describe('le coupe-continu du général', () => {
  it('un projet neuf l’a, et le garde dans son fichier ; un morceau à la console, non', () => {
    expect(aLAtelier(projetNeuf(''))).toBe(true);
    expect(continu(projetNeuf(''))).toBe(1);
    expect(continu(lireProjet(ecrireProjet(projetNeuf(''))))).toBe(1);
    expect(aLAtelier(demo)).toBe(false);
    expect(continu(demo)).toBe(0);
  });

  it('la première piste à l’Atelier l’allume, la dernière revenue le coupe', () => {
    const m = new Mene(demo);
    expect([m.faire(cote(2, 1)), m.faire(cote(4, 1)), m.faire(cote(2, 0)), m.faire(cote(4, 0))]).toEqual([1, 1, 1, 0]);
    // Revenu à la DS, le projet est celui de l'import : son export aussi.
    expect(ecrireProjet(m.h.projet)).toBe(ecrireProjet(demo));
  });

  it('une seule annulation défait les deux, un rétablissement les refait', () => {
    const m = new Mene(demo);
    m.faire(cote(2, 1));
    m.h.annuler();
    expect(m.h.projet).toEqual(demo);
    expect(m.h.aAnnuler).toBeNull();
    m.h.retablir();
    expect([aLAtelier(m.h.projet), continu(m.h.projet)]).toEqual([true, 1]);
  });

  it('un geste qui passe les cinq pistes d’un côté, puis de l’autre, ne vaut qu’une annulation', () => {
    const m = new Mene(demo);
    for (let t = 0; t < 5; t++) m.faire(cote(t, 1), 'geste 1');
    expect(continu(m.h.projet)).toBe(1);
    for (let t = 0; t < 5; t++) m.faire(cote(t, 0), 'geste 2');
    expect(continu(m.h.projet)).toBe(0);
    m.h.annuler();
    expect(continu(m.h.projet)).toBe(1);
    m.h.annuler();
    expect(m.h.projet).toEqual(demo);
  });

  it('coupé à la main, il le reste tant qu’une piste est à l’Atelier', () => {
    const m = new Mene(demo);
    m.faire(cote(0, 1));
    expect(m.faire(couper)).toBe(0);
    expect(m.faire(cote(1, 1))).toBe(0);
    expect(m.faire(cote(0, 0))).toBe(0);
    expect(m.faire({ op: 'regler', adresse: { tranche: 1, rang: 0, id: 'filtre1.coupure' }, valeur: 900 })).toBe(0);
    m.faire(cote(1, 0));
    expect(m.faire(cote(1, 1))).toBe(1);
  });

  it('vaut pour un côté changé au milieu d’un ensemble, et ne touche pas aux autres opérations', () => {
    const o: Operation = { op: 'ensemble', nom: 'charger', operations: [cote(3, 1)] };
    expect(avecLeContinu(demo, o)).toMatchObject({ op: 'ensemble', nom: 'charger', operations: [{}, {}] });
    expect(avecLeContinu(demo, couper)).toBe(couper);
    expect(avecLeContinu(demo, cote(3, 0))).toEqual(cote(3, 0));
  });

  it('une piste ajoutée ou dupliquée est à l’Atelier : elle l’allume, et la dernière retirée le coupe', () => {
    const instrument = demo.places.find((t) => t !== BATTERIE) ?? 0;
    const m = new Mene(demo);
    // De la place pour une piste, quel que soit le nombre que permet le contrat.
    expect(m.faire({ op: 'retirer_piste', tranche: 1 })).toBe(0);
    for (const o of [
      { op: 'ajouter_piste', sorte: 'basse' },
      { op: 'dupliquer_piste', tranche: instrument },
    ] as const) {
      const tranche = tranchePour(m.h.projet, 'basse') ?? -1;
      expect(m.faire(o)).toBe(1);
      expect(m.h.aAnnuler).toMatchObject({ op: 'ensemble', nom: o.op });
      m.h.annuler();
      expect(continu(m.h.projet)).toBe(0);
      m.h.retablir();
      expect(m.faire({ op: 'retirer_piste', tranche })).toBe(0);
    }
  });

  it('un morceau repris arrive avec ; un morceau resté à la console est rendu tel quel', () => {
    expect([aLAtelier(reprise), continu(reprise), continu(allumerLeContinu(reprise))]).toEqual([true, 0, 1]);
    const h = new Historique(demo);
    h.faire(cote(0, 1));
    expect(continu(h.projet)).toBe(0);
    expect(continu(allumerLeContinu(h.projet))).toBe(1);
    expect(allumerLeContinu(demo)).toBe(demo);
  });
});

describe('le morceau joué par la console', () => {
  const lesCotes = (p: Projet): number[] => p.places.map((t) => valeurDe(p, { tranche: t, rang: 0, id: 'piste.cote' }));

  it('un morceau repris : ses cinq pistes à la console, sans coupe-continu ; rien d’autre ne bouge', () => {
    const ouvert = allumerLeContinu(reprise);
    expect([lesCotes(ouvert), continu(ouvert)]).toEqual([[1, 1, 1, 1, 1], 1]);
    expect([lesCotes(aLaConsole(ouvert)), continu(aLaConsole(ouvert))]).toEqual([[0, 0, 0, 0, 0], 0]);
    expect(ecrireProjet(aLaConsole(ouvert))).toBe(ecrireProjet(demo));
    // Le moteur n'en reçoit que les côtés et le coupe-continu, et les mêmes au retour.
    expect(compilerEcart(ouvert, aLaConsole(ouvert)).map((m) => m.type)).toEqual(Array(6).fill('reglage'));
    expect(compilerEcart(aLaConsole(ouvert), ouvert)).toHaveLength(6);
  });

  it('un morceau resté à la console, un morceau neuf : rien ne change', () => {
    expect(aLaConsole(demo)).toBe(demo);
    expect(aLaConsole(projetNeuf(''))).toEqual(projetNeuf(''));
  });

  it('une piste que la console n’a pas reste à l’Atelier, et le coupe-continu avec elle', () => {
    let p = allumerLeContinu(reprise);
    // Une piste de plus, puis une neuve à la tranche d'une piste de la DS retirée.
    for (const o of [
      { op: 'ajouter_piste', sorte: 'basse' },
      { op: 'retirer_piste', tranche: 1 },
      { op: 'ajouter_piste', sorte: 'melodie' },
    ] as const)
      p = appliquer(p, o).projet;
    const q = aLaConsole(p);
    const a = (t: number): number => valeurDe(q, { tranche: t, rang: 0, id: 'piste.cote' });
    expect([a(0), a(1), a(2), a(3), a(BATTERIE)]).toEqual([0, 1, 0, 0, 0]);
    expect(continu(q)).toBe(1);
  });
});
