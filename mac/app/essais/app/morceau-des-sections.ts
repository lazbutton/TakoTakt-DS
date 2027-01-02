// Un morceau à plusieurs bras et plusieurs sections, pour les essais de la carte (S820). Rien d'un vrai morceau : la démo de
// la DS, des bras de plus, et des sections qui jouent tantôt le même motif, tantôt un autre, tantôt rien.
import { appliquer, auMorceau, reglageDeScene, variationDeScene, type Operation, type Projet } from '../../src/modele';
import { laDemoReprise } from './parcours';

const NOMS = ['INTRO', 'VERSE', 'BREAK', 'DROP', 'BUILD', 'DROP 2', 'BRIDGE', 'HOOK', 'VERSE 2', 'RISE', 'PEAK', 'FALL', 'CALM', 'DROP 3', 'TAIL', 'OUTRO']; // prettier-ignore
const MESURES = [8, 16, 8, 16, 4, 16, 8, 8, 16, 4, 16, 8, 8, 16, 4, 8];

export function morceauDesSections(sections: number, bras = 5): Projet {
  let p = laDemoReprise();
  const faire = (o: Operation): void => void (p = appliquer(p, o).projet);
  const regler = (id: Parameters<typeof auMorceau>[0], rang: number, valeur: number): void =>
    faire({ op: 'regler', adresse: auMorceau(id, rang), valeur });
  for (let n = p.places.length; n < bras; n++)
    faire({ op: 'ajouter_piste', sorte: n % 2 === 0 ? 'melodie' : 'arpege' });
  const neuves = p.places.slice(5);
  // Un bras neuf n'a pas de notes : il prend celles de la basse, un pas plus loin chacun.
  const basse = p.pistes[1]?.pas ?? [];
  for (const [i, tranche] of neuves.entries())
    faire({ op: 'poser_pas', tranche, rang: 0, pas: basse.map((_, k) => basse[(k + 3 * i + 1) % 32] ?? basse[0]!) }); // eslint-disable-line @typescript-eslint/no-non-null-assertion
  regler('morceau.nb_scenes', 0, sections);
  regler('morceau.depart', 0, 0);
  for (let s = 0; s < sections; s++) {
    faire({ op: 'nommer', cible: { quoi: 'scene', rang: s }, nom: NOMS[s] ?? '' });
    regler('scene.cycle', s, MESURES[s] ?? 8);
    for (const [i, t] of p.places.entries()) {
      const [joue, lettre] = [reglageDeScene(t), variationDeScene(t)];
      if (joue !== null) regler(joue, s, (s * 5 + i * 3) % 7 === 0 ? 0 : 1);
      if (lettre !== null) regler(lettre, s, 1);
    }
  }
  return p;
}
