// La reprise contre sa planche (grille/Importer) : une carte, la démo regardée, les sons poussés.
// Le faux pont dit la carte et ce que le moteur rendrait de chaque fichier (contrats/IMPORT.md, au plus court).
// Les écrans de la DS (S89) sont venus après la planche : ici leurs cadres restent vides, comme pendant le calcul
// (une vue n'importe rien, donc pas l'image ; les vrais sont dans essais/app/grille-apercu.test.ts).
import type { VueGrille } from '../../galerie/grille/types';

// nom, tempo, tonique, mode, scènes, jour de décembre. Les dix lignes de la planche : elle annonce treize projets
// mais n'en dessine que dix, on n'en donne donc que dix (la puce dit « 10 »).
const PROJETS = [
  ['Démo', 124, 11, 0, 6, 21],
  ['Marée basse', 96, 2, 1, 4, 20.5],
  ['Acide', 138, 9, 1, 5, 20],
  ['Verger', 104, 7, 0, 3, 18],
  ['Petit matin', 88, 5, 0, 4, 17],
  ['Tunnel', 130, 1, 1, 6, 14],
  ['Phosphore', 126, 6, 1, 2, 13],
  ['Kermesse', 118, 0, 0, 4, 9],
  ['Rond-point', 120, 4, 1, 1, 7],
  ['Nuit blanche', 128, 7, 1, 8, 5],
] as const;

/** Ce que le moteur rendrait d'un fichier : la démo en entier, les autres à l'identique sous leur nom. */
function vidage(rang: number): unknown {
  const [nom, tempo, tonique, mode, scenes] = PROJETS[rang] ?? PROJETS[0];
  // Fondamentale, qualité (le rang de « accord.qualite »), durée en temps : Bmaj7, Bm7, D.
  const accords = [
    [11, 3, 8],
    [11, 4, 4],
    [2, 0, 4],
  ].map(([fond, qualite, duree]) => ({ fond, qualite, renv: 0, voicing: 0, octave: 3, duree }));
  const patch = new Array<number>(40).fill(0);
  const piste = {
    pas: Array.from({ length: 16 }, (_, i) => ({ on: i % 4 === 0 ? 1 : 0, vel: 80, duree: 2, prob: 100, val: 0 })),
    longueur: 16,
    canal: 1,
    sortie: 0,
    octave: 0,
    muet: 0,
    mode: 0,
    etendue: 1,
    patch,
  };
  const frappes = (tous: number, de: number): unknown[] =>
    Array.from({ length: 16 }, (_, i) => ({ on: i % tous === de ? 1 : 0, vel: 100, prob: 100 }));
  return {
    format: 'takotakt-ds',
    version: 7,
    fichier: rang === 0 ? 'demo.sds' : `${rang}.sds`,
    nom,
    tempo,
    swing: 50,
    tonique,
    mode,
    nb_accords: accords.length,
    septiemes: 0,
    horloge: 0,
    envoi_horloge: 0,
    depart: 0,
    echo_temps: 3,
    echo_retour: 40,
    echo_niveau: 30,
    volume: 100,
    solo: 0,
    accords,
    pistes: [piste, piste, piste, piste],
    batterie: {
      pas: [frappes(4, 0), frappes(8, 4), frappes(2, 0)],
      longueur: 16,
      canal: 10,
      sortie: 0,
      muet: 0,
      muets: 0,
      son: [0, 1, 2].map(() => [0, 0, 0, 100]),
      modele: [0, 0, 0],
      echo: [0, 0, 0],
      volume: 100,
      envoi: 0,
    },
    nb_scenes: scenes,
    scenes: Array.from({ length: scenes }, (_, i) => ({ nom: String(i + 1), cycle: 4, jouent: 255 })),
    prereglages: ['Flûte', null, null, 'Lead chant'],
    proches: [null, { nom: 'Reese', ecart: 5 }, { nom: 'Chœur', ecart: 5 }, null],
  };
}

export const VUES: readonly VueGrille[] = [
  {
    nom: 'importer',
    planche: 'grille/Importer',
    etat: { manettes: { apc: true, minilab: true } },
    async poser({ lieux, pont, souffler }) {
      const AN = new Date().getFullYear();
      const chemin = (rang: number): string => `/reprise/${rang === 0 ? 'demo' : rang}.sds`;
      const fichiers = PROJETS.map(([, , , , , j], i) => ({
        chemin: chemin(i),
        nom: i === 0 ? 'demo' : String(i),
        taille: 1,
        // Le jour, et la demi-journée en plus pour départager deux du même jour.
        modifie: new Date(AN, 11, Math.floor(j), j % 1 === 0 ? 10 : 18).getTime(),
      }));
      pont.ds = {
        ...pont.ds,
        cartes: () => Promise.resolve([{ nom: 'R4', chemin: '/reprise', fichiers }]),
        importer: (c) => {
          const rang = fichiers.findIndex((f) => f.chemin === c);
          return Promise.resolve({ ok: true, projet: vidage(rang), sds: new TextEncoder().encode(`SYDS${rang}`) });
        },
        // Jamais rendu : l'emplacement des deux écrans, sans image.
        apercu: () => new Promise(() => undefined),
      };
      lieux.ouvrir('importer');
      await souffler();
      // Les planches montrent les sons poussés.
      [...document.querySelectorAll<HTMLButtonElement>('[data-feuille="importer"] [role="radio"]')]
        .find((b) => b.textContent.trim() === 'Poussés')
        ?.click();
      await souffler();
    },
    zones: {
      entete: { x: 16, y: 66, largeur: 1408, hauteur: 40 },
      carte: { x: 16, y: 118, largeur: 640, hauteur: 766 },
      // La carte du projet regardé, en trois : ce qui précède les écrans de la DS, leur place, le pied.
      projet: { x: 668, y: 118, largeur: 756, hauteur: 493 },
      'les écrans de la DS': {
        x: 668,
        y: 611,
        largeur: 756,
        hauteur: 209,
        permis: 0.03,
        raison:
          'ajouté après la planche, à la demande de l’utilisateur le 23 décembre 2026 : elle laisse cette place vide ; le pilote retouchera la planche',
      },
      pied: { x: 668, y: 820, largeur: 756, hauteur: 64 },
      barre: {
        x: 76,
        y: 0,
        largeur: 1364,
        hauteur: 53,
        permis: 0.06,
        raison: 'la barre est celle des deux modes (modes/Barre.svelte), la planche montre celle d’avant',
      },
    },
  },
];
