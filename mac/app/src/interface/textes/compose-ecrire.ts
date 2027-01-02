// Écrire dans une section (S824), en capitales : ce que la ligne sous la grille dit de ce qu'on écrit, et de qui change aussi.
const pluriel = (n: number, mot: string): string => `${n} ${mot}${n === 1 ? '' : 'S'}`;
/** Une longueur : en mesures quand elle tombe juste, sinon en pas. */
const longueur = (pas: number): string => (pas % 16 === 0 ? pluriel(pas / 16, 'BAR') : pluriel(pas, 'STEP'));

export const ECRIRE = {
  separe: ' · ',
  /** D'un nom à l'autre : les petites capitales dessinent la virgule comme un point. */
  et: ' + ',
  /** Le même motif ailleurs, et de la place : rien ne presse. */
  partage: (noms: string): string => `SAME AS ${noms}`,
  deviendra: 'WRITE HERE AND IT BECOMES ITS OWN',
  plein: 'NO ROOM FOR ITS OWN',
  /** Une boucle attrapée de quatre ou huit mesures : ses tranches sont dans tous ses pas. */
  boucle: 'ONE LOOP FOR ALL',
  avec: (noms: string): string => `ALSO CHANGES ${noms}`,
  neuf: 'ITS OWN NOW',
  recouvre: (lettres: string): string => `REPLACES OLD PATTERN ${lettres}`,
  /** Le bras s'y taisait, et gardait ce motif-là. */
  attendaient: (noms: string): string => `IT WAITED IN ${noms}`,
  muet: (nom: string): string => `SILENT IN ${nom}`,
  rallumer: 'PLAY IT HERE',
  joue: (nom: string): string => `PLAYS IN ${nom} NOW`,
  partout: (pas: number): string => `${longueur(pas)} IN EVERY SECTION`,
  pasLaPlace: (pas: number): string => `NO ROOM FOR ${longueur(pas)}`,
  motifs: (n: number): string => `${pluriel(n, 'PATTERN')} TO KEEP`,
  /** Ceux qui ne tiennent plus sur la ligne. */
  autres: (n: number): string => `AND ${n} MORE`,
} as const;
