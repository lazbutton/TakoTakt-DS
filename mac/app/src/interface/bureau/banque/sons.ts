// La liste des sons d'un instrument, au milieu : ce qu'on cherche, les familles, les noms. `banque` de la maquette
// (outils/maquettes_bureau/source/compo.js). Cliquer un nom le fait entendre ; le double-cliquer le prend.
import { CONSTELLATIONS } from '../../etabli/sections/sound/ciel';
import { FICHIERS } from '../../textes/bras-fichiers';
import { BANQUE as T } from '../../textes/bureau-banque';
import { ETABLI_PICK } from '../../textes/etabli-sound';
import { bureau } from '../etat.svelte';
import type { Contexte, Zone } from '../page';
import type { Boite } from '../place';
import { BLANC, CLAIR, choix, coupe, couleurDuBras, court, ETEINT, FAIBLE, largeurMot, lib, MOT, mot, mots, trait } from '../traits'; // prettier-ignore
import { banque } from './etat.svelte';
import { borner, nomDe, pourVoir, ranger, type Rangement, type Rayon } from './liste';

/** En haut : ce qu'on tape, BACK et DONE. */
export const TETE = 30;
const RANG_DE_FAMILLES = 25;
const ECART = 20;
const Z = 1.6;

const RAYONS: readonly { readonly nom: string; readonly rayon: Rayon }[] = [
  { nom: T.tous, rayon: { quoi: 'tous' } },
  ...CONSTELLATIONS.map((famille, i) => ({
    nom: (ETABLI_PICK.familles[i] ?? famille).toUpperCase(),
    rayon: { quoi: 'famille', famille } as const,
  })),
  { nom: T.miens, rayon: { quoi: 'miens' } },
  { nom: FICHIERS.ouvrir, rayon: { quoi: 'fichiers' } },
];
const pareil = (a: Rayon, b: Rayon): boolean =>
  a.quoi === b.quoi && (a.quoi !== 'famille' || (b.quoi === 'famille' && a.famille === b.famille));

/** Où va chaque famille : l'une après l'autre, à la ligne quand il le faut. */
function placer(l: number): readonly { readonly x: number; readonly rang: number; readonly l: number }[] {
  let [x, rang] = [0, 0];
  return RAYONS.map(({ nom }) => {
    const w = largeurMot(nom, 1.5) + ECART;
    if (x + w > l + ECART / 2 && x > 0) [x, rang] = [0, rang + 1];
    const ici = { x, rang, l: w };
    x += w;
    return ici;
  });
}

/** BACK et DONE, au bout de la tête : les mêmes pour les kits. */
export function laFin(X: Contexte, l: number, h: number): void {
  const [a, b] = [largeurMot(T.revenir, 1.5), largeurMot(T.fini, 1.5)];
  mots(X, l - a - b - 30, 0, h, [[T.revenir, () => banque.revenir()], [T.fini, () => void banque.prendre(), { n: BLANC }]], { ecart: 26 }); // prettier-ignore
}

/** La rangée des familles, sous la tête ; « y » : où finit ce qu'elle prend. */
export function lesFamilles(b: Boite): { readonly zone: Zone; readonly y: number } {
  const familles = placer(b.l);
  const h = ((familles.at(-1)?.rang ?? 0) + 1) * RANG_DE_FAMILLES;
  const zone: Zone = {
    nom: 'banque, les familles',
    x: b.x,
    y: b.y + 8 + TETE,
    l: b.l,
    h,
    air: [10, 0, 4, 0],
    dessiner(X) {
      // Dans ses fichiers, ce qu'on tape les cherche eux : FILES reste allumé.
      const ici = banque.recherche === '' || banque.desFichiers ? banque.rayon : null;
      for (const [i, { nom, rayon }] of RAYONS.entries()) {
        const p = familles[i];
        if (p === undefined) continue;
        const [cx, yy] = [p.x + (p.l - ECART) / 2, p.rang * RANG_DE_FAMILLES];
        const la = ici !== null && pareil(ici, rayon);
        choix(X.E, cx, yy + 5, nom, la, { teinte: couleurDuBras(bureau.place), n: MOT });
        X.cible(p.x - ECART / 2, yy, p.l, RANG_DE_FAMILLES, {
          nom: `famille ${nom}`,
          faire: () => banque.aller(rayon),
        });
      }
    },
  };
  return { zone, y: b.y + 8 + TETE + h + 8 };
}

export function laZoneDeTete(b: Boite): Zone {
  return { nom: 'banque, la tête', x: b.x, y: b.y + 8, l: b.l, h: TETE, air: [6, 0, 14, 0], dessiner: laTete };
}

export function lesSons(b: Boite): readonly Zone[] {
  const { zone, y } = lesFamilles(b);
  return [
    laZoneDeTete(b),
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
  trait(E, [[0, h / 2 + 9], [150, h / 2 + 9]], s === '' ? ETEINT : CLAIR, { gras: 0.7 }); // prettier-ignore
  laFin(X, l, h);
}

/** La mise en page de ce qu'on voit, et d'où. Tant qu'on n'a pas fait défiler, le son du bras se voit. */
function vue(l: number, h: number): { readonly x: Rangement; readonly haut: number } {
  const x = ranger(banque.liste.length, l, h);
  const rang = banque.liste.findIndex((e) => e.son.id === banque.ici?.son.id);
  const haut = banque.haut === null ? (rang < 0 ? 0 : pourVoir(0, rang, x)) : borner(banque.haut, x);
  return { x, haut };
}

function lesNoms(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { liste } = banque;
  if (liste.length === 0) {
    mot(E, 0, 12, banque.recherche === '' ? T.aucunMien : T.rien, { n: MOT });
    return;
  }
  const { x, haut } = vue(l - 8, h);
  const defiler = (crans: number): void => void (banque.haut = borner(haut - crans, x));
  // Dessous : la molette défile aussi entre deux noms.
  if (x.rangees > x.vues) X.cible(0, 0, l, h, { nom: 'défiler les sons', nue: true, molette: defiler });
  const w = (l - 8) / x.colonnes;
  const teinte = couleurDuBras(bureau.place);
  const ici = banque.ici?.son.id;
  for (const [i, e] of liste.slice(haut * x.colonnes, (haut + x.vues) * x.colonnes).entries()) {
    const [xx, yy] = [(i % x.colonnes) * w, Math.floor(i / x.colonnes) * x.r];
    const la = e.son.id === ici;
    const nom = coupe(court(nomDe(e), 24), w - 12, Z);
    const m = yy + x.r / 2;
    const lw = mot(E, xx, m - 2.5 * Z - 1, nom, { z: Z, n: la ? BLANC : CLAIR });
    // En pointillé : on l'entend, il n'est pas écrit.
    if (la) trait(E, [[xx, m + 7.5], [xx + lw, m + 7.5]], BLANC, { teinte, gras: 1.1, tirets: banque.tient ? [2.4, 2.4] : null }); // prettier-ignore
    X.cible(xx - 5, yy, w - 2, x.r, {
      nom: `son ${e.son.nom}`,
      faire: () => void banque.essayer(e),
      double: () => void banque.essayer(e).then(() => banque.prendre()),
      molette: defiler,
    });
  }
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
