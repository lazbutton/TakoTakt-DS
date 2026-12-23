// TakoTakt Atelier : la galerie des composants, construite et photographiée fenêtre cachée.
//
//   node outils/galerie.ts                 la construit, photographie ses vues, les compare aux maquettes
//   node outils/galerie.ts --ouvrir        la construit et l'ouvre dans une fenêtre, pour l'essayer
//
// Tout va dans mac/build/galerie/. Les essais (essais/app/galerie.test.ts) se servent des mêmes
// fonctions : construire, puis lancerGalerie, une fenêtre qu'on manie par de vrais événements.
import { fork, spawnSync } from 'node:child_process';
import { globSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { svelte } from '@sveltejs/vite-plugin-svelte';
import electron from 'electron';
import { build } from 'vite';

import { comparerAMaquette, type Planche, type Zone } from '../essais/captures/comparer.ts';
import type { VueGrille } from '../src/interface/fenetre/vues.ts';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const SORTIE = join(APP, '..', 'build', 'galerie');

/** Sous Node, le paquet electron donne le chemin de son programme. */
const ELECTRON = electron as unknown as string;

/** Compile la galerie : sa page est <dossier>/galerie/index.html. */
export async function construireGalerie(dossier: string = SORTIE): Promise<void> {
  await build({
    root: join(APP, 'src', 'interface'),
    configFile: false,
    logLevel: 'warn',
    clearScreen: false,
    base: './',
    // La démo de la DS, dont EnVrai.svelte prend les octets.
    assetsInclude: ['**/*.sds'],
    plugins: [svelte({ configFile: join(APP, 'svelte.config.js') })],
    build: {
      outDir: dossier,
      emptyOutDir: true,
      target: 'chrome140',
      // Une page d'essai, avec la démo dedans : sa taille ne compte pas.
      chunkSizeWarningLimit: 4000,
      rolldownOptions: { input: join(APP, 'src', 'interface', 'galerie', 'index.html') },
    },
  });
}

type Bouton = 'left' | 'none';
interface Souris {
  maj?: boolean;
  option?: boolean;
}

/** La galerie ouverte, fenêtre cachée. */
export interface GalerieOuverte {
  ouvrir(vue: string, largeur?: number, hauteur?: number): Promise<boolean>;
  executer<T>(code: string): Promise<T>;
  commande<T>(nom: string, parametres?: object): Promise<T>;
  photographier(ou: string, largeur?: number, hauteur?: number): Promise<void>;
  /** Le milieu d'un élément. */
  milieu(selecteur: string): Promise<[number, number]>;
  /** Appuie, glisse de point en point, lâche. */
  glisser(points: readonly (readonly [number, number])[], touches?: Souris): Promise<void>;
  cliquer(x: number, y: number, fois?: number, touches?: Souris): Promise<void>;
  rouler(x: number, y: number, dy: number, touches?: Souris): Promise<void>;
  touche(touche: string, touches?: Souris & { repetee?: boolean }): Promise<void>;
  ecrire(texte: string): Promise<void>;
  /** Les avertissements et les erreurs de la page, depuis la dernière fois. */
  erreurs(): Promise<string[]>;
  fermer(): Promise<void>;
}

const CODES: Readonly<Record<string, number>> = {
  Enter: 13,
  Escape: 27,
  Tab: 9,
  ' ': 32,
  PageUp: 33,
  PageDown: 34,
  End: 35,
  Home: 36,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
  Delete: 46,
  Backspace: 8,
};

export async function lancerGalerie(dossier: string = SORTIE): Promise<GalerieOuverte> {
  const processus = fork(join(APP, 'outils', 'galerie-fenetre.mjs'), [], {
    execPath: ELECTRON,
    // À une image par pixel : sur macOS, cela ne se dit qu'à la ligne de commande.
    execArgv: ['--force-device-scale-factor=1', '--force-color-profile=srgb'],
    env: { ...process.env, ATELIER_GALERIE: dossier },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });
  const attentes = new Map<number, { ok: (v: unknown) => void; non: (e: Error) => void }>();
  let n = 0;
  const attendre = (k: number): Promise<unknown> => new Promise((ok, non) => attentes.set(k, { ok, non }));
  processus.on('message', (m: { n: number; rendu?: unknown; erreur?: string }) => {
    const a = attentes.get(m.n);
    attentes.delete(m.n);
    if (m.erreur === undefined) a?.ok(m.rendu);
    else a?.non(new Error(m.erreur));
  });
  const fin = new Promise<void>((ok) =>
    processus.once('exit', (code) => {
      for (const a of attentes.values()) a.non(new Error(`la galerie s'est fermée (${code})`));
      ok();
    }),
  );
  const ordre = async <T>(nom: string, reste: object = {}): Promise<T> => {
    const k = ++n;
    const reponse = attendre(k);
    processus.send({ n: k, ordre: nom, ...reste });
    return (await reponse) as T;
  };
  await attendre(0);

  const commande = <T>(nom: string, parametres: object = {}): Promise<T> => ordre<T>('commande', { nom, parametres });
  const modifieurs = (t: Souris): number => (t.option === true ? 1 : 0) + (t.maj === true ? 8 : 0);
  const souris = (type: string, x: number, y: number, bouton: Bouton, clics: number, t: Souris): Promise<unknown> =>
    commande('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: bouton,
      buttons: bouton === 'left' && type !== 'mouseReleased' ? 1 : 0,
      clickCount: clics,
      modifiers: modifieurs(t),
    });

  return {
    ouvrir: (vue, largeur = 1440, hauteur = 900) => ordre('ouvrir', { vue, largeur, hauteur }),
    executer: (code) => ordre('executer', { code }),
    commande,
    async photographier(ou, largeur = 1440, hauteur = 900) {
      mkdirSync(dirname(ou), { recursive: true });
      await ordre('photographier', { ou, largeur, hauteur });
    },
    milieu: (selecteur) =>
      ordre('executer', {
        code: `(() => {
          const e = document.querySelector(${JSON.stringify(selecteur)});
          if (e === null) throw new Error(${JSON.stringify(`introuvable : ${selecteur}`)});
          e.scrollIntoView({ block: 'nearest' });
          const c = e.getBoundingClientRect();
          return [c.x + c.width / 2, c.y + c.height / 2];
        })()`,
      }),
    async glisser(points, t = {}) {
      const [depart] = points;
      const arrivee = points.at(-1);
      if (depart === undefined || arrivee === undefined) return;
      await souris('mouseMoved', depart[0], depart[1], 'none', 0, t);
      await souris('mousePressed', depart[0], depart[1], 'left', 1, t);
      for (const [x, y] of points.slice(1)) await souris('mouseMoved', x, y, 'left', 0, t);
      await souris('mouseReleased', arrivee[0], arrivee[1], 'left', 1, t);
    },
    async cliquer(x, y, fois = 1, t = {}) {
      await souris('mouseMoved', x, y, 'none', 0, t);
      for (let k = 1; k <= fois; k++) {
        await souris('mousePressed', x, y, 'left', k, t);
        await souris('mouseReleased', x, y, 'left', k, t);
      }
    },
    async rouler(x, y, dy, t = {}) {
      await commande('Input.dispatchMouseEvent', {
        type: 'mouseWheel',
        x,
        y,
        deltaX: 0,
        deltaY: dy,
        modifiers: modifieurs(t),
      });
    },
    async touche(touche, t = {}) {
      const commun = {
        key: touche,
        code: touche === ' ' ? 'Space' : touche,
        windowsVirtualKeyCode: CODES[touche] ?? 0,
        modifiers: modifieurs(t),
      };
      const texte = touche === 'Enter' ? { text: '\r' } : touche === ' ' ? { text: ' ' } : {};
      await commande('Input.dispatchKeyEvent', {
        type: 'text' in texte ? 'keyDown' : 'rawKeyDown',
        ...commun,
        ...texte,
        autoRepeat: t.repetee === true,
      });
      if (t.repetee !== true) await commande('Input.dispatchKeyEvent', { type: 'keyUp', ...commun });
    },
    async ecrire(texte) {
      await commande('Input.insertText', { text: texte });
    },
    erreurs: () => ordre('erreurs'),
    async fermer() {
      processus.disconnect();
      await fin;
    },
  };
}

