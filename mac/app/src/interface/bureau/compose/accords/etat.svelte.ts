// Ce qui s'ouvre sur place au-dessus de la grille, et ce qu'on tire de la ligne HARMONY. Les deux panneaux ne s'ouvrent jamais ensemble,
// et se referment au clic d'après, ailleurs (« guetter »). L'accord ouvert est à la page (compose.accord).
import { untrack } from 'svelte';

import { prendreLaSuite, suiteDeLaScene } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { ACCORDS as T } from '../../../textes/compose-accords';
import { ecran } from '../../ecran.svelte';
import { bureau } from '../../etat.svelte';
import { nomDe } from '../../harmonie/accord.svelte';
import { ouvrir, pincer } from '../../mouvement';
import type { Boite } from '../../place';
import type { Point } from '../../souris';
import { compose, type Tire } from '../etat.svelte';
import type { PlaceDeCompose } from '../place';
import { menu } from '../../aide/menu.svelte';
import { dit } from './dit.svelte';

/** Ce qu'un panneau encadre de lui : fermé, il n'y a plus de cadre. */
const SIENS = /^(?:accord|morceau)\./;
const dans = (b: Boite, x: number, y: number): boolean => x >= b.x && x < b.x + b.l && y >= b.y && y < b.y + b.h;

class Ouvert {
  /** KEY, SCALE, SWING et TAP, sous la tonalité. */
  tonalite = $state(false);
  /** Où est la page, la dernière fois qu'elle s'est rangée. Hors de Svelte : elle se range dans un calcul, qui n'écrit rien. */
  C: PlaceDeCompose | null = null;
  /** Là où un clic ne les referme pas : chacun, et d'où il s'ouvre. Hors de Svelte : ils se posent en se dessinant. */
  garde: Readonly<Record<'accord' | 'tonalite', readonly Boite[]>> = { accord: [], tonalite: [] };
  private suivi = false;

  ranger(C: PlaceDeCompose): void {
    this.C = C;
    if (this.suivi || typeof window === 'undefined') return;
    this.suivi = true;
    window.addEventListener('pointerdown', this.guetter, { capture: true });
  }
  basculerLaTonalite(): void {
    const ouvre = !this.tonalite;
    this.fermer();
    this.tonalite = ouvre;
    if (ouvre) ouvrir('tonalité ouverte');
  }
  /** Rend faux s'il n'y avait rien d'ouvert. */
  fermer(): boolean {
    const la = this.tonalite || compose.accord !== null;
    this.tonalite = false;
    compose.accord = null;
    return la;
  }
  private readonly guetter = (e: PointerEvent): void => {
    const quoi = this.tonalite ? 'tonalite' : compose.accord !== null ? 'accord' : null;
    // Une ligne du menu du clic droit parle de ce qui est ouvert, même posée à côté.
    if (quoi === null || bureau.lieu !== 'compose' || menu.ouvert !== null) return;
    const [x, y] = ecran.enUnites(e.clientX, e.clientY);
    if (!this.garde[quoi].some((b) => dans(b, x, y))) this.fermer();
  };
}
export const ouvert = new Ouvert();
$effect.root(() => {
  // Refermé, d'où que ça vienne (Échap, une autre section), il n'y a plus rien à encadrer.
  $effect(() => {
    if (bureau.lieu !== 'compose' || ouvert.tonalite || compose.accord !== null) return;
    untrack(() => {
      if (bureau.croix !== null && SIENS.test(bureau.croix)) bureau.croix = null;
    });
  });
});

/** Les accords d'une section, tirés sur une autre : elle joue les mêmes. La carte trouve la section sous la souris (carte.vise), et
 * lâche (compose.tire, ../carte/tire.svelte.ts). */
class SuiteTiree {
  /** De quelle section, et où est la souris dans la fenêtre ; null : on ne tire rien. */
  tient = $state.raw<(Point & { readonly de: number }) | null>(null);
  private tire: Tire | null = null;

  mener(de: number, p: Point): void {
    this.tient = { de, x: p.x, y: p.y };
    if (this.tire !== null) return;
    ouvert.fermer();
    this.tire = {
      sorte: 'suite',
      // Il se dessine devant tout (dessus.ts).
      dessiner: () => undefined,
      lacher: ({ section }) => {
        if (section !== null) donner(de, section);
      },
    };
    compose.tire = this.tire;
  }
  lacher(): void {
    if (this.tire !== null && compose.tire === this.tire) compose.tire = null;
    this.tire = null;
    this.tient = null;
  }
}
export const suiteTiree = new SuiteTiree();

export function donner(de: number, vers: number): void {
  if (de === vers) return;
  const p = atelier.projet;
  if (suiteDeLaScene(p, de) === suiteDeLaScene(p, vers)) return dit.dire(T.deja(nomDe(de), nomDe(vers)));
  const o = prendreLaSuite(p, de, vers);
  if (o === null) return;
  const mot = T.prend(nomDe(vers), nomDe(de));
  atelier.faire(o);
  pincer(`harmonie ${vers}`, 1.6);
  dit.dire(mot);
}
