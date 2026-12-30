// TakoTakt Atelier : prendre un morceau, et les sons du Lab qu'il nomme, qu'une DS offre par le Wi-Fi. Elle dit ce qu'elle
// a ; l'Atelier demande les morceaux des fichiers, trente-deux à la fois, et redemande ceux qui se sont perdus : la DS ne
// compte rien. L'autre bout, et les paquets à l'octet près : source/coeur/colis.h et colis.c. Et, plus bas, l'autre sens : un
// morceau de l'Atelier, que la DS vient prendre.
//
// Ni prise ni fichier ici : wifi.ts passe les paquets reçus, et envoie ceux qu'on lui rend. Un paquet vient du réseau : rien
// de ce qu'il dit n'est cru sans être borné.
import { crc32 } from 'node:zlib';

import { NOM_DE_SON, SDS_MAX, SON_MAX } from './ds';

/** Celui où l'Atelier écoute. */
export const PORT_COLIS = 5009;
const VERSION = 1;
const MORCEAU = 1024;
/** Les morceaux d'une demande : un bit chacun. */
const FENETRE = 32;
/** Le projet, deux samples par piste, un par fût. */
const FICHIERS_MAX = 12;
/** Un morceau de l'Atelier porte 16 Mo de samples : au-delà de ceci, rien de plus ne se demande. */
const TOTAL_MAX = 64 * 1024 * 1024;
/** Rien n'est venu depuis (ms) : ce qui manque se redemande. */
const ATTENTE = 150;
/** Entre deux morceaux (ms) : plus long quand la radio en perd, plus court quand tout passe. */
const ECART = { depart: 6, min: 4, max: 16 };

export interface FichierOffert {
  /** Sans extension. */
  readonly nom: string;
  /** En octets ; 0 : la carte de la DS ne l'a pas. */
  readonly taille: number;
}
export interface Offre {
  /** Celui de l'envoi : le même tant que la DS offre le même. */
  readonly numero: number;
  /** Le nom que porte la console. */
  readonly console: string;
  readonly morceau: string;
  /** Le projet, puis ses sons. */
  readonly fichiers: readonly [FichierOffert, ...FichierOffert[]];
}
export type Paquet =
  | { readonly sorte: 'offre'; readonly offre: Offre }
  | {
      readonly sorte: 'morceau';
      readonly numero: number;
      readonly fichier: number;
      readonly position: number;
      /** Aucun : la DS n'arrive pas à les lire. */
      readonly octets: Uint8Array;
    }
  /** La DS a arrêté l'envoi. */
  | { readonly sorte: 'adieu'; readonly numero: number };

const vue = (o: Uint8Array): DataView => new DataView(o.buffer, o.byteOffset, o.byteLength);

function texte(o: Uint8Array, ou: number, n: number): string {
  const b = o.subarray(ou, ou + n);
  const fin = b.indexOf(0);
  return new TextDecoder().decode(fin < 0 ? b : b.subarray(0, fin));
}

function lireOffre(o: Uint8Array, numero: number): Offre | null {
  const nb = o[8] ?? 0;
  if (nb < 1 || nb > FICHIERS_MAX || o.length !== 60 + nb * 36) return null;
  const lire = (i: number): FichierOffert => ({
    taille: vue(o).getUint32(60 + i * 36, true),
    nom: texte(o, 64 + i * 36, 32),
  });
  const projet = lire(0);
  const sons = Array.from({ length: nb - 1 }, (_, i) => lire(i + 1));
  if (projet.taille < 1 || projet.taille > SDS_MAX) return null;
  if (![projet, ...sons].every((f) => NOM_DE_SON.test(f.nom))) return null;
  return { numero, console: texte(o, 12, 24), morceau: texte(o, 36, 24), fichiers: [projet, ...sons] };
}

/** Ce que dit ce paquet, ou null s'il ne vient pas d'une DS qui envoie. */
export function lirePaquet(o: Uint8Array): Paquet | null {
  if (o.length < 8 || o[0] !== 0x54 || o[1] !== 0x43 || o[3] !== VERSION) return null;
  const numero = vue(o).getUint32(4, true);
  switch (String.fromCharCode(o[2] ?? 0)) {
    case 'O': {
      const offre = lireOffre(o, numero);
      return offre && { sorte: 'offre', offre };
    }
    case 'M': {
      if (o.length < 16 || o.length !== 16 + vue(o).getUint16(10, true)) return null;
      const position = vue(o).getUint32(12, true);
      return { sorte: 'morceau', numero, fichier: o[8] ?? 0, position, octets: o.subarray(16) };
    }
    case 'A':
      return { sorte: 'adieu', numero };
    default:
      return null;
  }
}

function paquet(sorte: 'D' | 'F' | 'P' | 'M' | 'A', numero: number, taille: number): Uint8Array {
  const o = new Uint8Array(taille);
  o.set([0x54, 0x43, sorte.charCodeAt(0), VERSION]);
  vue(o).setUint32(4, numero, true);
  return o;
}

