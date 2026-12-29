// SOUND : finir le son d'un bras. De sa ligne, à gauche, il se déroule en chaîne ; l'étape choisie vient en grand, avec ses
// réglages. `sound` de la maquette (outils/maquettes_bureau/source/sound.js). Tout ce qui fait quelque chose est dans
// ../../sound/.
import { atelier } from '../../../etat/atelier.svelte';
import { filHorsDElle, laChaine } from '../../sound/chaine';
import { leChoix, toucheDuChoix } from '../../sound/choix';
import { leCote } from '../../sound/cote';
import { montre, son } from '../../sound/etat.svelte';
import { lesGreffons } from '../../sound/greffons';
import { debutDuFil, JOUER, placeDeSound, type PlaceDeSound } from '../../sound/place';
import { bureau } from '../../etat.svelte';
import type { Lieu, Zone } from '../../page';
import type { Boite, Place } from '../../place';
import { poserLeDessin } from '../../panneaux/reglage/dessin';
import { CLAIR, couleurDuBras, trait } from '../../traits';

const ouTout = (b: Boite, P: Place): PlaceDeSound => placeDeSound(b, P, Math.max(bureau.place - 1, 0));

export const lieu: Lieu = {
  besoins: () => ({ bras: true, droite: false, bas: JOUER }),
  bas: () => 'jouer',
  page: () => `${son.choix ?? ''} ${son.etape} ${son.page}`,
  zones(b, P) {
    if (atelier.places.length === 0) return [];
    const L = ouTout(b, P);
    const chaine = [laChaine(L), ...filHorsDElle(L)];
    if (son.choix !== null) return [...chaine, ...leChoix(L.dessous)];
    const dessin: Zone = {
      nom: 'le grand dessin',
      ...L.dessin,
      air: [4, 0, 4, 0],
      dessiner: (X) => poserLeDessin(X, 0, 0, L.dessin.z, montre(), son.groupe),
    };
    return [...chaine, dessin, ...leCote(L.cote), ...(lesGreffons()?.ailleurs?.(L.ailleurs) ?? [])];
  },
  /** Le départ du fil est dans la colonne des bras. */
  traverser(X, P) {
    if (atelier.places.length > 0)
      trait(X.E, debutDuFil(ouTout(P.milieu, P)), CLAIR, { teinte: couleurDuBras(bureau.place), gras: 1.1 });
  },
  touche(e) {
    if (bureau.saisie !== null) return false;
    if (son.choix !== null) return toucheDuChoix(e);
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    if (e.key === 'ArrowLeft') son.voisine(-1);
    else if (e.key === 'ArrowRight') son.voisine(1);
    else return false;
    return true;
  },
};
