// TakoTakt Atelier : les morceaux et leur dossier (S650), sans Electron. Un dossier « TakoTakt » dans iCloud Drive, que tous
// les appareils voient ; sans iCloud Drive, dans Documents. L'app y range les morceaux neufs ; un morceau qui vit ailleurs y
// reste, et s'y enregistre de la même façon.
//
// D'autres écrivent au même endroit : une autre app, et iCloud, qui pose ce qu'un autre appareil a changé. D'où trois règles.
//
//   1. On ne remplace que ce qu'on connaît. Qui écrit un morceau dit sa « marque » (l'empreinte de ce qu'il a lu ou écrit en
//      dernier) ; si le fichier n'est plus celui-là, le nôtre va à côté, sous son nom et celui de l'appareil, et y reste : une
//      divergence fait un morceau de plus, pas un par enregistrement. La vérification et l'échange se font d'un coup, dans
//      atelier-moteur (moteur/src/outils/morceaux.h) : Node ne sait pas le faire.
//   2. Rien ne se perd en route. Le morceau est écrit en entier à part (« enregistrements/ » des données de l'app), avec un
//      billet qui dit où il va ; l'app tuée au milieu, « reprendre » finit au lancement d'après ce qui restait à faire.
//   3. La version d'avant se garde (« versions/ ») : celle qu'on a ouverte, puis une par demi-heure de travail.
//
// iCloud peut aussi ne pas répondre (un fichier qu'il retient, un disque du réseau parti). Rien ici ne l'attend plus que
// PATIENCE_MS : le morceau reste alors dans les données de l'app, entier, avec son billet (« attend »), et va à sa place dès que
// le dossier répond, ou au lancement d'après. La règle, commune avec l'iPhone : contrats/DOSSIER.md.
import { execFile } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { watch, type FSWatcher } from 'node:fs';
import {
  copyFile,
  link,
  mkdir,
  open,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';

import type {
  Echec,
  EtatDuDossier,
  FichierEcrit,
  FichierLu,
  MorceauDuDossier,
  Resultat,
  SorteDeDossier,
} from '../pont/api';
import { nomDeFichier } from '../pont/noms';
import { estUnSecond, nomDuSecond } from '../pont/partage';
import { parPaquets } from './ds';
import { cheminLibre, codeDe, echec, lire, nomDe, PROJET_MAX, raisonDe } from './fichiers';

export const EXTENSION = '.atelier';
/** Le nom du dossier, là où il se range. */
export const DOSSIER = 'TakoTakt';
/** Combien de versions d'avant se gardent par morceau, et ce qu'elles pèsent en tout. */
export const VERSIONS_MAX = 5;
const VERSIONS_OCTETS = 500 * 1024 * 1024;
/** Un travail plus long que cela garde une version de plus. */
const UNE_VERSION_MS = 30 * 60_000;
/** iCloud peut retenir un fichier le temps de le poser ; au-delà, le morceau attend dans l'app. Moins que ce que laisse l'app qui se
 * ferme (document.ts). */
const PATIENCE_MS = 8000;
/** Un dossier qu'iCloud remplit fait beaucoup de signaux : un seul avis, une fois posé. */
const CALME_MS = 300;

export const marqueDe = (octets: Uint8Array | string): string => createHash('sha256').update(octets).digest('hex');

/** Un endroit où le dossier pourrait être ; le premier qui existe et s'ouvre est le bon. */
export interface Endroit {
  readonly sorte: SorteDeDossier;
  /** Le dossier qui le contiendrait. S'il n'existe pas (pas d'iCloud Drive), on passe au suivant ; il ne se fait jamais. */
  readonly dans: string;
}
export interface OptionsDesMorceaux {
  readonly endroits: readonly Endroit[];
  /** Où l'app garde ses données : les versions, et ce qui est en train de s'écrire. */
  readonly donnees: string;
  /** atelier-moteur ; absent ou en panne, on écrit sans lui, un peu moins sûrement. */
  readonly programme: string;
  /** Le nom de ce Mac, tel que l'utilisateur le connaît. */
  readonly appareil: () => Promise<string>;
  /** Met un fichier à la corbeille du système. */
  readonly jeter: (chemin: string) => Promise<void>;
  /** Quelque chose a bougé dans le dossier. */
  readonly change?: () => void;
  readonly journal?: (texte: string) => void;
  readonly maintenant?: () => number;
  /** Ce qu'on laisse au dossier pour répondre, en millisecondes. */
  readonly patience?: number;
}

/** Le dossier ne répond pas : on ne sait pas si ce qu'on lui a demandé s'est fait. */
class SansReponse extends Error {}

/** Ce que répond atelier-moteur (moteur/src/outils/morceaux.h). */
type Pose = 'fait' | 'change' | 'absent' | 'pris' | 'tiers';
/** Ce qui est en train de s'écrire : où, à la place de quoi, et ce que c'est. */
interface Billet {
  readonly cible: string;
  readonly base: string | null;
  readonly marque: string;
}
export type Ecrit = FichierEcrit & { readonly marque: string; readonly separe: boolean };

const existe = async (chemin: string): Promise<boolean> =>
  stat(chemin).then(
    () => true,
    () => false,
  );
const vivant = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return codeDe(e) === 'EPERM';
  }
};

