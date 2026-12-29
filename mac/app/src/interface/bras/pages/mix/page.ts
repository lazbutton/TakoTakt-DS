// MIX : une tranche par bras. Son nom, son volume, un curseur qui se prend où il est, son niveau à côté ; dessous, M le
// coupe, S n'écoute que lui. Sous elles, ce qui sort : MASTER ouvre le général et les deux retours (../../feuilles/general/). En haut, la pieuvre en chandelier : un doigt sur elle choisit un bras.
import { valeurDe } from '../../../../modele';
import { pageDuMixage } from '../../../pupitre/pages';
import { atelier } from '../../../etat/atelier.svelte';
import { couper, estCoupee, isoler } from '../../../modes/zones/pistes/gestes';
import { GENERAL as G } from '../../../textes/bras-general';
import { MIX as T } from '../../../textes/bras-live';
import { BRAS_MAX } from '../../cadre';
import { ecran } from '../../ecran.svelte';
import { bras } from '../../etat.svelte';
import { estSeule, leVolume, sEntend } from '../../gestes';
import { COLONNE, MARGE, nomsDesBras } from '../../live/noms';
import { enDb, volumes } from '../../live/volumes.svelte';
import { general, SORTIES } from '../../general/etat.svelte';
import type { Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import { sansCadre } from '../../sound/epure';
import {
  barre,
  BLANC,
  choix,
  CLAIR,
  couleurDuBras,
  deroule,
  ETEINT,
  FAIBLE,
  grain,
  lib,
  MOT,
  mot,
  trait,
} from '../../traits';

const CHANDELIER = sansCadre('bras-mixage');
/** Où commence la course du volume, sous le nom et le nombre. */
const HAUT = 42;
const MUET_DB = -90;
const dire = (db: number): string => (db <= MUET_DB ? T.rien : String(Math.round(db)).replace('-0', '0'));

export const page: Page = {
  besoins: () => ({ page: 236, bande: 46, rail: false }),
  dessiner(X, y, toute) {
    const { E } = X;
    const rang = Math.max(28, DOIGT / E.s);
    const h = toute - rang;
    ceQuiSort(X, y + h, rang);
    const [y0, y1] = [y + HAUT, y + h - 2 * rang - 8];
    const { noms, z } = nomsDesBras();
    for (let i = 0; i < BRAS_MAX; i++) {
      const [x, cx] = [MARGE + i * COLONNE, MARGE + (i + 0.5) * COLONNE];
      const t = atelier.places[i];
      if (t === undefined) {
        grain(E, cx, y + 12, ETEINT);
        continue;
      }
      const entend = sEntend(t);
      const teinte = couleurDuBras(i + 1);
      const sienne = entend ? teinte : null;
      const place = leVolume(t);
      const yv = y1 - place * (y1 - y0);
      const n = !entend ? FAIBLE : t === atelier.piste ? BLANC : CLAIR;
      (entend ? mot : barre)(E, cx, y + 12 - 2.5 * z, noms[i] ?? '', { z, a: 'c', n });
      lib(E, cx, y + 24, dire(enDb(place)), { n: entend ? BLANC : FAIBLE, a: 'c' });
      trait(E, [[cx, y0], [cx, y1]], ETEINT, { gras: 0.6 }); // prettier-ignore
      if (place > 0) trait(E, [[cx, yv], [cx, y1]], entend ? BLANC : FAIBLE, { gras: 0.9, teinte: sienne }); // prettier-ignore
      const niveau = X.joue ? X.niveau(t) : 0;
      if (niveau > 0.02) trait(E, [[cx + 6, y1], [cx + 6, y1 - niveau * (y1 - y0)]], CLAIR, { gras: 0.8, teinte: sienne }); // prettier-ignore
      E.vider(cx - 9, yv - 3, 18, 6);
      trait(E, [[cx - 8, yv], [cx + 8, yv]], entend ? BLANC : MOT, { gras: 1.5 }); // prettier-ignore
      X.cible(x, y, COLONNE, y1 - y + 6, {
        nom: `volume ${i + 1}`,
        suivre(_, v, debut, numero) {
          if (!debut) return volumes.mener(numero, v, y1 - y0);
          volumes.pendant(() => bras.choisir(t));
          volumes.prendre(t, numero, v);
        },
        lacher: () => volumes.lever((numero) => ecran.doigts.tientLeGeste(numero)),
      });
      const boutons = [
        { nom: 'couper', lettre: T.couper, la: estCoupee(t), faire: couper },
        { nom: 'seul', lettre: T.seule, la: estSeule(t), faire: isoler },
      ];
      for (const [k, { nom, lettre, la, faire }] of boutons.entries()) {
        const yy = y1 + 7 + k * rang;
        choix(E, cx, yy + rang / 2 - 5, lettre, la, { n: MOT, teinte: k === 0 ? null : teinte });
        X.cible(x, yy, COLONNE, rang, { nom: `${nom} ${i + 1}`, faire: () => volumes.pendant(() => faire(t)) });
      }
    }
  },
  dessin: () => ({ ...pageDuMixage(atelier.piste, -1), sien: CHANDELIER }),
  surLeDessin: () => ({
    nom: 'dessin',
    suivre: (x) => {
      const { places } = atelier;
      const t = places[brasSous(x, places.length)];
      if (t !== undefined && t !== atelier.piste) volumes.pendant(() => bras.choisir(t));
    },
  }),
};

/** MASTER : le volume du général, et ce qui en sort. */
function ceQuiSort(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const m = y + h / 2;
  const w = mot(E, MARGE + 6, m - 5, G.ouvrir, { n: CLAIR });
  deroule(E, MARGE + w + 14, m - 2);
  const [a, b] = [MARGE + w + 32, 212];
  trait(E, [[a, m], [b, m]], ETEINT, { gras: 0.6 }); // prettier-ignore
  const niveau = X.joue ? X.niveau(SORTIES.general) : 0;
  if (niveau > 0.02) trait(E, [[a, m], [a + niveau * (b - a), m]], CLAIR, { gras: 0.9 }); // prettier-ignore
  const db = valeurDe(atelier.essai ?? atelier.projet, { tranche: SORTIES.general, rang: 0, id: 'tranche.volume' });
  lib(E, 246, m - 4, dire(db), { n: BLANC, a: 'd' });
  X.cible(MARGE, y, 248, h, { nom: G.ouvrir, faire: () => volumes.pendant(() => general.ouvrir()) });
}

/** Le bras sous ce point du dessin, de 0 à n − 1 : l'écart est celui de « bras-mixage ». */
export function brasSous(x: number, n: number): number {
  const ecart = n > 6 ? 16 : n > 4 ? 21 : 27;
  return Math.min(Math.max(Math.round((x - 64) / ecart + (n - 1) / 2), 0), Math.max(n - 1, 0));
}
