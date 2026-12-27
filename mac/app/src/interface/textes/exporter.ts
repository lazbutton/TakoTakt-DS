// TakoTakt Atelier : les textes de la feuille Exporter (S70), et les formats qu'elle propose. Du texte et des
// listes seuls : le processus principal les lit aussi, pour ne prendre que ces formats-là.
import { FINE } from '../../gen/registre';

/** Les nombres en toutes lettres (« all eight scenes », « seven files »). */
const LETTRES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'] as const;
const enLettres = (n: number): string => LETTRES[n] ?? String(n);

export const EXPORTER = {
  titre: 'Export',
  fermer: 'Close',
  annuler: 'Cancel',
  exporter: 'Export',
  changer: 'Change',
  /** Ce qu'on fait sortir : le groupe des trois choix. */
  quoi: 'What to export',
  choix: {
    morceau: {
      titre: 'The whole song',
      dit: (scenes: number) => (scenes > 1 ? `all ${enLettres(scenes)} scenes, in order` : 'its only scene'),
    },
    boucle: { titre: 'The loop', dit: 'the four bars, all tracks' },
    pistes: {
      titre: 'Tracks, one per file',
      dit: (fichiers: number) =>
        fichiers === 0
          ? 'nothing plays: no file'
          : `${enLettres(fichiers)} file${fichiers > 1 ? 's' : ''}, for another program`,
    },
  },
  /** « 7.7 s », « 2 min 19 » : sous la minute au dixième, au-delà en secondes entières ; toujours tronqué, comme à
   * Jouer. */
  duree: (secondes: number) => {
    if (secondes < 60) return `${(Math.floor(secondes * 10 + 1e-6) / 10).toFixed(1)}${FINE}s`;
    const [m, r] = [Math.floor(secondes / 60), Math.floor(secondes % 60)];
    return `${m} min ${String(r).padStart(2, '0')}`;
  },
  /** Les fichiers des pistes sont écrits, mais n'ont pas pu prendre leur nom. */
  pasRanges: (ou: string, pourquoi: string) => `the files could not be renamed, they are in ${ou}: ${pourquoi}`,
  /** Autant de fichiers de cette durée. */
  fois: (fichiers: number, duree: string) => `${fichiers} × ${duree}`,
  fichier: 'File',
  format: 'File format',
  frequence: 'Sample rate',
  dans: 'In',
  /** Ce qu'on ajoute au nom du projet pour le fichier de la boucle. */
  nomDeLaBoucle: (nom: string) => `${nom}, loop`,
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
    { hz: 44_100, nom: '44.1 kHz' },
  ],
  /** Les dossiers que macOS montre sous un nom à lui. */
  dossiers: {
    Music: 'Music',
    Desktop: 'Desktop',
    Downloads: 'Downloads',
    Movies: 'Movies',
    Pictures: 'Pictures',
  } as Readonly<Record<string, string>>,
  /** Entre deux dossiers ; et ce qui tient la place de ceux qu'on tait. */
  puis: ' › ',
  tus: '…',
} as const;
