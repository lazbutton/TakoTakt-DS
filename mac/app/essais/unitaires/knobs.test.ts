// KNOBS, sans écran ni moteur : une molette pour tous les bras. Qui la suit, d'où il part, les écarts que le bout de la course
// n'écrase pas, ce qui s'écrit, ce que rend BACK ; et les quatre bras à part : du côté DS, sans macros, tenu par sa scène, un kit.
import { beforeEach, describe, expect, it } from 'vitest';

import { knobs, COURSE } from '../../src/interface/bras/live/knobs.svelte';
import { MOLETTES, rangChez } from '../../src/interface/bras/live/knobs';
import { surface } from '../../src/interface/bras/live/tenus.svelte';
import { sousLeDoigt } from '../../src/interface/bras/sousledoigt.svelte';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { appliquer, BATTERIE, ecrireCible, projetNeuf, valeurDe, type Projet, type Sorte } from '../../src/modele';
import { avecLesMacrosDOffice, sansMacro } from '../../src/modele/macros';

const [CUTOFF, RESO, NOISE, VIBRATO] = [0, 1, 3, 4];
const CIBLE = ecrireCible('macro.valeur', CUTOFF);
const DEPARTS = [50, 12, 88, 33.3, 71, 5, 100, 64];

const faire = (p: Projet, ...l: Parameters<typeof appliquer>[1][]): Projet =>
  l.reduce((q, o) => appliquer(q, o).projet, p);
function aHuit(): Projet {
  let p = projetNeuf('');
  for (const sorte of ['melodie', 'basse', 'arpege', 'melodie', 'basse', 'accords', 'batterie'] as Sorte[])
    if (p.places.length < 8) p = faire(p, { op: 'ajouter_piste', sorte });
  return avecLesMacrosDOffice(p);
}
const regler = (tranche: number, rang: number, valeur: number) =>
  ({ op: 'regler', adresse: { tranche, rang, id: 'macro.valeur' }, valeur }) as const;
const ouvrir = async (p: Projet): Promise<void> => {
  await atelier.nouveau(() => Promise.resolve(p));
  knobs.ouvrir();
};
const lu = (t: number, rang: number, p = atelier.projet): number =>
  valeurDe(p, { tranche: t, rang, id: 'macro.valeur' });
/** Les huit CUTOFF, place par place : TONE, sur un kit. */
const tous = (p = atelier.projet): number[] => atelier.places.map((t) => lu(t, rangChez(p, CUTOFF, t) ?? -1, p));
let doigts: number[] = [];
let numero = 0;
/** Un doigt qui passe par ces chemins, en unités, puis se lève. */
function geste(k: number, chemins: readonly number[], bras = surface.touches): void {
  const n = ++numero;
  doigts = [n];
  for (const d of chemins) knobs.mener(n, k, d, bras);
  doigts = [];
  knobs.lever(() => false);
  sousLeDoigt.lever();
}

