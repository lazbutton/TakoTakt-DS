// TakoTakt Atelier : le moteur sonore vu de l'app. Elle le lance, lui écrit un secret sur son entrée
// standard, se connecte à sa prise et lui dit bonjour (mac/contrats/messages.json). Puis elle le
// surveille : tombé, il est relancé ; muet, il est tué puis relancé.
//
// L'entrée standard du moteur reste ouverte tant que l'app vit : si l'app se ferme ou plante, le
// système la ferme, et le moteur s'arrête seul. Aucun moteur ne reste derrière.
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createConnection, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StringDecoder } from 'node:string_decoder';

import {
  coder,
  decoder,
  Decoupeur,
  VERSION_PROTOCOLE,
  type MessageVersApp,
  type MessageVersMoteur,
  type MsgInconnu,
} from '../gen/protocole';
import type { EtatMoteur, MessageDuMoteur, RaisonMoteur } from '../pont/api';

/** Les délais de la surveillance. Le silence se compte en pings restés sans réponse, pas à l'horloge :
 *  un Mac qui se réveille ou une app ralentie n'accusent pas le moteur. */
export interface Cadence {
  /** Un ping toutes les tant de millisecondes. */
  ping: number;
  /** Tant de pings sans rien recevoir : il est « muet ». */
  muet: number;
  /** Tant de pings sans rien recevoir : il est tué. */
  tue: number;
  /** Pendant qu'un plugin se charge ou que sa fenêtre s'ouvre, tant de pings sans rien recevoir avant de le tuer : une
   * licence se demande, un gros plugin prend son temps, et le moteur ne peut rien répondre. */
  tuePlugin: number;
  /** Et tant de pings répondus sans que ce plugin ait fini, avant de n'en plus tenir compte. */
  attentePlugin: number;
  /** Tant de millisecondes pour se lancer et dire bonjour. */
  depart: number;
  /** L'attente avant chaque relance ; quand il n'y en a plus, l'app renonce. */
  relances: readonly number[];
  /** Tant de pings répondus : il tient, et le compte des relances repart de zéro. */
  stable: number;
  /** À l'arrêt, tant de millisecondes avant de le tuer. */
  arret: number;
}

export const CADENCE: Cadence = {
  ping: 500,
  muet: 4,
  tue: 20,
  tuePlugin: 240,
  attentePlugin: 600,
  depart: 15_000,
  relances: [0, 250, 1000, 2000, 4000],
  stable: 20,
  arret: 2000,
};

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
  recu?: (message: MessageDuMoteur) => void;
  /** Appelé pour ce qui part au moteur. */
  envoyes?: (messages: readonly MessageVersMoteur[]) => void;
  /** Ce qu'il reste à lui dire avant l'au revoir : éteindre les contrôleurs (manettes.ts). */
  adieux?: () => readonly MessageVersMoteur[];
  /** Ce que le moteur écrit sur sa sortie d'erreur, et ce qui le fait tomber. */
  journal?: (texte: string) => void;
  cadence?: Partial<Cadence>;
}

/** Un moteur lancé : son processus, sa prise, ce qu'on sait de lui. Il ne sert qu'une fois. */
interface Lancement {
  numero: number;
  processus: ChildProcess;
  prise: Socket | null;
  dossier: string;
  /** Son processus a fini, et le dossier de sa prise est retiré. */
  fini: Promise<void>;
  /** Il est tombé, ou on l'arrête : plus rien de lui ne compte. */
  tombe: boolean;
  /** Ce qu'il répond à notre bonjour, une fois qu'il l'a fait. */
  bonjour: { version: string; reglages: number } | null;
  /** Les pings envoyés depuis son dernier signe de vie. */
  silence: number;
  /** Les pings auxquels il a répondu. */
  reponses: number;
  /** Il a dit qu'un plugin l'occupait : les pings répondus qu'on lui accorde encore ; 0 : rien ne l'occupe. */
  plugin: number;
  minuteries: NodeJS.Timeout[];
  /** La fin de ce qu'il a écrit sur sa sortie d'erreur. */
  dit: string;
}