/** « J'ai tout », ou « je ne sais pas le lire » : la DS le dit, et arrête. */
export function fini(numero: number, lisible: boolean): Uint8Array {
  const o = paquet('F', numero, 9);
  o[8] = lisible ? 1 : 2;
  return o;
}

interface Fichier {
  readonly octets: Uint8Array<ArrayBuffer>;
  /** Les rangs des morceaux qui ne sont pas là, du premier au dernier. */
  readonly manquent: Set<number>;
  absent: boolean;
}

/** Un envoi qu'on prend, du premier morceau au dernier. Les heures sont en millisecondes. */
export class Colis {
  private readonly fichiers: readonly Fichier[];
  /** Ceux de la dernière demande qui ne sont pas venus, et le rang du dernier : la DS les envoie dans l'ordre. */
  private enRoute = new Set<number>();
  private dernier = -1;
  private demandes = 0;
  private ecart = ECART.depart;
  /** L'heure de la dernière demande, ou du dernier morceau. */
  private vu = -Infinity;
  private acquis = 0;
  private total = 0;

  constructor(readonly offre: Offre) {
    this.fichiers = offre.fichiers.map(({ taille }) => {
      const absent = taille === 0 || taille > SON_MAX || this.total + taille > TOTAL_MAX;
      const n = absent ? 0 : taille;
      this.total += n;
      const manquent = new Set(Array.from({ length: Math.ceil(n / MORCEAU) }, (_, i) => i));
      return { octets: new Uint8Array(n), manquent, absent };
    });
  }

  get complet(): boolean {
    return this.fichiers.every((f) => f.manquent.size === 0);
  }
  /** Où l'on en est, de 0 à 1. */
  get part(): number {
    return this.total === 0 ? 1 : this.acquis / this.total;
  }
  /** Un fichier de l'offre ; null : la DS ne l'a pas, ou n'a pas pu le lire. */
  octets(rang: number): Uint8Array<ArrayBuffer> | null {
    const f = this.fichiers[rang];
    return f === undefined || f.absent ? null : f.octets;
  }

  recevoir(m: { fichier: number; position: number; octets: Uint8Array }, t: number): void {
    const f = this.fichiers[m.fichier];
    const rang = m.position / MORCEAU;
    if (f === undefined || !f.manquent.has(rang)) return;
    if (m.octets.length === 0) {
      // Sa carte est partie, ou ce fichier s'y lit mal : le morceau vient sans ce son.
      f.manquent.clear();
      f.absent = true;
      this.enRoute.clear();
      return;
    }
    if (m.octets.length !== Math.min(MORCEAU, f.octets.length - m.position)) return;
    f.octets.set(m.octets, m.position);
    f.manquent.delete(rang);
    this.acquis += m.octets.length;
    this.enRoute.delete(rang);
    // Le dernier est là : ceux d'avant lui qui manquent ne viendront plus, inutile d'attendre.
    this.vu = rang === this.dernier ? -Infinity : t;
  }

  /** Ce qu'il faut demander à la DS, ou null : ce qu'on a demandé arrive encore, ou tout est là. */
  demander(t: number): Uint8Array | null {
    if (this.enRoute.size > 0 && t - this.vu < ATTENTE) return null;
    const i = this.fichiers.findIndex((f) => f.manquent.size > 0);
    const manquent = this.fichiers[i]?.manquent;
    if (manquent === undefined) return null;
    if (this.enRoute.size > this.demandes / 8) this.ecart = Math.min(this.ecart + 2, ECART.max);
    else if (this.enRoute.size === 0 && this.demandes > 0) this.ecart = Math.max(this.ecart - 1, ECART.min);
    this.enRoute = new Set();
    let premier = -1;
    let voulus = 0;
    for (const r of manquent) {
      if (premier < 0) premier = r;
      if (r >= premier + FENETRE) break;
      voulus |= 1 << (r - premier);
      this.enRoute.add(r);
      this.dernier = r;
    }
    this.demandes = this.enRoute.size;
    this.vu = t;
    return this.demande(i, premier * MORCEAU, voulus);
  }

  /** Rien de plus, mais l'Atelier est toujours là. */
  patienter(): Uint8Array {
    return this.demande(0, 0, 0);
  }

  private demande(fichier: number, position: number, voulus: number): Uint8Array {
    const o = paquet('D', this.offre.numero, 28);
    const v = vue(o);
    v.setUint8(8, fichier);
    v.setUint8(9, this.ecart);
    v.setUint16(10, MORCEAU, true);
    v.setUint32(12, position, true);
    v.setUint32(16, voulus >>> 0, true);
    v.setUint32(20, this.acquis, true);
    v.setUint32(24, this.total, true);
    return o;
  }
}

// --- Dans l'autre sens : la DS attend un morceau (Réglages › Projet › ••• › Import) --------------------------------------
//
// Elle le dit à tout le réseau, avec un jeton tiré pour cette fois. L'Atelier ne propose le sien qu'à celle que l'utilisateur a
// choisie ; elle en demande les octets, et dit à la fin comment cela s'est passé. (arrivee_t, source/coeur/colis.h.)

