// La règle d'accords (S822), au-dessus de la grille : les accords de la section qu'on montre, chacun là où il tombe. Le cliquer l'ouvre
// sur place (ouvert.ts) ; tirer son bord le fait commencer plus tôt ou plus tard, au temps ; « + » en ajoute un. D'après la maquette
// (outils/maquette_compose/vivant.js, « editeur »).
//
// Une phrase plus courte que la suite passe sous ses accords en plusieurs tours : la règle montre alors la suite entière, et le
// trait d'en bas dit quel tour est dans la grille.
import { nombreDAccords, tempsDe, lAccord } from '../../../bras/chords/loi';
import { nouveauGeste } from '../../../composants/gestes';
import { atelier } from '../../../etat/atelier.svelte';
import { ACCORDS as T } from '../../../textes/compose-accords';
import { ecriture } from '../../compo/etat.svelte';
import { moment } from '../../compo/reperes/moment.svelte';
import { entiere, zoom } from '../../compo/zoom.svelte';
import { accord, nomDe } from '../../harmonie/accord.svelte';
import { enLettres } from '../../harmonie/nom';
import { ACCORDS, corde, pincer, trace, vers } from '../../mouvement';
import type { Contexte } from '../../page';
import {
  BLANC,
  CLAIR,
  coupe,
  FAIBLE,
  FOND,
  grain,
  largeurMot,
  largeurNombre,
  lib,
  MOT,
  nombre,
  plus,
  trait,
  voile,
} from '../../traits';
import { compose } from '../etat.svelte';
import type { PlaceDeCompose } from '../place';
import { dit } from './dit.svelte';
import { ouvert } from './etat.svelte';
import { ACCORDS_MAX, ajouter, bordDe, tirerLeBord, type Bord } from './loi';
import { vue } from './vue.svelte';

/** De haut en bas : le nom, son trait, le tour qu'on voit. */
const [NOM, TRAIT, TOUR] = [7, 24.5, 33] as const;
/** L'air après un accord, et la taille de son nom. */
const [ENTRE, GRAND] = [6, 1.3] as const;
const PAR_TEMPS = 24;
/** Le bord qu'on tire : d'où il part, et ce qu'on ouvrait. */
let tire: { readonly numero: number; readonly bord: Bord | null } | null = null;

/** Où tombe un temps de la règle, en unités depuis le début de la grille : en face d'elle quand elle montre le même tour, zoom
 * compris. */
export function echelle(l: number): { readonly x: (temps: number) => number; readonly parTemps: number } {
  const r = vue.regle;
  const v = ecriture.vue;
  if (v === null || r.temps > r.phrase) return { x: (t) => (t * l) / r.temps, parTemps: l / r.temps };
  const f = compose.etage === 'notes' ? zoom.fenetre(v.tranche, v.n) : entiere(v.n);
  const parPas = l / f.large;
  const pas = PAR_TEMPS / moment.d;
  return { x: (t) => (t * pas - f.de) * parPas, parTemps: pas * parPas };
}

export function laRegle(C: PlaceDeCompose, X: Contexte, L: number, h: number): void {
  const { E } = X;
  const gauche = (C.grille?.x ?? 0) - (C.accords?.x ?? 0);
  const l = L - gauche;
  const r = vue.regle;
  const { section } = compose;
  const nom = nomDe(section);
  lib(E, gauche - 7, NOM + 1, coupe(nom, gauche - 7, 1.3), { n: BLANC, a: 'd', z: 1.3 });
  lib(E, gauche - 7, NOM + 10, T.harmonie, {
    n: MOT,
    a: 'd',
    z: Math.min(0.95, (gauche - 7) / largeurMot(T.harmonie, 1)),
  });

  const e = echelle(l);
  // Le « + » est au bout, au-dessus du trait : le dernier nom lui laisse sa place.
  const large = Math.max(C.cible, 18);
  const tours = new Map<number, number>();
  X.dans(gauche, 0, (Y) => {
    for (const [i, a] of r.accords.entries()) {
      const tour = tours.get(a.k) ?? 0;
      tours.set(a.k, tour + 1);
      const [x1, x2] = [vers(Y, `règle ${i} de`, e.x(a.de), 0.05), vers(Y, `règle ${i} à`, e.x(a.a), 0.05) - ENTRE];
      if (x2 < 2 || x1 > l - 2) continue;
      const suite = tour === 0 ? '' : `, tour ${tour + 1}`;
      unAccord(Y, { i, k: a.k, x1: Math.max(x1, 0), x2: Math.min(x2, l), fin: l - large, suite, sourd: a.de >= r.fin - 1e-9, de: a.de }, h); // prettier-ignore
    }
    // Les bords après les noms : ils passent devant.
    if (!r.propose)
      for (const [i, a] of r.accords.entries()) {
        const x = vers(Y, `règle ${i} de`, e.x(a.de), 0.05);
        if (a.de <= 0 || !a.tete || x < 4 || x > l - 4) continue;
        if (bordDe(atelier.projet, section, accord.avec, a.k) !== null) leBord(Y, C, i, a.k, x, e.parTemps);
      }
    if (r.temps > r.phrase) leTour(Y, l);
    if (r.propose) return;
    plus(Y.E, l - large / 2, NOM + 5.5, CLAIR, 4.5);
    Y.cible(l - large, -1, large, Math.max(C.cible, TRAIT - 2), { nom: 'un accord de plus', faire: unDePlus });
  });
}

