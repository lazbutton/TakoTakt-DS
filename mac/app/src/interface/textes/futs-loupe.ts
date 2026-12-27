// TakoTakt Atelier, la batterie : les textes de la loupe (S311). Les noms des fûts et des voies : textes/futs.ts.
import { FUTS } from './futs';

export const FUTS_LOUPE = {
  forme: 'Shape',
  formeDit: 'Shape: the drum hit in close-up',
  idee: 'Idea',
  ideeDit: (fut: number): string => `Idea: another line for ${FUTS.nom(fut)}`,
  vider: 'Clear',
  viderDit: (fut: number): string => `Clear ${FUTS.nom(fut)}`,
  voies: 'What you pull',
  onde: (fut: number, voie: string): string => `${FUTS.nom(fut)} hits, ${voie}`,
  aucune: 'No hit held',
  frappe: (nom: string, valeur: string): string => `Hit ${nom}, ${valeur}`,
  declin: 'Decay',
  enCouches: 'This DS sound now plays in layers, so you can shape it',
} as const;

/** Les lignes d'aide : ce qu'est l'élément, puis ses gestes. */
export const AIDE = {
  'futs-loupe-onde':
    'Hits · pull up or down: change · sweep: change them all · click: hold it · wheel: rolls · Shift: fine',
  'futs-loupe-queue': 'Decay · drag: how long it rings',
  'futs-loupe-voie': 'What you pull · click: choose',
  'futs-loupe-forme': 'Shape · click: the hit in close-up',
  'futs-loupe-idee': 'Idea · click: another line for this drum',
  'futs-loupe-vider': 'Clear · click: empty this drum',
} as const satisfies Record<string, string>;
