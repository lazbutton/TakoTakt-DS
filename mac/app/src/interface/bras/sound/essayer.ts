// Un doigt dans la liste des sons, ou dans le ciel : il passe d'un son à l'autre et chacun s'entend, sans rien écrire ; le
// dernier est pris quand il se lève. Sorti de la liste, ou repris par le système, le son d'avant revient. Un toucher court
// prend, et ne s'entend qu'une fois. La loi est celle du ciel de l'établi (etapes/pick/choisir.ts).
import type { Entree } from '../../ecrans/sonotheque/catalogue';
import { atelier } from '../../etat/atelier.svelte';
import { avant } from '../../etabli/sections/sound/garde.svelte';
import { prendre } from './prendre';

/** Un doigt qui reste ce temps-là sur un son l'entend avant de le prendre, en ms. */
const TENIR = 160;
let vise: Entree | null = null;
let entendu = false;
let attente: ReturnType<typeof setTimeout> | undefined;
let tenu = false;
/** Le bras où le doigt s'est posé. */
let tranche = 0;

/** Le doigt est sur ce son ; null : entre deux, on garde le dernier ; « dehors » : il n'en vise plus aucun. */
export function viser(e: Entree | null, debut: boolean, dehors = false): void {
  if (debut) {
    lacher(true);
    tenu = true;
    tranche = atelier.piste;
    vise = e;
    if (e !== null) attente = setTimeout(() => entendre(e), TENIR);
    return;
  }
  if (!tenu) return;
  if (dehors) {
    clearTimeout(attente);
    vise = null;
    if (entendu) avant.rendre();
    entendu = false;
    return;
  }
  if (e === null || e === vise) return;
  clearTimeout(attente);
  vise = e;
  entendre(e);
}
function entendre(e: Entree): void {
  entendu = true;
  void avant.essayer(e);
}
/** « annule » : le système a repris le doigt. */
export function lacher(annule: boolean): void {
  if (!tenu) return;
  clearTimeout(attente);
  const e = vise;
  [tenu, vise] = [false, null];
  if (!annule && e !== null) void prendre(e, tranche);
  else if (entendu) avant.rendre();
  entendu = false;
}
/** Le son sous le doigt, tant qu'il y est. */
export const sousLeDoigt = (): Entree | null => (tenu ? vise : null);
