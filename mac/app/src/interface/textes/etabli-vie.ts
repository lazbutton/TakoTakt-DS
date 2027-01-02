// TakoTakt Atelier, l'établi : les mots de la vie de l'app (S452). Deux ou trois mots, écrits dans un dessin : ce qui n'a
// pas marché (la pieuvre qui hausse les épaules), le casque sans fil, le moteur parti.
import type { RaisonFichier } from '../../pont/api';
import { CADRE } from './cadre';
import { SUITES } from './compose-suites';
import { COQUE } from './coque';
import { RECUS } from './recus';
import { SIMPLE_DEPART } from './simple-depart';
import { SIMPLE_PLUGINS } from './simple-plugins';

const fichiers = {
  annule: '',
  absent: 'The file is gone',
  interdit: 'No access',
  trop_grand: 'File too big',
  lecture: 'Cannot read it',
  ecriture: 'Not saved',
  carte_ds: 'Not saved',
  attend: 'iCloud is slow',
  moteur: 'Engine is busy',
  illisible: 'Not a DS song',
  refuse: 'Not a song',
} satisfies Record<RaisonFichier, string>;

export const ETABLI_VIE = {
  /** Un casque sans fil : sous « LISTEN », ce que le doigt va sentir. Le dessin n'a de place que pour 46 points. */
  casque: 'Sound lags',
  moteur: {
    titre: 'Engine',
    relance: 'Engine restarted',
    muet: 'Engine is silent',
    absent: 'Engine stopped',
    relancer: 'Restart',
  },
  exporte: 'Still exporting',
  autre: 'That failed',
} as const;

/** Une annonce de la fenêtre du Mac, une phrase, en deux ou trois mots : ce que le dessin a la place d'écrire. */
const COURTS = new Map<string, string>([
  ...(Object.keys(fichiers) as RaisonFichier[]).map((r) => [COQUE.fichiers[r], fichiers[r]] as const),
  [RECUS.autre, 'Not a song'],
  [CADRE.projets.format, 'Not a song'],
  [CADRE.projets.version, 'Made by a newer app'],
  [CADRE.projets.contenu, 'Damaged song'],
  [CADRE.projets.import, 'Not a DS song'],
  [CADRE.annonces.sortie, 'No sound output'],
  [CADRE.annonces.projetDs, 'Not a DS song'],
  [CADRE.annonces.verrous, 'Too many locks'],
  [CADRE.annonces.exportCoupe, 'Export was cut'],
  // Ce que dit le moteur (moteur/src/plugins/fenetre.mm), sur le Mac seulement : un plugin sans fenêtre n'a rien raté.
  ['This plugin has no window of its own', 'It has no window'],
  [SIMPLE_PLUGINS.annonces.piste, 'Too many settings'],
  [SIMPLE_PLUGINS.annonces.etat, 'Settings refused'],
]);
const avantLeNom = (dit: string): string => dit.slice(0, dit.indexOf('“'));
/** Ce qui n'est pas une erreur, et qu'il faut savoir : un morceau en fait deux (S651). */
const DEUX = avantLeNom(CADRE.annonces.separe(''));
export const aSavoir = (texte: string): boolean => texte.startsWith(DEUX);
/** Celles qui portent un nom : leur fin, ou leur début. */
const AVEC_UN_NOM: readonly (readonly [string, string])[] = [
  [SIMPLE_DEPART.disparu(''), 'The file is gone'],
  [SIMPLE_DEPART.refuse(''), 'Cannot open it'],
  [CADRE.annonces.exportRate(''), 'No export'],
  [DEUX, 'Both versions'],
  [avantLeNom(CADRE.annonces.replie('')), 'Saved here only'],
  [SIMPLE_PLUGINS.annonces.manquent(['']), 'Plug-in missing'],
  [SIMPLE_PLUGINS.annonces.manquent(['', '']).replace(' and ', ''), 'Plug-ins missing'],
  [SIMPLE_PLUGINS.annonces.tropLourd(''), 'Too many settings'],
  [SUITES.finDePartie, SUITES.court],
];
export function enCourt(texte: string): string {
  const court = COURTS.get(texte);
  if (court !== undefined) return court;
  if (texte.includes(SIMPLE_PLUGINS.annonces.arrete('', ''))) return 'Plug-in is off';
  const x = AVEC_UN_NOM.find(([dit]) => texte.endsWith(dit) || texte.startsWith(dit));
  return x?.[1] ?? ETABLI_VIE.autre;
}
