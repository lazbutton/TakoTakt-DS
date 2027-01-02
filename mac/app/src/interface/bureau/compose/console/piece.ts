// La console : une ligne par bras, tout à sa place et toujours là : son signe, son nom et son son en entier, M, S, son volume
// en dB, ce qu'on en entend dessous, et « ··· ». À droite de la pieuvre, à côté de la carte (../place.ts).
//
// Sur une ligne : cliquer choisit, double-cliquer nomme, tirer vers le haut ou le bas la range, tirer de côté règle le
// volume ; le bouton droit dit le reste, comme « ··· ». M coupe (le bouton droit dessus : lui seul), S écoute seul. Le
// fader se tire, se tourne à la molette, double-cliqué se remet ; sa valeur, cliquée, se tape. Un fichier du Finder, un son
// ou un effet qu'on tire : la ligne dit ce que fera le lâcher.
//
// Trois zones : les mots ne se refont que s'ils changent, les faders que si l'un bouge, et les niveaux, à chaque image,
// passent par-dessus. Couper et écouter seule ne s'annoncent pas ici : on voit son bras se ranger.
import { reglerLeVolume } from '../../../bras/gestes';
import { aUnKit } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { couper, deplacer, isoler } from '../../../modes/zones/pistes/gestes';
import { BUREAU } from '../../../textes/bureau-socle';
import { BRAS_DE_COMPOSE as T } from '../../../textes/compose-bras';
import { nomDuFut } from '../../compo/kit';
import { depot, estUnVraiKit } from '../../depot.svelte';
import { bureau } from '../../etat.svelte';
import { menuDuBras, nommerLeBras } from '../../gestes';
import { corde, pincer } from '../../mouvement';
import type { Contexte, Zone } from '../../page';
import { BRAS_MAX } from '../../place';
import type { Actes } from '../../souris';
import { onTape, ouvrirLeChampDe } from '../../taper';
import {
  AMBRE,
  barre,
  BLANC,
  champ,
  CLAIR,
  couleurDuBras,
  court,
  ETEINT,
  FAIBLE,
  FOND,
  largeurMot,
  MOT,
  mot,
  plus,
  signe,
  trait,
  type Teinte,
} from '../../traits';
import { compose } from '../etat.svelte';
import type { Piece } from '../piece';
import type { PlaceDeCompose } from '../place';
import { placeDeLaLigne } from './loi';
import { enEntier, nomCoupe, points } from './mots';
import { niveauDe } from './niveau';
import { surUnBras } from './tire.svelte';
import { vue, VOLUME, volumeDe, ZERO, type Fader, type Ligne } from './vue.svelte';

const [Z_LETTRE, Z_VALEUR, Z_UNITE] = [1.5, 1.35, 0.95] as const;

/** Les bras qu'on voit, et la ligne de chacun : tous, ou le choisi seul quand la carte est repliée. */
function lesLignes<L extends { readonly t: number }>(
  C: PlaceDeCompose,
  lignes: readonly L[],
): readonly { readonly L: L; readonly i: number; readonly y: number }[] {
  const vues = lignes.map((L, i) => ({ L, i, y: i * C.r }));
  return C.replie ? vues.filter(({ L }) => L.t === atelier.piste).map((v) => ({ ...v, y: 0 })) : vues;
}
const estLa = (t: number): boolean => t === atelier.piste && bureau.feuille !== 'neuf';

/** Le trait sous chaque bras : une seule corde, de la main de la pieuvre au bout de la carte, qui dessine la suite sous le
 * même nom (../carte/) : sa place, comptée de 1. « x0 » : où commence la zone. */
function cordes(X: Contexte, C: PlaceDeCompose, x0: number): void {
  for (const { L, i, y } of lesLignes(C, vue.lignes)) {
    const la = estLa(L.t);
    const teinte = la ? couleurDuBras(i + 1) : null;
    corde(X, `rang ${i + 1}`, -x0, C.console.l - x0, y + C.r - 1, la ? CLAIR : FOND, { teinte, gras: la ? 0.6 : 0.4 });
  }
}