/** Une vue de la galerie et la maquette à laquelle elle se compare, zone par zone. */
export interface Vue {
  vue: string;
  planche: Planche;
  hauteur: number;
  zones: Readonly<Record<string, Zone>>;
}

const BARRE = {
  'la barre : le projet': { x: 84, y: 0, largeur: 266, hauteur: 52 },
  'la barre : ce qui joue': { x: 350, y: 0, largeur: 632, hauteur: 52 },
  'la barre : le moteur': { x: 984, y: 0, largeur: 456, hauteur: 52 },
};
/** Attend que EnVrai.svelte ait posé son état. */
export const POSEE = `new Promise((ok) => {
  const voir = () => (document.documentElement.dataset.posee === 'oui' ? ok(true) : setTimeout(voir, 10));
  voir();
})`;
/** À droite des onglets : le son de la piste, puis son côté. */
const LE_SON = { x: 744, y: 54, largeur: 336, hauteur: 52 };
const LE_COTE = { x: 1086, y: 54, largeur: 344, hauteur: 52 };
const PISTES = { x: 0, y: 56, largeur: 220, hauteur: 464 };
const RETOURS = { x: 0, y: 522, largeur: 220, hauteur: 116 };
const VERS_IMPORTER = { x: 0, y: 700, largeur: 220, hauteur: 60 };