export class Morceaux {
  private readonly unParUn = parPaquets(1);
  private guet: { readonly ou: string; readonly fs: FSWatcher } | null = null;
  private attente: NodeJS.Timeout | null = null;
  /** Par morceau : quand cette app en a gardé une version, ou l'a ouvert. */
  private readonly gardes = new Map<string, number>();
  /** Ce que cette app a écrit elle-même : ce n'est pas une version à garder. */
  private readonly nosMarques = new Set<string>();
  /** Ce que cette app a continué : ce qu'elle a remplacé n'est plus une version à part, même si iCloud la met de côté. */
  private readonly continues = new Set<string>();
  /** Ce qu'on a demandé de poser, sans en savoir la fin. */
  private readonly sansNouvelles = new Set<string>();
  /** Par place : ce qui attend, dans les données de l'app, que le dossier réponde. */
  private readonly attentes = new Map<string, Pret>();
  private readonly lectures = new Map<string, Promise<string | null>>();
  private nomDuMac: Promise<string> | null = null;

  constructor(private readonly o: OptionsDesMorceaux) {}

  private get enCours(): string {
    return join(this.o.donnees, 'enregistrements');
  }
  private maintenant(): number {
    return (this.o.maintenant ?? Date.now)();
  }
  private dire(texte: string): void {
    this.o.journal?.(`morceaux : ${texte}\n`);
  }
  private get patience(): number {
    return this.o.patience ?? PATIENCE_MS;
  }
  /** Ce que rend le disque, s'il répond à temps ; sinon SansReponse. */
  private patienter<T>(quoi: Promise<T>): Promise<T> {
    let montre: NodeJS.Timeout | undefined;
    const trop = new Promise<never>((_, non) => {
      montre = setTimeout(() => non(new SansReponse('the folder does not answer')), this.patience);
    });
    // Ce qui échoue une fois qu'on ne l'attend plus n'est plus à personne.
    quoi.catch(() => undefined);
    return Promise.race([quoi, trop]).finally(() => clearTimeout(montre));
  }
  private appareil(): Promise<string> {
    return (this.nomDuMac ??= this.o.appareil());
  }

  // --- Le dossier ------------------------------------------------------------------------------------------------

  /** Où il est ; le fait s'il manque. « refuse » : macOS n'a pas voulu d'un endroit meilleur. */
  async dossier(): Promise<Resultat<{ chemin: string; sorte: SorteDeDossier; refuse: boolean }>> {
    let refuse = false;
    let dernier: Echec = echec('absent', 'no place for the folder');
    for (const { sorte, dans } of this.o.endroits) {
      if (!(await existe(dans))) continue;
      const chemin = join(dans, DOSSIER);
      try {
        await mkdir(chemin, { recursive: true });
        // Le lire : c'est là que macOS dit s'il le permet.
        await readdir(chemin);
        this.guetter(chemin);
        return { ok: true, chemin, sorte, refuse };
      } catch (e) {
        dernier = echec(raisonDe(e, 'ecriture'), e);
        refuse ||= dernier.raison === 'interdit';
        this.dire(`${chemin} : ${dernier.detail}`);
      }
    }
    return dernier;
  }

  /** Au lancement : guette le dossier s'il est déjà là. Il ne se fait pas pour cela. */
  async commencer(): Promise<void> {
    for (const { dans } of this.o.endroits) {
      const chemin = join(dans, DOSSIER);
      if (await existe(chemin)) return this.guetter(chemin);
      if (await existe(dans)) return;
    }
  }
  private guetter(chemin: string): void {
    if (this.o.change === undefined || this.guet?.ou === chemin) return;
    this.guet?.fs.close();
    this.guet = null;
    try {
      const fs = watch(chemin, { persistent: false }, () => {
        if (this.attente !== null) clearTimeout(this.attente);
        this.attente = setTimeout(() => this.o.change?.(), CALME_MS);
      });
      fs.on('error', () => {
        fs.close();
        this.guet = null;
      });
      this.guet = { ou: chemin, fs };
    } catch (e) {
      this.dire(String(e));
    }
  }
  fermer(): void {
    if (this.attente !== null) clearTimeout(this.attente);
    this.guet?.fs.close();
    this.guet = null;
  }

