// Ce que la fenêtre à deux modes compare elle-même à ses maquettes : sa barre, aux trois tailles de capture. Les
// zones et les tiroirs ont leur propre vue.ts ; celui-ci est aussi leur exemple.
import type { VueCompo, ZoneDeVue } from './vues';

// Sans les trois feux de la fenêtre, que macOS dessine et qu'une capture n'a pas.
const barre = (largeur: number): ZoneDeVue => ({ x: 76, y: 0, largeur: largeur - 76, hauteur: 53 });

export const VUES_COMPO: readonly VueCompo[] = [
  { nom: 'Socle', planche: 'compo/Compo', zones: { 'la barre': barre(1440) } },
  {
    nom: 'SocleDuo',
    planche: 'compo/CompoReperes',
    etat: { piste: 3, manettes: { apc: true, minilab: true } },
    // La touche ● est rouge pleine sur la planche (quelque chose à garder) ; ici, rien n'a été joué.
    zones: {
      'la barre à gauche, les deux modes': { x: 76, y: 0, largeur: 444, hauteur: 53 },
      'la barre à droite, le duo branché': { x: 900, y: 0, largeur: 540, hauteur: 53 },
    },
  },
  {
    nom: 'SocleMixage',
    planche: 'compo/CompoMixage',
    etat: { tiroir: 'mixage' },
    zones: { 'la barre, le mixage déplié': barre(1440) },
  },
  // Un tiroir du haut touche presque la barre : son ombre ne doit pas l'assombrir.
  {
    nom: 'SocleSon',
    planche: 'compo/Compo',
    etat: { tiroir: 'son' },
    zones: { 'la barre, le son en grand': barre(1440) },
  },
  { nom: 'SocleMoyen', planche: 'compo/CompoMoyen', zones: { 'la barre, à 1920': barre(1920) } },
  { nom: 'SocleGrand', planche: 'compo/CompoGrand', zones: { 'la barre, à 2560': barre(2560) } },
];
