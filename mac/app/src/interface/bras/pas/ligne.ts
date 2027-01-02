// La ligne sous les pas et sous la grille : A B C D, IDEA, SPREAD, la longueur, vider. La même pour les deux. Quand le
// pas qu'on tient, ou qu'on a choisi, a des réglages à lui (son rond), KEEP prend la place de SPREAD : le son de ce pas
// entre dans « My sounds ».
//
// Une lettre est une mesure du motif. Sous elle, un trait : celle qu'on regarde ; plus fin, celles que joue la boucle (une
// phrase de deux mesures en prend deux) ; en ambre et en tirets, celle qui part à la mesure. Un point : celle qu'on entend.
//
// Toucher une lettre de la phrase qui joue la montre, rien d'autre : c'est ainsi qu'on écrit la seconde mesure d'une
// phrase. Toucher une autre la montre et y envoie la piste : à la mesure en jouant, tout de suite à l'arrêt. Tenir une
// lettre y envoie la piste même si elle est déjà dans la phrase.
import { reglage } from '../../../gen/registre';
import {
  estUneBoucle,
  motifsPour,
  type Motif,
  PAS_PAR_TOUR,
  PAS_PAR_VARIATION,
  PAS_VIDE,
  pasEcrit,
  valeurParmi,
  variationJouee,
  type Operation,
  type Piste,
  rangDeFrappe,
  tourDe,
  tourPour,
} from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { annoncer } from '../../etabli/annonces/annoncer';
import { enAttente } from '../../etabli/sections/compose/attente.svelte';
import { BOUCLE as LOOP } from '../../textes/bras-boucle';
import { PAS as T } from '../../textes/bras-pas';
import { melangerLesTranches } from '../boucle/gestes';
import { ICI } from '../ecran.svelte';
import { bras } from '../etat.svelte';
import { idee } from '../idee';
import type { Contexte } from '../page';
import { montre } from '../sound/etat.svelte';
import {
  BLANC,
  chevron,
  choix,
  CLAIR,
  couleurDuBras,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  lib,
  MOT,
  mot,
  rond,
  sous,
  trait,
} from '../traits';
import type { Toile } from '../toile';
import { estEcrite, LETTRES_PAR_PAGE, pagesDeLettres } from './ecrite';
import { changer, enCours, ouvrir } from './etaler-ici';
import { aSonSon, garderLeSon } from './garder';
import { ici } from './ici.svelte';
import { attendue, jouee, luA } from './jouee';

/** Sa hauteur, en unités : 44 points sur un petit iPhone aussi. */
export const LIGNE = 30;
const LETTRE = 30;
const [IDEE, ETALE, LONGUEUR, VIDER] = [124, 157, 192, 226] as const;

const longueurDe = (p: Piste): number => valeurParmi(p.motif, reglage('motif.longueur'));
/** Les variations que lit la boucle, dans l'ordre. */
export function laPhrase(p: Piste, depart: number): readonly number[] {
  const n = Math.min(Math.ceil(longueurDe(p) / PAS_PAR_VARIATION), MESURES_MAX);
  return lettresLues(depart, n, tourDe(p));
}
const lettresLues = (depart: number, n: number, tour: number): readonly number[] =>
  Array.from({ length: n }, (_, i) => Math.floor(pasEcrit(depart, i * PAS_PAR_VARIATION, tour) / PAS_PAR_VARIATION));
/** Une boucle ne dure jamais plus. */
const MESURES_MAX = PAS_PAR_TOUR / PAS_PAR_VARIATION;
// --- Ce qu'elle fait ------------------------------------------------------------------------------------

/** Envoie la piste jouer cette variation : à la mesure en jouant ; à l'arrêt, elle en part désormais. */
export function envoyer(tranche: number, v: number): void {
  if (atelier.joue) return atelier.lancerVariation(tranche, v);
  const a = { tranche, rang: 0, id: 'motif.depart' } as const;
  if (atelier.valeur(a) !== v) atelier.regler(a, v);
  // Ce qu'une main avait lancé, ou ce que dit la scène, l'emporterait sur ce qu'on vient d'écrire.
  const { scene } = live.moment;
  atelier.lancerVariation(tranche, variationJouee(atelier.projet, tranche, scene) === v ? null : v);
}
function toucherLaLettre(tranche: number, v: number, tenue = false): void {
  const piste = atelier.projet.pistes[tranche];
  if (piste === undefined) return;
  // Retoucher la lettre qu'on regarde montre sa pareille des quatre suivantes, sans rien lancer.
  if (!tenue && v === ici.variationDe(tranche))
    return ici.montrer((v + LETTRES_PAR_PAGE) % (pagesDeLettres(piste, v) * LETTRES_PAR_PAGE), tranche);
  ici.montrer(v, tranche);
  if (tenue || !laPhrase(piste, attendue(tranche) ?? jouee(tranche)).includes(v)) envoyer(tranche, v);
}