  /** Tous les morceaux du dossier, puis ceux qui vivent ailleurs (« autres » : les derniers ouverts), du plus récent au plus
   * ancien. Rien n'en est lu. */
  lister(autres: readonly string[] = []): Promise<Resultat<EtatDuDossier>> {
    return this.unParUn(async () => {
      const la = await this.patienter(this.dossier()).catch((e: unknown) => echec('attend', e));
      if (!la.ok) return la;
      await this.reprendreCeQuiAttend();
      await this.rangerLesConflits(la.chemin);
      const noms = await readdir(la.chemin).catch(() => [] as string[]);
      const siens = noms.filter((n) => n.endsWith(EXTENSION) && !n.startsWith('.')).map((n) => join(la.chemin, n));
      const ailleurs = autres.filter((c) => !siens.includes(c));
      const tous = await Promise.all([...siens, ...ailleurs].map((c) => this.decrire(c, siens.includes(c))));
      const morceaux = tous.filter((m) => m !== null).sort((a, b) => b.modifie - a.modifie);
      return { ok: true, sorte: la.sorte, refuse: la.refuse, morceaux };
    });
  }
  private async decrire(chemin: string, dedans: boolean): Promise<MorceauDuDossier | null> {
    const s = await stat(chemin).catch(() => null);
    if (s?.isFile() !== true) return null;
    const [avant] = await this.versions(chemin);
    return {
      chemin,
      nom: nomDe(chemin),
      modifie: Math.round(s.mtimeMs),
      dedans,
      ou: basename(dirname(chemin)),
      // Gardé dans iCloud, pas encore sur ce Mac : il a sa taille, et rien sur le disque. Le lire le fait venir.
      la: s.size === 0 || s.blocks > 0,
      avant: avant?.quand ?? null,
    };
  }

  // --- Lire --------------------------------------------------------------------------------------------------------

  async lire(chemin: string): Promise<Resultat<FichierLu>> {
    return this.lireLa(chemin, await this.ceQuiAttend(chemin));
  }
  private async lireLa(
    chemin: string,
    plusNeuf: Awaited<ReturnType<Morceaux['ceQuiAttend']>> = null,
  ): Promise<Resultat<FichierLu>> {
    const lu = plusNeuf === null ? await lire(chemin, PROJET_MAX) : { ok: true as const, octets: plusNeuf.octets };
    if (!lu.ok) return lu;
    try {
      const texte = new TextDecoder('utf-8', { fatal: true }).decode(lu.octets);
      // Celui qui attend encore dit ce qu'il remplacera : la suite s'écrira par-dessus la même version.
      const marque = plusNeuf === null ? marqueDe(lu.octets) : plusNeuf.base;
      return { ok: true, chemin, nom: nomDe(chemin), texte, ...(marque === null ? {} : { marque }) };
    } catch (e) {
      return echec('lecture', e);
    }
  }
  /** Un alias reste un alias : c'est le fichier qu'il désigne qui change. */
  private cibleDe(chemin: string): Promise<string> {
    return this.patienter(realpath(chemin)).catch(() => chemin);
  }
  /** Un geste sur ce morceau, une fois sa dernière version à sa place : sans cela, elle y reviendrait après lui. */
  private aSaPlace<T extends object>(chemin: string, faire: () => Promise<Resultat<T>>): Promise<Resultat<T>> {
    return this.unParUn(async () => {
      if (this.attentes.size > 0) {
        await this.reprendreCeQuiAttend();
        if (this.attentes.has(await this.cibleDe(chemin))) return echec('attend', `${chemin}: still waiting`);
      }
      return faire();
    });
  }
  /** Notre dernière version de ce morceau, si elle attend toujours dans l'app que son dossier réponde ; sinon null. */
  private async ceQuiAttend(chemin: string): Promise<{ octets: Buffer; base: string | null } | null> {
    if (this.attentes.size === 0) return null;
    await this.unParUn(() => this.reprendreCeQuiAttend());
    const pret = this.attentes.get(await this.cibleDe(chemin));
    if (pret === undefined) return null;
    const { base = null } = JSON.parse(await readFile(pret.billet, 'utf8')) as Partial<Billet>;
    return { octets: await readFile(pret.fichier), base };
  }
  /** Ce morceau, s'il n'est plus celui que dit cette marque ; null : rien n'a changé. */
  async relire(chemin: string, marque: string): Promise<Resultat<{ lu: FichierLu | null }>> {
    const lu = await this.lire(chemin);
    return lu.ok ? { ok: true, lu: lu.marque === marque ? null : lu } : lu;
  }

  // --- Écrire --------------------------------------------------------------------------------------------------------

