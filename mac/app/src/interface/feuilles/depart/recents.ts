// Ce que le départ sait des derniers morceaux, sans écran : les lire sans changer leur ordre, dire quand, et les
// reconnaître d'un coup d'œil. Des fonctions pures, le pont est donné.
//
// Le pont n'a qu'une façon de lire un projet, « rouvrir », qui le remonte aussi en tête des récents : on les lit donc
// du plus ancien au plus récent, un à un, ce qui rend l'ordre d'avant une fois tout lu. Un récent ne dit pas non plus
// quand il a été modifié : « modifie » n'est montré que si le pont le donne un jour (le LISEZMOI).
import { ErreurProjet, lireProjet, type Projet } from '../../../modele';
import type { Pont, Recent } from '../../../pont/api';
import { nomDeLAccord } from '../../etat/accords';
import { jour, tempo, tonalite } from '../../etat/vues';
import { miniatureDe } from '../../fenetre/boucle';
import { DEPART as T } from '../../textes/depart';

/** Combien on en montre. */
export const COMBIEN = 6;
/** Le pont d'aujourd'hui ne dit pas la date ; s'il la dit, elle se montre. */
export type RecentDate = Recent & { readonly modifie?: number };

export interface Morceau {
  readonly chemin: string;
  readonly nom: string;
  /** « 124,0 BPM · B majeur » ; « … » tant qu'on ne l'a pas lu, « illisible » s'il ne se lit pas. */
  readonly detail: string;
  /** « aujourd'hui », « 20 déc. », ou rien. */
  readonly quand: string;
  /** Sa miniature, seize pads ; null : pas encore lu, ou illisible. */
  readonly vignette: readonly (string | null)[] | null;
}

const JOUR = 86_400_000;
const debutDuJour = (ms: number): number => new Date(ms).setHours(0, 0, 0, 0);

/** « aujourd'hui », « hier », sinon « 20 déc. » (avec l'année si elle n'est pas celle-ci). */
export function quand(ms: number | undefined, maintenant = Date.now()): string {
  if (ms === undefined) return '';
  const ecart = Math.round((debutDuJour(maintenant) - debutDuJour(ms)) / JOUR);
  if (ecart === 0) return T.aujourdhui;
  if (ecart === 1) return T.hier;
  return jour(ms, maintenant);
}

/** Ceux qu'on montre : présents, sauf celui qui est ouvert. */
export function montres(tous: readonly RecentDate[], ouvert: string | null): RecentDate[] {
  return tous.filter((r) => r.present && r.chemin !== ouvert).slice(0, COMBIEN);
}

/**
 * Les chemins à lire, dans l'ordre : le début de la liste (les absents mis de côté) jusqu'au dernier qu'on montre, le
 * plus ancien d'abord. Lire remonte chacun en tête : à la fin, l'ordre est celui d'avant.
 */
export function aLire(tous: readonly RecentDate[], ouvert: string | null): string[] {
  const vus = montres(tous, ouvert);
  const dernier = vus.at(-1);
  if (dernier === undefined) return [];
  const rang = tous.indexOf(dernier);
  return tous
    .slice(0, rang + 1)
    .filter((r) => r.present)
    .map((r) => r.chemin)
    .reverse();
}

const TEINTES = ['rose', 'bleu', 'vert', 'violet', 'cyan'] as const;

/** FNV-1a. */
function hachage(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** La permutation de 0 à 4 que désigne ce nombre (une parmi 120). */
export function permutation(n: number): number[] {
  const restes = [0, 1, 2, 3, 4];
  const ordre: number[] = [];
  let k = n % 120;
  for (let base = 24, i = 4; i >= 0; i--) {
    const q = Math.floor(k / base);
    ordre.push(...restes.splice(q, 1));
    k %= base;
    base = i > 0 ? base / i : 1;
  }
  return ordre;
}

/**
 * Seize pads pour reconnaître un morceau (vignette() des maquettes) : le dessin de la planche, dont l'ordre des
 * couleurs est tiré de ce que joue le morceau. La même musique a toujours la même ; une autre en a presque toujours
 * une autre. null : un pad éteint.
 */
export function vignetteDe(p: Projet): (string | null)[] {
  const musique = [
    ...p.morceau.accords.map(nomDeLAccord),
    ...[0, 1, 2, 3, 4].map((t) =>
      miniatureDe(p, t)
        .notes.map((n) => `${n.pas}.${n.rangee}`)
        .join(' '),
    ),
  ].join('|');
  const ordre = permutation(hachage(musique));
  return Array.from({ length: 16 }, (_, i) => {
    const [r, k] = [Math.floor(i / 4), i % 4];
    const v = ((ordre[(r + k) % 5] ?? 0) * 7 + r * 3 + k * 5) % 11;
    return v < 6 ? (TEINTES[ordre[(r * 2 + k) % 5] ?? 0] ?? 'rose') : null;
  });
}

/** Ce qu'on dit d'un morceau avant de l'avoir lu. */
export function enAttente(r: RecentDate, maintenant = Date.now()): Morceau {
  return { chemin: r.chemin, nom: r.nom, detail: T.enLecture, quand: quand(r.modifie, maintenant), vignette: null };
}

/** Ce qu'on dit d'un morceau dont on a le texte ; null : il n'a pas pu être lu. */
export function decrire(r: RecentDate, texte: string | null, maintenant = Date.now()): Morceau {
  const vide = { ...enAttente(r, maintenant), detail: T.illisible };
  if (texte === null) return vide;
  try {
    const p = lireProjet(texte);
    return { ...vide, detail: T.tempoEtTon(tempo(p), tonalite(p)), vignette: vignetteDe(p) };
  } catch (e) {
    if (!(e instanceof ErreurProjet)) throw e;
    console.warn(`${r.nom} : ${e.message}`);
    return vide;
  }
}

/**
 * Les derniers morceaux, et leur lecture : « suite » reçoit la liste à montrer à chaque nouvelle. On lit tout,
 * jusqu'au bout, même si l'écran s'en va : c'est ce qui rend l'ordre. La promesse finie, l'ordre est rendu.
 */
export async function lireLesRecents(
  fichiers: Pick<Pont['fichiers'], 'recents' | 'rouvrir'>,
  ouvert: string | null,
  suite: (morceaux: readonly Morceau[]) => void,
): Promise<void> {
  const tous: readonly RecentDate[] = await fichiers.recents();
  const vus = montres(tous, ouvert);
  let liste = vus.map((r) => enAttente(r));
  suite(liste);
  for (const chemin of aLire(tous, ouvert)) {
    const lu = await fichiers.rouvrir(chemin);
    const i = vus.findIndex((r) => r.chemin === chemin);
    const r = vus[i];
    if (r === undefined) continue;
    liste = liste.map((m, k) => (k === i ? decrire(r, lu.ok ? lu.texte : null) : m));
    suite(liste);
  }
}
