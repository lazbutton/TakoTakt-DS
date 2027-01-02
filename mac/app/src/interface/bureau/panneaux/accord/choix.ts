// Ce qu'est l'accord qu'on règle : les sept de la tonalité et cinq couleurs, ou les douze fondamentales et les trente et une sortes. Les
// mêmes à droite de COMPO et sur l'accord ouvert de COMPOSE, qui les posent où ils veulent : leur coin est en (0, 0).
import { reglage } from '../../../../gen/registre';
import {
  COULEURS as LES_COULEURS,
  couleurDe,
  degreDe,
  enCouleur,
  fondamentaleDe,
  lAccord,
  lesDegres,
  qualiteDe,
  quiIraient,
} from '../../../bras/chords/loi';
import { gammeDe } from '../../../ecrans/morceau/gamme';
import { BRAS } from '../../../textes/bras-socle';
import { CHORDS } from '../../../textes/bras-chords';
import { accord } from '../../harmonie/accord.svelte';
import { enCase } from '../../harmonie/nom';
import { teinteDesAccords } from '../../harmonie/teinte';
import type { Contexte } from '../../page';
import { BLANC, bouton, choix, CLAIR, FAIBLE, largeurNombre, lib, nombre, sous, trait } from '../../traits';
import { LARGE } from '../reglage/place';

/** Ce que prennent les sept et leurs couleurs ; et tous les accords. */
export const [SEPT, TOUS] = [88, 114] as const;
const FONDAMENTALES = reglage('accord.fondamentale').choix;
const SORTES = reglage('accord.qualite').choix;
/** Les trente et une, les trois notes d'abord. */
const RANGEES = LES_COULEURS.flat();
const PAR_RANG = 8;
const HAUT_DE_RANG = 20;

/** Un nom d'accord au milieu de sa case, en lettres fines : les petites capitales écriraient « m7 » comme « M7 ». */
function nomDAccord({ E }: Contexte, cx: number, m: number, l: number, nom: string, n: number, auPlus: number): void {
  const s = enCase(nom);
  const z = Math.min(auPlus, (l - 7) / largeurNombre(s, 2, 1));
  nombre(E, cx, m - 4.5 * z, s, { z, n, a: 'c' });
}

export function dansLeTon(X: Contexte): void {
  const { E } = X;
  const { vue: p, place: rang } = accord;
  const a = lAccord(p, rang);
  const ici = degreDe(p, a);
  const bons = quiIraient(p, rang);
  const l = LARGE / 7;
  for (const [d, x] of lesDegres(p, couleurDe(qualiteDe(a))).entries()) {
    const cx = (d + 0.5) * l;
    // Un accord emprunté à une autre gamme n'est aucun des sept, même sur leur fondamentale.
    const la = d === ici && x.qualite === qualiteDe(a);
    lib(E, cx, 6, BRAS.degres[d] ?? '', { n: la ? BLANC : FAIBLE, a: 'c', z: 1.3 });
    nomDAccord(X, cx, 28, l, x.nom, la ? BLANC : CLAIR, 1.6);
    if (la) sous(E, cx - 11, cx + 11, 42, { n: BLANC, teinte: teinteDesAccords() });
    else if (bons.includes(d)) trait(E, [[cx - 11, 42], [cx + 11, 42]], CLAIR, { tirets: [2, 2.4], gras: 0.8 }); // prettier-ignore
    X.cible(d * l, 0, l, 50, {
      nom: `degré ${d + 1}`,
      faire: () => accord.poser(rang, x.fondamentale, x.qualite, { poteau: true }),
    });
  }
  const w = LARGE / CHORDS.couleurs.length;
  for (const [c, nom] of CHORDS.couleurs.entries())
    bouton(X, c * w, 58, w, 30, nom, () => accord.poser(rang, fondamentaleDe(a), enCouleur(p, a, c)), { la: couleurDe(qualiteDe(a)) === c, teinte: teinteDesAccords(), nom: `couleur ${nom}` }); // prettier-ignore
}

export function parmiTous(X: Contexte): void {
  const { vue: p, place: rang } = accord;
  const a = lAccord(p, rang);
  const [fond, sorte] = [fondamentaleDe(a), qualiteDe(a)];
  const { tonique, demiTons } = gammeDe(p);
  const w = LARGE / FONDAMENTALES.length;
  for (const [k, nom] of FONDAMENTALES.entries()) {
    const duTon = demiTons.includes((k - tonique + 12) % 12);
    choix(X.E, (k + 0.5) * w, 6.5, nom, k === fond, { teinte: teinteDesAccords(), z: 1.35, n: duTon ? CLAIR : FAIBLE });
    X.cible(k * w, 0, w, 28, {
      nom: `fondamentale ${nom}`,
      faire: () => accord.poser(rang, k, sorte, { tous: true }),
    });
  }
  const l = LARGE / PAR_RANG;
  for (const [i, q] of RANGEES.entries()) {
    const [x, y] = [(i % PAR_RANG) * l, 34 + Math.floor(i / PAR_RANG) * HAUT_DE_RANG];
    const la = q === sorte;
    nomDAccord(X, x + l / 2, y + 8, l, SORTES[q] ?? '', la ? BLANC : CLAIR, 1.2);
    if (la) sous(X.E, x + 5, x + l - 5, y + 16, { n: BLANC, teinte: teinteDesAccords() });
    X.cible(x, y, l, HAUT_DE_RANG, {
      nom: `sorte ${SORTES[q] ?? ''}`,
      faire: () => accord.poser(rang, fond, q, { tous: true }),
    });
  }
}
