// La ligne d'état, au-dessus des notes : ce que vaut la sélection ; sans rien de pris, le nom des accords, chacun où il tombe.
// Au bout, VEL déplie les forces, et la petite carte quand on a grossi.
import { sorteDe } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { REPERES as T } from '../../../textes/compose-grille';
import { bureau } from '../../etat.svelte';
import type { Contexte } from '../../page';
import { BLANC, bouton, CLAIR, coupe, largeurNombre, lib, MOT, nombre } from '../../traits';
import { ecriture } from '../etat.svelte';
import { teinteDuBras } from '../grille';
import { zoom } from '../zoom.svelte';
import { laCarte } from './carte';
import { reperes } from './choix.svelte';
import { ceQueVaut } from './lois';
import { moment } from './moment.svelte';
import { gaucheDeLaCarte, VEL } from './place';

/** Le nom d'un accord, en lettres fines : les petites capitales confondent « m7 » et « M7 ». */
const NOM = 1;
/** BEHIND remet un bras derrière, quand il n'y en a aucun. */
const DERRIERE = 46;

export function ligneDEtat(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const v = ecriture.vue;
  if (v === null) return;
  const teinte = teinteDuBras(v.tranche);
  const enLignes = v.sorte === 'note' || v.sorte === 'degre';
  let bout = l;
  if (enLignes) {
    bouton(X, l - VEL, 0, VEL, h, T.force, () => (reperes.forces = !reperes.forces), {
      nom: 'montrer les forces',
      la: reperes.forces,
      teinte,
      z: 1.25,
      n: MOT + 2,
    });
    bout = l - VEL;
  }
  const grossi = zoom.grossi(v.tranche, v.n);
  if (grossi) {
    bout = gaucheDeLaCarte(l);
    laCarte(X, bout, h, v, ecriture.notes, teinte);
  } else if (reperes.dessous === null) {
    bout = l - VEL - DERRIERE - 4;
    bouton(X, bout, 0, DERRIERE, h, T.derriere, () => (reperes.choisit = true), {
      nom: 'remettre un filigrane',
      z: 1.25,
      n: MOT + 2,
    });
  }
  bout -= 10;

  const prises = new Set(ecriture.sel);
  const dit = ceQueVaut(
    v.sorte,
    ecriture.notes.filter((x) => prises.has(x.c)),
  );
  if (dit !== '') return void lib(E, 0, h / 2 - 3.2, coupe(dit, bout), { n: BLANC });
  // Les accords se nomment dans leurs propres pavés. COMPOSE a sa règle, à la même place, tant qu'on n'a pas grossi.
  if (sorteDe(atelier.projet, v.tranche) === 'accords' || (bureau.lieu !== 'compo' && !grossi)) return;
  const f = zoom.fenetre(v.tranche, v.n);
  const w = l / f.large;
  const { accords, ici } = moment;
  for (const [i, a] of accords.entries()) {
    const x = Math.max((a.k - f.de) * w, 0);
    const fin = Math.min((a.fin - f.de) * w, bout);
    const z = Math.min(NOM, (fin - x - 5) / largeurNombre(a.nom, 2, 1));
    if (z < 0.7) continue;
    nombre(E, x + 1, h / 2 - 4.5 * z, a.nom, { z, n: i === ici ? BLANC : CLAIR - 2 });
  }
}