// Les deux façons d'écrire : sous un doigt de l'iPhone, au lever ; sous la souris du Mac, à mesure.
describe.each([
  ['sous un doigt', (n: number): boolean => doigts.includes(n)],
  ['à la souris', (): boolean => false],
] as const)('%s', (_, tient) => {
  beforeEach(async () => {
    sousLeDoigt.tient = tient;
    const p = aHuit();
    await ouvrir(faire(p, ...p.places.map((t, i) => regler(t, rangChez(p, CUTOFF, t) ?? -1, DEPARTS[i] ?? 0))));
  });

  it('huit bras, jusqu’au bout et retour : les huit écarts intacts, d’un seul geste', () => {
    expect(tous()).toEqual(DEPARTS);
    geste(CUTOFF, [-20, -COURSE, -500, -500 + COURSE]);
    expect(tous()).toEqual(DEPARTS);
    geste(CUTOFF, [60, 900, 900 - COURSE]);
    expect(tous()).not.toEqual(DEPARTS);
    atelier.annuler();
    expect(tous()).toEqual(DEPARTS);
  });
  it('un geste étouffe tout, un autre le rend ; un « défaire » chacun', () => {
    geste(CUTOFF, [-40, -COURSE]);
    expect(tous()).toEqual(DEPARTS.map(() => 0));
    geste(CUTOFF, [30, COURSE]);
    expect(tous()).toEqual(DEPARTS);
    atelier.annuler();
    expect(tous()).toEqual(DEPARTS.map(() => 0));
    atelier.annuler();
    expect(tous()).toEqual(DEPARTS);
    expect(atelier.aAnnuler).toBeNull();
  });
  it('avance du même pas pour tous ; un bras au bout attend les autres', () => {
    geste(CUTOFF, [-18]);
    expect(tous()).toEqual(DEPARTS.map((v) => Math.max(Math.round((v - 20) * 10) / 10, 0)));
    expect(knobs.bouge(knobs.prises(CUTOFF, surface.touches))).toBe(-20);
  });
  it('défait, il repart de ce qu’on lit, pas de ce qu’on avait étouffé', () => {
    geste(CUTOFF, [-COURSE]);
    atelier.annuler();
    geste(CUTOFF, [-9]);
    expect(tous()).toEqual(DEPARTS.map((v) => Math.max(Math.round((v - 10) * 10) / 10, 0)));
  });
  it('BACK rend les huit molettes de tous, d’un « défaire »', () => {
    const avant = atelier.projet;
    expect(knobs.bougees).toBe(false);
    geste(CUTOFF, [-30]);
    geste(NOISE, [50]);
    expect(knobs.bougees).toBe(true);
    knobs.rendre(NOISE);
    expect(atelier.places.map((t) => lu(t, NOISE))).toEqual(avant.places.map((t) => lu(t, NOISE, avant)));
    expect(tous()).not.toEqual(DEPARTS);
    atelier.annuler();
    knobs.rendre();
    expect(tous()).toEqual(DEPARTS);
    expect([knobs.bougees, atelier.places.map((t) => lu(t, NOISE))]).toEqual([false, avant.places.map((t) => lu(t, NOISE, avant))]); // prettier-ignore
    atelier.annuler();
    expect(knobs.bougees).toBe(true);
  });
  it('ne prend que les bras visés', () => {
    const [a, b] = atelier.places;
    if (a === undefined || b === undefined) throw new Error('pas de bras');
    surface.viser(b);
    geste(CUTOFF, [-9]);
    surface.viser(b);
    expect(tous()).toEqual(DEPARTS.map((v, i) => (i === 1 ? v - 10 : v)));
  });
  it('la page quittée, le doigt encore posé ne tourne plus rien ; ce qu’il a fait reste', () => {
    const n = ++numero;
    doigts = [n];
    knobs.mener(n, CUTOFF, -9, surface.touches);
    expect(knobs.tenue).toBe(CUTOFF);
    knobs.finir();
    const la = tous();
    knobs.mener(n, CUTOFF, -60, surface.touches);
    expect([knobs.tenue, tous(), atelier.essai]).toEqual([null, la, null]);
    expect(la[0]).toBe(40);
    atelier.annuler();
    expect(tous()).toEqual(DEPARTS);
  });
});

