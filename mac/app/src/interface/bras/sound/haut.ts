// Le dessin du haut, et le doigt dessus : le même dans SOUND et dans la liste des effets. Il montre le réglage qu'on a
// choisi ; on glisse, il se règle. Un toucher choisit la molette qu'il montre là.
import type { Actes } from '../doigts';
import { ecran } from '../ecran.svelte';
import { bras } from '../etat.svelte';
import type { DessinDuHaut } from '../page';
import { atelier } from '../../etat/atelier.svelte';
import { lampionPres } from '../../etabli/pieces/chaine/loi';
import { montre, sound } from './etat.svelte';
import { PAR_TRAVERSEE } from './course';
import { casesDe, dessinDuHaut, laCoupeA, mene, sousLeDessin, surUneDecoupe, surUnRuban, type Lieu } from './groupes';
import { loupe } from './loupe.svelte';
import { mener, redireLeSample } from './mener';
import type { Dessin, Montre } from './montre';
import { choisie, laDecoupe } from './decoupe.svelte';
import { RUBAN } from './ruban';
import type { Case } from './instrument';
import { AVANT_LES_GRAINS, COUPE, PLACE_DES_GRAINS } from './sample';

export const enHaut = (d: Dessin): DessinDuHaut => ({
  ...d.page,
  ...(d.dessin === undefined ? {} : { sien: d.dessin }),
});
export const leDessin = (): DessinDuHaut => enHaut(dessinDuHaut(montre(), sound.lieu, bras.croix, loupe.ici));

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
/** Sur le ruban d'un fichier, le doigt prend la coupe la plus proche et l'emmène : elle fait tout son chemin. Sur les pages
 * des grains, c'est l'endroit où ils naissent. */
let prise: { readonly id: string; readonly x: number } | null = null;
const doigtSurLeRuban = (): Actes => ({
  nom: 'dessin',
  suivre(x, _, debut, numero) {
    const { lieu } = sound;
    const large = RUBAN.x1 - RUBAN.x0;
    if (debut || prise === null) {
      const osc = lieu.groupe === 'osc';
      const sur = (page: number): readonly Case[] => casesDe(atelier.projet, { ...lieu, page });
      const place = osc && lieu.page >= AVANT_LES_GRAINS ? sur(AVANT_LES_GRAINS).find((c) => c?.id === PLACE_DES_GRAINS) : null; // prettier-ignore
      const grains = place && !place.vain ? place : null;
      const m = grains ?? laCoupeA(sur(osc ? 0 : lieu.page), (x - RUBAN.x0) / large);
      prise = m === null ? null : { id: m.id, x };
      if (m === null) return;
      const page = grains === null ? 0 : AVANT_LES_GRAINS;
      if (osc && lieu.page !== page) sound.auSample(page);
      bras.croix = m.id;
      return;
    }
    mener(numero, sound.lieu, prise.id, (x - prise.x) / large / PAR_TRAVERSEE);
  },
  lacher: () => void (prise = null),
});
/** À combien d'une coupe un doigt la prend, en points de dalle ; et ce qu'il fait avant de l'emmener. */
const [PRES, PART] = [7, 1.5];
/** Sur une découpe : on touche une tranche, elle s'entend ; parti près d'une coupe, le doigt l'emmène ; d'ailleurs, il passe
 * d'une tranche à l'autre. */
let coupe: { readonly x: number; readonly i: number | null; prise: boolean } | null = null;
const doigtSurLaDecoupe = (): Actes => ({
  nom: 'dessin',
  suivre(x, _, debut, numero) {
    const { tranche } = sound.lieu;
    const d = laDecoupe(atelier.projet, tranche);
    if (d === null) return;
    const large = RUBAN.x1 - RUBAN.x0;
    const place = (trames: number): number => RUBAN.x0 + (large * trames) / d.trames;
    const ici = Math.max(d.coupes.findLastIndex((c) => place(c) <= x), 0); // prettier-ignore
    if (debut || coupe === null) {
      const pres = d.coupes.map((c, i) => ({ i, e: Math.abs(place(c) - x) })).slice(1).toSorted((a, b) => a.e - b.e)[0]; // prettier-ignore
      coupe = { x, i: pres !== undefined && pres.e <= PRES ? pres.i : null, prise: false };
      if (sound.page > 0) sound.auSample();
      choisie.prendre(tranche, ici);
      return redireLeSample(tranche);
    }
    if (coupe.i === null) {
      if (ici === choisie.ici(tranche)) return;
      choisie.prendre(tranche, ici);
      return redireLeSample(tranche);
    }
    if (!coupe.prise) {
      if (Math.abs(x - coupe.x) < PART) return;
      coupe.prise = true;
      choisie.prendre(tranche, coupe.i);
      bras.croix = COUPE;
    }
    mener(numero, sound.lieu, COUPE, (x - coupe.x) / large / PAR_TRAVERSEE);
  },
  lacher: () => void (coupe = null),
});
export function doigtSurLeDessin(): Actes {
  const p = atelier.projet;
  if (surUneDecoupe(p, sound.lieu)) return doigtSurLaDecoupe();
  return surUnRuban(p, sound.lieu) ? doigtSurLeRuban() : leDoigt();
}
const leDoigt = (): Actes =>
  doigtPar(
    dansLeLieu(
      () => sound.lieu,
      (k) => void (sound.place = k),
    ),
  );
