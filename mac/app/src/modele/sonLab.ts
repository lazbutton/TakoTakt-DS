// Un son du Lab de la DS (.son), pour l'importer avec le morceau qui le nomme. Le format est décrit en tête de
// source/coeur/fichier_son.h : un en-tête de 64 octets, puis des morceaux (une étiquette, une taille, un contenu), chacun
// avec ses CRC. C'est le moteur qui le relit pour de bon ; ici, on regarde comment il se joue, et on en ôte ce qu'un morceau
// n'emploie pas : la recette du Lab et la prise brute.
import { deBase64 } from './projet';

const MARQUE = 'TSON';
const ENTETE = 64;
const FORME_SAMPLE = 1;
/** Le sien, serré (serre.ts) : l'octet que la DS lit d'abord, et refuse. */
const FORME_SERREE = 17;
const FORME = 36;
const FLUX = 'AAC ';
const ZONES_MAX = 16;
/** Ce que gardent la console et les voix : le patch, le sample et ses zones, le nuage, le tempo, la table, le type. */
const GARDES = ['PATC', 'SAMP', 'GRAI', 'TEMP', 'TABL', 'TYPE', FLUX];
const ZONES = Array.from({ length: ZONES_MAX }, (_, z) => `ZON${'123456789ABCDEFG'[z] ?? ''}`);

export interface ZoneDuLab {
  /** La note qu'on entend en le lisant tel quel, en demi-tons, centièmes compris. */
  readonly racine: number;
  /** La dernière note qu'elle joue ; la plus aiguë joue aussi tout ce qui est au-dessus. */
  readonly derniere: number;
  /** En trames : la tête se joue une fois, la boucle ensuite, sans fin ; 0 : le son finit. */
  readonly tete: number;
  readonly boucle: number;
  /** Des entiers de 16 bits, petit-boutistes, les canaux entrelacés ; vide, s'il est serré. */
  readonly octets: Uint8Array;
}
/** Toutes ses zones en AAC, à la suite (serre.ts). */
export interface Flux {
  /** Une découpe : ce que partagent deux tranches, en trames ; 0 : chaque zone est à part. */
  readonly croise: number;
  readonly tete: number;
  readonly trames: number;
  readonly octets: Uint8Array;
}
export interface SonLab {
  /** Tel qu'il s'écrit : « Ma prise », quand son fichier est ma_prise.son. */
  readonly nom: string;
  readonly frequence: number;
  readonly canaux: 1 | 2;
  readonly zones: readonly ZoneDuLab[];
  /** Ses premières trames sont une table d'ondes. */
  readonly table: boolean;
  /** Un long sample ; absent : ses échantillons sont dans ses zones. */
  readonly flux?: Flux & { readonly cle: string };
}

interface Morceau {
  readonly etiquette: string;
  /** Tout le morceau, CRC et bourrage compris. */
  readonly entier: Uint8Array;
  readonly contenu: Uint8Array;
}

const vue = (o: Uint8Array): DataView => new DataView(o.buffer, o.byteOffset, o.byteLength);
const latin = (o: Uint8Array): string => String.fromCharCode(...o);

/** Les morceaux du fichier, ou null s'il est coupé ou n'en est pas un. */
function morceaux(o: Uint8Array): Morceau[] | null {
  if (o.length < ENTETE || latin(o.subarray(0, 4)) !== MARQUE || vue(o).getUint32(8, true) !== o.length) return null;
  const l: Morceau[] = [];
  let la = ENTETE;
  while (la < o.length) {
    if (la + 16 > o.length) return null;
    const n = vue(o).getUint32(la + 4, true);
    const fin = la + 12 + Math.ceil(n / 4) * 4 + 4;
    if (fin > o.length) return null;
    l.push({
      etiquette: latin(o.subarray(la, la + 4)),
      entier: o.subarray(la, fin),
      contenu: o.subarray(la + 12, la + 12 + n),
    });
    la = fin;
  }
  return l;
}

