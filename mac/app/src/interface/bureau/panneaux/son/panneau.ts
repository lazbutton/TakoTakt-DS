// Le son du bras choisi, à droite de COMPO : le dessin du réglage qu'on tient, le nom du son et ses voisins, ses huit
// molettes. Un kit : celles du fût choisi, et les huit fûts pour en changer. Aux places de la maquette (« ecrire » de
// source/compo.js, outils/maquettes_bureau/) ; la pièce elle-même est à côté, dans ../reglage/.
import { FUTS } from '../../../../gen/registre';
import { nomCourt } from '../../../etabli/sections/sound/ciel';
import { frapper } from '../../../etabli/sections/sound/etapes/kit/gestes.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { voisin } from '../../../bras/sound/prendre';
import { bureau } from '../../etat.svelte';
import type { Contexte, Panneau, Zone } from '../../page';
import { BLANC, chevron, chevronBas, choix, CLAIR, coupe, couleurDuBras, court, mot } from '../../traits';
import { touche } from '../../harmonie/cote.svelte';
import { feuilleNommee } from '../../trouver.svelte';
import { poserLeDessin } from '../reglage/dessin';
import type { Groupe } from '../reglage/groupe';
import { poserLesLignes, RANG } from '../reglage/ligne';
import { DESSIN, LARGE, MARGE, SOUS, ZOOM } from '../reglage/place';
import { lesHuitDuFut, lesHuitDuSon } from './huit';

/** La feuille des sons (S613) : le nom du son l'ouvre dès qu'elle est là. */
const BANQUE = 'banque';

/** De haut en bas, en unités : le dessin, le nom, les deux rangs, les fûts. */
const [NOM, LIGNES] = [SOUS, SOUS + 34];
const [H_NOM, FUT] = [30, { y: LIGNES + 2 * RANG + 8, h: 26 }];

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
      ...(atelier.kit ? [zone('les fûts', FUT.y, FUT.h, lesFuts)] : []),
    ];
  },
};

function leDessin(X: Contexte): void {
  poserLeDessin(X, MARGE, DESSIN, ZOOM, montre(), groupe());
}

function lesHuit(X: Contexte): void {
  const g = groupe();
  poserLesLignes(X, MARGE, 0, g.lire(montre()), g, { teinte: couleurDuBras(bureau.place) });
}

/** ‹ le son › : celui d'à côté dans sa famille ; son nom ouvre la banque. */
function leNom(X: Contexte): void {
  const { E } = X;
  const m = H_NOM / 2;
  const s = coupe(court(nomCourt(montre(), atelier.piste), 20), 150, 2);
  const w = mot(E, 128, m - 5, s, { n: BLANC, a: 'c' });
  chevron(E, 14, m, -1);
  chevron(E, 242, m, 1);
  X.cible(MARGE, 0, 34, H_NOM, { nom: 'son d’avant', faire: () => voisin(-1) });
  X.cible(218, 0, 34, H_NOM, { nom: 'son d’après', faire: () => voisin(1) });
  if (feuilleNommee(BANQUE) === null) return;
  chevronBas(E, 128 + w / 2 + 7, m, CLAIR);
  X.cible(40, 0, 176, H_NOM, { nom: 'la banque de sons', faire: () => bureau.ouvrir(BANQUE) });
}

/** Les huit fûts : le cliquer choisit, et le frappe. */
function lesFuts(X: Contexte, _l: number, h: number): void {
  const l = LARGE / FUTS.length;
  for (const [i, [nom]] of FUTS.entries()) {
    const x = MARGE + i * l;
    choix(X.E, x + l / 2, h / 2 - 5, nom, i === futs.choisi, { teinte: couleurDuBras(bureau.place), z: 1.25 });
    X.cible(x, 0, l, h, { nom: `fût ${i + 1}`, faire: () => frapper(i) });
  }
}
