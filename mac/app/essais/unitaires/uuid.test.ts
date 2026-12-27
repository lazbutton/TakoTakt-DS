// L'UUID que le paquet donne au programme principal de l'app (outils/uuid.ts). Le vrai programme, une fois le paquet
// fait, est regardé par essais/paquet/forme.test.ts.
import { describe, expect, it } from 'vitest';

import { avecUuidDe } from '../../outils/uuid';

const LC_UUID = 0x1b;
const APP = 'com.takotakt.atelier';

/** Un programme de Mach-O 64 bits : son en-tête, ses commandes (leur numéro, leur contenu), puis du code. */
function programme(commandes: [number, Buffer][], magique = 0xfeedfacf): Buffer {
  const entete = Buffer.alloc(32);
  entete.writeUInt32LE(magique, 0);
  entete.writeUInt32LE(commandes.length, 16);
  const suite = commandes.map(([numero, contenu]) => {
    const tete = Buffer.alloc(8);
    tete.writeUInt32LE(numero, 0);
    tete.writeUInt32LE(8 + contenu.length, 4);
    return Buffer.concat([tete, contenu]);
  });
  return Buffer.concat([entete, ...suite, Buffer.from('le code du programme')]);
}

const ORIGINE = Buffer.from('4c4c44ea55553144a18bfb95772bc9d4', 'hex');
/** Une commande avant celle de l'UUID, une après : 32 + (8 + 24) + 8, l'UUID commence à 72. */
const EXEMPLE = programme([
  [0x19, Buffer.alloc(24, 7)],
  [LC_UUID, ORIGINE],
  [0x32, Buffer.alloc(16, 9)],
]);
const PLACE = 72;
const uuid = (p: Buffer): string => p.subarray(PLACE, PLACE + 16).toString('hex');

describe('l’UUID du programme principal', () => {
  it('change, et lui seul', () => {
    const neuf = avecUuidDe(APP, EXEMPLE);
    expect(uuid(EXEMPLE)).toBe(ORIGINE.toString('hex'));
    expect(uuid(neuf)).not.toBe(uuid(EXEMPLE));
    expect(neuf.length).toBe(EXEMPLE.length);
    expect(neuf.subarray(0, PLACE).equals(EXEMPLE.subarray(0, PLACE))).toBe(true);
    expect(neuf.subarray(PLACE + 16).equals(EXEMPLE.subarray(PLACE + 16))).toBe(true);
  });

  it('est le même à chaque fabrication, un autre pour une autre app ou un autre Electron', () => {
    const lui = uuid(avecUuidDe(APP, EXEMPLE));
    expect(uuid(avecUuidDe(APP, EXEMPLE))).toBe(lui);
    expect(uuid(avecUuidDe('com.exemple.autre', EXEMPLE))).not.toBe(lui);
    const autreElectron = Buffer.from(EXEMPLE);
    autreElectron.writeUInt8(0, PLACE);
    expect(uuid(avecUuidDe(APP, autreElectron))).not.toBe(lui);
  });

  it('est un UUID de la norme : version 8, sa variante', () => {
    expect(uuid(avecUuidDe(APP, EXEMPLE))).toMatch(/^[0-9a-f]{12}8[0-9a-f]{3}[89ab][0-9a-f]{15}$/);
  });

  it('se refuse à ce qu’il ne connaît pas, plutôt que d’abîmer un fichier', () => {
    expect(() => avecUuidDe(APP, programme([[0x19, Buffer.alloc(24)]]))).toThrow('n’en a pas');
    // Un programme universel (0xcafebabe, écrit à l'envers), un fichier trop court.
    expect(() => avecUuidDe(APP, programme([[LC_UUID, ORIGINE]], 0xbebafeca))).toThrow('une seule puce');
    expect(() => avecUuidDe(APP, Buffer.from('court'))).toThrow('une seule puce');
  });
});
