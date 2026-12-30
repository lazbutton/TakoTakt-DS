// Une coque en mémoire, pour essayer pont-coque sans fenêtre ni moteur : au bout de son tuyau, un faux moteur qui parle
// le protocole (il répond au bonjour et aux pings, garde ce qu'on lui écrit, dit ce que l'essai lui fait dire) ; un
// dossier qui tient dans une table ; la vie de l'app, que l'essai mène.
import { createHash } from 'node:crypto';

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
import type {
  Coque,
  Dossier,
  DossierCommun,
  FichierDonne,
  MomentDeVie,
  OutilsDuMoteur,
  SuiteDuTuyau,
  Systeme,
  Tuyau,
  Vie,
} from '../../src/pont-coque/coque';

const echec = (raison: RaisonFichier, detail = ''): Echec => ({ ok: false, raison, detail });
export const marqueDe = (octets: Uint8Array | string): string => createHash('sha256').update(octets).digest('hex');
/** Où le dossier de la fausse coque serait sur une machine : ce que le moteur reçoit pour écrire un export. */
export const RACINE = '/quelque/part/Documents/';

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
  /** Les noms donnés à l'écran verrouillé, dans l'ordre. */
  readonly titres: string[] = [];
  /** Le dossier de l'app : un nom, son contenu, sa date. */
  readonly fichiers = new Map<string, { octets: Uint8Array; modifie: number }>();
  /** L'heure du dossier ; chaque écriture la fait avancer. */
  heure = 1_000_000;
  /** Les dossiers faits, même vides. */
  readonly dossiers = new Set<string>();
  /** Le dossier commun, tel que tous les appareils le voient ; null : on n'en a pas choisi. */
  partage: Map<string, { octets: Uint8Array; modifie: number; pasLa?: boolean }> | null = null;
  /** Ce que rendra le sélecteur de dossier ; null : « annule ». */
  aChoisir: Map<string, { octets: Uint8Array; modifie: number }> | null = null;
  /** Tout ce qu'on demande au dossier commun échoue ainsi ; null : il marche. */
  communRefuse: RaisonFichier | null = null;
  /** Le nom de cet appareil. */
  appareil = 'iPhone';
  /** Choisi, et plus là. */
  communPerdu = false;
  /** iCloud retient tout ce qu'on lui demande, jusqu'à ce qu'on le rende. */
  communMuet = false;
  /** Ce qu'iCloud a mis de côté. */
  readonly deCote: { nom: string; appareil: string; octets: Uint8Array; marque: string }[] = [];
  /** Ce qui se passe juste avant chaque « poser » : un autre appareil qui écrit. */
  avantDePoser: (() => void) | null = null;
  readonly jetes: string[] = [];
  /** Les noms du dossier commun partagés par la feuille du système. */
  readonly partagesDuCommun: string[] = [];
  /** Ce que rendra chaque sélecteur de fichiers, dans l'ordre ; sans rien : « annule ». */
  readonly choix: FichierDonne[][] = [];
  /** Ce qu'on a demandé au sélecteur. */
  readonly demandes: { extensions: readonly string[]; plusieurs: boolean }[] = [];
  /** Les noms pour lesquels la feuille de partage s'est ouverte, et ceux qu'on a proposé de poser ailleurs. */
  readonly partages: string[] = [];
  readonly proposes: string[] = [];
  /** Le fichier qu'une autre app a donné, s'il attend. */
  attend: FichierDonne | null = null;
  /** Ce que le moteur rend d'un `.sds` : son JSON, ou null s'il ne le lit pas. */
  importe: (sds: Uint8Array, fichier: string) => string | null = () => null;

  private suite: SuiteDuTuyau | null = null;
  private decoupeur = new Decoupeur();
  private ouvert = false;
  private attendues: (() => void)[] = [];
  private readonly moments: ((m: MomentDeVie) => void)[] = [];
  private readonly suivis: (() => void)[] = [];
  private readonly auCommun: (() => void)[] = [];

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
  /** Une autre app donne ce fichier. */
  offrir(nom: string, contenu: string | Uint8Array): void {
    this.attend = { nom, octets: typeof contenu === 'string' ? new TextEncoder().encode(contenu) : contenu };
    for (const s of [...this.suivis]) s();
  }
  vivre(moment: MomentDeVie): void {
    for (const s of [...this.moments]) s(moment);
  }
  ecrireUnFichier(nom: string, contenu: string | Uint8Array, modifie = ++this.heure): void {
    const octets = typeof contenu === 'string' ? new TextEncoder().encode(contenu) : contenu;
    this.fichiers.set(nom, { octets, modifie });
  }
  /** Un autre appareil écrit ce fichier du dossier commun. */
  ecrireAilleurs(nom: string, contenu: string, modifie = ++this.heure, pasLa = false): void {
    this.partage?.set(nom, { octets: new TextEncoder().encode(contenu), modifie, pasLa });
    for (const s of [...this.auCommun]) s();
  }
  texteCommun(nom: string): string | undefined {
    const f = this.partage?.get(nom);
    return f === undefined ? undefined : new TextDecoder().decode(f.octets);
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
      for (const d of this.dossiers) {
        if (!d.startsWith(tete) || d.slice(tete.length).includes('/') || d.slice(tete.length).startsWith('.')) continue;
        vus.set(d.slice(tete.length), { nom: d.slice(tete.length), dossier: true, taille: 0, modifie: this.heure });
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
      // Un dossier ne part que vide.
      if ([...this.fichiers.keys()].some((f) => f.startsWith(`${nom}/`)))
        return Promise.resolve(echec('ecriture', nom));
      this.fichiers.delete(nom);
      this.dossiers.delete(nom);
      return Promise.resolve({ ok: true });
    },
    deplacer: (de, vers) => {
      const f = this.fichiers.get(de);
      if (f === undefined) return Promise.resolve(echec('absent', de));
      const pris = [...this.fichiers.keys()].some((n) => n !== de && n.toLowerCase() === vers.toLowerCase());
      if (pris) return Promise.resolve(echec('refuse', vers));
      this.fichiers.delete(de);
      this.fichiers.set(vers, f);
      return Promise.resolve({ ok: true });
    },
    faire: (nom) => {
      this.dossiers.add(nom);
      return Promise.resolve({ ok: true });
    },
    chemin: (nom) => Promise.resolve({ ok: true, chemin: `${RACINE}${nom}` }),
  };

  readonly commun: DossierCommun = {
    ou: () => {
      const nom = this.partage === null ? null : 'TakoTakt';
      return Promise.resolve({ ok: true, nom, appareil: this.appareil, perdu: this.communPerdu });
    },
    choisir: () => {
      if (this.aChoisir === null) return Promise.resolve(echec('annule'));
      this.partage = this.aChoisir;
      return Promise.resolve({ ok: true, nom: 'TakoTakt' });
    },
    oublier: () => {
      this.partage = null;
      return Promise.resolve({ ok: true });
    },
    lister: () =>
      this.auPartage((p) => ({
        ok: true,
        entrees: [...p].map(([nom, f]) => ({
          nom,
          taille: f.octets.length,
          modifie: f.modifie,
          la: f.pasLa !== true,
        })),
      })),
    lire: (nom) =>
      this.auPartage((p) => {
        const f = p.get(nom);
        if (f === undefined) return echec('absent', nom);
        f.pasLa = false;
        return { ok: true, octets: f.octets, marque: marqueDe(f.octets) };
      }),
    poser: (nom, octets, marque) => {
      this.avantDePoser?.();
      return this.auPartage((p) => {
        const la = p.get(nom);
        const rend = { ok: true, marque: marqueDe(octets) } as const;
        if (marque === null && la !== undefined) return { ...rend, pose: 'pris' };
        if (marque !== null && la === undefined) return { ...rend, pose: 'absent' };
        if (marque !== null && la !== undefined && marqueDe(la.octets) !== marque) return { ...rend, pose: 'change' };
        p.set(nom, { octets, modifie: ++this.heure });
        return { ...rend, pose: 'fait' };
      });
    },
    deplacer: (de, vers) =>
      this.auPartage((p) => {
        const f = p.get(de);
        if (f === undefined) return echec('absent', de);
        if (de.toLowerCase() !== vers.toLowerCase() && p.has(vers)) return echec('refuse', vers);
        p.delete(de);
        p.set(vers, f);
        return { ok: true };
      }),
    jeter: (nom) =>
      this.auPartage((p) => {
        p.delete(nom);
        this.jetes.push(nom);
        return { ok: true };
      }),
    conflits: () => this.auPartage(() => ({ ok: true, versions: [...this.deCote] })),
    resoudre: (nom, marque) => {
      const i = this.deCote.findIndex((v) => v.nom === nom && v.marque === marque);
      if (i >= 0) this.deCote.splice(i, 1);
      return Promise.resolve({ ok: true });
    },
    suivre: (suite) => {
      this.auCommun.push(suite);
      return () => void this.auCommun.splice(this.auCommun.indexOf(suite), 1);
    },
  };
  private auPartage<T extends object>(faire: (p: NonNullable<FausseCoque['partage']>) => T): Promise<T | Echec> {
    if (this.communMuet) return new Promise(() => undefined);
    if (this.communRefuse !== null) return Promise.resolve(echec(this.communRefuse));
    return Promise.resolve(this.partage === null ? echec('refuse', 'no shared folder') : faire(this.partage));
  }

  /** Ce qu'on fait au Lab quand la page l'ouvre ; null : cette coque ne le porte pas. */
  auLab: (() => void) | null = null;

  readonly systeme: Systeme = {
    demanderFichier: (demande) => {
      this.demandes.push(demande);
      const choisis = this.choix.shift();
      return Promise.resolve(choisis === undefined ? echec('annule') : { ok: true, fichiers: choisis });
    },
    proposerFichier: (nom) => {
      this.proposes.push(nom);
      return Promise.resolve({ ok: true });
    },
    partager: (nom, commun = false) => {
      (commun ? this.partagesDuCommun : this.partages).push(nom);
      return Promise.resolve({ ok: true });
    },
    vibrer: () => void this.vibrations++,
    ouvrirLeLab: () =>
      Promise.resolve(this.auLab === null ? echec('refuse', 'no Lab') : (this.auLab(), { ok: true as const })),
    suivreRecus: (suite) => {
      this.suivis.push(suite);
      // Celui qui attendait déjà (il a lancé l'app) se dit dès qu'on suit.
      if (this.attend !== null) suite();
      return () => void this.suivis.splice(this.suivis.indexOf(suite), 1);
    },
    prendreRecu: () => {
      const fichier = this.attend;
      this.attend = null;
      return Promise.resolve(fichier === null ? echec('absent') : { ok: true, fichier });
    },
  };

  readonly moteur: OutilsDuMoteur = {
    importer: (sds, fichier) => {
      const json = this.importe(sds, fichier);
      return Promise.resolve(json === null ? echec('illisible', fichier) : { ok: true, json });
    },
  };

  readonly vie: Vie = {
    suivre: (suite) => {
      this.moments.push(suite);
      return () => void this.moments.splice(this.moments.indexOf(suite), 1);
    },
    titre: (nom) => void this.titres.push(nom),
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
