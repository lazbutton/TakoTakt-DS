// L'onde : deux tours du son après l'étape qu'on regarde. Le moteur la cale sur le passage par zéro qui monte le plus haut, elle
// tient donc en place au lieu de défiler.
import { atelier } from '../../../etat/atelier.svelte';
import { VOIR as T } from '../../../textes/compose-voir';
import type { Contexte } from '../../page';
import { FAIBLE, MOT, trait } from '../../traits';
import { aUnKit } from '../../../../modele';
import { nomDeLEtape, type Etape } from '../etapes';
import { montre, son } from '../etat.svelte';
import { etageDe, tientAuTitre, TITRE, titre } from './communs';
import { regarder } from './regarder.svelte';

/** Sous ce niveau, l'onde n'est plus mise à la hauteur de sa boîte : elle s'éteint avec le son. */
const PLEIN = 0.1;

/** « apres » : l'étape ; null : tout le son du bras, sans le dire. */
export function lOnde(X: Contexte, l: number, h: number, apres: Etape | null = null): void {
  const { tranche, teinte } = son;
  regarder({ sondes: tranche });
  const p = montre();
  const fin = apres === null || (apres !== 'bus' && aUnKit(p, tranche));
  const nom = fin ? '' : nomDeLEtape(p, tranche, apres).toUpperCase();
  // Trop étroit pour « AFTER FILTER » : l'étape seule.
  titre(X, l, T.onde, nom !== '' && tientAuTitre(l, T.onde, T.apres(nom)) ? T.apres(nom) : nom, MOT);
  const m = (TITRE + h) / 2;
  const points = atelier.regards.onde(tranche, apres === null ? 4 : etageDe(apres));
  const crete = points === null ? 0 : points.reduce((c, v) => Math.max(c, Math.abs(v)), 0);
  if (points === null || crete < 1e-4) return trait(X.E, [[0, m], [l, m]], FAIBLE, { gras: 0.7 }); // prettier-ignore
  const k = ((h - TITRE) / 2 - 1) / Math.max(crete, PLEIN);
  trait(X.E, points.map((v, i) => [(l * i) / (points.length - 1), m - v * k] as const), 13, { teinte, gras: 0.9 }); // prettier-ignore
}
