// Les réglages de la piste qu'on règle : les lire, les changer (atelier.regler, donc enregistrés et annulables),
// et ce que les dessins de l'écran en tirent.
import type { IdReglage } from '../../../gen/registre';
import type { Changer } from '../../composants';
import { atelier } from '../../etat/atelier.svelte';
import type { OuEnSont } from '../modulation/sources';
import type { Filtre } from './filtre';
import type { Enveloppe } from './loiEnveloppe';
import type { Osc } from './ondes';

/** La valeur d'un réglage de la piste choisie, dans son unité. */
export function lire(id: IdReglage): number {
  return atelier.valeur({ tranche: atelier.piste, rang: 0, id });
}

/** Ce qui change ce réglage. La piste est celle du moment où l'on demande : le geste reste sur elle. */
export function changer(id: IdReglage): Changer {
  const tranche = atelier.piste;
  return (v, geste) => atelier.regler({ tranche, rang: 0, id }, v, geste);
}

/** Où en sont les sources de la piste choisie, pour le point des jauges qu'elles mènent. */
export const ouEnSont = (): OuEnSont => ({
  modulations: atelier.regards.modulations(atelier.piste),
  son: atelier.projet.pistes[atelier.piste]?.son,
});

export type NumeroOsc = 1 | 2 | 3;

export interface OscDeLaPiste extends Osc {
  actif: boolean;
  demiTons: number;
  /** En centièmes. */
  fin: number;
  unisson: number;
  ecart: number;
  /** Sa part du mélange, de 0 à 1 ; 0 quand il est éteint. */
  niveau: number;
}

export function oscDe(n: NumeroOsc): OscDeLaPiste {
  const id = (court: string): IdReglage => `osc${n}.${court}` as IdReglage;
  const actif = lire(id('actif')) >= 0.5;
  return {
    actif,
    onde: lire(id('onde')),
    torsion: lire(id('torsion')),
    quantite: lire(id('quantite')),
    table: lire(id('table')),
    position: lire(id('position')),
    demiTons: lire(id('demi_tons')),
    fin: lire(id('fin')),
    unisson: lire(id('unisson')),
    ecart: lire(id('ecart')),
    niveau: actif ? lire(`melange.osc${n}` as IdReglage) / 100 : 0,
  };
}

export function filtreDe(n: 1 | 2): Filtre {
  const id = (court: string): IdReglage => `filtre${n}.${court}` as IdReglage;
  return {
    actif: lire(id('actif')) >= 0.5,
    type: lire(id('type')),
    coupure: lire(id('coupure')),
    reso: lire(id('reso')),
    voyelle: lire(id('voyelle')),
    bouche: lire(id('bouche')),
    melange: lire(id('melange')),
  };
}

export const filtresDe = (): [Filtre, Filtre] => [filtreDe(1), filtreDe(2)];
export const enParallele = (): boolean => lire('filtres.routage') >= 0.5;

export const ENVELOPPES = ['env_ampli', 'env_filtre', 'env_mod'] as const;
export type PrefixeEnveloppe = (typeof ENVELOPPES)[number];

export function enveloppeDe(p: PrefixeEnveloppe): Enveloppe {
  const de = (court: string): number => lire(`${p}.${court}` as IdReglage);
  return {
    delai: de('delai'),
    attaque: de('attaque'),
    palier: de('palier'),
    declin: de('declin'),
    maintien: de('maintien'),
    relache: de('relache'),
    courbe: de('courbe'),
    courbe_attaque: de('courbe_attaque'),
    boucle: de('boucle'),
  };
}

/** La note que montrent les dessins : la première tenue, sinon do (MIDI 60). */
export const noteTenue = (): number => atelier.jeu.notes[0] ?? 60;

/** La fréquence d'une note MIDI, en Hz. */
export const frequenceNote = (note: number): number => 440 * 2 ** ((note - 69) / 12);
