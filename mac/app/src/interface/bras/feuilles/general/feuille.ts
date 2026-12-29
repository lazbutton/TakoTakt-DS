// « MASTER », ouverte sous les tranches de MIX : ce qui sort. Trois sorties, le général et les deux retours ; pour chacune ses
// niveaux, sa chaîne d'effets et les quatre molettes de l'effet choisi. Tout existait dans l'établi (etabli/sections/mix/),
// dont ce sont les lois ; la chaîne est celle de SOUND (../../sound/fx.ts).
import { atelier } from '../../../etat/atelier.svelte';
import { poserLeRetour, rangDuRetour, sePose } from '../../../etabli/sections/mix/retours';
import { couper, estCoupee, estSeule, isoler } from '../../../modes/zones/pistes/gestes';
import { GENERAL as T } from '../../../textes/bras-general';
import { bras } from '../../etat.svelte';
import { actesDuNiveau, menerLeNiveau, niveauChoisi, niveauxDe } from '../../general/cases';
import { general, LES_SORTIES, SORTIES, type Sortie } from '../../general/etat.svelte';
import type { Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import { dessinerUneCase, LARGEUR } from '../../sound/case';
import { placesDe, prendre } from '../../sound/chaine';
import { montre } from '../../sound/etat.svelte';
import { laChaine, lEffet, lieuDe, type UneChaine } from '../../sound/fx';
import { dessinDuHaut } from '../../sound/groupes';
import { dansLeLieu, doigtPar, enHaut } from '../../sound/haut';
import { dessinerLesEffets } from '../../sound/liste';
import type { Montre } from '../../sound/montre';
import { BLANC, choix, CLAIR, mot, MOT } from '../../traits';

const MARGE = 4;

/** La chaîne de cette sortie. Un retour sans son effet le propose d'abord : il ne rendrait rien. */
function laSienne(): UneChaine {
  const { sortie, tranche, place } = general;
  const p = montre();
  const manque = sortie !== 'general' && sePose(p, sortie) ? sortie : null;
  return {
    tranche,
    place,
    choisir: (k) => general.choisir(k),
    ouvrir: () => void (general.liste = true),
    teinte: null,
    manque:
      manque === null
        ? undefined
        : {
            mot: T.poser[manque],
            faire() {
              poserLeRetour(manque);
              general.choisir(rangDuRetour(atelier.projet, manque) ?? place);
            },
          },
  };
}
const lieu = () => lieuDe(general);

export const feuille: Page = {
  besoins: () => ({ page: general.liste ? 210 : 176, bande: 0, rail: false }),
  dessiner(X, y, h) {
    if (general.liste) return laListe(X, y, h);
    const doigt = DOIGT / X.E.s;
    const r = Math.max(doigt, h * 0.17);
    const reste = (h - r) / 2;
    lesSorties(X, y, r);
    lesNiveaux(X, y + r, reste * 0.62);
    const c = laSienne();
    laChaine(X, y + r + reste * 0.62, reste * 0.6, c);
    lEffet(X, y + r + reste * 1.22, reste * 0.78, c);
  },
  dessin() {
    const p = montre();
    const m = niveauChoisi();
    if (m !== null) return enHaut(m.dessin);
    if (general.chaine) return enHaut(dessinDuHaut(p, lieu(), bras.croix));
    const [d] = niveauxDe(p, 'general');
    return d === undefined ? null : enHaut({ ...d.dessin, page: { ...d.dessin.page, molette: -1 } });
  },
  surLeDessin() {
    if (general.chaine && niveauChoisi() === null)
      return doigtPar(
        dansLeLieu(lieu, (k) => {
          general.choisir(k);
        }),
      );
    // Sur le ballon, le doigt mène le niveau qu'on a choisi, ou le volume.
    const tous = (): readonly Montre[] => niveauxDe(atelier.projet, 'general');
    return doigtPar({
      mene: () => niveauChoisi() ?? tous()[0] ?? null,
      sous: (molette) => tous()[molette] ?? null,
      mener: menerLeNiveau,
    });
  },
};

function lesSorties(X: Contexte, y: number, h: number): void {
  for (const [i, s] of LES_SORTIES.entries()) {
    const x = MARGE + i * LARGEUR;
    choix(X.E, x + LARGEUR / 2, y + h / 2 - 5, T.sorties[s], s === general.sortie, { n: CLAIR });
    X.cible(x, y, LARGEUR, h, { nom: `sortie ${s}`, faire: () => general.aller(s) });
  }
  const x = MARGE + 3 * LARGEUR;
  mot(X.E, x + LARGEUR / 2, y + h / 2 - 5, T.fini, { n: BLANC, a: 'c' });
  X.cible(x, y, LARGEUR, h, { nom: 'fini', faire: () => bras.fermer() });
}

/** Les quatre niveaux du général ; d'un retour le sien, puis MUTE et SOLO. */
function lesNiveaux(X: Contexte, y: number, h: number): void {
  const s: Sortie = general.sortie;
  const siens = niveauxDe(montre(), s);
  for (const [i, m] of siens.entries())
    dessinerUneCase(X, MARGE + i * LARGEUR, y, h, m, lieu(), null, actesDuNiveau(m));
  if (s === 'general') return;
  const t = SORTIES[s];
  const boutons = [
    { mot: T.couper, la: estCoupee(t), faire: () => couper(t) },
    { mot: T.seule, la: estSeule(t), faire: () => isoler(t) },
  ];
  for (const [i, b] of boutons.entries()) {
    const x = MARGE + (i + 1) * LARGEUR;
    choix(X.E, x + LARGEUR / 2, y + h / 2 - 5, b.mot, b.la, { n: MOT });
    X.cible(x, y, LARGEUR, h, { nom: b.mot, faire: b.faire });
  }
}

function laListe(X: Contexte, y: number, h: number): void {
  const { tranche } = general;
  const { place } = general;
  dessinerLesEffets(X, y, h, {
    ici: placesDe(montre(), tranche)[place]?.sorte ?? null,
    teinte: null,
    prendre(sorte) {
      const o = prendre(atelier.projet, tranche, place, sorte);
      if (o !== null) atelier.faire(o);
      if (o === null || sorte === null) general.liste = false;
      general.choisir(place);
      bras.croix = null;
    },
    fini: () => void (general.liste = false),
  });
}
