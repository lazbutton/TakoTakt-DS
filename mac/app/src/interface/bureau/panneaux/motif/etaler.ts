// SPREAD dans PATTERN : tant de coups (HITS) étalés sur tant de pas (OVER), l'euclidien. Les toucher fait entendre sans
// rien écrire (../../harmonie/etaler.ts) ; les tirer, ou la molette, changent ; un double clic remet ce qu'il proposait
// d'abord. Sur un kit, le fût choisi ; la mesure, celle où l'on écrit. Une boucle n'en a pas.
import { PAS_PAR_VARIATION } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { PAS } from '../../../textes/bras-pas';
import { ecriture } from '../../compo/etat.svelte';
import { ecrit, lue, pasDe } from '../../compo/loi';
import { bureau } from '../../etat.svelte';
import { etalement } from '../../harmonie/etaler';
import type { Actes, Contexte } from '../../page';
import type { Teinte } from '../../traits';
import { dessinerUneLigne, HAUTEUR, LARGEUR, RANG } from '../reglage/ligne';

/** En unités : le chemin d'un coup ou d'un pas de plus. */
const CRAN = 14;
/** Le geste en cours, et la valeur d'où il est parti. */
let mene: { readonly numero: number; readonly de: number } | null = null;

/** Où il se pose : ce bras, la mesure écrite sous le pas qu'on a touché, et le fût choisi d'un kit ; passé la longueur de ce
 * fût, celle qu'il redit là. */
function ici(): readonly [tranche: number, variation: number, fut: number | undefined] {
  const { vue: v, pas } = ecriture;
  const fut = ecriture.sorte === 'kit' ? futs.choisi : undefined;
  const k = v === null ? 0 : pasDe(ecrit(v, lue(v, fut ?? 0, pas)));
  return [atelier.piste, Math.floor(k / PAS_PAR_VARIATION), fut];
}
function ouvrir(): void {
  if (etalement.enCours() !== null) return;
  ecriture.lacher();
  etalement.ouvrir(...ici());
}

export function poserLEtalement(X: Contexte, x: number, y: number, teinte: Teinte): void {
  if (ecriture.vue === null || ecriture.sorte === 'tranche') return;
  const e = etalement.enCours();
  const montre = e ?? etalement.depart(...ici());
  const cases = [
    ['coups', PAS.coups, montre.coups, 1, montre.sur],
    ['sur', PAS.sur, montre.sur, 2, PAS_PAR_VARIATION],
  ] as const;
  for (const [i, [quoi, nom, valeur, bas, haut]] of cases.entries()) {
    const id = `spread.${quoi}`;
    const place = (valeur - bas) / Math.max(haut - bas, 1);
    const cx = x + i * LARGEUR;
    dessinerUneLigne(X, cx, y + (RANG - HAUTEUR) / 2, LARGEUR, { id, nom, choix: null, place, centre: 0, dit: `${valeur}`, vain: false }, teinte); // prettier-ignore
    const mener = (vers: number): void => etalement.changer(quoi, Math.min(Math.max(vers, bas), haut));
    const actes: Actes = {
      nom,
      curseur: 'ns-resize',
      nue: bureau.croix === id,
      molette: true,
      faire() {
        bureau.croix = id;
        ouvrir();
      },
      glisser(d, _, g) {
        bureau.croix = id;
        ouvrir();
        const la = etalement.enCours();
        if (la === null) return;
        if (mene?.numero !== g.numero) mene = { numero: g.numero, de: la[quoi] };
        mener(mene.de + Math.round(d / CRAN));
      },
      double: () => mener(etalement.depart(...ici())[quoi]),
    };
    X.cible(cx, y, LARGEUR, RANG, actes);
  }
}
