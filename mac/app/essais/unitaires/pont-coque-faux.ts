// Une coque en mémoire, pour essayer pont-coque sans fenêtre ni moteur : au bout de son tuyau, un faux moteur qui parle
// le protocole (il répond au bonjour et aux pings, garde ce qu'on lui écrit, dit ce que l'essai lui fait dire) ; un
// dossier qui tient dans une table ; la vie de l'app, que l'essai mène.
import {
  coder,
  decoder,
  Decoupeur,
  VERSION_PROTOCOLE,
  type MessageVersApp,
  type MessageVersMoteur,
  type MsgBonjour,
} from '../../src/gen/protocole';
import type { Echec, RaisonFichier } from '../../src/pont/api';
import type { Coque, Dossier, MomentDeVie, SuiteDuTuyau, Systeme, Tuyau, Vie } from '../../src/pont-coque/coque';

const echec = (raison: RaisonFichier, detail = ''): Echec => ({ ok: false, raison, detail });

export class FausseCoque implements Coque {
  // ---- Ce que l'essai commande, et ce qu'il relève ----
  /** Les moteurs demandés. */
  ouvertures = 0;
  /** Le prochain tuyau.ouvrir échoue, avec ce détail. */
  refuse: string | null = null;
  /** tuyau.ouvrir ne répond pas avant que l'essai n'appelle « repondre ». */
  retenue = false;
  /** Le moteur de ce moment ne répond plus à rien ; un moteur neuf, lui, répond. */
  fige = false;
  /** Il ne répond pas au bonjour. */
  sansBonjour = false;
  secret = 'un secret';
  /** Les bonjours reçus, les pings, et tout le reste de ce qu'on a écrit au moteur de ce moment. */
  readonly bonjours: MsgBonjour[] = [];
  pings = 0;
  readonly recus: MessageVersMoteur[] = [];
  /** Chaque écriture, telle quelle. */
  readonly ecritures: Uint8Array[] = [];
  pretes = 0;
  vibrations = 0;
  /** Le dossier de l'app : un nom, son contenu, sa date. */
  readonly fichiers = new Map<string, { octets: Uint8Array; modifie: number }>();
  /** L'heure du dossier ; chaque écriture la fait avancer. */
  heure = 1_000_000;

  private suite: SuiteDuTuyau | null = null;
  private decoupeur = new Decoupeur();
  private ouvert = false;
  private attendues: (() => void)[] = [];
  private readonly moments: ((m: MomentDeVie) => void)[] = [];

  /** Le moteur dit ceci à la page, en un paquet. */
  dire(...messages: MessageVersApp[]): void {
    this.donner(joindre(messages.map((m) => coder(m))));
  }
  /** Le tuyau donne ces octets, tels quels. */
  donner(octets: Uint8Array): void {
    if (this.ouvert) this.suite?.recu(octets);
  }
  /** Le tuyau se ferme sans qu'on l'ait demandé. */
  tomber(detail = 'the engine stopped'): void {
    if (!this.ouvert) return;
    this.ouvert = false;
    this.suite?.ferme(detail);
  }
  /** Répond aux tuyau.ouvrir retenus. */
  repondre(): void {
    for (const a of this.attendues.splice(0)) a();
  }
  vivre(moment: MomentDeVie): void {
    for (const s of [...this.moments]) s(moment);
  }
  ecrireUnFichier(nom: string, contenu: string | Uint8Array, modifie = ++this.heure): void {
    const octets = typeof contenu === 'string' ? new TextEncoder().encode(contenu) : contenu;
    this.fichiers.set(nom, { octets, modifie });
  }
  texteDe(nom: string): string | undefined {
    const f = this.fichiers.get(nom);
    return f === undefined ? undefined : new TextDecoder().decode(f.octets);
  }

  // ---- La coque ----
  readonly tuyau: Tuyau = {
    ouvrir: async () => {
      this.ouvertures++;
      // Le moteur d'avant est arrêté d'abord : plus rien de lui n'arrive.
      this.ouvert = false;
      if (this.retenue) await new Promise<void>((ok) => this.attendues.push(ok));
      if (this.refuse !== null) return { ok: false, detail: this.refuse };
      this.decoupeur = new Decoupeur();
      this.recus.length = 0;
      this.fige = false;
      this.ouvert = true;
      return { ok: true, secret: this.secret };
    },
    ecrire: (octets) => {
      this.ecritures.push(octets);
      if (!this.ouvert) return;
      for (const corps of this.decoupeur.ajouter(octets)) {
        const m = decoder(corps) as MessageVersMoteur;
        if (m.type === 'bonjour') {
          this.bonjours.push(m);
          if (!this.fige && !this.sansBonjour && m.secret === this.secret) {
            this.dire({ type: 'bonjour_retour', protocole: VERSION_PROTOCOLE, moteur: '9.9.9', reglages: 543 });
          }
        } else if (m.type === 'ping') {
          this.pings++;
          if (!this.fige) this.dire({ type: 'pong', jeton: m.jeton });
        } else {
          this.recus.push(m);
        }
      }
    },
    suivre: (suite) => {
      this.suite = suite;
      return () => {
        if (this.suite === suite) this.suite = null;
      };
    },
  };

  readonly dossier: Dossier = {
    lister: (ou) => {
      const tete = ou === '' ? '' : `${ou}/`;
      const vus = new Map<string, { nom: string; dossier: boolean; taille: number; modifie: number }>();
      for (const [nom, f] of this.fichiers) {
        if (!nom.startsWith(tete)) continue;
        const [part, ...reste] = nom.slice(tete.length).split('/');
        if (part === undefined || part.startsWith('.')) continue;
        const dossier = reste.length > 0;
        vus.set(part, { nom: part, dossier, taille: dossier ? 0 : f.octets.length, modifie: f.modifie });
      }
      return Promise.resolve({ ok: true, entrees: [...vus.values()] });
    },
    lire: (nom) => {
      const f = this.fichiers.get(nom);
      return Promise.resolve(f === undefined ? echec('absent', nom) : { ok: true, octets: f.octets });
    },
    ecrire: (nom, octets) => {
      if (nom === '' || nom.split('/').some((p) => p === '' || p === '.' || p === '..')) {
        return Promise.resolve(echec('refuse', nom));
      }
      this.fichiers.set(nom, { octets, modifie: ++this.heure });
      return Promise.resolve({ ok: true });
    },
    retirer: (nom) => {
      this.fichiers.delete(nom);
      return Promise.resolve({ ok: true });
    },
  };

  readonly systeme: Systeme = {
    demanderFichier: () => Promise.resolve(echec('refuse')),
    proposerFichier: () => Promise.resolve(echec('refuse')),
    partager: () => Promise.resolve(echec('refuse')),
    vibrer: () => void this.vibrations++,
  };

  readonly vie: Vie = {
    suivre: (suite) => {
      this.moments.push(suite);
      return () => void this.moments.splice(this.moments.indexOf(suite), 1);
    },
    prete: () => void this.pretes++,
  };
}

export function joindre(morceaux: readonly Uint8Array[]): Uint8Array {
  const tout = new Uint8Array(morceaux.reduce((n, m) => n + m.length, 0));
  let i = 0;
  for (const m of morceaux) {
    tout.set(m, i);
    i += m.length;
  }
  return tout;
}
