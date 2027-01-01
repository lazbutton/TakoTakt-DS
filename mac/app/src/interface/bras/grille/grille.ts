// La grille d'une mélodie et d'un kit (S521) : seize pas d'un bord à l'autre, dix notes de la gamme ou huit fûts. On peint
// du doigt (loi.ts, peindre.ts). Le nom d'une ligne se touche pour l'entendre ; ceux d'une mélodie se glissent, et la grille
// défile ; celui d'un fût le choisit. Dessous, la ligne A B C D et les réglages du pas, les mêmes que sous les pas.
import { reglage } from '../../../gen/registre';
import { PAS_PAR_VARIATION, pasEcrit, valeurParmi, rangDeFrappe } from '../../../modele';
import { nomDeNote } from '../../composants/touches';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { enAttente } from '../../etabli/sections/compose/attente.svelte';
import { FUTS } from '../../pupitre/lecture';
import { pageDUneFrappe, pageDUnPas } from '../../pupitre/pages';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import { sEntend } from '../gestes';
import type { Contexte, DessinDuHaut, Page } from '../page';
import { PREMIERE } from '../fichiers/decoupe';
import { ici } from '../pas/ici.svelte';
import { jouee } from '../pas/jouee';
import { laPhrase, ligne, LIGNE } from '../pas/ligne';
import { dessinDuPanneau, doigtDuPanneau, panneau } from '../pas/panneau';
import { seTait } from '../pas/tours';
import { surLaMesure, tete } from '../pas/vue';
import { choisie } from '../sound/decoupe.svelte';
import { dessinDUnPas } from '../sound/epure';
import { montre } from '../sound/etat.svelte';
import { arc, BLANC, CLAIR, coupe, couleurDuBras, ETEINT, FAIBLE, FOND, grain, lib, MOT, trait } from '../traits'; // prettier-ignore
import { fenetre } from './fenetre.svelte';
import { COLONNES, estLaTonique, noteDeLaLigne, posees, voir, type Posee, type Vue } from './loi';
import { lever, peindre, sonner } from './peindre';

/** Où commence la grille ; ses noms sont à gauche. Une colonne. */
const NOMS = 30;
const COLONNE = 222 / COLONNES;
/** Le panneau du pas, dessous. */
const PANNEAU = 42;
const DROITE = NOMS + COLONNES * COLONNE;

/** Ce qu'on voit : le morceau, ou ce que la pieuvre propose. */
function laVue(): Vue | null {
  const p = montre();
  const tranche = atelier.piste;
  const { variation } = ici;
  const nue = voir(p, tranche, variation, 0);
  if (nue === null || nue.kit) return nue;
  const proposee = enAttente.la ? (enAttente.ici?.operation ?? null) : null;
  const ou = `${atelier.fichier?.chemin ?? ''} ${variation}`;
  const haut = fenetre.pour(ou, tranche, proposee, nue.gamme, () => posees(nue).map((x) => x.note), nue.decoupe?.d.coupes.length); // prettier-ignore
  return { ...nue, haut };
}
/** Combien de colonnes de cette variation la boucle lit ; toutes, si elle n'en joue pas. */
function colonnesLues(tranche: number, variation: number): number {
  const piste = montre().pistes[tranche];
  if (piste === undefined) return COLONNES;
  const rang = laPhrase(piste, jouee(tranche)).indexOf(variation);
  if (rang < 0) return COLONNES;
  const reste = valeurParmi(piste.motif, reglage('motif.longueur')) - rang * PAS_PAR_VARIATION;
  return reste <= 0 ? COLONNES : Math.min(reste, COLONNES);
}

export const grille: Page = {
  besoins: () => (atelier.kit ? { page: 206, bande: 60, rail: true } : { page: 226, bande: 0, rail: true }),
  dessiner(X, y, h) {
    const v = laVue();
    if (v === null) return;
    const H = h - LIGNE - PANNEAU;
    dessinerLaGrille(X, v, y, H);
    ligne(X, y + H, LIGNE);
    panneau(X, y + H + LIGNE, PANNEAU, 1);
  },
  dessin: () => dessinDuPanneau() ?? leMotif(),
  surLeDessin: () => doigtDuPanneau() ?? leDoigtDuMotif(),
};

