// Un fichier de son, prêt pour un fût (S322) : ses octets seulement, jamais son chemin. Chromium lit le WAV, le MP3,
// l'AAC et le FLAC (OfflineAudioContext, qui n'ouvre pas la carte son) ; l'AIFF, qu'il ne connaît pas, se lit ici.
//
// Il est décodé à sa propre fréquence, 48 000 Hz au plus, lue dans son en-tête : un son de 44 100 Hz n'est pas passé à 48 000 pour rien, et un
// WAV de 16 bits ressort au bit près. Puis on le taille : le silence du début s'ôte, quatre secondes au plus, deux voies au
// plus, une seule si elles disent la même chose, 16 bits.
import { SAMPLE_FREQUENCES, SAMPLE_SECONDES_MAX, versBase64, type Echantillon } from '../../../modele';
import { SON_OCTETS_MAX } from '../../../pont/api';

/** Un son décodé : chaque voie, de −1 à 1. */
export interface Sons {
  readonly frequence: number;
  readonly voies: readonly Float32Array[];
}
export type RefusDuSample = 'pas_du_son' | 'vide' | 'trop_gros';
export class SampleRefuse extends Error {
  constructor(readonly raison: RefusDuSample) {
    super(raison);
  }
}
export type Decodeur = (octets: Uint8Array<ArrayBuffer>, frequence: number) => Promise<Sons>;

/** Un fichier comprimé se déplie : un MP3 de 32 Mo ferait une demi-heure, et un giga-octet en mémoire. */
const COMPRIME_MAX = SON_OCTETS_MAX / 2;
/** Sans en-tête qui la dise. */
const FREQUENCE = 48_000;
/** Au-dessus, un sample pèserait le double au morceau pour ce que personne n'entend : il y est ramené. */
const FREQUENCE_MAX = 48_000;
/** En dessous, il n'y a rien à entendre : −70 dB. */
const RIEN = 0.0003;
/** Le son commence là où il passe −48 dB sous sa crête, moins une milliseconde ; il finit à −72. */
const DEBUT = 0.004;
const FIN = 0.00025;
const AVANT_S = 0.001;
const APRES_S = 0.005;
/** Coupé au bout de ses quatre secondes, il s'éteint en dix millisecondes. */
const FONDU_S = 0.01;

const mot = (o: Uint8Array, i: number, n = 4): string => String.fromCharCode(...o.subarray(i, i + n));
const vue = (o: Uint8Array): DataView => new DataView(o.buffer, o.byteOffset, o.byteLength);

// --- Ce que dit son en-tête -------------------------------------------------------------------------------------

/** Les morceaux d'un RIFF (petit-boutiste) ou d'un FORM : leur nom, leur début, leur taille. */
function* morceaux(o: Uint8Array, petit: boolean): Generator<readonly [nom: string, debut: number, taille: number]> {
  const v = vue(o);
  for (let i = 12; i + 8 <= o.length;) {
    const taille = v.getUint32(i + 4, petit);
    yield [mot(o, i), i + 8, Math.min(taille, o.length - i - 8)];
    i += 8 + taille + (taille % 2);
  }
}

const DU_MP3 = [44_100, 48_000, 32_000] as const;
const DE_L_ADTS = [96_000, 88_200, 64_000, 48_000, 44_100, 32_000, 24_000, 22_050, 16_000, 12_000, 11_025, 8000];

function duFlux(o: Uint8Array): number | null {
  // Un MP3 peut commencer par ses étiquettes (ID3v2), dont la taille est écrite sur sept bits par octet.
  let i = 0;
  if (mot(o, 0, 3) === 'ID3') i = 10 + [6, 7, 8, 9].reduce((n, k) => n * 128 + ((o[k] ?? 0) & 127), 0);
  for (const fin = Math.min(o.length - 4, i + 65_536); i < fin; i++) {
    const [a = 0, b = 0, c = 0] = o.subarray(i, i + 3);
    if (a !== 0xff || (b & 0xe0) !== 0xe0) continue;
    if ((b & 0xf6) === 0xf0) return DE_L_ADTS[(c >> 2) & 15] ?? null;
    const [version, rang] = [(b >> 3) & 3, (c >> 2) & 3];
    const base = DU_MP3[rang];
    if (version === 1 || (b & 6) === 0 || base === undefined || c >> 4 === 15) continue;
    return version === 3 ? base : version === 2 ? base / 2 : base / 4;
  }
  return null;
}

