// TakoTakt Atelier : les textes de Jouer en mode complet (S75) : le déroulé, « En ce moment » en plus court, la scène
// choisie, les treize faders. Les mots de Jouer simple (la matrice, les scènes, les faders, le live) sont ceux de
// textes/jouer.ts.
const s = (n: number): string => (n > 1 ? 's' : '');

export const JOUER_COMPLET = {
  deroule: {
    titre: 'Le déroulé',
    compte: (scenes: number, mesures: number, duree: string) =>
      `${scenes} scène${s(scenes)} · ${mesures} mesure${s(mesures)} · ${duree}`,
    aide: 'glisser une scène pour la déplacer',
    /** Où commence une scène dans le morceau : « 1:17 ». */
    temps: (secondes: number) => `${Math.floor(secondes / 60)}:${String(Math.floor(secondes % 60)).padStart(2, '0')}`,
    nom: 'Les scènes du morceau, à leur durée',
    scene: (rang: number, nom: string, mesures: number, temps: string) =>
      `Choisir la scène ${rang}, ${nom} : ${mesures} mesure${s(mesures)}, à ${temps}`,
  },
  moment: {
    titre: 'En ce moment',
    mesure: (mesure: number, sur: number) => `mesure ${mesure} sur ${sur}`,
    dans: (nom: string, mesures: number) => `${nom} dans ${mesures} mes.`,
    suivante: (nom: string) => `Suivante : ${nom}`,
    annuler: (nom: string) => `Annuler : ${nom}`,
    fin: 'La fin',
    rien: 'Rien ensuite',
    arret: 'à l’arrêt',
    boucle: 'la boucle tourne',
  },
  scene: {
    titre: 'La scène choisie',
    nom: 'Nom',
    nomDeLaScene: 'Le nom de la scène choisie',
    mesures: 'Mesures',
    moins: 'Raccourcir la scène',
    plus: 'Allonger la scène',
    part: 'Elle part',
    departQuand: 'Quand part une scène lancée',
    departs: ['mesure', '4 mes.', 'fin'],
    garder: 'Garder ici',
    garderQuoi: 'Écrire dans cette scène ce qui joue en ce moment',
    garderArret: 'À l’arrêt, rien ne joue',
    dupliquer: 'Dupliquer la scène',
    retirer: 'Retirer la scène',
  },
  faders: {
    treize: 'treize colonnes : les cinq pistes, puis les huit fûts',
  },
} as const;
