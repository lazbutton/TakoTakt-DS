// TakoTakt Atelier : Pont.fichiers dans une coque (S411). Le dossier de l'app est la bibliothèque : les morceaux y vivent,
// un `.atelier` chacun, à plat. Le « chemin » que voit l'interface est le nom du fichier dans ce dossier
// (« Song.atelier »), jamais un chemin de la machine.
//
// Ce qui vient d'ailleurs y entre en copie : un fichier choisi dans le sélecteur du système (ouvrir), ou donné par une
// autre app (« Ouvrir avec »). Le même fichier choisi deux fois ne fait pas deux morceaux. Rien ne s'écrit hors du
// dossier : une copie au-dehors passe par une feuille du système (partager).
//
//   ouvrir            le sélecteur du système, puis une copie dans le dossier
//   enregistrerSous   dans le dossier, sous un nom libre, sans rien demander : c'est aussi ce que fait l'enregistrement
//                     tout seul d'un morceau neuf (poser.ts), qui ne peut pas ouvrir une feuille toutes les trente secondes
//   exporter          le moteur écrit le WAV dans le dossier, puis la feuille de partage s'ouvre. Il lui faut un chemin
//                     entier : la coque le donne (dossier.chemin), le moteur le reçoit, et l'interface n'en voit rien
//   morceaux          renommer, recopier, retirer, partager un morceau du dossier (Pont.morceaux)
//
// LE DOSSIER COMMUN (S651). L'utilisateur a pu choisir un second dossier, que le Mac voit aussi (coque.ts, DossierCommun). Un
// morceau qui y vit se nomme « commun/Song.atelier » ; il s'y ouvre et s'y enregistre, sans copie. Un morceau neuf y va. Un
// autre appareil a pu le changer entre-temps : la loi est celle du Mac (pont/partage.ts), on garde les deux, le second au nom
// de cet appareil. Et si le dossier ne répond pas, ou n'est plus là, le morceau continue dans celui de l'app, et cela se dit
// (« replie ») : rien ne se perd. La règle, commune avec le Mac : contrats/DOSSIER.md.
import type { MessageVersMoteur } from '../gen/protocole';
import { NOMBRES } from '../gen/registre';
import { EXPORTER } from '../interface/textes/exporter';
import { TAILLE_MAX } from '../modele/lire';
import {
  SON_OCTETS_MAX,
  type DemandeExport,
  type DossierSds,
  type Echec,
  type FichierEcrit,
  type FichierLu,
  type MessageDuMoteur,
  type NomDeFichier,
  type Pont,
  type Recent,
  type Resultat,
  type SonLu,
  type SorteRecue,
} from '../pont/api';
import { nomDeFichier } from '../pont/noms';
import { estUnSecond, nomDuSecond } from '../pont/partage';
import { DOSSIER_OCTETS_MAX, type Coque, type FichierDonne } from './coque';

const EXTENSION = '.atelier';
/** Comme sur le Mac (principal/fichiers.ts). */
const RECENTS_MAX = 12;
/** Un projet de la DS fait quelques Ko (principal/ds.ts). */
export const SDS_MAX = 1024 * 1024;
/** Ce que l'interface sait lire d'un sample (principal/dialogues.ts). */
export const SONS = ['wav', 'aif', 'aiff', 'aifc', 'mp3', 'm4a', 'aac', 'flac'] as const;
/** Ce qu'on laisse au dossier commun pour prendre un morceau, en millisecondes : passé derrière, iOS fige l'app en cinq secondes,
 * et il faut encore l'écrire dans celui de l'app. */
export const PATIENCE_POSER = 3500;
/** Et pour dire ce qu'il contient : l'app qui s'ouvre n'attend pas plus son dernier morceau (feuilles/depart/ouvrir.ts). */
export const PATIENCE_LISTER = 2000;
/** Où pont-coque garde le dernier morceau ouvert : c'est lui que l'app rouvre en se lançant. */
const CLE_DERNIER = 'coque.dernier';