/** La fréquence où il a été écrit ; à défaut, 48 000. */
export function frequenceDuFichier(o: Uint8Array): number {
  let f: number | null = null;
  if (mot(o, 0) === 'RIFF') {
    for (const [nom, i, taille] of morceaux(o, true)) {
      if (nom !== 'fmt ' || taille < 16) continue;
      f = vue(o).getUint32(i + 4, true);
      break;
    }
  } else if (mot(o, 0) === 'fLaC' && o.length > 21) {
    f = ((o[18] ?? 0) << 12) | ((o[19] ?? 0) << 4) | ((o[20] ?? 0) >> 4);
  } else if (mot(o, 4) === 'ftyp') {
    // Un M4A la dit dans sa piste (« mdhd »). Sous 32 000, ce peut n'être que la moitié de la vraie (HE-AAC).
    for (let i = 8; i + 28 < o.length && f === null; i++) {
      if (o[i] === 0x6d && mot(o, i) === 'mdhd') f = vue(o).getUint32(i + (o[i + 4] === 1 ? 24 : 16));
    }
    if (f !== null && f < 32_000) f = null;
  } else f = duFlux(o);
  const { min, max } = SAMPLE_FREQUENCES;
  return f !== null && f >= min && f <= max ? f : FREQUENCE;
}

// --- L'AIFF -----------------------------------------------------------------------------------------------------

/** Un nombre de 80 bits, comme l'AIFF écrit sa fréquence. */
function etendu(v: DataView, i: number): number {
  const exposant = (v.getUint16(i) & 0x7fff) - 16_383;
  return v.getUint32(i + 2) * 2 ** (exposant - 31) + v.getUint32(i + 6) * 2 ** (exposant - 63);
}

type Lecture = readonly [octets: number, lire: (v: DataView, i: number) => number];
const ENTIERS = new Map<number, (petit: boolean) => Lecture>([
  [1, () => [1, (v, i) => v.getInt8(i) / 128]],
  [2, (petit) => [2, (v, i) => v.getInt16(i, petit) / 32_768]],
  [3, (petit) => [3, (v, i) => ((v.getInt8(petit ? i + 2 : i) << 16) | (v.getUint8(i + 1) << 8) | v.getUint8(petit ? i : i + 2)) / 8_388_608]], // prettier-ignore
  [4, (petit) => [4, (v, i) => v.getInt32(i, petit) / 2_147_483_648]],
]);

/** Un AIFF ou un AIFF-C sans compression ; null : ce n'en est pas un. */
export function lireAiff(o: Uint8Array): Sons | null {
  const forme = mot(o, 8);
  if (mot(o, 0) !== 'FORM' || (forme !== 'AIFF' && forme !== 'AIFC')) return null;
  const v = vue(o);
  let commun: { canaux: number; trames: number; bits: number; frequence: number; sorte: string } | null = null;
  let son: readonly [debut: number, fin: number] | null = null;
  for (const [nom, i, taille] of morceaux(o, false)) {
    if (nom === 'COMM' && taille >= 18)
      commun = {
        canaux: v.getUint16(i),
        trames: v.getUint32(i + 2),
        bits: v.getUint16(i + 6),
        frequence: Math.round(etendu(v, i + 8)),
        sorte: forme === 'AIFC' && taille >= 22 ? mot(o, i + 18) : 'NONE',
      };
    if (nom === 'SSND' && taille >= 8) son = [i + 8 + v.getUint32(i), i + taille];
  }
  if (commun === null || son === null) throw new SampleRefuse('pas_du_son');
  const { canaux, bits, frequence, sorte } = commun;
  const entier = ENTIERS.get(Math.ceil(bits / 8))?.(sorte === 'sowt');
  const lecture: Lecture | undefined = ['NONE', 'twos', 'sowt', 'in24', 'in32'].includes(sorte)
    ? entier
    : sorte.toLowerCase() === 'fl32'
      ? [4, (w, i) => w.getFloat32(i)]
      : sorte.toLowerCase() === 'fl64'
        ? [8, (w, i) => w.getFloat64(i)]
        : undefined;
  if (lecture === undefined || canaux < 1 || !(frequence > 0)) throw new SampleRefuse('pas_du_son');
  const [taille, lire] = lecture;
  const [debut, fin] = son;
  const trames = Math.max(Math.min(commun.trames, Math.floor((fin - debut) / (taille * canaux))), 0);
  const voies = Array.from({ length: Math.min(canaux, 2) }, (_, c) =>
    Float32Array.from({ length: trames }, (_, k) => lire(v, debut + (k * canaux + c) * taille)),
  );
  return { frequence, voies };
}

// --- Décoder, tailler -------------------------------------------------------------------------------------------

/** Le décodeur de Chromium. Il rend le son à la fréquence qu'on lui donne : celle du fichier. */
export const parChromium: Decodeur = async (octets, frequence) => {
  const son = await new OfflineAudioContext(1, 1, frequence).decodeAudioData(octets.slice().buffer);
  return {
    frequence: son.sampleRate,
    voies: Array.from({ length: Math.min(son.numberOfChannels, 2) }, (_, c) => son.getChannelData(c)),
  };
};

