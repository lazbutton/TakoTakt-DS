// La barre du haut : le nom du morceau ; COMPO, SOUND, MIX, LIVE ; défaire, refaire, REC, le tempo, où l'on en est, la
// lecture. Aux places de la maquette (barreDuHaut de source/bureau.js), sauf trois : tout y est centré sur les trois feux de
// macOS, le nom commence après eux, et REC a la place de CAPTURE à sa gauche. Ce qui est vide entre deux cibles déplace la fenêtre (ecran.svelte.ts).
import { reglage } from '../../gen/registre';
import { auMorceau } from '../../modele';
import { atelier } from '../etat/atelier.svelte';
import { magasin } from '../etat/magasin.svelte';
import { seul } from '../etat/seul.svelte';
import { annulation } from '../etabli/defaire';
import { drapeau } from '../bras/drapeau';
import { BRAS } from '../textes/bras-socle';
import { BUREAU_MORCEAUX } from '../textes/bureau-morceaux';
import { BUREAU as T } from '../textes/bureau-socle';
import { bureau, LIEUX } from './etat.svelte';
import type { Contexte } from './page';
import { BARRE } from './place';
import {
  BLANC,
  chevronBas,
  CLAIR,
  coupe,
  court,
  ETEINT,
  FAIBLE,
  fleche,
  grain,
  largeurMot,
  lecture,
  lib,
  MOT,
  mot,
  rondDeRec,
} from './traits';
import { feuilleNommee, leRec } from './trouver.svelte';

/** Le nom du morceau ouvre sa feuille (feuilles/songs/, S650). */
const MORCEAUX = 'songs';
const TEMPO = reglage('morceau.tempo');
/** La place de CAPTURE, à gauche de REC. */
const REPRENDRE = largeurMot(T.reprendre, 1.5) + 6;
/** Une unité tirée, en BPM. */
const PAR_UNITE = 0.25;

export function lire(): void {
  if (magasin.moteur.etat !== 'absent') atelier.basculerLecture();
}

/** Sans point, il le pose ; posé, il y ramène le morceau, en jouant, d'une seule annulation. */
function toucherLePoint(): void {
  if (atelier.point === null) atelier.poserLePoint();
  else atelier.revenirAuPoint();
}

export function barre(X: Contexte, L: number): void {
  const { E } = X;
  const { ligne: m, debut } = X.place;
  const [y, h] = [2, Math.min(2 * m - 4, BARRE - 4)];

  // Les quatre lieux, au milieu.
  const larges = LIEUX.map((l) => largeurMot(T.lieux[l]) + 28);
  let x = L / 2 - larges.reduce((a, b) => a + b, 0) / 2;
  const place = x - debut - 30;
  for (const [i, lieu] of LIEUX.entries()) {
    const l = larges[i] ?? 0;
    const fait = bureau.estFait(lieu);
    const la = lieu === bureau.lieu && bureau.feuille !== MORCEAUX;
    mot(E, x + l / 2, m - 5, T.lieux[lieu], { n: la ? BLANC : fait ? MOT : ETEINT, a: 'c' });
    if (la) grain(E, x + l / 2, m + 11, BLANC, 1.4);
    if (fait) X.cible(x, y, l, h, { nom: T.lieux[lieu], faire: () => void bureau.aller(lieu) });
    x += l;
  }

  // Le morceau : il s'enregistre seul, et rien ne le dit, sauf quand il n'a pas pu.
  const rate = seul.rate === null ? '' : BUREAU_MORCEAUX[seul.rate === 'attend' ? 'attend' : 'pasEcrit'];
  const large = rate === '' ? 0 : largeurMot(rate, 1.25) + 14;
  const w = mot(E, debut, m - 5, coupe(court(atelier.titre, 32), place - 20 - large, 2), { n: BLANC });
  if (rate !== '') lib(E, debut + w + 26, m - 3, rate, { n: MOT, z: 1.25 });
  if (feuilleNommee(MORCEAUX) !== null) {
    chevronBas(E, debut + w + 8, m);
    X.cible(debut - 8, y, w + 32, h, { nom: 'le morceau', faire: () => bureau.ouvrir(MORCEAUX) });
  }

  // De droite à gauche : la lecture, où l'on en est, le tempo.
  const xl = L - 26;
  lecture(E, xl, m, X.joue);
  X.cible(xl - 16, y, 32, h, { nom: 'lecture', faire: lire });
  const p = X.joue ? X.pasEntier : 0;
  lib(E, xl - 26, m - 3.5, `${Math.floor(p / 16) + 1}.${(Math.floor(p / 4) % 4) + 1}`, {
    n: X.joue ? CLAIR : FAIBLE,
    a: 'd',
  });
  const xt = xl - 60;
  const tempo = atelier.valeur(auMorceau('morceau.tempo'));
  const wt = lib(E, xt, m - 3.5, T.bpm(String(Math.round(tempo * 10) / 10)), { n: CLAIR, a: 'd' });
  X.cible(xt - wt - 7, y, wt + 13, h, {
    nom: 'tempo',
    curseur: 'ns-resize',
    valeur: () => tempo,
    glisser: (d, v0, g) => {
      const v = Math.min(Math.max(v0 + d * PAR_UNITE, TEMPO.min), TEMPO.max);
      atelier.reglerTempo(g.maj ? v : Math.round(v), g.numero);
    },
    molette: true,
    double: (g) => atelier.reglerTempo(TEMPO.defaut, g.numero),
  });

  // REC attend S614 : sans lui, éteint.
  const xr = xt - 100;
  const rec = leRec();
  const tourne = rec?.enMarche === true;
  const attend = rec?.attend === true;
  rondDeRec(E, xr, m, tourne, rec === null ? ETEINT : MOT, attend);
  lib(E, xr + 9, m - 3.5, T.rec, { n: tourne || attend ? BLANC : rec === null ? ETEINT : MOT });
  if (rec !== null) X.cible(xr - 10, y, 44, h, { nom: T.rec, faire: () => rec.basculer() });

  // Ce qu'on vient de jouer sans lui, tant qu'il n'est pas écrit. Sa place est gardée : rien ne bouge quand il vient.
  if (rec?.aReprendre === true) {
    lib(E, xr - 14, m - 3.5, T.reprendre, { n: BLANC, a: 'd' });
    X.cible(xr - 14 - REPRENDRE, y, REPRENDRE + 4, h, { nom: T.reprendre, faire: () => rec.reprendre() });
  }
  const xh = xr - REPRENDRE;

  // Le point de retour, à gauche de « défaire » : un clic le pose, puis y ramène ; le bouton droit le repose.
  const xp = xh - 90;
  drapeau(E, xp, m);
  X.cible(xp - 14, y, 28, h, { nom: BRAS.point, faire: toucherLePoint, droit: () => atelier.poserLePoint() });

  for (const [xx, sens, peut, nom, faire] of [
    [xh - 62, -1, annulation.aDefaire, 'défaire', () => annulation.defaire()],
    [xh - 34, 1, annulation.aRefaire, 'refaire', () => annulation.refaire()],
  ] as const) {
    fleche(E, xx, m, sens, peut ? CLAIR : ETEINT);
    if (peut) X.cible(xx - 13, y, 27, h, { nom, faire });
  }
}
