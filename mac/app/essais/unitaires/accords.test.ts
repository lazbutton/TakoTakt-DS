// Les accords de l'interface sont ceux de la DS.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { accordAuPas, gabaritsDe, nomDeLAccord, notesDe, progression } from '../../src/interface/etat/accords';
import { importerProjet } from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const { noms } = JSON.parse(readFileSync(join(import.meta.dirname, 'noms-accords.json'), 'utf8')) as { noms: string[] };

it('chaque accord porte le nom que la DS lui donne', () => {
  const qualites = reglage('accord.qualite').choix.length;
  expect(noms).toHaveLength(qualites * 16);
  noms.forEach((nom, i) => {
    const qualite = Math.floor(i / 16);
    const accord = {
      'accord.fondamentale': qualite % 12,
      'accord.qualite': qualite,
      'accord.renversement': Math.floor(i / 4) % 4,
      'accord.voicing': i % 4,
    };
    expect(nomDeLAccord(accord), JSON.stringify(accord)).toBe(nom);
  });
});

it('les notes : B maj7 à l’octave 0, et une octave plus bas', () => {
  const bmaj7 = { 'accord.fondamentale': 11, 'accord.qualite': 3 };
  expect(notesDe(bmaj7)).toEqual([71, 75, 78, 82]);
  expect(notesDe({ ...bmaj7, 'accord.octave': -1 })).toEqual([59, 63, 66, 70]);
});

describe('la progression', () => {
  const demo = progression(importerProjet(DEMO, DEMO_SDS));

  it('de la démo', () => {
    expect(demo).toEqual([
      { nom: 'Bmaj7', duree: 8 },
      { nom: 'Bm7', duree: 4 },
      { nom: 'D', duree: 4 },
    ]);
  });

  it('dit l’accord, le suivant, et dans combien de temps ; elle tourne', () => {
    const a = (pas: number): string => {
      const v = accordAuPas(demo, pas);
      return `${v?.nom} > ${v?.suivant?.nom} ${v?.suivant?.dans}`;
    };
    expect(a(0)).toBe('Bmaj7 > Bm7 8');
    expect(a(1)).toBe('Bmaj7 > Bm7 8');
    expect(a(4)).toBe('Bmaj7 > Bm7 7');
    expect(a(31.9)).toBe('Bmaj7 > Bm7 1');
    expect(a(33)).toBe('Bm7 > D 4');
    expect(a(63)).toBe('D > Bmaj7 1');
    expect(a(64)).toBe('Bmaj7 > Bm7 8');
    expect(gabaritsDe(demo).map((g) => g.suivant?.dans)).toEqual([8, 4, 4]);
  });

  it('un accord redit n’est pas un changement ; un accord seul n’a pas de suivant', () => {
    const deux = [
      { nom: 'C', duree: 4 },
      { nom: 'C', duree: 2 },
      { nom: 'F', duree: 4 },
    ];
    expect(accordAuPas(deux, 4)).toEqual({ nom: 'C', suivant: { nom: 'F', dans: 5 } });
    expect(accordAuPas([{ nom: 'C', duree: 4 }], 9)).toEqual({ nom: 'C', suivant: null });
    expect(accordAuPas([], 0)).toBeNull();
  });
});
