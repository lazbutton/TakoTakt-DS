// Jouer à la main : les touches du Mac, les notes tenues, les niveaux qui redescendent.
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DO_DU_DEPART,
  futDeLaTouche,
  noteDeLaTouche,
  octaveDeLaTouche,
} from '../../src/interface/ecrans/morceau/clavierMac';
import { Jeu } from '../../src/interface/etat/jeu.svelte';
import { Niveaux, placeDuNiveau, SILENCE } from '../../src/interface/etat/niveaux.svelte';
import type { MessageDeLInterface } from '../../src/pont/api';

afterEach(() => void vi.unstubAllGlobals());

describe('le clavier du Mac', () => {
  it('fait un piano : les blanches au milieu, les noires au-dessus', () => {
    const joue = (code: string): number | null => noteDeLaTouche(code, DO_DU_DEPART);
    expect(['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyK'].map(joue)).toEqual([60, 61, 62, 63, 64, 65, 72]);
    expect(['KeyR', 'KeyI', 'KeyZ', 'Digit1', 'toString'].map(joue)).toEqual([null, null, null, null, null]);
    expect(noteDeLaTouche('Semicolon', 120)).toBeNull();
  });
  it('change d’octave, sans sortir du clavier MIDI', () => {
    expect(octaveDeLaTouche('KeyX', 60)).toBe(72);
    expect(octaveDeLaTouche('KeyZ', 0)).toBe(0);
    expect(octaveDeLaTouche('KeyX', 108)).toBe(108);
    expect(octaveDeLaTouche('KeyA', 60)).toBeNull();
  });
  it('frappe les fûts de gauche à droite', () => {
    expect(['KeyA', 'KeyS', 'KeyD', 'KeyW'].map(futDeLaTouche)).toEqual([0, 1, 2, null]);
  });
});

describe('les notes tenues', () => {
  const monter = (): { jeu: Jeu; partis: MessageDeLInterface[] } => {
    const partis: MessageDeLInterface[] = [];
    return { jeu: new Jeu((m) => partis.push(m) > 0), partis };
  };
  it('une note tenue par deux doigts s’arrête au second', () => {
    const { jeu, partis } = monter();
    jeu.jouer(1, 60, 100);
    jeu.jouer(1, 60, 90);
    jeu.relacher(60);
    expect(jeu.notes).toEqual([60]);
    jeu.relacher(60);
    jeu.relacher(60);
    expect(jeu.notes).toEqual([]);
    expect(partis.map((m) => (m.type === 'note' ? [m.tranche, m.note, m.velocite] : m.type))).toEqual([
      [1, 60, 100],
      [1, 60, 90],
      [1, 60, 0],
    ]);
  });
  it('se relâche sur la piste où elle a commencé', () => {
    const { jeu, partis } = monter();
    jeu.jouer(1, 60, 100);
    jeu.jouer(2, 64, 100);
    jeu.relacher(60);
    expect(partis.at(-1)).toEqual({ type: 'note', tranche: 1, note: 60, velocite: 0 });
  });
  it('tout lâcher ne dit rien quand rien n’est tenu', () => {
    const { jeu, partis } = monter();
    jeu.toutLacher();
    expect(partis).toEqual([]);
    jeu.jouer(0, 60, 100);
    jeu.toutLacher();
    expect(partis.at(-1)).toEqual({ type: 'tout_relacher' });
    expect(jeu.notes).toEqual([]);
  });
});

describe('les niveaux', () => {
  it('montent d’un coup, redescendent doucement, puis la boucle s’arrête', () => {
    let image: ((t: number) => void) | null = null;
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => {
      image = f;
      return 1;
    });
    let t = 0;
    const suivante = (): boolean => {
      const f = image;
      image = null;
      f?.((t += 16));
      return f !== null;
    };
    const n = new Niveaux();
    const dire = (db: number): void =>
      n.prendre({
        type: 'niveaux',
        tranches: Array.from({ length: 8 }, () => ({ crete_g: db, crete_d: db - 6, rms_g: db, rms_d: db })),
        futs: [],
        intensite: -200,
        intensite_morceau: -200,
        vraie_crete: -200,
      });
    dire(-6);
    suivante();
    expect(n.tranches[7]).toEqual([-6, -12]);
    dire(SILENCE);
    suivante();
    suivante();
    const [g = 0] = n.tranches[0] ?? [];
    expect(g).toBeLessThan(-6);
    expect(g).toBeGreaterThan(-9);
    let images = 0;
    while (suivante()) images++;
    // 42 dB à 40 dB par seconde : une seconde d'images, et plus rien ne tourne.
    expect(images).toBeGreaterThan(50);
    expect(images).toBeLessThan(80);
    expect(n.tranches[0]).toEqual([SILENCE, SILENCE]);
    expect(n.crete).toBe(-6);
    n.recommencer();
    expect(n.crete).toBe(SILENCE);
  });
  it('ont leur place sur les diodes', () => {
    expect([0, -24, -48, -200, 6].map(placeDuNiveau)).toEqual([1, 0.5, 0, 0, 1]);
  });
});
