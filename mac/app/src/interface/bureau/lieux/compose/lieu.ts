// COMPOSE : tout le morceau en haut, une section qu'on écrit dessous, le son du bras à droite, ce qu'on joue en bas. La page
// ne dessine rien : elle dit où va chaque pièce (../../compose/place.ts) et pose celles qui sont faites (../../compose/<nom>/
// piece.ts). On l'ouvre par bureau.aller('compose') ; la barre la montrera à la bascule (S832).
import { auMorceau } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { compose } from '../../compose/etat.svelte';
import { avecToutLeSon } from '../../compose/son/panneau';
import { PIECES } from '../../compose/piece';
import { placeDeCompose, type PlaceDeCompose } from '../../compose/place';
import { ecriture } from '../../compo/etat.svelte';
import { bureau } from '../../etat.svelte';
import type { Boite, Lieu, Panneau, Place } from '../../page';
import { panneauNomme, pieceNommee } from '../../trouver.svelte';

/** La hauteur de ce qu'on joue en bas (../../bandes/jouer/). */
const JOUER = 54;

const laPlace = (b: Boite, P: Place): PlaceDeCompose =>
  placeDeCompose(
    b,
    {
      s: P.s,
      bras: atelier.places.length,
      kit: ecriture.sorte === 'kit',
      partage: compose.partage,
      etage: compose.etage,
      banque: compose.banque,
    },
    P.droite ?? undefined,
  );
/** Le son du bras, à droite, quoi qu'on ouvre ; une boucle n'en a pas à choisir : elle a son panneau. */
const leSon = (): Panneau | null => {
  const p = panneauNomme(ecriture.sorte === 'tranche' ? 'boucle' : 'son');
  return p !== null && compose.etage === 'son' ? avecToutLeSon(p) : p;
};

export const lieu: Lieu = {
  besoins: () => ({ bras: false, droite: true, bas: JOUER, debout: true }),
  bas: () => 'jouer',
  // Ni le bras ni la section : chaque clic ferait un fondu.
  page: () => `${compose.etage} ${compose.banque ? 'banque' : ''}`,
  zones(b, P) {
    const C = laPlace(b, P);
    return [...PIECES.flatMap((nom) => pieceNommee(nom)?.zones(C) ?? []), ...(leSon()?.zones(C.panneau, P) ?? [])];
  },
  touche(e) {
    for (const nom of PIECES) if (pieceNommee(nom)?.touche?.(e) === true) return true;
    if (leSon()?.touche?.(e) === true) return true;
    // ← et → : la section d'à côté, quand rien ne les a prises (des notes choisies, qu'elles poussent).
    const sens = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (sens !== 0 && !e.metaKey && !e.ctrlKey && !e.altKey && bureau.feuille === null) {
      const vers = compose.section + sens;
      if (vers >= 0 && vers < atelier.valeur(auMorceau('morceau.nb_scenes'))) compose.choisir(vers);
      return true;
    }
    // Le cadre d'abord, et le nom qu'on écrit : la fenêtre s'en charge.
    if (e.key !== 'Escape' || e.metaKey || bureau.saisie !== null || bureau.feuille !== null) return false;
    // (Tout le son ouvert, il y a toujours un cadre.)
    if (bureau.croix !== null && compose.etage === 'notes') return false;
    return compose.refermer();
  },
  arriver: () => () => {
    compose.tire = null;
    compose.banque = false;
    compose.accord = null;
  },
};
