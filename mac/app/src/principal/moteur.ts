// TakoTakt Atelier : le moteur sonore vu de l'app. Elle le lance, lui écrit un secret sur son entrée
// standard, se connecte à sa prise et lui dit bonjour (mac/contrats/messages.json).
//
// L'entrée standard du moteur reste ouverte tant que l'app vit : si l'app se ferme ou plante, le
// système la ferme, et le moteur s'arrête seul. Aucun moteur ne reste derrière.
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createConnection, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  coder,
  decoder,
  Decoupeur,
  VERSION_PROTOCOLE,
  type MessageVersApp,
  type MessageVersMoteur,
  type MsgInconnu,
} from '../gen/protocole';
import type { EtatMoteur } from '../pont/api';

export interface OptionsMoteur {
  /** Le chemin de atelier-moteur. */
  programme: string;
  /** La version de l'app, pour son bonjour. */
  versionApp: string;
  /** Les essais : aucune carte son n'est ouverte. */
  sansSon: boolean;
  /** Appelé à chaque changement d'état. */
  change: (etat: EtatMoteur) => void;
  /** Appelé pour chaque message du moteur, une fois le bonjour passé. */
  recu?: (message: MessageVersApp | MsgInconnu) => void;
}

export class Moteur {
  private processus: ChildProcess | null = null;
  private prise: Socket | null = null;
  private dossier: string | null = null;
  private courant: EtatMoteur = { etat: 'attente' };

  constructor(private readonly options: OptionsMoteur) {}

  /** Où en est le moteur. */
  get etat(): EtatMoteur {
    return this.courant;
  }

  /** Le dossier de sa prise, fait pour ce lancement. */
  get dossierDePrise(): string | null {
    return this.dossier;
  }

  /** Le numéro du processus du moteur, s'il tourne. */
  get pid(): number | null {
    return this.processus?.pid ?? null;
  }

  private dire(etat: EtatMoteur): void {
    this.courant = etat;
    this.options.change(etat);
  }

  /** Lance le moteur et lui dit bonjour. Ne lève jamais : un échec devient l'état « absent ». */
  async lancer(): Promise<void> {
    try {
      // Un dossier à nous seuls, un nom unique par lancement ; court, une prise Unix ne va pas loin.
      this.dossier = await mkdtemp(join(tmpdir(), 'atelier-'));
      const chemin = join(this.dossier, 'prise');
      const secret = randomBytes(16).toString('hex');
      const processus = spawn(
        this.options.programme,
        ['--prise', chemin, ...(this.options.sansSon ? ['--sans-son'] : [])],
        {
          stdio: ['pipe', 'pipe', 'inherit'],
        },
      );
      this.processus = processus;
      processus.once('error', (e) => this.perdu(`le moteur ne se lance pas : ${e.message}`));
      processus.once('exit', (code) => this.perdu(`le moteur s'est arrêté (${code ?? 'tué'})`));
      processus.stdin?.on('error', () => undefined);
      processus.stdin?.write(secret + '\n');
      await this.attendrePret(processus);
      await this.connecter(chemin, secret);
    } catch (e) {
      this.perdu(e instanceof Error ? e.message : String(e));
    }
  }

  /** Le moteur écrit « pret » une fois sa prise ouverte. */
  private attendrePret(processus: ChildProcess): Promise<void> {
    return new Promise((ok, non) => {
      let dit = '';
      processus.stdout?.on('data', (d: Buffer) => {
        dit += d.toString('utf8');
        if (dit.includes('pret\n')) ok();
      });
      processus.once('exit', () => non(new Error('le moteur s’est arrêté avant d’être prêt')));
      processus.once('error', non);
    });
  }

  private connecter(chemin: string, secret: string): Promise<void> {
    return new Promise((ok, non) => {
      const prise = createConnection(chemin);
      const decoupeur = new Decoupeur();
      this.prise = prise;
      prise.once('connect', () => {
        this.envoyer({ type: 'bonjour', protocole: VERSION_PROTOCOLE, secret, app: this.options.versionApp });
      });
      prise.on('data', (d: Buffer) => {
        try {
          for (const corps of decoupeur.ajouter(d)) {
            const m = decoder(corps) as MessageVersApp | MsgInconnu;
            if (m.type === 'bonjour_retour') {
              this.dire({ etat: 'pret', version: m.moteur, reglages: m.reglages });
              ok();
            } else {
              this.options.recu?.(m);
            }
          }
        } catch (e) {
          // Une trame illisible : on ne devine pas la suite.
          prise.destroy(e instanceof Error ? e : new Error(String(e)));
        }
      });
      prise.once('error', non);
      prise.once('close', () => non(new Error('le moteur a fermé sa prise')));
    });
  }

  /** Envoie un message au moteur ; rend faux s'il n'est pas là. */
  envoyer(message: MessageVersMoteur): boolean {
    if (this.prise === null || this.prise.destroyed) return false;
    return this.prise.write(coder(message));
  }

  private perdu(pourquoi: string): void {
    if (this.courant.etat !== 'absent' && !this.arret) this.dire({ etat: 'absent', pourquoi });
  }

  private arret = false;

  /** Arrête le moteur : au revoir, puis son entrée standard fermée ; tué s'il traîne. */
  async arreter(): Promise<void> {
    this.arret = true;
    const processus = this.processus;
    if (processus !== null && processus.exitCode === null && processus.signalCode === null) {
      const fini = new Promise<void>((ok) => processus.once('exit', () => ok()));
      this.envoyer({ type: 'au_revoir' });
      processus.stdin?.end();
      const tue = setTimeout(() => processus.kill('SIGKILL'), 2000);
      await fini;
      clearTimeout(tue);
    }
    this.prise?.destroy();
    if (this.dossier !== null) await rm(this.dossier, { recursive: true, force: true });
    this.processus = null;
    this.prise = null;
    this.dossier = null;
  }
}
