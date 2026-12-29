// Les niveaux de ce qui sort : le volume et le plafond du général, ce que rendent l'écho et la réverbe. Un seul dessin les
// porte tous les quatre, le ballon sous son plafond. Rien ici ne monte trop fort sous un doigt : parti d'en dessous de 0 dB,
// un volume s'y arrête ; pour aller au-dessus, on relève le doigt et on recommence.
import { reglage, versNorme, type IdReglage } from '../../../gen/registre';
import type { Projet } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { GENERAL as T } from '../../textes/bras-general';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import { actesDUneCase } from '../pas/case';
import { mener, type Meneur } from '../pas/mener';
import { sansCadre } from '../sound/epure';
import { montre } from '../sound/etat.svelte';
import { dessinDe, montrer, surLaMolette, type Dessin, type Montre } from '../sound/montre';
import { sousLeDoigt } from '../sousledoigt.svelte';
import { SORTIES, type Sortie } from './etat.svelte';

const VOLUME: IdReglage = 'tranche.volume';
/** Où est 0 dB sur la course d'un volume. */
export const ZERO = versNorme(reglage(VOLUME), 0);
const PLAFOND = sansCadre('plafond');

const leDessin = (p: Projet, molette: number): Dessin =>
  surLaMolette({ ...dessinDe(p, { tranche: SORTIES.general, rang: 0, id: VOLUME }), dessin: PLAFOND }, molette);
/** S'arrête à 0 dB, si le geste est parti d'en dessous. */
const retenu = (m: Montre): Montre => ({
  ...m,
  ecrire: (vers, depart) => m.ecrire((depart ?? m).place < ZERO ? Math.min(vers, ZERO) : vers, depart),
});

const NIVEAUX = [
  { id: 'niveau general', tranche: SORTIES.general, regle: VOLUME, nom: T.cases.volume },
  { id: 'plafond', tranche: SORTIES.general, regle: 'general.plafond', nom: T.cases.plafond },
  { id: 'niveau echo', tranche: SORTIES.echo, regle: VOLUME, nom: T.cases.echo },
  { id: 'niveau reverbe', tranche: SORTIES.reverbe, regle: VOLUME, nom: T.cases.reverbe },
] as const;
/** Les quatre du général ; d'un retour, le sien seul. */
export function niveauxDe(p: Projet, sortie: Sortie): readonly Montre[] {
  const tous = NIVEAUX.map(({ id, tranche, regle, nom }, i): Montre => {
    const m = montrer(p, { tranche, rang: 0, id: regle }, { nom, dessin: leDessin(p, i) });
    return { ...(regle === VOLUME ? retenu(m) : m), id };
  });
  if (sortie === 'general') return tous;
  return tous.filter((m) => m.id === `niveau ${sortie}`).map((m) => ({ ...m, nom: T.cases.niveau }));
}
/** Le même, quelle que soit la sortie montrée : un doigt peut le tenir encore quand on en change. */
const leNiveau = (p: Projet, id: string): Montre | null => niveauxDe(p, 'general').find((m) => m.id === id) ?? null;
const meneur: Meneur = {
  lire: (id) => leNiveau(atelier.projet, id),
  ecrire: (o, _, numero) => sousLeDoigt.ecrire(o, numero),
  revenir: (numero) => sousLeDoigt.ecrire(null, numero),
};
/** Celui qu'on a choisi ; null : aucun, ou un réglage d'effet. */
export const niveauChoisi = (): Montre | null => (bras.croix === null ? null : leNiveau(montre(), bras.croix));
export const actesDuNiveau = (m: Montre): Actes => actesDUneCase(meneur, m);
export const menerLeNiveau = (numero: number, m: Montre, traversees: number): void =>
  mener(meneur, numero, m.id, traversees);
