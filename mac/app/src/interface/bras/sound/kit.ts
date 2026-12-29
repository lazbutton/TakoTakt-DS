// Les cases d'un kit : celles du kit entier (son volume, son énergie), et les huit molettes d'un seul fût. Les huit du kit
// sont dans instrument.ts, avec celles d'un instrument : ce sont ses macros.
import type { IdReglage } from '../../../gen/registre';
import {
  appliquer,
  HUIT_DU_FUT,
  HUIT_D_UN_KIT,
  joueTelQuel,
  valeurDe,
  VIDE,
  type Operation,
  type Projet,
  type RangDesHuit,
  type Reglages,
} from '../../../modele';
import { auMilieu, ecartPourLaPlace, placeDesHuit, sansEffet } from '../../../modele/futs/huit';
import { passerEnCouches } from '../../ecrans/batterie/fut';
import { pageDUnFut } from '../../pupitre/pages';
import type { Case } from './instrument';
import { ensemble, montrer, regler, type Montre } from './montre';

/** VOLUME, PAN, ENERGY, FILL : sous les huit kits, une seule rangée. */
export const casesDuKit = (p: Projet, tranche: number): readonly Case[] =>
  (['tranche.volume', 'tranche.pano', 'motif.energie', 'motif.relance'] as const).map((id) =>
    montrer(p, { tranche, rang: 0, id }),
  );

const reglagesDuFut = (p: Projet, tranche: number, fut: number): Reglages =>
  p.pistes[tranche]?.futs[fut]?.reglages ?? VIDE;

/** Le fût tel que le premier geste le laissera : un son de la DS joué tel quel passe alors en couches. C'est là qu'on voit si
 * une molette y ferait quelque chose : WIDTH écarte le bruit, et beaucoup n'en ont pas. */
function reglagesUneFoisTourne(p: Projet, tranche: number, fut: number): Reglages {
  const r = reglagesDuFut(p, tranche, fut);
  if (!joueTelQuel(r)) return r;
  return reglagesDuFut(appliquer(p, passerEnCouches(tranche, fut, r)).projet, tranche, fut);
}
/** Les huit molettes de ce fût : des écarts autour de son son, qui se lisent là où ils le mènent. */
export function casesDuFut(p: Projet, tranche: number, fut: number): readonly Case[] {
  const vaines = reglagesUneFoisTourne(p, tranche, fut);
  return HUIT_DU_FUT.map((id, i): Montre => {
    const rang = i as RangDesHuit;
    const adresse = { tranche, rang: fut, id };
    const r = reglagesDuFut(p, tranche, fut);
    const place = placeDesHuit(r, rang);
    const accord = Math.round((place - 0.5) * 48);
    return {
      ...montrer(p, adresse, { nom: HUIT_D_UN_KIT[rang], dessin: { page: pageDUnFut(tranche, fut, rang) } }),
      place,
      centre: auMilieu(rang) ? 0.5 : 0,
      dit: rang === 0 ? `${accord > 0 ? '+' : ''}${accord}` : String(Math.round(place * 100)),
      vain: sansEffet(vaines, rang) === 'sansBruit',
      ecrire(vers, depart) {
        if (vers === depart?.place) return rendre(p, depart.projet, tranche, fut);
        // Un son de la DS joué tel quel ignore ses molettes : il passe en couches, dans la même annulation.
        const couches: readonly Operation[] = joueTelQuel(r) ? [passerEnCouches(tranche, fut, r)] : [];
        const apres = couches.reduce((q, o) => appliquer(q, o).projet, p);
        const la = reglagesDuFut(apres, tranche, fut);
        const ecart = ecartPourLaPlace(la, rang, vers);
        return ensemble([...couches, ...(la[id] === ecart ? [] : [regler(adresse, ecart)])]);
      },
    };
  });
}
/** Tout ce fût tel qu'il était : les couches s'en vont avec la molette. */
function rendre(p: Projet, avant: Projet, tranche: number, fut: number): Operation | null {
  const [ici, la] = [reglagesDuFut(p, tranche, fut), reglagesDuFut(avant, tranche, fut)];
  return ensemble(
    [...new Set([...Object.keys(ici), ...Object.keys(la)])].flatMap((cle): readonly Operation[] => {
      if (ici[cle] === la[cle]) return [];
      const adresse = { tranche, rang: fut, id: cle as IdReglage };
      return [{ op: 'regler', adresse, valeur: cle in la ? valeurDe(avant, adresse) : null }];
    }),
  );
}
