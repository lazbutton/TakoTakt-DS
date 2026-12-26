// TakoTakt Atelier, la batterie : les textes d'Energy et de Fill, dans la tête d'un kit (S321).

const signe = (v: number): string => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`;

export const FUTS_ENERGIE = {
  nom: 'Energy',
  /** Au milieu de sa course. */
  ecrit: 'as written',
  ecrire: 'Write it',
  signe,
  /** Une scène, ou la main, s'ajoute à la réglette. */
  ailleurs: (energie: number) => `With the scene and your hand: ${energie === 0 ? 'as written' : signe(energie)}`,
  fill: 'Fill',
  /** Un kit de plus n'a que ses fills à lui. */
  fillPasIci: 'Hold Fill plays on Drums only',
  tousLes: 'every',
  tousLesDit: 'Fill every so many bars',
  /** Dans l'ordre de motif.relance. */
  combien: ['–', '4', '8', '16'],
} as const;

export const AIDE = {
  'futs-energie': 'Energy · left: a lighter beat · right: ghost hits and rolls · double-click: as written',
  'futs-ecrire': 'Write it · click: what you hear becomes the pattern',
  'futs-fill': 'Fill · hold: a fill plays until you let go',
  'futs-tous-les': 'Fill · click: the end of every 4, 8 or 16 bars leads into the next one',
} as const satisfies Record<string, string>;
