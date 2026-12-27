// TakoTakt Atelier, la batterie : les textes de « Shape », la frappe en grand (S320).
import type { CoucheDeForme, NomDePoignee } from '../modes/zones/futs/forme/lois';

export const FUTS_FORME = {
  dessin: (fut: string): string => `${fut} hit, close-up`,
  poignees: {
    longueur: 'Length',
    souffle: 'Length',
    chute: 'Drop',
    vitesse: 'Fall',
    note: 'Note',
    claque: 'Snap',
    bruit: 'Noise',
    debut: 'Start',
    fin: 'End',
  } satisfies Record<NomDePoignee, string>,
  couches: { corps: 'Body', claque: 'Snap', bruit: 'Noise', couleur: 'Drive' } satisfies Record<CoucheDeForme, string>,
  /** À la place de « Body », quand le fût joue un sample. */
  leSample: 'Sample',
  niveau: (couche: string): string => `${couche} level`,
  matiere: (couche: string): string => `${couche} type`,
  eteinte: 'off',
  unPas: '1 step',
  /** À gauche : ce que tient chaque poignée. */
  legende: {
    corps: [
      ['fut', 'Pull the wave', 'its length, its bend'],
      ['citron', 'Yellow', 'where the pitch starts, how fast it falls'],
      ['blanc', 'White', 'the snap: down is louder'],
      ['gris', 'Grey', 'the noise: down is louder'],
    ],
    souffle: [
      ['fut', 'Pull the wave', 'longer, louder'],
      ['blanc', 'White', 'the snap: down is louder'],
    ],
    sample: [
      ['fut', 'Your sample', 'pull where it starts, where it ends'],
      ['blanc', 'White', 'the snap: down is louder'],
      ['gris', 'Grey', 'the noise: down is louder'],
    ],
  },
  retour: 'Back to the beat',
  tout: 'All controls',
  varier: 'Vary',
  garder: 'Keep',
  volume: (fut: string): string => `${fut} level`,
  enCouches: 'This DS sound now plays in layers, so you can shape it',
} as const;

/** Les lignes d'aide : ce qu'est l'élément, puis ses gestes. */
export const AIDE = {
  'futs-forme-longueur': 'Length · drag sideways: longer · up or down: its bend · Shift: fine',
  'futs-forme-souffle': 'Length · drag sideways: longer · up: louder · Shift: fine',
  'futs-forme-chute': 'Drop · drag up: the pitch starts higher · Shift: fine',
  'futs-forme-vitesse': 'Fall · drag sideways: how long the pitch falls · Shift: fine',
  'futs-forme-note': 'Note · drag up or down: a semitone at a time',
  'futs-forme-claque': 'Snap · drag down: louder · sideways: longer · Shift: fine',
  'futs-forme-bruit': 'Noise · drag down: louder · sideways: longer · Shift: fine',
  'futs-forme-debut': 'Start · drag: where the sample starts · Shift: fine',
  'futs-forme-fin': 'End · drag: where the sample ends · Shift: fine',
  'futs-forme-retour': 'Back to the beat · click or Esc: the eight lines',
  'futs-forme-tout': 'All controls · click: every setting of this drum',
  'futs-forme-varier': 'Vary · click: another version of this drum',
  'futs-forme-garder': 'Keep · click: save it to My drums',
} as const satisfies Record<string, string>;
