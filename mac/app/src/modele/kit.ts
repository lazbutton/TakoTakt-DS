// Les sons de batterie que l'app sait poser : ce qu'écrit le choix d'un modèle sur un fût, et le kit d'un projet
// neuf. Les valeurs sont celles de mac/moteur/src/batterie/modeles.json, fabriqué par le moteur.
import modeles from '../../../moteur/src/batterie/modeles.json';
import { FUTS, reglageNomme } from '../gen/registre';

const MODELES = modeles.futs as unknown as Readonly<Record<string, readonly Readonly<Record<string, number>>[]>>;

/** Ce que le choix de ce modèle pose sur ce fût. */
export const entreeDuModele = (fut: number, modele: number): Readonly<Record<string, number>> =>
  MODELES[FUTS[fut]?.[0] ?? '']?.[modele] ?? {};

/** Le modèle de chaque fût dans un projet neuf : Kick Rond, Caisse Claire et Charley 808, les sons de la DS tels
 * quels ; Ouvert Long, Clap Salle, Tom Peau, Perc Bois et Ride Cloche, de l'Atelier. */
export const KIT_DE_DEPART: readonly number[] = [0, 0, 0, 4, 4, 4, 4, 4];

/** Les réglages d'un fût du kit de départ, sa note à part ; comme dans un fichier, les seuls écarts aux valeurs par
 * défaut. Les deux charleys s'étouffent l'un l'autre. */
export function futDeDepart(fut: number): Readonly<Record<string, number>> {
  const tout = { ...entreeDuModele(fut, KIT_DE_DEPART[fut] ?? 0), 'fut.groupe': modeles.groupes[fut] ?? 0 };
  return Object.fromEntries(Object.entries(tout).filter(([id, v]) => v !== reglageNomme(id)?.defaut));
}
