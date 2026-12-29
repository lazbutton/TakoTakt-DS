// Les effets d'une tranche, une ligne chacun : son rond l'allume ou l'éteint, son nom mène à sa page dans SOUND, son trait
// dose ce qu'on en entend (sa part, comme dans COMPO). Dessous, en poser un de plus. `effetsEnLigne` de la maquette
// (outils/maquettes_bureau/source/pieces.js). COMPO a les siens, pour le bras choisi (../sound/enLigne.ts) ;
// ceux-ci vont à toute tranche, un retour et ce qui sort compris.
import type { Effet } from '../../../modele';
import { eteindre } from '../../bras/sound/chaine';
import { montrer } from '../../bras/sound/montre';
import { effetDe, estAllume, estUnPlugin, nomDe, partDe, PLACES } from '../../etabli/pieces/chaine/loi';
import { atelier } from '../../etat/atelier.svelte';
import { EFFETS_COURTS } from '../../textes/bras-sound';
import { MIX as T } from '../../textes/bureau-mix';
import { uneLigne } from '../mix/colonnes';
import type { Contexte } from '../page';
import type { Groupe } from '../panneaux/reglage/groupe';
import { CLAIR, coupe, court, ETEINT, FAIBLE, lib, MOT, plus, voyant, type Teinte } from '../traits';

export interface OptionsDesEffets {
  readonly teinte: Teinte | null;
  /** Ce qu'on fait de son nom, et du + ; null : rien encore, ils ne se touchent pas. « place » : la première libre pour un
   * effet de plus. */
  readonly ouvrir: ((place: number) => void) | null;
  /** Ceux qu'on ne montre pas : MIX tait les siens, qui ont déjà leur réglage au-dessus. */
  readonly sauf?: (e: Effet) => boolean;
}
const [RANGEE, NOM, DOSE] = [28, 30, 92] as const;

/** Sa dose, en réglage que la ligne sait mener. */
const laDose = (tranche: number, place: number, sorte: string): Groupe => {
  const id = partDe(sorte);
  return { lire: (p) => (id === null ? [] : [{ ...montrer(p, { tranche, rang: place, id }), id: `dose ${place}` }]) };
};

/** Dans une boîte « l » × « h ». Trop nombreux pour elle, ils se serrent. */
export function effetsEnLigne(X: Contexte, tranche: number, l: number, h: number, o: OptionsDesEffets): void {
  const { E } = X;
  const p = atelier.projet;
  const siens = Array.from({ length: PLACES }, (_, place) => ({ place, e: effetDe(p, tranche, place) }));
  const la = siens.flatMap(({ place, e }) => (e === null || o.sauf?.(e) === true ? [] : [{ place, e }]));
  const libre = siens.findLastIndex((x) => x.e !== null) + 1;
  const place = libre < PLACES ? libre : siens.findIndex((x) => x.e === null);
  const r = Math.min(RANGEE, h / (la.length + 1));
  for (const [k, { place: i, e }] of la.entries()) {
    const m = (k + 0.5) * r;
    const allume = estAllume(p, tranche, i);
    voyant(E, 12, m, allume, o.teinte);
    X.cible(0, k * r, 24, r, { nom: `allumer l’effet ${i + 1}`, faire: () => basculer(tranche, i) });
    const nom = coupe(court(EFFETS_COURTS[e.sorte]?.[0] ?? nomDe(e), 24), l - NOM - DOSE - 16, 1.5);
    lib(E, NOM, m - 4, nom, { n: allume ? CLAIR : FAIBLE });
    const { ouvrir } = o;
    if (ouvrir !== null) X.cible(NOM - 4, k * r, l - NOM - DOSE - 8, r, { nom: `ouvrir l’effet ${i + 1}`, faire: () => ouvrir(i) }); // prettier-ignore
    // Un plugin a ses huit réglages, pas une dose.
    if (!estUnPlugin(e)) uneLigne(X, laDose(tranche, i, e.sorte), `dose ${i}`, `dose de l’effet ${i + 1}`, l - DOSE - 5, k * r, DOSE, r, allume ? o.teinte : null, false); // prettier-ignore
  }
  const { ouvrir } = o;
  if (place < 0) return;
  const m = (la.length + 0.5) * r;
  plus(E, 12, m, ouvrir === null ? ETEINT : CLAIR, 4);
  lib(E, NOM, m - 4, T.ajouterUnEffet, { n: ouvrir === null ? ETEINT : MOT });
  if (ouvrir !== null) X.cible(0, la.length * r, 150, r, { nom: 'ajouter un effet', faire: () => ouvrir(place) });
}
function basculer(tranche: number, place: number): void {
  const p = atelier.projet;
  const adresse = { tranche, rang: place, id: 'emplacement.actif' } as const;
  // « eteindre » laisse les plugins à l'iPhone, qui n'en a pas ; ici ils s'éteignent comme les autres.
  const o = eteindre(p, tranche, place) ?? { op: 'regler', adresse, valeur: estAllume(p, tranche, place) ? 0 : 1 };
  atelier.faire(o);
}
