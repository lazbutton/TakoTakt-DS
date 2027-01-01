// La page INPUT de SOUND, pour les deux apps : le gain et le côté de ce qui entre, sur la prise de la pieuvre ; et ce que le
// bras entend, avec ce qu'il y a à faire quand il n'entend rien (../../etat/bras-entree.svelte.ts).
import { briques } from '../../etabli/briques.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { brasEntree } from '../../etat/bras-entree.svelte';
import { entree } from '../../etat/entree.svelte';
import { court } from '../../pupitre/ecrans/lettres.js';
import { ENTREE as T } from '../../textes/bras-entree';
import type { Projet } from '../../../modele';
import type { Case } from './instrument';
import { priseEcrite } from './epure';
import { avecEnPlus, dessinDe, montrer, type Dessin } from './montre';

const PRISE = priseEcrite();

/** Le niveau qui entre, tel que la ligne le montre : −48 dB à gauche, la saturation à droite. */
export const partDuNiveau = (crete: number): number =>
  Math.min(Math.max(1 + (20 * Math.log10(Math.max(crete, 1e-6))) / 48, 0), 1);

export function casesDeLEntree(p: Projet, tranche: number): readonly Case[] {
  const ou = { tranche, rang: 0 } as const;
  // La perle de la prise compte de 0 à 100 ; on y lit des décibels, et un côté.
  const ecrits = (q: Projet): readonly string[] => [gain(q), cote(q)];
  const surLaPrise = (id: 'piste.entree_gain' | 'piste.entree_cote'): Dessin => ({
    ...avecEnPlus(dessinDe(p, { ...ou, id }), (q) => ({ ecrits: ecrits(q) })),
    dessin: PRISE,
    ecrits,
  });
  const gain = (q: Projet): string => montrer(q, { ...ou, id: 'piste.entree_gain' }).dit;
  const cote = (q: Projet): string => T.cotes[montrer(q, { ...ou, id: 'piste.entree_cote' }).place] ?? '';
  return [
    montrer(p, { ...ou, id: 'piste.entree_gain' }, { nom: T.gain, dessin: surLaPrise('piste.entree_gain') }),
    {
      ...montrer(p, { ...ou, id: 'piste.entree_cote' }, { nom: T.cote, dessin: surLaPrise('piste.entree_cote') }),
      dit: cote(p),
    },
    null,
    null,
  ];
}

/** Ce que le bras entend, en deux lignes : l'état, puis d'où ça vient et de combien ça tarde, ou ce qu'il faut faire. */
export function ceQuIlEntend(): { readonly mot: string; readonly suite: string; readonly allumer: boolean } {
  const { etat, retard, nom, tard } = brasEntree;
  const [mot, aFaire] = T.etats[etat];
  if (tard > 0) return { mot, suite: T.tard(tard), allumer: false };
  const suite =
    etat === 'ecoute' ? [court(nom, 18), ...(retard === null ? [] : [T.retard(retard)])].join('  ') : aFaire;
  return { mot, suite, allumer: etat !== 'ecoute' && etat !== 'larsen' };
}
/** En une ligne, sous le nom du son : le retard, ou ce qui manque. */
export function enUneLigne(): string {
  const { etat, retard, tard } = brasEntree;
  const [mot, aFaire] = T.etats[etat];
  if (tard > 0) return T.tard(tard);
  if (etat === 'ecoute') return retard === null ? mot : T.retard(retard);
  return etat === 'larsen' ? aFaire : mot;
}
/** La pieuvre s'étale, un œil fermé : ce bras vient de se taire de lui-même. */
export const direLeSilence = (tranche: number): void =>
  void briques.passer('pieuvre-chut', { piste: court(atelier.nomDe(tranche), 9) }, 1.8);
export const niveauDeLEntree = (): number => partDuNiveau(entree.niveau);
