// La chaîne d'effets telle que le mixage la montre (ecrans/mixage/chaine.ts).
import { describe, expect, it } from 'vitest';

import { MODULES } from '../../src/gen/registre';
import {
  bibliotheque,
  busDe,
  mouille,
  nomDEffet,
  placeLibre,
  posees,
  premier,
  voisin,
} from '../../src/interface/modes/tiroirs/mixage/pieces/chaine';
import { importerProjet, type Effet } from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const effet = (sorte: string): Effet => ({ sorte, reglages: {} });
const [A, B, C] = [effet('chorus'), effet('phaser'), effet('echo')];

describe('les emplacements', () => {
  it('on ne montre que les effets posés, avec leur place', () => {
    expect(posees([null, A, null, B])).toEqual([
      { rang: 1, effet: A },
      { rang: 3, effet: B },
    ]);
    expect(premier([null, A, B], 'phaser')).toEqual({ rang: 2, effet: B });
    expect(premier([A], 'echo')).toBeUndefined();
  });

  it('un effet de plus va après le dernier, sinon dans le premier trou, sinon nulle part', () => {
    expect(placeLibre([null, null])).toBe(0);
    expect(placeLibre([null, A, null, null])).toBe(2);
    expect(placeLibre([null, A, B])).toBe(0);
    expect(placeLibre([A, B, C])).toBeNull();
  });

  it('monter et descendre échangent avec l’effet posé voisin, par-dessus les trous', () => {
    const effets = [A, null, B, null, C];
    expect(voisin(effets, 2, -1)).toBe(0);
    expect(voisin(effets, 2, 1)).toBe(4);
    expect(voisin(effets, 0, -1)).toBeNull();
    expect(voisin(effets, 4, 1)).toBeNull();
    expect(voisin(effets, 1, 1)).toBeNull();
  });

  it('les huit tranches ont chacune leur chaîne', () => {
    const p = importerProjet(DEMO, DEMO_SDS);
    expect(busDe(p, 0)).toBe(p.pistes[0]);
    expect(busDe(p, 4)).toBe(p.pistes[4]);
    expect(busDe(p, 5)).toBe(p.retours[0]);
    expect(busDe(p, 6)).toBe(p.retours[1]);
    expect(busDe(p, 7)).toBe(p.general);
  });
});

describe('la bibliothèque', () => {
  it('propose chaque effet du registre une fois, famille par famille', () => {
    const b = bibliotheque();
    const effets = MODULES.filter((m) => m.famille !== null);
    expect([...b.sortes].sort()).toEqual(effets.map((m) => m.module).sort());
    expect(b.noms).toHaveLength(b.sortes.length);
    // Chaque famille d'un seul tenant : une coupure à chaque changement, et à chaque changement seulement.
    const famille = (s: string): string => effets.find((m) => m.module === s)?.famille ?? '';
    const changements = b.sortes.flatMap((s, i) => (i > 0 && famille(s) !== famille(b.sortes[i - 1] ?? '') ? [i] : []));
    expect(b.traits).toEqual(changements);
    expect(famille(b.sortes[0] ?? '')).toBe('Dynamics');
  });

  it('dit le nom d’un effet ; une sorte inconnue garde la sienne', () => {
    expect(nomDEffet('echo')).toBe('Echo');
    expect(nomDEffet('mystere')).toBe('mystere');
  });
});

describe('un effet posé sur un retour', () => {
  it('l’écho et la réverbe y sont tout entiers mouillés, ailleurs non', () => {
    expect(mouille(5, 'echo')).toEqual({ 'echo.melange': 100 });
    expect(mouille(6, 'reverbe')).toEqual({ 'reverbe.melange': 100 });
    expect(mouille(1, 'reverbe')).toEqual({});
    expect(mouille(5, 'chorus')).toEqual({});
  });
});
