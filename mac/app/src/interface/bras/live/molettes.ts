// Les huit molettes de KNOBS, à la place du pavé : les cases de SOUND, sur l'iPhone et sur le Mac. Chacune dit de combien
// elle a bougé depuis qu'on a ouvert ; sur sa jauge, un trait par bras, à sa teinte, là où il en est.
import { aUnKit } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import type { Contexte, DessinDuHaut } from '../page';
import { dessinEnScene } from '../scenes/son.svelte';
import { dessinerUneCase } from '../sound/case';
import { sound } from '../sound/etat.svelte';
import { lesHuitCases } from '../sound/instrument';
import type { Montre } from '../sound/montre';
import { BLANC, couleurDuBras, ETEINT, trait } from '../traits';
import { dansLaCourse, MOLETTES, type Prise } from './knobs';
import { knobs } from './knobs.svelte';
import { surface } from './tenus.svelte';

const PAR_RANG = 4;
const idDe = (k: number): string => `knobs@${k}`;
const choisie = (): number =>
  Math.max(
    MOLETTES.findIndex((_, k) => idDe(k) === bras.croix),
    0,
  );

/** La case de SOUND du bras qu'on montre : celui qu'on a choisi s'il en est, sinon le premier. null : aucun ne l'a. */
function caseDe(prises: readonly Prise[]): { readonly m: Montre; readonly q: Prise } | null {
  const q = prises.find((x) => x.tranche === atelier.piste) ?? prises[0];
  if (q === undefined) return null;
  const p = atelier.essai ?? atelier.projet;
  const m = lesHuitCases(p, q.tranche, aUnKit(p, q.tranche))[q.rang];
  return m ? { m, q } : null;
}
function laMolette(k: number): Montre | null {
  const prises = knobs.prises(k, surface.touches);
  const d = knobs.bouge(prises);
  const t = atelier.places[0];
  // Aucun bras ne la suit : elle se montre éteinte.
  const m =
    caseDe(prises)?.m ?? (t === undefined ? null : lesHuitCases(atelier.projet, t, aUnKit(atelier.projet, t))[k]);
  if (!m) return null;
  return {
    ...m,
    id: idDe(k),
    nom: MOLETTES[k] ?? '',
    dit: d > 0 ? `+${d}` : String(d),
    vain: prises.length === 0,
    jauge({ E }, a, b, y) {
      trait(E, [[a, y], [b, y]], ETEINT, { gras: 0.6 }); // prettier-ignore
      for (const q of prises) {
        const x = a + ((b - a) * dansLaCourse(q.v)) / 100;
        trait(E, [[x, y - 3], [x, y + 1]], BLANC, { gras: 1, teinte: couleurDuBras(atelier.placeDe(q.tranche) ?? 1) }); // prettier-ignore
      }
    },
  };
}

/** « siens » : ce que la souris y fait de plus. « reste » : ce geste tient-il encore ? */
export interface Autour {
  readonly reste: (numero: number) => boolean;
  readonly siens?: (k: number, id: string) => object;
}
/** Deux rangées de quatre, dans cette boîte. */
export function lesMolettes(X: Contexte, x: number, y: number, l: number, h: number, o: Autour): void {
  const [w, r] = [l / PAR_RANG, h / 2];
  for (const k of MOLETTES.keys()) {
    const m = laMolette(k);
    if (m === null) continue;
    const actes: Actes = {
      nom: `molette ${m.nom.toUpperCase()}`,
      faire: () => void (bras.croix = m.id),
      valeur: () => 0,
      glisser(d, _, g) {
        if (bras.croix !== m.id) bras.croix = m.id;
        knobs.mener(g.numero, k, d, surface.touches);
      },
      lacher: () => knobs.lever(o.reste),
      ...o.siens?.(k, m.id),
    };
    dessinerUneCase(X, x + (k % PAR_RANG) * w, y + Math.floor(k / PAR_RANG) * r, r, m, sound.lieu, null, actes, w);
  }
}

/** Le dessin de la molette choisie, tel qu'on entend le bras qu'il montre ; null : aucun bras n'en a. */
export function dessinDesMolettes(): DessinDuHaut | null {
  const ici = bras.croix === null ? null : choisie();
  const la = caseDe(knobs.prises(ici ?? 0, surface.touches));
  if (la === null) return null;
  const { m, q } = la;
  const d = ici === null ? { ...m.dessin, page: { ...m.dessin.page, molette: -1 } } : m.dessin;
  return dessinEnScene({ ...m, dessin: d }, live.moment.scene, q.tranche);
}
