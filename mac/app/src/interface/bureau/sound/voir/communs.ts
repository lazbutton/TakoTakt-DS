// Ce que les vues partagent : leur titre, l'étape dont elles parlent, et la place de l'enveloppe, qui viendra du moteur.
import { atelier } from '../../../etat/atelier.svelte';
import type { Contexte } from '../../page';
import { BLANC, CLAIR, coupe, largeurMot, lib } from '../../traits';
import type { Etape } from '../etapes';
import { dIci, type OuEnEstElle } from './loi';
import { regarder } from './regarder.svelte';

/** La hauteur du titre, son air compris. */
export const TITRE = 13;
const Z = 1.35;
/** Ces deux mots tiennent-ils sur la ligne du titre ? */
export const tientAuTitre = (l: number, nom: string, lu: string): boolean =>
  largeurMot(nom, Z) + largeurMot(lu, Z) + 8 <= l;
/** Le nom de la vue, à gauche ; ce qu'on y lit, à droite. */
export function titre({ E }: Contexte, l: number, nom: string, lu = '', n: number = BLANC): void {
  const w = lib(E, 0, 1, coupe(nom, l, Z), { n: CLAIR, z: Z });
  // Entier, ou rien : une phrase coupée n'en dit pas plus.
  if (lu !== '' && largeurMot(lu, Z) <= l - w - 8) lib(E, l, 1, lu, { n, a: 'd', z: Z });
}

/** La cible d'une ligne dont les mots vont d'un bord à l'autre de la vue : le filet du survol passe autour d'eux, pas dessus. L'air
 * entre deux vues, et celui de la zone à droite, le lui laissent. */
export const autour = (l: number): { readonly x: number; readonly l: number } => ({ x: -7, l: l + 10 });

/** L'étage du moteur où s'entend cette étape : après les oscillateurs, les filtres, l'enveloppe, les effets. Un kit, une boucle,
 * un plug-in, un retour n'ont pas de voix à nous : on ne les entend qu'après leurs effets. */
export function etageDe(e: Etape): number {
  if (e === 'osc' || e === 'entree') return 1;
  if (e === 'filtre') return 2;
  if (e === 'env' || e === 'lfo') return 3;
  return 4;
}

/** Où en est cette enveloppe (volume, filtre, mod) de la dernière note du bras ; null : au repos, ou on ne le sait pas. À appeler
 * en dessinant : elle se demande au moteur. */
export function ouEnEstLEnveloppe(tranche: number, laquelle: 0 | 1 | 2): OuEnEstElle | null {
  regarder({ mesures: tranche });
  const e = atelier.regards.enveloppes(tranche);
  return e === null ? null : dIci(e, laquelle);
}
