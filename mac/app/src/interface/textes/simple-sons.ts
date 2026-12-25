// « Au plus simple » (mac/PLAN-SIMPLE.md, S221) : ce que la feuille des sons dit de plus, le tri à l'oreille et « The
// map ». Ses autres mots sont ceux de textes/sons-feuille.ts.
export const SIMPLE_SONS = {
  trier: 'Sort by ear',
  fini: 'Done',
  carte: 'The map',
  montrer: 'Show',
  montrerQuoi: 'Sounds shown',
  tous: 'All',
  gardes: 'Kept',
  comptes: (gardes: number, jetes: number, reste: number) => `${gardes} kept · ${jetes} out · ${reste} to hear`,
  toutJuge: 'All sorted',
  rienDeGarde: 'Nothing kept yet. Sort by ear to keep some',
  garde: 'Kept',
  jete: 'Out',
  fleches: { garder: '→', jeter: '←' },
  garderDit: 'keep',
  jeterDit: 'out',
  passerDit: 'skip',
} as const;

/** La ligne d'aide (S216). */
export const AIDE = {
  'sons-trier': 'Sort by ear · click: start or stop · →: keep · ←: out · ↑ ↓: skip',
  'sons-montrer': 'Show · click: every sound, or only the kept ones',
  'sons-carte': 'The map · click: every sound on a map, with Vary and Cross',
} as const satisfies Record<string, string>;
