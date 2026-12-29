// TakoTakt sur iPhone, debout : les mots de SCENES (S530). En anglais ; ce sont les dessins qui les mettent en capitales.
export const SCENES = {
  mesures: (n: number): string => `${n} BAR${n > 1 ? 'S' : ''}`,
  /** Ce qui se règle d'une scène ; WHEN est au morceau entier. */
  cases: { place: 'Place', mesures: 'Bars', energie: 'Energy', depart: 'When' },
  departs: ['BAR', '4 BARS', 'CYCLE'],
  /** Rester sur la scène qui joue. */
  boucle: 'LOOP',
  /** Écrire dans la scène qui joue ce qu'on entend. */
  garder: 'KEEP',
  ajouter: 'ADD A SCENE',
  /** Le nom d'une scène de plus. */
  scene: (n: number): string => `Scene ${n}`,
  /** Ce bras ne joue pas dans cette scène. */
  rien: 'OFF',
  actes: { fini: 'DONE', garder: 'KEEP', copier: 'COPY', oter: 'REMOVE' },
  /** Ce que la pieuvre annonce quand on en ôte une. */
  uneScene: 'SCENE',
} as const;