/** Ce que le filet du survol, autour de la ligne, demande d'air au bout d'un mot. */
const FILET = 1.5;

// --- Les mots -------------------------------------------------------------------------------------------------------

function mots(C: PlaceDeCompose): (X: Contexte, l: number, h: number) => void {
  return (X, l) => {
    const { E } = X;
    const { lignes } = vue;
    surUnBras.suivre();
    surUnBras.ou = (x, y) => {
      const { console: b } = C;
      if (x < b.x || x >= b.x + b.l || y < b.y || y >= b.y + b.h) return null;
      return lesLignes(C, vue.lignes).find((v) => y - b.y >= v.y && y - b.y < v.y + C.r)?.L.t ?? null;
    };
    cordes(X, C, 0);
    for (const { L, i, y } of lesLignes(C, lignes)) ligne(X, C, L, i, y);
    if (C.replie || lignes.length >= BRAS_MAX) return;
    const P = placeDeLaLigne(C.console.l, C.r, C.cible);
    const y = lignes.length * C.r;
    const la = bureau.feuille === 'neuf';
    plus(E, P.signe, y + C.r / 2, la ? BLANC : MOT, 3.2);
    mot(E, P.nom, y + C.r / 2 - 2.5 * P.zSon, T.ajouter, { n: la ? BLANC : MOT, z: P.zSon });
    X.cible(0, y, l, C.r, { nom: 'ajouter un bras', faire: () => bureau.ouvrir('neuf') });
  };
}

/** Ce que fera le lâcher, s'il y a quelque chose au-dessus de ce bras ; null : rien. */
function lacher(L: Ligne): string | null {
  const p = atelier.projet;
  if (depot.vise === L.t) {
    const piste = p.pistes[L.t];
    return piste !== undefined && estUnVraiKit(p, L.t)
      ? BUREAU.surLeFut(nomDuFut(piste, futs.choisi))
      : BUREAU.surLeBras;
  }
  const { tire } = compose;
  if (tire === null || surUnBras.vise !== L.t) return null;
  if (tire.sorte === 'effet') return T.lacher.effet;
  // Un kit ne prend pas le son d'un instrument (../banque/) : sa ligne ne promet rien.
  return aUnKit(p, L.t) ? null : T.lacher.son;
}

