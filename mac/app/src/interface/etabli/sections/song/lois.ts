// SONG, sans écran (S442) : ce qu'une pochette dit d'un morceau, l'ordre de l'étagère, le disque sous le doigt, une lettre
// posée dans un nom, le tempo qu'on tape. Des fonctions pures.
import { reglage } from '../../../../gen/registre';
import { auMorceau, lesPistes, valeurDe, type Projet } from '../../../../modele';
import { ETABLI_SONG as T } from '../../../textes/etabli-song';
import { court } from '../../lettres';

const borne = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);

// --- Un disque -----------------------------------------------------------------------------------------------------

/** Ce que « disques.js » dessine d'un morceau. */
export interface Pochette {
  readonly nom: string;
  readonly tempo: number;
  readonly ton: string;
  readonly minutes: number;
}
/** Un morceau de l'étagère. « chemin » : son fichier ; null : le morceau ouvert, qui n'en a pas encore. */
export interface Disque extends Pochette {
  readonly chemin: string | null;
  /** Il est dans le dossier que les appareils partagent (S651) : ce qu'on lui fait, le Mac le voit. */
  readonly partage: boolean;
}
/** Le nom tel qu'il tient sur une pochette ; un signe que les lettres des dessins n'ont pas s'en va. */
export const nomDuDisque = (nom: string, large = 17): string =>
  court(nom, large)
    .replace(/[^A-Z0-9 #+./-]/g, '')
    .trim() || '-';

/** Deux morceaux du même nom, un de chaque côté : chacun dit où il est, devant, où rien ne se coupe. */
export function direLesquels<D extends Disque>(liste: readonly D[]): readonly D[] {
  const deChaque = (partage: boolean): Set<string> =>
    new Set(liste.filter((d) => d.partage === partage).map((d) => d.nom));
  const [ici, la] = [deChaque(false), deChaque(true)];
  return liste.map((d) => {
    if (!ici.has(d.nom) || !la.has(d.nom)) return d;
    const ou = d.partage ? T.partout : T.ici;
    return { ...d, nom: ou + nomDuDisque(d.nom, 17 - ou.length) };
  });
}

/** Ce que sa pochette dit de ce morceau, son nom à part. */
export function pochetteDe(p: Projet): Omit<Pochette, 'nom'> {
  const v = (id: 'morceau.tempo' | 'morceau.tonique' | 'morceau.mode' | 'morceau.nb_scenes'): number =>
    valeurDe(p, auMorceau(id));
  const tempo = v('morceau.tempo');
  const mesures = Array.from({ length: v('morceau.nb_scenes') }, (_, k) => valeurDe(p, auMorceau('scene.cycle', k)));
  const temps = 4 * mesures.reduce((a, x) => a + x, 0);
  return {
    tempo: Math.round(tempo),
    ton: `${reglage('morceau.tonique').choix[v('morceau.tonique')] ?? ''} ${T.modes[v('morceau.mode')] ?? ''}`,
    minutes: Math.max(1, Math.round(temps / tempo)),
  };
}
/** Avant de l'avoir lu, ou s'il ne se lit pas. */
export const INCONNUE: Omit<Pochette, 'nom'> = { tempo: 120, ton: '-', minutes: 3 };

/** Un export de ce morceau prend la console de la DS : dans une coque, la musique s'arrête le temps qu'il se fasse. */
export const prendLaConsole = (p: Projet): boolean =>
  lesPistes(p).some(({ tranche }) => valeurDe(p, { tranche, rang: 0, id: 'piste.cote' }) === 0);

// --- L'étagère -----------------------------------------------------------------------------------------------------

/** RECENT, NAME, TEMPO : l'ordre que fait le dessin, d'après la liste du plus récent au plus ancien. */
export function ranger<D extends Pochette>(liste: readonly D[], tri: number): readonly D[] {
  if (tri === 1) return [...liste].sort((a, b) => (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0));
  if (tri === 2) return [...liste].sort((a, b) => a.tempo - b.tempo);
  return liste;
}
/** Ce que l'étagère tient à la fois. */
export const TIENT = 15;
/** Le premier disque qu'elle montre, pour que celui de rang « i » y soit, au milieu si possible. */
export const debutDeLEtagere = (i: number, combien: number): number =>
  borne(i - Math.floor(TIENT / 2), 0, Math.max(combien - TIENT, 0));

/** Le disque dont la tranche est la plus proche de ce point de la dalle, à droite de la pochette choisie (« i ») ; null :
 * ce n'est pas l'étagère, ou il n'y a rien à droite. Les largeurs sont celles de « disques.js ». */
export function disqueSous(liste: readonly Pochette[], i: number, x: number, y: number): number | null {
  if (y < 18 || y > 49 || i >= liste.length - 1) return null;
  const epais = (m: Pochette): number => borne(m.minutes - 2, 1, 5) + 2;
  let bord = 128 - liste.slice(i + 1).reduce((a, m) => a + epais(m), 0);
  // Sur la pochette et son disque, la molette SONG garde la main.
  if (x < Math.max(bord - 4, 64)) return null;
  let proche = i + 1;
  for (const [k, m] of liste.entries()) {
    if (k <= i) continue;
    if (x >= bord - 1) proche = k;
    bord += epais(m);
  }
  return proche;
}

// --- Le nom -------------------------------------------------------------------------------------------------------

/** Ce que la plume écrit d'un nom, au plus. */
export const PLACES = 12;
const A_PLUME = /[A-Za-z0-9 ]/;
/** Le même nom, un signe par place, comme la plume sait l'écrire : « é » s'y lit « e », le reste laisse un blanc. */
export const enPlume = (nom: string): string =>
  [...nom.normalize('NFC')]
    .slice(0, PLACES)
    .map((c) => {
      const [nu = ' '] = c.normalize('NFD');
      return A_PLUME.test(nu) ? nu : ' ';
    })
    .join('');
/** Pose ce signe à cette place (comptée de 1) ; le reste du nom ne bouge pas, au-delà de la douzième place non plus. */
export function poserUnSigne(nom: string, place: number, signe: string): string {
  const signes = [...nom.normalize('NFC')];
  while (signes.length < place) signes.push(' ');
  signes[place - 1] = signe;
  return signes.join('').trimEnd();
}
/** Écrit-on en petites lettres à cette place ? Comme la lettre qui y est, sinon comme celle d'avant. */
export function enPetit(nom: string, place: number): boolean {
  const avant = [...enPlume(nom)].slice(0, place).reverse();
  const lettre = avant.find((c) => /[A-Za-z]/.test(c));
  return lettre !== undefined && lettre === lettre.toLowerCase();
}
/** La place sous ce point de la dalle ; null : ce n'est pas la ligne du nom. */
export function placeSous(x: number, y: number): number | null {
  if (y < 35 || y > 56) return null;
  return borne(Math.round((x - 9) / 10) + 1, 1, PLACES);
}

// --- Le tempo qu'on tape ----------------------------------------------------------------------------------------------

/** Au-delà de ce silence, on recommence à compter, en secondes. */
const OUBLI = 2.5;
/** Un coup de plus, à l'instant « t » en secondes : les coups qui comptent, et le tempo qu'ils font (null : un seul). */
export function taper(
  coups: readonly number[],
  t: number,
): { readonly coups: readonly number[]; readonly tempo: number | null } {
  const l = [...coups.filter((x) => t - x < OUBLI), t];
  const [premier = t] = l;
  const { min, max } = reglage('morceau.tempo');
  return {
    coups: l,
    tempo: l.length < 2 ? null : borne(Math.round((60 * (l.length - 1)) / (t - premier)), min, max),
  };
}
