// TOUCH : un doigt, deux axes. En haut, l'effet ; au milieu, la surface, de DARK à BRIGHT, RESO vers le haut ; dessous,
// les bras qu'il prend. Aucun de choisi : tout ce qui sort. Le doigt levé, le son revient (../../live/tenus.svelte.ts).
// KNOBS, le cinquième mot, met à la place de la surface les huit molettes de tous ces bras à la fois : elles restent où on
// les laisse, et BACK rend ce qu'ils avaient (../../live/knobs.svelte.ts).
import { atelier } from '../../../etat/atelier.svelte';
import { LIVE } from '../../../textes/bras-live';
import { ecran } from '../../ecran.svelte';
import { sEntend } from '../../gestes';
import { dessinDuDoigt } from '../../live/dessin';
import { knobs } from '../../live/knobs.svelte';
import { DOIGTS } from '../../live/loi';
import { dessinDesMolettes, lesMolettes } from '../../live/molettes';
import { COLONNE, MARGE, nomsDesBras } from '../../live/noms';
import { seVise, surface } from '../../live/tenus.svelte';
import type { Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import {
  barre,
  BLANC,
  choix,
  CLAIR,
  couleurDuBras,
  ETEINT,
  FAIBLE,
  FOND,
  lib,
  MOT,
  mot,
  rond,
  sous,
  trait,
} from '../../traits';

/** Cinq mots ; KNOBS prend une place comme les autres. */
const LARGE = 248 / (DOIGTS.length + 1);
/** La largeur de BACK sous le doigt. */
const RENDRE = 124;
/** La moitié de la largeur de la surface ; ce qui reste au-dessus et au-dessous d'elle pour ses mots. */
const [DEMIE, AUTOUR] = [116, 20];

export const page: Page = {
  besoins: () => ({ page: 170, bande: 46, rail: false }),
  dessiner(X, y, h) {
    const rang = Math.max(30, DOIGT / X.E.s);
    for (const [i, g] of DOIGTS.entries()) {
      const nom = LIVE.doigt[g][0];
      choix(X.E, MARGE + (i + 0.5) * LARGE, y + rang / 2 - 6, nom, !knobs.ouvert && g === surface.geste, { n: CLAIR });
      X.cible(MARGE + i * LARGE, y, LARGE, rang, { nom: `geste ${nom}`, faire: () => surface.choisir(g) });
    }
    const x = MARGE + DOIGTS.length * LARGE;
    choix(X.E, x + LARGE / 2, y + rang / 2 - 6, LIVE.knobs, knobs.ouvert, { n: CLAIR });
    X.cible(x, y, LARGE, rang, { nom: `geste ${LIVE.knobs}`, faire: () => ouvrirKnobs() });
    if (knobs.ouvert) lesHuit(X, y + rang, h - 2 * rang, rang);
    else laSurface(X, y + rang, h - 2 * rang);
    lesBras(X, y + h - rang, rang);
  },
  dessin: () =>
    (knobs.ouvert ? dessinDesMolettes() : null) ?? dessinDuDoigt(surface.geste, surface.place, surface.vises),
};

/** Redemandé, il reste : BACK rend toujours ce qu'on avait en arrivant. */
function ouvrirKnobs(): void {
  if (knobs.ouvert) return;
  surface.lacher();
  knobs.ouvrir();
}
function lesHuit(X: Contexte, y: number, h: number, rang: number): void {
  lesMolettes(X, MARGE, y, 248, h - rang, { reste: (numero) => ecran.doigts.tientLeGeste(numero) });
  const peut = knobs.bougees;
  choix(X.E, 128, y + h - rang / 2 - 6, LIVE.rendre, false, { n: peut ? CLAIR : ETEINT });
  if (peut) X.cible(128 - RENDRE / 2, y + h - rang, RENDRE, rang, { nom: LIVE.rendre, faire: () => knobs.rendre() });
}

function laSurface(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const [cx, cy, b] = [128, y + h / 2 - 4, h / 2 - AUTOUR];
  const [, gauche, droite, haut] = LIVE.doigt[surface.geste];
  trait(E, [[cx - DEMIE, cy], [cx + DEMIE, cy]], FOND, { gras: 0.6 }); // prettier-ignore
  trait(E, [[cx, cy - b], [cx, cy + b]], FOND, { gras: 0.6 }); // prettier-ignore
  for (const s of [-1, 1]) {
    trait(E, [[cx + s * DEMIE, cy - 3], [cx + s * DEMIE, cy + 3]], MOT, { gras: 0.6 }); // prettier-ignore
    trait(E, [[cx - 3, cy + s * b], [cx + 3, cy + s * b]], MOT, { gras: 0.6 }); // prettier-ignore
  }
  lib(E, 8, y + h - 13, gauche, { n: FAIBLE });
  lib(E, 248, y + h - 13, droite, { n: FAIBLE, a: 'd' });
  lib(E, cx + 8, y + 5, haut, { n: FAIBLE });
  const { place } = surface;
  if (place === null) rond(E, cx, cy, 5, MOT);
  else {
    const [x, yy] = [cx - DEMIE + place[0] * 2 * DEMIE, cy + b - place[1] * 2 * b];
    trait(E, [[cx, cy], [x, yy]], CLAIR, { gras: 0.6 }); // prettier-ignore
    rond(E, x, yy, 20, FOND);
    rond(E, x, yy, 14, MOT);
    E.vider(x - 8, yy - 8, 16, 16);
    rond(E, x, yy, 8, BLANC);
  }
  const borne = (v: number): number => Math.min(Math.max(v, 0), 1);
  X.cible(0, y, 256, h, {
    nom: 'surface',
    suivre: (u, v, debut, numero) =>
      surface.poser([borne((u - cx + DEMIE) / (2 * DEMIE)), borne((cy + b - v) / (2 * b))], numero, debut),
    lacher: () => surface.lever((numero) => ecran.doigts.tientLeGeste(numero)),
  });
}

/** Les bras qu'on vise. Aucun : tous sont pris, et tous le montrent. */
function lesBras(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const { vises } = surface;
  const m = y + h / 2 - 5;
  const { noms, z } = nomsDesBras();
  for (const [i, t] of atelier.places.entries()) {
    const cx = MARGE + (i + 0.5) * COLONNE;
    const peut = seVise(t);
    const la = peut && (vises.length === 0 || vises.includes(t));
    const n = vises.includes(t) ? BLANC : !peut ? ETEINT : la ? CLAIR : FAIBLE;
    (sEntend(t) ? mot : barre)(E, cx, m + 4 - 2.5 * z, noms[i] ?? '', { z, a: 'c', n });
    if (la) sous(E, cx - 11, cx + 11, y + h - 5, { n: vises.length === 0 ? MOT : BLANC, teinte: couleurDuBras(i + 1) });
    if (peut) X.cible(MARGE + i * COLONNE, y, COLONNE, h, { nom: `viser ${i + 1}`, faire: () => surface.viser(t) });
  }
}
