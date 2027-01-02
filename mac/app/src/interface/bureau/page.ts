// Ce qu'est un lieu de la fenêtre du Mac, une feuille (ce qui s'ouvre à la place d'un lieu), le panneau de droite et ce
// qu'on joue en bas. Ils se posent seuls, chacun dans son dossier :
//
//   bureau/lieux/<nom>/lieu.ts          export const lieu: Lieu = { … }          compo, sound, mix, live
//   bureau/feuilles/<nom>/feuille.ts    export const feuille: Lieu = { … }       bureau.ouvrir('<nom>')
//   bureau/panneaux/<nom>/panneau.ts    export const panneau: Panneau = { … }    un lieu le nomme : droite: () => 'son'
//   bureau/bandes/<nom>/bande.ts        export const bande: Panneau = { … }      un lieu la nomme : bas: () => 'clavier'
//   bureau/rec/rec.ts                   export const rec: Rec = { … }            le rond de la barre
//   bureau/compose/<nom>/piece.ts       export const piece: Piece = { … }        une pièce de COMPOSE (compose/piece.ts)
//   bureau/<nom>/dessus.ts              export const dessus: Panneau = { … }     ce qui passe par-dessus tout : une bulle, un menu
//
// Rien à inscrire : la fenêtre les trouve à la construction. Un lieu dont le fichier manque est éteint et ne se touche pas ;
// un panneau ou une bande qui manque laisse sa place vide.
//
// Un lieu se découpe en zones. Chacune se dessine dans ses unités, son coin en (0, 0), et ne se refait que si ce qu'elle a
// lu a changé : c'est ce qui tient une image sous 4 ms. Ce qui bouge à chaque image (un dessin, une tête de lecture) a donc
// sa zone à lui, et la grille la sienne.
//
//   export const lieu: Lieu = {
//     besoins: () => ({ bras: true, droite: true, bas: 54 }),
//     droite: () => 'son',
//     zones: (b) => [
//       { nom: 'grille', x: b.x, y: b.y + 200, l: b.l, h: b.h - 200, dessiner(X, l, h) {
//           mot(X.E, 0, 0, 'A4');
//           X.cible(0, 0, l, h, { nom: 'grille', suivre: (x, y, debut, numero) => atelier.faire({ … }, numero) });
//       } },
//     ],
//   };
//
// Se redessiner. Rien à demander : ce qu'une zone lit de l'app (un $state, atelier.projet, bureau.croix…) pendant qu'elle
// dessine la refait quand cela change ; X.pasEntier, à chaque pas de la lecture ; X.pas et X.niveau, à chaque image.
// « dessiner » n'écrit aucun $state. « besoins » et « zones » ne lisent que ce qui change les places.
//
// Bouger sans tout redessiner. Ce qui vibre, s'éteint, se trace, demande son âge : X.age('corde 3', 1.8). Tant qu'il vit, sa
// zone se refait à chaque image, et elle seule ; lancer('corde 3', 1.8) (mouvement.ts) le fait partir. Ce qui passe devant une
// grille sans la refaire (une tête de lecture, un courant, une bulle) est une zone « dessus » : elle va sur une seconde
// toile, transparente.
import type { Toile } from '../bras/toile';
import type { Boite, Besoins, Place } from './place';
import type { Actes, Point } from './souris';
import type { Air } from './toile';

export type { Actes, Geste } from './souris';
export type { Besoins, Boite, Place } from './place';
export type { Air } from './toile';

/** De quoi dessiner une zone : la toile, ce qui se touche, et le temps. Une page de l'iPhone le prend pour le sien. */
export interface Contexte {
  readonly E: Toile;
  /** La fenêtre entière, dans ses unités. */
  readonly place: Place;
  /** Pose une cible, dans les unités de la zone. La dernière posée est dessus. « vers » : d'un point de la zone à celui
   * que la cible veut recevoir. */
  cible(x: number, y: number, l: number, h: number, actes: Actes & { vers?: (x: number, y: number) => Point }): void;
  /** Dessine une pièce ailleurs : son (0, 0) à elle est en (x, y). */
  dans(x: number, y: number, faire: (X: Contexte) => void): void;
  /** La lecture tourne. */
  readonly joue: boolean;
  /** Le pas du morceau où l'on est, avec sa fraction : redessine à chaque image. */
  readonly pas: number;
  /** Le même, entier : ne redessine qu'à chaque pas. */
  readonly pasEntier: number;
  /** Le niveau d'une tranche, de 0 à 1 : redessine à chaque image. */
  niveau(tranche: number): number;
  /** L'âge d'un mouvement, en secondes depuis qu'on l'a lancé (mouvement.ts) ; null : il n'a pas été lancé, ou « duree » secondes
   * ont passé. Tant qu'il vit, la zone se refait à chaque image ; lancé, il la salit. Hors de là, le lire ne coûte rien. */
  age(cle: string, duree: number): number | null;
}

/** Une part de l'écran, dans les unités de la fenêtre. Deux zones ne se recouvrent pas, sauf au-dessus. */
export interface Zone extends Boite {
  /** Unique à l'écran. */
  readonly nom: string;
  /** Ce qu'elle peut dépasser de sa boîte (gauche, haut, droite, bas) : ses voisines le lui laissent. */
  readonly air?: Air;
  /** Par-dessus les autres, sur la seconde toile : elle part transparente, et se refait sans qu'elles se refassent. Celles-là
   * peuvent se recouvrir : la dernière est devant, et ce qu'on y touche passe avant ce qu'il y a dessous. */
  readonly dessus?: true;
  dessiner(X: Contexte, l: number, h: number): void;
}

/** Un panneau, une bande : il se range dans la boîte qu'on lui donne. */
export interface Panneau {
  zones(b: Boite, P: Place): readonly Zone[];
  /** Une touche du clavier, avant tout le monde sauf le lieu ; vrai : elle est prise. */
  touche?(e: KeyboardEvent): boolean;
}
/** Un lieu, ou une feuille : sa boîte est le milieu. */
export interface Lieu extends Panneau {
  besoins(): Besoins;
  /** Le nom de son panneau de droite, de ce qu'on y joue en bas. */
  droite?(): string | null;
  bas?(): string | null;
  /** Il vient de se montrer ; rend de quoi le quitter. C'est là qu'on demande au moteur ce qu'il ne calcule que pour un écran
   * qui le regarde (atelier.regards). */
  arriver?(): () => void;
  /** Ce qu'il montre en ce moment : un autre nom, et l'écran passe de l'un à l'autre en fondu. */
  page?(): string;
  /** Ce qui passe d'une zone à l'autre (le fil de SOUND) : tracé dans les unités de la fenêtre, sous chaque zone, qui n'en
   * montre que sa part. Ce qu'il lit les refait toutes ; ses cibles ne comptent pas. */
  traverser?(X: Contexte, P: Place): void;
}

/** Le rond REC de la barre. */
export interface Rec {
  /** Il écrit. */
  readonly enMarche: boolean;
  /** Il est allumé, à l'arrêt : il attend la lecture. */
  readonly attend: boolean;
  basculer(): void;
  /** On vient de jouer, et rien ne l'a écrit ; « reprendre » l'écrit. */
  readonly aReprendre: boolean;
  reprendre(): void;
}
