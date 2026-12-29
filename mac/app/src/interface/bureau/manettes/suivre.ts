// Le panneau de droite suit ce qu'on tourne sur un contrôleur : le réglage se choisit, comme si la souris l'avait pris, et
// son dessin se montre. Rien d'autre ne bouge à l'écran : ni le lieu, ni le bras, ni une feuille ouverte.
import type { Adresse } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { ecriture } from '../compo/etat.svelte';
import { bureau } from '../etat.svelte';
import { cote } from '../harmonie/cote.svelte';
import type { Groupe } from '../panneaux/reglage/groupe';
import { lesHuitDuFut, lesHuitDuSon } from '../panneaux/son/huit';
import { son } from '../sound/etat.svelte';

/** Les huit réglages que montre le panneau, s'il en montre du bras choisi ; null : non. */
function groupe(): Groupe | null {
  if (bureau.feuille !== null) return null;
  if (bureau.lieu === 'sound') return son.choix === null && son.lier === null ? son.groupe : null;
  if (bureau.lieu !== 'compo' || ecriture.sorte === 'tranche') return null;
  return atelier.kit ? lesHuitDuFut(atelier.piste, futs.choisi) : lesHuitDuSon(atelier.piste);
}

export function suivre(a: Adresse): void {
  if (a.tranche !== atelier.piste) return;
  const m = groupe()
    ?.lire(atelier.projet)
    .find((x) => x !== null && x.adresse.id === a.id && x.adresse.rang === a.rang);
  if (m === undefined || m === null) return;
  if (bureau.lieu === 'compo' && cote.nom !== 'son') cote.montrer('son', m.id);
  else if (bureau.croix !== m.id) bureau.croix = m.id;
}
