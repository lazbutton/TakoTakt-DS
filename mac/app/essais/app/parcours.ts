// De quoi mener l'app entière d'un bout à l'autre, avec le vrai moteur (S42) : l'ouvrir devant une carte ou un
// projet, toucher ce qui se touche, et relever ce que le moteur dit entendre. Rien ne se mesure à l'horloge : un
// niveau se lit à sa place dans le morceau, et l'on attend toujours un fait.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { expect } from 'vitest';

import { coder } from '../../src/gen/protocole';
import type { IdReglage } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { REPRENDRE } from '../../src/interface/textes/depart';
import {
  aLaConsole,
  allumerLeContinu,
  auMorceau,
  avecLesMacrosDOffice,
  compiler,
  ecrireProjet,
  Historique,
  importerProjet,
  lireProjet,
  projetNeuf,
  type Operation,
  type Projet,
} from '../../src/modele';
import type { MessageDuMoteur } from '../../src/pont/api';
import { DEMO, DEMO_SDS } from '../unitaires/demo';
import { attendreLaFin, lancerApp, vivant, type Lancee } from './lancer';
import { PATIENCE, patient } from './patience';

export const BUILD = join(import.meta.dirname, '../../../build/essais-app');
export const FICHIER_DEMO = join(import.meta.dirname, '../../../contrats/vecteurs/import/demo.sds');
export const s = JSON.stringify;
/** Sous ce niveau (dB), une tranche se tait ; au-dessus de l'autre, elle s'entend. */
export const MUETTE = -190;
export const SONNE = -60;
export const [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE, ECHO, REVERBE, GENERAL] = [0, 1, 2, 3, 4, 5, 6, 7] as const;
export const PISTES = ['Chords', 'Bass', 'Arp', 'Melody', 'Drums'] as const;

/**
 * Dans la page : rend la main quand le moteur a pris tout ce qu'on vient de faire, et que la page a lu tout ce qu'il disait avant.
 * Une question part derrière, dans la même file ; sa réponse vient après ce qui était encore en chemin. Sans elle, un
 * « oublier » juste après un geste laisse passer le son d'avant : deux relevés ici, une demi-seconde sur une machine figée.
 * « magasin » : celui de la page (« window.etabliOuvert.magasin »).
 */
export const passe = (magasin: string): string => `new Promise((ok) => {
  const m = ${magasin};
  const fin = m.entendre((r) => { if (r.type === 'sorties') { fin(); ok(true); } });
  m.envoyer({ type: 'sorties_lire' });
})`;

