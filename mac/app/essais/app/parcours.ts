// De quoi mener l'app entière d'un bout à l'autre, avec le vrai moteur (S42) : l'ouvrir devant une carte ou un
// projet, toucher ce qui se touche, et relever ce que le moteur dit entendre. Rien ne se mesure à l'horloge : un
// niveau se lit à sa place dans le morceau, et l'on attend toujours un fait.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { expect } from 'vitest';

import { coder } from '../../src/gen/protocole';
import type { IdReglage } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { IMPORTER } from '../../src/interface/textes/importer';
import {
  auMorceau,
  compiler,
  ecrireProjet,
  Historique,
  importerProjet,
  lireProjet,
  projetNeuf,
  type Operation,
  type Projet,
} from '../../src/modele';
import type { InterfaceMontree, MessageDuMoteur } from '../../src/pont/api';
import { DEMO, DEMO_SDS } from '../unitaires/demo';
import { attendreLaFin, lancerApp, montrerLInterface, vivant, type Lancee } from './lancer';

export const BUILD = join(import.meta.dirname, '../../../build/essais-app');
export const FICHIER_DEMO = join(import.meta.dirname, '../../../contrats/vecteurs/import/demo.sds');
export const s = JSON.stringify;
/** Sous ce niveau (dB), une tranche se tait ; au-dessus de l'autre, elle s'entend. */
export const MUETTE = -190;
export const SONNE = -60;
export const [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE, ECHO, REVERBE, GENERAL] = [0, 1, 2, 3, 4, 5, 6, 7] as const;
export const PISTES = ['Accords', 'Basse', 'Arpège', 'Mélodie', 'Batterie'] as const;

/** Ce qu'on attend au plus d'un fait : assez pour une machine très chargée, et l'essai dit alors ce qui manque. */
const PATIENCE = Number(process.env['ATELIER_PATIENCE'] ?? 60_000);

/** Dans la page : tout ce que dit le moteur, et les crêtes rangées à la place où elles s'entendent. */
export const OUTILS = `(() => {
  window.recus = [];
  window.releves = [];
  window.ici = null;
  // Le moteur ne redit pas des niveaux qui n'ont pas changé : ceux d'avant valent encore.
  window.cretes = Array(8).fill(-200);
  window.atelier.moteur.recevoir((lot) => {
    let neuf = false;
    for (const m of lot) {
      window.recus.push(m);
      if (m.type === 'position') window.ici = m;
      if (m.type === 'niveaux') window.cretes = m.tranches.map((t) => Math.max(t.crete_g, t.crete_d));
      neuf ||= m.type === 'position' || m.type === 'niveaux';
    }
    if (neuf) window.releves.push({ pas: window.ici?.lecture === 1 ? window.ici.pas_morceau : null, c: window.cretes });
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
  // Celles d'une tranche entre deux pas d'un motif de cette longueur, depuis le dernier oubli.
  window.entre = (t, de, a, longueur) => window.releves
    .filter((r) => r.pas !== null && r.pas % longueur >= de && r.pas % longueur < a).map((r) => r.c[t]);
})()`;

export interface Modifs {
  maj?: boolean;
  option?: boolean;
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
   * passé. */
  tabJusqua(nom: string, au_plus?: number): Promise<void>;
  /** Donne cette taille à ce que montre la fenêtre. */
  taille(largeur: number, hauteur: number): Promise<void>;
  /** Mène un réglage au clavier : son élément prend le focus, puis chaque touche. */
  regler(id: IdReglage, ...touches: string[]): Promise<number>;
  piste(tranche: number): Promise<void>;
  onglet(nom: keyof typeof CADRE.onglets.noms): Promise<void>;
  mixage(): Promise<void>;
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
  /** La plus haute crête d'une tranche entre deux pas du motif, une fois qu'on en a au moins « combien ». */
  crete(tranche: number, de: number, a: number, longueur?: number, combien?: number): Promise<number>;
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
  /** Celle que montre la fenêtre. Sans rien : l'ancienne, dont « piste », « onglet » et « mixage » sont les gestes ; la
   * nouvelle s'ouvre par grille.ts. */
  interface?: InterfaceMontree;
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
        const fin = Date.now() + ${patience};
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
        modifiers: (t.option === true ? 1 : 0) + (t.cmd === true ? 4 : 0) + (t.maj === true ? 8 : 0),
      };
      const texte = touche === 'Enter' ? '\r' : touche.length === 1 && t.cmd !== true ? touche : undefined;
      const envoyer = (parametres: object): Promise<unknown> =>
        app.demander({ faire: 'commande', nom: 'Input.dispatchKeyEvent', parametres });
      await envoyer({ type: texte === undefined ? 'rawKeyDown' : 'keyDown', ...commun, ...(texte && { text: texte }) });
      await envoyer({ type: 'keyUp', ...commun });
    },
    tabJusqua: async (nom, auPlus = 250) => {
      const vus: string[] = [];
      for (let i = 0; i < auPlus; i++) {
        await p.frapper('Tab');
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
    piste: async (t) => {
      await app.page(`document.querySelectorAll('nav .carte .choisir')[${t}].click()`);
      await p.attendre(`la piste ${t}`, `window.bouton(${s(CADRE.onglets.noms.sonotheque)}) !== undefined`);
    },
    onglet: async (quoi) => {
      await p.toucher(CADRE.onglets.noms[quoi]);
      await p.attendre(
        `l'onglet ${quoi}`,
        `document.querySelector('[role=tab][aria-selected=true]')?.innerText.trim() === ${s(CADRE.onglets.noms[quoi])}`,
      );
    },
    mixage: async () => {
      await app.page(`document.querySelector('nav .mixage').click()`);
      await p.attendre('le mixage', `document.querySelector('[data-tranche="7"]') !== null`);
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
    crete: async (t, de, a, longueur = 16, combien = 4) =>
      Math.max(
        ...(await p.attendre<number[]>(
          `la tranche ${t} entre les pas ${de} et ${a}`,
          `((l) => l.length >= ${combien} && l)(window.entre(${t}, ${de}, ${a}, ${longueur}))`,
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
  await montrerLInterface(app, depart.interface ?? 'ancienne');
  if (depart.projet !== undefined) {
    const chemin = join(dossier, 'Départ.atelier');
    writeFileSync(chemin, ecrireProjet(depart.projet));
    await p.ouvrir(chemin);
  }
  return p;
}

/** Importe le projet qu'on regarde de la carte : on est revenu à sa première piste. */
export async function importer(p: Parcours): Promise<void> {
  await p.toucher(CADRE.pistes.importer);
  await p.toucher(IMPORTER.importer(1));
  await p.attendre('la démo ouverte', `window.bouton(${s(CADRE.onglets.noms.sonotheque)}) !== undefined`);
}

// --- Des projets écrits d'avance --------------------------------------------------------------------------------

/** Un projet mené par ses opérations. */
export function projetFait(depart: Projet, operations: readonly Operation[]): Projet {
  const h = new Historique(depart);
  for (const o of operations) h.faire(o);
  return h.projet;
}
export const laDemo = (): Projet => importerProjet(DEMO, DEMO_SDS);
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
