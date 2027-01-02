// LIVE, à droite (S631) : le morceau en images, le pavé où l'on promène un effet, les bras qu'il touche, et les huit effets qu'on
// tient. Le pavé et sa loi sont ceux de l'iPhone (../../bras/live/), les huit molettes de tous les bras (KNOBS) aussi.
import { nomDeLaPiste } from '../../../modele';
import { dessinDuDoigt } from '../../bras/live/dessin';
import { knobs } from '../../bras/live/knobs.svelte';
import { DOIGTS } from '../../bras/live/loi';
import { dessinDesMolettes, lesMolettes } from '../../bras/live/molettes';
import { seVise, surface } from '../../bras/live/tenus.svelte';
import type { DessinDuHaut } from '../../bras/page';
import { sansCadre } from '../../bras/sound/epure';
import { couche } from '../../bras/spectacle/couche.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { pageDuLive, pageDUneVue } from '../../pupitre/pages';
import { LIVE as DOIGT } from '../../textes/bras-live';
import { LIVE as T } from '../../textes/bureau-live';
import { poserUnDessin } from '../dessin';
import { ecran } from '../ecran.svelte';
import { nomEnEntier } from '../mix/colonnes';
import { bureau } from '../etat.svelte';
import type { Contexte } from '../page';
import { BRAS_MAX } from '../place';
import { DELAIS, type Geste } from '../souris';
import { BLANC, bouton, choix, CLAIR, couleurDuBras, court, ETEINT, FAIBLE, FOND, grain, lib, MOT, mot, rond, sous, trait } from '../traits'; // prettier-ignore
import { EFFETS_TENUS, estTenu, lePris, prendre, sePrend } from './tenus.svelte';

const borne = (v: number): number => Math.min(Math.max(v, 0), 1);

/** Ce qu'on tient a son dessin ; sinon une des douze vues : un clic passe à la suivante. */
function leDessin(): DessinDuHaut {
  const pris = lePris();
  if (pris !== null) {
    const page = pageDuLive(pris);
    return page.ecran === 'ruban' || page.ecran === 'ruban2' ? { ...page, sien: sansCadre(page.ecran) } : page;
  }
  const molette = knobs.tenue === null ? null : dessinDesMolettes();
  if (molette !== null) return molette;
  if (surface.place !== null) return dessinDuDoigt(surface.geste, surface.place, surface.vises);
  return pageDUneVue(couche.vue);
}
export function vue(X: Contexte, l: number, h: number): void {
  poserUnDessin(X, leDessin(), 0, 0, h / 64, { annonces: true });
  X.cible(0, 0, l, h, { nom: 'la vue', nue: true, faire: () => couche.suivante() });
}

// --- Le pavé -------------------------------------------------------------------------------------------------------------

export const EFFETS = 28;
/** Ce que ses mots prennent au-dessus et au-dessous de la croix. */
const AUTOUR = 6;
export function effets(X: Contexte, l: number, h: number): void {
  const w = l / (DOIGTS.length + 1);
  for (const [k, g] of DOIGTS.entries()) {
    const [nom] = DOIGT.doigt[g];
    choix(X.E, (k + 0.5) * w, h / 2 - 6, nom, !knobs.ouvert && g === surface.geste, { n: MOT, z: 1.7 });
    X.cible(k * w, 0, w, h, { nom: `geste ${nom}`, faire: () => surface.choisir(g) });
  }
  const x = DOIGTS.length * w;
  choix(X.E, x + w / 2, h / 2 - 6, DOIGT.knobs, knobs.ouvert, { n: MOT, z: 1.7 });
  X.cible(x, 0, w, h, { nom: `geste ${DOIGT.knobs}`, faire: () => (knobs.ouvert ? undefined : knobs.ouvrir()) });
}

