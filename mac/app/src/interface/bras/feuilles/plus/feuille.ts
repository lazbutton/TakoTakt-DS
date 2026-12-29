// « MORE », ouverte sous TYPE : le reste d'un bras. Où il est dans le mélange ; son nom ; son son (une variante, comme il
// était, le garder) ; et pour un kit, le fût choisi : son niveau, son pano, ses envois, ou un fichier de son
// qu'on coupe et qu'on retourne. Tout existait dans
// l'établi ; rien de tout cela ne se faisait debout.
import { nomDeLaPiste } from '../../../../modele';
import { NOMBRES } from '../../../../gen/registre';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { avant } from '../../../etabli/sections/sound/garde.svelte';
import { samples } from '../../../modes/zones/futs/samples.svelte';
import { court } from '../../../pupitre/ecrans/lettres.js';
import { FUTS } from '../../../pupitre/lecture';
import { IMPRIME as I } from '../../../textes/bras-imprime';
import { PLUS as T } from '../../../textes/bras-plus';
import { SONG } from '../../../textes/bras-song';
import { ICI } from '../../ecran.svelte';
import { bras } from '../../etat.svelte';
import { typeDe } from '../../gestes';
import { cas, imprime } from '../../imprime/imprime.svelte';
import { enBoucles } from '../../imprime/loi';
import { nommer } from '../../morceau/clavier';
import { dessinerLesMots, type Mot } from '../../morceau/mots';
import type { Contexte, Page } from '../../page';
import { surLaDalle } from '../../pas/doigt';
import { mener } from '../../pas/mener';
import { actesDe, casesDuMelange, casesDuFutChoisi, choisie, leSample, meneur, montre } from '../../plus/cases';
import { sansCadre } from '../../sound/epure';
import { dessinerUneCase, LARGEUR } from '../../sound/case';
import { sound } from '../../sound/etat.svelte';
import { enHaut } from '../../sound/haut';
import type { Montre } from '../../sound/montre';
import { BLANC, chevron, CLAIR, coupe, couleurDuBras, FAIBLE, lib, mot } from '../../traits';
import { rangeeDActes } from '../type/types';

const [CASES, RANGEE, BAS] = [38, 34, 30];
/** Un vrai kit : une boucle attrapée a ses propres tranches (boucle/). */
const unKit = (): boolean => typeDe(atelier.piste) === 'batterie';
/** Le son d'une boucle est ce qu'elle a pris : il n'a ni variante, ni nom à garder. */
/** Il joue ce que le Mac en a imprimé : on peut lui rendre ses voix. */
const enSort = (): boolean => enBoucles(cas(atelier.piste));
const aUnSon = (): boolean => typeDe(atelier.piste) !== 'boucle';

export const feuille: Page = {
  besoins: () => ({
    page: CASES + (enSort() ? 3 : 2) * RANGEE + BAS + (unKit() ? 30 + CASES : 0),
    bande: 0,
    rail: true,
  }),
  dessiner(X, y, h) {
    const t = atelier.piste;
    const p = montre();
    const kit = unKit();
    const mots = h - CASES - BAS - (kit ? 30 + CASES : 0);
    rangee(X, y, casesDuMelange(p, t));
    dessinerLesMots(X, y + CASES, mots, lesMots(t));
    if (kit) {
      leFichier(X, y + CASES + mots, 30);
      rangee(X, y + CASES + mots + 30, casesDuFutChoisi(p, t));
    }
    rangeeDActes(X, y + h - BAS, BAS, [{ mot: SONG.fini, faire: () => bras.fermer() }, { mot: SONG.retour, faire: () => bras.ouvrir('type') }], null); // prettier-ignore
  },
  dessin() {
    const m = choisie() ?? casesDuMelange(montre(), atelier.piste)[0];
    if (m === undefined) return null;
    const { page } = m.dessin;
    return enHaut({ page: choisie() === null ? { ...page, molette: -1 } : page, dessin: sansCadre(page.ecran) });
  },
  surLeDessin: () =>
    surLaDalle(() => {
      const id = choisie()?.id ?? 'tranche.volume';
      return { glisser: (traversees, numero) => mener(meneur, numero, id, traversees) };
    }),
};

function rangee(X: Contexte, y: number, cases: readonly Montre[]): void {
  for (const [i, m] of cases.entries())
    dessinerUneCase(X, 4 + i * LARGEUR, y, CASES, m, sound.lieu, couleurDuBras(bras.place), actesDe(m));
}

function lesMots(t: number): readonly Mot[] {
  const a = T.actes;
  const son = aUnSon();
  return [
    { mot: a.nommer[0], quoi: a.nommer[1], actes: { faire: () => nommer(SONG.noms.piste, nomDeLaPiste(atelier.projet, t), { quoi: 'piste', tranche: t }) } }, // prettier-ignore
    { mot: a.varier[0], quoi: a.varier[1], actes: son ? { faire: () => void avant.varier() } : null },
    {
      mot: a.comparer[0],
      quoi: a.comparer[1],
      // Tant qu'on le tient, tout est comme quand on a pris ce son, ou qu'on l'a gardé.
      // (Le son d'avant n'a plus son plug-in : sur un bras imprimé, il ferait entendre ses voix, pas ce qu'on entendait.)
      actes: son && !enSort() && (avant.compare || avant.change(t)) ? { tenir: comparer } : null,
    },
    { mot: a.garder[0], quoi: a.garder[1], actes: son ? { faire: () => avant.garder(ICI) } : null },
    ...(enSort()
      ? [{ mot: I.sortir[0], quoi: I.sortir[1], actes: { faire: () => imprime.sortir(t) }, clair: true }]
      : []),
  ];
}
function comparer(): () => void {
  avant.comparer(true);
  return () => avant.comparer(false);
}

/** Le fût qu'on règle, entre celui d'avant et celui d'après ; à droite, le fichier qu'il joue, ou LOAD. */
function leFichier(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const m = y + h / 2;
  const f = futs.choisi;
  const choisir = (sens: number) => (): void => futs.choisir((f + sens + NOMBRES.futs) % NOMBRES.futs);
  chevron(E, 12, m, -1);
  mot(E, 62, m - 5, court(FUTS[f] ?? ''), { n: BLANC, a: 'c' });
  chevron(E, 112, m, 1);
  X.cible(0, y, 40, h, { nom: 'fût d’avant', faire: choisir(-1) });
  X.cible(84, y, 40, h, { nom: 'fût d’après', faire: choisir(1) });
  const s = leSample();
  const w = mot(E, 138, m - 5, T.charger, { n: samples.occupe ? FAIBLE : BLANC });
  const dit = samples.occupe ? T.enCours : s === null ? T.aucun : court(s.nom, 20);
  lib(E, 146 + w, m - 2.5, coupe(dit, 100 - w, 1.2), { n: s === null ? FAIBLE : CLAIR, z: 1.2 });
  if (!samples.occupe) X.cible(128, y, 128, h, { nom: T.charger, faire: () => void samples.charger(f) });
}