function ligne(X: Contexte, C: PlaceDeCompose, L: Ligne, i: number, y: number): void {
  const { E } = X;
  const { t, entend } = L;
  const P = placeDeLaLigne(C.console.l, C.r, C.cible);
  const m = y + C.r / 2;
  const teinte = couleurDuBras(i + 1);
  const la = estLa(t);
  const dit = lacher(L);

  if (L.sorte !== null) signe(E, L.sorte, P.signe, m - 0.5, entend ? BLANC : FAIBLE, entend ? teinte : null);
  const s = bureau.saisie;
  const ecrit = la && s?.quoi === 'bras';
  const nom = nomCoupe(court(L.nom, 24), P.large - FILET, P.zNom);
  if (ecrit) champ(E, P.nom, y + P.yNom, s, P.zNom);
  else (entend ? mot : barre)(E, P.nom, y + P.yNom, nom, { n: dit !== null || la ? BLANC : entend ? CLAIR : FAIBLE, z: P.zNom }); // prettier-ignore

  // Sous le nom, ou à côté : ce que fera le lâcher, ce qui l'attend, ou son son.
  const x = P.serree ? P.nom + largeurMot(nom, P.zNom) + 6 : P.nom;
  const large = P.nom + P.large - FILET - x;
  if (!(ecrit && P.serree) && large > 12) {
    const { s: mots, z } = enEntier(dit ?? L.attend ?? court(L.son, 32), large, P.zSon);
    const attend = dit === null && L.attend !== null;
    const n = dit !== null || attend ? BLANC : la ? CLAIR : entend ? MOT : FAIBLE;
    mot(E, x, y + P.ySon, mots, { n, z, teinte: attend ? AMBRE : null });
  }
  if (dit !== null)
    trait(E, [[P.nom, y + C.r - 2.6], [P.nom + P.large, y + C.r - 2.6]], BLANC, { teinte, gras: 0.9, tirets: [2.4, 2.4] }); // prettier-ignore

  lettre(X, P.couper, m, T.couper, L.coupe, null);
  lettre(X, P.seule, m, T.seule, L.seul, teinte);

  const k = { y, h: C.r };
  const vibrer = (): void => pincer(`volume ${i + 1}`, 0.7);
  X.cible(0, k.y, P.nom + P.large, k.h, surLaLigne(C, t, i, P.a - P.de));
  X.cible(P.couper - P.case / 2, k.y, P.case, k.h, {
    nom: `couper ${i + 1}`,
    faire: () => (vibrer(), couper(t)),
    droit: () => (vibrer(), isoler(t)),
  });
  X.cible(P.seule - P.case / 2, k.y, P.case, k.h, {
    nom: `seul ${i + 1}`,
    faire: () => (vibrer(), isoler(t)),
  });
}
function lettre(X: Contexte, x: number, m: number, s: string, allume: boolean, teinte: Teinte | null): void {
  const w = largeurMot(s, Z_LETTRE);
  mot(X.E, x, m - 2.5 * Z_LETTRE - 1, s, { n: allume ? BLANC : MOT, a: 'c', z: Z_LETTRE });
  const y = m + 2.5 * Z_LETTRE + 1.4;
  if (allume) trait(X.E, [[x - w / 2 - 1, y], [x + w / 2 + 1, y]], BLANC, { teinte, gras: 1.1 }); // prettier-ignore
}

/** Ce que fait une ligne, hors de ses boutons : tout ce que faisait celle de la colonne. */
function surLaLigne(C: PlaceDeCompose, t: number, i: number, course: number): Actes & { nom: string } {
  return {
    nom: `ligne ${i + 1}`,
    faire: () => bureau.choisir(t),
    double: () => nommerLeBras(t),
    menu: () => menuDuBras(t),
    viser: (q) => depot.viser(q === null ? null : t),
    deposer: (recus) => void depot.poser(t, recus),
    valeur: () => leFader(t)?.place ?? 0,
    glisser: (_, v0, g) => {
      if (atelier.piste !== t) bureau.choisir(t);
      if (g.sens === 'x') return regler(t, i, v0 + g.dx / course, g.numero);
      if (C.replie) return;
      // Vers le haut ou le bas : elle prend la place qu'elle survole, et les autres se poussent.
      const place = Math.min(Math.max(Math.floor(g.y / C.r) + 1, 1), atelier.places.length);
      deplacer(t, place, g.numero);
    },
  };
}

// --- Les volumes ------------------------------------------------------------------------------------------------------

const leFader = (t: number): Fader | undefined => vue.faders.find((f) => f.t === t);
/** Règle son volume, et sa corde vibre ; du côté DS, la console ne l'entendrait pas. */
function regler(t: number, i: number, place: number, numero: number): void {
  const avant = leFader(t);
  if (avant?.vain !== false) return;
  reglerLeVolume(t, place, numero);
  if (leFader(t)?.place !== avant.place) pincer(`volume ${i + 1}`, 0.6);
}

