// Une piste sous un doigt, en MIX (S440) : la toucher la coupe, ou la rend ; la tenir l'écoute seule, tant que le doigt
// reste. C'est en se levant que le doigt dit lequel des deux : couper se fait donc au lever, jamais à la pose.
//
// L'écoute seule est au morceau, comme partout dans l'app : posée puis retirée par le même geste, elle n'y laisse rien,
// pas même une annulation. Plusieurs pistes tenues ensemble partagent ce geste, et s'écoutent ensemble. Une piste
// écoutée seule d'avance (LIVE, TRACKS) se tient aussi : la lâcher y met fin.
import type { Adresse } from '../../../modele';
import { nouveauGeste } from '../../composants/gestes';
import { atelier } from '../../etat/atelier.svelte';
import { estSeule } from '../../modes/zones/pistes/gestes';
import { annoncerLaPiste, couper, isoler, taire } from '../pieces/pistes';

/** Un doigt qui reste ce temps-là tient, en millisecondes. */
export const TENIR = 350;

export class PistesTenues {
  /** Le geste que partagent les pistes tenues, tant qu'il y en a une. */
  private geste = 0;
  private tenues = 0;
  private abandon = false;

  /** « sentir » : ce que le doigt sent quand l'écoute seule commence. */
  constructor(private readonly sentir: () => void = () => undefined) {}

  /** Un doigt se pose sur cette piste ; rend ce qu'il fait en se levant. */
  prendre(tranche: number): () => void {
    const seule: Adresse = { tranche, rang: 0, id: 'tranche.solo' };
    let tenue = false;
    let deja = false;
    const attente = setTimeout(() => {
      tenue = true;
      if (this.tenues++ === 0) this.geste = nouveauGeste();
      deja = estSeule(tranche);
      if (!deja) atelier.regler(seule, 1, this.geste);
      this.sentir();
      annoncerLaPiste('pieuvre-seule', tranche);
    }, TENIR);
    return () => {
      clearTimeout(attente);
      if (!tenue) {
        if (!this.abandon) couper(tranche);
        return;
      }
      if (--this.tenues === 0) taire('pieuvre-seule');
      // Elle a pu changer entre-temps (une annulation, un contrôleur) : on ne la rallume pas.
      if (!estSeule(tranche)) return;
      if (deja) isoler(tranche);
      else atelier.regler(seule, 0, this.geste);
    };
  }

  /** Ce que « lever » fait ici ne coupe rien : le doigt n'a pas été levé, on le lui a pris. */
  abandonner(lever: () => void): void {
    this.abandon = true;
    try {
      lever();
    } finally {
      this.abandon = false;
    }
  }
}