/** Dans la page : tout ce que dit le moteur, et les crêtes rangées à la place où elles s'entendent. */
export const OUTILS = `(() => {
  window.recus = [];
  window.releves = [];
  window.ici = null;
  // Le moteur ne redit pas des niveaux qui n'ont pas changé : ceux d'avant valent encore.
  // Onze tranches, à leur rang : les huit premières, puis les trois pistes de plus, qui ont leur message.
  window.cretes = Array(11).fill(-200);
  // La place du relevé d'avant : celui qui vient part de là. Ses crêtes sont les plus hautes depuis le message
  // d'avant du moteur ; sur une machine chargée, deux relevés sont à plus d'un pas l'un de l'autre.
  window.depuis = null;
  window.atelier.moteur.recevoir((lot) => {
    let neuf = false;
    for (const m of lot) {
      window.recus.push(m);
      if (m.type === 'position') window.ici = m;
      const cretes = () => m.tranches.map((t) => Math.max(t.crete_g, t.crete_d));
      if (m.type === 'niveaux') window.cretes = [...cretes(), ...window.cretes.slice(8)];
      if (m.type === 'niveaux_suite') window.cretes = [...window.cretes.slice(0, 8), ...cretes()];
      neuf ||= m.type === 'position' || m.type === 'niveaux';
    }
    if (!neuf) return;
    const pas = window.ici?.lecture === 1 ? window.ici.pas_morceau : null;
    window.releves.push({ pas, de: window.depuis, c: window.cretes });
    window.depuis = pas;
  });
  window.oublier = () => { window.recus.length = 0; window.releves.length = 0; };
  window.nom = (b) => b.getAttribute('aria-label') ?? b.innerText.trim().split('\\n')[0];
  window.elements = (nom) => [...document.querySelectorAll('button, [role=button], [role=slider], [role=switch], [role=option], [role=radio], [role=tab]')]
    .filter((b) => window.nom(b) === nom);
  window.bouton = (nom) => window.elements(nom).find((b) => !b.disabled && b.getAttribute('aria-disabled') !== 'true');
  window.touche = (e, key, plus) => {
    for (const quoi of ['keydown', 'keyup']) e.dispatchEvent(
      new KeyboardEvent(quoi, { key, bubbles: true, cancelable: true, ...plus }));
  };
  // Les crêtes d'une tranche dans les n derniers relevés ; rien, s'il n'y en a pas encore autant.
  window.derniers = (t, n) => window.releves.length < n ? null : window.releves.slice(-n).map((r) => r.c[t]);
  window.haut = (t, n) => { const l = window.derniers(t, n); return l === null ? NaN : Math.max(...l); };
  window.bas = (t, n) => { const l = window.derniers(t, n); return l === null ? NaN : Math.min(...l); };
  // Celles d'une tranche entre deux pas d'un motif de cette longueur, depuis le dernier oubli. « depuis » : seulement
  // celles des relevés partis de ce pas du même tour, ou d'après : un relevé parti plus tôt a aussi entendu ce qui le
  // précède.
  window.entre = (t, de, a, longueur, depuis) => window.releves
    .filter((r) => r.pas !== null && r.pas % longueur >= de && r.pas % longueur < a)
    .filter((r) => depuis === undefined ||
      (r.de !== null && r.pas >= r.de && r.pas - r.de <= r.pas % longueur - depuis))
    .map((r) => r.c[t]);
})()`;