/** Ce qui survit au rechargement de la page et à la fermeture de l'app : le localStorage de la page. */
export type Rangement = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const echec = (raison: Echec['raison'], detail: string): Echec => ({ ok: false, raison, detail });
const refus = (detail: string): Echec => echec('refuse', detail);
/** Une montre pour tout un geste : ce qui n'a pas répondu quand elle sonne répond « attend ». */
function montre(ms: number) {
  let quand: ReturnType<typeof setTimeout>;
  const sonne = new Promise<Echec>((ok) => {
    quand = setTimeout(() => ok(echec('attend', 'the shared folder does not answer')), ms);
  });
  return {
    avant: <T>(quoi: Promise<T>): Promise<T | Echec> => Promise.race([quoi, sonne]),
    fini: () => clearTimeout(quand),
  };
}
type Montre = ReturnType<typeof montre>;
async function enMoinsDe<T>(ms: number, faire: (m: Montre) => Promise<T>): Promise<T> {
  const m = montre(ms);
  return faire(m).finally(m.fini);
}

/** Ce qui précède le nom d'un morceau du dossier commun. */
const COMMUN = 'commun/';
const estCommun = (chemin: string): boolean => chemin.startsWith(COMMUN);
/** Son nom dans son dossier, quel qu'il soit. */
const nu = (chemin: string): string => (estCommun(chemin) ? chemin.slice(COMMUN.length) : chemin);
/** Un nom de fichier, à plat, qui finit par « .atelier » et ne se cache pas. */
const aPlat = (nom: string): boolean =>
  nom.length > EXTENSION.length && nom.endsWith(EXTENSION) && !nom.includes('/') && !nom.startsWith('.');
/** Un morceau du dossier de l'app, ou du dossier commun. */
export const estUnMorceau = (chemin: unknown): chemin is string => typeof chemin === 'string' && aPlat(nu(chemin));
const nomDe = (chemin: string): string => nu(chemin).slice(0, -EXTENSION.length);
/** Un nom à donner à un fichier : jamais un chemin, jamais vide. */
const bonNom = (nom: unknown): string =>
  nomDeFichier(typeof nom === 'string' ? nom.normalize('NFC') : '') || 'Untitled';
