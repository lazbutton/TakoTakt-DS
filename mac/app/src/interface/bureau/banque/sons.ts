// La liste des sons d'un instrument : ce qu'on cherche, les familles, les huit mots, une ligne par son. Cliquer une ligne fait
// entendre le son ; la double-cliquer le prend ; son étoile le met dans FAVORITES. La même dans la feuille, au milieu, et dans
// la bande de COMPOSE (../compose/banque/), étroite : deux mots par ligne y passent sous le nom.
import { CONSTELLATIONS } from '../../etabli/sections/sound/ciel';
import { FICHIERS } from '../../textes/bras-fichiers';
import { BANQUE as T } from '../../textes/bureau-banque';
import { COMPOSE_BANQUE as C } from '../../textes/compose-banque';
import { ETABLI_PICK } from '../../textes/etabli-sound';
import { bureau } from '../etat.svelte';
import type { Contexte, Zone } from '../page';
import type { Boite } from '../place';
import { BLANC, chevronBas, choix, couleurDuBras, ETEINT, FAIBLE, CLAIR, largeurMot, lib, mot, MOT, mots, trait } from '../traits'; // prettier-ignore
import { banque } from './etat.svelte';
import { HAUTE, laLigne } from './lignes';
import { borner, MOTS, pourVoir, ranger, type Rangement, type Rayon } from './liste';

/** En haut : ce qu'on tape, BACK et DONE. */
export const TETE = 30;
const RANG_DE_FAMILLES = 25;
const ECART = 20;
/** Une boîte moins large que cela est étroite : la bande de COMPOSE. Une ligne n'a pas besoin de plus que le double. */
const ETROITE = 330;
const COLONNE = 410;

const RAYONS: readonly { readonly nom: string; readonly rayon: Rayon }[] = [
  { nom: C.favoris, rayon: { quoi: 'favoris' } },
  { nom: C.recents, rayon: { quoi: 'recents' } },
  { nom: T.tous, rayon: { quoi: 'tous' } },
  ...CONSTELLATIONS.map((famille, i) => ({
    nom: (ETABLI_PICK.familles[i] ?? famille).toUpperCase(),
    rayon: { quoi: 'famille', famille } as const,
  })),
  { nom: T.miens, rayon: { quoi: 'miens' } },
  { nom: FICHIERS.ouvrir, rayon: { quoi: 'fichiers' } },
];
/** FAVORITES et RECENT : dans la bande, à côté de la famille. */
export const A_COTE = 2;
const pareil = (a: Rayon, b: Rayon): boolean =>
  a.quoi === b.quoi && (a.quoi !== 'famille' || (b.quoi === 'famille' && a.famille === b.famille));

/** La mise en page de ces mots : l'un après l'autre, à la ligne quand il le faut. Plus serrés dans la bande. */
interface Serre {
  readonly z: number;
  readonly ecart: number;
  readonly r: number;
}
const serre = (l: number): Serre =>
  l < ETROITE ? { z: 1.3, ecart: 11, r: 20 } : { z: 1.5, ecart: ECART, r: RANG_DE_FAMILLES };
interface PlaceDeMot {
  readonly x: number;
  readonly rang: number;
  readonly l: number;
}
function placer(noms: readonly string[], l: number, { z, ecart }: Serre): readonly PlaceDeMot[] {
  let [x, rang] = [0, 0];
  return noms.map((nom) => {
    const w = largeurMot(nom, z) + ecart;
    if (x + w > l + ecart / 2 && x > 0) [x, rang] = [0, rang + 1];
    const ici = { x, rang, l: w };
    x += w;
    return ici;
  });
}
const hauteurDe = (places: readonly PlaceDeMot[], { r }: Serre): number => ((places.at(-1)?.rang ?? 0) + 1) * r;

/** BACK et DONE, au bout de la tête : les mêmes pour les kits. */
const laFinLarge = (): number => largeurMot(T.revenir, 1.5) + largeurMot(T.fini, 1.5) + 30;
export function laFin(X: Contexte, l: number, h: number): void {
  mots(X, l - laFinLarge(), 0, h, [[T.revenir, () => banque.revenir()], [T.fini, () => void banque.prendre(), { n: BLANC }]], { ecart: 26 }); // prettier-ignore
}

