// Un doigt dans la liste des sons, ou dans le ciel : il passe d'un son à l'autre et chacun s'entend, sans rien écrire ; le
// dernier est pris quand il se lève. Sorti de la liste, ou repris par le système, le son d'avant revient. Un toucher court
// prend, et ne s'entend qu'une fois. La loi est celle du ciel de l'établi (etapes/pick/choisir.ts).
import { aUnKit } from '../../../modele';
import type { Entree } from '../../ecrans/sonotheque/catalogue';
import { operationCharger } from '../../ecrans/sonotheque/charger';
import { atelier } from '../../etat/atelier.svelte';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { avant } from '../../etabli/sections/sound/garde.svelte';
import { idDe, prendre } from './prendre';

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
    if (entendu) rendre();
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
  void essayer(e);
}
/** Chaque son visé a son numéro : lu trop tard, quand un autre est venu, il ne fait rien. */
let tour = 0;
/** Le fait entendre sans rien écrire. Celui de l'établi (« avant.essayer ») ne sait pas qu'un bras peut changer de type
 * pendant que le son arrive : un kit ne prend que des kits, le modèle le refuse. */
async function essayer(e: Entree): Promise<void> {
  const [moi, ici, id] = [++tour, tranche, idDe(e)];
  const son = await sonotheque.fichier(id);
  const encore = (): boolean => moi === tour && atelier.piste === ici;
  if (son === null || !encore()) return;
  await atelier.enSourdine(ici, () => {
    const p = atelier.projet;
    if (!encore() || p.pistes[ici] === undefined || aUnKit(p, ici) !== (son.futs !== null)) return;
    atelier.essayer(operationCharger(p, ici, id, son).operation);
  });
  if (encore() && atelier.essai !== null) avant.entendre(ici, son.note);
}
function rendre(): void {
  tour++;
  avant.rendre();
}
/** « annule » : le système a repris le doigt. */
export function lacher(annule: boolean): void {
  if (!tenu) return;
  clearTimeout(attente);
  // Un son encore en route n'arrive plus : le doigt est parti.
  tour++;
  const e = vise;
  [tenu, vise] = [false, null];
  if (!annule && e !== null) void prendre(e, tranche);
  else if (entendu) rendre();
  entendu = false;
}
/** Le son sous le doigt, tant qu'il y est. */
export const sousLeDoigt = (): Entree | null => (tenu ? vise : null);
