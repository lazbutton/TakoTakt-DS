// Une molette d'une étape qui écrit son réglage et, du même geste, un second qui lui donne un sens : tourner la table la
// choisit pour onde, monter le niveau d'un oscillateur éteint l'allume. Une seule annulation.
import { reglage, type IdReglage } from '../../../../gen/registre';
import type { Adresse, Operation } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { parChoix, suivant, tourner, type MoletteLibre } from '../../brique';

const regler = (tranche: number, id: IdReglage, valeur: number): Operation => ({
  op: 'regler',
  adresse: { tranche, rang: 0, id },
  valeur,
});

/** « avec » : ce qui doit valoir quoi pour que ce réglage s'entende ; « quand » : pour cette valeur-là seulement. */
export function moletteAvec(
  tranche: number,
  id: IdReglage,
  avec: { readonly id: IdReglage; readonly vaut: number; readonly quand?: (valeur: number) => boolean },
): MoletteLibre {
  const r = reglage(id);
  const ici: Adresse = { tranche, rang: 0, id };
  const la: Adresse = { tranche, rang: 0, id: avec.id };
  const poser = (w: number, geste: number): void => {
    const aussi = atelier.valeur(la) !== avec.vaut && (avec.quand?.(w) ?? true);
    if (aussi)
      atelier.faire(
        { op: 'ensemble', nom: 'regler', operations: [regler(tranche, avec.id, avec.vaut), regler(tranche, id, w)] },
        geste,
      );
    else if (w !== atelier.valeur(ici)) atelier.regler(ici, w, geste);
  };
  return {
    choix: parChoix(r),
    tourner: (crans, geste) => poser(tourner(r, atelier.valeur(ici), crans), geste),
    toucher(deux, geste) {
      const v = atelier.valeur(ici);
      poser(parChoix(r) ? suivant(r, v) : deux ? r.defaut : v, geste);
    },
  };
}
