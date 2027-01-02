// Les bras dont le son vient de l'entrée (modele/entree.ts) : tenir l'entrée ouverte tant que le morceau en a un, et dire ce
// qu'ils entendent. L'entrée elle-même est `entree` (entree.svelte.ts) : on ne fait que la demander.
//
//     brasEntree.brancher(tranche)     ce bras joue l'entrée ; la première fois, le système demande s'il le veut bien
//     brasEntree.etat                  ce qu'on entend, ou pourquoi on n'entend rien
//     brasEntree.allumer()             la rouvre : débranchée, refusée, pas encore permise
//
// Un morceau qu'on ouvre ne fait jamais demander le micro : si le système l'a déjà permis, l'entrée s'ouvre ; sinon le bras
// attend qu'on l'allume.
import type { MsgEntreeDesBras } from '../../gen/protocole';
import { aUnePiste, brasDeLEntree, brancherLEntree, debrancherLEntree } from '../../modele';
import { atelier } from './atelier.svelte';
import { entree } from './entree.svelte';
import { magasin } from './magasin.svelte';

/**
 *   « ecoute »     on l'entend : `retard`, de ce qui entre à ce qui sort.
 *   « larsen »     le micro de l'appareil et son haut-parleur : le bras se tait tant qu'un casque n'est pas là.
 *   « fermee »     l'entrée n'est pas ouverte ; `allumer()` la demande.
 *   « interdite »  le système refuse le micro.
 *   « partie »     débranchée, ou celle qu'on a choisie n'est pas là.
 *   « muette »     elle ne s'ouvre pas.
 */
export type EtatDesBras = 'ecoute' | 'larsen' | 'fermee' | 'interdite' | 'partie' | 'muette';
const [ECOUTE, LARSEN] = [1, 2] as const;

class BrasDeLEntree {
  private dite = $state.raw<MsgEntreeDesBras | null>(null);
  /** C'est un bras qui l'a fait ouvrir : plus aucun n'en veut, elle se referme. Une prise qui l'a ouverte la garde. */
  private mienne = false;
  private enRoute = false;
  /** Un téléphone derrière une autre app : le moteur dort et refuserait l'entrée. Revenu devant, on la redemande. */
  private devant = $state(true);

  /** Ce que fait l'écran quand un larsen fait taire ce bras : chaque app y branche son annonce. */
  auSilence: (tranche: number) => void = () => undefined;

  /** Les bras du morceau qui la jouent. */
  readonly tranches = $derived.by(() => brasDeLEntree(atelier.projet));

  get etat(): EtatDesBras {
    const { ouverte, pourquoi } = entree;
    if (ouverte !== null) return this.dite?.etat === LARSEN ? 'larsen' : 'ecoute';
    if (pourquoi === null) return 'fermee';
    if (pourquoi === 'permission') return 'interdite';
    return pourquoi === 'partie' || pourquoi === 'absente' ? 'partie' : 'muette';
  }
  /** En millisecondes ; null : le moteur ne l'a pas encore dit, ou rien n'est ouvert. */
  get retard(): number | null {
    return entree.ouverte === null || this.dite === null || this.dite.retard <= 0 ? null : this.dite.retard;
  }
  /** La machine que joue un de ces bras arrive encore tant de millisecondes après sa place ; 0 : à sa place. Le moteur prend
   * l'avance qu'il faut à l'arrêt : branchée en pleine lecture, elle attend le prochain. */
  get tard(): number {
    return entree.ouverte === null || this.dite?.etat !== ECOUTE || this.dite.tard < 0.5 ? 0 : this.dite.tard;
  }
  /** Le nom de l'entrée qui s'écoute ; vide : aucune. */
  get nom(): string {
    return entree.ouverte?.nom ?? '';
  }

  async brancher(tranche: number): Promise<void> {
    // Il vient de s'en aller, l'écran le montrait encore.
    if (!aUnePiste(atelier.projet, tranche)) return;
    atelier.faire(brancherLEntree(atelier.projet, tranche));
    await this.allumer();
  }
  debrancher(tranche: number): void {
    atelier.faire(debrancherLEntree(tranche));
  }
  async allumer(): Promise<void> {
    if (entree.ouverte !== null || this.enRoute) return;
    this.enRoute = true;
    try {
      this.mienne = (await entree.ouvrir()) || this.mienne;
    } finally {
      this.enRoute = false;
    }
  }

  /** Une fois par app, après `entree.brancher()`. Rend de quoi arrêter. */
  suivre(): () => void {
    const fins = [
      magasin.entendre((m) => {
        if (m.type !== 'entree_des_bras') return;
        const avant = this.dite?.etat;
        this.dite = m;
        // Il se tait de lui-même : cela se dit une fois, et SOUND dit pourquoi.
        const [t] = this.tranches;
        if (m.etat === LARSEN && avant !== LARSEN && t !== undefined) this.auSilence(t);
      }),
      $effect.root(() => {
        $effect(() => this.accorder());
      }),
    ];
    // (La galerie n'a pas de pont du tout.)
    const { vie } = (window.atelier as typeof window.atelier | undefined) ?? {};
    if (vie !== undefined)
      fins.push(vie.suivre((m) => void (this.devant = m === 'devant' || (this.devant && m !== 'derriere'))));
    return () => {
      for (const f of fins) f();
    };
  }
  /** L'entrée, d'après le morceau : se refait dès que l'un ou l'autre change. */
  accorder(): void {
    const voulue = this.tranches.length > 0;
    const la = entree.ouverte !== null;
    // Refusée, débranchée : on n'insiste pas, l'écran propose de l'allumer.
    if (voulue && !la && this.devant && entree.pourquoi === null) void this.siPermise();
    // Une prise en route la garde.
    else if (!voulue && la && this.mienne && entree.etat === 'repos') {
      this.mienne = false;
      entree.fermer();
    }
  }
  private async siPermise(): Promise<void> {
    if (this.enRoute || !magasin.pret) return;
    const { micro } = window.atelier;
    if (micro !== undefined && (await micro.permission()) !== 'accordee') return;
    if (this.tranches.length > 0) await this.allumer();
  }
}
export const brasEntree = new BrasDeLEntree();
