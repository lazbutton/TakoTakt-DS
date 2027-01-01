// Taper une valeur dans la fenêtre du Mac, sans écran : ce qu'on tape est ce qu'on lit ensuite, là où c'est la valeur du
// registre comme là où une molette se lit autrement ; ce qui ne se comprend pas ne change rien, ce qui dépasse s'arrête.
import { describe, expect, it } from 'vitest';

import { montrer, type Montre } from '../../src/interface/bras/sound/montre';
import { casesDuLfo } from '../../src/interface/bras/sound/mouvement';
import { duBras } from '../../src/interface/bureau/mix/reglages';
import { leMorceau } from '../../src/interface/bureau/panneaux/morceau/morceau';
import type { Groupe } from '../../src/interface/bureau/panneaux/reglage/groupe';
import { lesHuitDuFut, lesHuitDuSon } from '../../src/interface/bureau/panneaux/son/huit';
import { aTaper, operationTapee, seTape } from '../../src/interface/bureau/taper';
import {
  appliquer,
  auMorceau,
  avecLesMacros,
  avecLesMacrosDOffice,
  importerProjet,
  valeurDe,
  type Projet,
} from '../../src/modele';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { DEMO, DEMO_SDS } from './demo';

const DEPART = avecLesMacrosDOffice(importerProjet(DEMO, DEMO_SDS));
const [BASSE, KIT] = [1, 4];
const un = (id: IdReglage): Groupe => ({ lire: (p) => [montrer(p, { tranche: BASSE, rang: 0, id })] });
const lui = (g: Groupe, p: Projet, id?: string): Montre => {
  const m = g.lire(p).find((x) => id === undefined || x?.id === id);
  if (!m) throw new Error(`pas de « ${id ?? ''} »`);
  return m;
};
/** Ce réglage, une fois ce texte tapé. */
function taper(g: Groupe, texte: string, id?: string, p = DEPART): Projet {
  const m = lui(g, p, id);
  const o = operationTapee(p, m, (q) => lui(g, q, m.id), texte);
  return o === null ? p : appliquer(p, avecLesMacros(p, o)).projet;
}

describe('un réglage du registre', () => {
  const COUPURE = 'filtre1.coupure';
  const g = un(COUPURE);
  const la = (texte: string, p = DEPART): number =>
    valeurDe(taper(g, texte, undefined, p), { tranche: BASSE, rang: 0, id: COUPURE });
  it('vaut exactement ce qu’on a tapé, dans l’unité qu’on dit ou qu’on voit', () => {
    expect([la('800 Hz'), la('1.25 kHz'), la('1,5k')]).toEqual([800, 1250, 1500]);
    const haut = taper(g, '3 kHz');
    expect(la('4', haut)).toBe(4000);
    expect(la('440', taper(g, '300 Hz'))).toBe(440);
  });
  it('s’arrête au bout, et ne bouge pas de ce qui ne se comprend pas', () => {
    const { min, max } = reglage(COUPURE);
    expect([la('1 Hz'), la('99 kHz')]).toEqual([min, max]);
    expect(taper(g, 'bonjour')).toBe(DEPART);
    expect(taper(g, '12 dB')).toBe(DEPART);
  });
  it('montre son unité et ses bornes', () => {
    const p = taper(g, '1.5 kHz');
    const { texte, unite, bornes } = aTaper(p, lui(g, p), (q) => lui(g, q));
    expect([texte, unite]).toEqual(['1.5', 'kHz']);
    expect(bornes).toMatch(/^\S+ TO \S+$/);
  });
  it('le tempo prend ses dixièmes', () => {
    const p = taper(leMorceau, '128.5', 'morceau.tempo');
    expect(valeurDe(p, auMorceau('morceau.tempo'))).toBe(128.5);
  });
});

describe('une molette qui se lit autrement', () => {
  const lfo: Groupe = { lire: (p) => casesDuLfo(p, BASSE, 0) };
  const GROUPES: readonly (readonly [string, Groupe])[] = [
    ['les huit d’un son', lesHuitDuSon(BASSE)],
    ['les huit d’un fût', lesHuitDuFut(KIT, 1)],
    ['une tranche de MIX', duBras(BASSE)],
    ['un LFO', lfo],
  ];
  it.each(GROUPES)('%s : dit ce qu’on a tapé', (_, g) => {
    let vus = 0;
    for (const m of g.lire(DEPART)) {
      if (m === null || !seTape(m)) continue;
      const { bornes } = aTaper(DEPART, m, (q) => lui(g, q, m.id));
      expect(bornes, m.id).toContain(' TO ');
      const [bas, haut] = bornes.split(' TO ').map(Number);
      if (bas === undefined || haut === undefined || Number.isNaN(bas + haut) || haut - bas < 20) continue;
      for (const part of [0.25, 0.5, 0.8]) {
        const v = Math.round(bas + (haut - bas) * part);
        if (v === 0) continue;
        vus++;
        const dit = lui(g, taper(g, String(v), m.id), m.id).dit;
        expect(Number(dit), `${m.id} (${bornes}), ${v} tapé`).toBeCloseTo(v, 0);
      }
      // Au-delà du bout : le bout.
      expect(lui(g, taper(g, String(haut * 10), m.id), m.id).place, m.id).toBeCloseTo(1, 2);
    }
    expect(vus).toBeGreaterThan(0);
  });
});
