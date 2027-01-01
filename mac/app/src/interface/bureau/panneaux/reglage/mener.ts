// La souris sur un réglage, de sa ligne ou de son dessin : le même geste. Il part de la photo du réglage prise à l'appui,
// avance du chemin de la souris, et s'écrit sous un seul numéro : un seul « défaire ». Au bout de sa course, le réglage
// attend la souris (../../../bras/sound/course.ts).
import {
  CHOIX_PAR_TRAVERSEE,
  glisser,
  PAR_TRAVERSEE,
  placeDe,
  saisir,
  suivante,
  type Prise,
} from '../../../bras/sound/course';
import { freiner } from '../../../bras/sound/frein';
import { atelier } from '../../../etat/atelier.svelte';
import type { Operation } from '../../../../modele';
import { bureau } from '../../etat.svelte';
import { nomme, remise, type Groupe, type Montre } from './groupe';

/** En unités : la course entière d'un nombre, et un choix de plus, sur sa ligne. */
export const COURSE = 90;
const CRAN = 14;
/** Sur son dessin, on cherche : le même chemin mène moins loin. */
export const SUR_LE_DESSIN = 0.6;

interface Mene {
  readonly numero: number;
  readonly g: Groupe;
  readonly depart: Montre;
  prise: Prise;
  /** Le chemin déjà compté. */
  fait: number;
}
/** Une souris ne mène qu'un réglage à la fois. */
let mene: Mene | null = null;

/** Ce qu'il faut au groupe avant qu'on y écrive, puis ce réglage tel qu'il est. */
function preparer(g: Groupe, id: string, numero: number): Montre | null {
  const o = g.avant?.(atelier.projet) ?? null;
  if (o !== null) atelier.faire(o, numero);
  const m = nomme(g, atelier.projet, id);
  return m === null || m.vain ? null : m;
}
function faire(g: Groupe, o: Operation | null, numero: number): void {
  if (o === null) return;
  atelier.faire(o, numero);
  g.apres?.();
}

/** Le geste « numero » a fait « d » unités depuis qu'il tire ce réglage : le premier appel le saisit, et le choisit. */
export function tirer(g: Groupe, id: string, d: number, numero: number): void {
  if (mene?.numero !== numero) {
    const depart = preparer(g, id, numero);
    if (depart === null) return;
    bureau.croix = id;
    mene = { numero, g, depart, prise: saisir(depart.place), fait: 0 };
  }
  const { depart } = mene;
  const parUnite =
    depart.choix === null ? 1 / (depart.auPas ?? COURSE) / PAR_TRAVERSEE : 1 / CRAN / CHOIX_PAR_TRAVERSEE;
  mene.prise = glisser(depart, mene.prise, (d - mene.fait) * parUnite);
  mene.fait = d;
  const place = placeDe(depart, mene.prise);
  const ecrire = (): void => faire(g, nomme(g, atelier.projet, depart.id)?.ecrire(place, depart) ?? null, numero);
  if (depart.lourd === true) freiner(ecrire);
  else ecrire();
}
/** Un clic : le choisir ; déjà pris, un choix passe au suivant. */
export function cliquer(g: Groupe, id: string, numero: number): void {
  if (bureau.croix !== id) return void (bureau.croix = id);
  const m = nomme(g, atelier.projet, id);
  if (m !== null && !m.vain && m.choix !== null) faire(g, m.ecrire(suivante(m, m.place)), numero);
}
/** Un double clic : il se repose. */
export function remettre(g: Groupe, id: string, numero: number): void {
  bureau.croix = id;
  const m = preparer(g, id, numero);
  if (m !== null) faire(g, remise(g, atelier.projet, m), numero);
}
