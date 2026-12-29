// TakoTakt Atelier : envoyer un morceau à la DS (S652). Le moteur l'écrit d'abord sur le Mac (atelier-moteur --vers-ds,
// mac/contrats/VERS-DS.md), dans un dossier de travail ; puis il part, là où l'utilisateur l'a choisi. Rien n'y est jamais
// remplacé, et un envoi qui n'aboutit pas laisse la carte comme avant. Sur une carte branchée au Mac, c'est le moteur qui
// écrit (--poser-carte, moteur/src/outils/carte.h), l'app ne fait que le lancer ; par le Wi-Fi, c'est la DS (consoles.ts).
//
// C'est le seul endroit de l'app qui écrive sur une carte de la DS, ou à une DS ; la page n'en nomme aucune que l'app ne lui ait
// donnée.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import type { ReponseVersDs } from '../modele/versDs';
import type { DestinationDs, EtatVersDs, FinVersDs, Pont, RaisonVersDs } from '../pont/api';
import type { FichierPropose } from './colis';
import { Consoles } from './consoles';
import { listerCartes } from './ds';
import type { Prise } from './prise';

type Preparation = Awaited<ReturnType<NonNullable<Pont['versDs']>['preparer']>>;

/** Ce que le moteur accepte d'une demande : un morceau et ses samples, en JSON (src/outils/vers_ds.cpp). */
export const DEMANDE_MAX = 64 * 1024 * 1024;
/** Chercher les sons prend quelques secondes, jusqu'à une dizaine ; au-delà, le moteur est bloqué. */
const PATIENCE_PREPARER = 60_000;
/** Une carte dont plus rien n'avance : retirée sans que le système le dise, ou en panne. */
const PATIENCE_CARTE = 30_000;
/** Ce qu'on laisse au moteur pour tout défaire, une fois arrêté. */
const PATIENCE_DEFAIRE = 5000;

const RAISONS: readonly RaisonVersDs[] = ['partie', 'pleine', 'protegee', 'refuse', 'arret'];
const rien = (): Promise<void> => Promise.resolve();
const rate = (raison: RaisonVersDs, detail: unknown = ''): FinVersDs & { ok: false } => ({
  ok: false,
  raison,
  detail: detail instanceof Error ? detail.message : String(detail),
});

export interface OptionsVersDs {
  /** Le chemin de atelier-moteur. */
  programme: string;
  /** Où écrire le morceau préparé, dans un dossier retiré après. */
  travail: string;
  /** Le dossier des volumes de macOS (dans les essais, un faux). */
  volumes: string;
  change: (etat: EtatVersDs) => void;
  /** Sans elle, seulement les cartes. */
  prise?: Prise;
  /** L'app se ferme. */
  arret: AbortSignal;
  patience?: { preparer?: number; carte?: number; console?: number };
}

interface Pret {
  readonly id: string;
  readonly dossier: string;
  readonly reponse: ReponseVersDs;
}
interface Lance {
  readonly code: number | null;
  readonly sortie: string;
  readonly erreurs: string;
}

export class VersDs {
  private etat: EtatVersDs = { ecoute: 'non', destinations: [], envoi: null };
  private cherche = false;
  /** Où est chaque carte qu'on a donnée à la page. */
  private readonly cartes = new Map<string, string>();
  private readonly consoles: Consoles | null;
  private pret: Pret | null = null;
  private preparation: AbortController | null = null;
  private envoi: { arreter: () => void; fini: Promise<unknown> } | null = null;

  constructor(private readonly o: OptionsVersDs) {
    this.consoles =
      o.prise === undefined
        ? null
        : new Consoles({ prise: o.prise, change: () => this.dire(), patience: o.patience?.console });
  }

  /** Cherche où envoyer, ou cesse ; rend où l'on en est. */
  async chercher(oui: boolean): Promise<EtatVersDs> {
    this.cherche = oui;
    if (!oui) this.cartes.clear();
    await Promise.all([oui ? this.relever() : rien(), this.consoles?.chercher(oui)]);
    this.dire();
    return this.etat;
  }

  /** Un volume est arrivé, ou parti. */
  async volumesChangent(): Promise<void> {
    if (this.cherche) await this.relever();
  }

  private async relever(): Promise<void> {
    const cartes = await listerCartes(this.o.volumes);
    if (!this.cherche) return;
    this.cartes.clear();
    // « <volume>/takotakt/projets » : la carte est le dossier du dessus.
    for (const c of cartes) this.cartes.set(`carte:${c.nom}`, dirname(c.chemin));
    this.dire();
  }