/** Les pas d'une mesure, rangée par rangée : une seule pour un instrument, huit pour un kit. */
const rangees = (p: Piste): readonly (readonly [fut: number | null, pas: Piste['pas']])[] =>
  p.futs.length > 0 ? p.futs.map((f, i) => [i, f.frappes] as const) : [[null, p.pas]];
/** Remplace cette variation par les pas que rend « quoi ». */
const ecrireLaMesure = (
  tranche: number,
  p: Piste,
  v: number,
  quoi: (rangee: Piste['pas'], j: number) => Piste['pas'][number],
): Operation[] =>
  rangees(p).map(([fut, l]) => ({
    op: 'poser_pas',
    tranche,
    rang: fut === null ? v * PAS_PAR_VARIATION : rangDeFrappe(fut, v * PAS_PAR_VARIATION),
    pas: Array.from({ length: PAS_PAR_VARIATION }, (_, j) => quoi(l, j)),
  }));

function vider(tranche: number): void {
  const p = atelier.projet.pistes[tranche];
  const v = ici.variationDe(tranche);
  if (p === undefined || !estEcrite(p, v)) return;
  atelier.faire({ op: 'ensemble', nom: 'vider', operations: ecrireLaMesure(tranche, p, v, () => PAS_VIDE) });
  void annoncer('annonce-balai', { quoi: T.mesure(T.lettres[v] ?? '') });
}

/** Un toucher : une, deux, quatre, huit mesures, puis une. Une mesure vide qu'elle gagne redit la phrase ; une mesure écrite se
 * joue telle quelle. Raccourcir n'efface rien. */
export function allonger(tranche: number): void {
  const p = atelier.projet.pistes[tranche];
  if (p === undefined) return;
  const avant = Math.min(Math.ceil(longueurDe(p) / PAS_PAR_VARIATION), MESURES_MAX);
  const apres = avant >= MESURES_MAX ? 1 : Math.min(avant * 2, MESURES_MAX);
  const depart = jouee(tranche);
  const operations: Operation[] = [
    { op: 'regler', adresse: { tranche, rang: 0, id: 'motif.longueur' }, valeur: apres * PAS_PAR_VARIATION },
  ];
  // Passé quatre mesures, la boucle tourne dans huit lettres : depuis B, C ou D, elle en lit d'autres qu'avant.
  const lues = lettresLues(depart, avant, tourDe(p));
  for (const [i, vers] of lettresLues(depart, apres, tourPour(apres * PAS_PAR_VARIATION)).entries()) {
    const de = lues[i % avant] ?? depart;
    if (vers === de || estEcrite(p, vers)) continue;
    operations.push(...ecrireLaMesure(tranche, p, vers, (l, j) => l[de * PAS_PAR_VARIATION + j] ?? PAS_VIDE));
  }
  atelier.faire({ op: 'ensemble', nom: 'longueur', operations });
}

/** Le pas dont on peut garder le son : celui qu'on tient, sinon le choisi, s'il a des réglages à lui. Null : aucun. */
function pasAGarder(tranche: number): number | null {
  const rang = atelier.kit ? ici.rang : (ici.tenu ?? ici.ecrit);
  return aSonSon(tranche, rang) ? rang : null;
}

// --- Ce qu'elle montre ----------------------------------------------------------------------------------