interface Pose {
  readonly i: number;
  readonly k: number;
  readonly x1: number;
  readonly x2: number;
  /** Jusqu'où peut aller un nom. */
  readonly fin: number;
  readonly suite: string;
  /** La section finit avant lui : on ne l'entend pas. */
  readonly sourd: boolean;
  readonly de: number;
}
function unAccord(X: Contexte, { i, k, x1, x2, fin, suite, sourd, de }: Pose, h: number): void {
  const { E } = X;
  const r = vue.regle;
  const la = !r.propose && compose.accord !== null && accord.place === k;
  const ici = vue.joue === i;
  const ne = trace(X, `règle ${compose.section}`, de * 4, ACCORDS);
  const s = enLettres(r.dits[k]?.nom ?? '');
  // Toujours en lettres fines : les petites capitales écriraient « m7 » comme « M7 ».
  const z = Math.min(GRAND, Math.max((Math.min(x2, fin) - x1 - 3) / largeurNombre(s, 2, 1), 0.1));
  voile(E, ne, () => nombre(E, x1 + 1, NOM + 4.5 * (GRAND - z), s, { z, n: la || ici ? BLANC : sourd ? FAIBLE : MOT })); // prettier-ignore
  const gris = la || ici ? BLANC : FOND;
  const bout = x1 + (x2 - x1) * ne;
  if (r.propose) trait(E, [[x1, TRAIT], [bout, TRAIT]], CLAIR, { gras: 0.7, tirets: [2, 2.7] }); // prettier-ignore
  else corde(X, `accord ${k}`, x1, bout, TRAIT, gris, { gras: la || ici ? 1 : 0.6, ...(sourd ? { tirets: [0.8, 3] as const } : {}) }); // prettier-ignore
  if (de === 0) trait(E, [[x1, TRAIT - 2.7], [x1, TRAIT + 2.7]], gris, { gras: 0.7 }); // prettier-ignore
  if (r.propose) return;
  X.cible(x1 - 2, -1, Math.max(x2 - x1 + 2, 4), h - 6, {
    nom: `accord ${k + 1}${suite}`,
    faire: () => (la ? void ouvert.fermer() : accord.ouvrir(k)),
  });
}

/** Son bord : une poignée, toujours là. */
function leBord(X: Contexte, C: PlaceDeCompose, i: number, k: number, x: number, parTemps: number): void {
  const { E } = X;
  trait(E, [[x, TRAIT - 4], [x, TRAIT + 4]], CLAIR, { gras: 0.8 }); // prettier-ignore
  grain(E, x, TRAIT, CLAIR, 1.9);
  X.cible(x - C.cible / 2, TRAIT - C.cible / 2, C.cible, C.cible, {
    nom: `bord de l’accord ${k + 1}${vue.regle.accords.findIndex((a) => a.k === k) === i ? '' : `, rang ${i + 1}`}`,
    curseur: 'ew-resize',
    // La poignée se voit toujours ; le filet du survol passerait sur le nom de l'accord.
    nue: true,
    faire: () => accord.ouvrir(k),
    glisser: (_d, _v0, g) => mener(k, g.dx, parTemps, g.numero),
    lacher: () => void (tire = null),
  });
}
function mener(k: number, dx: number, parTemps: number, numero: number): void {
  const { section } = compose;
  if (tire?.numero !== numero) tire = { numero, bord: bordDe(atelier.projet, section, accord.avec, k) };
  const { bord } = tire;
  if (bord === null) return;
  const e = tirerLeBord(atelier.projet, section, accord.avec, bord, dx / parTemps);
  if (e === null) return;
  const tenu = compose.accord === null ? null : accord.apres(accord.place);
  atelier.faire(e.operation, numero);
  accord.suivre(e, tenu);
  pincer(`accord ${bord.k - 1}`, 0.9);
}

/** Le dernier se coupe en deux ; trop court, le plus long. Il s'ouvre. */
function unDePlus(): void {
  const q = accord.vue;
  const n = nombreDAccords(q);
  if (n >= ACCORDS_MAX) return dit.dire(T.seize);
  if (Array.from({ length: n }, (_, k) => tempsDe(lAccord(q, k))).every((d) => d < 2)) return dit.dire(T.tropCourt);
  accord.ajouter(ajouter, nouveauGeste());
}

/** Quel tour de la suite passe dans la grille : ses bornes, et le trait sous lui. */
function leTour(X: Contexte, l: number): void {
  const { temps, phrase } = vue.regle;
  const combien = Math.ceil(temps / phrase - 1e-9);
  const w = (phrase * l) / temps;
  for (let i = 1; i < combien; i++) trait(X.E, [[i * w, TOUR - 1.2], [i * w, TOUR + 0.6]], FAIBLE, { gras: 0.5 }); // prettier-ignore
  const x = Math.min(vue.tour, combien - 1) * w;
  trait(X.E, [[x + 1, TOUR], [Math.min(x + w, l) - 1, TOUR]], MOT, { gras: 0.6 }); // prettier-ignore
}
