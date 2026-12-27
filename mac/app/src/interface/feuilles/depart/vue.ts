// Le départ contre sa planche (grille/Depart) : six morceaux récents et une carte de treize projets, dits par le
// faux pont. La feuille lit « window.atelier » : la galerie n'en a pas, on lui donne ce faux pont.
import type { VueGrille } from '../../galerie/grille/types';

// Les six morceaux de la planche : nom, tempo, tonique, mode, date, et la fondamentale de son accord (de quoi leur
// faire des miniatures différentes).
const RECENTS = [
  ['Démo', 124, 11, 0, 0, 11],
  ['Marée basse', 96, 2, 1, -1, 2],
  ['Acide', 138, 9, 1, 20, 9],
  ['Verger', 104, 7, 0, 18, 7],
  ['Petit matin', 88, 5, 0, 17, 5],
  ['Tunnel', 130, 1, 1, 14, 1],
] as const;

export const VUES: readonly VueGrille[] = [
  {
    nom: 'depart',
    planche: 'grille/Depart',
    etat: { manettes: { apc: true, minilab: true }, lecture: null },
    async poser({ lieux, pont, souffler }) {
      window.atelier = pont;
      const AN = new Date().getFullYear();
      // 0 : aujourd'hui ; −1 : hier ; sinon le jour de décembre.
      const le = (j: number): number => (j > 0 ? new Date(AN, 11, j, 12).getTime() : Date.now() + j * 86_400_000);
      const chemin = (nom: string): string => `/depart/${nom}.atelier`;
      pont.fichiers = {
        ...pont.fichiers,
        recents: () =>
          Promise.resolve(
            RECENTS.map(([nom, , , , j]) => ({ chemin: chemin(nom), nom, present: true, modifie: le(j) })),
          ),
        regarder: (c) => {
          const [nom, tempo, tonique, mode, , fond] = RECENTS.find(([n]) => chemin(n) === c) ?? RECENTS[0];
          const texte = JSON.stringify({
            format: 'takotakt-atelier',
            version: 1,
            nom,
            morceau: {
              reglages: {
                'morceau.tempo': tempo,
                'morceau.tonique': tonique,
                'morceau.mode': mode,
                'morceau.nb_accords': 1,
              },
              accords: [{ 'accord.fondamentale': fond }],
            },
            pistes: [],
          });
          return Promise.resolve({ ok: true, chemin: c, nom, texte });
        },
      };
      const fichiers = Array.from({ length: 13 }, (_, i) => ({
        chemin: `/depart/carte/${i}.sds`,
        nom: String(i),
        taille: 1,
        modifie: le(13 - i),
      }));
      pont.ds = {
        ...pont.ds,
        cartes: () => Promise.resolve([{ nom: 'R4', chemin: '/depart/carte', fichiers }]),
        // Le départ ne compte que les projets : on n'en lit aucun.
        importer: () => new Promise(() => undefined),
      };
      lieux.ouvrir('depart');
      await souffler();
      await souffler();
    },
    zones: {
      // Pas la barre : la planche montre celle d'avant ; celle d'aujourd'hui est comparée par compo-vues.
      entrees: { x: 96, y: 234, largeur: 560, hauteur: 432 },
      morceaux: {
        x: 728,
        y: 234,
        largeur: 616,
        hauteur: 452,
        permis: 0.03,
        raison: 'les miniatures sont tirées de la musique de chaque morceau (recents.ts), pas celles de la planche',
      },
      pied: { x: 96, y: 850, largeur: 1248, hauteur: 44 },
    },
  },
];
