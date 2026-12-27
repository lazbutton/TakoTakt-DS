// Une prise WebSocket, du côté qui sert (RFC 6455) : juste ce que demande l'écran de l'iPad (aquarium.ts). Des textes d'un
// seul tenant, dans les deux sens ; tout le reste raccroche.
import { createHash } from 'node:crypto';

const SEL = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
/** Ce que le serveur répond à la clé de qui appelle. */
export const accord = (cle: string): string =>
  createHash('sha1')
    .update(cle + SEL)
    .digest('base64');

const CODES = { texte: 1, adieu: 8, ping: 9, pong: 10 } as const;
type Code = keyof typeof CODES;

/** Un message du serveur, prêt à partir. */
export function trame(contenu: string | Uint8Array, code: Code = 'texte'): Buffer {
  const corps = typeof contenu === 'string' ? Buffer.from(contenu, 'utf8') : Buffer.from(contenu);
  const n = corps.length;
  const tete = Buffer.alloc(n < 126 ? 2 : n < 65536 ? 4 : 10);
  tete[0] = 0x80 | CODES[code];
  if (n < 126) tete[1] = n;
  else if (n < 65536) {
    tete[1] = 126;
    tete.writeUInt16BE(n, 2);
  } else {
    tete[1] = 127;
    tete.writeUInt32BE(n, 6);
  }
  return Buffer.concat([tete, corps]);
}

export interface Message {
  readonly code: 'texte' | 'adieu' | 'ping';
  readonly octets: Buffer;
}
/** L'iPad n'a que quelques mots à dire. */
const LONG = 4096;

/** Ce que dit celui qui a appelé, morceau par morceau. */
export class Oreille {
  private reste: Buffer = Buffer.alloc(0);

  /** Les messages entiers ; null : il ne parle pas comme il faut, on raccroche. */
  entendre(octets: Uint8Array): Message[] | null {
    this.reste = Buffer.concat([this.reste, octets]);
    const l: Message[] = [];
    for (;;) {
      const r = this.reste;
      if (r.length < 2) return l;
      const [a, b] = [r[0] ?? 0, r[1] ?? 0];
      const court = b & 0x7f;
      // D'un seul tenant, masqué comme le veut la règle, et court.
      if ((a & 0xf0) !== 0x80 || (b & 0x80) === 0 || court === 127) return null;
      const debut = court === 126 ? 4 : 2;
      if (r.length < debut + 4) return l;
      const n = court === 126 ? r.readUInt16BE(2) : court;
      if (n > LONG) return null;
      if (r.length < debut + 4 + n) return l;
      const masque = r.subarray(debut, debut + 4);
      const corps = Buffer.from(r.subarray(debut + 4, debut + 4 + n));
      for (let i = 0; i < n; i++) corps[i] = (corps[i] ?? 0) ^ (masque[i % 4] ?? 0);
      this.reste = r.subarray(debut + 4 + n);
      const code = a & 0x0f;
      if (code === CODES.pong) continue;
      if (code !== CODES.texte && code !== CODES.adieu && code !== CODES.ping) return null;
      l.push({ code: code === CODES.texte ? 'texte' : code === CODES.ping ? 'ping' : 'adieu', octets: corps });
    }
  }
}
