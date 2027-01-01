// TakoTakt Atelier : la coque d'essai. Une coque, comme celle de l'iPhone, mais sur le Mac et pour les essais : elle
// lance le vrai moteur sans carte son, ouvre la page d'une coque (mac/build/app/coque/) dans une fenêtre cachée, et lui
// donne ce que dit src/pont-coque/coque.ts, par le fil de texte que suivra la coque en Swift. C'est par elle que
// l'interface s'essaie devant le vrai moteur sans iPhone, et sans le pont d'Electron.
//
// Entre la page et le moteur il n'y a pas une ligne d'Electron :
//
//   la page ── coquePoste(texte) ──▶ le débogueur de Chromium ──▶ ce programme ──▶ la prise du moteur
//   la page ◀── coque.dire(…) ────── le débogueur de Chromium ◀── ce programme ◀── la prise du moteur
//
// Electron n'est ici qu'un navigateur : son programme principal (écrit plus bas, quinze lignes) ouvre une fenêtre
// cachée et vide, sans preload ni canal. Tout le reste passe par le protocole de débogage de Chromium, sur un tuyau
// (--remote-debugging-pipe : ni port, ni réseau) : Runtime.addBinding pose coquePoste comme le ferait
// WKScriptMessageHandler, Runtime.evaluate appelle coque.dire comme le ferait evaluateJavaScript, et son retour dit
// que la page a pris le paquet.
//
// C'est ce programme qui lance le moteur : le moteur n'accepte que le processus qui l'a lancé (LOCAL_PEERPID,
// moteur/src/lien/serveur.cpp), et c'est donc lui qui connaît le secret du bonjour, qu'il rend à tuyau.ouvrir.
//
// Rien ne se voit, rien ne s'entend, rien ne sort de mac/build/essais-app/ (sauf la prise du moteur, dans le dossier
// temporaire). Si l'essai s'arrête, la fenêtre et le moteur s'arrêtent : chacun tient un tuyau que le système ferme.
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
  writeSync,
} from 'node:fs';
import { createConnection, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import electron from 'electron';

import type { RaisonFichier } from '../../src/pont/api';
import {
  DOSSIER_OCTETS_MAX,
  type Demande,
  type Entree,
  type MomentDeVie,
  type Nouvelle,
} from '../../src/pont-coque/coque';
import { CommunDEssai } from './coque-commun.ts';
import { attendreLaFin, vivant } from './processus.ts';

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
/** Ce qu'une coque embarque, compilé par « npm run construire » : la fenêtre du Mac, sur laquelle s'essaie le pont. */
export const PAGE = join(BUILD, 'app', 'coque', 'fenetre.html');
/** L'établi, la page que montre une coque (S410) : c'est par « ouvrirEtabli » d'etabli.ts qu'on l'ouvre. */
export const PAGE_DE_L_ETABLI = join(BUILD, 'app', 'coque', 'index.html');
/** Le moteur compilé par « make -C mac moteur », ou celui que dit ATELIER_AUTRE_MOTEUR. */
export const MOTEUR = process.env['ATELIER_AUTRE_MOTEUR'] ?? join(BUILD, 'moteur', 'atelier-moteur');
/** Ce qu'on attend au plus d'un fait : assez pour une machine très chargée. */
const PATIENCE = Number(process.env['ATELIER_PATIENCE'] ?? 60_000);
/** Le nom sous lequel la page poste (coque.ts, « Le fil »). */
const POSTE = 'coquePoste';

/** Les tailles convenues des essais et des photos (mac/PLAN-IPHONE.md, « Les noms convenus »). */
export const TAILLES = {
  iphone: [390, 844],
  couche: [844, 390],
  ipad: [1180, 820],
  debout: [820, 1180],
  mac: [1440, 900],
  grand: [2560, 1175],
} as const satisfies Record<string, readonly [number, number]>;

/** Le programme principal du navigateur : une fenêtre cachée et vide, rien d'autre. */
const NAVIGATEUR = `const { app, BrowserWindow } = require('electron');
app.setPath('userData', process.env.COQUE_DONNEES);
app.dock?.hide();
// Le lanceur parti, son tuyau se ferme : le navigateur aussi.
process.stdin.on('end', () => app.exit(0));
process.stdin.resume();
app.on('window-all-closed', () => app.exit(0));
app.whenReady().then(() => {
  const f = new BrowserWindow({
    width: 1440, height: 900, useContentSize: true, show: false, enableLargerThanScreen: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false,
      spellcheck: false, backgroundThrottling: false },
  });
  f.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  void f.loadURL('about:blank');
});
`;

/** Ce qui a passé par le tuyau depuis le dernier « oublier » : de quoi dire un débit. */
export interface Debit {
  /** Du moteur vers la page : les paquets (un tuyau.recu chacun), leurs octets, le plus gros. */
  paquets: number;
  octets: number;
  plusGros: number;
  /** Le temps qu'un paquet passe en vol, de sa lecture sur la prise au retour de « dire », en millisecondes : chacun. */
  vols: number[];
  /** De la page vers le moteur : les écritures (un tuyau.ecrire chacune), leurs octets. */
  ecritures: number;
  ecrits: number;
  /** L'heure de chaque écriture arrivée ici (millisecondes depuis 1970, comme performance.timeOrigin + now() dans la
   * page), et sa taille. */
  arrivees: { heure: number; octets: number }[];
}

export interface OptionsDeCoque {
  /** Ce que le dossier de l'app contient quand la page s'ouvre : un nom, son contenu. */
  fichiers?: Readonly<Record<string, Uint8Array | string>>;
  /** La taille de ce que montre la fenêtre ; sans rien : celle du Mac, 1440 × 900. */
  taille?: readonly [number, number];
  /** La page à ouvrir, et ce qui suit son adresse (« ?nu ») ; sans rien : la fenêtre du Mac (PAGE). */
  page?: string;
  suite?: string;
  /** L'app relancée : le dossier de l'app et ce que la page gardait (localStorage) sont ceux de cette coque, fermée. */
  reprendre?: CoqueDEssai;
}

/** Ce que l'essai fait répondre aux feuilles du système, qui ne s'ouvrent jamais ici. */
export interface SystemeDEssai {
  /** Ce que rendra le prochain sélecteur de fichiers : ces fichiers, ou « annule » (ce qu'il rend sans cela). */
  choisir(...fichiers: { nom: string; contenu: Uint8Array | string }[]): void;
  /** Une autre app donne ce fichier à celle-ci (« Ouvrir avec »). */
  donner(nom: string, contenu: Uint8Array | string): Promise<void>;
  /** Ce qu'on fera au Lab la prochaine fois que la page l'ouvrira : ces fichiers de « takotakt/sons », puis on en revient. Sans
   * cela, cette coque ne le porte pas. */
  auLab(sons: Readonly<Record<string, Uint8Array>>): void;
  /** Les noms pour lesquels la feuille de partage s'est ouverte, et ceux qu'on a proposé de poser ailleurs. */
  partages(): string[];
  proposes(): string[];
}

export interface CoqueDEssai {
  /** Le dossier de cet essai : ses photos, son journal. */
  dossier: string;
  /** Le dossier de l'app, celui que voit la page (Documents, sur l'iPhone). */
  fichiers: string;
  /** Ce que le navigateur garde pour la page (son localStorage). */
  donnees: string;
  systeme: SystemeDEssai;
  /** Le dossier que les appareils partagent (S651) : l'essai y écrit comme un Mac ; la page le voit une fois choisi. */
  commun: CommunDEssai;
  /** Exécute ce code dans la page ; rend sa valeur (une promesse est attendue). window.atelier y est. */
  page<T>(code: string): Promise<T>;
  /** Attend que cette expression de la page soit vraie, et rend sa valeur ; si elle ne vient pas, l'erreur dit « quoi ». */
  attendre<T>(quoi: string, expression: string, patience?: number): Promise<T>;
  /** Photographie la page dans le dossier de l'essai ; rend le chemin. */
  photo(nom: string): Promise<string>;
  /** Donne cette taille à ce que montre la fenêtre. */
  taille(largeur: number, hauteur: number): Promise<void>;
  /** Une commande du protocole de débogage : de vrais doigts (Input.dispatchTouchEvent), de vraies touches. */
  commande(nom: string, parametres?: object): Promise<unknown>;
  /** Le moteur que la page tient : son processus (null : aucun), et combien la coque en a lancé. */
  moteur(): { pid: number | null; lances: number };
  /** Ce que le système ferait à l'app : la passer derrière, la ramener, lui dire que la mémoire manque. */
  vie(moment: MomentDeVie): Promise<void>;
  /** Les noms que la page a donnés à l'écran verrouillé, dans l'ordre. */
  titres(): string[];
  /** Combien de fois la page a demandé une vibration. */
  vibrations(): number;
  debit(): Debit;
  oublierLeDebit(): void;
  /** Appelle « suite » avec chaque paquet que le moteur donne à la page, tel quel : pour compter ce qui passe. */
  espionner(suite: (octets: Uint8Array) => void): void;
  /** Ce que la page (sa console, ses erreurs), cette coque et le moteur ont écrit : ce que juge un essai. */
  dits(): string;
  /** Le même, puis ce que Chromium et macOS ont écrit pour eux-mêmes : de quoi comprendre une panne. Ne rien y chercher
   * pour juger la page : ils y écrivent des « ERROR » qui dépendent de la machine et ne parlent pas d'elle. */
  journal(): string;
  /** Ferme la fenêtre et le moteur, et attend qu'ils soient partis. */
  fermer(): Promise<void>;
  /** Tue l'app comme le système le ferait, sans prévenir personne : la page et le moteur, d'un coup. */
  tuer(): Promise<void>;
}

/** Le protocole de débogage de Chromium, sur les deux tuyaux que --remote-debugging-pipe ouvre : du JSON, un zéro. */
class Debogueur {
  private numero = 0;
  private reste = Buffer.alloc(0);
  private readonly attendues = new Map<number, { ok: (v: object) => void; non: (e: Error) => void }>();
  private readonly suites: ((methode: string, parametres: Record<string, unknown>) => void)[] = [];
  session: string | undefined;

  constructor(private readonly navigateur: ChildProcess) {
    const lu = navigateur.stdio[4];
    if (lu === null || lu === undefined) throw new Error('le navigateur n’a pas de tuyau de débogage');
    lu.on('data', (d: Buffer) => {
      this.reste = Buffer.concat([this.reste, d]);
      for (let fin = this.reste.indexOf(0); fin >= 0; fin = this.reste.indexOf(0)) {
        const m = JSON.parse(this.reste.subarray(0, fin).toString('utf8')) as {
          id?: number;
          result?: object;
          error?: { message: string };
          method?: string;
          params?: Record<string, unknown>;
        };
        this.reste = this.reste.subarray(fin + 1);
        if (m.id === undefined) {
          for (const s of [...this.suites]) s(m.method ?? '', m.params ?? {});
          continue;
        }
        const attendue = this.attendues.get(m.id);
        this.attendues.delete(m.id);
        if (m.error !== undefined) attendue?.non(new Error(m.error.message));
        else attendue?.ok(m.result ?? {});
      }
    });
    navigateur.once('exit', () => {
      for (const a of this.attendues.values()) a.non(new Error('le navigateur a fini'));
      this.attendues.clear();
    });
    // Le navigateur tué, ce qu'on lui écrivait encore n'a plus où aller : ce n'est pas une erreur de l'essai.
    navigateur.stdio[3]?.on('error', () => undefined);
  }

  suivre(suite: (methode: string, parametres: Record<string, unknown>) => void): void {
    this.suites.push(suite);
  }

  commander<T extends object = Record<string, unknown>>(methode: string, parametres: object = {}): Promise<T> {
    return new Promise<T>((ok, non) => {
      const ecrit = this.navigateur.stdio[3] as NodeJS.WritableStream | null | undefined;
      if (ecrit === null || ecrit === undefined || this.navigateur.exitCode !== null) {
        non(new Error('le navigateur a fini'));
        return;
      }
      const id = ++this.numero;
      this.attendues.set(id, { ok: ok as (v: object) => void, non });
      ecrit.write(
        JSON.stringify({ id, method: methode, params: parametres, ...(this.session && { sessionId: this.session }) }) +
          '\0',
      );
    });
  }
}

/** Un moteur lancé par la coque. */
interface Lance {
  processus: ChildProcess;
  prise: Socket;
  /** Le dossier de sa prise, retiré quand il finit. */
  fini: Promise<void>;
  /** La coque l'arrête elle-même : sa prise qui se ferme n'est pas une nouvelle pour la page. */
  rendu: boolean;
}

const refus = (n: number, raison: RaisonFichier, detail: unknown): Nouvelle => ({
  n,
  ok: false,
  raison,
  detail: detail instanceof Error ? detail.message : String(detail),
});
const codeDe = (e: unknown): string =>
  typeof e === 'object' && e !== null && 'code' in e && typeof e.code === 'string' ? e.code : '';
const raisonDe = (e: unknown, sinon: RaisonFichier): RaisonFichier =>
  codeDe(e) === 'ENOENT' ? 'absent' : codeDe(e) === 'EACCES' || codeDe(e) === 'EPERM' ? 'interdit' : sinon;

/** Le chemin d'un nom du dossier de l'app ; null : la coque le refuse (coque.ts, « Le dossier »). */
function dansLeDossier(racine: string, nom: unknown, vide = false): string | null {
  if (typeof nom !== 'string') return null;
  if (nom === '') return vide ? racine : null;
  const parts = nom.split('/');
  // eslint-disable-next-line no-control-regex
  if (parts.some((p) => p === '' || p === '.' || p === '..' || /[\u0000-\u001f\u007f]/.test(p))) return null;
  // Un lien ne se suit pas, où qu'il soit sur le chemin.
  let ici = racine;
  for (const p of parts) {
    ici = join(ici, p);
    try {
      if (lstatSync(ici).isSymbolicLink()) return null;
    } catch {
      break;
    }
  }
  return join(racine, ...parts);
}

const ouvertes: CoqueDEssai[] = [];
/** À mettre dans afterEach : aucune fenêtre ni aucun moteur ne reste, que l'essai ait réussi ou non. */
export async function toutFermerLesCoques(): Promise<void> {
  for (const c of ouvertes.splice(0)) await c.fermer();
}

/**
 * Ouvre la page d'une coque devant le vrai moteur, et rend quand l'interface est dessinée. « nom » : le dossier de
 * l'essai, unique.
 */
export async function ouvrirCoque(nom: string, options: OptionsDeCoque = {}): Promise<CoqueDEssai> {
  for (const [quoi, chemin] of [
    ['la page d’une coque (npm run construire)', options.page ?? PAGE],
    ['le moteur (make -C mac moteur)', MOTEUR],
  ] as const) {
    if (!existsSync(chemin)) throw new Error(`il manque ${quoi} : ${chemin}`);
  }
  const dossier = join(BUILD, 'essais-app', `coque-${nom}-${process.pid}`);
  rmSync(dossier, { recursive: true, force: true });
  const fichiers = options.reprendre?.fichiers ?? join(dossier, 'documents');
  const donnees = options.reprendre?.donnees ?? join(dossier, 'donnees');
  const commun = options.reprendre?.commun ?? new CommunDEssai(join(dossier, 'icloud', 'TakoTakt'));
  mkdirSync(dossier, { recursive: true });
  mkdirSync(fichiers, { recursive: true });
  for (const [f, contenu] of Object.entries(options.fichiers ?? {})) {
    mkdirSync(dirname(join(fichiers, f)), { recursive: true });
    writeFileSync(join(fichiers, f), contenu);
  }
  const sortie = join(dossier, 'journal.txt');
  const versJournal = openSync(sortie, 'w');
  const sortieDuNavigateur = join(dossier, 'navigateur.txt');
  const versNavigateur = openSync(sortieDuNavigateur, 'w');
  const noter = (texte: string): void => {
    try {
      writeSync(versJournal, texte.endsWith('\n') ? texte : `${texte}\n`);
    } catch {
      // Le journal est fermé : l'essai est fini.
    }
  };

  // ---- Le navigateur ----
  const principal = join(dossier, 'navigateur.cjs');
  writeFileSync(principal, NAVIGATEUR);
  const navigateur = spawn(
    electron as unknown as string,
    ['--remote-debugging-pipe', '--force-device-scale-factor=1', '--force-color-profile=srgb', principal],
    {
      env: { ...process.env, COQUE_DONNEES: donnees },
      // 0 : ce que le navigateur surveille pour partir avec nous ; 3 et 4 : le protocole de débogage.
      stdio: ['pipe', versNavigateur, versNavigateur, 'pipe', 'pipe'],
    },
  );
  const finDuNavigateur = new Promise<void>((ok) => navigateur.once('exit', () => ok()));
  const cdp = new Debogueur(navigateur);

  // ---- Le moteur ----
  let lance: Lance | null = null;
  let lances = 0;
  const debit: Debit = { paquets: 0, octets: 0, plusGros: 0, vols: [], ecritures: 0, ecrits: 0, arrivees: [] };
  let espion: ((octets: Uint8Array) => void) | null = null;
  let vieSuivie = false;
  let vibrations = 0;
  const titres: string[] = [];
  // Les feuilles du système : ce que l'essai a dit de répondre, et ce que la page a demandé.
  const choix: { nom: string; contenu: Uint8Array | string }[][] = [];
  const partages: string[] = [];
  const lab: Readonly<Record<string, Uint8Array>>[] = [];
  const proposes: string[] = [];
  let recusSuivis = false;
  let attend: { nom: string; octets: Buffer } | null = null;
  let prete: () => void = () => undefined;
  const dessinee = new Promise<void>((ok) => (prete = ok));

  /** Appelle coque.dire dans la page, comme evaluateJavaScript ; rend quand elle a rendu la main. */
  async function dire(nouvelle: Nouvelle): Promise<void> {
    // Une page qui se recharge n'a pas encore de window.coque : la nouvelle se perd, comme sur l'iPhone.
    await cdp
      .commander('Runtime.evaluate', { expression: `window.coque?.dire(${JSON.stringify(nouvelle)})` })
      .catch(() => undefined);
  }

  async function arreterLeMoteur(): Promise<void> {
    const l = lance;
    if (l === null) return;
    lance = null;
    l.rendu = true;
    l.prise.destroy();
    l.processus.kill('SIGKILL');
    await l.fini;
  }

  /** Un moteur neuf : lancé, sa prise ouverte, rien encore de dit. Rend son secret. */
  async function lancerLeMoteur(): Promise<string> {
    await arreterLeMoteur();
    // Un dossier à nous seuls, court : un chemin de prise Unix ne dépasse pas 103 octets.
    const dossierDePrise = mkdtempSync(join(tmpdir(), 'atelier-'));
    const chemin = join(dossierDePrise, 'prise');
    const secret = randomBytes(16).toString('hex');
    const processus = spawn(MOTEUR, ['--prise', chemin, '--sans-son'], { stdio: ['pipe', 'pipe', versJournal] });
    lances++;
    const fini = new Promise<void>((ok) => {
      const finir = (): void => {
        rmSync(dossierDePrise, { recursive: true, force: true });
        ok();
      };
      processus.once('exit', finir);
      processus.once('error', () => {
        if (processus.pid === undefined) finir();
      });
    });
    // Son entrée standard reste ouverte tant que nous vivons : fermée, il s'arrête seul.
    processus.stdin?.on('error', () => undefined);
    processus.stdin?.write(secret + '\n');
    try {
      await new Promise<void>((ok, non) => {
        let dit = '';
        processus.stdout?.on('data', (d: Buffer) => {
          dit += d.toString('latin1');
          if (dit.includes('pret\n')) ok();
        });
        processus.once('error', (e) => non(e));
        processus.once('exit', (code, signal) =>
          non(new Error(`le moteur a fini avant d'être prêt : ${signal ?? code}`)),
        );
      });
      const prise = createConnection(chemin);
      await new Promise<void>((ok, non) => {
        prise.once('connect', () => ok());
        prise.once('error', (e) => non(e));
      });
      const l: Lance = { processus, prise, fini, rendu: false };
      // Un seul paquet en vol : la prise ne se relit qu'une fois que la page a pris celui d'avant. (Node peut avoir lu
      // un paquet d'avance, 64 Ko au plus ; il ne lit plus rien ensuite.)
      prise.on('data', (d: Buffer) => {
        if (l.rendu) return;
        prise.pause();
        espion?.(d);
        const depart = performance.now();
        void dire({ quoi: 'tuyau.recu', octets: d.toString('base64') }).then(() => {
          debit.paquets++;
          debit.octets += d.length;
          debit.plusGros = Math.max(debit.plusGros, d.length);
          debit.vols.push(performance.now() - depart);
          prise.resume();
        });
      });
      prise.on('error', () => undefined);
      prise.once('close', () => {
        if (l.rendu) return;
        l.rendu = true;
        if (lance === l) lance = null;
        processus.kill('SIGKILL');
        void dire({ quoi: 'tuyau.ferme', detail: 'the engine closed its socket' });
      });
      lance = l;
      return secret;
    } catch (e) {
      processus.kill('SIGKILL');
      await fini;
      throw e;
    }
  }

  // ---- Ce que la page demande ----
  function lister(n: number, ou: unknown): Nouvelle {
    const chemin = dansLeDossier(fichiers, ou, true);
    if (chemin === null) return refus(n, 'refuse', 'not a name of the app’s folder');
    try {
      const entrees: Entree[] = [];
      for (const e of readdirSync(chemin, { withFileTypes: true })) {
        if (e.name.startsWith('.') || e.isSymbolicLink() || !(e.isFile() || e.isDirectory())) continue;
        const s = lstatSync(join(chemin, e.name));
        entrees.push({ nom: e.name, dossier: e.isDirectory(), taille: e.isFile() ? s.size : 0, modifie: s.mtimeMs });
      }
      return { n, ok: true, entrees };
    } catch (e) {
      return codeDe(e) === 'ENOENT' ? { n, ok: true, entrees: [] } : refus(n, raisonDe(e, 'lecture'), e);
    }
  }
  function lire(n: number, nom: unknown): Nouvelle {
    const chemin = dansLeDossier(fichiers, nom);
    if (chemin === null) return refus(n, 'refuse', 'not a name of the app’s folder');
    try {
      const s = lstatSync(chemin);
      if (!s.isFile()) return refus(n, 'absent', 'not a file');
      if (s.size > DOSSIER_OCTETS_MAX) return refus(n, 'trop_grand', `${s.size} bytes`);
      return { n, ok: true, octets: readFileSync(chemin).toString('base64') };
    } catch (e) {
      return refus(n, raisonDe(e, 'lecture'), e);
    }
  }
  function ecrire(n: number, nom: unknown, octets: unknown): Nouvelle {
    const chemin = dansLeDossier(fichiers, nom);
    if (chemin === null || typeof octets !== 'string') return refus(n, 'refuse', 'not a name of the app’s folder');
    const contenu = Buffer.from(octets, 'base64');
    if (contenu.length > DOSSIER_OCTETS_MAX) return refus(n, 'trop_grand', `${contenu.length} bytes`);
    // À côté, puis à la place de l'ancien, d'un coup.
    const provisoire = join(dirname(chemin), `.ecrit-${randomBytes(6).toString('hex')}`);
    try {
      mkdirSync(dirname(chemin), { recursive: true });
      writeFileSync(provisoire, contenu);
      renameSync(provisoire, chemin);
      return { n, ok: true };
    } catch (e) {
      rmSync(provisoire, { force: true });
      return refus(n, raisonDe(e, 'ecriture') === 'absent' ? 'ecriture' : raisonDe(e, 'ecriture'), e);
    }
  }
  function retirer(n: number, nom: unknown): Nouvelle {
    const chemin = dansLeDossier(fichiers, nom);
    if (chemin === null) return refus(n, 'refuse', 'not a name of the app’s folder');
    try {
      if (lstatSync(chemin).isDirectory()) rmdirSync(chemin);
      else rmSync(chemin);
      return { n, ok: true };
    } catch (e) {
      return codeDe(e) === 'ENOENT' ? { n, ok: true } : refus(n, raisonDe(e, 'ecriture'), e);
    }
  }

  function deplacer(n: number, de: unknown, vers: unknown): Nouvelle {
    const [d, v] = [dansLeDossier(fichiers, de), dansLeDossier(fichiers, vers)];
    if (d === null || v === null) return refus(n, 'refuse', 'not a name of the app’s folder');
    try {
      lstatSync(d);
      // Rien n'est remplacé ; le même fichier sous une autre casse n'est pas un autre.
      if (d.toLowerCase() !== v.toLowerCase() && existsSync(v)) return refus(n, 'refuse', 'this name is taken');
      mkdirSync(dirname(v), { recursive: true });
      renameSync(d, v);
      return { n, ok: true };
    } catch (e) {
      return refus(n, raisonDe(e, 'ecriture'), e);
    }
  }
  function faire(n: number, nom: unknown): Nouvelle {
    const chemin = dansLeDossier(fichiers, nom);
    if (chemin === null) return refus(n, 'refuse', 'not a name of the app’s folder');
    try {
      mkdirSync(chemin, { recursive: true });
      return { n, ok: true };
    } catch (e) {
      return refus(n, raisonDe(e, 'ecriture') === 'absent' ? 'ecriture' : raisonDe(e, 'ecriture'), e);
    }
  }
  /** Une feuille pour un fichier du dossier : notée, et refermée aussitôt. */
  function feuille(n: number, nom: unknown, notes: string[]): Nouvelle {
    const chemin = dansLeDossier(fichiers, nom);
    if (chemin === null || typeof nom !== 'string') return refus(n, 'refuse', 'not a name of the app’s folder');
    if (!existsSync(chemin)) return refus(n, 'absent', nom);
    notes.push(nom);
    return { n, ok: true };
  }
  /** Ce que rend « atelier-moteur --importer » : le moteur relit le projet, hors du tuyau. */
  async function importer(n: number, octets: unknown, nom: unknown): Promise<Nouvelle> {
    const sds = join(dossier, `import-${randomBytes(6).toString('hex')}.sds`);
    try {
      writeFileSync(sds, Buffer.from(typeof octets === 'string' ? octets : '', 'base64'));
      const json = await new Promise<string>((ok, non) => {
        execFile(MOTEUR, ['--importer', sds], { maxBuffer: 16 * 1024 * 1024, timeout: 20_000 }, (e, sortie) => {
          if (e === null) ok(sortie);
          else non(e);
        });
      });
      return { n, ok: true, json };
    } catch (e) {
      return refus(n, 'illisible', `${String(nom)}: ${String(e)}`);
    } finally {
      rmSync(sds, { force: true });
    }
  }

  async function servir(texte: string): Promise<void> {
    let d: Partial<Demande> & { n?: unknown; quoi?: unknown } & Record<string, unknown>;
    try {
      d = JSON.parse(texte) as typeof d;
    } catch {
      noter(`coque d'essai : une demande illisible : ${texte.slice(0, 200)}`);
      return;
    }
    const n = typeof d.n === 'number' ? d.n : null;
    switch (d.quoi) {
      case 'tuyau.ecrire': {
        const octets = Buffer.from(typeof d['octets'] === 'string' ? d['octets'] : '', 'base64');
        debit.ecritures++;
        debit.ecrits += octets.length;
        debit.arrivees.push({ heure: performance.timeOrigin + performance.now(), octets: octets.length });
        // Sans moteur au bout : jetés sans rien dire.
        if (lance !== null && !lance.prise.destroyed) lance.prise.write(octets);
        return;
      }
      case 'systeme.vibrer':
        vibrations++;
        return;
      case 'vie.suivre':
        vieSuivie = true;
        return;
      case 'vie.titre':
        titres.push(String(d['nom']));
        return;
      case 'vie.prete':
        prete();
        return;
      case 'commun.suivre':
        commun.suivre(() => void dire({ quoi: 'commun.change' }));
        return;
      case 'systeme.suivre':
        recusSuivis = true;
        if (attend !== null) await dire({ quoi: 'systeme.recu' });
        return;
      default:
        break;
    }
    if (n === null) return;
    if (String(d.quoi).startsWith('commun.')) return dire({ n, ...commun.servir(d) });
    switch (d.quoi) {
      case 'tuyau.ouvrir':
        try {
          await dire({ n, ok: true, secret: await lancerLeMoteur() });
        } catch (e) {
          await dire(refus(n, 'moteur', e));
        }
        return;
      case 'dossier.lister':
        return dire(lister(n, d['ou']));
      case 'dossier.lire':
        return dire(lire(n, d['nom']));
      case 'dossier.ecrire':
        return dire(ecrire(n, d['nom'], d['octets']));
      case 'dossier.retirer':
        return dire(retirer(n, d['nom']));
      case 'dossier.deplacer':
        return dire(deplacer(n, d['de'], d['vers']));
      case 'dossier.faire':
        return dire(faire(n, d['nom']));
      case 'dossier.chemin': {
        // Pour le moteur, qui écrit lui-même ses exports.
        const entier = dansLeDossier(fichiers, d['nom']);
        return dire(
          entier === null ? refus(n, 'refuse', 'not a name of the app’s folder') : { n, ok: true, chemin: entier },
        );
      }
      // Le moteur y est lancé sans son : son entrée est un câble, et le système n'a rien à demander.
      case 'systeme.micro':
        return dire({ n, ok: true, permission: 'accordee' });
      case 'systeme.lab': {
        const sons = lab.shift();
        if (sons === undefined) return dire(refus(n, 'refuse', 'no Lab in this shell'));
        mkdirSync(join(fichiers, 'takotakt', 'sons'), { recursive: true });
        for (const [nom, o] of Object.entries(sons)) writeFileSync(join(fichiers, 'takotakt', 'sons', nom), o);
        return dire({ n, ok: true });
      }
      case 'systeme.demander': {
        // Aucune feuille ne s'ouvre : l'essai a dit d'avance ce qu'on y choisit, sinon elle se referme.
        const choisis = choix.shift();
        if (choisis === undefined) return dire(refus(n, 'annule', ''));
        const fichiersChoisis = choisis.map((f) => ({ nom: f.nom, octets: Buffer.from(f.contenu).toString('base64') }));
        return dire({ n, ok: true, fichiers: fichiersChoisis });
      }
      case 'systeme.proposer':
        return dire(feuille(n, d['nom'], proposes));
      case 'systeme.partager':
        return dire(feuille(n, d['nom'], partages));
      case 'systeme.prendre': {
        const pris = attend;
        attend = null;
        if (pris === null) return dire(refus(n, 'absent', 'no file is waiting'));
        return dire({ n, ok: true, fichier: { nom: pris.nom, octets: pris.octets.toString('base64') } });
      }
      case 'moteur.importer':
        return dire(await importer(n, d['octets'], d['fichier']));
      default:
        // Ce qu'une page plus neuve demanderait : une réponse nette.
        return dire(refus(n, 'refuse', `test shell: ${String(d.quoi)} is not served`));
    }
  }

  // Les demandes se servent une par une, dans l'ordre où la page les a postées.
  let file: Promise<void> = Promise.resolve();
  cdp.suivre((methode, p) => {
    if (methode === 'Runtime.bindingCalled' && p['name'] === POSTE) {
      const texte = String(p['payload']);
      file = file.then(() => servir(texte)).catch((e: unknown) => noter(`coque d'essai : ${String(e)}`));
    } else if (methode === 'Runtime.consoleAPICalled') {
      const dits = (p['args'] as { value?: unknown; description?: string }[] | undefined) ?? [];
      noter(`page, ${String(p['type'])} : ${dits.map((a) => a.description ?? String(a.value)).join(' ')}`);
    } else if (methode === 'Runtime.exceptionThrown') {
      const e = p['exceptionDetails'] as { text?: string; exception?: { description?: string } } | undefined;
      noter(`page, Uncaught : ${e?.exception?.description ?? e?.text ?? ''}`);
    }
  });

  const page = async <T>(code: string): Promise<T> => {
    const r = await cdp.commander<{
      result: { value?: T };
      exceptionDetails?: { text: string; exception?: { description?: string } };
    }>('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails !== undefined) {
      const quoi = r.exceptionDetails.exception?.description ?? r.exceptionDetails.text;
      throw new Error(`${quoi}\nle code : ${code.slice(0, 400)}`);
    }
    return r.result.value as T;
  };

  let fermee: Promise<void> | null = null;
  /** La fin, une fois la page et le moteur arrêtés : rien ne doit rester. */
  async function verifierLaFin(moteur: number | undefined): Promise<void> {
    const pid = navigateur.pid;
    await finDuNavigateur;
    await arreterLeMoteur();
    closeSync(versJournal);
    closeSync(versNavigateur);
    if (moteur !== undefined && !(await attendreLaFin(moteur))) throw new Error('le moteur reste');
    if (pid !== undefined && vivant(pid)) throw new Error('le navigateur reste');
  }
  const coque: CoqueDEssai = {
    dossier,
    fichiers,
    donnees,
    systeme: {
      choisir: (...choisis) => void choix.push(choisis),
      donner: async (nom, contenu) => {
        attend = { nom, octets: Buffer.from(contenu) };
        if (recusSuivis) await dire({ quoi: 'systeme.recu' });
      },
      auLab: (sons) => void lab.push(sons),
      partages: () => [...partages],
      proposes: () => [...proposes],
    },
    commun,
    page,
    attendre: async <T>(quoi: string, expression: string, patience = PATIENCE): Promise<T> => {
      const r = await page<{ v?: T; non?: true }>(`new Promise((ok) => {
        const fin = Date.now() + ${patience};
        const voir = () => {
          let v;
          try { v = (${expression}); } catch { v = undefined; }
          if (v) ok({ v });
          else if (Date.now() > fin) ok({ non: true });
          else setTimeout(voir, 20);
        };
        voir();
      })`);
      if (r.non === true) throw new Error(`jamais vu : ${quoi}`);
      return r.v as T;
    },
    photo: async (quoi) => {
      await page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
      const { data } = await cdp.commander<{ data: string }>('Page.captureScreenshot', { format: 'png' });
      const chemin = join(dossier, `${quoi}.png`);
      writeFileSync(chemin, Buffer.from(data, 'base64'));
      return chemin;
    },
    taille: async (largeur, hauteur) => {
      await cdp.commander('Emulation.setDeviceMetricsOverride', {
        width: largeur,
        height: hauteur,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await coque.attendre(`${largeur} × ${hauteur}`, `innerWidth === ${largeur} && innerHeight === ${hauteur}`);
    },
    commande: (methode, parametres = {}) => cdp.commander(methode, parametres),
    moteur: () => ({ pid: lance?.processus.pid ?? null, lances }),
    vie: async (moment) => {
      if (vieSuivie) await dire({ quoi: 'vie', moment });
    },
    titres: () => [...titres],
    vibrations: () => vibrations,
    debit: () => ({ ...debit, vols: [...debit.vols], arrivees: [...debit.arrivees] }),
    oublierLeDebit: () => {
      Object.assign(debit, { paquets: 0, octets: 0, plusGros: 0, vols: [], ecritures: 0, ecrits: 0, arrivees: [] });
    },
    espionner: (suite) => {
      espion = suite;
    },
    dits: () => readFileSync(sortie, 'utf8'),
    journal: () => readFileSync(sortie, 'utf8') + readFileSync(sortieDuNavigateur, 'utf8'),
    fermer: () =>
      (fermee ??= (async () => {
        const moteur = lance?.processus.pid;
        commun.fermer();
        // Le moteur d'abord : tant qu'il parle, la coque écrit à la page.
        await arreterLeMoteur();
        navigateur.kill('SIGKILL');
        await verifierLaFin(moteur);
      })()),
    tuer: () =>
      (fermee ??= (async () => {
        const moteur = lance?.processus.pid;
        commun.fermer();
        if (lance !== null) lance.rendu = true;
        navigateur.kill('SIGKILL');
        lance?.processus.kill('SIGKILL');
        await verifierLaFin(moteur);
      })()),
  };
  ouvertes.push(coque);

  // ---- La page ----
  // La fenêtre vide d'abord : coquePoste doit être là avant que la page ne se charge (coque.ts, « Le fil »).
  const cible = await (async (): Promise<string> => {
    for (const fin = Date.now() + PATIENCE; Date.now() < fin;) {
      const { targetInfos } = await cdp.commander<{ targetInfos: { targetId: string; type: string }[] }>(
        'Target.getTargets',
      );
      const trouvee = targetInfos.find((t) => t.type === 'page');
      if (trouvee !== undefined) return trouvee.targetId;
      await new Promise((suite) => setTimeout(suite, 50));
    }
    throw new Error('le navigateur n’a pas ouvert de fenêtre');
  })();
  const { sessionId } = await cdp.commander<{ sessionId: string }>('Target.attachToTarget', {
    targetId: cible,
    flatten: true,
  });
  cdp.session = sessionId;
  await cdp.commander('Runtime.enable');
  await cdp.commander('Page.enable');
  await cdp.commander('Runtime.addBinding', { name: POSTE });
  const [largeur, hauteur] = options.taille ?? TAILLES.mac;
  await cdp.commander('Emulation.setDeviceMetricsOverride', {
    width: largeur,
    height: hauteur,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.commander('Page.navigate', { url: pathToFileURL(options.page ?? PAGE).href + (options.suite ?? '') });
  let patience: NodeJS.Timeout | undefined;
  await Promise.race([
    dessinee,
    finDuNavigateur.then(() => {
      throw new Error(`le navigateur a fini avant que la page ne soit dessinée\n${coque.journal()}`);
    }),
    new Promise<never>((_, non) => {
      patience = setTimeout(() => non(new Error(`la page ne s'est pas dessinée\n${coque.journal()}`)), PATIENCE);
    }),
  ]).finally(() => clearTimeout(patience));
  return coque;
}