export function ligne(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const tranche = atelier.piste;
  const piste = montre().pistes[tranche];
  if (piste === undefined) return;
  const m = y + h / 2 - 5;
  const teinte = couleurDuBras(bras.place);
  if (enAttente.la) {
    const e = enCours();
    return e === null ? laProposition(X, y, h, tranche) : lEtalement(X, y, h, e);
  }

  const attend = attendue(tranche);
  const phrase = laPhrase(piste, jouee(tranche));
  const lue = X.joue ? Math.floor(luA(atelier.projet, tranche, piste, X.pasEntier) / PAS_PAR_VARIATION) : -1;
  const page = Math.floor(ici.variation / LETTRES_PAR_PAGE);
  const premiere = page * LETTRES_PAR_PAGE;
  // Chaque page de quatre lettres, d'un trait au-dessus : le clair est celle qu'on voit, un grain dit ce qui se joue ailleurs.
  const pages = pagesDeLettres(piste, ici.variation);
  const [large, air] = [(LETTRES_PAR_PAGE * LETTRE) / pages, 28 / pages];
  for (let h2 = 0; h2 < pages; h2++) {
    const [a, b] = [MARGE + h2 * large + air, MARGE + (h2 + 1) * large - air];
    const vue = h2 === page;
    trait(E, [[a, y + 2], [b, y + 2]], vue ? BLANC : ETEINT, { gras: vue ? 1.1 : 0.8, teinte: vue ? teinte : null }); // prettier-ignore
    if (!vue && lue >= 0 && Math.floor(lue / LETTRES_PAR_PAGE) === h2) grain(E, b + 4, y + 2, BLANC, 1, teinte);
  }
  for (let i = 0; i < LETTRES_PAR_PAGE; i++) {
    const v = premiere + i;
    const lettre = T.lettres[v] ?? '';
    const x = MARGE + (i + 0.5) * LETTRE;
    const la = v === ici.variation;
    const w = largeurMot(lettre);
    mot(E, x, m, lettre, { a: 'c', n: la ? BLANC : estEcrite(piste, v) ? CLAIR : FAIBLE });
    const bas = m + 15.5;
    if (attend === v) sous(E, x - w / 2, x + w / 2, bas, { attend: true });
    else if (la) sous(E, x - w / 2, x + w / 2, bas, { n: BLANC, teinte });
    // Les mesures d'une phrase se tiennent : un trait fin d'un bord à l'autre de chacune.
    if (phrase.length > 1 && phrase.includes(v)) trait(E, [[x - LETTRE / 2 + 3, bas + 3], [x + LETTRE / 2 - 3, bas + 3]], MOT, { gras: 0.6, teinte }); // prettier-ignore
    if (lue === v) grain(E, x + 9, m + 1, BLANC, 1, teinte);
    X.cible(MARGE + i * LETTRE, y, LETTRE, h, {
      nom: `variation ${lettre}`,
      faire: () => toucherLaLettre(tranche, v),
      long: () => toucherLaLettre(tranche, v, true),
    });
  }

  // Une boucle ne se propose pas : ses tranches se mélangent.
  const boucle = estUneBoucle(atelier.projet, tranche);
  if (boucle) {
    const xi = (IDEE + ETALE) / 2;
    lib(E, xi, m + 1, LOOP.melanger, { n: CLAIR, a: 'c', z: dans(LOOP.melanger, ETALE - IDEE) });
    X.cible(IDEE, y, ETALE - IDEE, h, { nom: LOOP.melanger, faire: () => melangerLesTranches(tranche) });
  } else demande(X, y, h, IDEE, ETALE - IDEE, T.idee, idee.possible(tranche) ? () => idee.demander(tranche) : null);
  const rang = pasAGarder(tranche);
  if (rang === null)
    demande(X, y, h, ETALE, LONGUEUR - ETALE, T.etaler, () =>
      ouvrir(tranche, ici.variationDe(tranche), atelier.kit ? ici.fut : undefined),
    );
  else {
    // Le rond d'un pas qui a ses réglages, puis KEEP.
    const l = largeurMot(T.garder, 1.5);
    const x = (ETALE + LONGUEUR - l - 7) / 2;
    rond(E, x + 1.8, m + 4.8, 1.8, BLANC);
    lib(E, x + 7, m + 1, T.garder, { n: BLANC });
    X.cible(ETALE, y, LONGUEUR - ETALE, h, { nom: T.garderLeSon, faire: () => garderLeSon(tranche, rang, ICI) });
  }

  // La longueur de la boucle, en pas : un toucher la double, glisser la règle pas à pas.
  const n = longueurDe(piste);
  const adresse = { tranche, rang: 0, id: 'motif.longueur' } as const;
  const xl = (LONGUEUR + VIDER) / 2;
  mot(E, xl, m - 3, String(n), { n: CLAIR, a: 'c' });
  lib(E, xl, m + 10, T.pas, { n: MOT, z: 1.1, a: 'c' });
  X.cible(LONGUEUR, y, VIDER - LONGUEUR, h, {
    nom: 'longueur',
    faire: () => allonger(tranche),
    valeur: () => n,
    glisser(d, v0, g) {
      const vers = Math.min(Math.max(Math.round(v0 + d / 3), 1), PAS_PAR_TOUR);
      if (atelier.valeur(adresse) !== vers) atelier.regler(adresse, vers, g.numero);
    },
  });

  const plein = estEcrite(piste, ici.variation);
  corbeille(E, VIDER + 15, m + 4, plein ? CLAIR : ETEINT);
  if (plein) X.cible(VIDER, y, 256 - VIDER, h, { nom: 'vider', faire: () => vider(tranche) });
}
const dans = (s: string, l: number): number => Math.min(1.5, (l - 3) / largeurMot(s, 1));
/** Un mot souligné de tirets : ce qu'il donne s'entend avant de s'écrire. Null : il est éteint. */
function demande(
  X: Contexte,
  y: number,
  h: number,
  x: number,
  l: number,
  nom: string,
  faire: (() => void) | null,
): void {
  const { E } = X;
  const m = y + h / 2 - 5;
  const z = dans(nom, l);
  const w = largeurMot(nom, z);
  const c = x + l / 2;
  lib(E, c, m + 1, nom, { n: faire === null ? ETEINT : CLAIR, a: 'c', z });
  if (faire === null) return;
  trait(E, [[c - w / 2, m + 13], [c + w / 2, m + 13]], CLAIR, { tirets: [2, 2.4], gras: 0.8 }); // prettier-ignore
  X.cible(x, y, l, h, { nom, faire });
}
const MARGE = 4;

