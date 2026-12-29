// Tout ce qui sort, en haut de MIX : son spectre, de 40 Hz à 16 kHz ; l'intensité depuis le début de la lecture (LUFS) et ce
// que retient le limiteur. Le moteur ne calcule le spectre que pendant qu'on le regarde (« arriver » de lieux/mix/lieu.ts).
import { atelier } from '../../etat/atelier.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { SILENCE } from '../../etat/niveaux.svelte';
import { dansLAxe } from '../../modes/tiroirs/mixage/pieces/general';
import { pageDuMixage } from '../../pupitre/pages';
import { MIX as T } from '../../textes/bureau-mix';
import { poserUnDessin } from '../dessin';
import type { Contexte } from '../page';
import { BLANC, CLAIR, ETEINT, FAIBLE, lib, nombre, trait, type Teinte } from '../traits';
import { mix } from './etat.svelte';

const [DE, OCTAVES] = [40, Math.log(400)] as const;
/** Le bas du spectre, en dB. */
const PLANCHER = -66;

/** Un spectre dans cette boîte : ses repères, puis sa courbe. « points » : en dB par bande, de 20 Hz à 20 kHz, comme le
 * moteur les dit ; null : rien ne joue. */
export function spectre(
  { E }: Contexte,
  l: number,
  h: number,
  courbes: readonly {
    readonly points: readonly number[] | null;
    readonly n: number;
    readonly teinte?: Teinte | null;
  }[],
): void {
  const sol = h - 12;
  for (const [hz, nom] of T.frequences) {
    const x = (l * Math.log(hz / DE)) / OCTAVES;
    trait(E, [[x, 0], [x, sol]], 2, { gras: 0.5 }); // prettier-ignore
    lib(E, x + 4, sol + 4, nom, { n: FAIBLE, z: 1.2 });
  }
  trait(E, [[0, sol], [l, sol]], ETEINT, { gras: 0.6 }); // prettier-ignore
  let vif = false;
  for (const c of courbes) {
    const bandes = c.points === null ? [] : dansLAxe(c.points);
    if (!bandes.some((db) => db > PLANCHER)) continue;
    vif = true;
    const haut = bandes.map((db) => sol - Math.min(Math.max(1 - db / PLANCHER, 0), 1) * (sol - 4));
    trait(E, haut.map((y, i) => [(l * (i + 0.5)) / haut.length, y]), c.n, { teinte: c.teinte ?? null, gras: 1 }); // prettier-ignore
  }
  if (vif || atelier.joue) return;
  E.vider(l / 2 - 72, h / 2 - 14, 144, 18);
  lib(E, l / 2, h / 2 - 8, T.aLArret, { n: FAIBLE, a: 'c', z: 1.35 });
}
export const leSpectre = (X: Contexte, l: number, h: number): void =>
  spectre(X, l, h, [{ points: atelier.regards.spectre(7), n: BLANC }]);

const mesure = (v: number | undefined): string =>
  v === undefined || v <= SILENCE ? T.rien : (Math.round(v * 10) / 10 || 0).toFixed(1);
export function laForce({ E, joue }: Contexte, l: number): void {
  nombre(E, l, 0, mesure(magasin.niveaux?.intensite_morceau), { a: 'd', z: 2 });
  lib(E, l, 26, T.intensite, { a: 'd', n: FAIBLE, z: 1.25 });
  const retient = Math.round((magasin.baisses?.limiteur ?? 0) * 10) / 10;
  nombre(E, l, 50, joue ? (-retient || 0).toFixed(1) : T.rien, { a: 'd', z: 2, n: retient > 4 ? BLANC : CLAIR });
  lib(E, l, 76, T.limiteur, { a: 'd', n: FAIBLE, z: 1.25 });
}

/** Elle, un volume au bout de chaque bras ; la toucher en choisit un. */
export function laPieuvre(X: Contexte, l: number, h: number): void {
  const z = l / 128;
  poserUnDessin(X, pageDuMixage(mix.choisie, -1), 0, 0, z, { muet: true });
  const { places } = atelier;
  const n = places.length;
  // L'écart de ses mains, dans son dessin (../../bras/pages/mix/page.ts).
  const ecart = n > 6 ? 16 : n > 4 ? 21 : 27;
  X.cible(0, 0, l, h, {
    nom: 'elle',
    nue: true,
    suivre: (x) => {
      const t = places[Math.min(Math.max(Math.round((x / z - 64) / ecart + (n - 1) / 2), 0), n - 1)];
      if (t !== undefined) mix.choisir(t);
    },
  });
}
