// Ce que les dessins des pages Contrôleurs relisent des lumières des rôles (S112, feuilles/manettes/compo/lampes.ts) :
// un pad de l'APC rend la teinte de sa piste parmi les huit, les pads du MiniLab leurs couleurs. Les messages
// eux-mêmes viennent des rôles (modele/manettes/compo/), essayés par compo-manettes.test.ts.
import { describe, expect, it } from 'vitest';

import { lireApcDeCompo, lireMinilabDeCompo } from '../../src/interface/feuilles/manettes/compo/lampes';
import { direMessage, enHexa } from '../../src/interface/feuilles/manettes/message';
import { MANETTES_PAGES } from '../../src/interface/textes/manettes-pages';
import { commandeDe, depuisOctets, type Lumiere, type NomAppareil } from '../../src/modele/manettes';
import { teinteApc, TEINTES } from '../../src/modele/manettes/compo/teintes';
import { REGLAGES } from '../../src/modele/manettes/types';
import { rvb } from '../../src/modele/manettes/palette';
import { BLANC, CITRON, ROUGE, VERT } from '../../src/modele/manettes/teintes';

const T = MANETTES_PAGES.dernier;
const NOMS = Object.keys(TEINTES) as (keyof typeof TEINTES)[];
/** Une lumière d'un pad du MiniLab : ses trois couleurs, de 0 à 127, aux octets 10 à 12. */
const duMinilab = (cle: string, hex: string, force: number): Lumiere => ({
  cle,
  octets: [...Array.from({ length: 10 }, () => 0), ...rvb(hex).map((x) => Math.round((x >> 1) * force)), 0xf7],
});

describe('les lumières des rôles, relues pour les dessins', () => {
  it('un pad de l’APC rend la teinte de sa piste, les huit ; le blanc d’un pas tenu, blanc', () => {
    const pads = NOMS.map((t, n): Lumiere => ({ cle: `pad ${n}`, octets: [0x96, n, teinteApc(t)] }));
    const lus = lireApcDeCompo(pads, 1).pads;
    expect(NOMS.map((_, n) => lus[n]?.teinte)).toEqual(NOMS);
    const blanc = lireApcDeCompo([{ cle: 'pad 9', octets: [0x96, 9, 3] }], 1).pads[9];
    expect(blanc?.teinte).toBe('blanc');
    expect(lus[8]).toBeNull();
  });

  it('un pad B du MiniLab : la scène qui joue, la demandée, les autres', () => {
    const b = lireMinilabDeCompo([
      duMinilab('b 0', VERT, 0.75),
      duMinilab('b 1', CITRON, 0.75),
      duMinilab('b 2', VERT, 0.3),
    ]).b;
    expect(b.slice(0, 3).map((l) => l?.teinte)).toEqual(['vert', 'citron', 'vert']);
    expect(b[0]?.force).toBeGreaterThan(b[2]?.force ?? 1);
    expect(b[3]).toBeNull();
  });

  it('avec Shift : Compo ou Live en rose, stop et tap en blanc, lecture en vert, garder en rouge', () => {
    const vus = lireMinilabDeCompo([
      duMinilab('shift 3', TEINTES.rose, 0.8),
      duMinilab('shift 4', BLANC, 0.15),
      duMinilab('shift 5', VERT, 0.25),
      duMinilab('shift 6', ROUGE, 0.8),
    ]).shift;
    expect([3, 4, 5, 6].map((k) => vus[k]?.teinte)).toEqual(['rose', 'blanc', 'vert', 'rouge']);
    expect(vus[0]).toBeNull();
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
