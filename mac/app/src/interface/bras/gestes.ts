// Ce qu'on fait d'un bras : le couper, l'écouter seul, régler son volume, en ajouter un, le copier, l'ôter, changer ce
// qu'il est. Les opérations du modèle, par les gestes que l'établi a déjà (etabli/pieces/pistes.ts, etabli/pistes/) :
// une annulation chacun, et la pieuvre l'annonce en haut de l'écran.
import { deNorme, reglage, versNorme } from '../../gen/registre';
import {
  aUnKit,
  unBrasBranche,
  ErreurOperation,
  estUneBoucle,
  joueLEntree,
  nomLibre,
  peutDevenir,
  sorteDe,
  trancheEnSorte,
  tranchePour,
  type Adresse,
  type Sorte,
  valeurDe,
} from '../../modele';
import { sonotheque } from '../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../etat/atelier.svelte';
import { brasEntree } from '../etat/bras-entree.svelte';
import { annoncer } from '../etabli/annonces/annoncer';
import { couper as couperEtDire, isoler } from '../etabli/pieces/pistes';
import { ajouter as ajouterUn, dupliquer, retirer } from '../etabli/pistes/gestes';
import { INSTRUMENTS, laNouvelle, seDuplique, seRetire } from '../etabli/pistes/loi';
import { couper as couperTout, estSeule } from '../modes/zones/pistes/gestes';
import { ENTREE } from '../textes/bras-entree';
import { BRAS } from '../textes/bras-socle';
import { gardeEnKit, sortirDeLaBoucle } from './boucle/loi';
import { bras } from './etat.svelte';
import { sousLeDoigt } from './sousledoigt.svelte';

/** L'entend-on ? D'après le moteur : ni coupé, ni tu par un autre écouté seul, ni par la scène. */
export const sEntend = (tranche: number): boolean => atelier.entendues[tranche] !== false;
export { estSeule, isoler };
/** Coupe ce bras, ou le rend. Pendant la lecture, le dessin du haut montre déjà qui joue : elle ne le dit qu'à l'arrêt. */
export const couper = (tranche: number): void => (atelier.joue ? couperTout : couperEtDire)(tranche);

const VOLUME = reglage('tranche.volume');
const volumeDe = (tranche: number): Adresse => ({ tranche, rang: 0, id: 'tranche.volume' });
/** Le volume d'un bras, de 0 à 1 sur sa course. */
export const leVolume = (tranche: number): number =>
  versNorme(VOLUME, valeurDe(atelier.essai ?? atelier.projet, volumeDe(tranche)));
export function reglerLeVolume(tranche: number, place: number, geste: number): void {
  const v = deNorme(VOLUME, Math.min(Math.max(place, 0), 1));
  const [adresse, valeur] = [volumeDe(tranche), Math.round(v * 10) / 10];
  // Revenu où il était : un volume repris de la DS n'est pas au dixième, il reste ce qu'il est.
  const revenu = valeur === Math.round(atelier.valeur(adresse) * 10) / 10;
  sousLeDoigt.ecrire(revenu ? null : { op: 'regler', adresse, valeur }, geste);
}

/** Y a-t-il de la place pour un bras de ce type ? Sept instruments au plus : le huitième est une batterie. */
export const tient = (sorte: Sorte): boolean => tranchePour(atelier.projet, sorte) !== null;
export async function ajouter(sorte: Sorte): Promise<void> {
  const i = INSTRUMENTS.find((x) => x.id === sorte);
  if (i === undefined) return;
  await ajouterUn(i);
  bras.fermer();
}
/** Un bras de plus, qui joue l'entrée ; une machine branchée l'attend. */
export async function ajouterLEntree(): Promise<void> {
  const avant = atelier.projet;
  const o = unBrasBranche(avant, nomLibre(avant, ENTREE.nom));
  if (o === null) return;
  atelier.faire(o);
  const tranche = laNouvelle(avant, atelier.projet);
  if (tranche !== null) atelier.choisirPiste(tranche);
  bras.fermer();
  await brasEntree.allumer();
}
/** Ce bras joue l'entrée, ou retrouve ses voix ; null : un kit ne la joue pas. */
export const basculerLEntree = (tranche: number): (() => void) | null =>
  aUnKit(atelier.projet, tranche)
    ? null
    : joueLEntree(atelier.projet, tranche)
      ? () => brasEntree.debrancher(tranche)
      : () => void brasEntree.brancher(tranche);
export const seCopie = (tranche: number): boolean => seDuplique(atelier.projet, tranche);
export function copier(tranche: number): void {
  try {
    dupliquer(tranche);
  } catch (x) {
    // Une boucle de plus, et le morceau pèserait trop.
    if (!(x instanceof ErreurOperation)) throw x;
    void annoncer('annonce-plateau', { quoi: BRAS.morceau });
  }
  bras.fermer();
}
export const sOte = (tranche: number): boolean => seRetire(atelier.projet, tranche);
export function oter(tranche: number): void {
  retirer(tranche);
  bras.fermer();
}

/** Ce qu'est un bras à l'écran : une sorte du modèle, ou une boucle, qui y est un kit de huit tranches. */
export type Type = Sorte | 'boucle';
/** Ce qu'est ce bras ; null : il n'y en a pas. */
export const typeDe = (tranche: number): Type | null =>
  estUneBoucle(atelier.projet, tranche) ? 'boucle' : sorteDe(atelier.projet, tranche);
/** Peut-il devenir ceci ? Les huit prises, la seule batterie ne le peut pas : sa place au moteur n'est qu'à un kit. */
export const peutChanger = (tranche: number, sorte: Sorte): boolean =>
  peutDevenir(atelier.projet, tranche, sorte) &&
  // Son kit est une boucle : DRUMS la rendrait. C'est LOOP qui la rend.
  (sorte !== 'batterie' || (typeDe(tranche) !== 'boucle' && gardeEnKit(atelier.projet, tranche) !== 'boucle'));
/** Rend sa boucle à un bras qui en a déjà été une. */
export function rendreLaBoucle(tranche: number): void {
  const vers = trancheEnSorte(atelier.projet, tranche, 'batterie');
  if (vers === null) return;
  atelier.faire({ op: 'changer_sorte', tranche, sorte: 'batterie' });
  if (vers !== tranche) atelier.choisirPiste(vers);
}
let enRoute = false;
/**
 * Change ce qu'est un bras, sans perdre ses pas (changer_sorte). Il prend le son de ce type, le même qu'un bras neuf ; s'il
 * l'a déjà été, le modèle lui rend celui qu'il y avait. Sa place à l'écran ne bouge pas, sa tranche peut : on la suit.
 */
export async function changerDeType(tranche: number, sorte: Sorte): Promise<void> {
  const i = INSTRUMENTS.find((x) => x.id === sorte);
  if (enRoute || i === undefined || !peutChanger(tranche, sorte)) return;
  enRoute = true;
  try {
    const fichier = await sonotheque.fichier(i.son);
    // Le morceau a pu changer pendant la lecture du son.
    const vers = trancheEnSorte(atelier.projet, tranche, sorte);
    if (fichier === null || vers === null || typeDe(tranche) === null) return;
    const o = { op: 'changer_sorte', tranche, sorte, son: { id: i.son, fichier } } as const;
    atelier.faire(typeDe(tranche) === 'boucle' ? sortirDeLaBoucle(atelier.projet, tranche, o) : o);
    if (vers !== tranche) atelier.choisirPiste(vers);
  } finally {
    enRoute = false;
  }
}
