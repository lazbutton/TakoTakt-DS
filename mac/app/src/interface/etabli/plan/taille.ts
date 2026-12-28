// La taille des vignettes du plan : la plus grande qui tienne sans défiler. Le calcul de `choixCarte()` de
// outils/maquettes_etabli/page.js, sans le téléphone debout (l'iPhone ne se tient qu'à l'horizontal).

export interface Place {
  /** La largeur qu'occupent les vignettes et le nom des sections. */
  readonly W: number;
  /** La hauteur laissée au plan. */
  readonly H: number;
  /** L'iPhone à l'horizontal : tout se serre. */
  readonly bas: boolean;
  /** Ce que grossit un grand moniteur : 1 à 1,4. */
  readonly z: number;
}

export interface Vignettes {
  readonly w: number;
  readonly h: number;
  /** La hauteur d'une vignette avec son nom. */
  readonly hauteur: number;
  /** Ce que mesure un point d'une lettre de ce nom. */
  readonly k: number;
  /** Entre deux vignettes, entre deux rangs d'une section, entre deux sections ; la colonne des noms de section. */
  readonly gx: number;
  readonly gy: number;
  readonly gs: number;
  readonly col: number;
}

const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/** La ligne d'une section n'est jamais plus basse que le bouton de son nom (Feuille.svelte). */
const SECTION = 44;
/** Sur un téléphone trop étroit (un SE, huit pistes), la colonne des noms et l'écart des vignettes se serrent : une
 * vignette de plus par rang. « compose », le plus long, en tient encore. */
const SERRE = { gx: 6, col: 100 } as const;
/** La plus petite vignette, sur un téléphone. */
const MINI_BAS = 44;

/** « pages » : combien de vignettes a chaque section, dans l'ordre. */
export function vignettes(pages: readonly number[], { W, H, bas, z }: Place): Vignettes {
  const gy = bas ? 6 : Math.round(10 * z);
  const gs = bas ? 6 : Math.round(borne(H * 0.03, 10, 24));
  let gx = bas ? 8 : Math.round(12 * z);
  let col = Math.round(110 * z);
  const kDe = (w: number): number => (bas ? borne(w / 50, 1.05, 1.45) : borne(w / 62, 1.3, 2.1));
  const hautDe = (w: number): number => Math.round(w / 2) + 3 + Math.ceil(7 * kDe(w));
  const total = (w: number): number => {
    const n = Math.max(1, Math.floor((W - col + gx) / (w + gx)));
    const sections = pages.map((p) => {
      const rangs = Math.ceil(p / n);
      return Math.max(SECTION, rangs * hautDe(w) + (rangs - 1) * gy);
    });
    return sections.reduce((a, b) => a + b, 0) + (pages.length - 1) * gs;
  };
  if (bas && total(MINI_BAS) > H) ({ gx, col } = SERRE);
  let w = 150;
  while (w > (bas ? MINI_BAS : 56) && total(w) > H) w -= 2;
  return { w, h: Math.round(w / 2), hauteur: hautDe(w), k: kDe(w), gx, gy, gs, col };
}
