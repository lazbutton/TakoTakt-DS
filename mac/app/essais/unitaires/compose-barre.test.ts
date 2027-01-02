// La barre du haut (S806), sans écran : où va chaque chose aux six tailles, et ce qui cède quand la place manque.
// Devant le vrai moteur : essais/app/compose-barre.test.ts.
import { describe, expect, it } from 'vitest';

import {
  aGauche,
  colonneDroite,
  deLaSection,
  HAUT,
  LARGE_DU_TRAIT,
  laSortie,
  lesTrous,
  leTemps,
  minutes,
  pourCent,
  rangs,
} from '../../src/interface/bureau/barre/loi';
import { zonesDeLaBarre } from '../../src/interface/bureau/barre/zones';
import { BARRE, CIBLE, mettreEnPlace } from '../../src/interface/bureau/place';
import { largeurMot } from '../../src/interface/bureau/traits';
import { BARRE_T } from '../../src/interface/textes/compose-barre';
import { BUREAU } from '../../src/interface/textes/bureau-socle';
import { LIEUX } from '../../src/interface/bureau/etat.svelte';

/** Les six tailles du tour (essais/app/bureau-tour.test.ts). */
const TAILLES = [
  [1180, 760],
  [1280, 800],
  [1440, 900],
  [1531, 800],
  [1920, 1080],
  [2560, 1300],
] as const;
const LE_PLUS_LONG = 'MAMMOTH WAREHOUSE AT MIDNIGHT XX';
/** La plus large des tonalités. */
const TON = 'F# PHRYG. DOM.';
const LARGES = {
  boucle: largeurMot(BARRE_T.boucle, 1.5),
  morceau: largeurMot(BARRE_T.morceau, 1.5),
  clic: largeurMot(BARRE_T.clic, 1.5),
  ton: largeurMot(TON, 1.5),
};
const place = (l: number, h: number, frise = false) =>
  mettreEnPlace(l, h, { bras: true, droite: true, bas: 54, ...(frise ? { frise: true as const } : {}) });
/** Le bord gauche des lieux, tel que la barre le range. */
const lieux = (L: number): number => L / 2 - LIEUX.reduce((a, l) => a + largeurMot(BUREAU.lieux[l]) + 20, 0) / 2;

describe('le premier rang', () => {
  it.each(TAILLES)('à %i × %i, rien ne se chevauche avec le nom le plus long', (l, h) => {
    const P = place(l, h);
    const lx = lieux(P.L);
    const g = aGauche(lx, P.debut, LARGES, largeurMot(LE_PLUS_LONG, 2), 0);
    const mots = [g.ton, g.boucle, g.morceau, g.clic].filter((m) => m !== null);
    // Les cibles débordent de 4 : aucune ne mord sur la suivante, ni la dernière sur les lieux.
    const bornes = mots.map((m) => [m.x - 4, m.x + m.l + 4] as const);
    for (const [i, [de]] of bornes.entries()) {
      const avant = i === 0 ? P.debut + Math.min(g.nom, largeurMot(LE_PLUS_LONG, 2)) + 24 : (bornes[i - 1]?.[1] ?? 0);
      expect(de).toBeGreaterThanOrEqual(avant);
    }
    expect(bornes.at(-1)?.[1]).toBeLessThanOrEqual(lx);
    // Le nom garde de quoi se reconnaître, même à la plus petite taille.
    expect(g.nom).toBeGreaterThanOrEqual(100);
    // Les cibles font 24 points.
    for (const m of mots) expect((m.l + 8) * P.s).toBeGreaterThanOrEqual(CIBLE);
    expect(rangs(P.ligne).h * P.s).toBeGreaterThanOrEqual(CIBLE);
  });

  it('la tonalité cède sa place avant que le nom soit coupé, et revient quand il tient', () => {
    const P = place(1180, 760);
    const lx = lieux(P.L);
    expect(aGauche(lx, P.debut, LARGES, largeurMot(LE_PLUS_LONG, 2)).ton).toBeNull();
    const court = aGauche(lx, P.debut, { ...LARGES, ton: largeurMot('C MAJOR', 1.5) }, largeurMot('ACID', 2));
    expect(court.ton).not.toBeNull();
    // « Could not save » prend de la place : elle cède aussi.
    expect(aGauche(lx, P.debut, LARGES, 60, 100).ton).toBeNull();
    // Là où LOOP et SONG n'agissent pas, CLICK prend la place de LOOP ; la tonalité et le nom ne bougent pas.
    const avec = aGauche(lx, P.debut, LARGES, 60);
    const sans = aGauche(lx, P.debut, LARGES, 60, 0, false);
    expect([sans.boucle, sans.morceau]).toEqual([null, null]);
    expect(sans.clic).toEqual({ x: avec.boucle?.x, l: LARGES.clic });
    expect([sans.ton, sans.nom]).toEqual([avec.ton, avec.nom]);
    // Rien ne manque : la place ne devient jamais négative.
    expect(aGauche(100, 90, LARGES, 500, 300).nom).toBe(0);
  });
});

describe('le second rang', () => {
  it.each(TAILLES)('à %i × %i, ses cases tiennent côte à côte, dans la barre', (l, h) => {
    const P = place(l, h);
    const cases = [lesTrous(P.L), laSortie(P.L), leTemps(P.L), colonneDroite(P.L)];
    for (let i = 1; i < cases.length; i++) {
      const [a, b] = [cases[i - 1], cases[i]];
      expect((a?.x ?? 0) + (a?.l ?? 0)).toBeLessThanOrEqual(b?.x ?? 0);
    }
    expect(P.debut + deLaSection(P.L, P.debut)).toBeLessThan(lesTrous(P.L).x);
    expect(deLaSection(P.L, P.debut)).toBeGreaterThan(LARGE_DU_TRAIT + 60);
    const r = rangs(P.ligne);
    expect(r.trait + 1.5).toBeLessThanOrEqual(BARRE);
    expect(r.bas).toBeGreaterThanOrEqual(HAUT + r.h);
  });

  it.each(TAILLES)('à %i × %i, les zones ne se recouvrent pas, sauf devant', (l, h) => {
    for (const frise of [false, true]) {
      const P = place(l, h, frise);
      const zones = zonesDeLaBarre(P);
      expect(new Set(zones.map((z) => z.nom)).size).toBe(zones.length);
      const dessous = zones.filter((z) => z.dessus !== true);
      for (const [i, a] of dessous.entries()) {
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.x + a.l).toBeLessThanOrEqual(P.L + 0.001);
        for (const b of dessous.slice(i + 1)) {
          const [lx, ly] = [
            Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x),
            Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y),
          ];
          expect(lx > 0.001 && ly > 0.001, `${a.nom} et ${b.nom}`).toBe(false);
        }
        if (a.nom !== 'barre-frise') expect(a.y + a.h).toBeLessThanOrEqual(BARRE + 0.001);
      }
      expect(zones.some((z) => z.nom === 'barre-frise')).toBe(frise);
    }
  });
});

describe('ce qui se lit', () => {
  it('dit le temps en minutes et secondes, vers le bas', () => {
    expect([minutes(0), minutes(42.9), minutes(192), minutes(600), minutes(-3)]).toEqual([
      '0:00',
      '0:42',
      '3:12',
      '10:00',
      '0:00',
    ]);
  });
  it('dit la charge en pour cent', () => {
    expect([pourCent(0), pourCent(0.724), pourCent(1), pourCent(-1)]).toEqual([0, 72, 100, 0]);
  });
});
