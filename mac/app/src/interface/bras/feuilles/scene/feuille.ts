// Une scène, en grand : ce qu'elle dit de chaque bras. Sous chacun, quatre de ses lettres (celles où il joue) et
// OFF : on touche celle qu'il y joue ; « E–H » montre les quatre suivantes à tous, jusqu'à M–P si un bras s'en sert. SOUND règle le son d'un bras pour elle seule,
// et un rond le dit. Son nom, entre celles d'avant et d'après : le toucher ouvre le clavier. Puis sa place dans le morceau, sa longueur
// (un toucher donne 4, 8, 16, 32 mesures, glisser la règle d'une en une), son énergie, son tempo (SONG : celui du morceau), quand part une scène qu'on lance,
// qui est au morceau entier, et ses accords (le numéro de leur suite). Dessous : KEEP y écrit ce qu'on entend, COPY la double, REMOVE l'ôte. Tout s'écrit au morceau et se défait.
import { atelier } from '../../../etat/atelier.svelte';
import { peutGarder } from '../../../modes/zones/scenes/gestes';
import { nomsDesScenes } from '../../../pupitre/morceau';
import { pageDeLOrdre } from '../../../pupitre/pages';
import { PAS } from '../../../textes/bras-pas';
import { SCENES as T } from '../../../textes/bras-scenes';
import { SONG } from '../../../textes/bras-song';
import { bras } from '../../etat.svelte';
import { nommer } from '../../morceau/clavier';
import type { Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import { estEcrite, LETTRES_PAR_PAGE as LETTRES, pagesDeLettres } from '../../pas/ecrite';
import { aRetenir, copier, ecrite, ecrireLaCase, garder, oter, plein, sOte } from '../../scenes/ecrire.svelte';
import { ditDe, type Dit } from '../../scenes/jeu.svelte';
import { retient } from '../../scenes/son.svelte';
import { jouee } from '../../pas/jouee';
import { BLANC, chevron, CLAIR, coupe, couleurDuBras, ETEINT, FAIBLE, lib, mot, rond, sous } from '../../traits';
import { surLaDalle } from '../../pas/doigt';
import { mener } from '../../pas/mener';
import { actesDeLaCase, casesDeLaScene, meneur } from '../../scenes/cases';
import { dessinerUneCase } from '../../sound/case';
import { montre, sound } from '../../sound/etat.svelte';
import { enHaut } from '../../sound/haut';
import { rangeeDActes } from '../type/types';

const [TETE, CASES, RANGEE, BAS] = [30, 38, 30, 30];
/** Les colonnes du rail, juste au-dessus : la lettre d'un bras est sous son nom. */
const [MARGE, L] = [4, 31];
const NOMS = SONG.noms;
const RANGS = LETTRES + 1;

export const feuille: Page = {
  besoins: () => ({ page: TETE + CASES + RANGS * RANGEE + BAS, bande: 0, rail: true }),
  dessiner(X, y, h) {
    const k = ecrite.scene;
    // Au plus petit iPhone, ce sont les cases qui cèdent : les lettres gardent leurs 44 points.
    const haut = TETE + Math.max(Math.min(CASES, h - TETE - BAS - RANGS * RANGEE), DOIGT / X.E.s);
    const r = Math.min((h - haut - BAS) / RANGS, 34);
    tete(X, y, k);
    let x = 1;
    for (const [i, m] of casesDeLaScene(montre(), k).entries()) {
      const large = LARGEURS[i] ?? 0;
      dessinerUneCase(X, x, y + TETE, haut - TETE, m, sound.lieu, BLANCHE, actesDeLaCase(m), large);
      x += large;
    }
    for (const [i, t] of atelier.places.entries()) colonne(X, y + haut, r, k, i, t);
    const g = T.actes;
    rangeeDActes(
      X,
      y + haut + RANGS * r,
      h - haut - RANGS * r,
      [
        { mot: g.fini, faire: () => bras.fermer() },
        { mot: T.son, faire: () => bras.ouvrir('scene-son') },
        { mot: nomDeLaPage(suivante(k)), faire: () => (ecrite.page = suivante(k)) },
        { mot: g.garder, faire: peutGarder() && aRetenir(k) ? () => garder(k) : null },
        { mot: g.copier, faire: plein() ? null : () => copier(k) },
        { mot: g.oter, faire: sOte() ? () => oter(k) : null },
      ],
      null,
    );
  },
  /** Les pierres du gué, une par scène ; l'énergie et le départ se voient sur la roue. */
  dessin() {
    const m = casesDeLaScene(montre(), ecrite.scene).find((x) => x.id === bras.croix);
    return m === undefined ? pageDeLOrdre(ecrite.scene, -1) : enHaut(m.dessin);
  },
  surLeDessin: () =>
    surLaDalle(() => {
      const id = bras.croix ?? 'scene.cycle';
      return { glisser: (traversees, numero) => mener(meneur, numero, id, traversees) };
    }),
};
const BLANCHE = [1, 1, 1] as const;
/** Six cases se partagent les 254 unités, chacune à la taille de ses mots : égales, elles coupaient ENERGY et CHORDS. */
const LARGEURS = [38, 35, 44, 43, 44, 50] as const;
/** Les quatre lettres d'après, pour tous les bras ; autant de pages qu'en demande celui qui en a le plus. */
const suivante = (k: number): number => {
  const pages = atelier.places.map((t) => {
    const [piste, dite] = [atelier.projet.pistes[t], ditDe(k, t)];
    return piste === undefined ? 1 : pagesDeLettres(piste, dite === 'rien' ? jouee(t) : dite);
  });
  return ((ecrite.page ?? 0) + 1) % Math.max(...pages, 1);
};
const nomDeLaPage = (page: number): string =>
  [page * LETTRES, (page + 1) * LETTRES - 1].map((v) => PAS.lettres[v] ?? '').join('–');

function tete(X: Contexte, y: number, k: number): void {
  const { E } = X;
  const m = y + TETE / 2;
  const noms = nomsDesScenes(atelier.projet);
  const nom = coupe(noms[k] ?? '', 96, 2);
  for (const [x, sens, x0] of [
    [12, -1, 0],
    [148, 1, 134],
  ] as const) {
    // prettier-ignore
    const vers = k + sens;
    const a = noms[vers] !== undefined;
    chevron(E, x, m, sens, a ? CLAIR : ETEINT);
    if (a)
      X.cible(x0, y, 30, TETE, {
        nom: sens < 0 ? 'scène d’avant' : 'scène d’après',
        faire: () => (ecrite.scene = vers),
      });
  }
  mot(E, 80, m - 5, nom, { n: BLANC, a: 'c' });
  X.cible(34, y, 100, TETE, {
    nom: 'nommer la scène',
    faire: () => nommer(NOMS.scene, atelier.projet.morceau.scenes[k]?.nom || nom, { quoi: 'scene', rang: k }),
  });
}

function colonne(X: Contexte, y: number, r: number, k: number, i: number, t: number): void {
  const { E } = X;
  const cx = MARGE + (i + 0.5) * L;
  const piste = atelier.projet.pistes[t];
  if (piste === undefined) return;
  const dite = ditDe(k, t);
  const h = ecrite.page ?? Math.floor((dite === 'rien' ? jouee(t) : dite) / LETTRES);
  if (retient(atelier.projet, k, t)) rond(E, cx + 11, y + 4, 1.8, BLANC);
  for (let v = 0; v < RANGS; v++) {
    const lettre: Dit = v < LETTRES ? ((h * LETTRES + v) as Dit) : 'rien';
    const m = y + (v + 0.5) * r;
    const la = lettre === dite;
    const n = la ? BLANC : lettre !== 'rien' && estEcrite(piste, lettre) ? CLAIR : FAIBLE;
    if (lettre === 'rien') lib(E, cx, m - 4, T.rien, { a: 'c', n, z: 1.3 });
    else mot(E, cx, m - 6, PAS.lettres[lettre] ?? '', { a: 'c', n });
    if (la) sous(E, cx - 8, cx + 8, m + 9, { n: BLANC, teinte: couleurDuBras(i + 1) });
    X.cible(MARGE + i * L, y + v * r, L, r, {
      nom: `dit ${i + 1}.${lettre === 'rien' ? T.rien : (PAS.lettres[lettre] ?? '')}`,
      faire: () => ecrireLaCase(k, t, lettre),
    });
  }
}
