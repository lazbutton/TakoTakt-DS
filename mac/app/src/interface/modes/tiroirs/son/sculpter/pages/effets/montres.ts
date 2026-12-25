// Les réglages d'une rangée d'effet, tels qu'on les montre : les noms et les valeurs des types de bande s'écrivent plus
// court, une écoute dit le nom de la piste. Pour la page Effets et pour la rangée d'effets de L'essentiel.
import { choixDEcoute } from '../../../../../../ecrans/modulation/ecoute';
import { atelier } from '../../../../../../etat/atelier.svelte';
import { EFFETS_SCULPTER as T } from '../../../../../../textes/sculpter-mouvement';
import type { UnReglage } from '../../reglages';
import type { RangeeDEffet } from './effets';

export const reglagesMontres = (r: RangeeDEffet, tranche: number, rang: number): UnReglage[] =>
  r.reglages.map(({ id, nom }): UnReglage => {
    const valeur = (): number => atelier.valeur({ tranche, rang, id });
    return {
      id,
      rang,
      ...(nom === undefined ? {} : { nom }),
      ...(/\.bande\d_largeur$/.test(id) ? { unite: '' } : {}),
      ...(id === 'pompe.source' ? choixDEcoute(atelier.projet, valeur()) : {}),
      ...(id === 'egaliseur.coupe_bas' ? { nom: T.egaliseur.coupeBas } : {}),
      ...(/\.bande\d_type$/.test(id) ? { texte: T.egaliseur.types[valeur()] ?? '' } : {}),
    };
  });
