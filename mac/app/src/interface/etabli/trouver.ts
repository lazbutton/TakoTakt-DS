// Ce qui se pose seul sur l'établi : une section, une feuille, la bande, l'étagère. Un dossier, un fichier, et rien à
// inscrire ici : la page les trouve à la construction. Tant qu'une pièce manque, sa place dit son nom.
import type { Component } from 'svelte';

import type { Section } from '../etat/etabli.svelte';
import type { EnBas } from './places';

interface Trouve<P extends Record<string, unknown> = Record<string, never>> {
  readonly default: Component<P>;
}
/** Une feuille : ce qui s'ouvre à la place des écrans, dans toute section. */
export interface Feuille {
  readonly composant: Component<{ largeur: number; hauteur: number }>;
  /** Ce que le socle écrit au-dessus, à gauche de CLOSE ; sans rien : son nom. */
  readonly titre: string;
  /** Sur un téléphone, elle prend aussi la place de la bande (le plan). */
  readonly sansBande: boolean;
}
export interface TailleDeBande {
  largeur: number;
  hauteur: number;
  /** Combien de touches blanches y tiennent, à 44 points au moins. */
  touches: number;
  quoi: EnBas;
}

const nomDuDossier = (chemin: string): string => chemin.split('/').at(-2) ?? '';

const SECTIONS = import.meta.glob<Trouve>('./sections/*/Section.svelte', { eager: true });
/** Les sections d'essai du socle : elles tiennent la place tant que les vraies manquent (essai/LISEZMOI n'existe pas :
 * le mode d'emploi est celui du dossier). */
const D_ESSAI = import.meta.glob<Trouve>('./essai/*/Section.svelte', { eager: true });
const FEUILLES = import.meta.glob<
  Trouve<{ largeur: number; hauteur: number }> & { titre?: string; sansBande?: boolean }
>('./*/Feuille.svelte', { eager: true });
const BANDES = import.meta.glob<Trouve<TailleDeBande & Record<string, unknown>>>('./bande/Bande.svelte', {
  eager: true,
});
const ETAGERES = import.meta.glob<Trouve<{ largeur: number; combien: number }>>('./etagere/Etagere.svelte', {
  eager: true,
});

const parNom = <T>(trouves: Record<string, T>): ReadonlyMap<string, T> =>
  new Map(Object.entries(trouves).map(([chemin, m]) => [nomDuDossier(chemin), m]));
const sections = parNom(SECTIONS);
const essais = parNom(D_ESSAI);
const feuilles = parNom(FEUILLES);

/** La section de ce nom ; « essai » : à défaut, la section d'essai du socle. null : elle manque. */
export function sectionDe(nom: Section, essai: boolean): Component | null {
  return sections.get(nom)?.default ?? (essai ? (essais.get(nom)?.default ?? null) : null);
}
/** La vraie est-elle posée ? */
export const sectionPosee = (nom: Section): boolean => sections.has(nom);
export function feuilleDe(nom: string): Feuille | null {
  const m = feuilles.get(nom);
  return m === undefined ? null : { composant: m.default, titre: m.titre ?? nom, sansBande: m.sansBande === true };
}
export const bande = (): Component<TailleDeBande> | null =>
  (Object.values(BANDES)[0]?.default as Component<TailleDeBande> | undefined) ?? null;
export const etagere = (): Component<{ largeur: number; combien: number }> | null =>
  Object.values(ETAGERES)[0]?.default ?? null;
