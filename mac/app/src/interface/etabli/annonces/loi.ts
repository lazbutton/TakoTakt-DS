// Où passe une annonce, et combien de temps. La règle d'`annoncer()` d'outils/maquettes_etabli/page.js : celui qu'on
// demande, sinon le premier de l'étagère, sinon le premier grand ; et jamais celui qu'on règle.

/** Les quinze dessins qu'elle annonce (`ANNONCES` de page.js). */
export const ANNONCES = [
  'pieuvre-chut',
  'pieuvre-seule',
  'annonce-pousse',
  'annonce-plateau',
  'annonce-oeuf',
  'bouteille',
  'pieuvre-attend',
  'annonce-bravo',
  'pieuvre-tape',
  'annonce-cymbales',
  'annonce-cerceau',
  'annonce-balai',
  'pieuvre-enregistre',
  'pieuvre-noeud',
  'allume-reveil',
] as const;
export type Annonce = (typeof ANNONCES)[number];

/** En secondes. */
export const DUREE = 1.5;
/** Un écran qu'on vient de régler le reste un instant : la roulette ne dit pas quand on la lâche. */
export const REGLAGE = 0.8;

export interface EcranDAnnonce {
  readonly id: string;
  /** Sur l'étagère d'un grand moniteur. */
  readonly etagere: boolean;
  /** Une vignette rangée en colonne ou par quatre, ou une toile qui n'est pas de deux sur un : rien n'y passe. */
  readonly petit: boolean;
  /** Une molette y tourne, ou y tournait il y a moins de `REGLAGE`. */
  readonly regle: boolean;
}

/** L'écran qui montre l'annonce, ou null : il n'y en a pas, elle se perd. « sur » : celui qu'on préfère. */
export function ecranDeLAnnonce(ecrans: readonly EcranDAnnonce[], sur?: string): string | null {
  const libres = ecrans.filter((e) => !e.regle && !e.petit);
  const voulu = sur === undefined ? undefined : ecrans.find((e) => e.id === sur && !e.regle);
  return (voulu ?? libres.find((e) => e.etagere) ?? libres[0])?.id ?? null;
}
