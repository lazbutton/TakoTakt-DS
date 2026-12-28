// Prendre un son pour un bras : en sourdine (sans elle, une note tenue lâche une bouffée d'aigus), sous un seul « défaire »,
// puis on l'entend à l'arrêt. Le bras est celui où était le doigt : on passe vite d'un bras à l'autre, et un son se lit d'un
// fichier. « avant.prendre » de l'établi, lui, demande la piste choisie au moment d'écrire, trente millisecondes plus tard.
import type { Entree } from '../../ecrans/sonotheque/catalogue';
import { operationCharger } from '../../ecrans/sonotheque/charger';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { epingles } from '../../ecrans/batterie/choix';
import { atelier } from '../../etat/atelier.svelte';
import { avant } from '../../etabli/sections/sound/garde.svelte';
import { aUnKit } from '../../../modele';

/** Par tranche, le son qui arrive : ‹ et › partent de lui, et le dernier demandé l'emporte. */
let enRoute: Readonly<Record<number, Entree | undefined>> = {};

/** Le son, ou sa version poussée quand on l'a choisie. */
export const idDe = (e: Entree): string => (sonotheque.estPousse(e) ? (e.pousse?.id ?? e.son.id) : e.son.id);

export async function prendre(e: Entree, tranche = atelier.piste): Promise<void> {
  enRoute = { ...enRoute, [tranche]: e };
  const demande = (): boolean => enRoute[tranche] === e;
  try {
    const id = idDe(e);
    const son = await sonotheque.fichier(id);
    if (son === null || !demande()) return;
    await atelier.enSourdine(tranche, () => {
      const p = atelier.projet;
      // Le bras a pu s'en aller, ou changer de type : un kit ne prend que des kits.
      if (!demande() || p.pistes[tranche] === undefined || aUnKit(p, tranche) !== (son.futs !== null)) return;
      const gardes = tranche === atelier.piste ? epingles.lire() : [];
      atelier.faire(operationCharger(p, tranche, id, son, false, gardes).operation);
    });
    if (demande() && atelier.piste === tranche) avant.entendre(tranche);
  } finally {
    if (demande()) enRoute = { ...enRoute, [tranche]: undefined };
  }
}
/** Celui d'à côté dans sa famille. */
export function voisin(sens: -1 | 1): void {
  const e = sonotheque.aCote(sens, enRoute[atelier.piste]?.son.id);
  if (e !== null) void prendre(e);
}
