// LINK : la suite que la DS donne (essais/essais.c et la même table dans PLAN-POSTS.md), à l'octave près : la 3 de la DS
// est le 0 de l'app.
import { describe, expect, it } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { lienDe } from '../../src/interface/bras/chords/lier';
import { notesDe } from '../../src/interface/etat/accords';
import { appliquer, auMorceau, importerProjet, valeurParmi, type Projet } from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const QUALITES = reglage('accord.qualite').choix;
const FONDS = reglage('accord.fondamentale').choix;
const DS: readonly (readonly [nom: string, qualite: string, renv: number, octave: number, notes: readonly number[]])[] =
  [
    ['F', 'm9', 2, 2, [53, 60, 63, 65, 67, 68]],
    ['A#', '13', 3, 1, [46, 56, 58, 62, 65, 67]],
    ['D#', 'maj9', 2, 2, [51, 58, 62, 63, 65, 67]],
    ['G#', 'maj7#11', 3, 1, [44, 55, 56, 60, 62, 63]],
    ['D', 'm7b5', 1, 2, [50, 53, 56, 60, 62]],
    ['G', '7b9', 3, 1, [43, 53, 55, 56, 59, 62]],
  ];

/** Cm9 (« + Basse », l'octave 3 de la DS) puis ceux du tableau, comme on les a écrits : ni renversés, ni déplacés. */
function laSuite(): Projet {
  let p = importerProjet(DEMO, DEMO_SDS);
  const regler = (
    rang: number,
    id: 'accord.fondamentale' | 'accord.qualite' | 'accord.voicing',
    valeur: number,
  ): void => {
    p = appliquer(p, { op: 'regler', adresse: auMorceau(id, rang), valeur }).projet;
  };
  p = appliquer(p, { op: 'regler', adresse: auMorceau('morceau.nb_accords'), valeur: DS.length + 1 }).projet;
  for (const [rang, [nom, qualite]] of [['C', 'm9'] as const, ...DS].entries()) {
    for (const id of ['accord.renversement', 'accord.octave'] as const) {
      p = appliquer(p, { op: 'regler', adresse: auMorceau(id, rang), valeur: 0 }).projet;
    }
    regler(rang, 'accord.fondamentale', FONDS.indexOf(nom));
    regler(rang, 'accord.qualite', QUALITES.indexOf(qualite));
    regler(rang, 'accord.voicing', 3);
  }
  return p;
}

describe('LINK', () => {
  it('donne les accords de la DS, l’un après l’autre', () => {
    let p = laSuite();
    for (const [i, [, qualite, renv, octave, notes]] of DS.entries()) {
      const rang = i + 1;
      const avant = p.morceau.accords[rang] ?? {};
      const lien = lienDe(p, rang);
      expect(lien.suivant).toBe((rang + 1) % (DS.length + 1));
      if (lien.operation !== null) p = appliquer(p, lien.operation).projet;
      const a = p.morceau.accords[rang] ?? {};
      const v = (id: 'accord.renversement' | 'accord.octave' | 'accord.fondamentale' | 'accord.duree'): number =>
        valeurParmi(a, reglage(id));
      expect([v('accord.renversement'), v('accord.octave') + 3], qualite).toEqual([renv, octave]);
      expect(notesDe(a), qualite).toEqual(notes);
      expect((notesDe(a)[0] ?? 0) % 12).toBe(v('accord.fondamentale'));
      expect(v('accord.duree')).toBe(valeurParmi(avant, reglage('accord.duree')));
      expect(valeurParmi(a, reglage('accord.qualite'))).toBe(QUALITES.indexOf(qualite));
    }
  });

  it('le premier se relie au dernier, et un accord seul ne change pas', () => {
    const p = laSuite();
    expect(lienDe(p, 0).suivant).toBe(1);
    expect(lienDe(p, 0).accord).not.toBe(p.morceau.accords[0]);
    const seul = appliquer(p, { op: 'regler', adresse: auMorceau('morceau.nb_accords'), valeur: 1 }).projet;
    expect(lienDe(seul, 0)).toMatchObject({ operation: null, suivant: 0 });
  });
});