function volumes(C: PlaceDeCompose, x0: number): (X: Contexte, l: number, h: number) => void {
  return (X) => {
    const { E } = X;
    cordes(X, C, x0);
    const P = placeDeLaLigne(C.console.l, C.r, C.cible);
    const [a, b, droite] = [P.de - x0, P.a - x0, P.valeur - x0];
    for (const { L: F, i, y } of lesLignes(C, vue.faders)) {
      const { t } = F;
      const m = y + C.r / 2;
      const yt = y + P.yTrait;
      const la = estLa(t);
      const gris = F.vain || !F.entend ? FAIBLE : BLANC;
      corde(X, `volume ${i + 1}`, a, b, yt, FOND, { gras: 0.7 });
      const zero = a + ZERO * (b - a);
      trait(E, [[zero, yt + 1.6], [zero, yt + 3.2]], FOND, { gras: 0.6 }); // prettier-ignore
      const x = a + F.place * (b - a);
      trait(E, [[x, yt - P.curseur], [x, yt + P.curseur]], gris, { gras: 1.2 }); // prettier-ignore

      const id = `volume ${i + 1}`;
      const s = bureau.saisie;
      if (s !== null && onTape(id))
        champ(E, droite - 5 - largeurMot(s.texte, Z_VALEUR), m - 2.5 * Z_VALEUR, s, Z_VALEUR);
      else {
        const n = F.vain ? ETEINT : la ? BLANC : F.entend ? CLAIR : FAIBLE;
        mot(E, droite, P.serree ? m - 2.5 * Z_VALEUR : m - 6.4, F.dit, { n, a: 'd', z: Z_VALEUR });
        if (!P.serree) mot(E, droite, m + 2, T.unite, { n: F.vain ? ETEINT : FAIBLE, a: 'd', z: Z_UNITE });
      }
      points(E, P.points - x0 + P.case / 2, m, la ? CLAIR : MOT);
      X.cible(P.points - x0, y, P.case, C.r, { nom: `··· ${i + 1}`, curseur: 'pointer', menu: () => menuDuBras(t) });
      if (F.vain) continue;
      X.cible(a - 5, y, b - a + 8, C.r, {
        nom: id,
        curseur: 'ew-resize',
        molette: true,
        valeur: () => leFader(t)?.place ?? 0,
        // Le fader suit la souris, unité pour unité ; il ne choisit pas le bras : on règle les huit d'affilée.
        glisser: (_, v0, g) => regler(t, i, v0 + g.dx / (b - a), g.numero),
        double: (g) => {
          atelier.faire({ op: 'regler', adresse: volumeDe(t), valeur: null }, g.numero);
          pincer(id, 1);
        },
      });
      X.cible(b + 3, y, P.points - x0 - b - 3, C.r, {
        nom: `valeur ${i + 1}`,
        faire: () =>
          ouvrirLeChampDe(id, VOLUME.id, atelier.valeur(volumeDe(t)), (v) => {
            atelier.regler(volumeDe(t), v);
            pincer(id, 0.6);
          }),
      });
    }
  };
}

/** Ce qu'on entend de chacun, sous son volume. */
function niveaux(C: PlaceDeCompose): (X: Contexte, l: number, h: number) => void {
  return (X, l) => {
    const P = placeDeLaLigne(C.console.l, C.r, C.cible);
    for (const { L: F, i, y } of lesLignes(C, vue.faders)) {
      const n = niveauDe(X, 'niveau', F.t);
      if (n > 0.01) trait(X.E, [[0, y + P.yNiveau], [n * l, y + P.yNiveau]], BLANC, { teinte: couleurDuBras(i + 1), gras: 1.3 }); // prettier-ignore
    }
  };
}

export const piece: Piece = {
  zones(C): readonly Zone[] {
    const { x, y, l, h } = C.console;
    const P = placeDeLaLigne(l, C.r, C.cible);
    const x0 = P.seule + P.case / 2;
    return [
      { nom: 'la console', x, y, l: x0, h, dessiner: mots(C) },
      { nom: 'les faders', x: x + x0, y, l: l - x0, h, dessiner: volumes(C, x0) },
      { nom: 'les niveaux', x: x + P.de, y, l: P.a - P.de, h, air: [1, 0, 1, 0], dessus: true, dessiner: niveaux(C) },
    ];
  },
};
