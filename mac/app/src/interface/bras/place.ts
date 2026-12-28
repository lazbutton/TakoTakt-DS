// Où va chaque chose, l'iPhone tenu debout : `besoins` et `composer` de la maquette (outils/maquettes_bras/app.js), en
// une fonction pure. De haut en bas, toujours : le morceau ; le dessin ; défaire, refaire, REC, COMPO, LIVE ; les huit
// bras ; la page ; ce qu'on joue ; les onglets et la lecture. Essayée à 393 × 852, 375 × 667 et 430 × 932, marges sûres
// comprises (essais/unitaires/bras-socle.test.ts).
//
// Les unités : l'écran fait 256 de large, comme celui de la DS. Sur un iPhone de 393 points, une unité vaut 1,535 point,
// et les 44 points d'un doigt font 28,7 unités.

/** L'écran, en points, et ce que l'appareil en garde en haut et en bas (l'encoche, la barre). */
export interface Ecran {
  readonly l: number;
  readonly h: number;
  readonly haut: number;
  readonly bas: number;
}
/** Ce que demande une page, en unités. */
export interface Besoins {
  /** Sa place à elle, au moins : elle prend aussi ce qui reste. */
  readonly page: number;
  /** Ce qu'on joue en bas, au moins ; 0 : rien. Avec le piano, les accords ou les pads : 58. */
  readonly bande: number;
  /** Les huit bras au-dessus d'elle. */
  readonly rail: boolean;
}
/** Une bande de l'écran, d'un bord à l'autre : où elle commence, sa hauteur (0 : elle n'y est pas). */
export interface Rang {
  readonly y: number;
  readonly h: number;
}
export interface Place {
  /** Points par unité ; la place du coin de l'écran, en unités. */
  readonly s: number;
  readonly x0: number;
  readonly y0: number;
  readonly haut: Rang;
  /** Le dessin : 128 × 64 points de dalle, à `z` unités le point, son coin en (x, y). */
  readonly dessin: Rang & { readonly x: number; readonly z: number };
  readonly charniere: Rang;
  readonly rail: Rang;
  readonly page: Rang;
  readonly bande: Rang;
  readonly onglets: Rang;
}

export const LARGE = 256;
/** Ce qu'il faut à un doigt, en points. */
export const DOIGT = 44;
/** Le dessin à sa pleine taille : à deux unités le point, il toucherait les bords. */
const PLEIN = 1.9375;
const HAUT = 20;
const borne = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);

export function mettreEnPage(e: Ecran, b: Besoins): Place {
  const libre = Math.max(e.h - e.haut - e.bas, 1);
  // Un écran très court se dessine plus petit, au milieu, plutôt que de déborder.
  const s = Math.min(e.l / LARGE, libre / 420);
  const H = libre / s;
  const doigt = DOIGT / s;
  const charniere = Math.max(28, doigt);
  const rail = b.rail ? charniere : 0;
  const onglets = Math.max(36, doigt);
  const reste = H - HAUT - charniere - rail - onglets - b.bande - (b.bande > 0 ? 5 : 0);
  // Le dessin cède d'abord : il rétrécit jusqu'à 62 %, puis c'est la page.
  const z = PLEIN * borne((reste - b.page) / 128, 0.62, 1);
  const hd = 64 * z;
  const air = borne((reste - b.page - 126) / 6, 0, 7);
  const yc = HAUT + air + hd + 2;
  const yp = yc + charniere + rail;
  const yo = H - onglets;
  const hb = b.bande > 0 ? Math.min(b.bande + 10, b.bande + Math.max(0, reste - b.page - 128) * 0.3) : 0;
  const yb = yo - hb - 2;
  return {
    s,
    x0: (e.l / s - LARGE) / 2,
    y0: e.haut / s,
    haut: { y: 0, h: HAUT },
    dessin: { x: (LARGE - 128 * z) / 2, y: HAUT + air, z, h: hd },
    charniere: { y: yc, h: charniere },
    rail: { y: yc + charniere, h: rail },
    page: { y: yp, h: yb - (hb > 0 ? 3 : 0) - yp },
    bande: { y: yb, h: hb },
    onglets: { y: yo, h: onglets },
  };
}
