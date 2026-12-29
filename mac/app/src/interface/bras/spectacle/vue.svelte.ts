// Le spectacle : une vue du morceau, aussi grande que l'écran, qui danse avec ce qui joue ; ce que l'app annonce (une scène
// qui part, un casque qui s'en va) passe dessus. Rien ne s'y règle ;
// si le moteur est parti pour de bon, un toucher le relance.
import { untrack } from 'svelte';

import { atelier } from '../../etat/atelier.svelte';
import { etabli } from '../../etat/etabli.svelte';
import { battement, type Dessinable } from '../../etabli/battement.svelte';
import { briques } from '../../etabli/briques.svelte';
import { finesse } from '../../etabli/toile';
import { dessiner as poserLeDessin, type Sujet } from '../../pupitre/dessin';
import { secondes } from '../../pupitre/morceau';
import { pageDUneVue } from '../../pupitre/pages';
import { VIEW } from '../../textes/bras-view';
import { Toile } from '../toile';
import { couche } from './couche.svelte';

export const ICI = 'spectacle';
/** L'app a renoncé à relancer le moteur (etabli/vie.svelte.ts). */
export const enPanne = (): boolean => etabli.choix === 'panne';
/** Un dessin déborde un peu de sa dalle : de quatre de ses points, mais jamais jusqu'à l'encoche, qui commence dix points
 * après le bord sûr. Ce qu'on laisse au-dessus et au-dessous, en points de l'écran. */
const [BORD, AVANT_L_ENCOCHE, AIR] = [4, 10, 4];
export interface Mesure {
  readonly l: number;
  readonly h: number;
  /** L'encoche, d'un côté ou de l'autre. */
  readonly gauche: number;
  readonly droite: number;
}
/** Où va la dalle de 128 × 64 : au milieu de ce que l'encoche laisse. « z » : points par point de dalle. */
export function placer({ l, h, gauche, droite }: Mesure): {
  readonly x: number;
  readonly y: number;
  readonly z: number;
} {
  const large = Math.max(l - gauche - droite, 1);
  const z = Math.max(Math.min(large / 128, (h - 2 * AIR) / 64), 0.1);
  return { x: gauche + (large - 128 * z) / 2, y: (h - 64 * z) / 2, z };
}

export class Spectacle {
  mesure = $state.raw<Mesure>({ l: 0, h: 0, gauche: 0, droite: 0 });
  /** Les images dessinées, et ce qu'elles ont coûté de calcul en tout (ms) : les essais les lisent. */
  images = 0;
  cout = 0;
  private toile: Toile | null = null;
  private dit = '';

  /** Dessine sur ce canvas, jusqu'à ce qu'on appelle ce qu'il rend. */
  brancher(canvas: HTMLCanvasElement): () => void {
    this.toile = new Toile(canvas);
    const fins = [
      battement.brancher(),
      $effect.root(() => {
        $effect(() => {
          void [this.mesure, couche.vue, etabli.choix, atelier.essai ?? atelier.projet, briques.passage];
          this.dessinable.sale = true;
          battement.reveiller();
        });
      }),
      battement.inscrire(this.dessinable),
      briques.poser({ id: ICI, ou: 'etabli', tenue: () => false }),
    ];
    return () => {
      fins.forEach((f) => f());
      this.toile = null;
    };
  }

  private readonly dessinable: Dessinable = {
    sale: true,
    vivante: () => briques.sur(ICI) !== null,
    lacher: () => {
      const c = this.toile?.canvas;
      if (c !== undefined) c.width = c.height = 0;
    },
    dessiner: () => untrack(() => this.image()),
  };

  private image(): void {
    const { toile: T, mesure } = this;
    if (T === null || mesure.l <= 0 || mesure.h <= 0) return;
    const de = performance.now();
    T.regler(mesure.l, mesure.h, { x: 0, y: 0, s: 1 }, finesse());
    T.noircir();
    const s = this.sujet();
    if (s !== null) {
      const { x, y, z } = placer(mesure);
      const bord = Math.min(BORD * z, AVANT_L_ENCOCHE);
      const V = T.vueDeDessin({ z, x, y, coupe: [x - bord, y, 128 * z + 2 * bord, 64 * z] });
      try {
        poserLeDessin(V, s, 0);
      } catch (e) {
        // Un dessin qui échoue laisse l'écran noir, et le dit une fois : le morceau, lui, continue.
        if (this.dit !== s.ecran) console.error(`spectacle, ${s.ecran} :`, e);
        this.dit = s.ecran;
      }
      V.finir();
    }
    T.rendre();
    this.images++;
    this.cout += performance.now() - de;
  }
  private sujet(): Sujet | null {
    const d = battement.direct;
    if (d === null) return null;
    // Le moteur parti pour de bon passe devant tout : un toucher le relance (Spectacle.svelte).
    if (enPanne())
      return {
        cle: 'panne',
        ecran: 'annonce-oups',
        nature: 'annonce',
        // Le geste à son plus haut : à l'arrêt, le dessin ne bouge pas.
        t: secondes(3),
        v: 1,
        tranche: atelier.piste,
        etat: { v: [0, 0, 0, 0], quoi: VIEW.panne, actif: -1 },
      };
    const passe = briques.sur(ICI);
    if (passe !== null)
      return {
        cle: passe.ecran,
        ecran: passe.ecran,
        nature: 'annonce',
        t: battement.n - passe.debut,
        v: 1,
        tranche: atelier.piste,
        etat: { v: [0, 0, 0, 0], ...passe.etat, actif: -1 },
      };
    const page = pageDUneVue(couche.vue);
    return {
      cle: page.cle,
      ecran: page.ecran,
      nature: 'vue',
      t: secondes(d.pas),
      v: battement.allure,
      tranche: page.tranche,
      etat: { ...page.etat(atelier.essai ?? atelier.projet, d), actif: -1 },
    };
  }
}
export const spectacle = new Spectacle();