/** Le vrai cadre et le vrai écran Importer, devant un faux moteur (EnVrai.svelte). */
export const VUES_DU_CADRE: readonly Vue[] = [
  {
    vue: 'cadre-Main',
    planche: 'Main',
    hauteur: 900,
    zones: {
      ...BARRE,
      'les cinq pistes': PISTES,
      'les retours et le mixage': RETOURS,
      'vers Importer': VERS_IMPORTER,
      'les onglets': { x: 226, y: 54, largeur: 400, hauteur: 52 },
      'le son de la piste': LE_SON,
      'DS | Atelier, Varier, Garder': LE_COTE,
      'Son : le fil': { x: 226, y: 108, largeur: 1200, hauteur: 100 },
      'Son : Osc 1': { x: 226, y: 218, largeur: 293, hauteur: 261 },
      'Son : Osc 2': { x: 528, y: 218, largeur: 294, hauteur: 261 },
      'Son : Osc 3': { x: 831, y: 218, largeur: 293, hauteur: 261 },
      'Son : Mélange': { x: 1133, y: 218, largeur: 293, hauteur: 261 },
      'Son : Filtres': { x: 226, y: 488, largeur: 596, hauteur: 262 },
      'Son : Enveloppes': { x: 831, y: 488, largeur: 293, hauteur: 262 },
      'Son : LFO': { x: 1133, y: 488, largeur: 293, hauteur: 262 },
      'le dock : macros': { x: 0, y: 762, largeur: 636, hauteur: 138 },
      'le dock : molettes': { x: 636, y: 762, largeur: 74, hauteur: 138 },
      'le dock : clavier': { x: 710, y: 762, largeur: 730, hauteur: 138 },
    },
  },
  {
    vue: 'cadre-Importer',
    planche: 'Importer',
    hauteur: 900,
    zones: {
      ...BARRE,
      'les cinq pistes': PISTES,
      'les retours et le mixage': RETOURS,
      'vers Importer': { x: 0, y: 840, largeur: 220, hauteur: 60 },
      'le titre et la source': { x: 226, y: 54, largeur: 1214, hauteur: 52 },
      'la carte': { x: 226, y: 107, largeur: 414, hauteur: 88 },
      'les projets': { x: 226, y: 195, largeur: 414, hauteur: 700 },
      'la console, sans ses écrans : à gauche': { x: 650, y: 150, largeur: 45, hauteur: 446 },
      'la console, sans ses écrans : la charnière': { x: 650, y: 351, largeur: 330, hauteur: 42 },
      // Les vrais écrans de la DS, au bord près (l'écran de verre fait 240 × 184).
      'la console : l’écran du haut': { x: 696, y: 166, largeur: 240, hauteur: 184 },
      'la console : l’écran du bas': { x: 696, y: 394, largeur: 240, hauteur: 184 },
      'le nom, Écouter': { x: 650, y: 600, largeur: 332, hauteur: 90 },
      'les fils': { x: 983, y: 150, largeur: 64, hauteur: 600 },
      'ce qui arrive': { x: 1048, y: 150, largeur: 392, hauteur: 600 },
      'Tels quels, Poussés': { x: 1036, y: 107, largeur: 404, hauteur: 40 },
      'le pied': { x: 1036, y: 836, largeur: 404, hauteur: 60 },
    },
  },
  {
    vue: 'cadre-Pas',
    planche: 'Pas',
    hauteur: 900,
    zones: {
      'le titre et les pistes derrière': { x: 226, y: 108, largeur: 898, hauteur: 34 },
      'les accords': { x: 226, y: 142, largeur: 898, hauteur: 46 },
      'le clavier debout': { x: 226, y: 188, largeur: 78, hauteur: 290 },
      'les notes': { x: 304, y: 188, largeur: 820, hauteur: 290 },
      'la vélocité': { x: 226, y: 478, largeur: 898, hauteur: 48 },
      'la coupure': { x: 226, y: 526, largeur: 898, hauteur: 48 },
      'l’écho': { x: 226, y: 574, largeur: 898, hauteur: 50 },
      'les scènes': { x: 226, y: 624, largeur: 898, hauteur: 126 },
      'le pas choisi : son écran': { x: 1133, y: 107, largeur: 295, hauteur: 116 },
      'le pas choisi : ses réglages': { x: 1133, y: 223, largeur: 295, hauteur: 198 },
    },
  },
  {
    vue: 'cadre-Motif',
    planche: 'Pas',
    hauteur: 900,
    zones: {
      'le motif : son écran': { x: 1133, y: 431, largeur: 295, hauteur: 186 },
      'le motif : ses réglages': { x: 1133, y: 617, largeur: 295, hauteur: 137 },
    },
  },
  {
    vue: 'cadre-Modulation',
    planche: 'Modulation',
    hauteur: 900,
    zones: {
      'Modulation : son côté, Varier, Garder': LE_COTE,
      'Modulation : le LFO': { x: 226, y: 108, largeur: 595, hauteur: 264 },
      'Modulation : le suiveur': { x: 831, y: 108, largeur: 293, hauteur: 264 },
      'Modulation : le lien': { x: 1133, y: 108, largeur: 293, hauteur: 264 },
      'Modulation : la grille': { x: 226, y: 382, largeur: 1200, hauteur: 368 },
    },
  },
  {
    vue: 'cadre-Batterie',
    planche: 'Batterie',
    hauteur: 900,
    zones: {
      'Batterie : le son de la piste': LE_SON,
      'Batterie : son côté, Varier, Garder': LE_COTE,
      'Batterie : la forme du son': { x: 226, y: 108, largeur: 1200, hauteur: 152 },
      'Batterie : le corps': { x: 226, y: 270, largeur: 293, hauteur: 256 },
      'Batterie : la claque': { x: 528, y: 270, largeur: 293, hauteur: 256 },
      'Batterie : le bruit': { x: 831, y: 270, largeur: 293, hauteur: 256 },
      'Batterie : la couleur': { x: 1133, y: 270, largeur: 293, hauteur: 256 },
      'Batterie : la grille': { x: 226, y: 536, largeur: 1200, hauteur: 214 },
      'Batterie : les macros': { x: 0, y: 762, largeur: 636, hauteur: 138 },
    },
  },
  {
    vue: 'cadre-Effets',
    planche: 'Effets',
    hauteur: 900,
    zones: {
      'Effets : son côté, Varier, Garder': LE_COTE,
      'Effets : la saturation': { x: 226, y: 108, largeur: 293, hauteur: 264 },
      'Effets : l’égaliseur': { x: 528, y: 108, largeur: 293, hauteur: 264 },
      'Effets : le chorus': { x: 831, y: 108, largeur: 293, hauteur: 264 },
      'Effets : les grains': { x: 1133, y: 108, largeur: 293, hauteur: 264 },
      'Effets : l’écho': { x: 226, y: 382, largeur: 293, hauteur: 264 },
      'Effets : la réverbe': { x: 528, y: 382, largeur: 293, hauteur: 264 },
      'Effets : la largeur': { x: 831, y: 382, largeur: 293, hauteur: 264 },
      'Effets : l’emplacement vide': { x: 1133, y: 382, largeur: 293, hauteur: 264 },
      'Effets : le fil au retour': { x: 216, y: 372, largeur: 1220, hauteur: 10 },
      'Effets : la bibliothèque': { x: 226, y: 656, largeur: 1200, hauteur: 94 },
    },
  },
  {
    vue: 'cadre-Sonotheque',
    planche: 'Sonotheque',
    hauteur: 900,
    zones: {
      'Sonothèque : son côté, Varier, Garder': LE_COTE,
      'Sonothèque : le son de la piste': LE_SON,
      'les cinq pistes': PISTES,
      'Sonothèque : les familles': { x: 226, y: 108, largeur: 178, hauteur: 642 },
      'Sonothèque : la recherche': { x: 414, y: 108, largeur: 440, hauteur: 80 },
      'Sonothèque : la liste': { x: 414, y: 188, largeur: 440, hauteur: 562 },
      'Sonothèque : la carte': { x: 864, y: 108, largeur: 562, hauteur: 322 },
      'Sonothèque : les cellules de la carte': { x: 864, y: 436, largeur: 562, hauteur: 70 },
      'Sonothèque : Varier': { x: 864, y: 517, largeur: 276, hauteur: 156 },
      'Sonothèque : Varier, ses cellules': { x: 864, y: 678, largeur: 276, hauteur: 72 },
      'Sonothèque : Croiser': { x: 1150, y: 517, largeur: 276, hauteur: 156 },
      'Sonothèque : Croiser, ses cellules': { x: 1150, y: 678, largeur: 276, hauteur: 72 },
      'Sonothèque : les macros': { x: 0, y: 762, largeur: 636, hauteur: 138 },
    },
  },
  {
    vue: 'cadre-Mixage',
    planche: 'Mixage',
    hauteur: 900,
    zones: {
      'la barre : le projet': BARRE['la barre : le projet'],
      'la barre : ce qui joue': BARRE['la barre : ce qui joue'],
      // Leurs niveaux suivent la télémétrie des tranches : un nom à part, pour leur tolérance.
      'Mixage : la barre, le moteur': BARRE['la barre : le moteur'],
      'les cinq pistes': PISTES,
      'Mixage : les retours et le mixage': RETOURS,
      'Mixage : le titre et les boutons': { x: 226, y: 52, largeur: 1200, hauteur: 56 },
      'Mixage : le morceau': { x: 226, y: 108, largeur: 1200, hauteur: 104 },
      'Mixage : Accords': { x: 226, y: 222, largeur: 133, hauteur: 666 },
      'Mixage : Basse': { x: 369, y: 222, largeur: 133, hauteur: 666 },
      'Mixage : Arpège': { x: 512, y: 222, largeur: 133, hauteur: 666 },
      'Mixage : Mélodie': { x: 655, y: 222, largeur: 133, hauteur: 666 },
      'Mixage : Batterie': { x: 798, y: 222, largeur: 133, hauteur: 666 },
      'Mixage : Écho': { x: 941, y: 222, largeur: 133, hauteur: 666 },
      'Mixage : Réverbe': { x: 1084, y: 222, largeur: 133, hauteur: 666 },
      'Mixage : le général': { x: 1227, y: 222, largeur: 199, hauteur: 666 },
    },
  },
];

