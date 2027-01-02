// Ce que l'app sait à cet instant, pour choisir la phrase d'une cible (loi.ts).
import { aUnKit } from '../../../modele';
import { lesHuit } from '../../../modele/huit';
import type { Dit } from '../../textes/compose-aide';
import { atelier } from '../../etat/atelier.svelte';
import { ecriture } from '../compo/etat.svelte';
import { bureau } from '../etat.svelte';
import { ditDe, type Ici } from './loi';

const ICI: Ici = {
  get sorte() {
    return ecriture.vue?.sorte ?? null;
  },
  get compose() {
    return bureau.lieu === 'compose';
  },
  macro(rang) {
    const p = atelier.essai ?? atelier.projet;
    const kit = aUnKit(p, atelier.piste);
    return { kit, nom: (p.pistes[atelier.piste]?.son.macros[rang]?.nom ?? '') || (lesHuit(kit)[rang] ?? '') };
  },
};
export const leDit = (nom: string): Dit | null => ditDe(nom, ICI);
export const phraseDe = (nom: string): string | null => leDit(nom)?.dit ?? null;
