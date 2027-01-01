// Les cases d'un kit : celles du kit entier (son volume, son énergie), et les huit molettes d'un seul fût. Les huit du kit
// sont dans instrument.ts, avec celles d'un instrument : ce sont ses macros.
import { reglage, versNorme, type IdReglage } from '../../../gen/registre';
import {
  appliquer,
  HUIT_DU_FUT,
  HUIT_D_UN_KIT,
  joueTelQuel,
  nomDeLaPiste,
  valeurDe,
  VIDE,
  type Operation,
  type Projet,
  type RangDesHuit,
  type Reglages,
} from '../../../modele';
import { auMilieu, ecartPourLaPlace, placeDesHuit, sansEffet } from '../../../modele/futs/huit';
import { passerEnCouches } from '../../ecrans/batterie/fut';
import { court } from '../../pupitre/ecrans/lettres.js';
import { pageDUnFut } from '../../pupitre/pages';
import type { Case } from './instrument';
import { epure, sansCadre } from './epure';
import {
  dessinDe,
  dire,
  ensemble,
  montrer,
  nomDuReglage,
  regler,
  surLaMolette,
  type Dessin,
  type Montre,
} from './montre';

/** VOLUME, PAN, ENERGY, FILL : sous les kits, une seule rangée. */
export const casesDuKit = (p: Projet, tranche: number): readonly Case[] =>
  (['tranche.volume', 'tranche.pano', 'motif.energie', 'motif.relance'] as const).map((id) =>
    montrer(p, { tranche, rang: 0, id }),
  );

export const reglagesDuFut = (p: Projet, tranche: number, fut: number): Reglages =>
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
/** RUMBLE, sur la nef de la réverbe : c'est elle, le kick dans une grande salle. Par molette du dessin : DUCK où elle dit son
 * type, CUTOFF sa taille (ce qui passe l'agrandit), LENGTH son déclin, RUMBLE sa part. */
const NEF = epure('cathedrale');
const DE_LA_NEF = ['creux', 'coupure', 'duree', 'quantite'] as const;
/** Sa forme : des arcs en pointe. */
const EGLISE = 4;
/** La taille où « 366 » et « 100 » tiennent côte à côte. */
const TROIS_CHIFFRES = 3;
function laNef(tranche: number, molette: number): Dessin {
  const a = (nom: (typeof DE_LA_NEF)[number]) => ({ tranche, rang: 0, id: `grondement.${nom}` as const });
  const noms = DE_LA_NEF.map((nom) => nomDuReglage(reglage(a(nom).id)).toUpperCase());
  const ecrits = (q: Projet): readonly string[] =>
    DE_LA_NEF.map((nom) => dire(reglage(a(nom).id), valeurDe(q, a(nom))));
  return {
    dessin: NEF,
    ecrits,
    page: {
      ecran: 'cathedrale',
      molette,
      tranche,
      cle: `cathedrale ${tranche} grondement`,
      noms: () => noms,
      etat(q) {
        const coupure = reglage(a('coupure').id);
        const taille = Math.round(100 * versNorme(coupure, valeurDe(q, a('coupure'))));
        const v = [EGLISE, taille, valeurDe(q, a('duree')) / 1000, Math.round(valeurDe(q, a('quantite')))];
        return {
          v,
          piste: court(nomDeLaPiste(q, tranche)),
          noms,
          ecrits: ecrits(q),
          titre: noms.at(-1) ?? '',
          corps: TROIS_CHIFFRES,
        };
      },
    },
  };
}
/** RUMBLE : la traîne du kick dans une grande pièce. Sans elle, ses trois autres réglages ne feraient rien. */
export function casesDuGrondement(p: Projet, tranche: number): readonly Montre[] {
  const muet = valeurDe(p, { tranche, rang: 0, id: 'grondement.quantite' }) === 0;
  return (['quantite', 'coupure', 'duree', 'creux'] as const).map((nom) =>
    montrer(
      p,
      { tranche, rang: 0, id: `grondement.${nom}` },
      { dessin: laNef(tranche, DE_LA_NEF.indexOf(nom)), vain: muet && nom !== 'quantite' },
    ),
  );
}
/** Trois unités pour chacun des cent vingt-huit pas : sept contre onze se visent. */
const AU_PAS = 384;
/** Ce qu'un fût a dans le jeu du kit : le tour qu'il fait à lui, son retard, ceux qui le coupent. */
export function casesDuJeu(p: Projet, tranche: number, fut: number, sous?: Dessin): readonly Montre[] {
  const dessin = sous ?? { page: pageDUnFut(tranche, fut, -1) };
  // Les vagues du kit : elles montrent le tour, sans écrire sa longueur.
  const tour = surLaMolette(dessinDe(p, { tranche, rang: fut, id: 'fut_jeu.longueur' }), -1);
  const une = (id: IdReglage, d: Dessin): Montre => montrer(p, { tranche, rang: fut, id }, { dessin: d });
  return [
    { ...une('fut_jeu.longueur', sous ?? { ...tour, dessin: sansCadre(tour.page.ecran) }), auPas: AU_PAS },
    une('fut_jeu.decalage', dessin),
    une('fut.groupe', dessin),
  ];
}
/** Tout ce fût tel qu'il était : les couches s'en vont avec la molette. */
export function rendre(p: Projet, avant: Projet, tranche: number, fut: number): Operation | null {
  const [ici, la] = [reglagesDuFut(p, tranche, fut), reglagesDuFut(avant, tranche, fut)];
  return ensemble(
    [...new Set([...Object.keys(ici), ...Object.keys(la)])].flatMap((cle): readonly Operation[] => {
      if (ici[cle] === la[cle]) return [];
      const adresse = { tranche, rang: fut, id: cle as IdReglage };
      return [{ op: 'regler', adresse, valeur: cle in la ? valeurDe(avant, adresse) : null }];
    }),
  );
}
