// Où va chaque pièce de COMPOSE (S800), sans écran : aux six tailles, d'un à huit bras, à une et seize sections, séparation
// tirée ou non, rien ne se couvre, rien ne sort, et les hauteurs sont celles du plan. Devant le vrai moteur :
// essais/app/compose-socle.test.ts.
import { describe, expect, it } from 'vitest';

import {
  colonnes,
  ligneDeCompose,
  placeDeCompose,
  REGLAGES_DU_PAS,
  xDuPas,
  type EtatDeLaPlace,
  type PlaceDeCompose,
} from '../../src/interface/bureau/compose/place';
import { CIBLE, mettreEnPlace, type Boite, type Place } from '../../src/interface/bureau/place';
import { SANS_TOUCHE, Souris, type Cible } from '../../src/interface/bureau/souris';

const TAILLES = [
  [1180, 760],
  [1280, 800],
  [1440, 900],
  [1531, 800],
  [1920, 1080],
  [2560, 1440],
] as const;

const BESOINS = { bras: false, droite: true, bas: 54, debout: true } as const;
const AU_REPOS = { bras: 8, kit: false, partage: 0, etage: 'notes', banque: false } as const;
function poser(taille: readonly [number, number], o: Partial<EtatDeLaPlace> = {}): { C: PlaceDeCompose; P: Place } {
  const P = mettreEnPlace(taille[0], taille[1], BESOINS);
  return { C: placeDeCompose(P.milieu, { ...AU_REPOS, s: P.s, ...o }, P.droite ?? undefined), P };
}
const PARTS = ['poulpe', 'console', 'noms', 'harmonie', 'carte', 'accords', 'ligne', 'editeur', 'son', 'banque', 'fil', 'panneau', 'mesures'] as const; // prettier-ignore
const boites = (C: PlaceDeCompose, P: Place): (readonly [string, Boite])[] => {
  const toutes: (readonly [string, Boite | null])[] = [...PARTS.map((nom) => [nom, C[nom]] as const), ['barre', P.barre], ['bas', P.bas]]; // prettier-ignore
  return toutes.flatMap(([nom, b]) => (b === null ? [] : [[nom, b] as const]));
};
const ecartees = (a: Boite, b: Boite): boolean => {
  const e = 1e-9;
  return a.x + a.l <= b.x + e || b.x + b.l <= a.x + e || a.y + a.h <= b.y + e || b.y + b.h <= a.y + e;
};

