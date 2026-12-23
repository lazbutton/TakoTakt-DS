// Ce que Composer complet compare à sa planche. L'état : la mélodie, quatre mesures, les accords et la basse derrière,
// trois notes qu'un rectangle est en train de choisir (le geste est joué pour de bon, et laissé en cours).
import type { VueGrille } from '../../fenetre/vues';

/** Une part de la course de la coupure (de 20 Hz à 20 kHz, exponentielle), en Hz. */
const aLaPart = (part: number): number => 20 * 1000 ** part;

export const VUES: readonly VueGrille[] = [
  {
    nom: 'ComposerComplet',
    planche: 'grille/ComposerComplet',
    etat: { mode: 'complet', piste: 3, manettes: { apc: true, minilab: true } },
    poser: async ({ atelier, lieux, souffler }) => {
      // Les essais (essais/app/grille-rouleau.test.ts) y lisent le projet.
      Object.assign(window, { rouleau: { atelier, lieux } });
      const regler = (id: 'motif.humain' | 'filtre1.coupure', valeur: number): void =>
        atelier.regler({ tranche: 3, rang: 0, id }, valeur);
      regler('motif.humain', 12);
      regler('filtre1.coupure', aLaPart(0.28));
      // La coupure s'ouvre sur les deux dernières mesures.
      for (let k = 32; k < 64; k++) {
        const part = 0.28 + (0.5 * (k - 32)) / 31 + 0.06 * Math.sin(k * 1.3);
        atelier.faire({ op: 'verrouiller', tranche: 3, pas: k, cible: 'filtre1.coupure', valeur: aLaPart(part) });
      }
      for (const rang of [8, 12, 14]) {
        atelier.regler({ tranche: 3, rang, id: 'pas.elan' }, 20);
        atelier.regler({ tranche: 3, rang, id: 'pas.decalage' }, -6);
        atelier.faire({ op: 'verrouiller', tranche: 3, pas: rang, cible: 'filtre1.coupure', valeur: 1900 });
        atelier.faire({ op: 'verrouiller', tranche: 3, pas: rang, cible: 'tranche.envoi_echo', valeur: 62 });
      }
      atelier.noterEcran('pas.3', { derriere: [true, true, false, true] });
      await souffler();

      const surface = document.querySelector('[role=application]');
      if (surface === null) return;
      const cadre = surface.getBoundingClientRect();
      const [pas, rangee] = [cadre.width / 64, cadre.height / 24];
      const geste = (type: string, x: number, y: number): boolean =>
        surface.dispatchEvent(
          new PointerEvent(type, { clientX: cadre.x + x, clientY: cadre.y + y, bubbles: true, cancelable: true }),
        );
      // Le F#4 de 1.4.3 d'abord : c'est lui que montre le panneau. Puis le rectangle, qu'on ne lâche pas.
      const y = (rang: number): number => rang * rangee;
      geste('pointerdown', 14.5 * pas, y(11.5));
      geste('pointerup', 14.5 * pas, y(11.5));
      geste('pointerdown', 16.4 * pas, y(7) - 5);
      geste('pointermove', 12 * pas, y(9));
      geste('pointermove', 8.05 * pas, y(11) + 5);
      // Pris par un geste rejoué, le focus se montrerait comme s'il venait du clavier.
      if (surface instanceof HTMLElement) surface.blur();
      await souffler();
    },
    zones: {
      'la ligne du haut': { x: 16, y: 292, largeur: 1408, hauteur: 50 },
      'les accords, au-dessus': { x: 32, y: 344, largeur: 1070, hauteur: 28 },
      'le clavier': { x: 32, y: 374, largeur: 76, hauteur: 300 },
      'le rouleau': {
        x: 110,
        y: 374,
        largeur: 994,
        hauteur: 300,
        permis: 0.03,
        raison:
          'les accords et la basse de derrière sont à leur vraie hauteur ; la planche les range à une autre octave',
      },
      'les voies': {
        x: 32,
        y: 674,
        largeur: 1070,
        hauteur: 60,
        permis: 0.012,
        raison: 'les trois pas choisis verrouillent la coupure : la planche le dit au panneau, pas dans la voie',
      },
      'les temps': { x: 32, y: 734, largeur: 1070, hauteur: 24 },
      'le panneau': { x: 1118, y: 348, largeur: 292, hauteur: 408 },
    },
  },
];
