// La ligne entre le dessin et la grille : A B C D, combien de mesures, SELECT, PASTE, vider ; et quand on a pris des notes,
// ce qu'on peut en faire. IDEA, et la ligne tant qu'une idée attend :
// ../harmonie/idee.ts. `ligneMotif` de la maquette.
//
// Une lettre est l'endroit d'où part la phrase. Sous elle, un trait : celle qu'on montre ; en ambre et en tirets, elle attend
// la mesure ; un trait fin d'un bord à l'autre de chacune : la phrase en prend plusieurs. Un point : celle qu'on entend.
import { attendue, luA } from '../../bras/pas/jouee';
import { estEcrite } from '../../bras/pas/ecrite';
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
  sous,
  trait,
} from '../traits';
import { coller, copier, couper, doubler, effacer, mesures, seColle, vider } from './actes';
import { ecriture } from './etat.svelte';
import { MESURES } from './loi';
import { LETTRES_A_L_ECRAN } from '../../etendue';

export const LIGNE = 30;
const [LETTRE, CHIFFRE] = [26, 21] as const;
/** Où est IDEA, après la dernière lettre. */
const IDEA = 116;

export function ligne(X: Contexte, l: number, h: number): void {
  if (idee.tient) return ligneDIdee(X, l, h);
  if (ecriture.actions) return desNotes(X, h);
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
  for (const [i, lettre] of PAS.lettres.slice(0, LETTRES_A_L_ECRAN).entries()) {
    const x = 8 + i * LETTRE;
    const w = largeurMot(lettre);
    mot(E, x, m, lettre, { a: 'c', n: i === depart ? BLANC : estEcrite(piste, i) ? CLAIR : FAIBLE });
    if (i === depart) sous(E, x - w / 2, x + w / 2, m + 15.5, { n: BLANC, teinte, attend: attend === i });
    if (phrase.length > 1 && phrase.includes(i))
      trait(E, [[x - LETTRE / 2 + 2, m + 18.5], [x + LETTRE / 2 - 2, m + 18.5]], MOT, { gras: 0.6, teinte }); // prettier-ignore
    if (lue === i) grain(E, x + 9, m + 1, BLANC, 1, teinte);
    X.cible(x - LETTRE / 2, 0, LETTRE, h, { nom: `variation ${lettre}`, faire: () => envoyer(tranche, i) });
  }
  const v = ecriture.vue;
  // Une boucle ne s'invente pas : à la place d'une idée, ses tranches dans un autre ordre.
  const boucle = v?.sorte === 'tranche';
  (boucle ? motMelanger : motIdee)(X, IDEA, h);
  if (v === null) return;
  let u = IDEA + (boucle ? MELANGER : IDEE) + 10;
  for (const n of MESURES) {
    choix(E, u + CHIFFRE / 2, m, String(n), v.lus === n * 16, { z: 2, teinte });
    X.cible(u, 0, CHIFFRE, h, { nom: `${n} mesures`, faire: () => mesures(n) });
    u += CHIFFRE;
  }
  // PASTE, ou SHUFFLE, prennent la place du mot BARS : à cinq, la corbeille serait dessous.
  const colle = seColle();
  const serre = colle || boucle;
  const fin = serre ? u - 6 : u + 4 + lib(E, u + 4, m + 1.5, T.mesures, { n: FAIBLE });
  mots(
    X,
    fin + (colle && boucle ? 13 : 22),
    0,
    h,
    [
      ...motPattern(),
      [T.choisir, () => (ecriture.choisit = !ecriture.choisit), { la: ecriture.choisit }],
      ...(colle ? ([[T.coller, coller]] as const) : []),
    ],
    { ecart: colle && boucle ? 10 : serre ? 16 : 20, teinte },
  );
  const plein = ecriture.notes.length > 0;
  corbeille(E, l - 9, m + 4, plein ? CLAIR : ETEINT);
  if (plein)
    X.cible(l - 20, 0, 22, h, {
      nom: 'vider',
      faire: () => vider(PAS.mesure(phrase.map((i) => PAS.lettres[i] ?? '').join(''))),
    });
}

/** Combien on en a pris, et ce qu'on peut en faire. */
function desNotes(X: Contexte, h: number): void {
  const n = ecriture.sel.length;
  const dit =
    ecriture.sorte === 'kit'
      ? T.coups(n)
      : ecriture.sorte === 'note' || ecriture.sorte === 'degre'
        ? T.notes(n)
        : T.pas(n);
  const w = lib(X.E, 2, h / 2 - 3.5, dit, { n: BLANC });
  mots(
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
}
