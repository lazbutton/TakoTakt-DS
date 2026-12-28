// La ligne sous les pas et sous la grille : A B C D, IDEA, la longueur, vider. La même pour les deux.
//
// Une lettre est une mesure du motif. Sous elle, un trait : celle qu'on regarde ; plus fin, celles que joue la boucle (une
// phrase de deux mesures en prend deux) ; en ambre et en tirets, celle qui part à la mesure. Un point : celle qu'on entend.
//
// Toucher une lettre de la phrase qui joue la montre, rien d'autre : c'est ainsi qu'on écrit la seconde mesure d'une
// phrase. Toucher une autre la montre et y envoie la piste : à la mesure en jouant, tout de suite à l'arrêt. Tenir une
// lettre y envoie la piste même si elle est déjà dans la phrase.
import { NOMBRES, reglage } from '../../../gen/registre';
import {
  estUneBoucle,
  PAS_PAR_VARIATION,
  PAS_VIDE,
  pasEcrit,
  valeurParmi,
  variationJouee,
  VARIATIONS_PAR_PISTE,
  type Operation,
  type Piste,
} from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { annoncer } from '../../etabli/annonces/annoncer';
import { enAttente } from '../../etabli/sections/compose/attente.svelte';
import { BOUCLE as LOOP } from '../../textes/bras-boucle';
import { PAS as T } from '../../textes/bras-pas';
import { melangerLesTranches } from '../boucle/gestes';
import { bras } from '../etat.svelte';
import { idee } from '../idee';
import type { Contexte } from '../page';
import { montre } from '../sound/etat.svelte';
import {
  BLANC,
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
  sous,
  trait,
} from '../traits';
import type { Toile } from '../toile';
import { ici } from './ici.svelte';
import { attendue, jouee, luA } from './jouee';

/** Sa hauteur, en unités : 44 points sur un petit iPhone aussi. */
export const LIGNE = 30;
const LETTRE = 30;
const [IDEE, LONGUEUR, VIDER] = [124, 168, 222] as const;

const longueurDe = (p: Piste): number => valeurParmi(p.motif, reglage('motif.longueur'));
/** Les variations que lit la boucle, dans l'ordre. */
export function laPhrase(p: Piste, depart: number): readonly number[] {
  const n = Math.ceil(longueurDe(p) / PAS_PAR_VARIATION);
  return Array.from({ length: Math.min(n, VARIATIONS_PAR_PISTE) }, (_, i) => (depart + i) % VARIATIONS_PAR_PISTE);
}
/** Y a-t-il quelque chose d'écrit dans cette variation ? */
export function estEcrite(p: Piste, v: number): boolean {
  const de = v * PAS_PAR_VARIATION;
  const plein = (l: Piste['pas']): boolean =>
    l.slice(de, de + PAS_PAR_VARIATION).some((x) => Object.keys(x.reglages).length + Object.keys(x.verrous).length > 0);
  return p.futs.length > 0 ? p.futs.some((f) => plein(f.frappes)) : plein(p.pas);
}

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
  ici.montrer(v, tranche);
  if (tenue || !laPhrase(piste, attendue(tranche) ?? jouee(tranche)).includes(v)) envoyer(tranche, v);
}

/** Les pas d'une mesure, rangée par rangée : une seule pour un instrument, huit pour un kit. */
const rangees = (p: Piste): readonly (readonly [debut: number, pas: Piste['pas']])[] =>
  p.futs.length > 0 ? p.futs.map((f, i) => [i * NOMBRES.pas, f.frappes] as const) : [[0, p.pas]];
/** Remplace cette variation par les pas que rend « quoi ». */
const ecrireLaMesure = (
  tranche: number,
  p: Piste,
  v: number,
  quoi: (rangee: Piste['pas'], j: number) => Piste['pas'][number],
): Operation[] =>
  rangees(p).map(([debut, l]) => ({
    op: 'poser_pas',
    tranche,
    rang: debut + v * PAS_PAR_VARIATION,
    pas: Array.from({ length: PAS_PAR_VARIATION }, (_, j) => quoi(l, j)),
  }));

function vider(tranche: number): void {
  const p = atelier.projet.pistes[tranche];
  const v = ici.variationDe(tranche);
  if (p === undefined || !estEcrite(p, v)) return;
  atelier.faire({ op: 'ensemble', nom: 'vider', operations: ecrireLaMesure(tranche, p, v, () => PAS_VIDE) });
  void annoncer('annonce-balai', { quoi: T.mesure(T.lettres[v] ?? '') });
}

/** Un toucher : une, deux, quatre mesures, puis une. Une mesure vide qu'elle gagne redit la phrase ; une mesure écrite se
 * joue telle quelle. Raccourcir n'efface rien. */
export function allonger(tranche: number): void {
  const p = atelier.projet.pistes[tranche];
  if (p === undefined) return;
  const avant = Math.ceil(longueurDe(p) / PAS_PAR_VARIATION);
  const apres = avant >= VARIATIONS_PAR_PISTE ? 1 : avant * 2 > VARIATIONS_PAR_PISTE ? VARIATIONS_PAR_PISTE : avant * 2;
  const depart = jouee(tranche);
  const operations: Operation[] = [
    { op: 'regler', adresse: { tranche, rang: 0, id: 'motif.longueur' }, valeur: apres * PAS_PAR_VARIATION },
  ];
  for (let i = avant; i < apres; i++) {
    const vers = (depart + i) % VARIATIONS_PAR_PISTE;
    if (estEcrite(p, vers)) continue;
    const de = (depart + (i % avant)) % VARIATIONS_PAR_PISTE;
    operations.push(...ecrireLaMesure(tranche, p, vers, (l, j) => l[pasEcrit(de, j)] ?? PAS_VIDE));
  }
  atelier.faire({ op: 'ensemble', nom: 'longueur', operations });
}