/** Dans la bande : la famille où l'on est, qui ouvre les autres, puis FAVORITES et RECENT. */
export function laRangee(X: Contexte, l: number, h: number): void {
  const ici = banque.recherche === '' ? banque.rayon : null;
  const teinte = couleurDuBras(bureau.place);
  const z = 1.4;
  const unmot = (x: number, nom: string, rayon: Rayon): void => {
    const la = ici !== null && !banque.choisitLaFamille && pareil(ici, rayon);
    const w = largeurMot(nom, z);
    choix(X.E, x + w / 2, h / 2 - 5, nom, la, { teinte, n: MOT, z });
    X.cible(x - 6, 0, w + 12, h, { nom: `famille ${nom}`, faire: () => banque.aller(rayon) });
  };
  const deux = RAYONS.slice(0, A_COTE);
  let x = l;
  for (const { nom, rayon } of deux.toReversed()) {
    x -= largeurMot(nom, z);
    unmot(x, nom, rayon);
    x -= 16;
  }
  const famille = RAYONS.slice(A_COTE).find((r) => ici !== null && pareil(ici, r.rayon))?.nom ?? T.tous;
  const ailleurs = ici === null || deux.some((r) => pareil(ici, r.rayon));
  const w = largeurMot(famille, z);
  choix(X.E, w / 2, h / 2 - 5, famille, !ailleurs || banque.choisitLaFamille, { teinte, n: MOT, z });
  chevronBas(X.E, w + 7, h / 2 - 1, CLAIR);
  X.cible(-6, 0, w + 28, h, {
    nom: 'les familles',
    faire: () => void (banque.choisitLaFamille = !banque.choisitLaFamille),
  });
}

/** Les familles, sous la tête ; « y » : où finit ce qu'elles prennent. « deja » : combien sont dites ailleurs (laRangee). */
export function lesFamilles(b: Boite, ou = b.y + 8 + TETE, deja = 0): { readonly zone: Zone; readonly y: number } {
  const k = serre(b.l);
  const rayons = RAYONS.slice(deja);
  const places = placer(
    rayons.map((r) => r.nom),
    b.l,
    k,
  );
  const h = hauteurDe(places, k);
  const zone: Zone = {
    nom: 'banque, les familles',
    x: b.x,
    y: ou,
    l: b.l,
    h,
    air: [10, 0, 4, 0],
    dessiner(X) {
      // Dans ses fichiers, ce qu'on tape les cherche eux : FILES reste allumé.
      const ici = banque.recherche === '' || banque.desFichiers ? banque.rayon : null;
      for (const [i, { nom, rayon }] of rayons.entries()) {
        const p = places[i];
        if (p === undefined) continue;
        const [cx, yy] = [p.x + (p.l - k.ecart) / 2, p.rang * k.r];
        const la = ici !== null && pareil(ici, rayon);
        choix(X.E, cx, yy + 5, nom, la, { teinte: couleurDuBras(bureau.place), n: MOT, z: k.z });
        X.cible(p.x - k.ecart / 2, yy, p.l, k.r, { nom: `famille ${nom}`, faire: () => banque.aller(rayon) });
      }
    },
  };
  return { zone, y: ou + h + 8 };
}

/** Les huit mots : on en allume un ou plusieurs, un son les a tous. Celui qu'aucun son de la liste n'a est éteint. */
export function lesMots(b: Boite, y: number): { readonly zone: Zone; readonly y: number } {
  const k = serre(b.l);
  const places = placer(
    MOTS.map((c) => C.caracteres[c]),
    b.l,
    k,
  );
  const h = hauteurDe(places, k);
  const zone: Zone = {
    nom: 'banque, les mots',
    x: b.x,
    y,
    l: b.l,
    h,
    air: [10, 0, 4, 0],
    dessiner(X) {
      const possibles = banque.motsPossibles;
      for (const [i, c] of MOTS.entries()) {
        const p = places[i];
        if (p === undefined) continue;
        const nom = C.caracteres[c];
        const [cx, yy] = [p.x + (p.l - k.ecart) / 2, p.rang * k.r];
        const la = banque.caracteres.includes(c);
        const peut = la || possibles.includes(c);
        choix(X.E, cx, yy + 5, nom, la, { teinte: couleurDuBras(bureau.place), n: peut ? MOT : ETEINT, z: k.z });
        if (!peut) continue;
        X.cible(p.x - k.ecart / 2, yy, p.l, k.r, { nom: `mot ${nom}`, faire: () => banque.basculerLeMot(c) });
      }
    },
  };
  return { zone, y: y + h + 6 };
}

export function laZoneDeTete(b: Boite): Zone {
  return { nom: 'banque, la tête', x: b.x, y: b.y + 8, l: b.l, h: TETE, air: [6, 0, 14, 0], dessiner: laTete };
}

