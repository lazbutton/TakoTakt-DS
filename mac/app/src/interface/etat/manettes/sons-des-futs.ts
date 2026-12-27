// La molette du MiniLab, devant un fût : écouter son son d'à côté sans l'écrire, puis le garder ; et les pads de l'APC en
// vue « kits », qui prennent d'un coup le fût d'un kit d'usine. Le pendant de sons.svelte.ts pour un seul fût.
import { prendreUnFut, sonDuFut, sonsDuFut, sonVoisin, type Projet, type SonDeFut } from '../../../modele';
import { panneau } from '../../modes/zones/fut/panneau.svelte';
import { atelier } from '../atelier.svelte';
import { frapperUneFois } from './kit';

/** Les kits d'usine, dans l'ordre de leurs rangées sur l'APC. */
const NOMS_DES_KITS: readonly string[] = [
  ...new Set(sonsDuFut(0).flatMap((s) => (s.sorte === 'kit' ? [s.de] : []))),
].slice(0, 8);
export const NB_KITS = NOMS_DES_KITS.length;

/** Ce que dit un fût de son son, calculé une fois tant que ni lui ni son kit ne changent : l'image se refait cent fois par
 * seconde pendant qu'on tourne une molette. */
const dits = new WeakMap<object, { readonly kit: string; readonly nom: string; readonly rang: number | null }>();
export function sonMontre(
  p: Projet,
  tranche: number,
  f: number,
): { readonly nom: string; readonly rang: number | null } {
  const piste = p.pistes[tranche];
  const fut = piste?.futs[f];
  if (piste === undefined || fut === undefined) return { nom: '', rang: null };
  const deja = dits.get(fut);
  if (deja?.kit === piste.son.nom) return deja;
  const s = sonDuFut(p, tranche, f);
  const rang = s.sorte === 'kit' ? NOMS_DES_KITS.indexOf(s.de) : -1;
  const dit = { kit: piste.son.nom, nom: s.nom, rang: rang < 0 ? null : rang };
  dits.set(fut, dit);
  return dit;
}

export class SonsDesFuts {
  /** Celui qu'on écoute, et l'essai où il s'entend : dès que l'app en sort, il ne compte plus. */
  private ecoute: {
    readonly tranche: number;
    readonly fut: number;
    readonly son: SonDeFut;
    readonly essai: Projet;
  } | null = null;

  private ecoutee(tranche: number, fut: number): SonDeFut | null {
    const e = this.ecoute;
    return e !== null && e.essai === atelier.essai && e.tranche === tranche && e.fut === fut ? e.son : null;
  }

  /** Fait entendre le son suivant (1) ou précédent (−1) de ce fût, dans l'ordre de ‹ › : de gauche à droite sur la carte. */
  tourner(tranche: number, fut: number, sens: 1 | -1): void {
    if (atelier.ecoute !== null || tranche !== atelier.piste) return;
    // Un cran de plus part de ce qu'on écoute, pas de ce qui est écrit.
    const deja = this.ecoutee(tranche, fut);
    const son = sonVoisin(
      deja === null ? atelier.projet : (atelier.essai ?? atelier.projet),
      tranche,
      fut,
      sens,
      panneau.miens,
    );
    atelier.essayer(prendreUnFut(atelier.projet, tranche, fut, son));
    if (atelier.essai === null) return;
    this.ecoute = { tranche, fut, son, essai: atelier.essai };
    if (!atelier.joue) frapperUneFois(tranche, fut);
  }

  /** Garde celui qu'on écoute : une seule annulation. Sans rien d'écouté, rien. */
  garder(tranche: number, fut: number): void {
    const son = this.ecoutee(tranche, fut);
    this.ecoute = null;
    if (son !== null) atelier.faire(prendreUnFut(atelier.projet, tranche, fut, son));
  }

  /** Ce fût prend le son qu'il a dans ce kit d'usine ; à l'arrêt, il se fait entendre. */
  prendre(tranche: number, fut: number, kit: number, geste: number): void {
    const son = sonsDuFut(fut).find((s) => s.sorte === 'kit' && s.de === NOMS_DES_KITS[kit]);
    if (son === undefined) return;
    atelier.faire(prendreUnFut(atelier.projet, tranche, fut, son), geste);
    if (!atelier.joue) frapperUneFois(tranche, fut);
  }
}