/** Ce son en WAV, en 32 bits flottants : ce que le décodeur lit sans rien y perdre. */
function enWav({ frequence, voies }: Sons): Uint8Array<ArrayBuffer> {
  const [n, trames] = [voies.length, voies[0]?.length ?? 0];
  const o = new Uint8Array(44 + 4 * n * trames);
  const v = vue(o);
  const ecrire = (i: number, m: string): void => [...m].forEach((x, k) => v.setUint8(i + k, x.charCodeAt(0)));
  ecrire(0, 'RIFF');
  v.setUint32(4, o.length - 8, true);
  ecrire(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 3, true);
  v.setUint16(22, n, true);
  v.setUint32(24, frequence, true);
  v.setUint32(28, 4 * n * frequence, true);
  v.setUint16(32, 4 * n, true);
  v.setUint16(34, 32, true);
  ecrire(36, 'data');
  v.setUint32(40, 4 * n * trames, true);
  voies.forEach((l, c) => l.forEach((x, i) => v.setFloat32(44 + 4 * (i * n + c), x, true)));
  return o;
}

export async function decoder(octets: Uint8Array<ArrayBuffer>, decodeur: Decodeur = parChromium): Promise<Sons> {
  if (octets.length === 0) throw new SampleRefuse('vide');
  const brut = mot(octets, 0) === 'RIFF' || mot(octets, 0) === 'FORM';
  if (octets.length > (brut ? SON_OCTETS_MAX : COMPRIME_MAX)) throw new SampleRefuse('trop_gros');
  try {
    const aiff = lireAiff(octets);
    if (aiff === null) return await decodeur(octets, Math.min(frequenceDuFichier(octets), FREQUENCE_MAX));
    // Trop haut, il repasse par le décodeur, qui sait changer de fréquence sans rien replier.
    return aiff.frequence > FREQUENCE_MAX ? await decodeur(enWav(aiff), FREQUENCE_MAX) : aiff;
  } catch (e) {
    throw e instanceof SampleRefuse ? e : new SampleRefuse('pas_du_son');
  }
}

/** Ce qu'il en reste, et s'il a fallu le couper : un fût en garde quatre secondes, un instrument davantage. */
export function tailler(
  sons: Sons,
  secondes = SAMPLE_SECONDES_MAX,
): { readonly son: Omit<Echantillon, 'nom'>; readonly coupe: boolean } {
  const { frequence } = sons;
  const [gauche, droite] = sons.voies;
  if (gauche === undefined || gauche.length === 0) throw new SampleRefuse('vide');
  const pareilles = droite === undefined || gauche.every((x, i) => Math.abs(x - (droite[i] ?? 0)) < 1 / 65_536);
  const voies = pareilles ? [gauche] : [gauche, droite];
  const fort = (i: number): number => voies.reduce((m, l) => Math.max(m, Math.abs(l[i] ?? 0)), 0);
  let crete = 0;
  for (let i = 0; i < gauche.length; i++) crete = Math.max(crete, fort(i));
  if (!(crete > RIEN) || !Number.isFinite(crete)) throw new SampleRefuse('vide');

  let [premier, dernier] = [0, gauche.length - 1];
  while (fort(premier) < DEBUT * crete) premier++;
  while (fort(dernier) < FIN * crete) dernier--;
  const de = Math.max(premier - Math.round(AVANT_S * frequence), 0);
  const entier = Math.min(dernier + 1 + Math.round(APRES_S * frequence), gauche.length) - de;
  const trames = Math.min(entier, Math.floor(secondes * frequence));
  const coupe = entier > trames;
  // Un son comprimé peut dépasser la pleine échelle : il redescend, plutôt que de s'écraser.
  const gain = crete > 1 ? 1 / crete : 1;
  const [monte, eteint] = [de > 0 ? premier - de : 0, coupe ? Math.round(FONDU_S * frequence) : 0];

  const octets = new Uint8Array(trames * voies.length * 2);
  const v = vue(octets);
  for (let i = 0; i < trames; i++) {
    const fondu = gain * Math.min(monte > 0 ? i / monte : 1, eteint > 0 ? (trames - 1 - i) / eteint : 1, 1);
    for (const [c, l] of voies.entries()) {
      const x = Math.round((l[de + i] ?? 0) * fondu * 32_768);
      v.setInt16(2 * (i * voies.length + c), Math.min(Math.max(x, -32_768), 32_767), true);
    }
  }
  return { son: { frequence, canaux: voies.length === 2 ? 2 : 1, octets: versBase64(octets) }, coupe };
}

/** Le nom d'un fichier, sans son extension : il se lit sous le fût. */
export const nomDuSample = (fichier: string): string =>
  fichier
    .replace(/\.[^.]{1,5}$/, '')
    .trim()
    .slice(0, 80);

/** Combien de temps il dure, en ms. */
export function dureeDuSample(e: Echantillon): number {
  const octets = (e.octets.length / 4) * 3 - (e.octets.endsWith('==') ? 2 : e.octets.endsWith('=') ? 1 : 0);
  return (1000 * octets) / (2 * e.canaux * e.frequence);
}
