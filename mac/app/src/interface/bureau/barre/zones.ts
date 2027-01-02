// Les zones de la barre du haut (../barre.ts). La fenêtre les prend d'ici, dans tous les lieux. Chacune ne se refait que
// pour ce qu'elle écrit : le premier rang au pas, ce qui avance à part. Sous la barre, la frise a sa place dans `P.frise`
// quand le lieu la demande (`frise` de ses besoins). Elles dessinent dans les unités de la fenêtre.
import { barre, laLecture } from '../barre';
import { bureau } from '../etat.svelte';
import type { Contexte, Place, Zone } from '../page';
import { BARRE } from '../place';
import { ceQuiSort, lesBras, lesDecrochages, laSection, laSuivante, leTemps, leTrait } from './bas';
import { laColonne } from './charge';
import { laBarre } from './etat.svelte';
import { laFrise, laTete } from './frise';
import { colonneDroite, deLaSection, LARGE_DU_TRAIT, laSortie, lesTrous, leTemps as ouEstLeTemps, rangs } from './loi';

export function zonesDeLaBarre(P: Place): readonly Zone[] {
  const { L, ligne: m, debut } = P;
  const { bas, trait } = rangs(m);
  /** Une zone qui dessine en unités de la fenêtre. */
  const zone = (nom: string, x: number, y: number, l: number, h: number, faire: (X: Contexte) => void): Zone => ({
    nom,
    x,
    y,
    l,
    h,
    dessiner: (X) => X.dans(-x, -y, faire),
  });
  const colonne = colonneDroite(L);
  const [temps, sortie, trous] = [ouEstLeTemps(L), laSortie(L), lesTrous(L)];
  const apres = debut + LARGE_DU_TRAIT + 12;
  const fin = debut + deLaSection(L, debut);
  const second = [
    zone('barre-section', debut, bas, LARGE_DU_TRAIT + 4, trait - 1.5 - bas, laSection),
    zone('barre-trait', debut, trait - 1.5, LARGE_DU_TRAIT + 4, 3, leTrait),
    // Dans LIVE, la scène qui attend est écrite en grand juste dessous, et sur la frise.
    ...(bureau.lieu === 'live' && bureau.feuille === null
      ? []
      : [zone('barre-suivante', apres, bas, fin - apres, BARRE - bas, (X) => laSuivante(X, apres, fin - apres))]),
    zone('barre-trous', trous.x, bas, trous.l, BARRE - bas, (X) => lesDecrochages(X, trous.x + trous.l)),
  ];
  const droite =
    laBarre.detail && laBarre.chargeSue
      ? [
          zone('barre-bras', sortie.x, bas, temps.x + temps.l - sortie.x, BARRE - bas, (X) =>
            lesBras(X, sortie.x, temps.x + temps.l - sortie.x),
          ),
        ]
      : [
          zone('barre-sortie', sortie.x, bas, sortie.l, BARRE - bas, (X) => ceQuiSort(X, sortie.x, sortie.l)),
          zone('barre-temps', temps.x, bas, temps.l, BARRE - bas, (X) => leTemps(X, temps.x + temps.l)),
        ];
  const frise = P.frise;
  return [
    zone('barre', 0, 0, colonne.x, bas, barre),
    zone('barre-charge', colonne.x, 0, colonne.l, BARRE, laColonne),
    zone('barre-lecture', colonne.x + colonne.l, 0, L - colonne.x - colonne.l, bas, laLecture),
    ...second,
    ...droite,
    ...(frise === null
      ? []
      : [
          { nom: 'barre-frise', ...frise, dessiner: laFrise },
          { nom: 'barre-tete', ...frise, dessus: true as const, dessiner: laTete },
        ]),
  ];
}
