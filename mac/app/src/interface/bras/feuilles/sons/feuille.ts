// La liste des sons du bras choisi : ses familles, et douze noms par page, sous leur ciel de douze étoiles. Un doigt passe
// de l'un à l'autre et chacun s'entend ; le dernier est pris quand il se lève. Parcourir une famille n'écrit rien. Un kit
// n'a que des kits, et la pieuvre à la batterie ; ouverte depuis DRUM, elle montre les sons de ce fût-là : ses modèles, et le
// sien dans chaque kit.
import type { Entree } from '../../../ecrans/sonotheque/catalogue';
import { nomSansVariation } from '../../../ecrans/sonotheque/charger';
import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { auCiel, CIEL, CONSTELLATIONS, etoileSous, sonsDe } from '../../../etabli/sections/sound/ciel';
import { court } from '../../../pupitre/ecrans/lettres.js';
import { pageDuCiel } from '../../../pupitre/pages';
import { ETABLI_PICK } from '../../../textes/etabli-sound';
import { FICHIERS } from '../../../textes/bras-fichiers';
import { MACHINE } from '../../../textes/machine';
import { SOUND as T } from '../../../textes/bras-sound';
import { bras } from '../../etat.svelte';
import { fichiers } from '../../fichiers/fichiers.svelte';
import type { Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import { quiJoueDuKit } from '../../pages/sound/page';
import { cielEpure } from '../../sound/epure';
import { lacher, viser } from '../../sound/essayer';
import { montre, sound } from '../../sound/etat.svelte';
import { enHaut } from '../../sound/haut';
import { brancher } from '../../sound/machine';
import {
  lacherLeSon,
  nomDansLaListe,
  ouEstIl,
  parcoursDuFut,
  sonsDuRayon,
  viserUnSon,
  type Rayon,
} from '../../sound/fut.svelte';
import { parcours } from '../../sound/parcours.svelte';
import { COLONNES, laPage, LIGNES, nomSous, PAR_PAGE, pagesDe, placeDuNom } from '../../sound/sons';
import type { Teinte } from '../../toile';
import { BLANC, choix, CLAIR, couleurDuBras, largeurMot, MOT, mot, sous } from '../../traits';

const [MARGE, LARGE] = [4, 248];
/** Les neuf familles et les sons à soi, sur deux rangs. */
const PAR_RANG = 5;
/** Une rangée au moins, en unités : 44 points sur le plus petit iPhone. */
const RANGEE = 30;
/** Un numéro de page. */
const NUMERO = 30;

const CIEL_NU = cielEpure();
const ceux = (): readonly Entree[] => sonsDe(sound.kit ? 'kits' : (CONSTELLATIONS[parcours.ou.famille] ?? ''));

/** Ce que la feuille montre : des noms, celui qu'on a, ce que fait un doigt sur l'un d'eux, et ses pages. */
interface Liste {
  readonly noms: readonly string[];
  /** Le rang de celui qu'on a ; −1 : pas dans cette liste. */
  readonly sien: number;
  readonly page: number;
  readonly aller: (page: number) => void;
  /** « rang » null : entre deux. */
  readonly viser: (rang: number | null, debut: boolean, dehors: boolean) => void;
  readonly lacher: (annule: boolean) => void;
}
/** Ouverte depuis DRUM : le fût seul. */
const duFut = (): boolean => sound.kit && sound.groupe.id === 'fut';
function laListe(): Liste {
  if (duFut()) {
    const { rayon, page } = parcoursDuFut.ou;
    const l = sonsDuRayon(futs.choisi, rayon);
    const la = ouEstIl(montre(), atelier.piste, futs.choisi);
    return {
      noms: l.map((s) => court(nomDansLaListe(s), 16)),
      sien: la.rayon === rayon ? la.rang : -1,
      page,
      aller: (n) => parcoursDuFut.aller(rayon, n),
      viser: (rang, debut, dehors) => viserUnSon(rang === null ? null : (l[rang] ?? null), debut, dehors),
      lacher: lacherLeSon,
    };
  }
  const l = ceux();
  const { famille, page } = parcours.ou;
  // Un son de la DS n'a pas d'origine : celui dont il est proche porte son nom.
  const sien = sonotheque.deLaPiste(montre(), atelier.piste)?.son.id;
  return {
    noms: l.map((e) => court(nomSansVariation(e.son.nom), 16)),
    sien: l.findIndex((e) => e.son.id === sien),
    page,
    aller: (n) => parcours.aller(famille, n),
    viser: (rang, debut, dehors) => viser(rang === null ? null : (l[rang] ?? null), debut, dehors),
    lacher,
  };
}

export const feuille: Page = {
  besoins: () => ({ page: 7 * RANGEE, bande: 0, rail: true }),
  dessiner(X, y, h) {
    const teinte = couleurDuBras(bras.place);
    const doigt = DOIGT / X.E.s;
    const hf = (sound.kit ? 1 : 2) * Math.max(h * 0.135, doigt);
    const hb = Math.max(h * 0.145, doigt);
    if (duFut()) lesRayons(X, y, hf, teinte);
    else if (sound.kit) deuxMots(X, y, hf, teinte);
    else lesFamilles(X, y, hf, teinte);
    const l = laListe();
    lesNoms(X, y + hf, h - hf - hb, teinte, l);
    leBas(X, y + h - hb, hb, teinte, l);
  },
  dessin() {
    if (sound.kit) return quiJoueDuKit();
    const tranche = atelier.piste;
    const page = pageDuCiel(tranche, (p) => {
      const la = auCiel(p, tranche);
      const { famille, page: ou } = parcours.ou;
      const chezLui = la.famille === famille && Math.floor(la.rang / PAR_PAGE) === ou;
      // Une page où n'est pas son son : le ciel, sans nom.
      return chezLui ? la : { ...la, famille, rang: ou * PAR_PAGE, variation: 0, nom: '' };
    });
    return enHaut({ page, dessin: CIEL_NU });
  },
  surLeDessin() {
    if (sound.kit) return null;
    return {
      nom: 'dessin',
      suivre(x, y, debut) {
        const { famille, page } = parcours.ou;
        const l = ceux();
        const rang = etoileSous(famille, page * PAR_PAGE, l.length, x, y);
        const dehors = y < CIEL.haut - PRES || y > CIEL.bas + PRES;
        viser(rang === null ? null : (l[rang] ?? null), debut, dehors);
      },
      lacher,
    };
  },
};
/** Au-delà de ces bords, le doigt est sorti du ciel. */
const PRES = 7;

/** Des mots sur une rangée : chacun sa largeur et le même air entre eux, jamais moins qu'un doigt. */
function enRang(noms: readonly string[], doigt: number): readonly (readonly [x: number, l: number])[] {
  const siens = noms.map((nom) => largeurMot(nom, 1.5));
  const avec = (air: number): readonly number[] => siens.map((l) => Math.max(l + air, doigt));
  let [bas, haut] = [0, LARGE];
  for (let k = 0; k < 24; k++) {
    const air = (bas + haut) / 2;
    if (avec(air).reduce((a, b) => a + b, 0) > LARGE) haut = air;
    else bas = air;
  }
  let x = MARGE;
  return avec(bas).map((l) => [(x += l) - l, l] as const);
}
function lesFamilles(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const r = h / 2;
  const { familles } = ETABLI_PICK;
  const siens = [familles.slice(0, PAR_RANG), [...familles.slice(PAR_RANG), FICHIERS.ouvrir, MACHINE.mot]];
  for (const [j, rang] of siens.entries()) {
    // Le second en tient six : ils ne sont plus tous de la même largeur.
    const places = j === 0 ? rang.map((_, i) => [MARGE + (i * LARGE) / PAR_RANG, LARGE / PAR_RANG] as const) : enRang(rang, DOIGT / X.E.s); // prettier-ignore
    for (const [i, nom] of rang.entries()) {
      const f = j * PAR_RANG + i;
      const [x, l] = places[i] ?? [MARGE, 0];
      choix(X.E, x + l / 2, y + j * r + r / 2 - 6, nom, f === parcours.ou.famille, { teinte });
      const faire =
        f < familles.length ? () => parcours.aller(f, 0) : f === familles.length ? () => fichiers.ouvrir() : uneMachine;
      X.cible(x, y + j * r, l, r, { nom: `famille ${f + 1}`, faire });
    }
  }
}

/** Le bras joue une machine : on va choisir où. */
function uneMachine(): void {
  brancher(atelier.piste, true);
  sound.aLaMachine();
  bras.fermer();
}
/** Un kit entier : les kits, ou une machine. */
function deuxMots(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const l = LARGE / 2;
  choix(X.E, MARGE + l / 2, y + h / 2 - 6, MACHINE.kits, true, { teinte });
  choix(X.E, MARGE + 1.5 * l, y + h / 2 - 6, MACHINE.mot, false, { teinte });
  X.cible(MARGE + l, y, l, h, { nom: 'une machine', faire: uneMachine });
}

/** Les rayons d'un fût : ses modèles, les kits ; et les sons à soi. */
function lesRayons(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const l = LARGE / 3;
  choix(X.E, MARGE + 2.5 * l, y + h / 2 - 6, FICHIERS.ouvrir, false, { teinte });
  X.cible(MARGE + 2 * l, y, l, h, { nom: 'rayon 3', faire: () => fichiers.ouvrir() });
  for (const [i, nom] of [T.duFut.modeles, T.duFut.kits].entries()) {
    const [x, rayon] = [MARGE + i * l, i as Rayon];
    choix(X.E, x + l / 2, y + h / 2 - 6, nom, rayon === parcoursDuFut.ou.rayon, { teinte });
    X.cible(x, y, l, h, { nom: `rayon ${i + 1}`, faire: () => parcoursDuFut.aller(rayon, 0) });
  }
}

function lesNoms(X: Contexte, y: number, h: number, teinte: Teinte, { noms, sien, page, ...l }: Liste): void {
  const { E } = X;
  const [lc, r] = [LARGE / COLONNES, h / LIGNES];
  for (const { rang, x: nom } of laPage(noms, page)) {
    const [c, k] = placeDuNom(rang);
    const z = Math.min(1.6, (lc - 8) / largeurMot(nom, 1));
    const [x, m] = [MARGE + c * lc + 4, y + (k + 0.5) * r];
    const la = rang === sien;
    const w = mot(E, x, m - 2.5 * z - 1, nom, { z, n: la ? BLANC : CLAIR });
    if (la) sous(E, x, x + w, m + 8, { n: BLANC, teinte });
  }
  X.cible(MARGE, y, LARGE, h, {
    nom: 'les noms',
    suivre(u, v, debut) {
      const [a, b] = [(u - MARGE) / LARGE, (v - y) / h];
      l.viser(nomSous(noms.length, page, a, b), debut, a < -0.02 || a > 1.02 || b < -0.05 || b > 1.05);
    },
    lacher: l.lacher,
  });
}

function leBas(X: Contexte, y: number, h: number, teinte: Teinte, { noms, page, aller }: Liste): void {
  const n = pagesDe(noms.length);
  const m = y + h / 2 - 5;
  const libre = n > 1 ? LARGE - n * NUMERO : LARGE;
  mot(X.E, MARGE + libre / 2, m, T.fini, { n: BLANC, a: 'c' });
  X.cible(MARGE, y, libre, h, { nom: 'fini', faire: () => bras.fermer() });
  if (n < 2) return;
  for (let i = 0; i < n; i++) {
    const x = MARGE + libre + i * NUMERO;
    choix(X.E, x + NUMERO / 2, m, String(i + 1), i === page, { z: 2, teinte, n: MOT });
    X.cible(x, y, NUMERO, h, { nom: `page ${i + 1}`, faire: () => aller(i) });
  }
}