// À la place du pavé, les huit molettes : elles restent où on les laisse. La tirer, la tourner à la molette, la double-cliquer
// pour la rendre à tous ; BACK les rend toutes.
const [RENDRE, LARGE] = [24, 90];
let roule: ReturnType<typeof setTimeout> | undefined;
/** La souris n'en tient qu'une ; une molette qui tourne ne se lâche pas, elle s'arrête. */
function tourner(k: number, d: number, numero: number): void {
  const tenue = (n: number): boolean => n === ecran.souris.numeroTenu;
  knobs.lever((n) => n === numero);
  knobs.mener(numero, k, d, surface.touches);
  clearTimeout(roule);
  if (!tenue(numero)) roule = setTimeout(() => knobs.lever(tenue), DELAIS.molette);
}
function lesHuit(X: Contexte, l: number, h: number): void {
  lesMolettes(X, 0, 0, l, h - RENDRE, {
    reste: () => false,
    siens: (k, id) => ({
      curseur: 'ew-resize',
      nue: bureau.croix === id,
      molette: true,
      double: () => knobs.rendre(k),
      glisser(d: number, _: number, g: Geste) {
        bureau.croix = id;
        tourner(k, d, g.numero);
      },
    }),
  });
  bouton(X, (l - LARGE) / 2, h - RENDRE, LARGE, RENDRE, DOIGT.rendre, knobs.bougees ? () => knobs.rendre() : null);
}
export function pave(X: Contexte, l: number, h: number): void {
  if (knobs.ouvert) return lesHuit(X, l, h);
  const { E } = X;
  const [cx, cy, a, b] = [l / 2, h / 2, l / 2 - AUTOUR, h / 2 - AUTOUR];
  const [, gauche, droite, haut] = DOIGT.doigt[surface.geste];
  trait(E, [[cx - a, cy], [cx + a, cy]], FOND, { gras: 0.6 }); // prettier-ignore
  trait(E, [[cx, cy - b], [cx, cy + b]], FOND, { gras: 0.6 }); // prettier-ignore
  lib(E, 0, h - 10, gauche, { n: FAIBLE });
  lib(E, l, h - 10, droite, { n: FAIBLE, a: 'd' });
  lib(E, cx + 8, 2, haut, { n: FAIBLE });
  const { place } = surface;
  if (place === null) rond(E, cx, cy, 5, MOT);
  else {
    const [x, y] = [cx - a + place[0] * 2 * a, cy + b - place[1] * 2 * b];
    trait(E, [[cx, cy], [x, y]], CLAIR, { gras: 0.6 }); // prettier-ignore
    rond(E, x, y, 20, FOND);
    rond(E, x, y, 14, MOT);
    E.vider(x - 8, y - 8, 16, 16);
    rond(E, x, y, 8, BLANC);
  }
  X.cible(0, 0, l, h, {
    nom: 'surface',
    nue: true,
    curseur: 'crosshair',
    suivre: (u, v, debut, numero) => surface.poser([borne((u - cx + a) / (2 * a)), borne((cy + b - v) / (2 * b))], numero, debut), // prettier-ignore
    lacher: () => surface.lacher(),
  });
}

// --- Les bras qu'il touche -------------------------------------------------------------------------------------------------

export const VISES = 26;
const MOTS = 66;
/** Les deux lignes d'un nom ; un seul tient sur la dernière. */
const LIGNES_VISEES = [2, 12] as const;
/** Aucun choisi : il les prend tous, retours compris, et tous le montrent. */
export function vises(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const w = (l - MOTS) / BRAS_MAX;
  lib(E, 0, LIGNES_VISEES[1], T.touche, { n: FAIBLE, z: 1.35 });
  const { vises } = surface;
  const noms = atelier.places.map((t) => court(nomDeLaPiste(atelier.projet, t), 24));
  for (let i = 0; i < BRAS_MAX; i++) {
    const cx = MOTS + (i + 0.5) * w;
    const t = atelier.places[i];
    if (t === undefined) {
      grain(E, cx, h / 2, ETEINT, 0.9);
      continue;
    }
    // Un bras du côté DS sonne dans la console, mêlé aux autres : il ne se vise pas.
    const peut = seVise(t);
    const choisi = vises.includes(t);
    const la = peut && (vises.length === 0 || choisi);
    const n = choisi ? BLANC : !peut ? ETEINT : la ? CLAIR : FAIBLE;
    const { lignes, z } = nomEnEntier(noms[i] ?? '', w - 8, 1.35);
    for (const [k, ligne] of lignes.entries())
      lib(E, cx, LIGNES_VISEES[k + 2 - lignes.length] ?? 12, ligne, { z, a: 'c', n });
    if (la) sous(E, cx - w / 2 + 6, cx + w / 2 - 6, h - 4, { n: choisi ? BLANC : MOT, teinte: couleurDuBras(i + 1) });
    if (peut) X.cible(cx - w / 2, 0, w, h, { nom: `viser ${i + 1}`, faire: () => surface.viser(t) });
  }
}

// --- Les huit qu'on tient ---------------------------------------------------------------------------------------------------

const [PAR_RANG, ENTRE] = [4, 2] as const;
export const TENUS = 82;
export function tenus(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const [w, r] = [l / PAR_RANG, (h - ENTRE) / 2];
  for (const [k, e] of EFFETS_TENUS.entries()) {
    const [nom, quoi] = T.tenus[e];
    const [x, y] = [(k % PAR_RANG) * w, Math.floor(k / PAR_RANG) * (r + ENTRE)];
    const [la, peut] = [estTenu(e), sePrend(e)];
    mot(E, x + w / 2, y + 6, nom, { n: la ? BLANC : peut ? CLAIR : ETEINT, a: 'c', z: 1.8 });
    lib(E, x + w / 2, y + 20, quoi, { n: peut ? FAIBLE : ETEINT, a: 'c', z: 1.2 });
    sous(E, x + 8, x + w - 8, y + r - 7, la ? { n: BLANC } : {});
    if (peut) X.cible(x, y, w, r, { nom: `tenir ${nom}`, tenir: () => prendre(e) });
  }
}
