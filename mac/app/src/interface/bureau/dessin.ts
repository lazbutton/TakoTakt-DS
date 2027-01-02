// Un dessin du Pupitre posé quelque part : tel quel, à la taille qu'on veut. Il bouge avec la lecture : sa zone se refait à
// chaque image tant qu'elle tourne. C'est le dessin du haut de l'iPhone (../bras/ecran.svelte.ts), n'importe où.
import { untrack } from 'svelte';

import type { DessinDuHaut } from '../bras/page';
import { atelier } from '../etat/atelier.svelte';
import { battement } from '../etabli/battement.svelte';
import { briques } from '../etabli/briques.svelte';
import { dessiner, type Sujet } from '../pupitre/dessin';
import { instrumentDe } from '../etabli/pistes/loi';
import { largeurPetit } from '../etabli/lettres';
import { lireLe, lire, secondes } from '../pupitre/morceau';
import { pageDeQuiJoue } from '../pupitre/pages';
import type { Contexte } from './page';

export type { DessinDuHaut } from '../bras/page';

/** Le nom de l'écran où passe ce qui s'annonce (../etabli/briques.svelte.ts) : la pieuvre de la colonne. */
export const ICI = 'bureau';

export interface OptionsDeDessin {
  /** Un dessin dépasse un peu de sa dalle : le nom d'un bras du bout, quand elle en tient sept ou huit. En unités. */
  readonly bord?: number;
  /** Sans aucun de ses mots. Pas avec un dessin « sien » : ceux d'epure.ts posent les leurs. */
  readonly muet?: boolean;
  /** Ce qui s'annonce passe devant lui. */
  readonly annonces?: boolean;
  /** Il ne suit pas la lecture : une image, qui ne se refait pas ; à l'instant que dit « pas » de sa page, s'il en a un. */
  readonly fige?: boolean;
}
/** L'instant d'un dessin figé, en secondes : celui où tous montrent quelque chose. */
const FIGE = 8.2;

/** Son coin en (x, y), « z » unités par point de dalle : il en fait 128 × 64. */
export function poserUnDessin(
  X: Contexte,
  page: DessinDuHaut | null,
  x: number,
  y: number,
  z: number,
  { bord = 4, muet = false, annonces = false, fige = false }: OptionsDeDessin = {},
): void {
  // Lu avant tout le reste : ce qui commence à passer salit la zone, et tout ce qui est ici suit l'image.
  if (annonces) void briques.passage;
  if (!fige) void X.pas;
  const s = fige ? leSujetFige(page) : ((annonces ? lAnnonce() : null) ?? (page === null ? null : leSujet(page)));
  if (s === null) return;
  const T = X.E.vueDeDessin({ z, x, y, coupe: [x - bord, y, 128 * z + 2 * bord, 64 * z] });
  T.sansTexte = muet;
  try {
    const poser = (): void => {
      if (s.sien === undefined) dessiner(T, s, 0);
      else s.sien.dessiner(T, s.etat, s.t);
    };
    if (s.ecran === 'montagnes') commeLesAccords(s.tranche, poser);
    else poser();
  } finally {
    T.sansTexte = false;
    T.finir();
  }
}

/** Les wagons des montagnes suivent la piste nommée « CHORDS », la seule de leur morceau de démonstration : le temps de les
 * dessiner, c'est le bras qu'ils montrent qui porte ce nom, et lui seul. */
export function commeLesAccords(tranche: number, faire: () => void): void {
  const lu = lireLe();
  if (lu === null) return faire();
  lire({ ...lu, noms: lu.places.map((t) => (t === tranche ? 'CHORDS' : '')) });
  try {
    faire();
  } finally {
    lire(lu);
  }
}

/** La place du nom du kit sur la grosse caisse (pupitre/ecrans/joue-batterie.js), en points. */
const CAISSE = 21;
/** Qui joue ce bras ; sur la grosse caisse d'un kit, un mot entier de son nom, ou rien : « ROUND KIT » s'y coupait à
 * « ROUN ». */
export function quiJoueCeBras(tranche: number): DessinDuHaut | null {
  const i = instrumentDe(atelier.projet, tranche);
  if (i === null) return null;
  const page = pageDeQuiJoue(tranche, i.dessin, () => atelier.joue);
  if (i.dessin !== 'joue-batterie') return page;
  return {
    ...page,
    etat(p, d) {
      const etat = page.etat(p, d);
      const son = 'son' in etat && typeof etat.son === 'string' ? etat.son : '';
      return { ...etat, son: son.split(' ').find((mot) => mot.length > 1 && largeurPetit(mot) <= CAISSE) ?? '' };
    },
  };
}

/** Ce qui passe en ce moment sur la pieuvre ; null : rien. */
function lAnnonce(): (Sujet & Pick<DessinDuHaut, 'sien'>) | null {
  const passe = briques.sur(ICI);
  if (passe === null) return null;
  return {
    cle: passe.ecran,
    ecran: passe.ecran,
    nature: 'annonce',
    t: battement.n - passe.debut,
    v: 1,
    tranche: atelier.piste,
    etat: { v: [0, 0, 0, 0], ...passe.etat, actif: -1 },
  };
}
function leSujetFige(page: DessinDuHaut | null): ReturnType<typeof leSujet> {
  if (page === null) return null;
  const s = untrack(() => leSujet(page));
  // Rien n'a encore battu : elle se refera quand ce sera fait.
  return s === null ? leSujet(page) : { ...s, t: page.pas === undefined ? FIGE : s.t, v: 1 };
}
function leSujet(page: DessinDuHaut): (Sujet & Pick<DessinDuHaut, 'sien'>) | null {
  const d = battement.direct;
  if (d === null) return null;
  const p = atelier.essai ?? atelier.projet;
  const { v, ...reste } = page.etat(p, d);
  const noms = page.noms?.(p);
  const dits = page.dits?.(p);
  return {
    cle: page.cle,
    ecran: page.ecran,
    nature: 'geste',
    t: secondes(page.pas?.(p, d) ?? d.pas),
    v: battement.allure,
    tranche: page.tranche,
    etat: { ...reste, v, actif: page.molette },
    ...(page.sien === undefined ? {} : { sien: page.sien }),
    ...(noms === undefined ? {} : { noms }),
    ...(dits === undefined ? {} : { dits }),
  };
}