  /** Les cartes d'abord, puis les consoles qui attendent. */
  private dire(): void {
    const cartes = [...this.cartes.keys()].map((id): DestinationDs => ({ id, sorte: 'carte', nom: id.slice(6) }));
    const destinations = [...cartes, ...(this.consoles?.destinations ?? [])];
    const ecoute = this.consoles?.ecoute ?? 'non';
    if (ecoute !== this.etat.ecoute || JSON.stringify(destinations) !== JSON.stringify(this.etat.destinations))
      this.changer({ ecoute, destinations });
  }

  private changer(etat: Partial<EtatVersDs>): void {
    this.etat = { ...this.etat, ...etat };
    this.o.change(this.etat);
  }

  /** Fait écrire le morceau par le moteur ; une demande nouvelle abandonne celle d'avant. */
  async preparer(demande: string): Promise<Preparation> {
    this.preparation?.abort();
    const arret = (this.preparation = new AbortController());
    let dossier: string | null = null;
    try {
      dossier = await mkdtemp(join(this.o.travail, 'atelier-vers-ds-'));
      const lance = await this.lancer(['--vers-ds', '-', dossier], {
        entree: demande,
        arret: AbortSignal.any([arret.signal, this.o.arret]),
        patience: this.o.patience?.preparer ?? PATIENCE_PREPARER,
        signal: 'SIGKILL',
      });
      if (arret.signal.aborted) return rate('moteur', 'another request took its place') as Preparation;
      const reponse = lireReponse(lance.sortie);
      if (reponse?.refus === 'lourd') return { ok: false, raison: 'lourd', detail: '' };
      if (lance.code !== 0 || reponse?.fichier === undefined)
        return {
          ok: false,
          raison: 'moteur',
          detail: reponse?.refus ?? (lance.erreurs.trim() || `code ${lance.code}`),
        };
      const octets = await poids(dossier);
      const avant = this.pret;
      const id = randomBytes(8).toString('hex');
      this.pret = { id, dossier, reponse };
      dossier = null;
      // Celui d'avant est peut-être en train de partir : il finit d'abord.
      if (avant !== null) void (this.envoi?.fini ?? rien()).then(() => effacer(avant.dossier));
      return { ok: true, pret: id, reponse, octets };
    } catch (e) {
      return { ok: false, raison: 'moteur', detail: e instanceof Error ? e.message : String(e) };
    } finally {
      if (this.preparation === arret) this.preparation = null;
      if (dossier !== null) await effacer(dossier);
    }
  }

  /** L'envoie là, et répond quand c'est fini. */
  async envoyer(pret: string, vers: string): Promise<FinVersDs> {
    if (this.envoi !== null) return rate('occupe');
    if (this.pret?.id !== pret) return rate('oublie');
    const la = this.etat.destinations.find((d) => d.id === vers);
    const carte = this.cartes.get(vers);
    if (la === undefined || (la.sorte === 'carte' && carte === undefined)) return rate('partie', `${vers}: not there`);
    const arret = new AbortController();
    const fini =
      carte === undefined
        ? this.aLaConsole(this.pret, la, arret.signal)
        : this.surLaCarte(this.pret.dossier, carte, la, arret.signal);
    this.envoi = { arreter: () => arret.abort(), fini };
    this.changer({ envoi: { vers: la, part: 0 } });
    try {
      return await fini;
    } catch (e) {
      return rate('moteur', e);
    } finally {
      this.envoi = null;
      this.changer({ envoi: null });
    }
  }

  private avancer(vers: DestinationDs, part: number): void {
    if (this.etat.envoi !== null && this.etat.envoi.part !== part) this.changer({ envoi: { vers, part } });
  }

  private async surLaCarte(
    dossier: string,
    carte: string,
    vers: DestinationDs,
    arret: AbortSignal,
  ): Promise<FinVersDs> {
    const lance = await this.lancer(['--poser-carte', dossier, carte], {
      arret: AbortSignal.any([arret, this.o.arret]),
      patience: this.o.patience?.carte ?? PATIENCE_CARTE,
      signal: 'SIGTERM',
      ligne: (l) => {
        const part = /^avance (\d\.\d\d)$/.exec(l)?.[1];
        if (part !== undefined) this.avancer(vers, Number(part));
      },
    });
    const r = lireReponse(lance.sortie.replace(/^avance .*\n/gm, '')) as { fichier?: string; refus?: string; detail?: string } | null; // prettier-ignore
    if (lance.code === 0 && typeof r?.fichier === 'string' && r.fichier !== '') return { ok: true, fichier: r.fichier };
    // Arrêté sans que personne l'ait demandé : la carte ne répondait plus.
    if (r === null || r.refus === 'arret')
      return rate(arret.aborted || this.o.arret.aborted ? 'arret' : 'partie', lance.erreurs.trim());
    return rate(RAISONS.find((x) => x === r.refus) ?? 'moteur', r.detail ?? lance.erreurs.trim());
  }

