// D'un fichier de son à ce que joue un fût (S322) : le décoder, ôter le silence du début, garder quatre secondes, en 16 bits.
// WAV, MP3, AAC, FLAC et OGG par le décodeur de Chromium, hors de toute carte son ; l'AIFF, qu'il ne connaît pas, à la main.
// La page ne reçoit que des octets et un nom : jamais un chemin.
import { SAMPLE_FREQUENCES, SAMPLE_SECONDES_MAX, versBase64, type Echantillon } from '../../../modele';

/** Le plus gros fichier lu ; compressé, il en sort dix fois plus. */
export const SON_MAX = 64 * 1024 * 1024;
const COMPRESSE_MAX = 8 * 1024 * 1024;
/** Au-dessus, un sample pèserait le double au morceau, pour ce que personne n'entend. */
const FREQUENCE_MAX = 48_000;

export type RaisonDuRefus = 'lourd' | 'vide' | 'illisible' | 'muet';
export class SampleRefuse extends Error {
  override readonly name = 'SampleRefuse';
  constructor(readonly raison: RaisonDuRefus) {
    super(raison);
  }
}

export interface SampleTaille {
  readonly echantillon: Echantillon;
  /** Il durait plus de quatre secondes. */
  readonly coupe: boolean;
}

/** Un son décodé : ses canaux, de −1 à 1. */
export interface SonDecode {
  readonly frequence: number;
  readonly cotes: readonly Float32Array[];
}

/** Ses quatre lettres, à cette place. */
const mot = (v: DataView, ou: number): string =>
  ou + 4 <= v.byteLength ? String.fromCharCode(...[0, 1, 2, 3].map((i) => v.getUint8(ou + i))) : '';

/** Les morceaux d'un RIFF ou d'un IFF : où commence chacun, et sa taille. */
function* morceaux(v: DataView, petit: boolean): Generator<{ nom: string; ou: number; taille: number }> {
  let ou = 12;
  while (ou + 8 <= v.byteLength) {
    const taille = v.getUint32(ou + 4, petit);
    yield { nom: mot(v, ou), ou: ou + 8, taille: Math.min(taille, v.byteLength - ou - 8) };
    ou += 8 + taille + (taille & 1);
  }
}

/** La fréquence que dit le fichier lui-même : celle où le décoder sans y toucher. */
function frequenceDite(v: DataView): number {
  if (mot(v, 0) === 'RIFF' && mot(v, 8) === 'WAVE')
    for (const m of morceaux(v, true)) if (m.nom === 'fmt ' && m.taille >= 16) return v.getUint32(m.ou + 4, true);
  if (mot(v, 0) === 'fLaC' && v.byteLength > 22) return v.getUint32(18) >>> 12;
  return FREQUENCE_MAX;
}
const dansSaCourse = (f: number): number => Math.min(Math.max(f, SAMPLE_FREQUENCES.min), FREQUENCE_MAX);
const estCompresse = (v: DataView): boolean => mot(v, 0) !== 'RIFF' && mot(v, 0) !== 'FORM';

/** Un nombre sur dix octets, comme l'écrit l'AIFF. */
function etendu(v: DataView, ou: number): number {
  const exposant = v.getUint16(ou) & 0x7fff;
  return (v.getUint32(ou + 2) * 2 ** 32 + v.getUint32(ou + 6)) * 2 ** (exposant - 16_383 - 63);
}

/** Un AIFF ou un AIFF-C sans compression ; null : ce n'en est pas un, ou il est abîmé. */
export function lireAiff(octets: ArrayBuffer): SonDecode | null {
  const v = new DataView(octets);
  const genre = mot(v, 8);
  if (mot(v, 0) !== 'FORM' || (genre !== 'AIFF' && genre !== 'AIFC')) return null;
  let forme: { canaux: number; trames: number; bits: number; frequence: number; code: string } | null = null;
  let son: { ou: number; taille: number } | null = null;
  for (const m of morceaux(v, false)) {
    if (m.nom === 'COMM' && m.taille >= 18)
      forme = {
        canaux: v.getUint16(m.ou),
        trames: v.getUint32(m.ou + 2),
        bits: v.getUint16(m.ou + 6),
        frequence: etendu(v, m.ou + 8),
        code: genre === 'AIFC' && m.taille >= 22 ? mot(v, m.ou + 18) : 'NONE',
      };
    if (m.nom === 'SSND' && m.taille > 8) son = { ou: m.ou + 8 + v.getUint32(m.ou), taille: m.taille - 8 };
  }
  if (forme === null || son === null) return null;
  const { canaux, bits, frequence, code } = forme;
  const lire = {
    8: (ou: number) => v.getInt8(ou) / 2 ** 7,
    16: (ou: number) => v.getInt16(ou, code === 'sowt') / 2 ** 15,
    24: (ou: number) => ((v.getInt8(ou) << 16) | v.getUint16(ou + 1)) / 2 ** 23,
    32: (ou: number) => (code.toLowerCase() === 'fl32' ? v.getFloat32(ou) : v.getInt32(ou) / 2 ** 31),
  }[bits];
  const connu = ['NONE', 'twos', 'sowt', 'fl32', 'FL32'].includes(code) && (code !== 'sowt' || bits === 16);
  if (lire === undefined || !connu || canaux < 1 || canaux > 32) return null;
  if (!(frequence >= SAMPLE_FREQUENCES.min && frequence <= SAMPLE_FREQUENCES.max)) return null;
  const pas = (bits / 8) * canaux;
  const n = Math.min(forme.trames, Math.floor(Math.min(son.taille, v.byteLength - son.ou) / pas));
  if (n <= 0) return null;
  const { ou } = son;
  const cotes = Array.from({ length: Math.min(canaux, 2) }, (_, c) =>
    Float32Array.from({ length: n }, (_x, i) => lire(ou + i * pas + (c * bits) / 8)),
  );
  return { frequence, cotes };
}

