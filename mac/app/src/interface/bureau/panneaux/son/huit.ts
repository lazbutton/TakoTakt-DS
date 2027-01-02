// Les huit molettes d'un bras, les mêmes sur tous les sons (modele/huit.ts) : celles de son instrument, ou celles du fût
// choisi de son kit. Leurs cases sont celles de l'iPhone ; ici, ce que la souris demande en plus : où chacune se repose.
import { lesHuitCases } from '../../../bras/sound/instrument';
import { casesDuFut } from '../../../bras/sound/kit';
import { regler } from '../../../bras/sound/montre';
import { redire } from '../../../etabli/sections/sound/etapes/kit/gestes.svelte';
import { passerEnCouches } from '../../../ecrans/batterie/fut';
import { appliquer, joueTelQuel, valeurDe, type Projet, type Son } from '../../../../modele';
import { filsDeMacro, poserLesMacros, sansMacro } from '../../../../modele/macros';
import { banque } from '../../banque/etat.svelte';
import type { Case, Groupe } from '../reglage/groupe';

/** Où cette macro ne change rien au son : 0, 50 ou 100, d'après le décalage de ses fils (modele/macros.ts). */
export function reposDeLaMacro(son: Son, rang: number): number {
  const decalage = filsDeMacro(son, rang)
    .map((i) => son.fils[i]?.reglages['fil.decalage'])
    .find((x) => typeof x === 'number');
  return decalage === undefined ? 0 : Math.min(Math.max(-decalage, 0), 100);
}

/** Celles de l'instrument de cette tranche. Un son d'avant les macros les reçoit au premier geste, du même « défaire » ;
 * jusque-là, elles se montrent à zéro, et se touchent. */
export const lesHuitDuSon = (tranche: number): Groupe => ({
  lire(p) {
    const son = p.pistes[tranche]?.son;
    if (son === undefined) return [];
    const cases = lesHuitCases(p, tranche, false);
    return sansMacro(son) ? cases.map((m) => m && { ...m, vain: false }) : cases;
  },
  remettre(p, m) {
    const son = p.pistes[tranche]?.son;
    if (son === undefined) return null;
    const repos = reposDeLaMacro(son, m.adresse.rang);
    return valeurDe(p, m.adresse) === repos ? null : regler(m.adresse, repos);
  },
  // On essaie un son de la banque : toucher à une molette, c'est le prendre.
  avant: (p: Projet) => banque.aPrendre ?? poserLesMacros(p, tranche),
});

const [ACCORD, BRUIT, LARGEUR] = [0, 3, 6] as const;
/** Celles d'un fût : des écarts autour de son son. Elles se reposent là où il est, tel qu'on l'a pris. */
export const lesHuitDuFut = (tranche: number, fut: number): Groupe => ({
  lire(p) {
    const r = p.pistes[tranche]?.futs[fut]?.reglages;
    if (r === undefined) return [];
    // TUNE compte en demi-tons ; les autres, d'un bout à l'autre de ce qu'on entend : sans unité.
    const cases = casesDuFut(p, tranche, fut).map((m, k): Case => m && { ...m, unite: k === ACCORD ? 'st' : '' });
    if (!joueTelQuel(r)) return cases;
    // Un son de la DS passe en couches au premier geste. S'il n'y a alors pas de bruit à élargir, WIDTH ne ferait rien :
    // elle se montre éteinte tout de suite, et NOISE l'allume.
    const passe = appliquer(p, passerEnCouches(tranche, fut, r)).projet;
    const sansBruit = casesDuFut(passe, tranche, fut)[BRUIT]?.place === 0;
    return cases.map((m, rang) => (m !== null && rang === LARGEUR && sansBruit ? { ...m, vain: true } : m));
  },
  // On essaie un kit de la banque : toucher à ses réglages, c'est le prendre.
  avant: () => banque.aPrendre,
  apres: redire,
});
