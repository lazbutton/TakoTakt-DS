// TakoTakt Atelier : le moteur sonore vu d'une page, au bout du tuyau d'une coque. C'est principal/moteur.ts sans Node :
// le bonjour, les pings, l'état (EtatMoteur), les relances. Ce qui change, c'est qui lance et qui arrête : ici la page
// ne tient aucun programme. Elle demande à la coque un moteur neuf (tuyau.ouvrir), et la coque fait le reste.
//
// Ce que deviennent les états d'EtatMoteur quand le moteur vit dans l'app, et non à côté :
//   « attente »  le premier tuyau.ouvrir est parti, le moteur n'a pas encore répondu au bonjour.
//   « pret »     il a répondu. « lancement » compte les moteurs neufs que la coque a donnés depuis que la page est là :
//                à chaque nombre nouveau, l'interface redonne le projet entier (le magasin le fait).
//   « muet »     quatre pings sans un signe de vie. Vingt : la page ne le tue pas, elle demande un moteur neuf, et
//                c'est la coque qui arrête celui d'avant (la promesse de tuyau.ouvrir).
//   « relance »  le tuyau s'est fermé (« arrete » : la coque a arrêté le moteur, ou il est tombé), une trame était
//                illisible (« protocole »), le bonjour n'est pas venu (« depart ») ou il ne répondait plus (« muet ») :
//                la page redemande un moteur, 5 fois, après 0, 250 ms, 1, 2 et 4 s.
//   « absent »   la coque n'a pas pu en donner un (« introuvable »), ou les cinq relances n'ont rien donné ; « relancer »
//                recommence.
//
// App derrière, rien n'est surveillé : la coque peut avoir mis le moteur en veille, où il ne répond plus aux pings, et
// le système peut avoir figé les minuteries de la page. Elle revient : le compte du silence repart de zéro.
//
// Il n'y a pas d'au revoir : une page ne sait pas qu'elle va disparaître. Quand l'app se ferme, c'est la coque qui
// ferme le tuyau, et le moteur s'arrête de lui-même.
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
import type { MomentDeVie, Tuyau } from './coque';

/**
 * Les délais de la surveillance : ceux de principal/moteur.ts (CADENCE), recopiés parce que ce fichier-là ne se charge
 * pas dans une page ; un essai tient les deux ensemble. Le silence se compte en pings restés sans réponse, pas à
 * l'horloge : un téléphone qui se réveille n'accuse pas le moteur.
 */
export interface Cadence {
  /** Un ping toutes les tant de millisecondes. */
  ping: number;
  /** Tant de pings sans rien recevoir : il est « muet ». */
  muet: number;
  /** Tant de pings sans rien recevoir : un moteur neuf est demandé. */
  tue: number;
  /** Le même, pendant qu'un plugin l'occupe (sur le Mac seulement : le moteur d'un téléphone n'en a pas). */
  tuePlugin: number;
  /** Et tant de pings répondus sans que ce plugin ait fini, avant de n'en plus tenir compte. */
  attentePlugin: number;
  /** Tant de millisecondes pour que la coque donne un moteur et qu'il dise bonjour. */
  depart: number;
  /** L'attente avant chaque relance ; quand il n'y en a plus, la page renonce. */
  relances: readonly number[];
  /** Tant de pings répondus : il tient, et le compte des relances repart de zéro. */
  stable: number;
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
};

export interface OptionsMoteur {
  tuyau: Tuyau;
  /** La version de l'app, pour son bonjour. */
  versionApp: string;
  /** Appelé à chaque changement d'état. */
  change: (etat: EtatMoteur) => void;
  /** Appelé pour chaque message du moteur, une fois le bonjour passé. */
  recu: (message: MessageDuMoteur) => void;
  /** Ce qui fait tomber le moteur. */
  journal?: (texte: string) => void;
  cadence?: Partial<Cadence>;
}

type Minuterie = ReturnType<typeof setTimeout>;

/** Un moteur demandé à la coque : ce qu'on sait de lui. Il ne sert qu'une fois. */
interface Lancement {
  numero: number;
  /** La coque l'a donné : le tuyau mène à lui. */
  ouvert: boolean;
  /** Il est tombé : plus rien de lui ne compte. */
  tombe: boolean;
  decoupeur: Decoupeur;
  /** Ce qu'il répond à notre bonjour, une fois qu'il l'a fait. */
  bonjour: { version: string; reglages: number } | null;
  /** Les pings envoyés depuis son dernier signe de vie. */
  silence: number;
  /** Les pings auxquels il a répondu. */
  reponses: number;
  /** Il a dit qu'un plugin l'occupait : les pings répondus qu'on lui accorde encore ; 0 : rien ne l'occupe. */
  plugin: number;
  minuteries: Minuterie[];
}

export class MoteurDeCoque {
  private readonly cadence: Cadence;
  private courant: EtatMoteur = { etat: 'attente' };
  private actuel: Lancement | null = null;
  private lancements = 0;
  /** Les relances depuis que le moteur a tenu pour la dernière fois. */
  private relances = 0;
  /** Ce qui a fait tomber le moteur d'avant, tant que celui-ci n'a pas tenu. */
  private apres: RaisonMoteur | null = null;
  private attente: Minuterie | null = null;
  private derriere = false;

  constructor(private readonly options: OptionsMoteur) {
    this.cadence = { ...CADENCE, ...options.cadence };
    options.tuyau.suivre({ recu: (octets) => this.arrive(octets), ferme: (detail) => this.ferme(detail) });
  }