describe('où va chaque pièce', () => {
  for (const taille of TAILLES)
    it(`à ${taille.join(' × ')}, rien ne se couvre et rien ne sort, quoi qu'on ouvre et où qu'on tire`, () => {
      let vues = 0;
      for (let bras = 0; bras <= 8; bras++)
        for (const kit of [false, true])
          for (const etage of ['notes', 'son'] as const)
            for (const banque of [false, true])
              for (const partage of [0, -1000, -20, 15, 40, 60, 90, 1000, NaN]) {
                const { C, P } = poser(taille, { bras, kit, etage, banque, partage });
                const toutes = boites(C, P);
                for (const [i, [nom, a]] of toutes.entries()) {
                  const ou = `${nom}, ${bras} bras, ${etage}, ${partage}`;
                  expect(Math.min(a.l, a.h), ou).toBeGreaterThan(10);
                  expect(Math.min(a.x, a.y), ou).toBeGreaterThanOrEqual(0);
                  expect(a.x + a.l, ou).toBeLessThanOrEqual(P.L + 1e-9);
                  expect(a.y + a.h, ou).toBeLessThanOrEqual(P.H + 1e-9);
                  for (const [autre, b] of toutes.slice(i + 1))
                    expect(ecartees(a, b), `${ou}, sur ${autre}`).toBe(true);
                }
                vues += toutes.length;
              }
      expect(vues).toBeGreaterThan(5000);
    });

  it('les hauteurs du plan, à huit bras : en-tête 36, bras 144, règle 36, ligne 26, grille 188, pas 50, bas 76', () => {
    const { C, P } = poser([1440, 900]);
    expect(C.r).toBeCloseTo(18, 6);
    expect([C.noms.h + C.harmonie.h, C.carte.h, C.accords?.h, C.ligne?.h]).toEqual([36, 144, 36, 26]);
    expect(C.grille?.h).toBeCloseTo(188, 6);
    expect(REGLAGES_DU_PAS).toBe(50);
    expect(P.H - (P.bas?.y ?? 0) + 14).toBeCloseTo(76, 6);
    expect(poser([1180, 760]).C.grille?.h).toBeCloseTo(194, 0);
    expect(poser([2560, 1440]).C.grille?.h).toBeCloseTo(176, 0);
  });

  it('un bras fait vingt-quatre points au moins, partout ; la console et la carte ont les mêmes lignes', () => {
    for (const taille of TAILLES)
      for (let bras = 1; bras <= 8; bras++)
        for (const partage of [0, -50, 20, 45, 1000]) {
          const { C, P } = poser(taille, { bras, partage });
          expect(C.r * P.s).toBeGreaterThanOrEqual(CIBLE - 1e-6);
          expect([C.console.y, C.console.h]).toEqual([C.carte.y, C.carte.h]);
          expect(C.poulpe.y + C.poulpe.h).toBeCloseTo(C.carte.y + C.carte.h, 9);
          const derniere = ligneDeCompose(C, bras - 1, true);
          if (derniere === null) throw new Error('le bras choisi se voit toujours');
          expect(derniere.y + derniere.h).toBeLessThanOrEqual(C.carte.y + C.carte.h + 1e-9);
          // Repliée : le bras choisi seul, et les noms.
          if (C.replie) expect([ligneDeCompose(C, 0, false), C.carte.h]).toEqual([null, C.r]);
        }
  });

  it('la séparation donne ce qu’on tire à ce qu’on écrit, jusqu’au repli, et le rend', () => {
    for (const taille of TAILLES) {
      const { C: office } = poser(taille, { bras: 4 });
      const [bas, haut] = office.bornes;
      expect(bas).toBeLessThan(0);
      expect(haut).toBeGreaterThan(0);
      expect(office.partage).toBe(0);
      let avant = -Infinity;
      for (let partage = bas; partage <= haut; partage += 1) {
        const { C } = poser(taille, { bras: 4, partage });
        // Ce que la carte perd, l'éditeur le gagne.
        expect((C.editeur?.h ?? 0) - (office.editeur?.h ?? 0)).toBeCloseTo(C.partage, 6);
        expect(C.partage).toBeGreaterThanOrEqual(avant - 1e-9);
        avant = C.partage;
      }
      expect(poser(taille, { bras: 4, partage: haut }).C.replie).toBe(true);
      expect(poser(taille, { bras: 4, partage: 1e6 }).C.partage).toBeCloseTo(haut, 6);
      // La carte a tout pris : la grille garde de quoi écrire, et un kit ses huit fûts.
      for (const kit of [false, true])
        expect(poser(taille, { bras: 8, kit, partage: -1e6 }).C.grille?.h).toBeGreaterThanOrEqual(kit ? 174 : 110);
    }
  });

  it('la banque laisse 334 unités à la grille dans la plus petite fenêtre ; la règle s’arrête avec elle', () => {
    const { C } = poser([1180, 760], { banque: true });
    expect(C.grille?.l).toBeCloseTo(334, 0);
    expect(C.banque?.l).toBe(256);
    expect(C.accords?.l).toBe(C.editeur?.l);
    expect(C.accords?.x).toBe(C.editeur?.x);
  });
});

