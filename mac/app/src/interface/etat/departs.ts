// Les sons d'un morceau neuf : lus dans l'app, puis donnés au modèle (modele/departs.ts). Ni écran ni état.
import { EMPTY, projetDuDepart, type Depart, type FichierSon, type Projet } from '../../modele';
import { lireUsine } from '../ecrans/sonotheque/sources';

/** Les fichiers de ces sons. Celui qui ne se lit pas manque, et le journal le dit : le morceau s'ouvre sans lui. */
export async function sonsDuDepart(d: Depart): Promise<ReadonlyMap<string, FichierSon>> {
  const lus = await Promise.all(
    d.pistes.map(async ({ son }): Promise<readonly [string, FichierSon] | null> => {
      try {
        return [son, await lireUsine(son)];
      } catch (e) {
        console.warn(`${son} : ${String(e)}`);
        return null;
      }
    }),
  );
  return new Map(lus.filter((l) => l !== null));
}

/** Le morceau de ce départ, sans une note. */
export const projetNeufDe = async (d: Depart): Promise<Projet> => projetDuDepart(d, await sonsDuDepart(d));

/** « Empty » : cinq pistes, chacune avec un vrai son. */
export const projetVide = (): Promise<Projet> => projetNeufDe(EMPTY);