/** Ce que dit un .son qui a un sample ; null : ce n'en est pas un, ou il ne se lit pas. */
export function lireSonLab(o: Uint8Array): SonLab | null {
  const l = morceaux(o);
  const samp = l?.find((m) => m.etiquette === 'SAMP')?.contenu;
  const serre = o[FORME] === FORME_SERREE;
  if (l === null || samp === undefined || (o[FORME] !== FORME_SAMPLE && !serre) || samp.length < 4) return null;
  const s = vue(samp);
  const [frequence, canaux, nombre] = [s.getUint16(0, true), s.getUint8(2), s.getUint8(3)];
  if ((canaux !== 1 && canaux !== 2) || nombre < 1 || nombre > ZONES_MAX || samp.length < 4 + 12 * nombre) return null;
  const aac = l.find((m) => m.etiquette === FLUX);
  if (serre && (aac === undefined || aac.contenu.length < 12)) return null;
  const zones: ZoneDuLab[] = [];
  for (let z = 0; z < nombre; z++) {
    const octets = serre ? new Uint8Array() : l.find((m) => m.etiquette === ZONES[z])?.contenu;
    const [tete, boucle] = [s.getUint32(4 + 12 * z + 4, true), s.getUint32(4 + 12 * z + 8, true)];
    if (octets === undefined || (!serre && octets.length !== (tete + boucle) * canaux * 2)) return null;
    const racine = s.getUint8(4 + 12 * z) + s.getInt8(5 + 12 * z) / 100;
    zones.push({ racine, derniere: s.getUint8(6 + 12 * z), tete, boucle, octets });
  }
  const nom = o.subarray(12, 36);
  const fin = nom.indexOf(0);
  return {
    nom: new TextDecoder().decode(nom.subarray(0, fin < 0 ? nom.length : fin)),
    frequence,
    canaux,
    zones,
    table: l.some((m) => m.etiquette === 'TABL'),
    ...(serre && aac !== undefined ? { flux: lireFlux(aac) } : {}),
  };
}
/** « cle » : son CRC et sa taille, qui le nomment sans le relire. */
function lireFlux({ contenu, entier }: Morceau): NonNullable<SonLab['flux']> {
  const [croise, tete, trames] = [0, 4, 8].map((i) => vue(contenu).getUint32(i, true)) as [number, number, number];
  const cle = `${vue(entier).getUint32(entier.length - 4, true)} ${entier.length}`;
  return { croise, tete, trames, octets: contenu.subarray(12), cle };
}
/** Ce .son, en base 64, est-il serré ? Son en-tête suffit à le dire. */
export const estSerre = (base64: string): boolean => deBase64(base64.slice(0, 88))[FORME] === FORME_SERREE;

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(o: Uint8Array): number {
  let c = 0xffffffff;
  for (const x of o) c = (CRC[(c ^ x) & 255] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Le même son, sans ce que seul le Lab relit ; tel quel, s'il ne se lit pas. */
export function allegerSonLab(o: Uint8Array): Uint8Array {
  const l = morceaux(o)?.filter((m) => GARDES.includes(m.etiquette) || ZONES.includes(m.etiquette));
  if (l === undefined) return o;
  const taille = l.reduce((n, m) => n + m.entier.length, ENTETE);
  if (taille === o.length) return o;
  return assembler(o.subarray(0, ENTETE), l.map((m) => m.entier)); // prettier-ignore
}

/** Les deux fréquences que lit la DS, telles qu'un fichier les nomme ; en vrai, le bus de la console divisé par 1024 ou 2048. */
export const FREQUENCES_DU_LAB = { haute: 32_728, basse: 16_364 } as const;
/** La vraie de la haute : c'est à elle qu'un son se refait, pour être juste. */
export const FREQUENCE_VRAIE = 32_728.498046875;
/** Le patch qui joue un sample tel quel sur la DS, dans l'ordre des P_… de source/coeur/synthe.h : celui d'INIT au Lab, son
 * suivi du filtre à zéro (neutre, labo/source/moteur/rendu_sample.c). L'Atelier ne le regarde pas. */
// prettier-ignore
const PATCH_NEUTRE = [
  0, 0, 24, 50, 0, 0, 0, 0,  0, 127, 0, 64, 0, 0, 0, 0,  0, 0, 127, 0,  0, 0, 127, 40,
  0, 0, 0, 0, 0, 100, 64, 0,  0, 0, 64, 0, 0, 40, 90, 0,
  0, 0, 127, 0,  0, 64, 0, 64, 0, 64,  0, 0,  0, 0,  0, 64, 0, 0, 0, 0, 0, 0,  0, 0, 0, 0, 0, 0,
];
/** Un son à écrire : ses zones, de la plus grave à la plus aiguë. */
export interface SonAEcrire {
  readonly nom: string;
  readonly canaux: 1 | 2;
  readonly zones: readonly ZoneDuLab[];
  /** Une table d'ondes : sa première zone est faite de cycles d'autant de trames. */
  readonly cycle?: number;
}

/** Un nom sur 23 octets d'UTF-8 au plus, sans couper une lettre, et sans rien qui ne s'écrive pas. */
function nomEnOctets(nom: string): Uint8Array {
  const propre =
    nom
      .normalize('NFC')
      .replaceAll(/\p{Cc}+/gu, '')
      .trim() || 'Sample';
  let o = new Uint8Array();
  for (const c of propre) {
    const plus = new TextEncoder().encode(c);
    if (o.length + plus.length > 23) break;
    o = Uint8Array.from([...o, ...plus]);
  }
  return o;
}
/** Un morceau du fichier : son étiquette, sa taille, leur CRC, son contenu, jusqu'à trois zéros, et le CRC de tout cela. */
function unMorceau(etiquette: string, contenu: Uint8Array): Uint8Array {
  const plein = Math.ceil(contenu.length / 4) * 4;
  const o = new Uint8Array(12 + plein + 4);
  const v = vue(o);
  for (let i = 0; i < 4; i++) o[i] = etiquette.charCodeAt(i);
  v.setUint32(4, contenu.length, true);
  v.setUint32(8, crc32(o.subarray(0, 8)), true);
  o.set(contenu, 12);
  v.setUint32(12 + plein, crc32(o.subarray(12, 12 + plein)), true);
  return o;
}
/** La table des zones (« SAMP »). */
function laTable(frequence: number, canaux: 1 | 2, zones: readonly Omit<ZoneDuLab, 'octets'>[]): Uint8Array {
  const samp = new Uint8Array(4 + 12 * zones.length);
  const s = vue(samp);
  s.setUint16(0, frequence, true);
  s.setUint8(2, canaux);
  s.setUint8(3, zones.length);
  for (const [z, { racine, derniere, tete, boucle }] of zones.entries()) {
    const note = Math.min(Math.max(Math.round(racine), 0), 127);
    s.setUint8(4 + 12 * z, note);
    s.setInt8(5 + 12 * z, Math.min(Math.max(Math.round((racine - note) * 100), -100), 100));
    s.setUint8(6 + 12 * z, derniere);
    s.setUint32(8 + 12 * z, tete, true);
    s.setUint32(12 + 12 * z, boucle, true);
  }
  return samp;
}
/** Des morceaux à la suite, sous un en-tête dont la taille et le CRC se remettent. */
function assembler(entete: Uint8Array, l: readonly Uint8Array[]): Uint8Array {
  const o = new Uint8Array(l.reduce((n, m) => n + m.length, ENTETE));
  o.set(entete);
  let la = ENTETE;
  for (const m of l) {
    o.set(m, la);
    la += m.length;
  }
  vue(o).setUint32(8, o.length, true);
  vue(o).setUint32(60, crc32(o.subarray(0, 60)), true);
  return o;
}
/** Le même son, ses zones dans ce flux ; « zones » : coupé autrement. */
export function ecrireFlux(
  son: Uint8Array,
  { croise, tete, trames, octets }: Flux,
  zones?: readonly Omit<ZoneDuLab, 'octets'>[],
): Uint8Array {
  const lu = lireSonLab(son);
  if (lu === null) throw new RangeError('not a Lab sound');
  const aac = new Uint8Array(12 + octets.length);
  for (const [i, n] of [croise, tete, trames].entries()) vue(aac).setUint32(4 * i, n, true);
  aac.set(octets, 12);
  const garde = (morceaux(son) ?? []).filter((m) => m.etiquette !== FLUX && !ZONES.includes(m.etiquette));
  const entete = son.slice(0, ENTETE);
  entete[FORME] = FORME_SERREE;
  if (zones !== undefined) entete[37] = zones.length;
  return assembler(entete, [
    ...garde.map((m) =>
      m.etiquette === 'SAMP' && zones !== undefined
        ? unMorceau('SAMP', laTable(lu.frequence, lu.canaux, zones))
        : m.entier,
    ),
    unMorceau(FLUX, aac),
  ]);
}

/** Un fichier .son fait ici, à la fréquence haute : un son à soi devient ce que joue une piste (projet.ts, SampleDePiste), et
 * la DS le lirait aussi. Le même format que fson_ecrire (source/coeur/fichier_son.c). */
function enCycles(cycle: number, trames: number): Uint8Array {
  const o = new Uint8Array(8);
  vue(o).setUint16(0, cycle, true);
  vue(o).setUint16(2, Math.floor(trames / cycle), true);
  return o;
}
export function ecrireSonLab({ nom, canaux, zones, cycle }: SonAEcrire): Uint8Array {
  if (zones.length < 1 || zones.length > ZONES_MAX) throw new RangeError(`${zones.length} zones`);
  const l = [
    unMorceau('PATC', Uint8Array.from(PATCH_NEUTRE)),
    unMorceau('SAMP', laTable(FREQUENCES_DU_LAB.haute, canaux, zones)),
    ...(cycle === undefined ? [] : [unMorceau('TABL', enCycles(cycle, zones[0]?.tete ?? 0))]),
    ...zones.map((z, i) => unMorceau(ZONES[i] ?? '', z.octets)),
  ];
  const o = new Uint8Array(ENTETE);
  const v = vue(o);
  for (let i = 0; i < 4; i++) o[i] = MARQUE.charCodeAt(i);
  v.setUint16(4, 3, true);
  o.set(nomEnOctets(nom), 12);
  o[FORME] = FORME_SAMPLE;
  o[37] = zones.length;
  o[38] = canaux;
  v.setUint16(40, FREQUENCES_DU_LAB.haute, true);
  v.setUint32(44, zones.reduce((n, z) => n + z.octets.length, 0), true); // prettier-ignore
  return assembler(o, l);
}

/** Tous les sons du Lab que nomme un import (contrats/IMPORT.md), chacun une fois : ceux des pistes, les seconds de leurs
 * nuages, ceux des fûts. */
export function sonsNommes(vidage: unknown): readonly string[] {
  if (typeof vidage !== 'object' || vidage === null) return [];
  const o = vidage as Readonly<Record<string, unknown>>;
  const l = ['samples', 'samples2', 'samples_futs'].flatMap((c) => (Array.isArray(o[c]) ? (o[c] as unknown[]) : []));
  return [...new Set(l.filter((x): x is string => typeof x === 'string' && x !== ''))];
}
