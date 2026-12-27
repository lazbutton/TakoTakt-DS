// Les trois formes du paquet (outils/paquet.mjs), et leur archive lue octet par octet, sans l'outil qui l'a faite.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const DEPOT = resolve(import.meta.dirname, '../../../..');
export const PAQUET = join(DEPOT, 'mac/build/paquet');
export const NOM_APP = 'TakoTakt Atelier.app';
export const PUBLIER = join(PAQUET, 'publier/mac-arm64', NOM_APP);
export const ESSAI = join(PAQUET, 'essai/mac-arm64', NOM_APP);
export const GARDEE = join(PAQUET, 'gardee/mac-arm64', NOM_APP);
export const TEMOIN = 'essais-permis';
export const ARCHIVE = join('Contents', 'Resources', 'app.asar');
export const PROGRAMME = join('Contents', 'MacOS', 'TakoTakt Atelier');
/** Ce que macOS sait des apps de la machine : « -u » lui en fait oublier une, sans rien effacer. */
export const LSREGISTER =
  '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister';

export const sha256 = (o: Uint8Array | string): string => createHash('sha256').update(o).digest('hex');

export interface Entree {
  files?: Record<string, Entree>;
  size?: number;
  offset?: string;
  integrity?: { algorithm: string; hash: string; blockSize: number; blocks: string[] };
}

export interface Archive {
  /** L'en-tête, tel qu'il est écrit : c'est son empreinte que porte l'Info.plist. */
  texte: string;
  entete: Entree;
  /** Où commencent les fichiers. */
  debut: number;
  octets: Buffer;
  /** Chaque fichier, par son chemin : ce qu'il contient, et l'empreinte que l'en-tête en donne. */
  fichiers: Map<string, { octets: Buffer; empreinte: string }>;
}

/** Une archive asar : quatre entiers (4, la taille de l'en-tête, celle de son texte emballé, celle de son texte), l'en-tête
 * en JSON, puis les fichiers bout à bout. */
export function lireArchive(app: string): Archive {
  const octets = readFileSync(join(app, ARCHIVE));
  const texte = octets.subarray(16, 16 + octets.readUInt32LE(12)).toString('utf8');
  const debut = 8 + octets.readUInt32LE(4);
  const entete = JSON.parse(texte) as Entree;
  const fichiers: Archive['fichiers'] = new Map();
  const parcourir = (e: Entree, ou: string): void => {
    for (const [nom, x] of Object.entries(e.files ?? {})) {
      const chemin = ou === '' ? nom : `${ou}/${nom}`;
      if (x.files !== undefined) {
        parcourir(x, chemin);
        continue;
      }
      const de = debut + Number(x.offset);
      fichiers.set(chemin, { octets: octets.subarray(de, de + (x.size ?? 0)), empreinte: x.integrity?.hash ?? '' });
    }
  };
  parcourir(entete, '');
  return { texte, entete, debut, octets, fichiers };
}

/** L'archive récrite avec un autre en-tête ; les fichiers ne bougent pas. */
export function recrire(a: Archive, entete: Entree): Buffer {
  const json = Buffer.from(JSON.stringify(entete), 'utf8');
  const emballe = 4 + json.length + ((4 - (json.length % 4)) % 4);
  const tete = Buffer.alloc(12 + emballe);
  tete.writeUInt32LE(4, 0);
  tete.writeUInt32LE(emballe + 4, 4);
  tete.writeUInt32LE(emballe, 8);
  tete.writeUInt32LE(json.length, 12);
  json.copy(tete, 16);
  return Buffer.concat([tete, a.octets.subarray(a.debut)]);
}