  /**
   * Écrit ce morceau à sa place. « base » : la marque de ce qu'il remplace ; null : il est neuf ; sans rien : ce qui s'y
   * trouve en ce moment (l'utilisateur vient de dire de l'écraser). Changé ailleurs depuis : « separe », et le chemin est
   * celui du second. Effacé ailleurs : il y revient.
   */
  ecrire(chemin: string, texte: string, base?: string | null): Promise<Resultat<Ecrit>> {
    return this.unParUn(() => this.deposer(chemin, texte, base));
  }
  /** Range un morceau neuf dans le dossier, sous le nom libre d'après le sien. */
  ranger(nom: string, texte: string): Promise<Resultat<Ecrit>> {
    return this.unParUn(async () => {
      const net = nomDeFichier(nom.normalize('NFC')) || 'Untitled';
      try {
        const la = await this.patienter(this.dossier());
        if (!la.ok) return la;
        const chemin = await this.patienter(cheminLibre(la.chemin, net, EXTENSION));
        return await this.deposer(chemin, texte, null, net);
      } catch (e) {
        const [ou] = this.o.endroits;
        if (!(e instanceof SansReponse) || ou === undefined) throw e;
        // On ne sait pas encore quels noms y sont pris : il se rangera quand on le saura.
        return this.garderEnAttente(join(ou.dans, DOSSIER, net + EXTENSION), texte, e);
      }
    });
  }
  private async garderEnAttente(cible: string, texte: string, pourquoi: SansReponse): Promise<Echec> {
    const octets = new TextEncoder().encode(texte);
    return this.attendre(await this.preparer({ cible, base: null, marque: marqueDe(octets) }, octets), cible, pourquoi);
  }
  private async attendre(pret: Pret, cible: string, pourquoi: SansReponse): Promise<Echec> {
    await this.nePlusAttendre(cible);
    this.attentes.set(cible, pret);
    this.dire(`${basename(cible)} attend : ${pourquoi.message}`);
    return echec('attend', pourquoi);
  }
  /** Ce qui attendait pour cette place n'a plus à y aller : plus neuf vient d'y arriver, ou attend à son tour. */
  private async nePlusAttendre(cible: string): Promise<void> {
    const pret = this.attentes.get(cible);
    this.attentes.delete(cible);
    if (pret !== undefined) await this.oublier(pret);
  }
  /** Le dossier répond de nouveau : ce qui attendait y va. */
  private async reprendreCeQuiAttend(): Promise<void> {
    for (const [cible, pret] of [...this.attentes]) {
      try {
        await this.reprendreUn(pret.billet);
        this.attentes.delete(cible);
      } catch (e) {
        this.dire(`${basename(cible)} attend encore : ${String(e)}`);
        return;
      }
    }
  }
  private async deposerSousUnNomLibre(dossier: string, nom: string, texte: string): Promise<Resultat<Ecrit>> {
    return this.deposer(await cheminLibre(dossier, nom, EXTENSION), texte, null, nom);
  }

  /** « libre » : le nom dont un autre se tire si la place est prise entre-temps ; sans lui, c'est un second. */
  private async deposer(
    chemin: string,
    texte: string,
    base: string | null | undefined,
    libre?: string,
  ): Promise<Resultat<Ecrit>> {
    const cible = await this.cibleDe(chemin);
    const octets = new TextEncoder().encode(texte);
    let billet: Billet = { cible, base: base ?? null, marque: marqueDe(octets) };
    let pret: Pret | null = null;
    let muet: SansReponse | null = null;
    try {
      try {
        if (base === undefined) billet = { ...billet, base: await this.marqueSurLeDisque(cible) };
      } catch (e) {
        if (!(e instanceof SansReponse)) throw e;
        muet = e;
      }
      pret = await this.preparer(billet, octets);
      if (muet !== null) return await this.attendre(pret, cible, muet);
      const pose = await this.placer(billet, pret, octets, libre);
      const ou = pose.cible === cible ? chemin : pose.cible;
      this.nosMarques.add(billet.marque);
      if (billet.base !== null) this.continues.add(billet.base);
      await this.nePlusAttendre(cible);
      await this.reprendreCeQuiAttend();
      return { ok: true, chemin: ou, nom: nomDe(ou), marque: billet.marque, separe: pose.separe };
    } catch (e) {
      if (pret !== null && e instanceof SansReponse) return this.attendre(pret, cible, e);
      // Le morceau est toujours dans la page, qui réessaiera : rien à reprendre au lancement.
      if (pret !== null) await this.oublier(pret);
      return echec(raisonDe(e, 'ecriture'), e);
    }
  }
  private marqueSurLeDisque(chemin: string): Promise<string | null> {
    // Une lecture qui ne revient pas retient un des quatre fils de Node : pas une de plus pour le même fichier.
    let lecture = this.lectures.get(chemin);
    if (lecture === undefined) {
      lecture = readFile(chemin)
        .then(marqueDe, (e: unknown) => {
          if (codeDe(e) === 'ENOENT') return null;
          throw e;
        })
        .finally(() => this.lectures.delete(chemin));
      this.lectures.set(chemin, lecture);
    }
    return this.patienter(lecture);
  }