/** Ce qu'elle propose s'entend sans être écrit : une autre, la garder, la rendre. */
function laProposition(X: Contexte, y: number, h: number, tranche: number): void {
  const motifs = motifsPour(atelier.projet, tranche);
  const place = idee.place(tranche);
  if (motifs.length > 0 && place !== null) return lesMotifs(X, y, h, tranche, motifs[place]);
  const m = y + h / 2 - 4;
  lib(X.E, 8, m, T.propose, { n: CLAIR });
  const mots = [
    [T.encore, 126, () => idee.demander(tranche), idee.possible(tranche)],
    [T.garder, 178, () => enAttente.garder(), true],
    [T.revenir, 230, () => enAttente.revenir(), true],
  ] as const;
  for (const [nom, x, faire, peut] of mots) {
    choix(X.E, x, m, nom, false, { n: !peut ? ETEINT : nom === T.garder ? BLANC : CLAIR });
    if (peut) X.cible(x - 25, y, 50, h, { nom, faire });
  }
}

/** Sur un kit ou un bras qui joue ses notes : ‹ le motif ›, KEEP, BACK. « motif » absent : l'idée tirée au sort, qu'on
 * touche pour en avoir une autre. */
function lesMotifs(X: Contexte, y: number, h: number, tranche: number, motif: Motif | undefined): void {
  const { E } = X;
  const m = y + h / 2 - 5;
  const [c, nom] = [89, motif?.nom ?? T.idee];
  lib(E, c, m - 3, nom, { n: BLANC, a: 'c', z: dans(nom, 112) });
  lib(E, c, m + 10, motif === undefined ? T.encore : T.bpm(motif.tempo), { n: MOT, a: 'c', z: 1.1 });
  if (motif === undefined) X.cible(30, y, 118, h, { nom: T.encore, faire: () => idee.demander(tranche) });
  for (const [sens, x, quoi] of [
    [-1, 0, T.motifAvant],
    [1, 148, T.motifApres],
  ] as const) {
    chevron(E, x + 15, m + 5, sens);
    X.cible(x, y, 30, h, { nom: quoi, faire: () => idee.tourner(tranche, sens) });
  }
  for (const [dit, x, faire] of [
    [T.garder, 197, () => enAttente.garder()],
    [T.revenir, 237, () => enAttente.revenir()],
  ] as const) {
    choix(E, x, m + 1, dit, false, { n: dit === T.garder ? BLANC : CLAIR });
    X.cible(x - 19, y, 38, h, { nom: dit, faire });
  }
}

/** SPREAD : HITS et OVER se touchent (un de plus) ou se glissent ; KEEP écrit, BACK rend. */
function lEtalement(X: Contexte, y: number, h: number, e: NonNullable<ReturnType<typeof enCours>>): void {
  const { E } = X;
  const m = y + h / 2 - 5;
  const nombres = [
    ['coups', T.coups, 4, 1, e.sur],
    ['sur', T.sur, 68, 2, PAS_PAR_VARIATION],
  ] as const;
  for (const [quoi, nom, x, bas, haut] of nombres) {
    const v = e[quoi];
    const w = lib(E, x + 6, m + 1.5, nom, { n: MOT });
    mot(E, x + 11 + w, m, String(v), { n: BLANC });
    X.cible(x, y, 62, h, {
      nom,
      faire: () => changer(quoi, v + 1),
      valeur: () => v,
      glisser: (d, v0) => changer(quoi, Math.min(Math.max(Math.round(v0 + d / 6), bas), haut)),
    });
  }
  for (const [nom, x, faire] of [
    [T.garder, 164, () => enAttente.garder()],
    [T.revenir, 224, () => enAttente.revenir()],
  ] as const) {
    choix(E, x, m + 1, nom, false, { n: nom === T.garder ? BLANC : CLAIR });
    X.cible(x - 30, y, 60, h, { nom, faire });
  }
}

function corbeille(E: Toile, x: number, y: number, n: number): void {
  trait(E, [[x - 5, y - 4], [x + 5, y - 4]], n); // prettier-ignore
  trait(E, [[x - 2, y - 4], [x - 2, y - 6], [x + 2, y - 6], [x + 2, y - 4]], n); // prettier-ignore
  trait(E, [[x - 4, y - 3], [x - 3.2, y + 6], [x + 3.2, y + 6], [x + 4, y - 3]], n); // prettier-ignore
}