export interface Modifs {
  maj?: boolean;
  option?: boolean;
  ctrl?: boolean;
  cmd?: boolean;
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

export interface Parcours {
  app: Lancee;
  /** Où ranger les fichiers de cet essai. */
  dossier: string;
  /** Les projets de la fausse carte. */
  carte: string;
  /** Attend un fait de la page ; s'il ne vient pas, l'erreur dit lequel. */
  attendre<T>(quoi: string, expression: string, patience?: number): Promise<T>;
  toucher(nom: string): Promise<void>;
  /** Frappe une touche : sur la fenêtre, ou sur l'élément de ce sélecteur, qui prend le focus. */
  touche(key: string, plus?: KeyboardEventInit, selecteur?: string): Promise<void>;
  /** Une vraie touche du clavier (Input.dispatchKeyEvent), Tab comprise : elle va où est le focus. */
  frapper(touche: string, t?: Modifs): Promise<void>;
  /** Va par Tab jusqu'à ce que le focus soit sur l'élément de ce nom ; s'il ne s'atteint pas, l'erreur dit par où l'on est
   * passé. « t » : ce qu'on tient avec Tab (Option, dans la fenêtre à deux modes, où Tab seul change de mode). */
  tabJusqua(nom: string, au_plus?: number, t?: Modifs): Promise<void>;
  /** Donne cette taille à ce que montre la fenêtre. */
  taille(largeur: number, hauteur: number): Promise<void>;
  /** Mène un réglage au clavier : son élément prend le focus, puis chaque touche. */
  regler(id: IdReglage, ...touches: string[]): Promise<number>;
  lire(): Promise<void>;
  arreter(): Promise<void>;
  annuler(): Promise<void>;
  /** Oublie ce que le moteur a dit jusqu'ici. */
  oublier(): Promise<void>;
  recus<T extends MessageDuMoteur['type']>(type: T): Promise<Extract<MessageDuMoteur, { type: T }>[]>;
  /** Attend que la tranche s'entende, ou se taise, pendant n relevés de suite. */
  sonne(tranche: number, n?: number): Promise<void>;
  tait(tranche: number, n?: number): Promise<void>;
  /** Attend n relevés de plus : le temps que le moteur en dise plus, quel que soit le temps que ça prend. */
  releves(n: number): Promise<void>;
  /** La plus haute crête d'une tranche entre deux pas du motif, une fois qu'on en a au moins « combien ». « depuis » :
   * pour une fenêtre qui doit se taire, le pas du tour où le silence commence. Les crêtes d'un relevé sont les plus
   * hautes depuis le relevé d'avant, qui peut être loin sur une machine chargée : celui qui part d'avant ce pas a
   * aussi entendu ce qui sonnait, et ne compte pas. */
  crete(tranche: number, de: number, a: number, longueur?: number, combien?: number, depuis?: number): Promise<number>;
  /** « Enregistrer sous » un fichier neuf, et ce qui y est écrit. */
  enregistrer(nom?: string): Promise<{ chemin: string; projet: Projet; texte: string }>;
  ouvrir(chemin: string): Promise<void>;
  photo(nom: string): Promise<string>;
  /** Rien n'a été refusé, ni par la page, ni par le moteur. */
  sansReproche(): Promise<void>;
  /** Tue l'app (un projet modifié ne se ferme pas poliment), et attend qu'elle et son moteur soient partis. */
  fermer(): Promise<void>;
}

const ouverts: Parcours[] = [];
/** À mettre dans afterEach : aucune app ne reste, que l'essai ait réussi ou non. */
export async function toutFermer(): Promise<void> {
  for (const p of ouverts.splice(0)) await p.fermer();
}

export interface Depart {
  /** Les fichiers de la fausse carte ; sans rien : la démo. */
  carte?: Readonly<Record<string, Uint8Array | string>>;
  /** Le projet à ouvrir en arrivant. */
  projet?: Projet;
  env?: Record<string, string>;
}

export async function partir(nom: string, depart: Depart = {}): Promise<Parcours> {
  const dossier = join(BUILD, `parcours-${nom}-${process.pid}`);
  rmSync(dossier, { recursive: true, force: true });
  const carte = join(dossier, 'volumes', 'R4', 'takotakt', 'projets');
  mkdirSync(carte, { recursive: true });
  if (depart.carte === undefined) copyFileSync(FICHIER_DEMO, join(carte, 'demo.sds'));
  else for (const [f, contenu] of Object.entries(depart.carte)) writeFileSync(join(carte, f), contenu);
  const app = lancerApp(nom, { ATELIER_RESTE: '1', ATELIER_VOLUMES: join(dossier, 'volumes'), ...depart.env });
  let ecrits = 0;
  const p: Parcours = {
    app,
    dossier,
    carte,
    attendre: async <T>(quoi: string, expression: string, patience = PATIENCE): Promise<T> => {
      const r = await app.page<{ v?: T; non?: true; vu?: string }>(`new Promise((ok) => {
        const fin = Date.now() + ${patient(patience)};
        const voir = () => {
          let v;
          try { v = (${expression}); } catch { v = undefined; }
          if (v) ok({ v });
          else if (Date.now() > fin) ok({ non: true, vu: JSON.stringify({ ici: window.ici, dernier: window.releves?.at(-1) }) });
          else setTimeout(voir, 20);
        };
        voir();
      })`);
      if (r.non === true) throw new Error(`jamais vu : ${quoi} (${r.vu})`);
      return r.v as T;
    },
    toucher: async (quoi) => {
      await p.attendre(`« ${quoi} », à toucher`, `window.bouton(${s(quoi)}) !== undefined`);
      await app.page(`window.bouton(${s(quoi)}).click()`);
    },
    touche: async (key, plus = {}, selecteur) => {
      if (selecteur !== undefined) await p.attendre(selecteur, `document.querySelector(${s(selecteur)}) !== null`);
      const ou = selecteur === undefined ? 'window' : `document.querySelector(${s(selecteur)})`;
      await app.page(`(() => { const e = ${ou}; e.focus?.(); window.touche(e, ${s(key)}, ${s(plus)}); })()`);
    },
    frapper: async (touche, t = {}) => {
      const lettre = /^[a-z]$/i.test(touche);
      const commun = {
        key: touche,
        code: touche === ' ' ? 'Space' : lettre ? `Key${touche.toUpperCase()}` : touche,
        windowsVirtualKeyCode: CODES[touche] ?? (lettre ? touche.toUpperCase().charCodeAt(0) : 0),
        modifiers:
          (t.option === true ? 1 : 0) + (t.ctrl === true ? 2 : 0) + (t.cmd === true ? 4 : 0) + (t.maj === true ? 8 : 0),
      };
      const texte = touche === 'Enter' ? '\r' : touche.length === 1 && t.cmd !== true ? touche : undefined;
      const envoyer = (parametres: object): Promise<unknown> =>
        app.demander({ faire: 'commande', nom: 'Input.dispatchKeyEvent', parametres });
      await envoyer({ type: texte === undefined ? 'rawKeyDown' : 'keyDown', ...commun, ...(texte && { text: texte }) });
      await envoyer({ type: 'keyUp', ...commun });
    },
    tabJusqua: async (nom, auPlus = 250, t = {}) => {
      const vus: string[] = [];
      for (let i = 0; i < auPlus; i++) {
        await p.frapper('Tab', t);
        const ici = await app.page<string>(
          `(() => { const e = document.activeElement; return e === null || e === document.body ? '' : window.nom(e) || e.tagName; })()`,
        );
        if (ici === nom) return;
        vus.push(ici);
      }
      throw new Error(`Tab ne mène pas à « ${nom} » ; vu : ${[...new Set(vus)].join(' | ')}`);
    },
    taille: async (largeur, hauteur) => {
      await app.demander({ faire: 'taille', largeur, hauteur });
      await p.attendre(`${largeur} × ${hauteur}`, `innerWidth === ${largeur} && innerHeight === ${hauteur}`);
    },
    regler: async (id, ...touches) => {
      const ou = `[data-reglage="${id}"] [tabindex]`;
      for (const t of touches) await p.touche(t, {}, ou);
      return Number(await app.page(`document.querySelector(${s(ou)}).getAttribute('aria-valuenow')`));
    },
    lire: async () => {
      await p.toucher(CADRE.barre.lire);
      await p.attendre('la lecture', 'window.ici?.lecture === 1');
    },
    arreter: async () => {
      await p.toucher(CADRE.barre.arreter);
      await p.attendre("l'arrêt", 'window.ici?.lecture === 0');
    },
    annuler: () => p.touche('z', { metaKey: true }),
    oublier: async () => void (await app.page('window.oublier()')),
    recus: async (type) => (await app.page(`window.recus.filter((m) => m.type === ${s(type)})`)) as never,
    sonne: async (t, n = 10) =>
      void (await p.attendre(`la tranche ${t} s'entend`, `window.haut(${t}, ${n}) > ${SONNE}`)),
    tait: async (t, n = 10) =>
      void (await p.attendre(`la tranche ${t} se tait`, `window.haut(${t}, ${n}) < ${MUETTE}`)),
    releves: async (n) => {
      const la = await app.page<number>('window.releves.length');
      await p.attendre(`${n} relevés de plus`, `window.releves.length >= ${la + n}`);
    },
    crete: async (t, de, a, longueur = 16, combien = 4, depuis) =>
      Math.max(
        ...(await p.attendre<number[]>(
          `la tranche ${t} entre les pas ${de} et ${a}`,
          `((l) => l.length >= ${combien} && l)(window.entre(${t}, ${de}, ${a}, ${longueur}, ${depuis}))`,
        )),
      ),
    enregistrer: async (nomDuFichier = `essai-${++ecrits}`) => {
      const chemin = join(dossier, `${nomDuFichier}.atelier`);
      await app.demander({ faire: 'dialogues', chemins: [chemin] });
      await p.touche('s', { metaKey: true, shiftKey: true });
      await p.attendre(
        `« ${nomDuFichier} » enregistré`,
        `document.body.innerText.includes(${s(CADRE.annonces.enregistre(nomDuFichier))})`,
      );
      const texte = readFileSync(chemin, 'utf8');
      return { chemin, projet: lireProjet(texte), texte };
    },
    ouvrir: async (chemin) => {
      await p.oublier();
      await app.demander({ faire: 'dialogues', chemins: [chemin] });
      await p.touche('o', { metaKey: true });
      const nomDuFichier = basename(chemin, '.atelier');
      await p.attendre(
        `« ${nomDuFichier} » ouvert`,
        `window.bouton(${s(CADRE.barre.projet(nomDuFichier))}) !== undefined`,
      );
      // Le projet entier part au moteur, qui répond par sa place, au début.
      await p.attendre(
        'sa place au début',
        `window.recus.some((m) => m.type === 'position' && m.lecture === 0 && m.pas_morceau === 0)`,
      );
    },
    photo: async (quoi) => {
      const chemin = join(app.dossier, `${quoi}.png`);
      await app.demander({ faire: 'capture', chemin });
      return chemin;
    },
    sansReproche: async () => {
      const dits = await app.page<MessageDuMoteur[]>(
        `window.recus.filter((m) => /^(erreur|ignore|son_ecarte)$/.test(m.type))`,
      );
      expect(dits).toEqual([]);
      expect(app.journal()).not.toMatch(/message refusé|Uncaught|TypeError|ReferenceError/);
    },
    fermer: async () => {
      const pid = app.processus.pid ?? 0;
      if (!vivant(pid)) return;
      const moteur = ((await app.demander({ faire: 'etat' }).catch(() => null)) as { moteur: { pid: number } } | null)
        ?.moteur.pid;
      app.processus.kill('SIGKILL');
      await app.fin;
      if (moteur !== undefined && moteur !== null) expect(await attendreLaFin(moteur), 'le moteur reste').toBe(true);
    },
  };
  ouverts.push(p);
  await app.resultat();
  await app.page(OUTILS);
  // Celle d'avant, où un essai commence ; la nouvelle, s'il l'a demandée (ATELIER_FENETRE, principal.ts).
  await p.attendre('la fenêtre', `(document.querySelector('.fenetre.grille') ?? window.bureauOuvert) != null`);
  if (depart.projet !== undefined) {
    const chemin = join(dossier, 'Départ.atelier');
    writeFileSync(chemin, ecrireProjet(depart.projet));
    await p.ouvrir(chemin);
  }
  return p;
}

/** Reprend par la feuille Importer le projet choisi de la carte : elle se ferme, et il est ouvert. */
export async function importer(p: Parcours): Promise<void> {
  await p.app.demander({ faire: 'menu', id: 'importer' });
  await p.toucher(REPRENDRE.reprendre);
  await p.attendre('la feuille fermée', `document.querySelector('[data-feuille]') === null`);
}

// --- Des projets écrits d'avance --------------------------------------------------------------------------------

/** Un projet mené par ses opérations. */
export function projetFait(depart: Projet, operations: readonly Operation[]): Projet {
  const h = new Historique(depart);
  for (const o of operations) h.faire(o);
  return h.projet;
}
/** La démo jouée par la console : ce que donnait un import d'avant S217, au réglage près (modele/importer.test.ts). */
export const laDemo = (): Projet => aLaConsole(importerProjet(DEMO, DEMO_SDS));
/** La démo telle que l'app l'ouvre : à l'Atelier, coupe-continu allumé, ses macros posées. */
export const laDemoReprise = (): Projet => avecLesMacrosDOffice(allumerLeContinu(importerProjet(DEMO, DEMO_SDS)));
export const regle = (tranche: number, id: IdReglage, valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: { tranche, rang, id },
  valeur,
});
export const auMorceauDe = (id: IdReglage, valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});

/** Un projet où rien ne joue qu'on ne l'ait demandé : une mesure à 120, tout du côté Atelier, un son nu (un sinus
 * qui s'arrête net), sans écho ni effet. */
export function projetNu(...plus: Operation[]): Projet {
  return projetFait(projetNeuf('Nu'), [auMorceauDe('morceau.tempo', 120), ...plus]);
}

/** Le projet en trames, comme l'app le donne au moteur. */
export const enTrames = (p: Projet): Buffer => Buffer.concat(compiler(p).map((m) => coder(m)));