export function lesSons(b: Boite): readonly Zone[] {
  const familles = lesFamilles(b);
  const { zone, y } = lesMots(b, familles.y - 4);
  return [
    laZoneDeTete(b),
    familles.zone,
    zone,
    { nom: 'banque, les noms', x: b.x, y, l: b.l, h: b.y + b.h - y, air: [6, 0, 6, 0], dessiner: lesNoms },
  ];
}

function laTete(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const s = banque.recherche;
  const w = lib(E, 0, h / 2 - 5, s === '' ? T.chercher : s, { n: s === '' ? FAIBLE : BLANC });
  // Où va la lettre d'après : le trait dit que le clavier écrit ici.
  const x = s === '' ? -3 : w + 3;
  trait(E, [[x, h / 2 - 7], [x, h / 2 + 5]], s === '' ? FAIBLE : BLANC); // prettier-ignore
  trait(E, [[0, h / 2 + 9], [Math.min(150, l - laFinLarge() - 14), h / 2 + 9]], s === '' ? ETEINT : CLAIR, { gras: 0.7 }); // prettier-ignore
  laFin(X, l, h);
}

/** La mise en page de ce qu'on voit, et d'où. Tant qu'on n'a pas fait défiler, le son du bras se voit. */
function vue(l: number, h: number): { readonly x: Rangement; readonly haut: number } {
  const x = ranger(
    banque.liste.length,
    l,
    h,
    Math.max(1, Math.floor(l / COLONNE)),
    l < ETROITE ? HAUTE.deux : HAUTE.une,
  );
  const rang = banque.liste.findIndex((e) => e.son.id === banque.ici?.son.id);
  const haut = banque.haut === null ? (rang < 0 ? 0 : pourVoir(0, rang, x)) : borner(banque.haut, x);
  return { x, haut };
}
/** Pourquoi la liste est vide. */
function rien(): string {
  if (banque.recherche !== '' || banque.caracteres.length > 0) return T.rien;
  const { quoi } = banque.rayon;
  return quoi === 'favoris' ? C.aucunFavori : quoi === 'recents' ? C.aucunRecent : T.aucunMien;
}

export function lesNoms(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { liste } = banque;
  if (liste.length === 0) {
    mot(E, 0, 12, rien(), { n: MOT, z: l < ETROITE ? 1.5 : 2 });
    return;
  }
  const { x, haut } = vue(l - 8, h);
  const defiler = (crans: number): void => void (banque.haut = borner(haut - crans, x));
  // Dessous : la molette défile aussi entre deux noms.
  if (x.rangees > x.vues) X.cible(0, 0, l, h, { nom: 'défiler les sons', nue: true, molette: defiler });
  const w = (l - 8) / x.colonnes;
  const ici = banque.ici?.son.id;
  for (const [i, e] of liste.slice(haut * x.colonnes, (haut + x.vues) * x.colonnes).entries())
    laLigne(X, e, { x: (i % x.colonnes) * w, y: Math.floor(i / x.colonnes) * x.r, l: w - 14, h: x.r }, e.son.id === ici, l < ETROITE, defiler); // prettier-ignore
  if (x.rangees > x.vues) laReglette(X, l, h, x, haut);
}
/** Il y en a d'autres : où l'on en est, au bord ; la tirer fait défiler. */
export function laReglette(X: Contexte, l: number, h: number, x: Rangement, haut: number): void {
  const [y0, part] = [(h * haut) / x.rangees, (h * x.vues) / x.rangees];
  trait(X.E, [[l + 2, y0 + 2], [l + 2, y0 + part - 2]], MOT, { gras: 1.1 }); // prettier-ignore
  X.cible(l - 14, 0, 20, h, {
    nom: 'la réglette',
    nue: true,
    curseur: 'ns-resize',
    suivre: (_, y) => void (banque.haut = borner((y / h) * x.rangees - x.vues / 2, x)),
  });
}
/** Les flèches : le son d'à côté dans la liste, qu'on entend. « dl » : d'une rangée. */
export function voisin(dc: number, dl: number, b: Boite): void {
  const { liste } = banque;
  if (liste.length === 0) return;
  const { x, haut } = vue(b.l - 8, b.h);
  const rang = liste.findIndex((e) => e.son.id === banque.ici?.son.id);
  const vers = rang < 0 ? 0 : Math.min(Math.max(rang + dc + dl * x.colonnes, 0), liste.length - 1);
  const e = liste[vers];
  if (e === undefined || vers === rang) return;
  banque.haut = pourVoir(haut, vers, x);
  void banque.essayer(e);
}