export const VUES: readonly Vue[] = [
  {
    vue: 'planche',
    planche: 'Style',
    hauteur: 1672,
    zones: {
      'le module agrandi': { x: 500, y: 106, largeur: 664, hauteur: 588 },
      'les légendes': { x: 1180, y: 225, largeur: 200, hauteur: 335 },
      'la cellule et ses états': { x: 60, y: 800, largeur: 1320, hauteur: 160 },
      'les couleurs': { x: 60, y: 1000, largeur: 1320, hauteur: 290 },
      'les textes': { x: 60, y: 1335, largeur: 480, hauteur: 280 },
      'les boutons et les choix': { x: 590, y: 1380, largeur: 480, hauteur: 50 },
      'les pads et le niveau': { x: 590, y: 1442, largeur: 510, hauteur: 44 },
      'le clavier': { x: 590, y: 1498, largeur: 790, hauteur: 106 },
    },
  },
  {
    vue: 'Main',
    planche: 'Main',
    hauteur: 900,
    zones: {
      'onglets de page': { x: 226, y: 56, largeur: 400, hauteur: 50 },
      'DS | Atelier, Varier, Garder': { x: 1086, y: 56, largeur: 344, hauteur: 48 },
      'Osc 1': { x: 226, y: 218, largeur: 293, hauteur: 261 },
      'Osc 2': { x: 528, y: 218, largeur: 294, hauteur: 261 },
      'Osc 3 (le relief)': { x: 831, y: 218, largeur: 293, hauteur: 261 },
      'Mélange (les harmoniques)': { x: 1133, y: 218, largeur: 293, hauteur: 261 },
      Filtres: { x: 226, y: 488, largeur: 596, hauteur: 262 },
      Enveloppes: { x: 831, y: 488, largeur: 293, hauteur: 262 },
      LFO: { x: 1133, y: 488, largeur: 293, hauteur: 262 },
      'le dock : macros': { x: 0, y: 762, largeur: 636, hauteur: 138 },
      'le dock : molettes': { x: 636, y: 762, largeur: 74, hauteur: 138 },
      'le dock : clavier': { x: 710, y: 762, largeur: 730, hauteur: 138 },
    },
  },
  {
    vue: 'Mixage',
    planche: 'Mixage',
    hauteur: 900,
    zones: {
      'un spectre (Accords)': { x: 226, y: 222, largeur: 133, hauteur: 96 },
      'le spectre du général': { x: 1227, y: 222, largeur: 199, hauteur: 96 },
      'le curseur des Accords': { x: 233, y: 642, largeur: 124, hauteur: 212 },
      'le curseur de la Basse': { x: 376, y: 642, largeur: 124, hauteur: 212 },
      'le curseur du général': { x: 1240, y: 642, largeur: 182, hauteur: 212 },
    },
  },
  {
    vue: 'Importer',
    planche: 'Importer',
    hauteur: 900,
    zones: { 'le tableau des projets': { x: 232, y: 200, largeur: 400, hauteur: 600 } },
  },
];

