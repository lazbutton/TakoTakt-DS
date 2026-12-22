// Ce que montrent « Le morceau » et l'écran du général (ecrans/mixage/profil.ts et general.ts).
import { describe, expect, it } from 'vitest';

import { couchesDuGeneral } from '../../src/interface/ecrans/mixage/general';
import { profil, tete } from '../../src/interface/ecrans/mixage/profil';
import { appliquer, importerProjet, type Adresse, type Projet } from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const demo = importerProjet(DEMO, DEMO_SDS);
const regler = (p: Projet, adresse: Adresse, valeur: number): Projet =>
  appliquer(p, { op: 'regler', adresse, valeur }).projet;
const poids = (p: Projet, t: number): number => (profil(p).pistes[t] ?? []).reduce((s, v) => s + v, 0);

describe('le morceau', () => {
  it('chaque piste de la démo y pèse, sur ses quatre mesures', () => {
    const d = profil(demo);
    expect(d.mesures).toBe(4);
    expect(d.pistes).toHaveLength(5);
    d.pistes.forEach((piste, t) => {
      expect(piste).toHaveLength(400);
      expect(poids(demo, t), `piste ${t}`).toBeGreaterThan(0);
    });
  });

  it('une piste coupée n’y est plus ; l’écoute seule ne laisse qu’elle', () => {
    const coupee = regler(demo, { tranche: 1, rang: 0, id: 'tranche.muet' }, 1);
    expect(poids(coupee, 1)).toBe(0);
    expect(poids(coupee, 0)).toBe(poids(demo, 0));
    const seule = regler(demo, { tranche: 4, rang: 0, id: 'tranche.solo' }, 1);
    expect([0, 1, 2, 3].map((t) => poids(seule, t))).toEqual([0, 0, 0, 0]);
    expect(poids(seule, 4)).toBeGreaterThan(0);
  });

  it('le volume de la tranche la fait peser plus ou moins, rien du tout au plus bas', () => {
    const a = (db: number): number => poids(regler(demo, { tranche: 0, rang: 0, id: 'tranche.volume' }, db), 0);
    expect(a(-12)).toBeGreaterThan(a(-30));
    expect(a(-90)).toBe(0);
  });

  it('la tête de lecture va de 0 à 1 sur les mesures montrées, et reboucle', () => {
    expect(tete(0, 4)).toBe(0);
    expect(tete(32, 4)).toBe(0.5);
    expect(tete(64 + 16, 4)).toBe(0.25);
  });
});

describe('le spectre du général', () => {
  const s = (...points: number[]): { points: number[] } => ({ points });
  const rien = s();
  const somme = (couches: readonly { bandes: ArrayLike<number> }[], i: number): number =>
    10 * Math.log10(couches.reduce((t, c) => t + 10 ** ((c.bandes[i] ?? -200) / 10), 0));

  it('empile les pistes, à la hauteur que le moteur dit du général, chacune à sa teinte', () => {
    const couches = couchesDuGeneral([s(-6, -20), s(-6, -200), rien, rien, rien, rien, rien, s(-10, -12)]);
    expect(couches).toHaveLength(5);
    expect(somme(couches, 0)).toBeCloseTo(-10);
    expect(somme(couches, 1)).toBeCloseTo(-12);
    // Deux pistes égales dans une bande en prennent chacune la moitié.
    expect(couches[0]?.bandes[0]).toBeCloseTo(couches[1]?.bandes[0] ?? NaN);
    expect(new Set(couches.map((c) => c.teinte)).size).toBe(5);
  });

  it('sans le sien, les pistes à leur niveau ; sans les pistes, le sien seul', () => {
    const pistes = [s(-6), s(-9), s(-200), s(-200), s(-200)];
    expect(couchesDuGeneral(pistes).map((c) => c.bandes[0])).toEqual([-6, -9, -200, -200, -200]);
    const seul = couchesDuGeneral([rien, rien, rien, rien, rien, rien, rien, s(-8)]);
    expect(seul).toEqual([{ bandes: [-8] }]);
    expect(couchesDuGeneral([])).toEqual([]);
  });
});
