// Les réglages de l'app : quel onglet on voit, d'où l'on vient, et ce qu'il faut demander au moteur pour le montrer. Ce que
// règle chacun est ailleurs, le même que dans la fenêtre d'avant : la sortie du son (feuilles/reglages/sortie.svelte.ts),
// les claviers (etat/claviers.svelte.ts), les plugins, l'iPad, la mini-fenêtre.
import { untrack } from 'svelte';

import { atelier } from '../../../etat/atelier.svelte';
import { entree } from '../../../etat/entree.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import { sortie } from '../../../feuilles/reglages/sortie.svelte';
import { bureau } from '../../etat.svelte';
import { midi } from './midi.svelte';

export const ONGLETS = ['son', 'horloge', 'greffons', 'ecrans', 'raccourcis', 'apropos'] as const;
export type Onglet = (typeof ONGLETS)[number];
const FEUILLE = 'reglages';

class Reglages {
  onglet = $state<Onglet>('son');
  /** La première ligne montrée d'une liste trop longue, et la dernière où elle peut s'arrêter. */
  haut = $state(0);
  bout = 0;
  /** La feuille où l'on était. */
  private dessous: string | null = null;

  montrer(onglet: Onglet): void {
    this.onglet = onglet;
    this.haut = 0;
    if (bureau.feuille === FEUILLE) return;
    this.dessous = bureau.feuille;
    bureau.ouvrir(FEUILLE);
  }
  fermer(): void {
    const { dessous } = this;
    this.dessous = null;
    bureau.fermer();
    if (dessous !== null) bureau.ouvrir(dessous);
  }
  defiler(de: number): void {
    this.haut = Math.min(Math.max(Math.round(this.haut + de), 0), this.bout);
  }

  /** Ce que l'onglet demande tant qu'on le voit (Fenetre.svelte) ; un moteur neuf le redonne. */
  suivre(): (() => void) | undefined {
    if (bureau.feuille !== FEUILLE) return undefined;
    const { onglet } = this;
    const { pret } = magasin;
    return untrack(() => {
      if (onglet === 'horloge') return midi.ecouter();
      if (onglet === 'greffons' && pret && atelier.plugins.liste === null) atelier.plugins.chercher();
      if (onglet !== 'son') return undefined;
      // Une carte branchée ou débranchée change aussi les entrées ; les lire n'ouvre pas le micro.
      entree.lire();
      const fins = [sortie.regarder(), magasin.entendre((m) => void (m.type === 'sorties' && entree.lire()))];
      return () => fins.forEach((f) => f());
    });
  }
}
export const reglages = new Reglages();
