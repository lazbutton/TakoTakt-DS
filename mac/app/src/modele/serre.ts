// Un long sample se range en AAC (S731) : ce qu'on en donne au moteur, qui le code, et ce qu'on fait de sa réponse. Le même
// format que moteur/src/impression/serre.h, qui dit comment il se déplie ; contrats/PROJET.md, « Un long sample ».
//
//   aSerrer        le son d'un sample ou d'un fût, tel que sample_serrer le veut ; null : court, ou déjà serré
//   sonSerre       le .son d'après
//   futSerre       le sample d'un fût, d'après
//   recouperSerre  les mêmes trames, coupées ailleurs : l'AAC ne bouge pas
import {
  deBase64,
  dureeEnSecondes,
  SERRE_AU_DELA,
  versBase64,
  type Echantillon,
  type SampleDePiste,
  type SampleSerre,
} from './projet';
import { ecrireFlux, lireSonLab, type SonLab } from './sonLab';

/** Ce qui suit chaque zone dans le flux, en trames : elle-même en tournant, ou du silence. */
export const SUITE = 2048;

/** Du son en entiers de 16 bits, petit-boutistes, les canaux entrelacés. */
export interface Brut {
  readonly frequence: number;
  readonly canaux: 1 | 2;
  readonly octets: Uint8Array;
}
/** Ce que répond sample_serre. */
export interface Range extends SampleSerre {
  readonly octets: Uint8Array;
}

const long = ({ frequence, canaux }: Brut, trames: number): boolean =>
  trames > SERRE_AU_DELA * frequence && (canaux === 1 || canaux === 2);

/** Un sample de fût. */
export function futASerrer(e: Echantillon): Brut | null {
  if (e.serre !== undefined || dureeEnSecondes(e) <= SERRE_AU_DELA) return null;
  return { frequence: e.frequence, canaux: e.canaux, octets: deBase64(e.octets) };
}
export const futSerre = (e: Echantillon, { trames, tete, octets }: Range): Echantillon => ({
  ...e,
  octets: versBase64(octets),
  serre: { trames, tete },
});

/** Le son d'un .son, toutes ses zones à la suite. « croise » : ses zones sont les tranches d'une découpe, qui se croisent sur
 * autant de trames ; le son en redevient un seul. null : court, déjà serré, ou une table d'ondes, qui se lit au bit près. */
export function sonASerrer(octets: Uint8Array, croise = 0): Brut | null {
  const lu = lireSonLab(octets);
  if (lu === null || lu.flux !== undefined || lu.table) return null;
  const { canaux, frequence, zones } = lu;
  const n = canaux * 2;
  const total = zones.reduce((m, z) => m + z.tete + z.boucle, 0);
  if (!long({ frequence, canaux, octets }, total)) return null;
  const o = new Uint8Array((total + (croise > 0 ? -croise * (zones.length - 1) : SUITE * zones.length)) * n);
  const v = new DataView(o.buffer);
  let la = 0;
  for (const z of zones) {
    const trames = z.tete + z.boucle;
    if (croise > 0) {
      const de = new DataView(z.octets.buffer, z.octets.byteOffset, z.octets.byteLength);
      for (let i = 0; i < z.octets.length; i += 2)
        v.setInt16(la * n + i, v.getInt16(la * n + i, true) + de.getInt16(i, true), true);
      la += trames - croise;
      continue;
    }
    o.set(z.octets, la * n);
    la += trames;
    if (z.boucle > 0) {
      const boucle = z.octets.subarray(z.tete * n);
      for (let i = 0; i < SUITE * n; i += boucle.length) o.set(boucle.subarray(0, SUITE * n - i), la * n + i);
    }
    la += SUITE;
  }
  return { frequence, canaux, octets: o };
}
export const sonSerre = (son: Uint8Array, { trames, tete, octets }: Range, croise = 0): Uint8Array =>
  ecrireFlux(son, { croise, tete, trames, octets });

/** Le même flux, coupé là ; « longueurs » : celle de chaque tranche, son croisement compris. */
export function recouperSerre(s: SampleDePiste, premiere: number, longueurs: readonly number[]): SampleDePiste {
  const son = deBase64(s.octets);
  const flux = lireSonLab(son)?.flux;
  if (flux === undefined) return s;
  const zones = longueurs.map((tete, z) => ({ racine: premiere + z, derniere: premiere + z, tete, boucle: 0 }));
  return { ...s, octets: versBase64(ecrireFlux(son, flux, zones)) };
}

/** Où commence la zone z dans son flux déplié, en trames. */
export const debutDeLaZone = ({ zones, flux }: Pick<SonLab, 'zones' | 'flux'>, z: number): number =>
  zones
    .slice(0, z)
    .reduce((n, x) => n + x.tete + x.boucle + ((flux?.croise ?? 0) > 0 ? -(flux?.croise ?? 0) : SUITE), 0);
