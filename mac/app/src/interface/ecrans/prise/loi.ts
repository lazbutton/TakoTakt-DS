// Une prise (REC SAMPLE), sans écran ni moteur : ce qu'on vient d'enregistrer, d'où que ça vienne, jusqu'au WAV qu'on range.
//
//   deLaBoucle    ce que rend CATCH (huit tranches qui se croisent), recollé en un seul son
//   garderDe      ce qu'on en garde, entre les deux bouts qu'on a tirés
//   enWav         le fichier : 24 bits, et ses temps dans l'en-tête
//   cretes        son dessin
//
// UNE PRISE GARDE SON NIVEAU : rien ici ne la monte ni ne la baisse. Trop forte pour des entiers (un bras, avant le limiteur,
// peut dépasser la pleine échelle), elle s'écrit en flottants plutôt que de s'écraser.
import { deBase64, type Boucle } from '../../../modele';
import { SON_OCTETS_MAX } from '../../../pont/api';
import { SampleRefuse, type Sons } from '../batterie/sample';

/** Ce que vaut une pleine échelle de sample dans le mélange (batterie::PLEIN du moteur) : le gain d'une boucle en part. */
const PLEIN = 0.7;
/** Ce que deux tranches d'une boucle ont en commun, en secondes (lien/boucle.h). */
const COUTURE_S = 0.001;
/** Un bout qu'on a tiré s'adoucit sur ce temps-là : coupé net au milieu d'une onde, il claquerait. */
const BORD_S = 0.001;
/** En dessous, il n'y a pas de quoi faire un son. */
export const PRISE_MIN_S = 0.05;

/** Ce que CATCH a rendu, tel qu'on l'a entendu : les tranches se croisent, et leur somme est le son d'origine. */
export function deLaBoucle(b: Boucle): Sons {
  const gain = (PLEIN * 10 ** (b.gain / 20)) / 32_768;
  const couture = Math.round(COUTURE_S * b.frequence);
  const tranches = b.tranches.map((t) => {
    const o = deBase64(t);
    return new DataView(o.buffer, o.byteOffset, o.byteLength);
  });
  const trames = (v: DataView): number => Math.floor(v.byteLength / 2 / b.canaux);
  // La dernière déborde sur la mesure d'après, qu'on ne garde pas.
  const total = tranches.reduce((n, v) => n + Math.max(trames(v) - couture, 0), 0);
  const voies = Array.from({ length: b.canaux }, () => new Float32Array(total));
  let de = 0;
  for (const v of tranches) {
    for (const [c, voie] of voies.entries())
      for (let i = 0; i < trames(v) && de + i < total; i++)
        voie[de + i] = (voie[de + i] ?? 0) + gain * v.getInt16(2 * (i * b.canaux + c), true);
    de += Math.max(trames(v) - couture, 0);
  }
  return { frequence: b.frequence, voies };
}

/** Ses deux bouts, de 0 à 1. */
export interface Bouts {
  readonly de: number;
  readonly a: number;
}
export const ENTIERE: Bouts = { de: 0, a: 1 };
export const estEntiere = ({ de, a }: Bouts): boolean => de <= 0 && a >= 1;
const trames = ({ voies }: Sons): number => voies[0]?.length ?? 0;
export const secondesDe = (s: Sons, { de, a }: Bouts = ENTIERE): number => ((a - de) * trames(s)) / s.frequence;

/** Un bout qu'on tire : il ne passe pas l'autre, et il reste de quoi faire un son. « pas » : calé sur tant de parts égales. */
export function tirer(s: Sons, b: Bouts, bout: 'de' | 'a', ou: number, pas: number | null = null): Bouts {
  const petit = Math.min((PRISE_MIN_S * s.frequence) / Math.max(trames(s), 1), 1);
  const cale = pas === null ? ou : Math.round(ou * pas) / pas;
  return bout === 'de'
    ? { ...b, de: Math.min(Math.max(cale, 0), Math.max(b.a - petit, 0)) }
    : { ...b, a: Math.max(Math.min(cale, 1), Math.min(b.de + petit, 1)) };
}

