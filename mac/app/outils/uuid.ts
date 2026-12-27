// TakoTakt Atelier : l'UUID du programme principal (la commande LC_UUID d'un Mach-O), que outils/paquet.mjs lui donne.
//
// Celui d'Electron est le même dans toutes les apps faites avec la même version : l'Atelier avait celui de l'app Claude.
// macOS s'en sert pour tenir l'accès de chaque app au réseau local, et deux apps qui le partagent s'y mélangent (note
// technique TN3179 d'Apple). L'Atelier en a besoin pour la DS et pour l'iPad : il a donc le sien.
import { createHash } from 'node:crypto';

const MACHO_64 = 0xfeedfacf;
const LC_UUID = 0x1b;
/** L'en-tête d'un Mach-O 64 bits : le nombre de commandes y est à 16, elles commencent après lui. */
const ENTETE = 32;

/** Où commencent les seize octets de l'UUID, dans un programme pour une seule puce. */
function placeUuid(programme: Buffer): number {
  if (programme.length < ENTETE || programme.readUInt32LE(0) !== MACHO_64) {
    throw new Error('uuid : ce n’est pas un programme 64 bits pour une seule puce');
  }
  let ici = ENTETE;
  for (let reste = programme.readUInt32LE(16); reste > 0; reste--) {
    if (programme.readUInt32LE(ici) === LC_UUID) return ici + 8;
    ici += programme.readUInt32LE(ici + 4);
  }
  throw new Error('uuid : ce programme n’en a pas');
}

/** Le même programme, avec l'UUID de l'app nommée. Il se déduit de ce nom et de l'UUID d'origine : le même à chaque
 * fabrication, un autre quand Electron change. Rien d'autre ne bouge ; la signature se fait après. */
export function avecUuidDe(app: string, programme: Buffer): Buffer {
  const place = placeUuid(programme);
  const neuf = createHash('sha256')
    .update(app)
    .update(programme.subarray(place, place + 16))
    .digest()
    .subarray(0, 16);
  // La version 8 (un UUID fait à sa façon) et la variante de la norme (RFC 9562).
  neuf.writeUInt8((neuf.readUInt8(6) & 0x0f) | 0x80, 6);
  neuf.writeUInt8((neuf.readUInt8(8) & 0x3f) | 0x80, 8);
  const copie = Buffer.from(programme);
  neuf.copy(copie, place);
  return copie;
}