export class Moteur {
  private readonly cadence: Cadence;
  private courant: EtatMoteur = { etat: 'attente' };
  private actuel: Lancement | null = null;
  private lancements = 0;
  /** Les relances depuis que le moteur a tenu pour la dernière fois. */
  private relances = 0;
  /** Ce qui a fait tomber le moteur d'avant, tant que celui-ci n'a pas tenu. */
  private apres: RaisonMoteur | null = null;
  private attente: NodeJS.Timeout | null = null;
  private arret: Promise<void> | null = null;
  /** Les moteurs tombés dont le processus n'a pas encore fini. */
  private readonly restes = new Set<Promise<void>>();
  /** Ce qui retouche un message du moteur avant que « recu » ne le donne à l'app. */
  private readonly retouches: ((m: MessageDuMoteur) => MessageDuMoteur)[] = [];

  constructor(private readonly options: OptionsMoteur) {
    this.cadence = { ...CADENCE, ...options.cadence };
  }

  /** Ce que « faire » fait d'un message du moteur se fait avant que l'app ne le reçoive, et c'est ce qu'il rend
   * qu'elle reçoit : un export par pistes renomme ses fichiers avant qu'on ne l'annonce (canaux.ts). */
  retoucher(faire: (m: MessageDuMoteur) => MessageDuMoteur): void {
    this.retouches.push(faire);
  }

  /** Où en est le moteur. */
  get etat(): EtatMoteur {
    return this.courant;
  }

  /** Le dossier de sa prise, fait pour ce lancement. */
  get dossierDePrise(): string | null {
    return this.actuel?.dossier ?? null;
  }

  /** Le numéro du processus du moteur, s'il tourne. */
  get pid(): number | null {
    return this.actuel?.processus.pid ?? null;
  }

  private dire(etat: EtatMoteur): void {
    this.courant = etat;
    this.options.change(etat);
  }

  /** Lance le moteur. Ne lève jamais : un échec devient un état. */
  lancer(): void {
    if (this.actuel !== null || this.attente !== null || this.arret !== null) return;
    this.essayer();
  }

  /** Recommence, après avoir renoncé. */
  relancer(): void {
    if (this.courant.etat !== 'absent' || this.arret !== null) return;
    this.relances = 0;
    this.dire({ etat: 'relance', raison: this.courant.raison, essai: 1 });
    this.essayer();
  }

  private essayer(): void {
    let dossier: string;
    try {
      // Un dossier à nous seuls, un nom unique par lancement ; court, une prise Unix ne va pas loin.
      dossier = mkdtempSync(join(tmpdir(), 'atelier-'));
    } catch (e) {
      this.dire({ etat: 'absent', raison: 'introuvable', detail: String(e) });
      return;
    }
    const chemin = join(dossier, 'prise');
    const secret = randomBytes(16).toString('hex');
    const processus = spawn(
      this.options.programme,
      ['--prise', chemin, ...(this.options.sansSon ? ['--sans-son'] : [])],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );
    const l: Lancement = {
      numero: ++this.lancements,
      processus,
      prise: null,
      dossier,
      fini: new Promise((ok) => {
        const finir = (): void => {
          rmSync(dossier, { recursive: true, force: true });
          ok();
        };
        processus.once('exit', finir);
        // Un programme qui ne se lance pas ne « finit » jamais.
        processus.once('error', () => {
          if (processus.pid === undefined) finir();
        });
      }),
      tombe: false,
      bonjour: null,
      silence: 0,
      reponses: 0,
      plugin: 0,
      minuteries: [],
      dit: '',
    };
    this.actuel = l;

    processus.once('error', (e) => this.tomber(l, processus.pid === undefined ? 'introuvable' : 'arrete', e.message));
    processus.once('exit', (code, signal) => this.tomber(l, 'arrete', `fini : ${signal ?? code}`));
    // Il peut finir avant d'avoir lu son secret : c'est « exit » qui le dira.
    processus.stdin?.on('error', () => undefined);
    processus.stdin?.write(secret + '\n');
    const erreurs = new StringDecoder('utf8');
    processus.stderr?.on('data', (d: Buffer) => {
      const texte = erreurs.write(d);
      l.dit = (l.dit + texte).slice(-2000);
      this.options.journal?.(texte);
    });
    // Le moteur écrit « pret » une fois sa prise ouverte.
    let sortie = '';
    processus.stdout?.on('data', (d: Buffer) => {
      if (l.prise !== null || l.tombe) return;
      sortie += d.toString('latin1');
      if (sortie.includes('pret\n')) this.connecter(l, chemin, secret);
    });
    l.minuteries.push(
      setTimeout(() => {
        if (l.bonjour === null) this.tomber(l, 'depart', 'no hello in time');
      }, this.cadence.depart),
    );
  }

