// Ce qu'on fait sur la carte. Chaque geste ne fait qu'un « défaire ». Ajouter, ranger, retirer une section s'écrit sans numéro
// de geste : avec un, le défaire rendrait le morceau sans dire au moteur où est passée la section qui joue.
import { NOMBRES } from '../../../../gen/registre';
import {
  auMorceau,
  caseDuBras,
  copierLaCase,
  faireJouer,
  faireTaire,
  lesSections,
  valeurDe,
  type Operation,
  type Projet,
} from '../../../../modele';
import { nouveauGeste } from '../../../composants/gestes';
import { atelier } from '../../../etat/atelier.svelte';
import { CARTE as T } from '../../../textes/compose-carte';
import { bureau } from '../../etat.svelte';
import { pincer } from '../../mouvement';
import type { Geste, LigneDeMenu, Point } from '../../souris';
import { court } from '../../traits';
import { compose, type Tire } from '../etat.svelte';
import { dit } from '../ligne/dit.svelte';
import { carte } from './etat.svelte';
import type { Juste } from './entendu';
import {
  allongerLaSection,
  couperJuste,
  couperLa,
  couperLaSection,
  deplacerLaSection,
  dupliquerVers,
  entreLesquelles,
  rangApres,
  retirerLaSection,
  suivreLeRang,
  type Colonne,
} from './loi';

const combien = (): number => valeurDe(atelier.projet, auMorceau('morceau.nb_scenes'));
const mesures = (k: number): number => valeurDe(atelier.projet, auMorceau('scene.cycle', k));
/** Il y a encore de la place pour une section. */
export const enReste = (): boolean => combien() < NOMBRES.scenes;

export function choisir(section: number, tranche?: number): void {
  const [avant, bras] = [compose.section, atelier.piste];
  compose.choisir(section, tranche);
  if (section !== avant) pincer(`section ${section}`);
  if (section !== avant || atelier.piste !== bras) pincer(`rang ${bureau.place}`);
}

/** Ce qui ne joue plus comme avant se dit au bout de la ligne ; d'ordinaire, rien. À la fin du geste : la ligne ne parle que de
 * la section qu'on montre, et s'efface quand on en change. */
function direCeQuiChange({ changent }: Juste): void {
  const noms = lesSections(atelier.projet).flatMap((s) => (changent.includes(s.rang) ? [court(s.nom, 12)] : []));
  dit.dire(noms.length === 0 ? null : T.change(noms));
}
function poser(j: Juste, montrer: () => unknown = () => undefined, geste?: number): void {
  atelier.faire(j.operation, geste);
  montrer();
  direCeQuiChange(j);
}

/** Sa copie vient juste après elle, ou à cette place ; on la montre : c'est elle qu'on va retoucher. */
export function dupliquer(k = compose.section, rang = k + 1): void {
  const j = dupliquerVers(atelier.projet, k, rang);
  if (j === null) return;
  poser(j, () => compose.choisir(rang));
  pincer(`section ${rang}`, 1.4);
}
export function ranger(de: number, vers: number): void {
  if (de === vers) return;
  const montree = suivreLeRang(compose.section, de, vers);
  poser(deplacerLaSection(atelier.projet, de, vers), () => compose.montrer(montree));
  pincer(`section ${vers}`);
}
export function retirer(k: number): void {
  if (combien() < 2) return;
  const montree = compose.section;
  poser(retirerLaSection(atelier.projet, k), () => k < montree && compose.montrer(montree - 1));
}
function couper(k: number, garde: number): void {
  const j = couperLaSection(atelier.projet, k, garde);
  if (j === null) return;
  const montree = compose.section;
  poser(j, () => k < montree && compose.montrer(montree + 1));
  pincer(`section ${k + 1}`, 1.4);
}
/** Le bord qu'on tire, et le morceau d'avant : c'est à lui que se compare chaque mesure de plus ou de moins. */
let enRoute: { readonly geste: number; readonly depuis: Projet } | null = null;
export function allonger(k: number, n: number, geste?: number): void {
  if (n === mesures(k) || n < 1 || n > 64) return;
  const p = atelier.projet;
  if (geste === undefined) enRoute = null;
  else if (enRoute?.geste !== geste) enRoute = { geste, depuis: p };
  poser(allongerLaSection(p, k, n, enRoute?.depuis), undefined, geste);
  pincer(`section ${k}`, 0.7);
}
export const quoi = (k: number): string => `section ${k}`;
export function nommer(k: number): void {
  const nom = lesSections(atelier.projet)[k]?.nom ?? '';
  // Son rang a pu changer pendant qu'on écrit (un contrôleur) : la saisie se pose alors sur celle qui l'a pris, et se défait.
  bureau.nommer(quoi(k), nom, (x) => {
    if (k < combien()) atelier.faire({ op: 'nommer', cible: { quoi: 'scene', rang: k }, nom: x });
  });
}

