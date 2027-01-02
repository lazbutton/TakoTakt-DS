// La ligne entre le dessin et la grille : A B C D, combien de mesures, SELECT, PASTE, vider ; et quand on a pris des notes,
// ce qu'on peut en faire. IDEA, et la ligne tant qu'une idée attend :
// ../harmonie/idee.ts. `ligneMotif` de la maquette.
//
// Une lettre est l'endroit d'où part la phrase. Sous elle, un trait : celle qu'on montre ; en ambre et en tirets, elle attend
// la mesure ; un trait fin d'un bord à l'autre de chacune : la phrase en prend plusieurs. Un point : celle qu'on entend.
//
// Cliquer un des chiffres fait une, deux, quatre, huit mesures. Tirer dessus règle la longueur pas à pas : sept contre onze.
// Quand ce n'est aucun des quatre, le nombre de pas se lit sous eux, là où serait le trait du choisi.
import { attendue, luA } from '../../bras/pas/jouee';
import { estEcrite, LETTRES_PAR_PAGE, pagesDeLettres } from '../../bras/pas/ecrite';
import { aSonSon, garderLeSon } from '../../bras/pas/garder';
import { envoyer, laPhrase } from '../../bras/pas/ligne';
import { atelier } from '../../etat/atelier.svelte';
import { PAS } from '../../textes/bras-pas';
import { GRILLE as T } from '../../textes/bureau-grille';
import { IDEE, idee, ligneDIdee, motIdee, motPattern } from '../harmonie/idee';
import { MELANGER, motMelanger } from '../boucle/attraper.svelte';
import { bureau } from '../etat.svelte';
import type { Contexte } from '../page';
import {
  BLANC,
  choix,
  CLAIR,
  corbeille,
  couleurDuBras,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  lib,
  MOT,
  mot,
  mots,
  rond,
  sous,
  trait,
  chevron,
} from '../traits';
import { coller, copier, couper, doubler, effacer, longueur, mesures, seColle, vider } from './actes';
import { ecriture } from './etat.svelte';
import { enMesures, MESURES, rangDe } from './loi';

export const LIGNE = 30;
const [LETTRE, CHIFFRE] = [23, 20] as const;
/** Où est IDEA, après la dernière lettre. */
const IDEA = 112;
/** Ce qu'il faut tirer sur les mesures pour un pas de plus, en unités. */
const PAR_PAS = 4;

