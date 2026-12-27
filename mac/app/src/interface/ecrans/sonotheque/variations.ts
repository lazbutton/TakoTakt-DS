// « Vary », sur place : d'où part chaque appui. Une variation posée, telle quelle, se souvient du son dont elle vient :
// l'appui suivant repart de lui, pas d'elle, et dix appuis ne s'en éloignent pas plus qu'un seul. Retouchée, elle est
// le son qu'on s'est fait : c'est d'elle qu'on repart, et rien de ce qu'on a réglé ne se perd.
import { ecrireFichierSon, sonDeLaPiste, type Projet } from '../../../modele';
import type { Depart } from './sonotheque.svelte';

/** Un son d'origine, et la dernière variation qu'on en a faite. */
export interface Souche {
  readonly depart: Depart;
  derniere: number;
}

const SANS_FICHE = {
  nom: '-',
  famille: '',
  caracteres: [],
  description: '',
  auteur: '',
  note: 60,
  ds: '',
  pousseDe: '',
} as const;

/** Ce qui reconnaît le son d'une piste : ses réglages, ses effets, ses envois, son nom et son origine. */
export function traceDe(p: Projet, tranche: number): string {
  const { nom, origine } = p.pistes[tranche]?.son ?? { nom: '', origine: '' };
  return JSON.stringify([nom, origine, ecrireFichierSon(sonDeLaPiste(p, tranche, SANS_FICHE))]);
}

/** Les souches, tant que l'app est ouverte. Par ce que la piste a, et non par piste : annuler, refaire, dupliquer ou
 * changer de piste retrouvent la bonne. */
export class Souches {
  private readonly parTrace = new Map<string, Souche>();

  /** La souche de ce son ; un son qu'on n'a jamais vu en est une à lui seul. */
  de(trace: string, neuve: () => Souche): Souche {
    const souche = this.parTrace.get(trace) ?? neuve();
    this.parTrace.set(trace, souche);
    return souche;
  }
  /** Ce son-là vient de cette souche. */
  noter(trace: string, souche: Souche): void {
    this.parTrace.set(trace, souche);
  }
}
