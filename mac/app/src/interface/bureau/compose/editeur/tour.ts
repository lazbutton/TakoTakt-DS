// LOOPS d'un fût, dans COMPOSE : le fût fait ce tour dans toutes les sections, et chacune garde ses frappes. Écrit tel quel, le
// réglage ferait lire au fût la mesure d'après, qui est à une autre section (allongerLeFut, modele/sections.ts).
//
// Comme la longueur de la phrase (../../compo/actes.ts), le geste repart à chaque mouvement du morceau où il a commencé : tirer
// loin puis revenir ne laisse rien de rangé autrement. Sans la place, LOOPS s'arrête à la dernière mesure qui tient.
import {
  allongerLeFut,
  appliquer,
  ceQuiSEfface,
  differences,
  estUneBoucle,
  PAS_PAR_VARIATION,
  valeurDe,
  type Operation,
  type Projet,
} from '../../../../modele';
import { nouveauGeste } from '../../../composants/gestes';
import { atelier } from '../../../etat/atelier.svelte';
import type { Groupe, Montre } from '../../panneaux/reglage/groupe';
import { avis } from './avis.svelte';
import { quiChangent } from './ecrire';
import { sectionEcrite } from './ou';

const LOOPS = 'fut_jeu.longueur';

/** Le geste en cours : d'où il part, et ce qu'il a fait du morceau. */
let geste: { readonly numero: number; readonly avant: Projet; readonly apres: Projet } | null = null;
/** D'où part ce que vient de rendre « ecrire ». */
let prevu: { readonly avant: Projet; readonly tranche: number } | null = null;

/** Ce qui tient, de ce tour au plus proche : lui, puis une mesure de moins à chaque fois. null : rien de plus qu'aujourd'hui. */
function auPlusPres(p: Projet, { tranche, rang }: Montre['adresse'], pas: number): Operation | null {
  for (let vers = pas; ; vers = (Math.ceil(vers / PAS_PAR_VARIATION) - 1) * PAS_PAR_VARIATION) {
    const o = allongerLeFut(p, tranche, rang, vers);
    if (o !== null) return o;
    if (vers <= PAS_PAR_VARIATION) return null;
  }
}
/** « o » écrit LOOPS tel quel : la même chose, chaque section gardant la sienne. */
function chezElles(p: Projet, a: Montre['adresse'], o: Operation | null, depart?: Montre): Operation | null {
  if (o === null || sectionEcrite() === null || estUneBoucle(p, a.tranche)) return o;
  const pas = valeurDe(appliquer(p, o).projet, a);
  const avant = geste !== null && geste.avant === depart?.projet && geste.apres === p ? geste.avant : p;
  const op = valeurDe(avant, a) === pas ? null : auPlusPres(avant, a, pas);
  if (op === null && valeurDe(avant, a) !== pas) return null;
  // (Des valeurs, pas des réglages : un champ qui tape la sienne par-dessus laisserait celle qui ne tient pas.)
  const noeuds = differences(op === null ? avant : appliquer(avant, op).projet, p);
  prevu = { avant, tranche: a.tranche };
  return noeuds.length === 0 ? null : { op: 'remettre', noeuds };
}
function note(): void {
  const section = sectionEcrite();
  if (prevu === null || section === null) return;
  const { avant, tranche } = prevu;
  const numero = geste?.avant === avant ? geste.numero : nouveauGeste();
  geste = { numero, avant, apres: atelier.projet };
  prevu = null;
  avis.oublier(numero);
  avis.efface(
    section,
    tranche,
    numero,
    ceQuiSEfface(avant, atelier.projet, tranche, section),
    quiChangent(avant, atelier.projet, tranche, section),
  );
}

/** Ce groupe, où LOOPS passe par là. */
export function avecLeTour(g: Groupe): Groupe {
  const { remettre, apres } = g;
  return {
    ...g,
    lire: (p) =>
      g
        .lire(p)
        .map((m) =>
          m?.adresse.id === LOOPS
            ? { ...m, ecrire: (place, depart) => chezElles(p, m.adresse, m.ecrire(place, depart), depart) }
            : m,
        ),
    ...(remettre === undefined
      ? {}
      : {
          remettre: (p, m, repere) =>
            m.adresse.id === LOOPS ? chezElles(p, m.adresse, remettre(p, m, repere)) : remettre(p, m, repere),
        }),
    apres() {
      note();
      apres?.();
    },
  };
}
