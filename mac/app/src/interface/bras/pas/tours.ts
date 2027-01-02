// Quand joue un pas (S722) : où en est la boucle qu'on montre, pour éteindre les pas dont ce n'est pas le tour, la jauge
// de la case WHEN et son dessin, qui le disent. Partagé avec le Mac (../../bureau/compo/).
//
// Sans lecture il n'y a pas de tour : rien ne s'éteint. Le fill est celui qu'on entend maintenant, pour tous les pas.
import { reglage, type IdReglage } from '../../../gen/registre';
import {
  PAS_PAR_VARIATION,
  TRANCHES_DE_PISTE,
  valeurDe,
  type Adresse,
  type Projet,
  tourDe,
  rangEnTour,
} from '../../../modele';
import { CONDITIONS, cycleDe, joueAuPassage, passageDans, type Boucle, type Passage } from '../../../modele/conditions';
import { longueurDuFut } from '../../../modele/futs/longueur';
import { arc, finAuCentre, petitAuCentre } from '../../etabli/ecrans/outils.js';
import { Partition } from '../../ecrans/pas/partition';
import { atelier } from '../../etat/atelier.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { ouSuite } from '../../etat/suite.svelte';
import type { Fine } from '../../pupitre/ecrans/toile-hd.js';
import type { Ecran } from '../../pupitre/ecrans/tous.js';
import { PAS as T } from '../../textes/bras-pas';
import type { Contexte } from '../page';
import type { Dessin } from '../sound/montre';
import type { Teinte } from '../toile';
import { BLANC, ETEINT, grain, trait } from '../traits';
import { jouee } from './jouee';

/** Une double croche, en impulsions ; la fin d'une scène qu'on ne connaît pas (message « tours »). */
const [DOUBLE, SANS_FIN] = [6, 65535];

/** La boucle que lit cette piste, ou ce fût d'un kit, à ce pas du morceau (en doubles croches) ; null : à l'arrêt. */
function boucleDe(tranche: number, pas: number, fut?: number): Boucle | null {
  const p = atelier.projet;
  const piste = p.pistes[tranche];
  if (!atelier.joue || piste === undefined) return null;
  const part = new Partition(p.morceau, piste, tranche);
  const { tours } = magasin;
  // (Un pas se compte d'où part son motif : le début du morceau, ou celui de la section quand elles repartent.)
  const { motifs } = ouSuite();
  const enPas = (mesure: number): number => (mesure * PAS_PAR_VARIATION * DOUBLE - motifs) / part.d;
  return {
    ici: Math.floor(Math.max(pas * DOUBLE - motifs, 0) / part.d),
    debut: enPas(tours?.depuis ?? 0),
    fin: tours === null || tours.jusqua === SANS_FIN ? null : enPas(tours.jusqua),
    longueur: fut === undefined ? part.longueur : longueurDuFut(piste, fut),
    fill: tours?.fills[TRANCHES_DE_PISTE.indexOf(tranche)] === 1,
  };
}

/** Ce pas écrit (0 à 127), au passage en cours ; null : à l'arrêt, ou sa boucle ne le lit pas. */
function passageDe(tranche: number, ecrit: number, pas: number, fut?: number): Passage | null {
  const b = boucleDe(tranche, pas, fut);
  if (b === null) return null;
  const piste = atelier.projet.pistes[tranche];
  if (piste === undefined) return null;
  const rang = rangEnTour(jouee(tranche), ecrit, tourDe(piste, fut));
  return rang !== null && rang < b.longueur ? passageDans(b, rang) : null;
}

/** Ce n'est pas son tour : il se montre éteint. */
export function seTait(condition: number, tranche: number, ecrit: number, pas: number, fut?: number): boolean {
  if (condition === CONDITIONS.toujours) return false;
  const la = passageDe(tranche, ecrit, pas, fut);
  return la !== null && !joueAuPassage(condition, la);
}

/** Le mot d'un choix, dans sa case : « 3:4 » se lit tel quel. */
export const motDeLaCondition = (condition: number): string =>
  T.conditions[condition] ?? reglage('pas.condition').choix?.[condition] ?? '';

/** La jauge de la case : pour « 3:4 », quatre segments, le troisième allumé, et un point sur le tour qui passe. Pour les
 * autres, un trait qui s'éteint quand ce n'est pas le tour. */