/** Ce qu'on en garde. Entière, c'est elle, au bit près. */
export function garderDe(s: Sons, b: Bouts): Sons {
  if (estEntiere(b)) return s;
  const n = trames(s);
  const [de, a] = [Math.max(Math.round(b.de * n), 0), Math.min(Math.round(b.a * n), n)];
  const bord = Math.max(Math.round(BORD_S * s.frequence), 1);
  return {
    frequence: s.frequence,
    voies: s.voies.map((v) => {
      const l = v.slice(de, a);
      for (let i = 0; i < Math.min(bord, l.length); i++) {
        if (de > 0) l[i] = ((l[i] ?? 0) * i) / bord;
        const k = l.length - 1 - i;
        if (a < n) l[k] = ((l[k] ?? 0) * i) / bord;
      }
      return l;
    }),
  };
}
/** Combien de temps dure ce qu'on garde, si cela tombe juste ; null : ce n'est pas une boucle. */
export function tempsGardes(mesures: number, { de, a }: Bouts): number | null {
  if (mesures <= 0) return null;
  const temps = 4 * mesures * (a - de);
  const juste = Math.round(temps);
  return juste > 0 && Math.abs(temps - juste) < 0.01 ? juste : null;
}

/** La force de chaque part du son entre ces deux places, de 0 à 1, telle quelle : le dessin dit le vrai niveau. */
export function cretes(s: Sons, combien: number, { de, a }: Bouts = ENTIERE): readonly number[] {
  const n = trames(s);
  return Array.from({ length: combien }, (_, k) => {
    const au = (x: number): number => Math.floor((de + ((a - de) * x) / combien) * n);
    const [d, f] = [Math.max(au(k), 0), Math.min(Math.max(au(k + 1), au(k) + 1), n)];
    let m = 0;
    for (const v of s.voies) for (let i = d; i < f; i++) m = Math.max(m, Math.abs(v[i] ?? 0));
    return m;
  });
}

/**
 * Le fichier qu'on range. « temps » : ce qu'elle dure quand elle est comptée, dit comme le font les boucles du commerce
 * (« acid ») : LOOP et CHOP n'ont pas à le deviner, ici comme ailleurs. « tempo » : celui du morceau ce jour-là.
 */
export function enWav(s: Sons, temps: number | null = null, tempo = 0): Uint8Array<ArrayBuffer> {
  const [n, c] = [trames(s), s.voies.length];
  if (n === 0 || c === 0) throw new SampleRefuse('vide');
  const fort = s.voies.some((v) => v.some((x) => x >= 1 || x < -1));
  const large = fort ? 4 : 3;
  const acid = temps === null ? 0 : 32;
  const donnees = n * c * large;
  const o = new Uint8Array(44 + acid + donnees + (donnees % 2));
  if (o.length > SON_OCTETS_MAX) throw new SampleRefuse('trop_gros');
  const v = new DataView(o.buffer);
  const ecrire = (i: number, m: string): void => [...m].forEach((x, k) => v.setUint8(i + k, x.charCodeAt(0)));
  ecrire(0, 'RIFF');
  v.setUint32(4, o.length - 8, true);
  ecrire(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, fort ? 3 : 1, true);
  v.setUint16(22, c, true);
  v.setUint32(24, s.frequence, true);
  v.setUint32(28, large * c * s.frequence, true);
  v.setUint16(32, large * c, true);
  v.setUint16(34, 8 * large, true);
  if (temps !== null) {
    ecrire(36, 'acid');
    v.setUint32(40, 24, true);
    // Une boucle qu'on étire, sans note à elle ; ses temps ; quatre quatre ; son tempo.
    v.setUint32(44, 4, true);
    v.setUint16(48, 60, true);
    v.setUint32(56, temps, true);
    v.setUint16(60, 4, true);
    v.setUint16(62, 4, true);
    v.setFloat32(64, tempo, true);
  }
  ecrire(36 + acid, 'data');
  v.setUint32(40 + acid, donnees, true);
  const debut = 44 + acid;
  for (const [k, voie] of s.voies.entries())
    for (let i = 0; i < n; i++) {
      const ou = debut + large * (i * c + k);
      const x = voie[i] ?? 0;
      if (fort) v.setFloat32(ou, x, true);
      else {
        const e = Math.min(Math.round(x * 8_388_608), 8_388_607);
        v.setUint16(ou, e & 0xffff, true);
        v.setInt8(ou + 2, e >> 16);
      }
    }
  return o;
}