/** Le nom d'un fichier donné par le système, sans son extension, et celle-ci en minuscules. */
function couper(nom: string): { nom: string; extension: string } {
  const point = nom.lastIndexOf('.');
  return point <= 0
    ? { nom, extension: '' }
    : { nom: nom.slice(0, point), extension: nom.slice(point + 1).toLowerCase() };
}
const memes = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
const entier = (v: unknown, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;

export interface OptionsDeFichiers {
  coque: Coque;
  /** Donne un message au moteur, hors du lot de l'interface (l'export) ; faux : il n'est pas là. */
  envoyer: (messages: readonly MessageVersMoteur[]) => boolean;
  /** Où garder le dernier morceau ouvert ; null : nulle part (la liste suit alors la date des fichiers). */
  rangement: Rangement | null;
  /** Un `.sds` reçu : ds.ts le garde, et rend la liste d'un seul fichier que ds.importer saura lire. */
  garderUnSds: (fichier: FichierDonne) => DossierSds;
}

export interface FichiersDeCoque {
  fichiers: Pont['fichiers'];
  morceaux: NonNullable<Pont['morceaux']>;
  /** Ce que dit le moteur passe ici avant d'aller à l'interface : la fin d'un export s'y range, puis se partage. */
  retoucher(m: MessageDuMoteur): MessageDuMoteur | Promise<MessageDuMoteur>;
}

export function fichiersDeCoque(o: OptionsDeFichiers): FichiersDeCoque {
  const { dossier, commun, systeme } = o.coque;

  // ---- Le dossier ----

  /** Les noms pris dans le dossier de l'app, en minuscules : un téléphone ne fait pas deux fichiers de « Song » et « song ». */
  async function pris(ou = ''): Promise<Resultat<{ noms: Set<string> }>> {
    const la = await dossier.lister(ou);
    return la.ok ? { ok: true, noms: new Set(la.entrees.map((e) => e.nom.toLowerCase())) } : la;
  }
  /** Un nom que rien ne porte encore : « Song », puis « Song 2 ». « sauf » : celui-là ne compte pas (c'est lui qu'on renomme). */
  async function nomLibre(nom: string, extension: string, sauf?: string): Promise<Resultat<{ chemin: string }>> {
    const la = await pris();
    if (!la.ok) return la;
    for (let n = 1; ; n++) {
      const chemin = `${nom}${n === 1 ? '' : ` ${n}`}${extension}`;
      if (chemin.toLowerCase() === sauf?.toLowerCase() || !la.noms.has(chemin.toLowerCase()))
        return { ok: true, chemin };
    }
  }

  // ---- Le dossier commun ----

  /** Ce que cette app a continué : ce qu'elle a remplacé n'est plus une version à part, même si iCloud la met de côté. */
  const continues = new Set<string>();

  /** Celui qu'on a choisi, et le nom de cet appareil ; null : aucun, ou il n'est plus là. */
  async function leCommun(m: Montre): Promise<{ nom: string; appareil: string } | null> {
    const r = await m.avant(commun.ou());
    return r.ok && r.nom !== null && !r.perdu ? { nom: r.nom, appareil: r.appareil } : null;
  }
  async function libreAuCommun(nom: string, sauf?: string): Promise<Resultat<{ nom: string }>> {
    const la = await commun.lister();
    if (!la.ok) return la;
    const pris = new Set(la.entrees.map((e) => e.nom.toLowerCase()));
    for (let n = 1; ; n++) {
      const essai = `${nom}${n === 1 ? '' : ` ${n}`}${EXTENSION}`;
      if (essai.toLowerCase() === sauf?.toLowerCase() || !pris.has(essai.toLowerCase()))
        return { ok: true, nom: essai };
    }
  }
  /** iCloud a mis de côté ce que l'on continue ici, et un appareil l'a déjà rangé sous un second nom : c'est là que la suite va,
   * sans en faire un de plus. Une copie qu'on a voulue (« Kelp 2 ») n'est pas un second : on n'y touche jamais. */
  async function dejaRange(sien: string, base: string, m: Montre): Promise<string | null> {
    const la = await m.avant(commun.lister());
    for (const e of la.ok ? la.entrees : []) {
      if (!e.la || !estUnSecond(e.nom, sien)) continue;
      const lu = await m.avant(commun.lire(e.nom));
      if (lu.ok && lu.marque === base) return e.nom;
    }
    return null;
  }
  /**
   * Écrit un morceau dans le dossier commun. « marque » : celle de ce qu'il remplace ; null : il est neuf, et prend un nom
   * libre d'après le sien ; sans rien : ce qui s'y trouve. Changé ailleurs depuis : il va à côté, au nom de cet appareil, et y
   * reste ; effacé ailleurs : il y revient. En PATIENCE_POSER en tout, sinon « attend ».
   */
  function ecrireAuCommun(
    nom: string,
    octets: Uint8Array,
    marque: string | null | undefined,
  ): Promise<Resultat<FichierEcrit>> {
    return enMoinsDe(PATIENCE_POSER, (m) => ecrireAvant(m, nom, octets, marque));
  }
  async function ecrireAvant(
    m: Montre,
    nom: string,
    octets: Uint8Array,
    marque: string | null | undefined,
  ): Promise<Resultat<FichierEcrit>> {
    const neuf = marque === null;
    const sien = nom.slice(0, -EXTENSION.length);
    let [ici, base, separe] = [nom, marque, false];
    if (base === undefined) {
      const la = await m.avant(commun.lire(nom));
      if (!la.ok && la.raison !== 'absent') return la;
      base = la.ok ? la.marque : null;
    }
    const depart = base;
    if (neuf) {
      const libre = await m.avant(libreAuCommun(sien));
      if (!libre.ok) return libre;
      ici = libre.nom;
    }
    for (let essai = 0; essai < 50; essai++) {
      const r = await m.avant(commun.poser(ici, octets, base));
      if (!r.ok) return r;
      if (r.pose === 'absent') {
        base = null;
        continue;
      }
      // Le même contenu y est déjà : quelqu'un a fait ce qu'on allait faire.
      const la = r.pose === 'fait' ? null : await m.avant(commun.lire(ici));
      if (la === null || (!neuf && la.ok && memes(la.octets, octets))) {
        const chemin = `${COMMUN}${ici}`;
        if (depart !== null) continues.add(depart);
        return { ok: true, chemin, nom: nomDe(chemin), marque: la?.ok === true ? la.marque : r.marque, separe };
      }
      const range = neuf || separe || depart === null ? null : await dejaRange(sien, depart, m);
      if (!neuf) separe = true;
      if (range !== null) {
        [ici, base] = [range, depart];
        continue;
      }
      const second = neuf ? sien : nomDuSecond(sien, (await leCommun(m))?.appareil ?? '');
      const libre = await m.avant(libreAuCommun(second));
      if (!libre.ok) return libre;
      [ici, base] = [libre.nom, null];
    }
    return echec('ecriture', `${nom}: no free name`);
  }
  /** Ce que le système a mis de côté, deux appareils ayant changé le même morceau sans se voir : chacun a sa place. */
  async function rangerLesConflits(): Promise<void> {
    const c = await commun.conflits();
    for (const v of c.ok ? c.versions : []) {
      if (!aPlat(v.nom)) continue;
      const second = `${nomDuSecond(v.nom.slice(0, -EXTENSION.length), v.appareil)}${EXTENSION}`;
      // Rangée la dernière fois, sans avoir pu le dire au système.
      const deja = async (): Promise<boolean> => {
        const la = await commun.lire(second);
        return la.ok && la.marque === v.marque;
      };
      // Celle que cette app a continuée depuis n'est pas un autre morceau : sa suite est déjà rangée.
      if (continues.has(v.marque) || (await deja()) || (await ecrireAuCommun(second, v.octets, null)).ok)
        await commun.resoudre(v.nom, v.marque);
    }
  }
  /** Un à la fois : deux listes demandées ensemble rangeraient la même version deux fois. */
  let rangement: Promise<void> | null = null;
  function ceuxDuCommun(): Promise<Recent[]> {
    return enMoinsDe(PATIENCE_LISTER, async (m) => {
      if ((await leCommun(m)) === null) return [];
      const range = (rangement ??= rangerLesConflits());
      // Une version qui tarde à descendre ne cache pas les autres morceaux : la prochaine fois.
      await enMoinsDe(PATIENCE_LISTER / 2, (moitie) => moitie.avant(range));
      if (rangement === range) rangement = null;
      const la = await m.avant(commun.lister());
      if (!la.ok) return [];
      return la.entrees
        .filter((e) => aPlat(e.nom))
        .map((e): Recent => {
          const chemin = `${COMMUN}${e.nom}`;
          const r = { chemin, nom: nomDe(chemin), present: true, modifie: e.modifie };
          return e.la ? r : { ...r, pasLa: true };
        });
    });
  }

  function noterLeDernier(chemin: string | null): void {
    try {
      if (chemin === null) o.rangement?.removeItem(CLE_DERNIER);
      else o.rangement?.setItem(CLE_DERNIER, chemin);
    } catch {
      // Un stockage plein ou refusé : la liste suivra la date des fichiers.
    }
  }
  function leDernier(): string | null {
    try {
      return o.rangement?.getItem(CLE_DERNIER) ?? null;
    } catch {
      return null;
    }
  }

  function enTexte(chemin: string, octets: Uint8Array): Resultat<FichierLu> {
    try {
      const texte = new TextDecoder('utf-8', { fatal: true }).decode(octets);
      return { ok: true, chemin, nom: nomDe(chemin), texte };
    } catch (e) {
      return echec('lecture', String(e));
    }
  }
  async function lire(chemin: unknown): Promise<Resultat<FichierLu>> {
    if (!estUnMorceau(chemin)) return refus('not a song of the app’s folder');
    if (!estCommun(chemin)) {
      const lu = await dossier.lire(chemin);
      return lu.ok ? enTexte(chemin, lu.octets) : lu;
    }
    const lu = await commun.lire(nu(chemin));
    if (!lu.ok) return lu;
    const texte = enTexte(chemin, lu.octets);
    return texte.ok ? { ...texte, marque: lu.marque } : texte;
  }
  /** « marque » : pour un morceau du dossier commun, comme ecrireAuCommun. */
  async function ecrire(chemin: string, texte: unknown, marque?: string | null): Promise<Resultat<FichierEcrit>> {
    if (typeof texte !== 'string') return refus('not a song');
    return poser(chemin, new TextEncoder().encode(texte), marque);
  }
  async function poser(chemin: string, octets: Uint8Array, marque?: string | null): Promise<Resultat<FichierEcrit>> {
    if (octets.length > DOSSIER_OCTETS_MAX) return echec('trop_grand', chemin);
    if (estCommun(chemin)) {
      const ecrit = await ecrireAuCommun(nu(chemin), octets, marque);
      if (ecrit.ok) {
        noterLeDernier(ecrit.chemin);
        return ecrit;
      }
      // Le dossier est parti, se refuse ou ne répond pas : le morceau continue dans celui de l'app.
      console.warn(`${ecrit.raison} : ${ecrit.detail}`);
      const libre = await nomLibre(nomDe(chemin), EXTENSION);
      const ici = libre.ok ? await poser(libre.chemin, octets) : libre;
      return ici.ok ? { ...ici, replie: true } : ici;
    }
    const ecrit = await dossier.ecrire(chemin, octets);
    if (!ecrit.ok) return ecrit;
    noterLeDernier(chemin);
    return { ok: true, chemin, nom: nomDe(chemin) };
  }
  /** Un morceau neuf, sous un nom libre : dans le dossier commun s'il y en a un, sinon dans celui de l'app. */
  async function poserUnNeuf(nom: string, octets: Uint8Array): Promise<Resultat<FichierEcrit>> {
    if ((await enMoinsDe(PATIENCE_LISTER, leCommun)) !== null)
      return poser(`${COMMUN}${nom}${EXTENSION}`, octets, null);
    const libre = await nomLibre(nom, EXTENSION);
    return libre.ok ? poser(libre.chemin, octets) : libre;
  }

  /**
   * Un morceau venu d'ailleurs entre dans le dossier, en copie. S'il y est déjà sous ce nom, aux mêmes octets, c'est lui
   * qu'on ouvre : toucher deux fois le même fichier ne fait pas deux morceaux.
   */
  async function accueillir(donne: FichierDonne): Promise<Resultat<FichierLu>> {
    if (donne.octets.length > TAILLE_MAX) return echec('trop_grand', donne.nom);
    // Un projet est un JSON : s'il ne commence pas par son accolade, ce n'en est pas un.
    if (donne.octets[0] !== 0x7b) return echec('lecture', `${donne.nom}: not the content of a song`);
    const nom = bonNom(couper(donne.nom).nom);
    for (const chemin of [`${COMMUN}${nom}${EXTENSION}`, `${nom}${EXTENSION}`]) {
      const la = estCommun(chemin)
        ? await enMoinsDe(PATIENCE_LISTER, async (m) =>
            (await leCommun(m)) === null ? echec('absent', nom) : m.avant(commun.lire(nu(chemin))),
          )
        : await dossier.lire(chemin);
      if (!la.ok || !memes(la.octets, donne.octets)) continue;
      noterLeDernier(chemin);
      return lire(chemin);
    }
    const ecrit = await poserUnNeuf(nom, donne.octets);
    return ecrit.ok ? lire(ecrit.chemin) : ecrit;
  }

  // ---- « Ouvrir avec » ----

  /** Le fichier qu'on vient de prendre à la coque, jusqu'à ce qu'on le lise. */
  let recu: { sorte: 'atelier' | 'sds'; fichier: FichierDonne } | null = null;

  async function prendreRecu(): Promise<SorteRecue | null> {
    const r = await systeme.prendreRecu();
    if (!r.ok) {
      if (r.raison !== 'absent' && r.raison !== 'refuse') console.warn(`${r.raison} : ${r.detail}`);
      return null;
    }
    const { extension } = couper(r.fichier.nom);
    if (extension !== 'atelier' && extension !== 'sds') return 'autre';
    recu = { sorte: extension, fichier: r.fichier };
    return extension;
  }

  // ---- L'export ----

  /** Les chemins que destination() a donnés. */
  const destinations = new Set<string>();
  /** L'export en route : où le moteur écrit (« ou », et « entier » sur la machine), et où ses fichiers iront (« chemin »). */
  let exporte: { ou: string; entier: string; chemin: string; quoi: 0 | 1; noms: ReadonlyMap<number, string> } | null =
    null;

  async function destination(nom: unknown, quoi: 0 | 1): Promise<Resultat<{ chemin: string }>> {
    const libre = await nomLibre(bonNom(nom), quoi === 1 ? '' : '.wav');
    if (libre.ok) destinations.add(libre.chemin);
    return libre;
  }

  /** Les noms des fichiers des pistes, chacun nettoyé, jamais un chemin ; null : de travers. */
  function bonsNoms(v: unknown): ReadonlyMap<number, string> | null {
    if (v === undefined) return new Map();
    if (!Array.isArray(v) || v.length > 32) return null;
    const noms = new Map<number, string>();
    for (const x of v as unknown[]) {
      const { tranche, nom } = (typeof x === 'object' && x !== null ? x : {}) as Partial<NomDeFichier>;
      if (!entier(tranche, 255) || typeof nom !== 'string' || nom.length > 1000 || nomDeFichier(nom) === '')
        return null;
      noms.set(tranche, nomDeFichier(nom));
    }
    return noms;
  }

  async function exporter(demande: DemandeExport): Promise<Resultat<{ chemin: string }>> {
    const d = (typeof demande === 'object' && demande !== null ? demande : {}) as Partial<DemandeExport>;
    const { quoi, format, frequence, mesures, deroule = false } = d;
    const noms = bonsNoms(d.noms);
    if (
      !entier(quoi, 1) ||
      !entier(frequence, 768_000) ||
      !entier(mesures, 0xffff) ||
      typeof format !== 'number' ||
      !EXPORTER.formats.some((x) => x.code === format) ||
      typeof deroule !== 'boolean' ||
      noms === null
    ) {
      return refus('badly asked export');
    }
    if (exporte !== null) return refus('an export is already running');
    let chemin: string;
    if (d.chemin === undefined) {
      const libre = await destination(d.nom, quoi);
      if (!libre.ok) return libre;
      chemin = libre.chemin;
    } else {
      if (!destinations.has(d.chemin) || (quoi === 1) === d.chemin.endsWith('.wav')) {
        return refus(`${String(d.chemin)}: not a destination the app gave`);
      }
      chemin = d.chemin;
    }
    destinations.delete(chemin);
    // Les pistes : un dossier. Avec leurs noms, le moteur les écrit d'abord à part, dans un dossier caché de celui-ci
    // (il les nomme d'après la tranche), et elles prennent le leur à la fin.
    let ou = chemin;
    if (quoi === 1) {
      if (noms.size > 0) ou = `${chemin}/.export-${Math.random().toString(36).slice(2, 10)}`;
      const fait = await dossier.faire(ou);
      if (!fait.ok) return fait;
    }
    // Le moteur écrit lui-même, et veut un chemin entier : celui-là ne sort pas d'ici.
    const surLaMachine = await dossier.chemin(ou);
    if (!surLaMachine.ok) return surLaMachine;
    exporte = { ou, entier: surLaMachine.chemin, chemin, quoi, noms };
    const parti = o.envoyer([
      deroule
        ? { type: 'exporter_deroule', chemin: surLaMachine.chemin, quoi, format, frequence }
        : { type: 'exporter', chemin: surLaMachine.chemin, quoi, format, frequence, mesures },
    ]);
    if (parti) return { ok: true, chemin };
    await laisser(exporte);
    exporte = null;
    return echec('moteur', 'the engine is not there');
  }

  /** Un export qui ne s'est pas fait ne laisse ni son dossier de travail, ni un dossier de pistes vide. */
  async function laisser(e: NonNullable<typeof exporte>): Promise<void> {
    if (e.quoi === 0) return;
    if (e.ou !== e.chemin) {
      const la = await dossier.lister(e.ou);
      for (const f of la.ok ? la.entrees : []) await dossier.retirer(`${e.ou}/${f.nom}`);
      await dossier.retirer(e.ou);
    }
    // Refusé s'il n'est pas vide : ce qui y est n'est pas à nous.
    await dossier.retirer(e.chemin);
  }

  /** Les fichiers des pistes prennent leur nom, d'après la tranche que dit le début du leur (« 9 Track 6.wav » : la 8). */
  async function ranger(e: NonNullable<typeof exporte>): Promise<string | null> {
    const la = await dossier.lister(e.ou);
    if (!la.ok) return la.detail;
    for (const f of la.entrees) {
      const nom = e.noms.get(Number.parseInt(f.nom, 10) - 1);
      const mis = await dossier.deplacer(`${e.ou}/${f.nom}`, `${e.chemin}/${nom === undefined ? f.nom : `${nom}.wav`}`);
      if (!mis.ok) return mis.detail;
    }
    const retire = await dossier.retirer(e.ou);
    return retire.ok ? null : retire.detail;
  }

  async function finirLExport(m: Extract<MessageDuMoteur, { type: 'export_fini' }>): Promise<MessageDuMoteur> {
    const e = exporte;
    if (e === null || m.chemin !== e.entier) return m;
    exporte = null;
    if (m.ok !== 1) {
      await laisser(e);
      // Ce que le moteur dit de l'échec nomme son chemin : l'interface n'en voit que le nom du dossier.
      const racine = e.entier.slice(0, e.entier.length - e.ou.length);
      return { ...m, chemin: e.chemin, texte: racine === '' ? m.texte : m.texte.replaceAll(racine, '') };
    }
    if (e.ou !== e.chemin) {
      const rate = await ranger(e);
      if (rate !== null) return { ...m, ok: 0, chemin: e.chemin, texte: EXPORTER.pasRanges(e.ou, rate) };
    }
    // Le fichier est dans le dossier de l'app ; la feuille de partage propose de l'emporter ailleurs. Refermée sans rien
    // choisir, ou absente de cette coque : il y reste.
    void systeme.partager(e.chemin);
    return { ...m, chemin: e.chemin };
  }

  // ---- Le pont ----

  async function tous(): Promise<Recent[]> {
    const [la, ailleurs] = await Promise.all([dossier.lister(''), ceuxDuCommun()]);
    const dernier = leDernier();
    const siens = (la.ok ? la.entrees : [])
      .filter((e) => !e.dossier && aPlat(e.nom))
      .map((e): Recent => ({ chemin: e.nom, nom: nomDe(e.nom), present: true, modifie: e.modifie }));
    return [...siens, ...ailleurs].sort(
      (a, b) => Number(b.chemin === dernier) - Number(a.chemin === dernier) || (b.modifie ?? 0) - (a.modifie ?? 0),
    );
  }

  const fichiers: Pont['fichiers'] = {
    ouvrir: async () => {
      const r = await systeme.demanderFichier({ extensions: ['atelier'], plusieurs: false });
      if (!r.ok) return r;
      const [choisi] = r.fichiers;
      return choisi === undefined ? echec('annule', '') : accueillir(choisi);
    },
    rouvrir: async (chemin) => {
      const lu = await lire(chemin);
      if (lu.ok) noterLeDernier(lu.chemin);
      return lu;
    },
    regarder: lire,
    ouvrirSons: async () => {
      const r = await systeme.demanderFichier({ extensions: SONS, plusieurs: true });
      if (!r.ok) return r;
      const pris: SonLu[] = [];
      for (const f of r.fichiers.slice(0, NOMBRES.futs)) {
        if (f.octets.length > SON_OCTETS_MAX) return echec('trop_grand', f.nom);
        pris.push({ nom: f.nom, octets: Uint8Array.from(f.octets) });
      }
      return { ok: true, sons: pris, laisses: r.fichiers.length - pris.length };
    },
    enregistrer: (chemin, texte, marque) =>
      estUnMorceau(chemin) ? ecrire(chemin, texte, marque) : Promise.resolve(refus('not a song of the app’s folder')),
    enregistrerSous: async (nom, texte) =>
      typeof texte === 'string' ? poserUnNeuf(bonNom(nom), new TextEncoder().encode(texte)) : refus('not a song'),
    // Plusieurs projets importés d'un coup : chacun son fichier dans le dossier, rien n'y est remplacé.
    enregistrerTous: async (projets) => {
      if (!Array.isArray(projets) || projets.length > 1000) return refus('not songs');
      const ecrits: FichierEcrit[] = [];
      for (const p of projets as readonly { nom?: unknown; texte?: unknown }[]) {
        if (typeof p.texte !== 'string') return refus('not a song');
        const ecrit = await poserUnNeuf(bonNom(p.nom), new TextEncoder().encode(p.texte));
        if (!ecrit.ok) return ecrit;
        ecrits.push({ chemin: ecrit.chemin, nom: ecrit.nom });
      }
      // C'est le premier qui s'ouvre : c'est lui, le dernier morceau que l'app rouvrira.
      const [premier] = ecrits;
      if (premier !== undefined) noterLeDernier(premier.chemin);
      return { ok: true, dossier: 'Atelier', fichiers: ecrits };
    },
    // Les morceaux du dossier : le dernier ouvert ou écrit ici d'abord, puis du plus récemment modifié au plus ancien.
    recents: async () => (await tous()).slice(0, RECENTS_MAX),
    // Les derniers morceaux sont les fichiers du dossier : il n'y a que l'ordre à oublier.
    oublierRecents: () => Promise.resolve(noterLeDernier(null)),
    exporter,
    // Pas d'ailleurs où choisir : toujours dans le dossier de l'app, sous un nom libre.
    destination: (demande) => {
      const d = (typeof demande === 'object' && demande !== null ? demande : {}) as { nom?: unknown; quoi?: unknown };
      return entier(d.quoi, 1)
        ? destination(d.nom, d.quoi === 1 ? 1 : 0)
        : Promise.resolve(refus('badly asked destination'));
    },
    prendreRecu,
    lireRecu: async () => {
      const pris = recu;
      recu = null;
      if (pris === null) return refus('no file was taken');
      if (pris.sorte === 'atelier') {
        const lu = await accueillir(pris.fichier);
        return lu.ok ? { ...lu, sorte: 'atelier' } : lu;
      }
      const o8 = pris.fichier.octets;
      if (o8.length > SDS_MAX || new TextDecoder('latin1').decode(o8.subarray(0, 4)) !== 'SYDS') {
        return echec('illisible', `${pris.fichier.nom}: not the content of a .sds`);
      }
      return { ok: true, sorte: 'sds', dossier: o.garderUnSds(pris.fichier) };
    },
    suivreRecus: (suite) => systeme.suivreRecus(suite),
  };

  const morceaux: NonNullable<Pont['morceaux']> = {
    lister: tous,
    renommer: async (chemin, nom) => {
      if (!estUnMorceau(chemin)) return refus('not a song of the app’s folder');
      if (estCommun(chemin)) {
        const libre = await libreAuCommun(bonNom(nom), nu(chemin));
        if (!libre.ok) return libre;
        const vers = `${COMMUN}${libre.nom}`;
        if (vers !== chemin) {
          const mis = await commun.deplacer(nu(chemin), libre.nom);
          if (!mis.ok) return mis;
          if (leDernier() === chemin) noterLeDernier(vers);
        }
        return { ok: true, chemin: vers, nom: nomDe(vers) };
      }
      const libre = await nomLibre(bonNom(nom), EXTENSION, chemin);
      if (!libre.ok) return libre;
      if (libre.chemin !== chemin) {
        const mis = await dossier.deplacer(chemin, libre.chemin);
        if (!mis.ok) return mis;
        if (leDernier() === chemin) noterLeDernier(libre.chemin);
      }
      return { ok: true, chemin: libre.chemin, nom: nomDe(libre.chemin) };
    },
    dupliquer: async (chemin) => {
      if (!estUnMorceau(chemin)) return refus('not a song of the app’s folder');
      if (estCommun(chemin)) {
        const lu = await commun.lire(nu(chemin));
        return lu.ok ? ecrireAuCommun(nu(chemin), lu.octets, null) : lu;
      }
      const lu = await dossier.lire(chemin);
      if (!lu.ok) return lu;
      const libre = await nomLibre(nomDe(chemin), EXTENSION);
      if (!libre.ok) return libre;
      const ecrit = await dossier.ecrire(libre.chemin, lu.octets);
      return ecrit.ok ? { ok: true, chemin: libre.chemin, nom: nomDe(libre.chemin) } : ecrit;
    },
    retirer: async (chemin) => {
      if (!estUnMorceau(chemin)) return refus('not a song of the app’s folder');
      // Du dossier commun, il va à la corbeille d'iCloud : il est aussi aux autres appareils.
      const retire = await (estCommun(chemin) ? commun.jeter(nu(chemin)) : dossier.retirer(chemin));
      if (retire.ok && leDernier() === chemin) noterLeDernier(null);
      return retire;
    },
    partager: (chemin) =>
      estUnMorceau(chemin)
        ? systeme.partager(nu(chemin), estCommun(chemin))
        : Promise.resolve(refus('not a song of the app’s folder')),
    commun: {
      ou: async () => {
        const r = await commun.ou();
        return r.ok && r.nom !== null ? { nom: r.nom, perdu: r.perdu } : null;
      },
      choisir: () => commun.choisir(),
      oublier: () => commun.oublier(),
    },
    relire: async (chemin, marque) => {
      // Dans le dossier de l'app, personne d'autre n'écrit.
      if (!estUnMorceau(chemin) || !estCommun(chemin)) return { ok: true, lu: null };
      const lu = await lire(chemin);
      return lu.ok ? { ok: true, lu: lu.marque === marque ? null : lu } : lu;
    },
    suivre: (suite) => {
      const fins = [commun.suivre(suite), o.coque.vie.suivre((moment) => void (moment === 'devant' && suite()))];
      return () => {
        for (const f of fins) f();
      };
    },
  };

  return {
    fichiers,
    morceaux,
    retoucher: (m) => (m.type === 'export_fini' ? finirLExport(m) : m),
  };
}
