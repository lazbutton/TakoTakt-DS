// Mixer (S80), ses modules purs : les barres d'un spectre, la courbe de l'intensité au fil du morceau, et la largeur de la
// sortie. Ses gestes à l'écran : essais/app/compo-mixage.test.ts.
import { describe, expect, it } from 'vitest';

import type { MsgDeroule } from '../../src/gen/protocole';
import { SILENCE } from '../../src/interface/etat/niveaux.svelte';
import { mesuresDe, mesuresDuMorceau } from '../../src/interface/etat/live.svelte';
import {
  CASES,
  REFERENCE,
  caseDe,
  chemins,
  hauteurDe,
  placeDans,
  points,
} from '../../src/interface/modes/tiroirs/mixage/pieces/courbe';
import { largeurDe } from '../../src/interface/modes/tiroirs/mixage/pieces/largeur';
import { BARRES, PLANCHER, barresDe } from '../../src/interface/modes/tiroirs/mixage/pieces/tranches';
import { morceau } from './morceau';

describe('les barres d’un spectre', () => {
  const bandes = (db: number): number[] => Array.from({ length: 56 }, () => db);

  it('sans spectre, rien ; dans le silence, des barres à zéro', () => {
    expect(barresDe([])).toEqual([]);
    expect(barresDe(bandes(SILENCE))).toEqual(Array.from({ length: BARRES }, () => 0));
  });

  it('0 dB remplit la barre, le plancher la laisse à un moignon', () => {
    expect(barresDe(bandes(0))[0]).toBeCloseTo(1);
    expect(barresDe(bandes(6))[0]).toBe(1);
    expect(barresDe(bandes(PLANCHER / 2))[0]).toBeCloseTo(0.5);
    expect(barresDe(bandes(PLANCHER - 20))[0]).toBe(0.05);
  });

  it('une bande seule monte sa barre, et elle seule', () => {
    const b = bandes(SILENCE);
    b[0] = -6;
    const barres = barresDe(b);
    expect(barres[0]).toBeGreaterThan(0.5);
    expect(barres.slice(1).every((x) => x === 0)).toBe(true);
  });
});

describe('la courbe de l’intensité', () => {
  const projet = morceau();
  const total = mesuresDuMorceau(projet);
  const deroule = (scene: number, pas_scene: number): MsgDeroule => ({
    type: 'deroule',
    lecture: 1,
    fini: 0,
    scene,
    mesure: Math.floor(pas_scene / 16),
    mesures: mesuresDe(projet, scene),
    pas_scene,
    suivante: scene + 1,
    demandee: 0,
    reste: 0,
  });

  it('la place est celle des mesures passées, scène après scène', () => {
    expect(placeDans(projet, deroule(0, 0))).toBe(0);
    expect(placeDans(projet, deroule(1, 0))).toBeCloseTo(mesuresDe(projet, 0) / total);
    expect(placeDans(projet, deroule(1, 32))).toBeCloseTo((mesuresDe(projet, 0) + 2) / total);
    expect(placeDans(projet, deroule(0, total * 32))).toBe(1);
  });

  it('une case par 1/120 ; la fin est dans la dernière', () => {
    expect(CASES).toBe(120);
    expect(caseDe(0)).toBe(0);
    expect(caseDe(0.5)).toBe(60);
    expect(caseDe(1)).toBe(CASES - 1);
  });

  it('la référence est à 20 pixels du haut ; plus fort monte, plus faible descend, sans sortir du dessin', () => {
    expect(hauteurDe(REFERENCE, 150)).toBe(20);
    expect(hauteurDe(-10, 150)).toBeLessThan(20);
    expect(hauteurDe(-24, 150)).toBeGreaterThan(20);
    expect(hauteurDe(20, 150)).toBe(2);
    expect(hauteurDe(-90, 150)).toBe(142);
  });

  it('les cases sans mesure ou muettes sont sautées ; le trait et son aire se suivent', () => {
    const mesures = [-20, null, SILENCE, -10];
    const pts = points(mesures, 40, 150);
    expect(pts.map(([x]) => x)).toEqual([5, 35]);
    const c = chemins(pts, 150);
    expect(c.trait).toMatch(/^M5\.0 [\d.]+L35\.0 [\d.]+$/);
    expect(c.aire.startsWith(c.trait)).toBe(true);
    expect(c.aire.endsWith('L35.0 150L5.0 150Z')).toBe(true);
    expect(chemins([], 150)).toEqual({ trait: '', aire: '' });
  });
});

describe('la largeur de la sortie', () => {
  it('la barre dit ce que les deux voies ont de différent, le mot ce qu’il en reste en mono', () => {
    expect(largeurDe(null)).toEqual({ part: 0, phase: 'mono' });
    expect(largeurDe(1)).toEqual({ part: 0, phase: 'mono' });
    expect(largeurDe(0.98).phase).toBe('mono');
    expect(largeurDe(0.75)).toEqual({ part: 0.25, phase: 'sansTrou' });
    expect(largeurDe(0)).toEqual({ part: 1, phase: 'sansTrou' });
    expect(largeurDe(-0.4)).toEqual({ part: 1, phase: 'horsPhase' });
  });
});
