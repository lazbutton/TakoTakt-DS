// Le motif d'un bras : sa vitesse, son swing, ce que sa main tremble, son octave ; et ce que son type a en plus. Des
// réglages du registre, sous les mots de la maquette. Un arpège n'a pas de RATE : c'est SPEED, le même réglage.
import type { IdReglage } from '../../../../gen/registre';
import { aUnKit, sorteDe, type Projet } from '../../../../modele';
import { sansCadre } from '../../../bras/sound/epure';
import { dessinDe, montrer, type Montre } from '../../../bras/sound/montre';
import { PAS } from '../../../textes/bras-pas';
import { HARMONIE as T } from '../../../textes/bureau-harmonie';
import type { Groupe } from '../reglage/groupe';

const TOUS: readonly (readonly [IdReglage, string])[] = [
  ['motif.division', T.vitesse],
  ['motif.swing', T.swing],
  ['motif.humain', T.humain],
];
/** UP, DOWN, BOTH, RANDOM. Les deux derniers du registre feraient du bras des accords ou une basse : c'est TYPE qui le fait. */
const ORDRES = 4;
const OCTAVE = ['motif.octave', T.octave] as const;
function lesSiens(p: Projet, tranche: number): readonly (readonly [IdReglage, string])[] {
  // ENERGY et FILL EVERY d'un kit sont sous sa grille (../../compo/energie.ts). Il n'a pas d'octave.
  if (aUnKit(p, tranche)) return [];
  switch (sorteDe(p, tranche)) {
    case 'arpege':
      return [OCTAVE, ['motif.sens', PAS.cases.ordre], ['motif.octaves', PAS.cases.etendue]];
    case 'accords':
      return [OCTAVE, ['motif.egrenage', PAS.cases.egrenage]];
    default:
      return [OCTAVE];
  }
}
export const leMotif = (tranche: number): Groupe => ({
  lire: (p) =>
    p.pistes[tranche] === undefined
      ? []
      : [...TOUS, ...lesSiens(p, tranche)].map(([id, nom]): Montre => {
          const adresse = { tranche, rang: 0, id };
          const d = dessinDe(p, adresse);
          const m = montrer(p, adresse, { nom, dessin: { ...d, dessin: sansCadre(d.page.ecran) } });
          return { ...m, id, ...(id === 'motif.sens' ? { choix: ORDRES, dit: PAS.ordres[m.place] ?? m.dit } : {}) };
        }),
});