// --- Ce qu'elle montre ----------------------------------------------------------------------------------

export function ligne(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const tranche = atelier.piste;
  const piste = montre().pistes[tranche];
  if (piste === undefined) return;
  const m = y + h / 2 - 5;
  const teinte = couleurDuBras(bras.place);
  if (enAttente.la) return laProposition(X, y, h, tranche);

  const attend = attendue(tranche);
  const phrase = laPhrase(piste, jouee(tranche));
  const lue = X.joue ? Math.floor(luA(atelier.projet, tranche, piste, X.pasEntier) / PAS_PAR_VARIATION) : -1;
  for (const [v, lettre] of T.lettres.entries()) {
    const x = MARGE + (v + 0.5) * LETTRE;
    const la = v === ici.variation;
    const w = largeurMot(lettre);
    mot(E, x, m, lettre, { a: 'c', n: la ? BLANC : estEcrite(piste, v) ? CLAIR : FAIBLE });
    const bas = m + 15.5;
    if (attend === v) sous(E, x - w / 2, x + w / 2, bas, { attend: true });
    else if (la) sous(E, x - w / 2, x + w / 2, bas, { n: BLANC, teinte });
    // Les mesures d'une phrase se tiennent : un trait fin d'un bord à l'autre de chacune.
    if (phrase.length > 1 && phrase.includes(v)) trait(E, [[x - LETTRE / 2 + 3, bas + 3], [x + LETTRE / 2 - 3, bas + 3]], MOT, { gras: 0.6, teinte }); // prettier-ignore
    if (lue === v) grain(E, x + 9, m + 1, BLANC, 1, teinte);
    X.cible(MARGE + v * LETTRE, y, LETTRE, h, {
      nom: `variation ${lettre}`,
      faire: () => toucherLaLettre(tranche, v),
      long: () => toucherLaLettre(tranche, v, true),
    });
  }

  // Une boucle ne se propose pas : ses tranches se mélangent.
  const boucle = estUneBoucle(atelier.projet, tranche);
  const peut = !boucle && idee.possible(tranche);
  const [xi, li] = [IDEE + 22, largeurMot(T.idee, 1.5)];
  if (boucle) {
    const z = Math.min(1.5, (LONGUEUR - IDEE - 3) / largeurMot(LOOP.melanger, 1));
    lib(E, xi, m + 1, LOOP.melanger, { n: CLAIR, a: 'c', z });
    X.cible(IDEE, y, LONGUEUR - IDEE, h, { nom: LOOP.melanger, faire: () => melangerLesTranches(tranche) });
  } else lib(E, xi, m + 1, T.idee, { n: peut ? CLAIR : ETEINT, a: 'c' });
  if (peut) {
    trait(E, [[xi - li / 2, m + 13], [xi + li / 2, m + 13]], CLAIR, { tirets: [2, 2.4], gras: 0.8 }); // prettier-ignore
    X.cible(IDEE, y, LONGUEUR - IDEE, h, { nom: T.idee, faire: () => idee.demander(tranche) });
  }

  // La longueur de la boucle, en pas : un toucher la double, glisser la règle pas à pas.
  const n = longueurDe(piste);
  const adresse = { tranche, rang: 0, id: 'motif.longueur' } as const;
  const wn = mot(E, LONGUEUR + 5, m, String(n), { n: CLAIR });
  lib(E, LONGUEUR + 9 + wn, m + 4.5, T.pas, { n: MOT, z: 1.1 });
  X.cible(LONGUEUR, y, VIDER - LONGUEUR, h, {
    nom: 'longueur',
    faire: () => allonger(tranche),
    valeur: () => n,
    glisser(d, v0, g) {
      const vers = Math.min(Math.max(Math.round(v0 + d / 3), 1), NOMBRES.pas);
      if (atelier.valeur(adresse) !== vers) atelier.regler(adresse, vers, g.numero);
    },
  });

  const plein = estEcrite(piste, ici.variation);
  corbeille(E, VIDER + 17, m + 4, plein ? CLAIR : ETEINT);
  if (plein) X.cible(VIDER, y, 256 - VIDER, h, { nom: 'vider', faire: () => vider(tranche) });
}
const MARGE = 4;

/** Ce qu'elle propose s'entend sans être écrit : une autre, la garder, la rendre. */
function laProposition(X: Contexte, y: number, h: number, tranche: number): void {
  const m = y + h / 2 - 4;
  lib(X.E, 8, m, T.propose, { n: CLAIR });
  const mots = [
    [T.encore, 128, () => idee.demander(tranche), idee.possible(tranche)],
    [T.garder, 180, () => enAttente.garder(), true],
    [T.revenir, 229, () => enAttente.revenir(), true],
  ] as const;
  for (const [nom, x, faire, peut] of mots) {
    choix(X.E, x, m, nom, false, { n: !peut ? ETEINT : nom === T.garder ? BLANC : CLAIR });
    if (peut) X.cible(x - 25, y, 50, h, { nom, faire });
  }
}

function corbeille(E: Toile, x: number, y: number, n: number): void {
  trait(E, [[x - 5, y - 4], [x + 5, y - 4]], n); // prettier-ignore
  trait(E, [[x - 2, y - 4], [x - 2, y - 6], [x + 2, y - 6], [x + 2, y - 4]], n); // prettier-ignore
  trait(E, [[x - 4, y - 3], [x - 3.2, y + 6], [x + 3.2, y + 6], [x + 4, y - 3]], n); // prettier-ignore
}