  /** Écrit le morceau à part, en entier, puis son billet : à partir de là, l'app peut mourir. */
  private async preparer(billet: Billet, octets: Uint8Array): Promise<Pret> {
    await mkdir(this.enCours, { recursive: true });
    const nom = `${process.pid}-${randomBytes(6).toString('hex')}`;
    // L'échange veut le même volume : ailleurs que sur celui des données, à côté du morceau, caché.
    // (Un dossier qui ne répond pas : à part, où il est à l'abri.)
    const muet = (e: unknown): null => {
      if (e instanceof SansReponse) return null;
      throw e;
    };
    const [ici, la] = await Promise.all([stat(this.enCours), this.patienter(stat(dirname(billet.cible))).catch(muet)]);
    const fichier =
      la === null || ici.dev === la.dev ? join(this.enCours, nom) : join(dirname(billet.cible), `.atelier-${nom}.tmp`);
    const avant = await this.patienter(stat(billet.cible)).catch(() => null);
    const f = await open(fichier, 'wx', avant === null ? 0o644 : avant.mode & 0o777);
    try {
      await f.writeFile(octets);
      await f.sync();
    } catch (e) {
      await rm(fichier, { force: true }).catch(() => undefined);
      throw e;
    } finally {
      await f.close();
    }
    const pret: Pret = { fichier, billet: join(this.enCours, `${nom}.json`) };
    await this.noter(pret, billet);
    return pret;
  }
  private async noter(pret: Pret, billet: Billet): Promise<void> {
    const provisoire = `${pret.billet}.tmp`;
    await writeFile(provisoire, JSON.stringify({ ...billet, pid: process.pid, fichier: pret.fichier }));
    await rename(provisoire, pret.billet);
  }
  private async oublier(pret: Pret): Promise<void> {
    await rm(pret.fichier, { force: true }).catch(() => undefined);
    await rm(pret.billet, { force: true }).catch(() => undefined);
  }

  /** Met ce qui est prêt à sa place, ou à côté si un autre est passé avant ; ne rend la main qu'une fois qu'il l'est. */
  private async placer(
    depart: Billet,
    pret: Pret,
    octets: Uint8Array,
    libre?: string,
  ): Promise<{ cible: string; separe: boolean }> {
    let billet = depart;
    let separe = false;
    const dossier = dirname(depart.cible);
    const nom = nomDe(depart.cible);
    for (let essai = 0; essai < 100; essai++) {
      const pose = await this.demander(billet, pret);
      switch (pose) {
        case 'fait':
          await this.garderCeQuOnRemplace(billet, pret);
          await this.oublier(pret);
          return { cible: billet.cible, separe };
        case 'absent':
          // Effacé ou renommé ailleurs, et changé ici : il revient sous son nom.
          billet = { ...billet, base: null };
          break;
        case 'tiers': {
          // Très rare : un troisième a écrit pendant l'échange. Ce qu'il a écrit est dans « pret » : il a sa place aussi.
          await this.mettreDeCote(pret.fichier, dossier, nom);
          await writeFile(pret.fichier, octets);
          separe = true;
          billet = { ...billet, base: null, cible: await this.placeDuSecond(dossier, nom) };
          break;
        }
        case 'change':
        case 'pris': {
          // Le même contenu, déjà là : quelqu'un a fait ce qu'on allait faire.
          const la = await this.marqueSurLeDisque(billet.cible);
          if (la === billet.marque) {
            await this.oublier(pret);
            return { cible: billet.cible, separe };
          }
          // Une écriture dont on n'avait pas su la fin y était arrivée : c'est encore le nôtre.
          if (la !== null && this.sansNouvelles.has(la)) {
            billet = { ...billet, base: la };
            break;
          }
          if (libre === undefined) separe = true;
          const sien = libre === undefined ? await this.dejaRange(dossier, nom, depart.base) : null;
          const cible =
            sien ??
            (await (libre === undefined ? this.placeDuSecond(dossier, nom) : cheminLibre(dossier, libre, EXTENSION)));
          billet = { ...billet, base: sien === null ? null : depart.base, cible };
          break;
        }
      }
      await this.noter(pret, billet);
    }
    throw new Error(`${depart.cible}: no room for this song`);
  }
  /** iCloud a mis de côté ce que l'on continue ici, et un appareil l'a déjà rangé sous un second nom : c'est là que la suite va,
   * sans en faire un de plus. Une copie qu'on a voulue (« Kelp 2 ») n'est pas un second : on n'y touche jamais. */
  private async dejaRange(dossier: string, nom: string, base: string | null): Promise<string | null> {
    if (base === null) return null;
    for (const n of await readdir(dossier)) {
      if (!estUnSecond(n, nom)) continue;
      const chemin = join(dossier, n);
      if ((await this.marqueSurLeDisque(chemin).catch(() => null)) === base) return chemin;
    }
    return null;
  }
  private async placeDuSecond(dossier: string, nom: string): Promise<string> {
    return cheminLibre(dossier, nomDuSecond(nom, await this.appareil()), EXTENSION);
  }
  /** Range à côté un fichier dont on ne sait que le contenu ; rien si un morceau du dossier est déjà le même. */
  private async mettreDeCote(fichier: string, dossier: string, nom: string, appareil?: string): Promise<void> {
    const marque = await this.marqueSurLeDisque(fichier);
    if (marque === null) return;
    for (const n of await readdir(dossier).catch(() => [] as string[])) {
      if (!n.endsWith(EXTENSION) || n.startsWith('.')) continue;
      if ((await this.marqueSurLeDisque(join(dossier, n)).catch(() => null)) === marque) return;
    }
    const second = nomDuSecond(nom, appareil ?? (await this.appareil()));
    for (;;) {
      const cible = await cheminLibre(dossier, second, EXTENSION);
      try {
        await copyFile(fichier, cible, 1 /* COPYFILE_EXCL */);
        this.dire(`${nom} : une autre version, gardée sous ${basename(cible)}`);
        return;
      } catch (e) {
        if (codeDe(e) !== 'EEXIST') throw e;
      }
    }
  }

