// Le son d'un bras dans une scène (S732) : ce qu'on tourne ici n'est qu'à elle, un rond le dit. Le rail choisit le bras,
// le titre rend la feuille de la scène. En bas : GIVE BACK rend au bras le réglage choisi, CLEAR tout ce que la scène en
// retient.
import { atelier } from '../../../etat/atelier.svelte';
import { nomsDesScenes } from '../../../pupitre/morceau';
import { pageDeLOrdre } from '../../../pupitre/pages';
import { SCENES as T } from '../../../textes/bras-scenes';
import { bras } from '../../etat.svelte';
import type { Contexte, Page } from '../../page';
import { surLaDalle } from '../../pas/doigt';
import { mener, type Meneur } from '../../pas/mener';
import { ecrite } from '../../scenes/ecrire.svelte';
import { dessinEnScene, ecrireEnScene, groupesDeScene, retenusDe, sonDeScene } from '../../scenes/son.svelte';
import { dessinerUneCase, LARGEUR } from '../../sound/case';
import { avancer } from '../../pas/mener';
import type { Montre } from '../../sound/montre';
import { BLANC, chevron, choix, CLAIR, couleurDuBras, coupe, lib, mot, rond, trait, ETEINT } from '../../traits';
import { rangeeDActes } from '../type/types';
import { ecrireCible } from '../../../../modele';

const [TETE, GROUPES, BAS, CASE] = [30, 32, 30, 46];
const [MARGE, LARGE] = [4, 248];
const [COURSE, CRAN] = [90 * 2, 14 * 8];

const cases = (): readonly (Montre | null)[] => sonDeScene.cases(atelier.projet, atelier.piste);
const cible = (m: Montre): string => ecrireCible(m.adresse.id, m.adresse.rang);
const retenue = (m: Montre): boolean => cible(m) in retenusDe(atelier.projet, ecrite.scene, atelier.piste);
const choisie = (): Montre | null => {
  const l = cases();
  return l.find((c) => c?.id === bras.croix) ?? l.find((c) => c !== null && !c.vain) ?? null;
};
const meneur: Meneur = {
  lire: (id) => cases().find((c) => c?.id === id) ?? null,
  ecrire: (o, depart, numero) => ecrireEnScene(o, depart, numero),
};

export const feuille: Page = {
  besoins: () => ({ page: TETE + GROUPES + 2 * CASE + BAS, bande: 0, rail: true }),
  dessiner(X, y, h) {
    tete(X, y);
    groupes(X, y + TETE);
    const r = Math.min((h - TETE - GROUPES - BAS) / 2, CASE + 4);
    const teinte = couleurDuBras(bras.place);
    for (const [i, m] of cases().slice(0, 8).entries()) {
      if (m === null) continue;
      const [x, yy] = [MARGE + (i % 4) * LARGEUR, y + TETE + GROUPES + Math.floor(i / 4) * r];
      dessinerUneCase(X, x, yy, r, m, sound, teinte, actes(m));
      if (retenue(m)) rond(X.E, x + LARGEUR - 7, yy + r / 2 - 16, 2, BLANC);
    }
    bas(X, y + h - BAS);
  },
  dessin() {
    const m = choisie();
    return m === null ? pageDeLOrdre(ecrite.scene, -1) : dessinEnScene(m);
  },
  surLeDessin: () =>
    surLaDalle(() => {
      const id = choisie()?.id ?? '';
      return { glisser: (traversees, numero) => mener(meneur, numero, id, traversees) };
    }),
};
/** « dessinerUneCase » demande un lieu de SOUND, dont elle ne se sert que sans « siens ». */
const sound = { tranche: 0, groupe: 'main', page: 0, fut: 0, place: 0 } as const;

const actes = (m: Montre) => ({
  nom: `réglage ${m.id}`,
  faire() {
    const la = bras.croix === m.id;
    bras.croix = m.id;
    if (la && !m.vain) avancer(meneur, m.id);
  },
  glisser(d: number, _: number, g: { readonly numero: number }) {
    bras.croix = m.id;
    mener(meneur, g.numero, m.id, d / (m.choix === null ? COURSE : CRAN));
  },
});

function tete(X: Contexte, y: number): void {
  const { E } = X;
  const m = y + TETE / 2;
  const nom = coupe(nomsDesScenes(atelier.projet)[ecrite.scene] ?? '', 120, 1.7);
  chevron(E, 12, m, -1, CLAIR);
  mot(E, 24, m - 5, `${nom} · ${T.son}`, { n: BLANC, z: 1.7 });
  X.cible(0, y, 160, TETE, { nom: 'la scène', faire: () => bras.ouvrir('scene') });
  lib(E, 252, m - 4, T.quElle, { n: CLAIR, a: 'd', z: 1.15 });
}

function groupes(X: Contexte, y: number): void {
  const { E } = X;
  const tranche = atelier.piste;
  const l = groupesDeScene(atelier.projet, tranche);
  const ici = sonDeScene.groupe(atelier.projet, tranche);
  const w = LARGE / l.length;
  const tenus = retenusDe(atelier.projet, ecrite.scene, tranche);
  for (const [k, g] of l.entries()) {
    const cx = MARGE + (k + 0.5) * w;
    const la = g.id === ici.id;
    const [yy, bas] = [y + GROUPES / 2 - 6, y + GROUPES / 2 + 8];
    choix(E, cx, yy, coupe(g.nom, w - 2, 1.5), la, { teinte: couleurDuBras(bras.place) });
    if (la && g.pages > 1) {
      const pas = 6;
      const x0 = cx - (pas * g.pages) / 2;
      for (let i = 0; i < g.pages; i++) {
        const sienne = i === sonDeScene.page(g);
        trait(E, [[x0 + i * pas + 1, bas + 4], [x0 + (i + 1) * pas - 1, bas + 4]], sienne ? BLANC : ETEINT, { gras: 0.9 }); // prettier-ignore
      }
    }
    // Un rond sur le groupe où l'on est, tant que la scène retient quelque chose de ce bras.
    if (la && Object.keys(tenus).length > 0) rond(E, cx + w / 2 - 4, yy - 2, 1.6, BLANC);
    X.cible(MARGE + k * w, y, w, GROUPES, { nom: `groupe ${g.id}`, faire: () => sonDeScene.aller(g, la) });
  }
}

function bas(X: Contexte, y: number): void {
  const tranche = atelier.piste;
  const k = ecrite.scene;
  const m = choisie();
  const rendre = (cibles: readonly string[]): void =>
    atelier.faire({
      op: 'ensemble',
      nom: 'scene',
      operations: cibles.map((c) => ({ op: 'retenir', scene: k, tranche, cible: c, valeur: null })),
    });
  const tenus = Object.keys(retenusDe(atelier.projet, k, tranche));
  rangeeDActes(
    X,
    y,
    BAS,
    [
      { mot: T.actes.fini, faire: () => bras.ouvrir('scene') },
      { mot: T.rendre, faire: m !== null && retenue(m) ? () => rendre([cible(m)]) : null },
      { mot: T.toutRendre, faire: tenus.length > 0 ? () => rendre(tenus) : null },
    ],
    null,
  );
}
