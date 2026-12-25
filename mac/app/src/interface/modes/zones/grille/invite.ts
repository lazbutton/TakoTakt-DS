// L'invite d'un motif sans note : trois idées de « lois/idees.ts », avec leur dessin, et leur audition. Sans écran :
// Invite.svelte les montre.
import { appliquer, type Operation } from '../../../../modele';
import { miniatureDe, type Miniature } from '../../../ecrans/morceau/boucle';
import type { Atelier } from '../../../etat/atelier.svelte';
import type { GrilleDePiste } from './lois/grille';
import { idee } from './lois/idees';

export const COMBIEN = 3;

export interface Proposee {
  /** Ce qui l'écrit : une opération, une annulation. */
  readonly operation: Operation;
  /** La piste en petit, une fois écrite. */
  readonly mini: Miniature;
}

/** Les idées des rangs qui partent de celui-là. */
export function proposees(g: GrilleDePiste, rang: number): readonly Proposee[] {
  return Array.from({ length: COMBIEN }, (_, i) => {
    const operation = idee(g, rang + i);
    return { operation, mini: miniatureDe(appliquer(g.projet, operation).projet, g.tranche) };
  });
}

/** Combien de temps on reste sur une idée avant que la boucle parte, si elle est à l'arrêt (ms) : la souris qui ne
 * fait que passer ne la lance pas. */
export const AVANT_LA_BOUCLE = 200;

/** Ce qu'il faut de l'app pour faire entendre sans écrire. */
export type Oreille = Pick<Atelier, 'essayer' | 'finirEssai' | 'essai' | 'joue' | 'lire' | 'arreter'>;

/** Fait entendre une idée dans la boucle sans l'écrire, et rend tout comme avant. « rendre » s'appelle aussi au
 * démontage de l'invite : il ne décide que d'après ce que l'audition a fait elle-même, pas d'après l'état de l'app. */
export class Audition {
  private entendue = false;
  /** La boucle était à l'arrêt : c'est l'audition qui l'a lancée, c'est elle qui l'arrête. */
  private lancee = false;
  private minuterie: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly a: Oreille) {}

  entendre(p: Proposee): void {
    clearTimeout(this.minuterie);
    this.a.essayer(p.operation);
    // Un projet de la DS qu'on écoute avant de l'importer ne s'essaie pas.
    if (this.a.essai === null) return;
    this.entendue = true;
    if (this.lancee) return;
    this.minuterie = setTimeout(() => {
      if (this.a.essai === null || this.a.joue) return;
      this.a.lire();
      this.lancee = true;
    }, AVANT_LA_BOUCLE);
  }

  /** Le morceau revient, et la boucle s'arrête si l'on l'avait lancée. */
  rendre(): void {
    clearTimeout(this.minuterie);
    if (!this.entendue) return;
    this.a.finirEssai();
    if (this.lancee) this.a.arreter();
    this.entendue = false;
    this.lancee = false;
  }

  /** On va l'écrire : ce qui joue continue, sur ce qu'on écrit. */
  garder(): void {
    clearTimeout(this.minuterie);
    this.entendue = false;
    this.lancee = false;
  }
}
