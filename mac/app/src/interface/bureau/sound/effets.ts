// Les effets d'un bras, sans écran : les vingt-six par famille, en poser un, le ranger, le changer, l'ôter ; et tous ses
// réglages, les quatre de son dessin d'abord. Ce qu'il déplace est une opération du modèle : ce qui visait un effet (un
// LFO, un pas) le suit, et part avec lui quand on l'ôte.
import { REGLAGES, type Reglage } from '../../../gen/registre';
import { valeurDe, type Effet, type Operation, type Projet } from '../../../modele';
import { casesDeLEffet as lesQuatre, dessinDeLaPlace, eteindre } from '../../bras/sound/chaine';
import { ensemble, montrer, surLaMolette } from '../../bras/sound/montre';
import { deplacer, effetDe, estUnPlugin, PLACES, poser } from '../../etabli/pieces/chaine/loi';
import { SOUND as T } from '../../textes/bureau-sound';
import type { Case } from '../panneaux/reglage/groupe';

export type Famille = keyof typeof T.familles;
/** Chacun dans une famille, une seule : ce qu'on cherche quand on dit « il manque du corps », « de la place »… */
export const FAMILLES: Readonly<Record<Famille, readonly string[]>> = {
  eq: ['egaliseur', 'fx_filtre', 'exciteur', 'resonateur'],
  comp: ['compresseur', 'multibande', 'limiteur', 'porte', 'pompe'],
  dirt: ['saturation', 'distorsion', 'pli', 'bits', 'anneau'],
  space: ['reverbe', 'gel', 'largeur'],
  echo: ['echo', 'grains'],
  move: ['chorus', 'flanger', 'phaser', 'rotatif', 'tremolo', 'vibrato', 'hachoir'],
};

// --- Changer la chaîne --------------------------------------------------------------------------------

export interface Fait {
  readonly operation: Operation;
  /** Où il est alors. */
  readonly emplacement: number;
}
/** Pose cet effet juste après cet emplacement (−1 : en tête ; null : au bout) ; null : la chaîne est pleine. */
export function inserer(p: Projet, tranche: number, apres: number | null, effet: Effet): Fait | null {
  const vide = (i: number): boolean => effetDe(p, tranche, i) === null;
  const rangs = Array.from({ length: PLACES }, (_, i) => i);
  const libres = rangs.filter(vide);
  if (libres.length === 0) return null;
  const s = apres ?? rangs.findLast((i) => !vide(i)) ?? -1;
  // Une place vide juste après, sans personne entre les deux : rien à pousser.
  const la = libres.find((i) => i > s);
  if (la !== undefined && rangs.slice(s + 1, la).every(vide))
    return { operation: poser(tranche, la, effet), emplacement: la };
  // Sinon il se pose où il peut, et se range : ceux d'entre les deux se poussent d'un cran.
  const ou = la ?? (libres.at(-1) as number);
  const vers = ou > s ? s + 1 : s;
  const operation = ensemble([poser(tranche, ou, effet), deplacer(tranche, ou, vers)]) as Operation;
  return { operation, emplacement: vers };
}
/** Un autre à sa place. */
export const remplacer = (tranche: number, emplacement: number, effet: Effet): Fait => ({
  operation: poser(tranche, emplacement, effet),
  emplacement,
});
export const oter = (tranche: number, emplacement: number): Operation => poser(tranche, emplacement, null);
/** Allumé, éteint : un plugin aussi. */
export function basculer(p: Projet, tranche: number, emplacement: number): Operation | null {
  if (!estUnPlugin(effetDe(p, tranche, emplacement))) return eteindre(p, tranche, emplacement);
  const adresse = { tranche, rang: emplacement, id: 'emplacement.actif' } as const;
  return { op: 'regler', adresse, valeur: valeurDe(p, adresse) === 0 ? 1 : 0 };
}

// --- Ses réglages -------------------------------------------------------------------------------------

const EGALISEUR = 'egaliseur';
export const pagesDeLEffet = (e: Effet | null): readonly string[] => (e?.sorte === EGALISEUR ? T.pages.egaliseur : []);

const DU_MODULE = new Map<string, readonly Reglage[]>();
function reglagesDe(sorte: string): readonly Reglage[] {
  let l = DU_MODULE.get(sorte);
  if (l === undefined) DU_MODULE.set(sorte, (l = REGLAGES.filter((r) => r.module === sorte && !r.retire)));
  return l;
}
/** Une vitesse calée se tourne par divisions, à sa place : les deux ne se montrent jamais ensemble. */
const DIVISIONS = /\.(division|temps_pas)$/;
/** Les quatre de son dessin, puis les autres, dans l'ordre du registre. */
export function casesDeLEffet(p: Projet, tranche: number, emplacement: number, page: number): readonly Case[] {
  const e = effetDe(p, tranche, emplacement);
  if (e === null || estUnPlugin(e)) return [];
  const quatre = lesQuatre(p, tranche, emplacement);
  const dessin = surLaMolette(dessinDeLaPlace(p, tranche, emplacement), -1);
  const a = (r: Reglage) => ({ tranche, rang: emplacement, id: r.id });
  if (e.sorte === EGALISEUR) return deLEgaliseur(p, page, quatre, a, dessin);
  const vus = new Set(quatre.map((m) => m?.adresse.id));
  const calee = reglagesDe(e.sorte).some((r) => r.court === 'synchro' && valeurDe(p, a(r)) === 1);
  const reste = reglagesDe(e.sorte).filter((r) => {
    if (vus.has(r.id)) return false;
    // Le dessin du filtre n'a pas sa vitesse : calée, c'est ici qu'elle se tourne.
    if (DIVISIONS.test(r.id)) return calee;
    return !(calee && (r.court === 'vitesse' || r.court === 'temps'));
  });
  return [...quatre, ...reste.map((r) => montrer(p, a(r), { dessin }))];
}
/** Quatre bandes de quatre réglages, deux par page, une par rangée ; puis ce qui sort. */
function deLEgaliseur(
  p: Projet,
  page: number,
  quatre: readonly Case[],
  a: (r: Reglage) => { tranche: number; rang: number; id: Reglage['id'] },
  dessin: ReturnType<typeof dessinDeLaPlace>,
): readonly Case[] {
  const les = reglagesDe(EGALISEUR);
  const nu = (r: Reglage, nom?: string): Case => montrer(p, a(r), { dessin, ...(nom === undefined ? {} : { nom }) });
  if (page === 2) return les.filter((r) => !r.court.startsWith('bande')).map((r) => nu(r));
  return [1, 2].flatMap((k) => {
    const n = 2 * page + k;
    return les
      .filter((r) => r.court.startsWith(`bande${n}_`))
      .map((r) => {
        const nom = `${n} ${r.nom}`;
        const m = quatre.find((c) => c?.adresse.id === r.id);
        return m ? { ...m, nom } : nu(r, nom);
      });
  });
}