  // --- atelier-moteur ------------------------------------------------------------------------------------------------

  private async demander(billet: Billet, pret: Pret): Promise<Pose> {
    const args = ['--poser', billet.cible, pret.fichier, ...(billet.base === null ? [] : [billet.base])];
    this.sansNouvelles.add(billet.marque);
    const dit = await this.lancer(args);
    const pose = dit === null ? await this.patienter(this.poserSansLui(billet, pret)) : this.repondu(dit);
    this.sansNouvelles.delete(billet.marque);
    return pose;
  }
  private repondu(dit: string): Pose {
    const [mot = '', numero = ''] = dit.trim().split(' ');
    if (mot === 'fait' || mot === 'change' || mot === 'absent' || mot === 'pris' || mot === 'tiers') return mot;
    const code = { 1: 'EPERM', 2: 'ENOENT', 13: 'EACCES', 28: 'ENOSPC', 30: 'EROFS' }[Number(numero)] ?? 'EIO';
    throw Object.assign(new Error(`atelier-moteur: ${dit.trim() || 'no answer'}`), { code });
  }
  /** Ce qu'il écrit ; null : il ne s'est pas lancé. Il lève s'il n'a pas fini à temps. */
  private lancer(args: readonly string[]): Promise<string | null> {
    return new Promise((ok, non) => {
      execFile(
        this.o.programme,
        args,
        { encoding: 'utf8', timeout: this.patience, killSignal: 'SIGKILL', maxBuffer: 1 << 24 },
        (e, sortie) => {
          if (e === null) ok(sortie);
          else if (e.killed === true) non(new SansReponse('atelier-moteur: no answer in time'));
          else {
            this.dire(`atelier-moteur ne sait pas ${args[0] ?? ''} : ${e.message.split('\n')[0] ?? ''}`);
            ok(null);
          }
        },
      );
    });
  }
  /** Sans atelier-moteur : la même chose, moins l'échange d'un coup. Un autre qui écrirait entre la vérification et le
   * remplacement, un millième de seconde, serait écrasé. */
  private async poserSansLui({ cible, base }: Billet, { fichier }: Pret): Promise<Pose> {
    if (base === null) {
      try {
        await link(fichier, cible);
        return 'fait';
      } catch (e) {
        if (codeDe(e) === 'EEXIST') return 'pris';
        throw e;
      }
    }
    const la = await this.marqueSurLeDisque(cible);
    if (la === null) return 'absent';
    if (la !== base) return 'change';
    const avant = `${fichier}.avant`;
    await copyFile(cible, avant);
    await rename(fichier, cible);
    await rename(avant, fichier);
    return 'fait';
  }

  // --- La version d'avant ----------------------------------------------------------------------------------------------

