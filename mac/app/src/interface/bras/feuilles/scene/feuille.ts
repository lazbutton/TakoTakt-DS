// Une scène, en grand : ce qu'elle dit de chaque bras. Sous chacun, ses quatre lettres et OFF : on touche celle qu'il y
// joue. Son nom, entre celles d'avant et d'après ; sa longueur : un toucher donne 4, 8, 16, 32 mesures, glisser la règle
// d'une en une. Dessous : KEEP y écrit ce qu'on entend, COPY la double, REMOVE l'ôte. Tout s'écrit au morceau et se défait.
import { VARIATIONS_PAR_PISTE } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { peutGarder } from '../../../modes/zones/scenes/gestes';
import { nomsDesScenes } from '../../../pupitre/morceau';
import { pageDeLOrdre } from '../../../pupitre/pages';
import { PAS } from '../../../textes/bras-pas';
import { SCENES as T } from '../../../textes/bras-scenes';
import { bras } from '../../etat.svelte';
import type { Contexte, Page } from '../../page';
import { estEcrite } from '../../pas/ecrite';
import {
  allonger,
  aRetenir,
  copier,
  ecrite,
  ecrireLaCase,
  garder,
  mesures,
  oter,
  plein,
  reglerLesMesures,
  sOte,
} from '../../scenes/ecrire.svelte';
import { ditDe, type Dit } from '../../scenes/jeu.svelte';
import { BLANC, chevron, CLAIR, coupe, couleurDuBras, ETEINT, FAIBLE, largeurMot, lib, mot, sous } from '../../traits';
import { rangeeDActes } from '../type/types';

const [TETE, RANGEE, BAS] = [30, 30, 30];
/** Les colonnes du rail, juste au-dessus : la lettre d'un bras est sous son nom. */
const [MARGE, L] = [4, 31];
const RANGS = VARIATIONS_PAR_PISTE + 1;

export const feuille: Page = {
  besoins: () => ({ page: TETE + RANGS * RANGEE + BAS, bande: 0, rail: true }),
  dessiner(X, y, h) {
    const k = ecrite.scene;
    const r = Math.min((h - TETE - BAS) / RANGS, 34);
    tete(X, y, k);
    for (const [i, t] of atelier.places.entries()) colonne(X, y + TETE, r, k, i, t);
    const g = T.actes;
    rangeeDActes(
      X,
      y + TETE + RANGS * r,
      h - TETE - RANGS * r,
      [
        { mot: g.fini, faire: () => bras.fermer() },
        { mot: g.garder, faire: peutGarder() && aRetenir(k) ? () => garder(k) : null },
        { mot: g.copier, faire: plein() ? null : () => copier(k) },
        { mot: g.oter, faire: sOte() ? () => oter(k) : null },
      ],
      null,
    );
  },
  dessin: () => pageDeLOrdre(ecrite.scene, 3),
  surLeDessin: () => ({ nom: 'dessin', ...longueur(ecrite.scene) }),
};

const longueur = (
  k: number,
): { valeur: () => number; glisser: (d: number, v0: number, g: { numero: number }) => void } => ({
  valeur: () => mesures(k),
  glisser: (d, v0, g) => reglerLesMesures(k, v0 + d / 4, g.numero),
});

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
  const n = String(mesures(k));
  const dit = T.mesures(mesures(k)).replace(n, '').trim();
  const w = largeurMot(dit, 1.3);
  lib(E, 250, m - 2, dit, { n: FAIBLE, a: 'd', z: 1.3 });
  mot(E, 246 - w, m - 5, n, { n: CLAIR, a: 'd' });
  X.cible(176, y, 80, TETE, { nom: 'mesures', faire: () => allonger(k), ...longueur(k) });
}

function colonne(X: Contexte, y: number, r: number, k: number, i: number, t: number): void {
  const { E } = X;
  const cx = MARGE + (i + 0.5) * L;
  const piste = atelier.projet.pistes[t];
  if (piste === undefined) return;
  const dite = ditDe(k, t);
  for (let v = 0; v < RANGS; v++) {
    const lettre: Dit = v < VARIATIONS_PAR_PISTE ? (v as Dit) : 'rien';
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
