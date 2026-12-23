// Les pages Contrôleurs (S72), sans écran : les lumières d'un appareil relues de leurs octets, et le dernier message dit
// en clair. L'interface : essais/app/grille-manettes-pages.test.ts.
import { describe, expect, it } from 'vitest';

import { EFFETS, lireApc, lireMinilab } from '../../src/interface/feuilles/manettes/lampes';
import { direMessage, enHexa } from '../../src/interface/feuilles/manettes/message';
import { MANETTES_PAGES } from '../../src/interface/textes/manettes-pages';
import { commandeDe, depuisOctets, type NomAppareil } from '../../src/modele/manettes';
import { niveau, TEINTES_APC } from '../../src/modele/manettes/apc';
import { REGLAGES } from '../../src/modele/manettes/types';

const T = MANETTES_PAGES.dernier;

describe('les lumières relues', () => {
  it('un pad de l’APC rend sa teinte et sa force, à la lumière réglée', () => {
    for (const lumiere of [0, 0.75, 1]) {
      const octets = [0x90 | niveau(1, lumiere), 9, TEINTES_APC[0] ?? 0];
      const v = lireApc([{ cle: 'pad 9', octets }], lumiere);
      expect(v.pads[9]).toEqual({ teinte: 'rose', force: 1 });
      expect(v.pads[8]).toBeNull();
    }
    const faible = lireApc([{ cle: 'pad 0', octets: [0x90, 0, TEINTES_APC[1] ?? 0] }], 1);
    expect(faible.pads[0]?.teinte).toBe('bleu');
    expect(faible.pads[0]?.force).toBeLessThan(0.2);
  });

  it('un pad du MiniLab au repos prend la teinte de son effet, tenu il est blanc', () => {
    const lumiere = (cle: string, r: number, g: number, b: number) => ({
      cle,
      octets: [0xf0, 0, 0x20, 0x6b, 0x7f, 0x42, 2, 2, 0x16, 0, r, g, b, 0xf7],
    });
    const v = lireMinilab([lumiere('a 0', 100, 20, 20), lumiere('a 1', 126, 126, 127), lumiere('b 2', 0, 0, 0)]);
    expect(v.a[0]?.teinte).toBe(EFFETS[0]);
    expect(v.a[1]?.teinte).toBe('blanc');
    expect(v.b[2]).toBeNull();
  });
});

describe('le dernier message, en clair', () => {
  const dire = (appareil: NomAppareil, octets: number[]): string => {
    const m = depuisOctets({ appareil }, octets);
    return direMessage(appareil, {
      octets,
      commande: m !== null && 'numero' in m ? commandeDe(m, REGLAGES) : null,
    });
  };

  it('dit ce qui a été touché, rangées depuis le haut', () => {
    expect(dire('apc', [0x90, 56, 127])).toBe(`${T.pads(1, 1)}, ${T.enfonce}`);
    expect(dire('apc', [0x80, 0, 0])).toBe(`${T.pads(8, 1)}, ${T.relache}`);
    expect(dire('apc', [0xb0, 56, 90])).toBe(`${T.general}, ${T.valeur(90)}`);
    expect(dire('minilab', [0x99, 44, 100])).toBe(`${T.padMinilab('B', 1)}, ${T.enfonce}`);
    expect(dire('minilab', [0xa9, 36, 70])).toBe(`${T.padMinilab('A', 1)}, ${T.pression(70)}`);
  });

  it('écrit les octets en hexadécimal', () => {
    expect(enHexa([0x90, 11, 127])).toBe('90 0B 7F');
  });
});