/** Une DS qui attend. */
export interface Attente {
  readonly jeton: number;
  readonly console: string;
  /** La version des projets qu'elle lit. */
  readonly projet: number;
  /** Les samples qu'elle tient, en octets. */
  readonly memoire: number;
}
export type PaquetDeLArrivee =
  | { readonly sorte: 'attend'; readonly attente: Attente }
  | {
      readonly sorte: 'veut';
      readonly jeton: number;
      readonly fichier: number;
      /** Entre deux morceaux (ms) : la DS le règle, la radio en perd plus ou moins. */
      readonly ecart: number;
      readonly position: number;
      /** Le bit i demande le i-ième morceau après la position ; 0 : elle est à la carte, et toujours là. */
      readonly voulus: number;
      /** Ce qu'elle a déjà, et ce qu'elle veut en tout, en octets. */
      readonly acquis: number;
      readonly total: number;
    }
  /** « comment » : 1, rangé sous ce nom ; 2, elle ne sait pas le lire ; 3, la carte est pleine ; 4, elle ne s'écrit pas. */
  | { readonly sorte: 'range'; readonly jeton: number; readonly comment: number; readonly nom: string }
  | { readonly sorte: 'adieu'; readonly jeton: number };

/** Ce que dit une DS qui attend un morceau, ou le reçoit ; null : ce n'en est pas une. */
export function lireArrivee(o: Uint8Array): PaquetDeLArrivee | null {
  if (o.length < 8 || o[0] !== 0x54 || o[1] !== 0x43 || o[3] !== VERSION) return null;
  const v = vue(o);
  const jeton = v.getUint32(4, true);
  switch (String.fromCharCode(o[2] ?? 0)) {
    case 'R':
      return o.length < 40
        ? null
        : {
            sorte: 'attend',
            attente: { jeton, projet: o[8] ?? 0, console: texte(o, 12, 24), memoire: v.getUint32(36, true) },
          };
    case 'W': {
      if (o.length < 28 || v.getUint16(10, true) !== MORCEAU) return null;
      return {
        sorte: 'veut',
        jeton,
        fichier: o[8] ?? 0,
        ecart: Math.min(Math.max(o[9] ?? 0, 1), 100),
        position: v.getUint32(12, true),
        voulus: v.getUint32(16, true),
        acquis: v.getUint32(20, true),
        total: v.getUint32(24, true),
      };
    }
    case 'S':
      return o.length < 44 ? null : { sorte: 'range', jeton, comment: o[8] ?? 0, nom: texte(o, 12, 32) };
    case 'A':
      return { sorte: 'adieu', jeton };
    default:
      return null;
  }
}

/** Un fichier qu'on propose à la DS. */
export interface FichierPropose {
  /** Sans extension. */
  readonly nom: string;
  readonly octets: Uint8Array;
  /** Ce que la DS joue d'un son (fson_empreinte) : si sa carte a le même, elle ne le reprend pas. 0 : un projet. */
  readonly empreinte: number;
}

const utf8 = new TextEncoder();
/** Coupé entre deux lettres, un zéro à la fin. */
function poserTexte(o: Uint8Array, ou: number, n: number, t: string): void {
  let b = utf8.encode(t);
  while (b.length > n - 1) b = utf8.encode((t = t.slice(0, -1)));
  o.set(b, ou);
}

/** « En voici un » : le projet, puis ses sons. */
export function proposer(jeton: number, morceau: string, fichiers: readonly FichierPropose[]): Uint8Array {
  const o = paquet('P', jeton, 36 + fichiers.length * 44);
  o[8] = fichiers.length;
  poserTexte(o, 12, 24, morceau);
  for (const [i, f] of fichiers.entries()) {
    const ou = 36 + i * 44;
    vue(o).setUint32(ou, f.octets.length, true);
    vue(o).setUint32(ou + 4, crc32(f.octets), true);
    vue(o).setUint32(ou + 8, f.empreinte, true);
    poserTexte(o, ou + 12, 32, f.nom);
  }
  return o;
}

/** Ces octets-là d'un fichier ; null : il finit avant. */
export function morceauDe(jeton: number, rang: number, octets: Uint8Array, position: number): Uint8Array | null {
  if (position >= octets.length) return null;
  const x = octets.subarray(position, position + MORCEAU);
  const o = paquet('M', jeton, 16 + x.length);
  o[8] = rang;
  vue(o).setUint16(10, x.length, true);
  vue(o).setUint32(12, position, true);
  o.set(x, 16);
  return o;
}

/** « Je l'arrête. » */
export const adieu = (jeton: number): Uint8Array => paquet('A', jeton, 8);

/** Les places que demande la DS, dans l'ordre. */
export const placesVoulues = (position: number, voulus: number): number[] =>
  Array.from({ length: FENETRE }, (_, i) => i)
    .filter((i) => (voulus >>> i) & 1)
    .map((i) => position + i * MORCEAU);
