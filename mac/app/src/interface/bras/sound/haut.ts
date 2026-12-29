// Le dessin du haut, et le doigt dessus : le même dans SOUND et dans la liste des effets. Il montre le réglage qu'on a
// choisi ; on glisse, il se règle. Un toucher choisit la molette qu'il montre là.
import type { Actes } from '../doigts';
import { ecran } from '../ecran.svelte';
import { bras } from '../etat.svelte';
import type { DessinDuHaut } from '../page';
import { atelier } from '../../etat/atelier.svelte';
import { lampionPres } from '../../etabli/pieces/chaine/loi';
import { montre, sound } from './etat.svelte';
import { casesDe, dessinDuHaut, mene, sousLeDessin, type Lieu } from './groupes';
import { mener } from './mener';
import type { Dessin, Montre } from './montre';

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
/** Ce que règle un doigt sur le dessin, pour qui en montre un. */
export interface SousLeDessin {
  /** Le réglage qu'il mène : celui qu'on a choisi, ou le premier ; null : aucun. */
  readonly mene: () => Montre | null;
  /** Celui que montre cette molette du dessin, de 0 à 3, quand on la touche. */
  readonly sous: (molette: number) => Montre | null;
  readonly mener: (numero: number, m: Montre, traversees: number) => void;
  /** Rien ne se règle : où est le doigt, en points de dalle. */
  readonly vide?: (x: number) => void;
}
export const doigtPar = (o: SousLeDessin): Actes => ({
  nom: 'dessin',
  suivre(x, y, debut, numero) {
    if (debut || doigt === null) doigt = { x, y, x0: x, y0: y, glisse: false };
    const m = o.mene();
    if (m === null) return o.vide?.(x);
    const { z } = ecran.place.dessin;
    if (!doigt.glisse) {
      if (Math.hypot(x - doigt.x0, y - doigt.y0) * z * ecran.place.s < TREMBLE) return;
      doigt.glisse = true;
      Object.assign(doigt, { x, y });
      if (!m.vain) bras.croix = m.id;
      return;
    }
    o.mener(numero, m, (x - doigt.x - (y - doigt.y)) / DALLE);
  },
  lacher(annule) {
    const d = doigt;
    doigt = null;
    if (d === null || d.glisse || annule) return;
    const m = o.sous(Math.min(Math.max(Math.floor(d.x0 / COLONNE), 0), 3));
    if (m !== null && !m.vain) bras.croix = m.id;
  },
});
/** La molette du dessin d'une chaîne ou d'un groupe : les lois de SOUND, à ce lieu. */
export const dansLeLieu = (lieu: () => Lieu, choisir: (place: number) => void): SousLeDessin => ({
  mene: () => mene(atelier.projet, lieu(), bras.croix),
  sous: (molette) => {
    const p = atelier.projet;
    return sousLeDessin(casesDe(p, lieu()), dessinDuHaut(p, lieu(), bras.croix), molette);
  },
  mener: (numero, m, traversees) => mener(numero, lieu(), m.id, traversees),
  // Une place vide montre la guirlande : le doigt y choisit un lampion.
  vide: (x) => {
    if (lieu().groupe === 'fx') choisir(lampionPres(x, lieu().place));
  },
});
export const doigtSurLeDessin = (): Actes =>
  doigtPar(
    dansLeLieu(
      () => sound.lieu,
      (k) => void (sound.place = k),
    ),
  );
