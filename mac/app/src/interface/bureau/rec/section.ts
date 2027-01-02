// Dans quelle section s'écrit ce qu'on joue (S828). REC et CAPTURE écrivent dans celle qu'on entendait à ce pas : en LOOP,
// celle qu'on regarde ; en SONG, chacune à son tour. Les pads, eux, passent par « ecriture » (../compo/etat.svelte.ts), comme la
// souris.
//
// Là où rien ne joue le morceau (COMPO), on écrit dans la lettre qui joue, comme toujours. Dans LIVE, un bras lancé à la main
// joue une autre lettre que sa section : on écrit dans celle qu'on entend.
//
// Dans COMPOSE, ce qu'on écrit s'entend : un bras lancé à la main, qui masquerait sa section, lui revient à la mesure.
import { ditDe, enAttente, enCours, laScene, type Dit } from '../../bras/scenes/jeu.svelte';
import { jouee } from '../../bras/pas/jouee';
import { atelier } from '../../etat/atelier.svelte';
import { estCoupee, estSeule } from '../../modes/zones/pistes/gestes';
import { bureau } from '../etat.svelte';

/** En millisecondes : le moteur dit ce qui change dans une section un instant après qu'on l'a écrite. */
const LE_TEMPS_DE_LE_DIRE = 500;
const recent = (quand: number | undefined): boolean => performance.now() - (quand ?? -Infinity) < LE_TEMPS_DE_LE_DIRE;
/** Par bras, ce que disait sa section juste avant qu'on y écrive : d'ici que le moteur dise sa lettre neuve, il joue encore
 * celle-là, sans qu'aucune main l'ait lancée. */
const avant = new Map<number, { readonly dit: Dit; readonly quand: number }>();
/** Ceux qu'on vient de rendre à leur section : redemander l'annulerait. */
const rendus = new Map<number, number>();

const pasEncoreDit = (tranche: number, dit: Dit): boolean => {
  const a = avant.get(tranche);
  return a !== undefined && recent(a.quand) && a.dit !== dit && enCours(tranche) === a.dit;
};
/** Ce bras joue-t-il, d'une case ou d'une lettre lancée à la main, autre chose que ce que dit la section qu'on entend ? */
function tenuALaMain(tranche: number): boolean {
  if (!atelier.joue || estCoupee(tranche)) return false;
  const dit = ditDe(laScene(), tranche);
  if (pasEncoreDit(tranche, dit)) return false;
  if (atelier.quiJouent[tranche] === true) return dit !== jouee(tranche);
  // Un autre écouté seul le fait taire aussi.
  return dit !== 'rien' && !atelier.places.some(estSeule);
}
/** « scene » : celle qu'on entendait là ; null : dans la lettre qui joue, quelle que soit la section. */
export function sectionOuEcrire(scene: number, tranche: number): number | null {
  if (!atelier.meneLeMorceau) return null;
  return bureau.lieu === 'live' && tenuALaMain(tranche) ? null : scene;
}
/** À dire juste avant d'écrire ce bras dans cette section. « rend » : faux, il reste à la main qui l'a lancé. */
export function rendreALaSection(section: number, tranche: number, rend = true): void {
  if (section !== laScene()) return;
  const dit = ditDe(section, tranche);
  // (Une lettre qu'on vient de lancer est voulue.)
  const tenu = rend && !recent(rendus.get(tranche)) && enAttente(tranche) === null && tenuALaMain(tranche);
  if (!pasEncoreDit(tranche, dit)) avant.set(tranche, { dit, quand: performance.now() });
  if (!tenu) return;
  rendus.set(tranche, performance.now());
  atelier.lancerLaCase(tranche, null);
}