describe('les bras à part', () => {
  beforeEach(() => {
    sousLeDoigt.tient = (n) => doigts.includes(n);
  });
  it('un kit : CUTOFF y mène TONE ; ni RESO ni VIBRATO n’y touchent ; les cinq autres ont le même rang', async () => {
    await ouvrir(aHuit());
    expect(MOLETTES.map((_, k) => rangChez(atelier.projet, k, BATTERIE))).toEqual([1, null, 2, 3, null, 5, 6, 7]);
    const avant = atelier.projet.pistes[BATTERIE];
    geste(RESO, [30]);
    geste(VIBRATO, [30]);
    expect(atelier.projet.pistes[BATTERIE]).toBe(avant);
    geste(CUTOFF, [-9]);
    expect([lu(BATTERIE, 0), lu(BATTERIE, 1)]).toEqual([50, 40]);
  });
  it('un bras du côté DS n’en est pas', async () => {
    const p = aHuit();
    const ds = p.places[0] ?? 0;
    await ouvrir(faire(p, { op: 'regler', adresse: { tranche: ds, rang: 0, id: 'piste.cote' }, valeur: 0 }));
    expect(surface.touches).toEqual(p.places.slice(1));
    const avant = atelier.projet.pistes[ds];
    geste(CUTOFF, [-30]);
    expect(atelier.projet.pistes[ds]).toBe(avant);
  });
  it('un son sans macros les reçoit d’abord, du même « défaire »', async () => {
    const p = aHuit();
    const t = p.places[0] ?? 0;
    const piste = projetNeuf('').pistes[t];
    if (piste === undefined) throw new Error('pas de piste');
    // Posé hors de l'atelier, qui lui donnerait les siennes.
    await ouvrir({ ...p, pistes: p.pistes.map((x, i) => (i === t ? piste : x)) });
    const nu = atelier.projet.pistes[t]?.son;
    expect(nu !== undefined && sansMacro(nu)).toBe(true);
    // Au repos d'office : ce son-là n'a pas de filtre, le sien est ouvert en grand.
    geste(CUTOFF, [-9]);
    expect(lu(t, CUTOFF)).toBe(90);
    expect(knobs.bouge(knobs.prises(CUTOFF, surface.touches))).toBe(-10);
    knobs.rendre();
    expect(lu(t, CUTOFF)).toBe(100);
    atelier.annuler();
    atelier.annuler();
    expect(atelier.projet.pistes[t]?.son).toEqual(nu);
    expect(atelier.aAnnuler).toBeNull();
  });
  it('deux doigts sur des bras sans macros : un « défaire » chacun, dans quelque ordre qu’ils se lèvent', async () => {
    for (const premier of [0, 1]) {
      const p = aHuit();
      const deux = p.places.slice(0, 2);
      const nus = deux.map(() => projetNeuf('').pistes[p.places[0] ?? 0]);
      await ouvrir({ ...p, pistes: p.pistes.map((x, i) => nus[deux.indexOf(i)] ?? x) });
      const depart = atelier.projet.pistes;
      const [a, b] = [++numero, ++numero];
      doigts = [a, b];
      for (const d of [-9, -18]) {
        knobs.mener(a, CUTOFF, d, deux);
        knobs.mener(b, NOISE, -d, deux);
      }
      // Tant qu'on tient, rien n'est écrit : leurs molettes viendront avec ce qu'on a tourné.
      expect([atelier.projet.pistes, atelier.aAnnuler]).toEqual([depart, null]);
      for (const reste of premier === 0 ? [[b], []] : [[a], []]) {
        doigts = reste;
        knobs.lever((n) => doigts.includes(n));
        sousLeDoigt.lever();
      }
      expect(deux.flatMap((t) => [lu(t, CUTOFF), lu(t, NOISE)])).toEqual([80, 20, 80, 20]);
      atelier.annuler();
      expect(deux.map((t) => [lu(t, CUTOFF), lu(t, NOISE)][1 - premier])).toEqual(premier === 0 ? [0, 0] : [100, 100]);
      atelier.annuler();
      expect([atelier.projet.pistes, atelier.aAnnuler]).toEqual([depart, null]);
    }
  });
  it('la scène retient la molette : c’est elle qu’on tourne, et le bras ne bouge pas', async () => {
    const p = aHuit();
    const t = p.places[1] ?? 0;
    await ouvrir(faire(p, { op: 'retenir', scene: 0, tranche: t, cible: CIBLE, valeur: 80 }));
    const retenu = (): unknown => (atelier.projet.morceau.scenes[0]?.sons?.[t] as Record<string, number>)[CIBLE];
    const chezLui = lu(t, 0);
    geste(CUTOFF, [-27]);
    expect([retenu(), lu(t, 0), lu(p.places[0] ?? 0, 0)]).toEqual([50, chezLui, 70]);
    knobs.rendre();
    expect([retenu(), lu(p.places[0] ?? 0, 0)]).toEqual([80, 100]);
    atelier.annuler();
    atelier.annuler();
    expect([retenu(), atelier.aAnnuler]).toEqual([80, null]);
  });
});
