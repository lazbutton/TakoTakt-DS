// Ce qui fait bouger, à l'écran. Sous les réglages : ce qui mène celui qu'on a choisi (MOVED BY) ; sur un LFO, tout ce
// qu'il mène, et MOVE A SETTING, après quoi l'on clique le réglage, où qu'il soit dans la chaîne.
import { atelier } from '../../etat/atelier.svelte';
import { SOUND as T } from '../../textes/bureau-sound';
import { bureau } from '../etat.svelte';
import type { Contexte } from '../page';
import { dessinerUneLigne, LARGEUR } from '../panneaux/reglage/ligne';
import { nomme, ouVa, type Case } from '../panneaux/reglage/groupe';
import { MARGE } from '../panneaux/reglage/place';
import {
  BLANC,
  bouton,
  choix,
  CLAIR,
  coupe,
  couleurDuBras,
  FAIBLE,
  grain,
  largeurMot,
  lib,
  MOT,
  plus,
  trait,
} from '../traits';
import { montre, son } from './etat.svelte';
import {
  cibleDe,
  delier,
  doserLeLien,
  ecrite,
  enPlace,
  enQuantite,
  filVers,
  menes,
  placeMenee,
  quantiteDe,
  relier,
  sourcesDe,
  type Source,
} from './liens';

const DEBUT = 12;
/** Le chemin de la souris pour 100 %, en unités. */
const COURSE = 140;
/** MOVED BY : son titre, puis ses mots et leurs doses. */
export const HAUT = 48;
/** Une ligne de ce que mène un LFO, au plus et au moins. */
const [LIGNE, SERREE] = [22, 20] as const;

/** Relie, ou dose : le même geste, du premier fil à la dernière quantité. */
function doserIci(source: Source, cible: string, q: number, numero: number): void {
  if (q === 0 && filVers(atelier.projet, atelier.piste, source, cible) === null) return;
  son.preparer(numero);
  const [p, tranche] = [atelier.projet, atelier.piste];
  const f = filVers(p, tranche, source, cible);
  const o = f === null ? relier(p, tranche, source, cible, q) : doserLeLien(tranche, [f.rang], q);
  if (o !== null && (f === null || quantiteDe(f.fil) !== q)) atelier.faire(o, numero);
}

/** Ce qui mène le réglage choisi. Un clic relie ou délie ; tirer dose. */
export function bougePar(X: Contexte): void {
  const { E } = X;
  const p = montre();
  const { piste: tranche } = atelier;
  const m = nomme(son.groupe, p, bureau.croix);
  const cible = m === null || m.vain ? null : cibleDe(p, m.adresse);
  if (m === null || cible === null) return;
  const teinte = couleurDuBras(bureau.place);
  lib(E, DEBUT, 2, coupe(T.mene(m.nom.toUpperCase()), 232, 1.35), { n: MOT, z: 1.35 });
  const y = 14;
  const sources = sourcesDe(p, tranche);
  let u = DEBUT;
  if (sources.some((s) => s.startsWith('lfo'))) u += lib(E, u, y + 6, T.lfo, { n: FAIBLE, z: 1.35 }) + 8;
  for (const source of sources) {
    const [mot] = T.sources[source];
    const f = filVers(p, tranche, source, cible);
    const w = Math.max(largeurMot(mot, 1.7) + 9, 22);
    const cx = u + w / 2;
    choix(E, cx, y + 4, mot, f !== null, { z: 1.7, teinte, n: CLAIR });
    if (f !== null) lib(E, cx, y + 24, String(ecrite(quantiteDe(f.fil))), { n: BLANC, a: 'c', z: 1.2 });
    X.cible(u, y - 2, w, HAUT - y, {
      nom: `bouge ${source}`,
      curseur: 'pointer',
      faire: (g) => {
        son.preparer(g.numero);
        const [q, t] = [atelier.projet, atelier.piste];
        const la = filVers(q, t, source, cible);
        const o = la === null ? relier(q, t, source, cible) : delier(t, [la.rang]);
        if (o !== null) atelier.faire(o, g.numero);
      },
      molette: true,
      valeur: () => (f === null ? 0 : enPlace(quantiteDe(f.fil), cible)),
      glisser: (d, v0, g) => doserIci(source, cible, enQuantite(v0 + d / COURSE, cible), g.numero),
    });
    u += w + 3;
  }
}