function dessinerLaGrille(X: Contexte, v: Vue, y: number, H: number): void {
  const { E } = X;
  const { tranche, variation, kit } = v;
  const r = H / v.lignes;
  const teinte = sEntend(tranche) ? couleurDuBras(bras.place) : null;
  const lues = colonnesLues(tranche, variation);
  const toutes = posees(v);
  const ecrits = new Set(
    enAttente.la
      ? posees({ ...v, pas: lesPasEcrits(v) }).map((x) => `${x.rang} ${x.note} ${x.duree} ${x.velocite}`)
      : [],
  );
  const neuve = (x: Posee): boolean => enAttente.la && !ecrits.has(`${x.rang} ${x.note} ${x.duree} ${x.velocite}`);

  for (let c = 0; c <= COLONNES; c += 4)
    trait(E, [[NOMS + c * COLONNE, y + 1], [NOMS + c * COLONNE, y + H - 1]], c % COLONNES === 0 ? FOND : ETEINT, { gras: 0.6 }); // prettier-ignore
  const lu = X.joue ? tete(tranche, X.pasEntier) : null;
  if (lu !== null) {
    const x = NOMS + Math.floor(lu) * COLONNE;
    trait(E, [[x, y + 1], [x, y + H - 1]], CLAIR, { gras: 0.7 }); // prettier-ignore
  }

  // Les noms, et une case vide : un point.
  const pleines = new Set(toutes.map((x) => `${Math.round(x.l)} ${x.c}`));
  const choisie = toutes.find((x) => x.c === ici.pas && (!kit || x.l === futs.choisi));
  for (let l = 0; l < v.lignes; l++) {
    const m = y + (l + 0.5) * r;
    const ton = estLaTonique(v, l);
    const la = kit ? l === futs.choisi : choisie?.l === l;
    const nom = kit
      ? coupe(FUTS[l] ?? '', NOMS - 5, 1.05)
      : v.decoupe !== null
        ? String(noteDeLaLigne(v, l) - PREMIERE + 1)
        : nomDeNote(noteDeLaLigne(v, l));
    lib(E, 4, m - 3.5, nom, { n: la ? BLANC : ton ? CLAIR : kit ? MOT : FAIBLE, z: kit ? 1.05 : 1.2 });
    for (let c = 0; c < COLONNES; c++) {
      if (pleines.has(`${l} ${c}`)) continue;
      const n = c >= lues ? 2 : ton ? 5 : c % 4 === 0 ? FOND : ETEINT;
      grain(E, NOMS + (c + 0.5) * COLONNE, m, n, 0.7);
    }
  }
  // Ce dont ce n'est pas le tour s'éteint, le temps de ce passage.
  const tue = (x: Posee): boolean =>
    X.joue && seTait(x.condition, tranche, pasEcrit(variation, x.c), X.pasEntier, kit ? x.l : undefined);
  for (const x of toutes) dessinerUne(X, v, x, y, r, H, x.c < lues && !tue(x) ? teinte : null, neuve(x));

  X.cible(0, y, NOMS, H, { nom: 'noms de la grille', ...doigtDesNoms(y, r) });
  X.cible(NOMS, y, 256 - NOMS, H, {
    nom: 'grille',
    suivre: (a, b, debut, numero) => peindre(laVue, (b - y) / r, (a - NOMS) / COLONNE, debut, numero),
    lacher: lever,
  });
}
const lesPasEcrits = (v: Vue): Vue['pas'] => voir(atelier.projet, v.tranche, v.variation, v.haut)?.pas ?? [];

/** Une note, longue de ce qu'elle dure ; un coup, large de sa force. En tirets : elle est proposée, ou ne joue pas toujours
 * (sa chance, sa condition) ; éteinte : ce n'est pas son tour. */
