// Ce que MIX, LIVE et la bande font d'une piste : la couper, l'écouter seule, et elle l'annonce d'un dessin. Les gestes
// sont ceux de la fenêtre du Mac (modes/zones/pistes/gestes.ts), sans leur écran. Et deux molettes qui reviennent : un
// réglage qu'un toucher ne remet pas à sa valeur, la piste choisie.
import { reglage } from '../../../gen/registre';
import { nomDeLaPiste, type Adresse } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { couper as couperUne, estCoupee, estSeule, isoler as isolerUne } from '../../modes/zones/pistes/gestes';
import { court } from '../../pupitre/ecrans/lettres.js';
import { annoncer } from '../annonces/annoncer';
import type { Annonce } from '../annonces/dessins';
import { tourner, type MoletteLibre } from '../brique';
import { briques } from '../briques.svelte';

/** Les écrans qui montrent ce que devient une piste qu'on coupe : une annonce ne passe pas dessus. */
const MONTRENT = ['bougies', 'bras-mixage', 'bras-pistes'];
/** Où passe ce qu'on annonce : à côté de ce qu'on vient de toucher. L'étagère, s'il y en a une, passe avant. */
export function aCote(): string | undefined {
  if (briques.posees.some((b) => b.ou === 'etagere')) return undefined;
  return briques.posees.findLast((b) => b.ou === 'etabli' && !MONTRENT.includes(b.id))?.id;
}
export function annoncerLaPiste(dessin: Annonce, tranche: number): void {
  void annoncer(dessin, { piste: court(nomDeLaPiste(atelier.projet, tranche)) }, undefined, aCote());
}
/** Ce qu'il annonçait n'est plus vrai : l'écran revient tout de suite. */
export function taire(dessin: Annonce): void {
  if (briques.passage?.ecran === dessin) briques.passage = null;
}

/** Coupe cette piste, ou la rend : une annulation. */
export function couper(tranche: number): void {
  couperUne(tranche);
  if (estCoupee(tranche)) annoncerLaPiste('pieuvre-chut', tranche);
  else taire('pieuvre-chut');
}
/** N'écoute qu'elle, ou y renonce. */
export function isoler(tranche: number): void {
  isolerUne(tranche);
  if (estSeule(tranche)) annoncerLaPiste('pieuvre-seule', tranche);
  else taire('pieuvre-seule');
}

/** Une molette qui règle cette adresse, et dont le toucher fait autre chose que la rendre à sa valeur d'origine. */
export const reglerEtToucher = (a: Adresse, toucher: () => void): MoletteLibre => ({
  tourner(crans, geste) {
    const v = atelier.valeur(a);
    const w = tourner(reglage(a.id), v, crans);
    if (w !== v) atelier.regler(a, w, geste);
  },
  toucher,
});

/** La première molette des deux écrans qui montrent toutes les pistes : elle en choisit une ; touchée, elle la coupe. */
export const choisirUnePiste: MoletteLibre = {
  choix: true,
  tourner(crans) {
    const l = atelier.places;
    const t = l[Math.min(Math.max(l.indexOf(atelier.piste) + crans, 0), l.length - 1)];
    if (t !== undefined && t !== atelier.piste) atelier.choisirPiste(t);
  },
  toucher: () => couper(atelier.piste),
};
