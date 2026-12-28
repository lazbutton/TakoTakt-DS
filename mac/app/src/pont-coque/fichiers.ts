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
import { DOSSIER_OCTETS_MAX, type Coque, type FichierDonne } from './coque';

const EXTENSION = '.atelier';
/** Comme sur le Mac (principal/fichiers.ts). */
const RECENTS_MAX = 12;
/** Un projet de la DS fait quelques Ko (principal/ds.ts). */
export const SDS_MAX = 1024 * 1024;
/** Ce que l'interface sait lire d'un sample (principal/dialogues.ts). */
const SONS = ['wav', 'aif', 'aiff', 'aifc', 'mp3', 'm4a', 'aac', 'flac'] as const;
/** Où pont-coque garde le dernier morceau ouvert : c'est lui que l'app rouvre en se lançant. */
const CLE_DERNIER = 'coque.dernier';

/** Ce qui survit au rechargement de la page et à la fermeture de l'app : le localStorage de la page. */
export type Rangement = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const echec = (raison: Echec['raison'], detail: string): Echec => ({ ok: false, raison, detail });
const refus = (detail: string): Echec => echec('refuse', detail);

/** Un morceau du dossier : un nom de fichier, à plat, qui finit par « .atelier » et ne se cache pas. */
export const estUnMorceau = (chemin: unknown): chemin is string =>
  typeof chemin === 'string' &&
  chemin.length > EXTENSION.length &&
  chemin.endsWith(EXTENSION) &&
  !chemin.includes('/') &&
  !chemin.startsWith('.');
const nomDe = (chemin: string): string => chemin.slice(0, -EXTENSION.length);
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
  const { dossier, systeme } = o.coque;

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
    const lu = await dossier.lire(chemin);
    return lu.ok ? enTexte(chemin, lu.octets) : lu;
  }
  async function ecrire(chemin: string, texte: unknown): Promise<Resultat<FichierEcrit>> {
    if (typeof texte !== 'string') return refus('not a song');
    const octets = new TextEncoder().encode(texte);
    if (octets.length > DOSSIER_OCTETS_MAX) return echec('trop_grand', chemin);
    const ecrit = await dossier.ecrire(chemin, octets);
    if (!ecrit.ok) return ecrit;
    noterLeDernier(chemin);
    return { ok: true, chemin, nom: nomDe(chemin) };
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
    const la = await dossier.lire(`${nom}${EXTENSION}`);
    let chemin = `${nom}${EXTENSION}`;
    if (!la.ok || !memes(la.octets, donne.octets)) {
      const libre = await nomLibre(nom, EXTENSION);
      if (!libre.ok) return libre;
      chemin = libre.chemin;
      const ecrit = await dossier.ecrire(chemin, donne.octets);
      if (!ecrit.ok) return ecrit;
    }
    const lu = enTexte(chemin, donne.octets);
    if (lu.ok) noterLeDernier(chemin);
    return lu;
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
    const la = await dossier.lister('');
    if (!la.ok) return [];
    const dernier = leDernier();
    return la.entrees
      .filter((e) => !e.dossier && estUnMorceau(e.nom))
      .sort((a, b) => Number(b.nom === dernier) - Number(a.nom === dernier) || b.modifie - a.modifie)
      .map((e): Recent => ({ chemin: e.nom, nom: nomDe(e.nom), present: true, modifie: e.modifie }));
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
    enregistrer: (chemin, texte) =>
      estUnMorceau(chemin) ? ecrire(chemin, texte) : Promise.resolve(refus('not a song of the app’s folder')),
    enregistrerSous: async (nom, texte) => {
      const libre = await nomLibre(bonNom(nom), EXTENSION);
      return libre.ok ? ecrire(libre.chemin, texte) : libre;
    },
    // Plusieurs projets importés d'un coup : chacun son fichier dans le dossier, rien n'y est remplacé.
    enregistrerTous: async (projets) => {
      if (!Array.isArray(projets) || projets.length > 1000) return refus('not songs');
      const ecrits: FichierEcrit[] = [];
      for (const p of projets as readonly { nom?: unknown; texte?: unknown }[]) {
        const libre = await nomLibre(bonNom(p.nom), EXTENSION);
        const ecrit = libre.ok ? await ecrire(libre.chemin, p.texte) : libre;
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
      const lu = await dossier.lire(chemin);
      if (!lu.ok) return lu;
      const libre = await nomLibre(nomDe(chemin), EXTENSION);
      if (!libre.ok) return libre;
      const ecrit = await dossier.ecrire(libre.chemin, lu.octets);
      return ecrit.ok ? { ok: true, chemin: libre.chemin, nom: nomDe(libre.chemin) } : ecrit;
    },
    retirer: async (chemin) => {
      if (!estUnMorceau(chemin)) return refus('not a song of the app’s folder');
      const retire = await dossier.retirer(chemin);
      if (retire.ok && leDernier() === chemin) noterLeDernier(null);
      return retire;
    },
    partager: (chemin) =>
      estUnMorceau(chemin) ? systeme.partager(chemin) : Promise.resolve(refus('not a song of the app’s folder')),
  };

  return {
    fichiers,
    morceaux,
    retoucher: (m) => (m.type === 'export_fini' ? finirLExport(m) : m),
  };
}