export function ligne(X: Contexte, l: number, h: number): void {
  if (idee.tient) return ligneDIdee(X, l, h);
  const garde = aGarder();
  if (ecriture.actions || garde !== null) return desNotes(X, h, garde);
  const { E } = X;
  const m = h / 2 - 5;
  const tranche = atelier.piste;
  const piste = (atelier.essai ?? atelier.projet).pistes[tranche];
  if (piste === undefined) return;
  const teinte = couleurDuBras(bureau.place);
  const depart = ecriture.depart();
  const phrase = laPhrase(piste, depart);
  const attend = attendue(tranche);
  const lue = X.joue ? Math.floor(luA(atelier.projet, tranche, piste, X.pasEntier) / 16) : -1;
  // Quatre lettres ; le chevron montre les suivantes, sans rien lancer.
  const pages = pagesDeLettres(piste, depart);
  const page = ecriture.lettres(tranche, pages);
  const premiere = page * LETTRES_PAR_PAGE;
  for (const [j, lettre] of PAS.lettres.slice(premiere, premiere + LETTRES_PAR_PAGE).entries()) {
    const [i, x] = [premiere + j, 8 + j * LETTRE];
    const w = largeurMot(lettre);
    mot(E, x, m, lettre, { a: 'c', n: i === depart ? BLANC : estEcrite(piste, i) ? CLAIR : FAIBLE });
    if (i === depart) sous(E, x - w / 2, x + w / 2, m + 15.5, { n: BLANC, teinte, attend: attend === i });
    if (phrase.length > 1 && phrase.includes(i))
      trait(E, [[x - LETTRE / 2 + 2, m + 18.5], [x + LETTRE / 2 - 2, m + 18.5]], MOT, { gras: 0.6, teinte }); // prettier-ignore
    if (lue === i) grain(E, x + 9, m + 1, BLANC, 1, teinte);
    X.cible(x - LETTRE / 2, 0, LETTRE, h, { nom: `variation ${lettre}`, faire: () => envoyer(tranche, i) });
  }
  const ailleurs = lue >= 0 && Math.floor(lue / LETTRES_PAR_PAGE) !== page;
  chevron(E, 8 + 4 * LETTRE - 4, m + 6, page < pages - 1 ? 1 : -1, FAIBLE);
  if (ailleurs) grain(E, 8 + 4 * LETTRE - 4, m + 16, BLANC, 1, teinte);
  X.cible(8 + 4 * LETTRE - LETTRE / 2, 0, IDEA - 4 - (8 + 4 * LETTRE - LETTRE / 2), h, {
    nom: 'les autres lettres',
    faire: () => ecriture.tournerLesLettres(tranche, pages),
  });
  const v = ecriture.vue;
  // Une boucle ne s'invente pas : à la place d'une idée, ses tranches dans un autre ordre.
  const boucle = v?.sorte === 'tranche';
  (boucle ? motMelanger : motIdee)(X, IDEA, h);
  if (v === null) return;
  let u = IDEA + (boucle ? MELANGER : IDEE) + 10;
  const la = enMesures(v.lus);
  if (la === null) lib(E, u + (MESURES.length * CHIFFRE) / 2, m + 13, T.pas(v.lus), { n: BLANC, a: 'c', z: 1.25 });
  for (const n of MESURES) {
    choix(E, u + CHIFFRE / 2, m, String(n), n === la, { z: 2, teinte });
    X.cible(u, 0, CHIFFRE, h, {
      nom: `${n} mesures`,
      curseur: 'ew-resize',
      molette: true,
      faire: () => mesures(n),
      valeur: () => v.lus,
      glisser: (d, v0, g) => longueur(v0 + d / PAR_PAS, g.numero),
    });
    u += CHIFFRE;
  }
  // PASTE, ou SHUFFLE, prennent la place du mot BARS : à cinq, la corbeille serait dessous.
  const colle = seColle();
  const serre = colle || boucle || l < 440;
  const fin = serre ? u - 6 : u + 4 + lib(E, u + 4, m + 1.5, T.mesures, { n: FAIBLE });
  mots(
    X,
    fin + (colle ? 12 : 22),
    0,
    h,
    [
      ...motPattern(),
      [T.choisir, () => (ecriture.choisit = !ecriture.choisit), { la: ecriture.choisit }],
      ...(colle ? ([[T.coller, coller]] as const) : []),
    ],
    { ecart: colle ? 9 : serre ? 14 : 20, teinte },
  );
  const plein = ecriture.notes.length > 0;
  corbeille(E, l - 9, m + 4, plein ? CLAIR : ETEINT);
  if (plein)
    X.cible(l - 20, 0, 22, h, {
      nom: 'vider',
      faire: () => vider(PAS.mesure(phrase.map((i) => PAS.lettres[i] ?? '').join(''))),
    });
}

/** La seule note prise, si elle porte des réglages à elle (son petit rond) : son bras et son rang. Null : aucune. */
export function aGarder(): { readonly tranche: number; readonly rang: number } | null {
  const { vue: v, sel } = ecriture;
  const [c] = sel;
  if (v === null || c === undefined || sel.length > 1) return null;
  const rang = rangDe(v, c);
  return aSonSon(v.tranche, rang) ? { tranche: v.tranche, rang } : null;
}

/** Combien on en a pris, et ce qu'on peut en faire. */
export function desNotes(X: Contexte, h: number, garde: ReturnType<typeof aGarder>): void {
  const n = ecriture.sel.length;
  const dit =
    ecriture.sorte === 'kit'
      ? T.coups(n)
      : ecriture.sorte === 'note' || ecriture.sorte === 'degre'
        ? T.notes(n)
        : T.pas(n);
  const w = lib(X.E, 2, h / 2 - 3.5, dit, { n: BLANC });
  const apres = mots(
    X,
    w + 26,
    0,
    h,
    [
      [T.copier, copier],
      [T.couper, couper],
      [T.doubler, doubler],
      ...(seColle() ? ([[T.coller, coller]] as const) : []),
      [T.effacer, effacer],
      [T.fini, () => void ecriture.lacher(), { n: BLANC }],
    ],
    { ecart: 20 },
  );
  if (garde === null) return;
  // Au bout, le rond de sa note puis KEEP : son son va dans « mes sons ». Rien de ce qui est avant lui ne bouge.
  const x = apres + 18;
  const m = h / 2 - 5;
  rond(X.E, x + 2, m + 4.8, 1.8, BLANC);
  const large = lib(X.E, x + 8, m + 1, PAS.garder, { n: BLANC });
  X.cible(x - 4, 0, large + 16, h, { nom: PAS.garderLeSon, faire: () => garderLeSon(garde.tranche, garde.rang) });
}
