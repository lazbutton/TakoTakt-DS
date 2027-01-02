// La barre du haut, son premier rang : le nom du morceau ; la tonalité, LOOP et SONG (là où ils agissent), CLICK ; COMPOSE, MIX, LIVE ;
// défaire, refaire, le point de retour, REC, le tempo, la lecture. Tout y est centré sur les trois feux de macOS, le nom
// commence après eux, et REC a la place de CAPTURE à sa gauche. Dessous, le second rang (barre/) dit la section qui joue,
// ce qui sort, le temps et la charge. Ce qui est vide entre deux cibles déplace la fenêtre (ecran.svelte.ts).
import { reglage } from '../../gen/registre';
import { auMorceau } from '../../modele';
import { atelier } from '../etat/atelier.svelte';
import { magasin } from '../etat/magasin.svelte';
import { metronome } from '../etat/metronome.svelte';
import { seul } from '../etat/seul.svelte';
import { annulation } from '../etabli/defaire';
import { drapeau } from '../bras/drapeau';
import { BRAS } from '../textes/bras-socle';
import { BARRE_T } from '../textes/compose-barre';
import { BUREAU_MORCEAUX } from '../textes/bureau-morceaux';
import { BUREAU as T } from '../textes/bureau-socle';
import { laBarre } from './barre/etat.svelte';
import { aGauche, HAUT, rangs, type Mot } from './barre/loi';
import { lecture as sens } from './compose/lecture.svelte';
import { ouvert } from './compose/accords/etat.svelte';
import { bureau } from './etat.svelte';
import { cote } from './harmonie/cote.svelte';
import type { Contexte } from './page';
import {
  BLANC,
  chevronBas,
  CLAIR,
  coupe,
  court,
  ETEINT,
  fleche,
  grain,
  largeurMot,
  lecture,
  lib,
  MOT,
  mot,
  rondDeRec,
  sous,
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

/** Un petit mot qui se clique, souligné quand il est choisi. */
function petitMot(X: Contexte, ou: Mot, texte: string, choisi: boolean, nom: string, faire: () => void): void {
  const { ligne: m } = X.place;
  lib(X.E, ou.x, m - 3.5, texte, { n: choisi ? BLANC : MOT });
  if (choisi) sous(X.E, ou.x, ou.x + ou.l, m + 6.5, { n: BLANC });
  X.cible(ou.x - 4, HAUT, ou.l + 8, rangs(m).h, { nom, faire });
}

/** Le panneau du morceau, où sa tonalité se change. */
function ouvrirLaTonalite(): void {
  if (bureau.classique) {
    bureau.aller('compo');
    return cote.montrer('morceau', 'morceau.tonique');
  }
  // Elle s'ouvre sur place dans COMPOSE ; de MIX ou de LIVE, on y va.
  if (bureau.lieu !== 'compose') {
    bureau.aller('compose');
    if (ouvert.tonalite) return;
  }
  ouvert.basculerLaTonalite();
}

export function barre(X: Contexte): void {
  const { E } = X;
  const { L, ligne: m, debut } = X.place;
  const [y, { h }] = [HAUT, rangs(m)];

  // Les lieux, au milieu.
  const { lieux } = bureau;
  const larges = lieux.map((l) => largeurMot(T.lieux[l]) + 20);
  let x = L / 2 - larges.reduce((a, b) => a + b, 0) / 2;
  const lx = x;
  for (const [i, lieu] of lieux.entries()) {
    const l = larges[i] ?? 0;
    const fait = bureau.estFait(lieu);
    const la = lieu === bureau.lieu && bureau.feuille !== MORCEAUX;
    mot(E, x + l / 2, m - 5, T.lieux[lieu], { n: la ? BLANC : fait ? MOT : ETEINT, a: 'c' });
    if (la) grain(E, x + l / 2, m + 8, BLANC, 1.4);
    if (fait) X.cible(x, y, l, h, { nom: T.lieux[lieu], faire: () => void bureau.aller(lieu) });
    x += l;
  }

  // Le morceau : il s'enregistre seul, et rien ne le dit, sauf quand il n'a pas pu. Entre lui et les lieux, ce qu'on clique.
  const rate = seul.rate === null ? '' : BUREAU_MORCEAUX[seul.rate === 'attend' ? 'attend' : 'pasEcrit'];
  const titre = court(atelier.titre, 32);
  const gauche = aGauche(
    lx,
    debut,
    {
      boucle: largeurMot(BARRE_T.boucle, 1.5),
      morceau: largeurMot(BARRE_T.morceau, 1.5),
      clic: largeurMot(BARRE_T.clic, 1.5),
      ton: largeurMot(laBarre.ton, 1.5),
    },
    largeurMot(titre, 2),
    rate === '' ? 0 : largeurMot(rate, 1.25) + 14,
    sens.menee,
  );
  const w = mot(E, debut, m - 5, coupe(titre, gauche.nom, 2), { n: BLANC });
  if (rate !== '') lib(E, debut + w + 26, m - 3, rate, { n: MOT, z: 1.25 });
  if (feuilleNommee(MORCEAUX) !== null) {
    chevronBas(E, debut + w + 8, m);
    X.cible(debut - 8, y, w + 32, h, { nom: 'le morceau', faire: () => bureau.ouvrir(MORCEAUX) });
  }

  if (gauche.ton !== null) {
    lib(E, gauche.ton.x, m - 3.5, laBarre.ton, { n: CLAIR });
    X.cible(gauche.ton.x - 4, y, gauche.ton.l + 8, h, { nom: 'la tonalité', faire: ouvrirLaTonalite });
  }
  if (gauche.boucle !== null && gauche.morceau !== null) {
    petitMot(X, gauche.boucle, BARRE_T.boucle, sens.mode === 'loop', BARRE_T.boucle, () => (sens.mode = 'loop'));
    petitMot(X, gauche.morceau, BARRE_T.morceau, sens.mode === 'song', BARRE_T.morceau, () => (sens.mode = 'song'));
  }
  petitMot(X, gauche.clic, BARRE_T.clic, metronome.clic, BARRE_T.clic, () => (metronome.clic = !metronome.clic));

  // De droite à gauche : la lecture et où l'on en est (à part, plus bas), le tempo.
  const xl = L - 26;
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

export function laLecture(X: Contexte): void {
  const { L, ligne: m } = X.place;
  const xl = L - 26;
  lecture(X.E, xl, m, X.joue);
  X.cible(xl - 16, HAUT, 32, rangs(m).h, { nom: 'lecture', faire: lire });
}