const faire = (o: Operation | null, geste?: number): boolean => {
  if (o === null) return false;
  atelier.faire(o, geste);
  return true;
};
export function copier(tranche: number, de: number, vers: number): void {
  if (faire(copierLaCase(atelier.projet, tranche, de, vers), nouveauGeste())) compose.choisir(vers, tranche);
}

// --- Le clic droit ----------------------------------------------------------------------------------------------------

/** « g » : où l'on a cliqué ; sans lui, on coupe au milieu. */
function deLaSection(k: number, c: Colonne, g?: Geste): LigneDeMenu[] {
  const n = mesures(k);
  const la = couperLa(n, g === undefined ? 0.5 : (g.x - c.x) / c.w, c.w / n);
  const garde = la === null || !enReste() ? null : couperJuste(atelier.projet, k, la);
  const l: LigneDeMenu[] = [];
  if (enReste()) l.push({ mot: T.menu.dupliquer, touche: 'CMD D', faire: () => dupliquer(k) });
  l.push({ mot: T.menu.renommer, faire: () => nommer(k) });
  if (garde !== null) l.push({ mot: T.menu.couper(garde + 1), faire: () => couper(k, garde) });
  if (n % 2 === 0) l.push({ mot: T.menu.moitie, faire: () => allonger(k, n / 2) });
  if (n <= 32) l.push({ mot: T.menu.double, faire: () => allonger(k, n * 2) });
  const { arranger } = carte;
  if (arranger !== null) l.push({ mot: T.arranger, faire: () => arranger(k) });
  if (combien() > 1) l.push({ mot: T.menu.retirer, faire: () => retirer(k) });
  return l;
}
export const menuDeLaSection = (k: number, c: Colonne) => (g?: Geste) => deLaSection(k, c, g);
export const menuDeLaCase = (k: number, tranche: number, c: Colonne) => (g?: Geste) => {
  const p = atelier.projet;
  const joue = caseDuBras(p, k, tranche)?.joue === true;
  const o = joue ? faireTaire(p, k, tranche) : faireJouer(p, k, tranche);
  const mot = joue ? T.menu.taire : T.menu.jouer;
  return [...(o === null ? [] : [{ mot, faire: () => void faire(o) }]), ...deLaSection(k, c, g)];
};

// --- Ce qu'on tire ----------------------------------------------------------------------------------------------------

/** Un nom qu'on range, ou qu'on copie en tenant ⌥ ; une case qu'on copie. */
export interface EnMain extends Point {
  readonly sorte: 'section' | 'case';
  readonly de: number;
  readonly tranche: number;
  readonly alt: boolean;
  /** D'une section : entre lesquelles ; d'une case : la section visée, −1 hors de la carte. */
  readonly la: number;
}
class Main {
  tient = $state.raw<EnMain | null>(null);
  private tire: Tire | null = null;

  mener(m: EnMain): void {
    // Échap, en route : on ne le reprend pas avant un autre appui.
    if (this.tire !== null && compose.tire !== this.tire) {
      if (this.tient !== null) this.tient = null;
      return;
    }
    // Une autre pièce tire déjà quelque chose : ce n'est pas à nous.
    if (this.tire === null && compose.tire !== null) return;
    this.tient = m;
    if (this.tire !== null) return;
    this.tire = { sorte: m.sorte, dessiner: () => undefined, lacher: () => undefined };
    compose.tire = this.tire;
  }
  lacher(annule: boolean): void {
    const { tient: m, tire } = this;
    this.tient = null;
    this.tire = null;
    if (tire === null || compose.tire !== tire) return;
    compose.tire = null;
    if (annule || m === null) return;
    if (m.sorte === 'case') {
      if (m.la >= 0) copier(m.tranche, m.de, m.la);
    } else if (!m.alt) ranger(m.de, rangApres(m.de, m.la));
    // Lâchée sur elle-même, la copie vient juste après elle.
    else dupliquer(m.de, rangApres(m.de, m.la) === m.de ? m.de + 1 : m.la);
  }
}
export const main = new Main();
export const menerUnNom = (de: number, cols: readonly Colonne[], g: Geste): void =>
  main.mener({ sorte: 'section', de, tranche: -1, alt: g.alt, la: entreLesquelles(cols, g.x), x: g.x, y: g.y });
export const menerUneCase = (de: number, tranche: number, cols: readonly Colonne[], h: number, g: Geste): void => {
  const la = g.y < 0 || g.y > h ? -1 : cols.findIndex((c) => g.x >= c.x && g.x < c.x + c.l);
  main.mener({ sorte: 'case', de, tranche, alt: g.alt, la, x: g.x, y: g.y });
};
