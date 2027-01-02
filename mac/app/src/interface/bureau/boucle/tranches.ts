// Les tranches d'une boucle : leur hauteur et leur sens, celles qu'on a prises ou les huit à la fois ; et SHUFFLE. Les lois
// sont celles de l'iPhone (../../bras/boucle/loi.ts, cases.ts). La hauteur et le sens sont à la tranche, pas au pas : jouée
// deux fois, elle sonne pareil les deux fois.
import { NOMBRES, reglage } from '../../../gen/registre';
import { longueurDuMotif, valeurDe, type Operation, type Projet } from '../../../modele';
import { leRuban } from '../../bras/boucle/cases';
import { lesCases, melanger as brasser, ouEst, ranger } from '../../bras/boucle/loi';
import { ensemble, montrer, placeDuReglage, regler, valeurALaPlace } from '../../bras/sound/montre';
import { atelier } from '../../etat/atelier.svelte';
import { nouveauGeste } from '../../composants/gestes';
import { BOUCLE as T } from '../../textes/bras-boucle';
import { ecriture } from '../compo/etat.svelte';
import { entendreUnFut } from '../compo/entendre';
import { auPas } from '../compo/loi';
import { rendre, tourner } from '../manettes/tour';
import type { Groupe, Montre } from '../panneaux/reglage/groupe';

type Id = 'fut_huit.accord' | 'fut_echantillon.sens';
export const TOUTES: readonly number[] = Array.from({ length: NOMBRES.futs }, (_, f) => f);
/** La marque des réglages de la boucle entière : les mêmes, pour une tranche, se montrent à côté. */
const ENTIERE = '@toutes';

/** Un réglage de ces tranches à la fois : il part de ce que dit la première, et les autres gardent leur écart ; le sens,
 * lui, devient le même partout. */
function deCelles(p: Projet, tranche: number, futs: readonly number[], id: Id, marque: string): Montre {
  const fut = futs[0] ?? 0;
  const sens = id === 'fut_echantillon.sens';
  const dessin = leRuban(tranche, sens ? 2 : -1, fut);
  const m = montrer(p, { tranche, rang: fut, id }, { nom: sens ? T.cases.sens : T.cases.hauteur, dessin });
  const r = reglage(id);
  const une = (q: Projet, rang: number): number => valeurDe(q, { tranche, rang, id });
  return {
    ...m,
    id: `${id}${marque}`,
    place: placeDuReglage(r, une(p, fut)),
    dit: sens ? (T.sens[m.place] ?? m.dit) : m.dit,
    ecrire(vers, depart): Operation | null {
      const avant = depart?.projet ?? p;
      const v = vers === depart?.place ? une(avant, fut) : valeurALaPlace(r, vers);
      const ecart = v - une(avant, fut);
      return ensemble(
        futs.flatMap((f) => {
          const w = Math.min(Math.max(sens && ecart !== 0 ? v : une(avant, f) + ecart, r.min), r.max);
          return w === une(p, f) ? [] : [regler({ tranche, rang: f, id }, w)];
        }),
      );
    },
  };
}
const remettreCelles =
  (tranche: number, futs: readonly number[]) =>
  (p: Projet, m: Montre): Operation | null =>
    ensemble(
      (m.id.endsWith(ENTIERE) || futs !== TOUTES ? futs : [m.adresse.rang])
        .map((rang) => ({ ...m.adresse, tranche, rang }))
        .filter((a) => valeurDe(p, a) !== reglage(a.id).defaut)
        .map((adresse): Operation => ({ op: 'regler', adresse, valeur: null })),
    );

/** VOLUME, PAN, PITCH, WAY : la boucle entière. */
export const laBoucleEntiere = (tranche: number): Groupe => ({
  lire: (p) => [
    montrer(p, { tranche, rang: 0, id: 'tranche.volume' }, { nom: T.cases.volume }),
    montrer(p, { tranche, rang: 0, id: 'tranche.pano' }, { nom: T.cases.pano }),
    deCelles(p, tranche, TOUTES, 'fut_huit.accord', ENTIERE),
    deCelles(p, tranche, TOUTES, 'fut_echantillon.sens', ENTIERE),
  ],
  remettre: remettreCelles(tranche, TOUTES),
});
/** PITCH et WAY de ces tranches-là ; à l'arrêt, la première s'entend. */
export const cesTranches = (tranche: number, futs: readonly number[]): Groupe => ({
  lire: (p) =>
    futs.length === 0
      ? []
      : (['fut_huit.accord', 'fut_echantillon.sens'] as const).map((id) => deCelles(p, tranche, futs, id, '')),
  remettre: remettreCelles(tranche, futs),
  apres: () => {
    if (!atelier.joue) entendreUnFut(tranche, futs[0] ?? 0);
  },
});
/** Les tranches que jouent ces pas, sans doublon. */
export function tranchesDe(cs: readonly number[]): readonly number[] {
  const v = ecriture.vue;
  return v === null ? [] : [...new Set(cs.map((c) => auPas(v, c).fut))];
}

/** Les cases qu'une section fait entendre, dans un autre ordre ; celles d'après, qu'elle ne lit pas, sont peut-être à une autre
 * section. Le morceau tourné met sa phrase au début, d'où qu'elle parte. */
function melangerLaPhrase(p: Projet, tranche: number, depart: number): Operation | null {
  const tourne = tourner(p, tranche, depart);
  const piste = tourne.pistes[tranche];
  if (piste === undefined) return null;
  const ou = ouEst(tourne, tranche, 0);
  const cases = lesCases(tourne, tranche, ou);
  const n = Math.min(Math.ceil(longueurDuMotif(piste) / ou.ecart), cases.length);
  const o = ranger(tourne, tranche, ou, [...brasser(cases.slice(0, n)), ...cases.slice(n)]);
  return o === null ? null : rendre(p, tourne, tranche, depart, o);
}
/** SHUFFLE : les huit cases de la phrase dans un autre ordre. */
export function melanger(): void {
  const { piste: tranche } = atelier;
  const dans = (p: Projet, depart: number): Operation | null => {
    if (ecriture.section !== null) return melangerLaPhrase(p, tranche, depart);
    const ou = ouEst(p, tranche, depart);
    return ranger(p, tranche, ou, brasser(lesCases(p, tranche, ou)));
  };
  if (ecriture.dans(tranche, dans, nouveauGeste())) ecriture.lacher();
}