  private connecter(l: Lancement, chemin: string, secret: string): void {
    const prise = createConnection(chemin);
    const decoupeur = new Decoupeur();
    l.prise = prise;
    prise.once('connect', () => {
      prise.write(coder({ type: 'bonjour', protocole: VERSION_PROTOCOLE, secret, app: this.options.versionApp }));
    });
    prise.on('data', (d: Buffer) => {
      if (l.tombe) return;
      try {
        // Une trame illisible : on ne devine pas la suite, le moteur est relancé.
        for (const corps of decoupeur.ajouter(d)) this.recu(l, decoder(corps) as MessageVersApp | MsgInconnu);
      } catch (e) {
        this.tomber(l, 'protocole', String(e));
      }
    });
    prise.once('error', (e) => this.perdre(l, e.message));
    prise.once('close', () => this.perdre(l, 'the engine closed its socket'));
  }

  /** La prise se ferme : le plus souvent le moteur vient de finir, et « exit » suit, qui en dit plus. */
  private perdre(l: Lancement, detail: string): void {
    if (l.tombe) return;
    l.minuteries.push(setTimeout(() => this.tomber(l, 'protocole', detail), 200));
  }

  private recu(l: Lancement, m: MessageVersApp | MsgInconnu): void {
    if (l.tombe) return;
    // N'importe quel message est un signe de vie.
    l.silence = 0;
    if (m.type === 'bonjour_retour') {
      if (l.bonjour !== null) return;
      l.bonjour = { version: m.moteur, reglages: m.reglages };
      l.minuteries.push(setInterval(() => this.surveiller(l), this.cadence.ping));
      this.direPret(l);
      return;
    }
    if (this.courant.etat === 'muet') this.direPret(l);
    // Il le dit juste avant de s'y mettre, chaque fois, puis dit ce qu'il en est (moteur/src/plugins/LISEZMOI.md).
    if (m.type === 'plugin_dit') l.plugin = m.presence === 4 ? this.cadence.attentePlugin : 0;
    else if (m.type === 'plugin_fenetre') l.plugin = m.etat === 2 ? this.cadence.attentePlugin : 0;
    if (m.type === 'pong') {
      if (l.plugin > 0) l.plugin--;
      if (++l.reponses === this.cadence.stable) {
        // Il tient : ce qui est arrivé au précédent est loin.
        this.relances = 0;
        if (this.apres !== null) {
          this.apres = null;
          this.direPret(l);
        }
      }
      return;
    }
    if (l.bonjour !== null) this.options.recu?.(this.retouches.reduce<MessageDuMoteur>((x, faire) => faire(x), m));
  }

  private direPret(l: Lancement): void {
    if (l.bonjour !== null) this.dire({ etat: 'pret', ...l.bonjour, lancement: l.numero, apres: this.apres });
  }

