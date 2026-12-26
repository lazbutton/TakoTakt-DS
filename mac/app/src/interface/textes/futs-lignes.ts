// TakoTakt Atelier, la batterie : les textes des huit lignes, de leur tête et de leur pied (S310). Le nom d'un fût est dans
// futs.ts, celui d'un pas dans composer.ts et compo-grille.ts : une frappe se nomme comme avant.

export const FUTS_LIGNES = {
  /** Le pad d'un fût, au bout gauche de sa ligne. */
  fut: (nom: string, son: string) => `${nom}: ${son}`,
  couper: (nom: string) => `Mute ${nom}`,
  seul: (nom: string) => `Solo ${nom}`,
  niveau: (nom: string) => `${nom} level`,
  db: (db: number) => (Number.isFinite(db) ? `${db.toFixed(1).replace('-', '\u2212')} dB` : 'off'),
  /** La poignée au bout de la boucle d'un fût. */
  boucle: (nom: string, pas: number) => `${nom} loops after ${pas} steps`,
  pas: (n: number) => `${n} steps`,
  /** Le nom du kit, dans la tête, et combien de fûts viennent d'ailleurs. */
  leKit: (nom: string, ailleurs: number) => (ailleurs === 0 ? nom : `${nom} + ${ailleurs}`),
  kit: (nom: string) => `Change kit: ${nom}`,
  revenir: 'Back to the beat',
  vitesse: 'Step',
  /** Les quatre vitesses d'un pas, de motif.division, sans la noire. */
  vitesses: ['1/8', '1/8T', '1/16', '1/32'],
  swing: 'Swing',
} as const;

export const AIDE = {
  'futs-pad': 'Drum · click: hear it, louder near the top · hold while playing: roll, right for faster',
  'futs-lignes-boucle': 'Loop length · drag: longer or shorter · ← →: one step',
  'futs-niveau': 'Level · drag: set · double-click: type a value · ⌥ click: reset',
  'futs-nom-du-kit': 'Kit · click: browse the kits',
} as const satisfies Record<string, string>;