/** Le même, à cette fréquence. */
async function ramener(s: SonDecode, frequence: number): Promise<SonDecode> {
  const n = s.cotes[0]?.length ?? 0;
  const ctx = new OfflineAudioContext(s.cotes.length, Math.ceil((n * frequence) / s.frequence), frequence);
  const tampon = ctx.createBuffer(s.cotes.length, n, s.frequence);
  s.cotes.forEach((c, i) => tampon.copyToChannel(Float32Array.from(c), i));
  const source = ctx.createBufferSource();
  source.buffer = tampon;
  source.connect(ctx.destination);
  source.start();
  return deTampon(await ctx.startRendering());
}
const deTampon = (b: AudioBuffer): SonDecode => ({
  frequence: b.sampleRate,
  cotes: Array.from({ length: Math.min(b.numberOfChannels, 2) }, (_, c) => b.getChannelData(c)),
});

async function decoder(octets: ArrayBuffer): Promise<SonDecode> {
  const v = new DataView(octets);
  if (mot(v, 0) === 'FORM') {
    const son = lireAiff(octets);
    if (son === null) throw new SampleRefuse('illisible');
    return son.frequence > FREQUENCE_MAX ? ramener(son, FREQUENCE_MAX) : son;
  }
  if (estCompresse(v) && octets.byteLength > COMPRESSE_MAX) throw new SampleRefuse('lourd');
  try {
    // Un contexte hors ligne n'ouvre aucune carte : il ne sert qu'à dire la fréquence où décoder.
    const ctx = new OfflineAudioContext(1, 1, dansSaCourse(frequenceDite(v)));
    return deTampon(await ctx.decodeAudioData(octets));
  } catch {
    throw new SampleRefuse('illisible');
  }
}

/** Le son sous ce niveau, par rapport à sa crête, est du silence : −50 dB au début, −66 à la fin. */
const SILENCE = { debut: 0.003, fin: 0.0005 };
/** Sa crête n'atteint pas ce niveau : on n'entendrait rien. */
const MUET = 1e-4;
/** Une milliseconde gardée avant l'attaque, cinq après la fin ; un fichier coupé sort en dix. */
const MARGES = { avant: 0.001, apres: 0.005, fondu: 0.01 };

/** Sans le silence du début ni celui de la fin, quatre secondes au plus, en 16 bits ; d'un seul canal si les deux disent la
 * même chose. */
export function tailler(son: SonDecode, nom: string): SampleTaille {
  const frequence = Math.round(son.frequence);
  const [g = new Float32Array(), d = g] = son.cotes;
  let crete = 0;
  let pareils = true;
  for (let i = 0; i < g.length; i++) {
    const [a, b] = [g[i] ?? 0, d[i] ?? 0];
    crete = Math.max(crete, Math.abs(a), Math.abs(b));
    pareils &&= Math.abs(a - b) < 2 ** -16;
  }
  if (g.length === 0) throw new SampleRefuse('vide');
  if (!(crete >= MUET)) throw new SampleRefuse('muet');
  const sonne = (i: number, seuil: number): boolean =>
    Math.max(Math.abs(g[i] ?? 0), Math.abs(d[i] ?? 0)) > seuil * crete;
  let debut = 0;
  while (debut < g.length && !sonne(debut, SILENCE.debut)) debut++;
  debut = Math.max(0, debut - Math.round(MARGES.avant * frequence));
  let fin = g.length;
  while (fin > debut + 1 && !sonne(fin - 1, SILENCE.fin)) fin--;
  fin = Math.min(g.length, fin + Math.round(MARGES.apres * frequence));
  const max = SAMPLE_SECONDES_MAX * frequence;
  const coupe = fin - debut > max;
  const n = Math.min(fin - debut, max);
  const canaux = pareils ? 1 : 2;
  const octets = new Uint8Array(2 * n * canaux);
  const vue = new DataView(octets.buffer);
  const gain = crete > 1 ? 1 / crete : 1;
  const fondu = coupe ? Math.round(MARGES.fondu * frequence) : 0;
  for (let i = 0; i < n; i++) {
    const k = gain * (fondu > 0 ? Math.min(1, (n - i) / fondu) : 1) * 32_768;
    for (let c = 0; c < canaux; c++) {
      const x = Math.round(((c === 0 ? g : d)[debut + i] ?? 0) * k);
      vue.setInt16(2 * (i * canaux + c), Math.min(Math.max(x, -32_768), 32_767), true);
    }
  }
  return { echantillon: { nom, frequence, canaux, octets: versBase64(octets) }, coupe };
}

/** Le nom qu'on lit : celui du fichier, sans son extension, sur une ligne. */
export const nomDuSample = (fichier: string): string =>
  fichier
    .replace(/\.[^.]{1,5}$/, '')
    .replaceAll(/\p{Cc}+/gu, ' ')
    .trim()
    .slice(0, 60) || 'Sample';

/** Le sample d'un fichier. Lève une SampleRefuse, et rien d'autre, s'il n'en fait pas un. */
export async function sampleDuFichier(nom: string, octets: ArrayBuffer): Promise<SampleTaille> {
  if (octets.byteLength === 0) throw new SampleRefuse('vide');
  if (octets.byteLength > SON_MAX) throw new SampleRefuse('lourd');
  return tailler(await decoder(octets), nomDuSample(nom));
}