/**
 * Les vues de la nouvelle interface : chaque « vue.ts » posé dans fenetre/, lieux/, feuilles/ ou galerie/grille/,
 * trouvé seul (rien n'est à inscrire ici). La galerie les montre sous « grille-<nom> » ; essais/app/grille-vues.test.ts
 * les compare à leur planche. Un vue.ts n'importe que des types : il se lit ici, sous Node, sans Svelte.
 */
export async function vuesDeLaGrille(): Promise<VueGrille[]> {
  const racine = join(APP, 'src', 'interface');
  const fichiers = ['fenetre', 'lieux', 'feuilles', 'galerie/grille']
    .flatMap((d) => globSync(`${d}/**/vue.ts`, { cwd: racine }))
    .sort();
  const vues: VueGrille[] = [];
  for (const f of fichiers) {
    const m = (await import(pathToFileURL(join(racine, f)).href)) as { VUES?: readonly VueGrille[] };
    if (m.VUES === undefined) throw new Error(`${f} n'exporte pas VUES`);
    vues.push(...m.VUES);
  }
  const noms = vues.map((v) => v.nom);
  const double = noms.find((n, i) => noms.indexOf(n) !== i);
  if (double !== undefined) throw new Error(`deux vues se nomment « ${double} »`);
  return vues;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await construireGalerie();
  if (process.argv.includes('--ouvrir')) {
    spawnSync(ELECTRON, [join(SORTIE, 'galerie', 'index.html')], { stdio: 'inherit' });
  } else {
    const g = await lancerGalerie();
    // « --grille » : seulement les vues de la nouvelle interface ; un nom de plus : seulement celles qui commencent ainsi.
    const seules = process.argv.includes('--grille');
    const debut = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '';
    const grille = (await vuesDeLaGrille())
      .filter((v) => v.nom.startsWith(debut))
      .map((v) => ({ vue: `grille-${v.nom}`, planche: v.planche, hauteur: v.hauteur ?? 900, zones: v.zones }));
    try {
      for (const { vue, planche, hauteur, zones } of [...(seules ? [] : [...VUES, ...VUES_DU_CADRE]), ...grille]) {
        await g.ouvrir(vue, 1440, hauteur);
        if (vue.startsWith('cadre-') || vue.startsWith('grille-')) await g.executer(POSEE);
        const photo = join(SORTIE, 'photos', `${vue}.png`);
        await g.photographier(photo, 1440, hauteur);
        console.log(`${planche} : ${photo}`);
        for (const [nom, zone] of Object.entries(zones)) {
          const ecarts = join(SORTIE, 'photos', 'ecarts', `${vue}-${nom.replace(/[^\p{L}\d]+/gu, '-')}.png`);
          const r = comparerAMaquette(photo, planche, { zone, ecarts });
          console.log(`  ${nom.padEnd(32)} ${(r.part * 100).toFixed(2).replace('.', ',').padStart(6)} %`);
        }
      }
      await g.ouvrir('elements');
      await g.photographier(join(SORTIE, 'photos', 'elements.png'));
      for (const e of await g.erreurs()) console.log(`la page dit : ${e}`);
    } finally {
      await g.fermer();
    }
  }
}