  /** Où en est le moteur. */
  get etat(): EtatMoteur {
    return this.courant;
  }

  private dire(etat: EtatMoteur): void {
    this.courant = etat;
    this.options.change(etat);
  }

  /** Demande le premier moteur. Ne lève jamais : un échec devient un état. */
  lancer(): void {
    if (this.actuel !== null || this.attente !== null) return;
    this.essayer();
  }

  /** Recommence, après avoir renoncé. */
  relancer(): void {
    if (this.courant.etat !== 'absent') return;
    this.relances = 0;
    this.dire({ etat: 'relance', raison: this.courant.raison, essai: 1 });
    this.essayer();
  }

  /** L'app passe derrière, ou revient. */
  vivre(moment: MomentDeVie): void {
    if (moment !== 'devant' && moment !== 'derriere') return;
    this.derriere = moment === 'derriere';
    // Ce qu'il n'a pas dit pendant qu'on ne regardait pas ne l'accuse pas.
    if (!this.derriere && this.actuel !== null) this.actuel.silence = 0;
  }

  private essayer(): void {
    const l: Lancement = {
      numero: ++this.lancements,
      ouvert: false,
      tombe: false,
      decoupeur: new Decoupeur(),
      bonjour: null,
      silence: 0,
      reponses: 0,
      plugin: 0,
      minuteries: [],
    };
    this.actuel = l;
    // Du premier instant : une coque qui ne répondrait jamais ne laisse pas la page en « attente » pour toujours.
    l.minuteries.push(
      setTimeout(() => {
        if (l.bonjour === null) this.tomber(l, 'depart', 'no hello in time');
      }, this.cadence.depart),
    );
    const refuse = (detail: string): void => {
      if (l.tombe) return;
      this.lacher(l);
      this.options.journal?.(`engine ${l.numero}: the shell gave none: ${detail}`);
      this.apres = 'introuvable';
      this.dire({ etat: 'absent', raison: 'introuvable', detail });
    };
    void this.options.tuyau.ouvrir().then(
      (r) => {
        // Une réponse venue trop tard : un autre moteur est déjà demandé, et la coque arrêtera celui-ci pour lui.
        if (l.tombe) return;
        if (!r.ok) return refuse(r.detail);
        l.ouvert = true;
        this.options.tuyau.ecrire(
          coder({ type: 'bonjour', protocole: VERSION_PROTOCOLE, secret: r.secret, app: this.options.versionApp }),
        );
      },
      (e: unknown) => refuse(String(e)),
    );
  }

  private arrive(octets: Uint8Array): void {
    const l = this.actuel;
    if (l === null || !l.ouvert) return;
    let corps: Uint8Array[];
    try {
      corps = l.decoupeur.ajouter(octets);
    } catch (e) {
      this.tomber(l, 'protocole', String(e));
      return;
    }
    for (const c of corps) {
      if (l.tombe) return;
      let m: MessageVersApp | MsgInconnu;
      try {
        m = decoder(c) as MessageVersApp | MsgInconnu;
      } catch (e) {
        // Une trame illisible : on ne devine pas la suite, un autre moteur est demandé.
        this.tomber(l, 'protocole', String(e));
        return;
      }
      this.recu(l, m);
    }
  }

  private ferme(detail: string): void {
    const l = this.actuel;
    if (l !== null && l.ouvert) this.tomber(l, 'arrete', detail);
  }

  private recu(l: Lancement, m: MessageVersApp | MsgInconnu): void {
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
    if (l.bonjour !== null) this.options.recu(m);
  }

  private direPret(l: Lancement): void {
    if (l.bonjour !== null) this.dire({ etat: 'pret', ...l.bonjour, lancement: l.numero, apres: this.apres });
  }

  private surveiller(l: Lancement): void {
    if (this.derriere) return;
    if (l.silence >= (l.plugin > 0 ? this.cadence.tuePlugin : this.cadence.tue)) {
      this.tomber(l, 'muet', `${l.silence} pings without an answer`);
      return;
    }
    if (l.silence >= this.cadence.muet && this.courant.etat === 'pret') {
      this.dire({ etat: 'muet', lancement: l.numero });
    }
    l.silence++;
    this.options.tuyau.ecrire(coder({ type: 'ping', jeton: l.silence }));
  }

  /** Ce moteur est fini pour la page : en redemander un, ou renoncer. La coque arrêtera celui-ci au prochain ouvrir. */
  private tomber(l: Lancement, raison: RaisonMoteur, detail: string): void {
    if (l.tombe) return;
    this.lacher(l);
    this.options.journal?.(`engine ${l.numero} down (${raison}): ${detail}`);
    this.apres = raison;
    const attente = this.cadence.relances[this.relances];
    if (attente === undefined) {
      this.dire({ etat: 'absent', raison, detail });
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
    if (this.actuel === l) this.actuel = null;
  }

  /** Envoie des messages au moteur, en une écriture ; rend faux s'il n'est pas là, ou si « lancement » en nomme un
   * autre. */
  envoyer(messages: readonly MessageVersMoteur[], lancement?: number): boolean {
    const l = this.actuel;
    if (l === null || l.bonjour === null) return false;
    if (lancement !== undefined && lancement !== l.numero) return false;
    const trames = messages.map((m) => coder(m));
    const lot = new Uint8Array(trames.reduce((n, t) => n + t.length, 0));
    let i = 0;
    for (const t of trames) {
      lot.set(t, i);
      i += t.length;
    }
    this.options.tuyau.ecrire(lot);
    return true;
  }
}
