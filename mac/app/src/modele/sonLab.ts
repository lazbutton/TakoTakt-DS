// Un son du Lab de la DS (.son), pour l'importer avec le morceau qui le nomme. Le format est décrit en tête de
// source/coeur/fichier_son.h : un en-tête de 64 octets, puis des morceaux (une étiquette, une taille, un contenu), chacun
// avec ses CRC. C'est le moteur qui le relit pour de bon ; ici, on regarde comment il se joue, et on en ôte ce qu'un morceau
// n'emploie pas : la recette du Lab et la prise brute.
const MARQUE = 'TSON';
const ENTETE = 64;
const FORME_SAMPLE = 1;
const ZONES_MAX = 16;
/** Ce que gardent la console et les voix : le patch, le sample et ses zones, le nuage, le tempo, la table, le type. */
const GARDES = ['PATC', 'SAMP', 'GRAI', 'TEMP', 'TABL', 'TYPE'];
const ZONES = Array.from({ length: ZONES_MAX }, (_, z) => `ZON${'123456789ABCDEFG'[z] ?? ''}`);

export interface ZoneDuLab {
  /** En trames : la tête se joue une fois, la boucle ensuite, sans fin ; 0 : le son finit. */
  readonly tete: number;
  readonly boucle: number;
  /** Des entiers de 16 bits, petit-boutistes, les canaux entrelacés. */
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
  if (l === null || samp === undefined || o[36] !== FORME_SAMPLE || samp.length < 4) return null;
  const s = vue(samp);
  const [frequence, canaux, nombre] = [s.getUint16(0, true), s.getUint8(2), s.getUint8(3)];
  if ((canaux !== 1 && canaux !== 2) || nombre < 1 || nombre > ZONES_MAX || samp.length < 4 + 12 * nombre) return null;
  const zones: ZoneDuLab[] = [];
  for (let z = 0; z < nombre; z++) {
    const octets = l.find((m) => m.etiquette === ZONES[z])?.contenu;
    const [tete, boucle] = [s.getUint32(4 + 12 * z + 4, true), s.getUint32(4 + 12 * z + 8, true)];
    if (octets === undefined || octets.length !== (tete + boucle) * canaux * 2) return null;
    zones.push({ tete, boucle, octets });
  }
  const nom = o.subarray(12, 36);
  const fin = nom.indexOf(0);
  return {
    nom: new TextDecoder().decode(nom.subarray(0, fin < 0 ? nom.length : fin)),
    frequence,
    canaux,
    zones,
    table: l.some((m) => m.etiquette === 'TABL'),
  };
}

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
  const r = new Uint8Array(taille);
  r.set(o.subarray(0, ENTETE));
  let la = ENTETE;
  for (const m of l) {
    r.set(m.entier, la);
    la += m.entier.length;
  }
  vue(r).setUint32(8, taille, true);
  vue(r).setUint32(60, crc32(r.subarray(0, 60)), true);
  return r;
}

/** Tous les sons du Lab que nomme un import (contrats/IMPORT.md), chacun une fois : ceux des pistes, les seconds de leurs
 * nuages, ceux des fûts. */
export function sonsNommes(vidage: unknown): readonly string[] {
  if (typeof vidage !== 'object' || vidage === null) return [];
  const o = vidage as Readonly<Record<string, unknown>>;
  const l = ['samples', 'samples2', 'samples_futs'].flatMap((c) => (Array.isArray(o[c]) ? (o[c] as unknown[]) : []));
  return [...new Set(l.filter((x): x is string => typeof x === 'string' && x !== ''))];
}
