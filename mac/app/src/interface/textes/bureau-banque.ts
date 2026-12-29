// La banque de sons du Mac (S613), en capitales.
export const BANQUE = {
  chercher: 'TYPE A NAME',
  revenir: 'BACK',
  fini: 'DONE',
  tous: 'ALL',
  miens: 'YOURS',
  kits: 'KITS',
  rien: 'NO SUCH SOUND',
  aucunMien: 'KEEP A SOUND TO FIND IT HERE',
  varier: 'Vary',
  telQuel: 'AS IS',
  meler: (nom: string): string => `Blend with ${nom}`,
  /** Le nom d'un son mêlé à un autre. */
  mele: (nom: string): string => `${nom} blend`,
  original: 'ORIGINAL',
  pousse: 'PUSHED',
  garder: 'KEEP IN YOUR SOUNDS',
} as const;