describe('ce que la fenêtre a appris', () => {
  it('debout : le panneau descend jusqu’en bas, et ce qu’on joue s’arrête avant lui', () => {
    for (const [l, h] of TAILLES) {
      const P = mettreEnPlace(l, h, BESOINS);
      const avant = mettreEnPlace(l, h, { bras: false, droite: true, bas: 54 });
      if (P.droite === null || P.bas === null || avant.bas === null) throw new Error('un panneau et une bande');
      expect(P.droite.y + P.droite.h).toBeCloseTo(P.bas.y + P.bas.h, 9);
      expect(P.bas.x + P.bas.l).toBeCloseTo(P.milieu.x + P.milieu.l, 9);
      expect([P.milieu, P.bas.y]).toEqual([avant.milieu, avant.bas.y]);
      expect(P.droite.x - (P.bas.x + P.bas.l)).toBeCloseTo(22, 9);
    }
  });
  it('la frise : vingt-quatre points sous la barre, tout le reste dessous ; sans elle, rien ne bouge', () => {
    for (const [l, h] of TAILLES)
      for (const b of [
        { bras: false, droite: true, bas: 0 },
        { bras: true, droite: true, bas: 54 },
      ]) {
        const [sans, avec] = [mettreEnPlace(l, h, b), mettreEnPlace(l, h, { ...b, frise: true })];
        expect(sans.frise).toBeNull();
        if (avec.frise === null) throw new Error('une frise');
        expect(avec.frise.h * avec.s).toBeGreaterThanOrEqual(CIBLE - 1e-6);
        expect(avec.frise.y).toBe(avec.barre.y + avec.barre.h);
        const d = avec.milieu.y - sans.milieu.y;
        expect(avec.milieu.y).toBeGreaterThanOrEqual(avec.frise.y + avec.frise.h);
        for (const [x, y] of [
          [sans.milieu, avec.milieu],
          [sans.droite, avec.droite],
          [sans.bras, avec.bras],
        ] as const) {
          if (x === null || y === null) continue;
          expect([y.x, y.l]).toEqual([x.x, x.l]);
          expect(y.y).toBeCloseTo(x.y + d, 9);
          expect(y.y + y.h).toBeCloseTo(x.y + x.h, 9);
        }
        expect(avec.bas).toEqual(sans.bas);
      }
  });
  it('la molette dit ses deux axes, en crans, depuis la fois d’avant ; ⇧ la couche, elle reste debout', () => {
    const vus: (readonly [number, number, number, string | null])[] = [];
    const q: Cible = {
      nom: 'grille',
      x: 0,
      y: 0,
      l: 100,
      h: 100,
      molette: (n, g) => vus.push([n, g.dx, g.dy, g.sens]),
    };
    let numero = 0;
    const m = new Souris({ trouver: () => q, nouveauGeste: () => ++numero, echelle: () => 1 });
    m.rouler(5, 5, 0, -60, 0);
    m.rouler(5, 5, 45, 0, 10);
    // Le demi-cran qui reste compte avec la suite.
    m.rouler(5, 5, 15, 0, 20);
    // Trop peu pour un cran, puis assez : les deux axes ont tourné.
    m.rouler(5, 5, 12, -6, 2000);
    m.rouler(5, 5, 9, -6, 2010);
    m.rouler(5, 5, -60, 0, 4000, { ...SANS_TOUCHE, maj: true });
    expect(vus).toEqual([
      [2, 0, 2, 'y'],
      [1, 1.5, 0, 'x'],
      [1, 0.5, 0, 'x'],
      [1, 0.7, 0.4, 'x'],
      [2, 0, 2, 'y'],
    ]);
  });
});

describe('les colonnes de la carte', () => {
  const l = poser([1180, 760]).C.carte.l;
  it('seize sections tiennent à 1180 × 760, vingt-deux unités chacune', () => {
    expect(l).toBeGreaterThanOrEqual(349);
    for (const mesures of [Array(16).fill(8), Array(16).fill(64), [1, ...Array(14).fill(16), 64]] as number[][]) {
      const c = colonnes(mesures, l);
      expect(c).toHaveLength(16);
      for (const x of c) expect(x.l).toBeGreaterThan(21.5);
      const fin = c.at(-1);
      expect((fin?.x ?? 0) + (fin?.l ?? 0)).toBeLessThanOrEqual(l + 1e-6);
    }
  });
  it('une section est large comme elle dure, et deux pareilles le sont autant', () => {
    const [intro, verse, autre, drop] = colonnes([8, 16, 8, 16], l);
    if (intro === undefined || verse === undefined || autre === undefined || drop === undefined)
      throw new Error('quatre');
    expect(verse.l / intro.l).toBeCloseTo(2, 6);
    expect(autre.l).toBeCloseTo(intro.l, 9);
    expect(verse.x).toBeCloseTo(intro.l, 9);
    expect(drop.x + drop.l).toBeCloseTo(l, 6);
    // Un morceau d'une section n'est pas un mur.
    expect(colonnes([8], l)[0]?.l).toBeLessThan(l / 5);
  });
  it('au hasard : jamais de trou, jamais dehors, jamais trop étroite', () => {
    let graine = 7;
    const de = (n: number): number => (graine = (graine * 48271) % 2147483647) % n;
    for (let tour = 0; tour < 2000; tour++) {
      const mesures = Array.from({ length: 1 + de(16) }, () => 1 + de(64));
      const c = colonnes(mesures, l);
      let x = 0;
      for (const [i, s] of c.entries()) {
        expect(s.x).toBeCloseTo(x, 6);
        expect(s.l).toBeGreaterThan(21);
        x += s.l;
        for (const [j, t] of c.entries()) if ((mesures[i] ?? 0) > (mesures[j] ?? 0)) expect(s.l).toBeGreaterThanOrEqual(t.l - 1e-9); // prettier-ignore
      }
      expect(x).toBeLessThanOrEqual(l + 1e-6);
    }
    expect(colonnes([], l)).toEqual([]);
  });
  it('un pas tombe au même endroit dans la règle et dans la grille', () => {
    expect([xDuPas(0, 32, 640), xDuPas(16, 32, 640), xDuPas(32, 32, 640), xDuPas(1.5, 32, 640)]).toEqual([0, 320, 640, 30]); // prettier-ignore
  });
});
