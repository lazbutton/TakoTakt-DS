// La console et la pieuvre de COMPOSE (S821), sans écran : où va chaque chose sur la ligne d'un bras, à toutes les tailles,
// et ce que fait la pieuvre. Devant le vrai moteur : essais/app/compose-bras.test.ts.
import { describe, expect, it } from 'vitest';

import { placeDeLaLigne } from '../../src/interface/bureau/compose/console/loi';
import { enEntier, nomCoupe } from '../../src/interface/bureau/compose/console/mots';
import { placeDeCompose } from '../../src/interface/bureau/compose/place';
import { cligne, COU, coupDe, MAIN, pose, RAYON, regardVers } from '../../src/interface/bureau/compose/poulpe/loi';
import { CIBLE, mettreEnPlace } from '../../src/interface/bureau/place';
import { largeurMot } from '../../src/interface/bureau/traits';

const TAILLES = [
  [1180, 760],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [3840, 2160],
] as const;

describe('la ligne d’un bras', () => {
  for (const [l, h] of TAILLES)
    for (const bras of [1, 5, 8])
      for (const partage of [-1000, 0, 60, 1000])
        it(`à ${l} × ${h}, ${bras} bras, séparation à ${partage} : tout tient, rien ne se touche`, () => {
          const F = mettreEnPlace(l, h, { bras: false, droite: true, bas: 54, debout: true });
          const C = placeDeCompose(
            F.milieu,
            { s: F.s, bras, kit: true, partage, etage: 'notes', banque: false },
            F.droite ?? undefined,
          );
          const P = placeDeLaLigne(C.console.l, C.r, C.cible);
          // De gauche à droite : le signe, le nom, M, S, le volume, sa valeur, « ··· ».
          const suite = [P.signe + 7, P.nom, P.nom + P.large, P.couper - P.case / 2, P.couper + P.case / 2, P.seule - P.case / 2, P.seule + P.case / 2, P.de - 5, P.a + 3, P.points, P.points + P.case]; // prettier-ignore
          for (const [i, x] of suite.slice(1).entries()) expect(x).toBeGreaterThanOrEqual((suite[i] ?? 0) - 1e-9);
          expect(P.points + P.case).toBeLessThanOrEqual(C.console.l + 1e-9);
          // Ce qui se touche fait 24 points : M et S, le volume, sa valeur, « ··· », et la ligne.
          for (const u of [P.case, P.a - P.de + 8, P.points - P.a - 3, C.r, P.nom + P.large])
            expect(u * F.s).toBeGreaterThanOrEqual(CIBLE - 1e-6);
          // La valeur la plus large ne mord pas sur le curseur.
          expect(P.valeur - largeurMot('-88.8', 1.35)).toBeGreaterThan(P.a + 2);
          // Un nom ordinaire tient en entier. Le son le plus long de la maquette aussi, sauf dans les plus petites fenêtres, où
          // il dit ses deux premiers fûts : jamais un mot coupé, ni contre la lettre M.
          expect(largeurMot('MELODY 2', P.zNom)).toBeLessThan(P.large);
          const dit = enEntier('ROUND · BRIGHT · 808', P.large, P.zSon).s;
          expect(l >= 1440 ? ['ROUND · BRIGHT · 808'] : ['ROUND · BRIGHT · 808', 'ROUND · BRIGHT']).toContain(dit);
          // De haut en bas, dans sa ligne.
          expect(P.yNom).toBeGreaterThan(P.serree ? 0 : 1);
          expect(P.ySon + 5 * P.zSon).toBeLessThanOrEqual(C.r - (P.serree ? 0 : 2));
          expect(P.yNiveau).toBeLessThan(C.r - 1);
          expect(P.yTrait - P.curseur).toBeGreaterThanOrEqual(0);
          if (!P.serree) expect(P.ySon).toBeGreaterThan(P.yNom + 5 * P.zNom);
        });
  it('un nom coupé garde son numéro ; un son long s’écrit plus petit avant d’être coupé', () => {
    expect(nomCoupe('DRUMS', 60, 2)).toBe('DRUMS');
    const long = nomCoupe('WARM PIANO 12', 50, 2);
    expect(long).toMatch(/ 12$/);
    expect(largeurMot(long, 2)).toBeLessThanOrEqual(50);
    const son = 'ROUND · BRIGHT · 808';
    const entier = largeurMot(son, 1.1);
    expect(enEntier(son, entier + 0.1, 1.2)).toEqual({ s: son, z: 1.1 });
    expect(enEntier(son, entier * 0.8, 1.2).s).toBe('ROUND · BRIGHT');
    expect(enEntier('MAMMOTH', 20, 1.2).s.length).toBeLessThan('MAMMOTH'.length);
  });
});

describe('la pieuvre', () => {
  it('sa tête tient au-dessus de la console, ses mains avant elle', () => {
    expect(COU.y - (27 * RAYON) / 11).toBeGreaterThan(4);
    expect(COU.x - RAYON * pose(1, 1, 1).ex).toBeGreaterThan(4);
    expect(MAIN + 2.6).toBeLessThan(48);
  });
  it('elle bat avec la grosse caisse et s’en remet en une seconde ; elle dort plus basse et plus large', () => {
    expect([coupDe(-1), coupDe(0)]).toEqual([0, 1]);
    expect(coupDe(1)).toBeLessThan(0.01);
    expect(pose(0, 0, 0)).toEqual({ y: 0, ex: 1, ey: 1 });
    expect(pose(1, 0, 0).y).toBeCloseTo(1.13, 2);
    expect(pose(0, 1, 0).ey).toBeCloseTo(0.78, 9);
  });
  it('elle regarde où l’on touche, sans que ses yeux sortent de sa tête', () => {
    expect(regardVers(100, 0)).toEqual({ du: 2.2, dv: -0 });
    expect(regardVers(0, 100).dv).toBeCloseTo(-1.5, 9);
    for (const [x, y] of [
      [3, 2],
      [-500, 300],
      [0, -1],
    ] as const)
      // prettier-ignore
      expect(Math.hypot(regardVers(x, y).du, regardVers(x, y).dv)).toBeLessThanOrEqual(2.2 + 1e-9);
    expect([cligne(4.65), cligne(2)]).toEqual([true, false]);
  });
});