function dessinerUne(
  X: Contexte,
  v: Vue,
  x: Posee,
  y: number,
  r: number,
  H: number,
  teinte: ReturnType<typeof couleurDuBras> | null,
  neuve: boolean,
): void {
  const { E } = X;
  const cx = NOMS + (x.c + 0.5) * COLONNE;
  const n = teinte === null ? FAIBLE : 7 + (8 * x.velocite) / 127;
  const tirets = neuve || x.chance < 100 || x.condition !== 0;
  if (v.kit) {
    const m = y + (x.l + 0.5) * r;
    const R = 2 + (x.velocite / 127) * Math.min(3.4, r / 2 - 2.2);
    trait(E, arc(cx, m, R), n, { teinte, tirets: tirets ? [1.6, 1.8] : null });
    if (x.roulement > 1)
      for (let z = 0; z < x.roulement; z++) grain(E, cx - (x.roulement - 1) * 1.4 + z * 2.8, m, BLANC, 0.8, teinte);
    else if (!neuve) grain(E, cx, m, n, R * 0.45, teinte);
    if (x.verrou) grain(E, cx, m - r / 2 + 1.6, BLANC);
    return;
  }
  // Au-delà des lignes qu'on voit : une flèche au bord, dans sa colonne.
  if (x.l < -0.5 || x.l > v.lignes - 0.5) {
    const [b, s] = x.l < 0 ? [y + 1.5, 1] : [y + H - 1.5, -1];
    trait(E, [[cx - 3, b + 3 * s], [cx, b], [cx + 3, b + 3 * s]], n, { teinte }); // prettier-ignore
    return;
  }
  const m = y + Math.min(Math.max(x.l + 0.5, 0.2), v.lignes - 0.2) * r;
  const a = cx - COLONNE / 2 + 3;
  // Sous un pas, le trait d'un pas raccourci d'autant ; il reste un point au plus court.
  const long = x.duree < 1 ? Math.max((COLONNE - 6) * x.duree, 0.4) : x.duree * COLONNE - 6;
  const b = Math.min(a + long, DROITE - 1);
  trait(E, [[a, m], [b, m]], n, { gras: 2.6, teinte, tirets: tirets ? [2, 3.2] : null }); // prettier-ignore
  if (x.roulement > 1) for (let z = 0; z < x.roulement; z++) grain(E, a + z * 3, m + 4, CLAIR, 0.8, teinte);
  if (x.verrou) grain(E, cx, m - r / 2 + 1.6, BLANC);
}

/** Sur les noms : un fût se choisit et se frappe, et le doigt passe au suivant ; une note s'entend, et le doigt défile. */
function doigtDesNoms(y: number, r: number): Pick<Actes, 'suivre'> {
  let depart: { readonly y: number; readonly haut: number } | null = null;
  return {
    suivre(_, b, debut) {
      const v = laVue();
      if (v === null) return;
      const l = Math.min(Math.max(Math.floor((b - y) / r), 0), v.lignes - 1);
      if (v.kit) {
        if (!debut && futs.choisi === l) return;
        futs.choisir(l);
        sonner(v, l);
        return;
      }
      if (debut) {
        depart = { y: b, haut: v.haut };
        sonner(v, l);
        if (v.decoupe !== null) choisie.prendre(v.tranche, v.haut + l);
      } else if (depart !== null) {
        // Les tranches descendent en montant : la première est en haut.
        const plus = Math.round((b - depart.y) / r) * (v.decoupe === null ? 1 : -1);
        fenetre.defiler(v.tranche, v.gamme, depart.haut + plus, v.decoupe?.d.coupes.length);
      }
    },
  };
}

// --- Le dessin du haut -----------------------------------------------------------------------------------

/** Rien de choisi : les oiseaux d'une mélodie sur leurs fils, les vagues d'un kit. */
function leMotif(): DessinDuHaut {
  const tranche = atelier.piste;
  const page = atelier.kit
    ? pageDUneFrappe(tranche, rangDeFrappe(futs.choisi, ici.pas), -1)
    : pageDUnPas(tranche, ici.pas, -1);
  return { ...surLaMesure(page), sien: dessinDUnPas(page.ecran) };
}
/** Un doigt sur ce dessin suit les pas : celui qu'il touche est choisi. */
const leDoigtDuMotif = (): Actes => ({
  nom: 'dessin',
  suivre(x) {
    const [x0, l] = atelier.kit ? [4, 8] : [12, 7];
    ici.pas = Math.round((x - x0) / l);
  },
});
