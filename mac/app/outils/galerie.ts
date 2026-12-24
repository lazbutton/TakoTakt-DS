// TakoTakt Atelier : la galerie des composants, construite et photographiée fenêtre cachée.
//
//   node outils/galerie.ts                 la construit, photographie ses vues, les compare aux maquettes
//   node outils/galerie.ts --ouvrir        la construit et l'ouvre dans une fenêtre, pour l'essayer
//   node outils/galerie.ts --grille Jouer  seulement les vues de la fenêtre d'aujourd'hui dont le nom commence ainsi
//   node outils/galerie.ts --compo Socle   seulement celles de la fenêtre à deux modes, à la taille de leur planche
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
import { tailleDeLaPlanche, type VueCompo } from '../src/interface/modes/vues.ts';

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
  ctrl?: boolean;
  cmd?: boolean;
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
  const modifieurs = (t: Souris): number =>
    (t.option === true ? 1 : 0) + (t.ctrl === true ? 2 : 0) + (t.cmd === true ? 4 : 0) + (t.maj === true ? 8 : 0);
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
  planche: Planche | VueGrille['planche'] | VueCompo['planche'];
  /** La taille de la fenêtre photographiée ; sans largeur : 1440. */
  largeur?: number;
  hauteur: number;
  zones: Readonly<Record<string, Zone>>;
}

/** Attend que la vue ait posé son état (EnVraiGrille.svelte). */
export const POSEE = `new Promise((ok) => {
  const voir = () => (document.documentElement.dataset.posee === 'oui' ? ok(true) : setTimeout(voir, 10));
  voir();
})`;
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
    const m = (await import(pathToFileURL(join(racine, f)).href)) as {
      VUES?: readonly VueGrille[];
      VUES_COMPO?: readonly VueCompo[];
    };
    // Une feuille peut n'avoir de vue que dans la fenêtre à deux modes (vuesDeCompo).
    if (m.VUES === undefined && m.VUES_COMPO === undefined) throw new Error(`${f} n'exporte ni VUES ni VUES_COMPO`);
    vues.push(...(m.VUES ?? []));
  }
  return sansDouble(vues);
}

function sansDouble<V extends { nom: string }>(vues: V[]): V[] {
  const noms = vues.map((v) => v.nom);
  const double = noms.find((n, i) => noms.indexOf(n) !== i);
  if (double !== undefined) throw new Error(`deux vues se nomment « ${double} »`);
  return vues;
}

/**
 * Les vues de la fenêtre à deux modes : chaque « vue.ts » posé dans modes/, feuilles/ ou galerie/compo/ qui exporte
 * VUES_COMPO, trouvé seul. La galerie les montre sous « compo-<nom> », à la taille de leur planche ;
 * essais/app/compo-vues.test.ts les compare à elle.
 */
export async function vuesDeCompo(): Promise<VueCompo[]> {
  const racine = join(APP, 'src', 'interface');
  const fichiers = ['modes', 'feuilles', 'galerie/compo'].flatMap((d) => globSync(`${d}/**/vue.ts`, { cwd: racine }));
  const vues: VueCompo[] = [];
  for (const f of fichiers.sort()) {
    const m = (await import(pathToFileURL(join(racine, f)).href)) as {
      VUES?: unknown;
      VUES_COMPO?: readonly VueCompo[];
    };
    if (m.VUES === undefined && m.VUES_COMPO === undefined) throw new Error(`${f} n'exporte ni VUES ni VUES_COMPO`);
    vues.push(...(m.VUES_COMPO ?? []));
  }
  return sansDouble(vues);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await construireGalerie();
  if (process.argv.includes('--ouvrir')) {
    spawnSync(ELECTRON, [join(SORTIE, 'galerie', 'index.html')], { stdio: 'inherit' });
  } else {
    const g = await lancerGalerie();
    // « --grille », « --compo » : seulement les vues de l'une ou l'autre fenêtre ; un nom de plus : seulement celles qui
    // commencent ainsi.
    const [grilleSeule, compoSeule] = [process.argv.includes('--grille'), process.argv.includes('--compo')];
    const debut = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '';
    const grille: Vue[] = (await vuesDeLaGrille())
      .filter((v) => v.nom.startsWith(debut))
      .map((v) => ({ vue: `grille-${v.nom}`, planche: v.planche, hauteur: v.hauteur ?? 900, zones: v.zones }));
    const compo: Vue[] = (await vuesDeCompo())
      .filter((v) => v.nom.startsWith(debut))
      .map((v) => {
        const [largeur, hauteur] = tailleDeLaPlanche(v.planche);
        return { vue: `compo-${v.nom}`, planche: v.planche, largeur, hauteur, zones: v.zones };
      });
    const toutes = grilleSeule || compoSeule ? [] : VUES;
    try {
      for (const { vue, planche, largeur = 1440, hauteur, zones } of [
        ...toutes,
        ...(compoSeule ? [] : grille),
        ...(grilleSeule ? [] : compo),
      ]) {
        await g.ouvrir(vue, largeur, hauteur);
        if (/^(grille|compo)-/.test(vue)) await g.executer(POSEE);
        const photo = join(SORTIE, 'photos', `${vue}.png`);
        await g.photographier(photo, largeur, hauteur);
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
