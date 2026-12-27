interface PageDuPupitre {
  readonly nom: string;
  readonly f: string;
}
/** Les cinq modes du Pupitre, et leurs pages ; « kit » : celles d'un kit de batterie. */
export const MODES: readonly {
  readonly nom: string;
  readonly pages: readonly PageDuPupitre[];
  readonly kit?: readonly PageDuPupitre[];
}[];
export const EFFETS: readonly string[];
export const VUES: readonly string[];
export const CARTONS: readonly string[];
export const MOMENTS: readonly string[];
export const PIEUVRE: Readonly<
  Record<'bras' | 'joue' | 'vues' | 'cartons' | 'annonces' | 'veilles' | 'passages' | 'allumages', readonly string[]>
>;
