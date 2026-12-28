// Le dessin du haut, et le doigt dessus : le même dans SOUND et dans la liste des effets. Il montre le réglage qu'on a
// choisi ; on glisse, il se règle. Un toucher choisit la molette qu'il montre là.
import type { Actes } from '../doigts';
import { ecran } from '../ecran.svelte';
import { bras } from '../etat.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { lampionPres } from '../../etabli/pieces/chaine/loi';
import type { Ecran } from '../../pupitre/ecrans/tous.js';
import type { Page } from '../../pupitre/pages';
import { montre, sound } from './etat.svelte';
import { casesDe, dessinDuHaut, mene, sousLeDessin } from './groupes';
import { mener } from './mener';
import type { Dessin } from './montre';

/** Une page du Pupitre, et qui la dessine quand ce n'est pas lui : l'écran (../ecran.svelte.ts) le regarde. */
export type DessinDuHaut = Page & { readonly sien?: Ecran };
export const enHaut = (d: Dessin): DessinDuHaut => ({
  ...d.page,
  ...(d.dessin === undefined ? {} : { sien: d.dessin }),
});
export const leDessin = (): DessinDuHaut => enHaut(dessinDuHaut(montre(), sound.lieu, bras.croix));

/** La dalle : 128 points de large, quatre molettes. */
const [DALLE, COLONNE] = [128, 32];
/** Ce qu'un doigt tremble sans que ce soit un glissé, en points d'écran. */
const TREMBLE = 5;

/** Un doigt à la fois sur le dessin. */
/** « x », « y » : d'où compte le glissé ; « x0 », « y0 » : où il s'est posé. */
let doigt: { x: number; y: number; readonly x0: number; readonly y0: number; glisse: boolean } | null = null;
export const doigtSurLeDessin = (): Actes => ({
  nom: 'dessin',
  suivre(x, y, debut, numero) {
    if (debut || doigt === null) doigt = { x, y, x0: x, y0: y, glisse: false };
    const { lieu } = sound;
    const m = mene(atelier.projet, lieu, bras.croix);
    if (m === null) {
      // Une place vide montre la guirlande : le doigt y choisit un lampion.
      if (lieu.groupe === 'fx') sound.place = lampionPres(x, sound.place);
      return;
    }
    const { z } = ecran.place.dessin;
    if (!doigt.glisse) {
      if (Math.hypot(x - doigt.x0, y - doigt.y0) * z * ecran.place.s < TREMBLE) return;
      doigt.glisse = true;
      Object.assign(doigt, { x, y });
      if (!m.vain) bras.croix = m.id;
      return;
    }
    mener(numero, lieu, m.id, (x - doigt.x - (y - doigt.y)) / DALLE);
  },
  lacher(annule?: boolean) {
    const d = doigt;
    doigt = null;
    if (d === null || d.glisse || annule === true) return;
    const p = atelier.projet;
    const { lieu } = sound;
    const la = dessinDuHaut(p, lieu, bras.croix);
    const m = sousLeDessin(casesDe(p, lieu), la, Math.min(Math.max(Math.floor(d.x0 / COLONNE), 0), 3));
    if (m !== null && !m.vain) bras.croix = m.id;
  },
});
