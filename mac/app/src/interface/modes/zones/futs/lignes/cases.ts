// Ce que montre chaque case d'une ligne, sans écran : la frappe écrite, et ce qu'Energy et un fill y changent (jeuDuKit).
// Des fonctions pures. Une case qui dit la même chose se garde (poseListe) : une frappe ne redessine que la sienne.
import { reglage, reglageNomme } from '../../../../../gen/registre';
import { lireCible, PAS_VIDE, valeurParmi, type Pas } from '../../../../../modele';
import type { GrilleDePiste } from '../../grille/lois/grille';

/** D'où vient ce qu'on voit : écrit, ajouté par l'énergie, tu par elle, joué par le fill. */
export type Genre = 'vide' | 'ecrit' | 'ajoute' | 'retire' | 'fill';

/** Ce que joue un fût à un pas (jeuDuKit) ; « pas » : celui de sa boucle. */
export interface Jouee {
  readonly genre: Exclude<Genre, 'vide'>;
  readonly force: number;
  readonly coups: number;
  /** La hauteur que lui donne un fill, en demi-tons. */
  readonly tune?: number;
}
/** Le jeu d'un fût : ce qu'il joue au pas k du motif ; null : rien. */
export type JeuDUnFut = (k: number) => Jouee | null;

export interface CaseDeFut {
  readonly c: number;
  readonly genre: Genre;
  /** Sa boucle est finie : elle redit un pas d'avant. */
  readonly redit: boolean;
  /** De 0 à 1. */
  readonly force: number;
  readonly coups: number;
  /** De 0 à 1 ; 1 : toujours. */
  readonly chance: number;
  /** En pas : son avance (moins de 0) ou son retard. */
  readonly decale: number;
  readonly verrou: boolean;
}

/** Ce verrou s'entend-il sur ce fût ? Un réglage de fût nomme le sien (« fut_huit.accord@5 ») ; celui d'un autre n'y fait
 * rien. */
function duFut(cible: string, fut: number): boolean {
  const { id, rang } = lireCible(cible);
  return reglageNomme(id)?.portee !== 'fut' || rang === fut;
}

/** Les cases d'un fût, de la colonne 0 à la dernière montrée. « debut » : le premier pas montré ; « pasMs » : ce que dure
 * un pas. */
export function casesDuFut(
  g: GrilleDePiste,
  fut: number,
  debut: number,
  colonnes: number,
  pasMs: number,
  jeu: JeuDUnFut | null,
): CaseDeFut[] {
  const longueur = g.longueurDe(fut);
  return Array.from({ length: colonnes }, (_, c) => {
    const k = debut + c;
    const p: Pas = g.pasA(k, fut) ?? PAS_VIDE;
    const redit = k >= longueur;
    const ecrite = g.actif(p);
    const j: Jouee | null =
      jeu === null
        ? ecrite
          ? { genre: 'ecrit', force: g.valeur(p, 'velocite'), coups: g.valeur(p, 'roulement') }
          : null
        : jeu(k);
    if (j === null) return { c, genre: 'vide', redit, force: 0, coups: 1, chance: 1, decale: 0, verrou: false };
    // Un fantôme et un fill ne portent rien de ce qui est écrit là.
    const sienne = ecrite && j.genre === 'ecrit';
    return {
      c,
      genre: j.genre,
      redit,
      force: Math.min(j.force / 100, 1),
      coups: j.coups,
      chance: sienne ? g.valeur(p, 'chance') / 100 : 1,
      decale: sienne ? valeurParmi(p.reglages, reglage('frappe.decalage')) / pasMs : 0,
      verrou: sienne && Object.keys(p.verrous).some((cible) => duFut(cible, fut)),
    };
  });
}
