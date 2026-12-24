// TakoTakt Atelier : les textes de la feuille Exporter (S70), et les formats qu'elle propose. Du texte et des
// listes seuls : le processus principal les lit aussi, pour ne prendre que ces formats-là.
import { FINE } from '../../gen/registre';

/** Les nombres en toutes lettres, au féminin comme au masculin (« les huit scènes », « sept fichiers »). */
const LETTRES = ['aucun', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'] as const;
const enLettres = (n: number): string => LETTRES[n] ?? String(n);

export const EXPORTER = {
  titre: 'Exporter',
  fermer: 'Fermer',
  annuler: 'Annuler',
  exporter: 'Exporter',
  changer: 'Changer',
  /** Ce qu'on fait sortir : le groupe des trois choix. */
  quoi: 'Ce qu’on exporte',
  choix: {
    morceau: {
      titre: 'Le morceau entier',
      dit: (scenes: number) => (scenes > 1 ? `les ${enLettres(scenes)} scènes, dans l’ordre` : 'sa seule scène'),
    },
    boucle: { titre: 'La boucle', dit: 'les quatre mesures, toutes pistes' },
    pistes: {
      titre: 'Les pistes, une par fichier',
      dit: (fichiers: number) =>
        fichiers === 0
          ? 'rien ne joue : aucun fichier'
          : `${enLettres(fichiers)} fichier${fichiers > 1 ? 's' : ''}, pour un autre logiciel`,
    },
  },
  /** « 7,7 s », « 2 min 19 » : sous la minute au dixième, au-delà en secondes entières ; toujours tronqué, comme à
   * Jouer. */
  duree: (secondes: number) => {
    if (secondes < 60) return `${(Math.floor(secondes * 10 + 1e-6) / 10).toFixed(1).replace('.', ',')}${FINE}s`;
    const [m, r] = [Math.floor(secondes / 60), Math.floor(secondes % 60)];
    return `${m} min ${String(r).padStart(2, '0')}`;
  },
  /** Les fichiers des pistes sont écrits, mais n'ont pas pu prendre leur nom. */
  pasRanges: (ou: string, pourquoi: string) =>
    `les fichiers n’ont pas pu prendre leur nom, ils sont dans ${ou} : ${pourquoi}`,
  /** Autant de fichiers de cette durée. */
  fois: (fichiers: number, duree: string) => `${fichiers} × ${duree}`,
  fichier: 'Fichier',
  format: 'Le format des fichiers',
  frequence: 'La fréquence des fichiers',
  dans: 'Dans',
  /** Ce qu'on ajoute au nom du projet pour le fichier de la boucle. */
  nomDeLaBoucle: (nom: string) => `${nom}, la boucle`,
  /**
   * Les formats qu'écrit le moteur (le champ « format » de ses messages), dans l'ordre de l'écran ; le processus
   * principal n'en prend pas d'autre (principal/canaux.ts). « pourLesPistes » : la planche ne montre que les deux
   * premiers, celui-ci ne paraît qu'avec les pistes, ou une fois choisi (feuilles/exporter/format.svelte.ts).
   */
  formats: [
    { code: 0, nom: 'WAV 24 bits' },
    { code: 2, nom: 'WAV 16 bits' },
    { code: 1, nom: 'WAV 32 bits', pourLesPistes: true },
  ],
  frequences: [
    { hz: 48_000, nom: '48 kHz' },
    { hz: 44_100, nom: '44,1 kHz' },
  ],
  /** Les dossiers que macOS montre en français. */
  dossiers: {
    Music: 'Musique',
    Desktop: 'Bureau',
    Downloads: 'Téléchargements',
    Movies: 'Vidéos',
    Pictures: 'Images',
  } as Readonly<Record<string, string>>,
  /** Entre deux dossiers ; et ce qui tient la place de ceux qu'on tait. */
  puis: ' › ',
  tus: '…',
} as const;
