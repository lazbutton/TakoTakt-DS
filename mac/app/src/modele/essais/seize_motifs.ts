// Pour les essais : un morceau de seize sections où chacun des huit bras joue un motif de deux mesures à lui dans chacune (S831).
// À la croche, une lettre dure deux mesures : il y en a seize, A à P, une par section. (À la double croche, un bras en garde huit.)
import type { IdReglage } from '../../gen/registre';
import { appliquer, type Operation } from '../operations';
import { aUnKit } from '../pistes';
import { pasDe } from '../operations';
import { auMorceau, projetNeuf, rangDeFrappe, type Pas, type Projet } from '../projet';
import { PAS_PAR_VARIATION, variationDeScene } from '../variations';

export const SECTIONS = 16;
export const MESURES = 2;
const CROCHE = 1;

/** Où il joue : au quart, ou juste après ; quatre quarts, deux places : seize motifs, et deux bras n'ont pas le même. */
const places = (bras: number, motif: number): readonly number[] =>
  [0, 1, 2, 3].map((q) => 4 * q + ((motif >> q) & 1) + (bras % 3 === 2 ? 1 : 0));

/** « lettre » : celle que joue la section, et où son motif est écrit ; « motif » : lequel. D'office, à chacune le sien. */
export function seizeMotifs(
  lettre = (section: number): number => section,
  motif = (section: number): number => section,
): Projet {
  let p = projetNeuf('Seize motifs');
  const faire = (...l: readonly Operation[]): void => {
    for (const o of l) p = appliquer(p, o).projet;
  };
  const duMorceau = (id: IdReglage, valeur: number, rang = 0): Operation => ({
    op: 'regler',
    adresse: auMorceau(id, rang),
    valeur,
  });
  faire(
    { op: 'ajouter_piste', sorte: 'basse' },
    { op: 'ajouter_piste', sorte: 'batterie' },
    { op: 'ajouter_piste', sorte: 'melodie' },
    duMorceau('morceau.tempo', 240),
    duMorceau('morceau.repart', 1),
    duMorceau('morceau.nb_scenes', SECTIONS),
    ...Array.from({ length: SECTIONS }, (_, s) => duMorceau('scene.cycle', MESURES, s)),
  );
  for (const [bras, tranche] of p.places.entries()) {
    const variation = variationDeScene(tranche);
    if (variation === null) throw new Error('pas une piste');
    const kit = aUnKit(p, tranche);
    const duBras = (id: IdReglage, valeur: number): Operation => ({ op: 'regler', adresse: { tranche, rang: 0, id }, valeur }); // prettier-ignore
    faire(duBras('motif.division', CROCHE), duBras('motif.longueur', PAS_PAR_VARIATION), duBras('motif.humain', 20));
    for (let s = 0; s < SECTIONS; s++) {
      const [ici, m] = [lettre(s), motif(s)];
      faire(duMorceau(variation, ici + 1, s));
      for (const [i, k] of places(bras, m).entries()) {
        const [rang, chance] = [ici * PAS_PAR_VARIATION + k, i === 3 ? 60 : 100];
        // prettier-ignore
        const pas: Pas = kit
          ? pasDe({ 'frappe.actif': 1, 'frappe.velocite': 70 + 3 * m, 'frappe.chance': chance })
          : pasDe({ 'pas.actif': 1, 'pas.note': 48 + bras + m, 'pas.degre': m % 5, 'pas.duree': 1 + (i % 2), 'pas.chance': chance });
        faire({ op: 'poser_pas', tranche, rang: kit ? rangDeFrappe((bras + i) % 8, rang) : rang, pas: [pas] });
        if (i !== 1) continue;
        const cible = kit ? 'tranche.pano' : 'filtre1.coupure';
        faire({ op: 'verrouiller', tranche, pas: kit ? rangDeFrappe((bras + i) % 8, rang) : rang, cible, valeur: kit ? 5 * m - 40 : 400 + 200 * m }); // prettier-ignore
      }
    }
  }
  return p;
}
