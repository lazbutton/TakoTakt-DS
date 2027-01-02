// Le son du bras choisi, à droite de COMPO : le dessin du réglage qu'on tient, le nom du son et ses voisins, ses huit
// molettes. Un kit : celles du fût choisi, dans sa grille. Aux places de la maquette (« ecrire » de
// source/compo.js, outils/maquettes_bureau/) ; la pièce elle-même est à côté, dans ../reglage/.
import { nomCourt } from '../../../etabli/sections/sound/ciel';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { voisin } from '../../../bras/sound/prendre';
import { BANQUE, banque } from '../../banque/etat.svelte';
import { bureau } from '../../etat.svelte';
import type { Contexte, Panneau, Zone } from '../../page';
import { BLANC, chevron, chevronBas, CLAIR, coupe, couleurDuBras, court, mot } from '../../traits';
import { touche } from '../../harmonie/cote.svelte';
import { leDessin as laNote } from '../../compo/dessin';
import { ecriture } from '../../compo/etat.svelte';
import { poserUnDessin } from '../../dessin';
import { lesEffets } from '../../sound/enLigne';
import { feuilleNommee } from '../../trouver.svelte';
import { lesGestesDuSon } from '../banque/panneau';
import { poserLeDessin } from '../reglage/dessin';
import { nomme, type Groupe } from '../reglage/groupe';
import { poserLesLignes, RANG } from '../reglage/ligne';
import { DESSIN, MARGE, SOUS, ZOOM } from '../reglage/place';
import { lesHuitDuFut, lesHuitDuSon } from './huit';

/** De haut en bas, en unités : le dessin, le nom, les deux rangs. */
const [NOM, LIGNES] = [SOUS, SOUS + 34];
const APRES = LIGNES + 2 * RANG;
export const H_NOM = 30;
/** Le nom du son, au plus : lui et sa flèche tiennent dans ce qui ouvre la banque, filet compris. */
const NOM_LARGE = 138;

/** Ce qu'on montre : le son qu'on essaie, sinon le morceau. */
const montre = () => atelier.essai ?? atelier.projet;
const groupe = (): Groupe => (atelier.kit ? lesHuitDuFut(atelier.piste, futs.choisi) : lesHuitDuSon(atelier.piste));

export const panneau: Panneau = {
  touche,
  zones(b) {
    if (atelier.places.length === 0) return [];
    const zone = (nom: string, y: number, h: number, dessiner: Zone['dessiner']): Zone => ({
      nom: `son, ${nom}`,
      x: b.x,
      y: b.y + y,
      l: b.l,
      h,
      dessiner,
    });
    return [
      zone('le dessin', 0, NOM, leDessin),
      zone('le nom', NOM, LIGNES - NOM, leNom),
      zone('les huit', LIGNES, 2 * RANG, lesHuit),
      // La banque ouverte à côté : VARY, BLEND et KEEP à la place des effets. Un kit n'en a pas.
      ...(banque.enBande && !atelier.kit ? lesGestesDuSon : lesEffets)({ ...b, y: b.y + APRES, h: b.h - APRES }),
    ];
  },
};

/** Ce qu'on touche : une molette de ce bras ; une note de la grille, ou l'un de ses réglages, son dessin à elle. */
function leDessin(X: Contexte): void {
  const g = groupe();
  const { croix } = bureau;
  const duPas =
    croix === null ? ecriture.sel.length > 0 : ecriture.sorte !== null && nomme(g, montre(), croix) === null;
  if (duPas) poserUnDessin(X, laNote(), MARGE, DESSIN, ZOOM);
  else poserLeDessin(X, MARGE, DESSIN, ZOOM, montre(), g);
}

function lesHuit(X: Contexte): void {
  const g = groupe();
  poserLesLignes(X, MARGE, 0, g.lire(montre()), g, { teinte: couleurDuBras(bureau.place) });
}

/** ‹ le son › : celui d'à côté dans sa famille ; son nom ouvre la banque. */
export function leNom(X: Contexte): void {
  const { E } = X;
  const m = H_NOM / 2;
  // Coupé entre deux noms de fûts, il ne garde pas le point qui les séparait.
  const s = coupe(court(nomCourt(montre(), atelier.piste), 20), NOM_LARGE, 2).replace(/[ ·]+$/, '');
  const w = mot(E, 128, m - 5, s, { n: BLANC, a: 'c' });
  chevron(E, 14, m, -1);
  chevron(E, 242, m, 1);
  X.cible(MARGE, 0, 34, H_NOM, { nom: 'son d’avant', faire: () => voisin(-1) });
  X.cible(218, 0, 34, H_NOM, { nom: 'son d’après', faire: () => voisin(1) });
  if (feuilleNommee(BANQUE) === null) return;
  chevronBas(E, 128 + w / 2 + 7, m, CLAIR);
  X.cible(40, 0, 176, H_NOM, { nom: 'la banque de sons', faire: () => banque.ouvrir() });
}