  private async aLaConsole(pret: Pret, vers: DestinationDs, arret: AbortSignal): Promise<FinVersDs> {
    const { fichier = '', nom = fichier, sons = [], empreintes = [] } = pret.reponse;
    const lire = (sorte: string, f: string): Promise<Uint8Array> => readFile(join(pret.dossier, sorte, f));
    const fichiers: FichierPropose[] = [
      { nom: fichier, octets: await lire('projets', `${fichier}.sds`), empreinte: 0 },
      ...(await Promise.all(
        sons.map(async (s, i) => ({
          nom: s,
          octets: await lire('sons', `${s}.son`),
          empreinte: parseInt(empreintes[i] ?? '0', 16) >>> 0,
        })),
      )),
    ];
    const tous = AbortSignal.any([arret, this.o.arret]);
    return (
      (await this.consoles?.envoyer(vers.id, nom, fichiers, (part) => this.avancer(vers, part), tous)) ??
      rate('partie', 'no network')
    );
  }

  arreter(): void {
    this.envoi?.arreter();
  }

  /** L'app se ferme : ce qui se faisait se défait, puis le morceau préparé s'en va. */
  async fermer(): Promise<void> {
    this.cherche = false;
    void this.consoles?.chercher(false);
    this.preparation?.abort();
    this.arreter();
    await (this.envoi?.fini ?? rien()).catch(() => undefined);
    if (this.pret !== null) await effacer(this.pret.dossier);
    this.pret = null;
  }

  /** Lance le moteur, un instant. « patience » : sans un mot de lui pendant ce temps, on l'arrête. */
  private lancer(
    args: readonly string[],
    o: {
      entree?: string;
      arret: AbortSignal;
      patience: number;
      signal: 'SIGKILL' | 'SIGTERM';
      ligne?: (l: string) => void;
    },
  ): Promise<Lance> {
    return new Promise((ok, non) => {
      const p = spawn(this.o.programme, args, { stdio: ['pipe', 'pipe', 'pipe'] });
      let sortie = '';
      let erreurs = '';
      let reste = '';
      let tuer: NodeJS.Timeout | null = null;
      const arreter = (): void => {
        p.kill(o.signal);
        tuer ??= setTimeout(() => p.kill('SIGKILL'), PATIENCE_DEFAIRE);
      };
      let garde = setTimeout(arreter, o.patience);
      const finir = (): void => {
        clearTimeout(garde);
        if (tuer !== null) clearTimeout(tuer);
        o.arret.removeEventListener('abort', arreter);
      };
      o.arret.addEventListener('abort', arreter);
      if (o.arret.aborted) arreter();
      p.stdout.setEncoding('utf8').on('data', (t: string) => {
        clearTimeout(garde);
        garde = setTimeout(arreter, o.patience);
        sortie += t;
        const lignes = (reste + t).split('\n');
        reste = lignes.pop() ?? '';
        for (const l of lignes) o.ligne?.(l);
      });
      p.stderr.setEncoding('utf8').on('data', (t: string) => (erreurs = (erreurs + t).slice(-2000)));
      p.on('error', (e) => {
        finir();
        non(e);
      });
      p.on('close', (code) => {
        finir();
        ok({ code, sortie, erreurs });
      });
      // Il peut s'arrêter avant d'avoir tout lu.
      p.stdin.on('error', () => undefined);
      p.stdin.end(o.entree ?? '');
    });
  }
}

const effacer = (dossier: string): Promise<void> =>
  rm(dossier, { recursive: true, force: true }).catch(() => undefined);

function lireReponse(sortie: string): ReponseVersDs | null {
  try {
    const r: unknown = JSON.parse(sortie);
    return typeof r === 'object' && r !== null ? (r as ReponseVersDs) : null;
  } catch {
    return null;
  }
}

/** Le poids de tout ce qui partira. */
async function poids(dossier: string): Promise<number> {
  const entrees = await readdir(dossier, { recursive: true, withFileTypes: true });
  const tailles = await Promise.all(
    entrees.filter((e) => e.isFile()).map(async (e) => (await stat(join(e.parentPath, e.name))).size),
  );
  return tailles.reduce((a, b) => a + b, 0);
}