  private dossierDesVersions(chemin: string): string {
    return join(this.o.donnees, 'versions', marqueDe(chemin.normalize('NFC')).slice(0, 24));
  }
  /** Les versions gardées de ce morceau, la plus neuve d'abord. */
  private async versions(chemin: string): Promise<{ quand: number; fichier: string }[]> {
    const la = this.dossierDesVersions(chemin);
    const noms = await readdir(la).catch(() => [] as string[]);
    return noms
      .map((n) => ({ quand: Number.parseInt(n, 10), fichier: join(la, n) }))
      .filter((v) => Number.isFinite(v.quand))
      .sort((a, b) => b.quand - a.quand);
  }
  /** Ce qu'on vient de remplacer est dans « pret » : la version d'avant, si ce n'est pas ce qu'on a écrit nous-mêmes à
   * l'instant. */
  private async garderCeQuOnRemplace({ cible, base }: Billet, pret: Pret): Promise<void> {
    if (base === null) {
      this.gardes.set(cible, this.maintenant());
      return;
    }
    const garde = this.gardes.get(cible);
    if (this.nosMarques.has(base) && garde !== undefined && this.maintenant() - garde < UNE_VERSION_MS) return;
    // La date de la version est celle où elle a été écrite, pas celle où on l'a remplacée.
    const quand = await stat(pret.fichier).then((s) => s.mtimeMs, () => this.maintenant()); // prettier-ignore
    await this.poserUneVersion(cible, quand, (vers) => copyFile(pret.fichier, vers));
  }
  private async poserUneVersion(chemin: string, quand: number, ecrire: (vers: string) => Promise<void>): Promise<void> {
    this.gardes.set(chemin, this.maintenant());
    try {
      const la = this.dossierDesVersions(chemin);
      await mkdir(la, { recursive: true });
      await ecrire(join(la, `${Math.round(quand)}${EXTENSION}`));
      for (const v of (await this.versions(chemin)).slice(VERSIONS_MAX)) await rm(v.fichier, { force: true });
      await this.alleger();
    } catch (e) {
      // Un disque plein : le morceau, lui, est écrit.
      this.dire(`la version d'avant ne s'est pas gardée : ${String(e)}`);
    }
  }
  /** Toutes les versions ensemble ne prennent pas plus que leur part : les plus vieilles s'en vont. */
  private async alleger(): Promise<void> {
    const racine = join(this.o.donnees, 'versions');
    const toutes: { fichier: string; quand: number; taille: number }[] = [];
    for (const d of await readdir(racine).catch(() => [] as string[]))
      for (const n of await readdir(join(racine, d)).catch(() => [] as string[])) {
        const fichier = join(racine, d, n);
        const s = await stat(fichier).catch(() => null);
        if (s !== null) toutes.push({ fichier, quand: s.mtimeMs, taille: s.size });
      }
    let reste = toutes.reduce((a, v) => a + v.taille, 0) - VERSIONS_OCTETS;
    for (const v of toutes.sort((a, b) => a.quand - b.quand)) {
      if (reste <= 0) return;
      await rm(v.fichier, { force: true });
      reste -= v.taille;
    }
  }
  /** Garde ce texte comme une version d'avant : l'app va en montrer un autre, venu d'ailleurs. */
  garderAvant(chemin: string, texte: string): Promise<void> {
    return this.unParUn(() => this.poserUneVersion(chemin, this.maintenant(), (vers) => writeFile(vers, texte)));
  }
  /** Remet la version d'avant à la place de celle d'aujourd'hui, qui devient à son tour la version d'avant. */
  revenir(chemin: string): Promise<Resultat<FichierLu>> {
    return this.aSaPlace(chemin, async (): Promise<Resultat<FichierLu>> => {
      const [avant] = await this.versions(chemin);
      if (avant === undefined) return echec('absent', `${chemin}: no version before this one`);
      const lu = await this.lireLa(avant.fichier);
      if (!lu.ok) return lu;
      // Celle d'aujourd'hui se garde quoi qu'il arrive, et porte l'heure où on la quitte.
      const la = await this.lireLa(chemin);
      if (la.ok) await this.poserUneVersion(chemin, this.maintenant(), (vers) => writeFile(vers, la.texte));
      this.gardes.set(chemin, this.maintenant());
      if (la.ok && la.marque !== undefined) this.nosMarques.add(la.marque);
      const ecrit = await this.deposer(chemin, lu.texte, la.ok ? la.marque : null);
      if (!ecrit.ok) return ecrit;
      await rm(avant.fichier, { force: true });
      return { ok: true, chemin: ecrit.chemin, nom: ecrit.nom, texte: lu.texte, marque: ecrit.marque };
    });
  }

  // --- Renommer, copier, jeter -------------------------------------------------------------------------------------------

  /** Lui donne ce nom, ou le nom libre d'après ; il reste dans son dossier, et ses versions le suivent. */
  renommer(chemin: string, nom: string): Promise<Resultat<FichierEcrit>> {
    return this.aSaPlace(chemin, async (): Promise<Resultat<FichierEcrit>> => {
      const net = nomDeFichier(nom.normalize('NFC')) || 'Untitled';
      if (net === nomDe(chemin)) return { ok: true, chemin, nom: net };
      try {
        for (let essai = 0; essai < 100; essai++) {
          // « night bus » en « Night Bus » : la place est prise par lui-même.
          const memes = net.toLowerCase() === nomDe(chemin).toLowerCase();
          const vers = memes
            ? join(dirname(chemin), net + EXTENSION)
            : await cheminLibre(dirname(chemin), net, EXTENSION);
          const dit = await this.lancer(['--deplacer', chemin, vers]);
          const pose = dit === null ? await this.deplacerSansLui(chemin, vers, memes) : this.repondu(dit);
          if (pose === 'absent') return echec('absent', chemin);
          if (pose !== 'fait') continue;
          await rename(this.dossierDesVersions(chemin), this.dossierDesVersions(vers)).catch(() => undefined);
          const garde = this.gardes.get(chemin);
          if (garde !== undefined) this.gardes.set(vers, garde);
          return { ok: true, chemin: vers, nom: nomDe(vers) };
        }
        return echec('ecriture', `${chemin}: no free name`);
      } catch (e) {
        return echec(raisonDe(e, 'ecriture'), e);
      }
    });
  }
  private async deplacerSansLui(de: string, vers: string, memes: boolean): Promise<Pose> {
    if (!(await existe(de))) return 'absent';
    if (memes) await rename(de, vers);
    else {
      try {
        await link(de, vers);
      } catch (e) {
        if (codeDe(e) === 'EEXIST') return 'pris';
        throw e;
      }
      await rm(de);
    }
    return 'fait';
  }
  /** Une copie à côté : « Night Bus 2 ». */
  copier(chemin: string): Promise<Resultat<FichierEcrit>> {
    return this.aSaPlace(chemin, async () => {
      const lu = await this.lireLa(chemin);
      return lu.ok ? this.deposerSousUnNomLibre(dirname(chemin), lu.nom, lu.texte) : lu;
    });
  }
  /** À la corbeille du système : jamais effacé. */
  jeter(chemin: string): Promise<Resultat<object>> {
    return this.aSaPlace(chemin, async (): Promise<Resultat<object>> => {
      if (extname(chemin) !== EXTENSION) return echec('refuse', `${chemin}: not a song`);
      try {
        await this.o.jeter(chemin);
        return { ok: true };
      } catch (e) {
        return echec((await existe(chemin)) ? raisonDe(e, 'ecriture') : 'absent', e);
      }
    });
  }

