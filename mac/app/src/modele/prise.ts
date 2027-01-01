// TakoTakt Atelier : une prise du micro ou d'une machine, telle que le moteur la rend (messages 57244 et 57245), et le WAV
// qu'on en range. Le son n'y est pas touché : ses 24 bits vont au fichier comme ils sont venus.
import type { MsgEntreePrise, MsgEntreePriseSon } from '../gen/protocole.ts';

export interface PriseDEntree {
  readonly canaux: 1 | 2;
  readonly frequence: number;
  readonly trames: number;
  /** Ce qu'elle dure ; 0 : libre, elle ne tombe pas sur un compte de mesures. */
  readonly mesures: number;
  /** Celui du morceau quand elle a commencé. */
  readonly tempo: number;
  /** Où elle commence dans le morceau, en noires ; null : il ne jouait pas. */
  readonly noire: number | null;
  /** Sa crête, de 0 à 1. */
  readonly crete: number;
  /** Chaque côté, pour le dessiner et l'écouter. */
  readonly cotes: readonly Float32Array<ArrayBuffer>[];
  /** Le fichier entier, celui que `garder` range : il se pose comme n'importe quel fichier de son. */
  readonly wav: Uint8Array<ArrayBuffer>;
}

const OCTETS = 3;

/** Un WAV de 24 bits. Comptée en mesures, la prise dit ses temps et son tempo (« acid ») : rouverte, c'est une boucle. */
export function wavDe(
  son: Uint8Array,
  { canaux, frequence, mesures, tempo }: Pick<PriseDEntree, 'canaux' | 'frequence' | 'mesures' | 'tempo'>,
): Uint8Array<ArrayBuffer> {
  const acid = mesures > 0 ? 32 : 0;
  const bourre = son.length % 2;
  const o = new Uint8Array(44 + son.length + bourre + acid);
  const v = new DataView(o.buffer);
  const mot = (i: number, m: string): void => {
    for (let k = 0; k < 4; k++) o[i + k] = m.charCodeAt(k);
  };
  mot(0, 'RIFF');
  v.setUint32(4, o.length - 8, true);
  mot(8, 'WAVE');
  mot(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, canaux, true);
  v.setUint32(24, frequence, true);
  v.setUint32(28, frequence * canaux * OCTETS, true);
  v.setUint16(32, canaux * OCTETS, true);
  v.setUint16(34, 8 * OCTETS, true);
  mot(36, 'data');
  v.setUint32(40, son.length, true);
  o.set(son, 44);
  if (acid > 0) {
    const i = 44 + son.length + bourre;
    mot(i, 'acid');
    v.setUint32(i + 4, 24, true);
    v.setUint16(i + 14, 0x8000, true);
    v.setUint32(i + 20, 4 * mesures, true);
    v.setUint16(i + 24, 4, true);
    v.setUint16(i + 26, 4, true);
    v.setFloat32(i + 28, tempo, true);
  }
  return o;
}

/** Rassemble ce que le moteur envoie d'une prise : prendre() rend null tant qu'il en manque. */
export class PriseRassemblee {
  private dite: MsgEntreePrise | null = null;
  private son = new Uint8Array(0);
  private recus = 0;

  constructor(readonly jeton: number) {}

  prendre(m: MsgEntreePrise | MsgEntreePriseSon): PriseDEntree | null {
    if (m.jeton !== this.jeton) return null;
    if (m.type === 'entree_prise') {
      this.dite = m;
      this.son = new Uint8Array(m.trames * m.canaux * OCTETS);
      this.recus = 0;
      return null;
    }
    const d = this.dite;
    if (d === null || this.recus + m.octets.length > this.son.length) return null;
    this.son.set(m.octets, this.recus);
    this.recus += m.octets.length;
    if (this.recus < this.son.length) return null;

    const canaux = d.canaux === 1 ? 1 : 2;
    const cotes = Array.from({ length: canaux }, () => new Float32Array(d.trames));
    for (const [c, cote] of cotes.entries())
      for (let i = 0; i < d.trames; i++) {
        const k = (i * canaux + c) * OCTETS;
        // Le signe est dans l'octet de poids fort : on le pousse en haut des 32 bits, et on le redescend.
        const x = (((this.son[k + 2] ?? 0) << 24) | ((this.son[k + 1] ?? 0) << 16) | ((this.son[k] ?? 0) << 8)) >> 8;
        cote[i] = x / 0x80_0000;
      }
    const quoi = { canaux, frequence: d.frequence, mesures: d.mesures, tempo: d.tempo } as const;
    this.dite = null;
    return {
      ...quoi,
      trames: d.trames,
      noire: d.noire < 0 ? null : d.noire,
      crete: d.crete,
      cotes,
      wav: wavDe(this.son, quoi),
    };
  }
}
