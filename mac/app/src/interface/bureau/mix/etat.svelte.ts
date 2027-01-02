// La tranche qu'on règle dans MIX : le bras choisi, un retour, ou ce qui sort. Choisir un bras, ici ou ailleurs, ramène à
// lui. Rien n'en est gardé avec le morceau.
//
// Et ce qu'on a entendu de plus haut : la crête de chaque tranche depuis le début de la lecture, et le point rouge qui dit que
// ce qui sort a saturé, jusqu'au clic. Le moteur le mesure ; rien n'en est gardé non plus.
import type { MessageDuMoteur } from '../../../pont/api';
import { atelier } from '../../etat/atelier.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { SILENCE } from '../../etat/niveaux.svelte';
import { bureau } from '../etat.svelte';
import { GENERAL } from './chaine';

interface Voie {
  readonly crete_g: number;
  readonly crete_d: number;
}

class Mix {
  /** La plus haute crête de chaque tranche depuis le début de la lecture, en dB. */
  cretes = $state.raw<readonly number[]>([]);
  /** Ce qui sort a saturé : le point rouge, jusqu'au clic. */
  sature = $state(false);
  private joue = false;
  /** La plus haute crête « vraie » de ce qui sort que ce point a déjà dite : il ne se rallume que pour plus haut. */
  private vraie = SILENCE;

  private bus = $state.raw<{ readonly tranche: number; readonly piste: number } | null>(null);

  get choisie(): number {
    return this.bus !== null && this.bus.piste === atelier.piste ? this.bus.tranche : atelier.piste;
  }
  choisir(tranche: number): void {
    if (tranche === this.choisie) return;
    bureau.croix = null;
    if (tranche >= 5 && tranche <= GENERAL) this.bus = { tranche, piste: atelier.piste };
    else {
      this.bus = null;
      bureau.choisir(tranche);
    }
  }

  /** Le point rouge s'éteint ; il se rallume si ce qui sort sature de nouveau. */
  acquitter(): void {
    this.sature = false;
  }

  /** À chaque message du moteur, MIX ouvert ou non. */
  readonly entendre = (m: MessageDuMoteur): void => {
    if (m.type === 'position') {
      const joue = m.lecture === 1;
      // La lecture repart : les crêtes aussi. Le point rouge, lui, attend le clic.
      if (joue && !this.joue) [this.cretes, this.vraie] = [[], SILENCE];
      this.joue = joue;
    } else if (m.type === 'niveaux') {
      this.monter(0, m.tranches);
      const sorti = m.tranches[GENERAL];
      const pleine = sorti !== undefined && Math.max(sorti.crete_g, sorti.crete_d) > 0;
      if (pleine || (m.vraie_crete > 0 && m.vraie_crete > this.vraie)) this.sature = true;
      this.vraie = Math.max(this.vraie, m.vraie_crete);
    } else if (m.type === 'niveaux_suite') this.monter(m.premiere, m.tranches);
  };
  private monter(premiere: number, voies: readonly Voie[]): void {
    let neuves: number[] | null = null;
    for (const [k, v] of voies.entries()) {
      const t = premiere + k;
      const db = Math.max(v.crete_g, v.crete_d);
      if (db <= (this.cretes[t] ?? SILENCE)) continue;
      neuves ??= [...this.cretes];
      while (neuves.length < t) neuves.push(SILENCE);
      neuves[t] = db;
    }
    if (neuves !== null) this.cretes = neuves;
  }
}
export const mix = new Mix();
magasin.entendre(mix.entendre);