  // --- Ce qui restait à faire ------------------------------------------------------------------------------------------

  /** Au lancement : ce qu'une app tuée était en train d'écrire. Rend le nombre de morceaux repris. */
  reprendre(): Promise<number> {
    return this.unParUn(async () => {
      let repris = 0;
      const noms = await readdir(this.enCours).catch(() => [] as string[]);
      for (const n of noms.filter((x) => x.endsWith('.json'))) {
        try {
          if (await this.reprendreUn(join(this.enCours, n))) repris++;
        } catch (e) {
          // Le dossier n'est pas là (iCloud éteint, un disque débranché) : le billet attend le prochain lancement.
          this.dire(`${n} : ${String(e)}`);
        }
      }
      // Sans billet : une écriture coupée avant d'être entière. Le morceau, lui, n'a pas bougé.
      for (const n of await readdir(this.enCours).catch(() => [] as string[])) {
        const pid = Number.parseInt(n, 10);
        const [nu] = n.split('.');
        if (n.endsWith('.json') || (Number.isFinite(pid) && vivant(pid))) continue;
        if (!(await existe(join(this.enCours, `${nu ?? ''}.json`)))) await rm(join(this.enCours, n), { force: true });
      }
      return repris;
    });
  }
  private async reprendreUn(chemin: string): Promise<boolean> {
    const v = JSON.parse(await readFile(chemin, 'utf8')) as Partial<Billet & { pid: number; fichier: string }>;
    const { cible, base = null, marque, pid, fichier } = v;
    if (typeof cible !== 'string' || typeof marque !== 'string' || typeof fichier !== 'string') {
      await rm(chemin, { force: true });
      return false;
    }
    // Une autre app encore ouverte : c'est à elle. (Une écriture ne dure pas une heure : ce numéro a changé de main.)
    const age = this.maintenant() - (await stat(chemin)).mtimeMs;
    if (typeof pid === 'number' && pid !== process.pid && age < 3_600_000 && vivant(pid)) return false;
    const pret: Pret = { fichier, billet: chemin };
    const la = await this.marqueSurLeDisque(fichier);
    if (la === marque) {
      // Écrit en entier, pas encore à sa place : on finit.
      await this.placer({ cible, base, marque }, pret, await readFile(fichier));
      return true;
    }
    // Déjà à sa place : « pret » tient ce qu'il a remplacé.
    if (la !== null && la === base) await this.garderCeQuOnRemplace({ cible, base, marque }, pret);
    // Ou ce qu'un troisième avait écrit, et que l'échange a pris : il a droit à sa place.
    else if (la !== null) await this.mettreDeCote(fichier, dirname(cible), nomDe(cible));
    await this.oublier(pret);
    return false;
  }

  /** Quand deux appareils ont changé le même morceau, iCloud en met un de côté sans le montrer : on lui donne sa place. */
  private async rangerLesConflits(dossier: string): Promise<void> {
    if (!this.o.endroits.some((e) => e.sorte === 'icloud' && dossier.startsWith(e.dans))) return;
    await mkdir(this.enCours, { recursive: true });
    const dit = await this.lancer(['--conflits', dossier, this.enCours]).catch(() => null);
    for (const ligne of (dit ?? '').split('\n').filter((l) => l !== '')) {
      try {
        const { morceau, appareil, fichier, empreinte } = JSON.parse(ligne) as Record<string, string>;
        if (morceau === undefined || fichier === undefined || empreinte === undefined) continue;
        const ici = join(this.enCours, basename(fichier));
        // Celui que cette app a continué depuis n'est pas un autre morceau : sa suite est déjà rangée.
        if (!this.continues.has(empreinte)) await this.mettreDeCote(ici, dossier, nomDe(morceau), appareil);
        await rm(ici, { force: true });
        await this.lancer(['--resolus', join(dossier, basename(morceau)), empreinte]);
      } catch (e) {
        this.dire(`un conflit d'iCloud attend : ${String(e)}`);
      }
    }
  }
}

/** Un morceau écrit à part, et son billet. */
interface Pret {
  readonly fichier: string;
  readonly billet: string;
}