/** Sur un LFO : une ligne par réglage qu'il mène, puis MOVE A SETTING. */
export function ceQuIlMene(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const p = montre();
  const { piste: tranche } = atelier;
  const source = `lfo${son.page + 1}` as Source;
  const teinte = couleurDuBras(bureau.place);
  const tous = menes(p, tranche, source);
  const r = Math.max(SERREE, Math.min(LIGNE, h / (tous.length + 1)));
  const vus = tous.slice(0, Math.max(Math.floor(h / r) - 1, 0));
  for (const [i, x] of vus.entries()) {
    const m = (i + 0.5) * r;
    lib(E, DEBUT, m - 3.5, coupe(x.nom.toUpperCase(), 122, 1.5), { n: CLAIR });
    lib(E, 170, m - 3.5, String(x.quantite), { n: BLANC, a: 'd', teinte });
    X.cible(MARGE, m - r / 2, 174, r, {
      nom: `but ${x.cle}`,
      curseur: 'ew-resize',
      molette: true,
      valeur: () => enPlace(x.quantite, x.cible),
      glisser: (d, v0, g) => {
        const o = doserLeLien(atelier.piste, x.rangs, enQuantite(v0 + d / COURSE, x.cible));
        if (o !== null) atelier.faire(o, g.numero);
      },
    });
    bouton(X, 184, m - r / 2, l - 192, r, T.oter, () => {
      const o = delier(atelier.piste, x.rangs);
      if (o !== null) atelier.faire(o);
    }, { z: 1.2, n: MOT, nom: `délier ${x.cle}` }); // prettier-ignore
  }
  const m = (vus.length + 0.5) * r;
  plus(E, DEBUT + 3, m, CLAIR, 3.6);
  lib(E, DEBUT + 14, m - 3.5, T.menerUnReglage, { n: MOT });
  if (vus.length < tous.length)
    lib(E, l - 12, m - 3, T.deplus(tous.length - vus.length), { n: FAIBLE, a: 'd', z: 1.25 });
  X.cible(MARGE, m - r / 2, 150, r, { nom: 'mener un réglage', faire: () => son.commencerALier(source) });
}

// --- Cliquer le réglage à mener --------------------------------------------------------------------------

/** Ce qu'on attend, à la place de MOVED BY. */
export function onLie(X: Contexte, l: number, source: Source): void {
  lib(X.E, DEBUT, 8, coupe(T.cliquer(T.sources[source][1]), l - 80, 1.35), { n: BLANC, z: 1.35 });
  bouton(X, l - 64, 0, 56, 24, T.annuler, () => son.finirDeLier());
}
/** Les réglages, pendant ce temps : ceux qu'on peut mener ont leur jauge en pointillé, et se cliquent. */
export function reglagesALier(X: Contexte, cases: readonly Case[], rang: number, source: Source): void {
  const p = montre();
  const { piste: tranche } = atelier;
  for (const [i, m] of cases.entries()) {
    if (m === null) continue;
    const ou = ouVa(i, son.groupe.cinq);
    const w = LARGEUR * ou.part;
    const [x, y] = [MARGE + ou.colonne * w, ou.rang * rang + 4];
    const cible = m.vain ? null : cibleDe(p, m.adresse);
    const deja = cible !== null && filVers(p, tranche, source, cible) !== null;
    const oui = cible !== null && !deja && relier(p, tranche, source, cible) !== null;
    dessinerUneLigne(X, x, y, w, { ...m, vain: !oui }, null);
    if (!oui) continue;
    trait(X.E, [[x + 9, y + 36], [x + w - 9, y + 36]], BLANC, { gras: 1, tirets: [3, 2.4] }); // prettier-ignore
    X.cible(x, y - 4, w, rang, {
      nom: `lier ${m.id}`,
      faire: () => {
        const o = relier(atelier.projet, atelier.piste, source, cible);
        if (o !== null) atelier.faire(o);
        son.finirDeLier();
      },
    });
  }
}

/** Un point sur la jauge de ce qui bouge tout seul : où il en est. Ce que valent l'enveloppe et la force d'une note, le
 * moteur ne le dit pas : elles n'en ont pas. */
export function pointsQuiBougent(X: Contexte, cases: readonly Case[], rang: number): void {
  if (!X.joue) return;
  const p = montre();
  const dites = atelier.regards.modulations(atelier.piste);
  if (dites === null) return;
  const vaut = (source: string): number | null => {
    const k = /^lfo([1-4])$/.exec(source)?.[1];
    if (k !== undefined) return dites.valeurs[Number(k) - 1] ?? null;
    return source === 'suiveur' ? dites.suiveur : null;
  };
  for (const [i, m] of cases.entries()) {
    if (m === null || m.vain || m.choix !== null) continue;
    const place = placeMenee(p, m.adresse, vaut);
    if (place === null) continue;
    const ou = ouVa(i, son.groupe.cinq);
    const w = LARGEUR * ou.part;
    const [x, y] = [MARGE + ou.colonne * w + 9, ou.rang * rang + (rang - 39) / 2 + 36];
    grain(X.E, x + (w - 18) * place, y, BLANC, 1.7, couleurDuBras(bureau.place));
  }
}
