// TakoTakt Atelier, la batterie : les textes des kits en huit par huit (S313). En anglais ; les noms des fûts sont dans
// textes/futs.ts.
export const FUTS_KITS = {
  grille: 'Kits, drum by drum',
  prendre: (fut: string, son: string, kit: string): string => `${fut} from ${kit}: ${son}`,
  prendreLeKit: (kit: string): string => `Take the whole ${kit} kit`,
  epingler: (fut: string): string => `${fut} stays when the kit changes`,
  miens: 'My sounds',
} as const;

export const AIDE = {
  'futs-kits-case': 'A drum of this kit · click: take this drum only · Escape: back to the beat',
  'futs-kits-nom': 'A kit · click: take it whole, pinned drums stay',
  'futs-kits-tete': 'Pin · click: this drum stays when the kit changes',
} as const satisfies Record<string, string>;