  private surveiller(l: Lancement): void {
    if (l.silence >= (l.plugin > 0 ? this.cadence.tuePlugin : this.cadence.tue)) {
      this.tomber(l, 'muet', `${l.silence} pings without an answer`);
      return;
    }
    if (l.silence >= this.cadence.muet && this.courant.etat === 'pret') {
      this.dire({ etat: 'muet', lancement: l.numero });
    }
    l.silence++;
    l.prise?.write(coder({ type: 'ping', jeton: l.silence }));
  }

  /** Ce moteur est fini : le tuer s'il tourne encore, puis relancer, ou renoncer. */
  private tomber(l: Lancement, raison: RaisonMoteur, detail: string): void {
    if (l.tombe) return;
    this.lacher(l);
    this.actuel = null;
    l.processus.kill('SIGKILL');
    const tout = [detail, l.dit.trim()].filter((t) => t !== '').join('\n');
    this.options.journal?.(`engine ${l.numero} down (${raison}): ${detail}\n`);
    this.apres = raison;
    const attente = this.cadence.relances[this.relances];
    if (raison === 'introuvable' || attente === undefined) {
      this.dire({ etat: 'absent', raison, detail: tout });
      return;
    }
    this.relances++;
    this.attente = setTimeout(() => {
      this.attente = null;
      this.essayer();
    }, attente);
    this.dire({ etat: 'relance', raison, essai: this.relances });
  }

  private lacher(l: Lancement): void {
    l.tombe = true;
    for (const m of l.minuteries) clearTimeout(m);
    l.prise?.on('error', () => undefined);
    l.prise?.destroy();
    this.restes.add(l.fini);
    void l.fini.then(() => this.restes.delete(l.fini));
  }

  /** Envoie des messages au moteur ; rend faux s'il n'est pas là, ou si « lancement » en nomme un autre. « partis » est
   * appelé une fois le lot sorti de l'app, dans la prise (ou perdu avec elle). */
  envoyer(messages: readonly MessageVersMoteur[], lancement?: number, partis?: () => void): boolean {
    const l = this.actuel;
    if (l === null || l.bonjour === null || l.prise === null || l.prise.destroyed) return false;
    if (lancement !== undefined && lancement !== l.numero) return false;
    // Tout le lot en une écriture.
    const lot = Buffer.concat(messages.map((m) => coder(m)));
    if (partis === undefined) l.prise.write(lot);
    else l.prise.write(lot, () => partis());
    this.options.envoyes?.(messages);
    return true;
  }

  /** Arrête le moteur pour de bon : au revoir, puis, celui-ci parti, son entrée standard fermée ; tué s'il traîne. */
  arreter(): Promise<void> {
    this.arret ??= this.finir();
    return this.arret;
  }

  private async finir(): Promise<void> {
    if (this.attente !== null) clearTimeout(this.attente);
    this.attente = null;
    const l = this.actuel;
    if (l !== null) {
      // L'entrée standard ne se ferme qu'une fois les adieux et l'au revoir sortis de l'app : une prise ne prend que
      // quelques kilo-octets d'avance, et le reste attend ici que le moteur lise. Fermée avant, il apprenait le départ
      // de l'app sans rien trouver d'autre à lire, et finissait les pads allumés. Sans prise, elle seule l'arrête.
      const fermer = (): void => void l.processus.stdin?.end();
      if (!this.envoyer([...(this.options.adieux?.() ?? []), { type: 'au_revoir' }], undefined, fermer)) fermer();
      l.tombe = true;
      for (const m of l.minuteries) clearTimeout(m);
      const tue = setTimeout(() => l.processus.kill('SIGKILL'), this.cadence.arret);
      await l.fini;
      clearTimeout(tue);
      this.lacher(l);
      this.actuel = null;
    }
    await Promise.all(this.restes);
  }
}
