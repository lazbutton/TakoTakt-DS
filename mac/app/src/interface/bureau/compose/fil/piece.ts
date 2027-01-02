// Le fil du son : de la règle d'accords au son du bras, puis à ce qui sort, en bas. `courant` de la maquette
// (outils/maquette_compose/vivant.js). Chaque note que joue le bras choisi y court, partie de la hauteur où elle est dans la
// grille ; quand on ne l'y voit pas, du haut. À l'arrêt, le fil seul : rien ne tourne.
import { NOMBRES } from '../../../../gen/registre';
import { auMorceau, valeurDe } from '../../../../modele';
import { seTait } from '../../../bras/pas/tours';
import { atelier } from '../../../etat/atelier.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import { ecrit, futJoue, pasDe, type Vue } from '../../compo/loi';
import { departDesMotifs } from '../../compo/reperes/depart';
import { moment } from '../../compo/reperes/moment.svelte';
import { hautDe, lignesDe, paveDe } from '../../compo/reperes/paves';
import { zoom } from '../../compo/zoom.svelte';
import { bureau } from '../../etat.svelte';
import { calme, courant, traines } from '../../mouvement';
import type { Boite, Contexte } from '../../page';
import { couleurDuBras, type Teinte } from '../../traits';
import { pieceNommee } from '../../trouver.svelte';
import type { Piece } from '../piece';
import type { PlaceDeCompose } from '../place';
import { fil, type Jouee } from './fil.svelte';
import { enRoute, Parti } from './loi';

/** Où il part, sous le haut de la règle d'accords : là où un accord tend sa corde. */
export const DEPART = 27;
/** Ce qu'il passe du bord du panneau, sans toucher ce qui y est ; la barre de ce qui sort, au-dessus du bas. */
const [BOUT, SORTIE] = [8, 6] as const;
/** Une double croche ; un temps ; en impulsions. */
const [DOUBLE, TEMPS] = [6, 24] as const;
/** Un bras qu'on n'entend pas. */
const COUPE: Teinte = [0.45, 0.45, 0.45];

/** Là où l'éditeur pose ses notes, tel qu'il le dit ; null : on ne les voit pas. */
const laGrille = (C: PlaceDeCompose): Boite | null =>
  pieceNommee('editeur')
    ?.zones(C)
    .find((z) => z.nom === 'la grille' || z.nom === 'la bande') ?? null;
/** La hauteur de cette frappe dans la grille « g », comptée de son haut ; null : elle n'y est pas. */
function hauteur(v: Vue, x: Jouee, g: Boite): number | null {
  if (v.sorte === 'kit') return ((x.f + 0.5) * g.h) / NOMBRES.futs;
  if (x.note === null) return null;
  const nb = lignesDe(v, g.h);
  const q = paveDe(v, x.note, zoom.fenetre(v.tranche, v.n), g.l, g.h, nb, hautDe(v, nb));
  return q === null ? null : q.y + q.h / 2;
}

const parti = new Parti();

function dessiner(X: Contexte, C: PlaceDeCompose, g: Boite | null): void {
  const { l, h, y } = C.fil;
  const [m, bas, bout] = [l / 2, h - SORTIE, l + BOUT];
  const chemin = (de: number): { x: number; y: number }[] => [
    { x: 0, y: de },
    { x: m, y: de },
    { x: m, y: bas },
    { x: bout, y: bas },
  ];
  const teinte = moment.sEntend(atelier.piste) ? couleurDuBras(bureau.place) : COUPE;
  courant(X, chemin(DEPART), [], teinte);
  const v = fil.vue;
  if (!X.joue || v === null) return parti.arreter();
  if (calme()) return void X.pasEntier; // rendues à macOS, les animations reprennent au pas suivant

  const ici = X.pas;
  const enPas = DOUBLE / moment.d;
  const dansLeMotif = Math.max(ici - departDesMotifs(ici) / DOUBLE, 0) * enPas;
  const tempo = magasin.position?.tempo ?? valeurDe(atelier.projet, auMorceau('morceau.tempo'));
  const secondes = (moment.d / TEMPS) * (60 / tempo);
  for (const { frappe: x, age, pas } of enRoute(fil.frappes, dansLeMotif, secondes, parti.lire(ici) * enPas)) {
    const c = x.note?.condition ?? 0;
    // Son tour se compte au pas où elle a joué, pas à celui où l'on est.
    if (c !== 0 && x.note !== null && seTait(c, v.tranche, pasDe(ecrit(v, x.note.c)), Math.floor(ici - pas / enPas + 1e-6), futJoue(v, x.note.c))) continue; // prettier-ignore
    const la = g === null || !fil.montree ? null : hauteur(v, x, g);
    traines(X, chemin(g === null || la === null ? DEPART : g.y - y + la), [{ age, de: 0, force: x.force / 100 }], teinte); // prettier-ignore
  }
}

export const piece: Piece = {
  zones(C) {
    const g = laGrille(C);
    return [{ nom: 'le fil', ...C.fil, l: C.fil.l + BOUT, dessus: true, dessiner: (X) => dessiner(X, C, g) }];
  },
};
