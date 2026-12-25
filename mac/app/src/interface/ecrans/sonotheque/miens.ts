// « Mes sons » : ce que « Garder » range. Ils sont à l'app, pas au projet : dans son stockage (le dossier de
// données d'Electron), au format d'un son (contracts/SON.md). Ce qui ne se relit pas reste tel quel, sans se
// montrer : une version plus récente de l'app pourra le lire.
import { ecrireFichierSon, lireFichierSon, type FichierSon } from '../../../modele';

export const CLE = 'mes-sons';

export interface Mien {
  readonly id: string;
  readonly son: FichierSon;
}

/** Ce qu'il faut d'un stockage : localStorage, ou celui d'un essai. */
export interface Rangement {
  getItem(cle: string): string | null;
  setItem(cle: string, valeur: string): void;
}

/** localStorage, ou un stockage en mémoire : un essai sans fenêtre n'en a pas. */
export function stockage(): Rangement {
  if (typeof localStorage !== 'undefined') return localStorage;
  const memoire = new Map<string, string>();
  return { getItem: (c) => memoire.get(c) ?? null, setItem: (c, v) => void memoire.set(c, v) };
}

interface Brut {
  readonly id: string;
  readonly fichier: string;
}

const estBrut = (v: unknown): v is Brut =>
  typeof v === 'object' && v !== null && 'id' in v && typeof v.id === 'string' && 'fichier' in v
    ? typeof v.fichier === 'string'
    : false;

function bruts(r: Rangement): Brut[] {
  try {
    const v: unknown = JSON.parse(r.getItem(CLE) ?? '[]');
    return Array.isArray(v) ? v.filter(estBrut) : [];
  } catch {
    return [];
  }
}

export function lireMiens(r: Rangement): Mien[] {
  return bruts(r).flatMap((b) => {
    try {
      return [{ id: b.id, son: lireFichierSon(b.fichier) }];
    } catch (e) {
      console.warn(`${b.id} : ${String(e)}`);
      return [];
    }
  });
}

/**
 * Ce nom, ou le premier de ses numéros que personne ne porte, à la casse près : « Reese » donne « Reese 2 ». Un numéro
 * ne compte comme tel que si le nom sans lui est pris ; un nom qui finit par un chiffre (« Brume, variation 3 ») se
 * numérote entre parenthèses, pour ne pas se changer en un autre.
 */
export function nomLibre(nom: string, pris: readonly string[]): string {
  const la = new Set(pris.map((n) => n.toLocaleLowerCase('en')));
  const estPris = (n: string): boolean => la.has(n.toLocaleLowerCase('en'));
  if (!estPris(nom)) return nom;
  const sans = nom.replace(/ (\d+|\(\d+\))$/, '');
  const base = estPris(sans) ? sans : nom;
  for (let k = 2; ; k++) {
    const essai = /\d$/.test(base) ? `${base} (${k})` : `${base} ${k}`;
    if (!estPris(essai)) return essai;
  }
}

/** Le nom de fichier d'un son : « chœur 2 » donne « choeur_2 ». */
export function identifiantDe(nom: string, pris: ReadonlySet<string>): string {
  const slug =
    nom
      .toLowerCase()
      .replaceAll('œ', 'oe')
      .replaceAll('æ', 'ae')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'son';
  for (let k = 1; ; k++) {
    const id = `miens/${slug}${k === 1 ? '' : `_${k}`}`;
    if (!pris.has(id)) return id;
  }
}

/** Range un son. Lève si le stockage est plein : rien n'est alors changé. */
export function ajouter(r: Rangement, son: FichierSon): Mien {
  const l = bruts(r);
  const id = identifiantDe(son.nom, new Set(l.map((b) => b.id)));
  r.setItem(CLE, JSON.stringify([...l, { id, fichier: ecrireFichierSon(son) }]));
  return { id, son };
}

export function retirer(r: Rangement, id: string): void {
  r.setItem(CLE, JSON.stringify(bruts(r).filter((b) => b.id !== id)));
}
