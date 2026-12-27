// Les gestes de la chaîne d'effets (ecrans/effets/chaine.ts), sur un vrai projet et son historique :
// poser, remplacer, déplacer, retirer, couper, chacun avec son annulation.
import { describe, expect, it } from 'vitest';

import {
  couper,
  deplacer,
  estAllume,
  poser,
  premierLibre,
  retirer,
} from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/chaine';
import { Historique, projetNeuf, type Operation, type Projet } from '../../src/modele';

const PISTE = 1;
const chaineDe = (p: Projet): (string | null)[] => (p.pistes[PISTE]?.effets ?? []).map((e) => e?.sorte ?? null);
const cibles = (p: Projet): string[] => (p.pistes[PISTE]?.son.fils ?? []).flatMap((f) => (f === null ? [] : [f.cible]));

/** Saturation, Écho et Réverbe aux emplacements 0, 1 et 2, un fil sur le gain de la première. */
function prete(): Historique {
  const h = new Historique(projetNeuf('essai'));
  ['saturation', 'echo', 'reverbe'].forEach((sorte, i) => h.faire(poser(PISTE, i, sorte)));
  const fil = { source: 'macro1', cible: 'saturation.gain', reglages: { 'fil.quantite': 20 } };
  h.faire({ op: 'poser_fil', tranche: PISTE, rang: 0, fil });
  return h;
}

const VIDE = [null, null, null, null, null];

/** Fait l'opération, l'annule, et dit que le projet est redevenu le même. */
function aller(h: Historique, o: Operation | null): Projet {
  if (o === null) throw new Error('rien à faire');
  const avant = h.projet;
  h.faire(o);
  const apres = h.projet;
  h.annuler();
  expect(h.projet).toEqual(avant);
  h.retablir();
  expect(h.projet).toEqual(apres);
  return apres;
}

describe('la chaîne d’effets', () => {
  it('pose un effet à ses valeurs par défaut, et remplace celui qui y est', () => {
    const h = prete();
    expect(premierLibre(h.projet.pistes[PISTE]?.effets ?? [])).toBe(3);
    const p = aller(h, poser(PISTE, 3, 'chorus'));
    expect(p.pistes[PISTE]?.effets[3]).toEqual({ sorte: 'chorus', reglages: {} });
    const q = aller(h, poser(PISTE, 0, 'pli'));
    expect(chaineDe(q).slice(0, 4)).toEqual(['pli', 'echo', 'reverbe', 'chorus']);
    // Le fil visait la Saturation : il part avec elle.
    expect(cibles(q)).toEqual([]);
  });

  it('retire un effet sans bouger les autres', () => {
    const h = prete();
    const p = aller(h, retirer(PISTE, 1));
    expect(chaineDe(p)).toEqual(['saturation', null, 'reverbe', ...VIDE]);
    expect(cibles(p)).toEqual(['saturation.gain']);
  });

  it('coupe et rallume, d’une annulation chacun', () => {
    const h = prete();
    const effet = (): NonNullable<NonNullable<Projet['pistes'][number]>['effets'][number]> => {
      const e = h.projet.pistes[PISTE]?.effets[1];
      if (!e) throw new Error('pas d’effet');
      return e;
    };
    expect(estAllume(effet())).toBe(true);
    aller(h, couper(PISTE, 1, effet()));
    expect(estAllume(effet())).toBe(false);
    aller(h, couper(PISTE, 1, effet()));
    expect(estAllume(effet())).toBe(true);
  });

  it('échange avec un voisin', () => {
    const h = prete();
    const p = aller(h, deplacer(PISTE, h.projet.pistes[PISTE]?.effets ?? [], 0, 1));
    expect(chaineDe(p)).toEqual(['echo', 'saturation', 'reverbe', ...VIDE]);
    expect(cibles(p)).toEqual(['saturation.gain@1']);
  });

  it('glisse ceux d’entre les deux quand la place est prise', () => {
    const h = prete();
    const p = aller(h, deplacer(PISTE, h.projet.pistes[PISTE]?.effets ?? [], 0, 2));
    expect(chaineDe(p)).toEqual(['echo', 'reverbe', 'saturation', ...VIDE]);
    expect(cibles(p)).toEqual(['saturation.gain@2']);
  });

  it('va sur une place vide lointaine sans que les autres bougent, d’une seule annulation', () => {
    const h = prete();
    const p = aller(h, deplacer(PISTE, h.projet.pistes[PISTE]?.effets ?? [], 0, 6));
    expect(chaineDe(p)).toEqual([null, 'echo', 'reverbe', null, null, null, 'saturation', null]);
    expect(cibles(p)).toEqual(['saturation.gain@6']);
    // Et dans l'autre sens.
    const q = aller(h, deplacer(PISTE, p.pistes[PISTE]?.effets ?? [], 6, 0));
    expect(chaineDe(q)).toEqual(['saturation', 'echo', 'reverbe', ...VIDE]);
    expect(cibles(q)).toEqual(['saturation.gain']);
  });

  it('ne fait rien sur place, hors de la chaîne, ou depuis un emplacement vide', () => {
    const c = prete().projet.pistes[PISTE]?.effets ?? [];
    for (const [de, vers] of [
      [1, 1],
      [0, -1],
      [0, 8],
      [5, 0],
    ] as const) {
      expect(deplacer(PISTE, c, de, vers)).toBeNull();
    }
  });
});