export function jaugeDesTours(condition: number, tranche: number, ecrit: number, fut?: number) {
  return (X: Contexte, a: number, b: number, y: number, encre: number, teinte: Teinte | null): void => {
    const la = condition === CONDITIONS.toujours || !X.joue ? null : passageDe(tranche, ecrit, X.pasEntier, fut);
    const ligne = (de: number, vers: number, n: number, gras: number, t: Teinte | null): void =>
      trait(X.E, [[de, y], [vers, y]], n, { gras, teinte: t }); // prettier-ignore
    const cycle = cycleDe(condition);
    if (cycle === null) {
      const allume = condition !== CONDITIONS.toujours && (la === null || joueAuPassage(condition, la));
      return ligne(a, b, allume ? encre : ETEINT, allume ? 0.9 : 0.6, allume ? teinte : null);
    }
    const [le, sur] = cycle;
    const l = (b - a) / sur;
    for (let i = 0; i < sur; i++) {
      const sien = i === le - 1;
      ligne(a + i * l + 0.6, a + (i + 1) * l - 0.6, sien ? encre : ETEINT, sien ? 1.2 : 0.6, sien ? teinte : null);
    }
    if (la !== null) grain(X.E, a + ((la.tour % sur) + 0.5) * l, y + 2.6, BLANC, 0.9);
  };
}

// --- Le dessin du haut ------------------------------------------------------------------------------------

interface Etat {
  readonly condition: number;
  /** Le tour qui passe, à partir de 1 ; 0 : à l'arrêt. */
  readonly tour: number;
  readonly joue: boolean;
}
const MILIEU = 64;
/** D'un rond à l'autre, et son rayon. */
const [ECART, RAYON] = [13, 4];

function dessiner(toile: Fine, { condition, tour, joue }: Etat): void {
  petitAuCentre(toile, MILIEU, 1, T.cases.condition.toUpperCase(), 9);
  finAuCentre(toile, MILIEU, 8, motDeLaCondition(condition), 3, 15);
  const cycle = cycleDe(condition);
  if (cycle !== null) {
    const [le, sur] = cycle;
    const x0 = MILIEU - ((sur - 1) * ECART) / 2;
    const ici = tour === 0 ? -1 : (tour - 1) % sur;
    for (let i = 0; i < sur; i++) {
      const [x, y] = [x0 + i * ECART, 32];
      toile.trait(arc(x, y, RAYON, RAYON), i === le - 1 ? 15 : 6);
      // Celui où il joue est plein.
      if (i === le - 1) for (const r of [2.6, 1.3]) toile.trait(arc(x, y, r, r), 15);
      if (i === ici) toile.trait([[x - 3, y + RAYON + 3], [x + 3, y + RAYON + 3]], 15); // prettier-ignore
    }
  } else {
    // Un seul rond : plein, il joue (à l'arrêt, on ne sait pas encore).
    toile.trait(arc(MILIEU, 32, RAYON, RAYON), tour === 0 || joue ? 15 : 6);
    if (joue) for (const r of [2.6, 1.3]) toile.trait(arc(MILIEU, 32, r, r), 15);
  }
  const dit = cycle === null ? (T.tours.seul[condition] ?? '') : T.tours.sur(cycle[0], cycle[1]);
  petitAuCentre(toile, MILIEU, 42, dit, 8);
  if (tour !== 0) petitAuCentre(toile, MILIEU, 49, T.tours.ici(tour, joue), joue ? 15 : 7);
}

const ECRAN: Ecran = {
  FICHE: { titre: 'STEPS · WHEN', figure: 'des ronds, un par tour', molettes: [{}, {}, {}, {}], repos: { v: [] } },
  dessiner: (toile, etat) => dessiner(toile, etat as unknown as Etat),
};

/** Le dessin du haut quand la case WHEN est choisie. « ecrit » : le pas, parmi les 128 de la piste ou du fût. */
export function dessinDesTours(adresse: Adresse & { readonly id: IdReglage }, ecrit: number, fut?: number): Dessin {
  const { tranche } = adresse;
  return {
    dessin: ECRAN,
    page: {
      ecran: 'tours',
      molette: -1,
      tranche,
      cle: `tours ${tranche}`,
      etat(q: Projet, d) {
        const condition = valeurDe(q, adresse);
        const la = passageDe(tranche, ecrit, d.pas, fut);
        const etat: Etat = {
          condition,
          tour: la === null ? 0 : la.tour + 1,
          joue: la !== null && joueAuPassage(condition, la),
        };
        return etat as unknown as ReturnType<Dessin['page']['etat']>;
      },
    },
  };
}
