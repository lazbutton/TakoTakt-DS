// TakoTakt Atelier : les textes de Jouer en mode complet (S75) : le déroulé, « En ce moment » en plus court, la scène
// choisie, les treize faders. Les mots de Jouer simple (la matrice, les scènes, les faders, le live) sont ceux de
// textes/jouer.ts.
const s = (n: number): string => (n > 1 ? 's' : '');

export const JOUER_COMPLET = {
  deroule: {
    titre: 'Arrangement',
    compte: (scenes: number, mesures: number, duree: string) =>
      `${scenes} scene${s(scenes)} · ${mesures} bar${s(mesures)} · ${duree}`,
    aide: 'drag a scene to move it',
    /** Où commence une scène dans le morceau : « 1:17 ». */
    temps: (secondes: number) => `${Math.floor(secondes / 60)}:${String(Math.floor(secondes % 60)).padStart(2, '0')}`,
    nom: 'Song scenes, at their length',
    scene: (rang: number, nom: string, mesures: number, temps: string) =>
      `Choose scene ${rang}, ${nom}: ${mesures} bar${s(mesures)}, at ${temps}`,
  },
  moment: {
    titre: 'Now',
    mesure: (mesure: number, sur: number) => `bar ${mesure} of ${sur}`,
    dans: (nom: string, mesures: number) => `${nom} in ${mesures} bar${s(mesures)}`,
    suivante: (nom: string) => `Next: ${nom}`,
    annuler: (nom: string) => `Cancel: ${nom}`,
    fin: 'The end',
    rien: 'Nothing next',
    arret: 'stopped',
    boucle: 'the loop plays',
  },
  scene: {
    titre: 'Selected scene',
    nom: 'Name',
    nomDeLaScene: 'Selected scene name',
    mesures: 'Bars',
    moins: 'Shorten scene',
    plus: 'Lengthen scene',
    part: 'Starts',
    departQuand: 'When a launched scene starts',
    departs: ['bar', '4 bars', 'end', '8 bars'],
    garder: 'Store here',
    garderQuoi: 'Write into this scene what is playing now',
    garderArret: 'Stopped: nothing is playing',
    dupliquer: 'Duplicate scene',
    retirer: 'Remove scene',
  },
  faders: {
    treize: 'thirteen columns: five tracks, then eight drums',
  },
} as const;
