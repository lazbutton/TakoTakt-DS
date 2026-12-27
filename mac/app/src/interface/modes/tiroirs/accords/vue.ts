// Ce que le tiroir des accords compare aux planches de Compo. Aucune ne le montre ouvert : la vue vérifie que la
// barre et le panneau du son, qu'il laisse, restent ce que dit compo/Compo (ni assombris, ni déplacés). Le tiroir
// lui-même se compare à grille/Accord, zone par zone et à sa nouvelle place, dans essais/app/compo-accords.test.ts.
import type { VueCompo } from '../../vues';

export const VUES_COMPO: readonly VueCompo[] = [
  {
    nom: 'Accords',
    planche: 'compo/Compo',
    etat: { tiroir: 'accords', accord: 1, mesure: 2 },
    poser: ({ atelier }) => {
      // L'humain de 12 % que montre le panneau du son des planches, et que leur morceau ne dit pas.
      atelier.regler({ tranche: 4, rang: 0, id: 'motif.humain' }, 12);
    },
    zones: {
      'la barre': { x: 76, y: 0, largeur: 1364, hauteur: 53 },
      'le son, toujours là': { x: 1108, y: 66, largeur: 316, hauteur: 636 },
    },
  },
];
