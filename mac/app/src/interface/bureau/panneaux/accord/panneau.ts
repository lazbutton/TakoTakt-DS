// L'accord choisi, à droite de COMPO : on y vient en le cliquant dans la suite. `accords` de la maquette. IN KEY : les sept
// de la tonalité, en pointillé ceux qui viendraient bien, et cinq couleurs. ANY CHORD : les douze fondamentales, les vingt et
// une sortes. En haut, la flûte ; un degré qu'on vient de poser montre le poteau, et ses flèches écrivent l'accord d'après.
import { reglage } from '../../../../gen/registre';
import {
  COULEURS as LES_COULEURS,
  couleurDe,
  degreDe,
  enCouleur,
  fondamentaleDe,
  lAccord,
  lesDegres,
  nombreDAccords,
  nomDe,
  qualiteDe,
  quiIraient,
} from '../../../bras/chords/loi';
import { flecheSous, POTEAU } from '../../../bras/chords/poteau';
import { gammeDe } from '../../../ecrans/morceau/gamme';
import { rangChoisi } from '../../../etabli/sections/compose/chords/accords';
import { atelier } from '../../../etat/atelier.svelte';
import { BRAS } from '../../../textes/bras-socle';
import { CHORDS } from '../../../textes/bras-chords';
import { HARMONIE as T } from '../../../textes/bureau-harmonie';
import { bureau } from '../../etat.svelte';
import { poserUnDessin } from '../../dessin';
import { accord } from '../../harmonie/accord.svelte';
import { cote, touche } from '../../harmonie/cote.svelte';
import { enCase, enLettres } from '../../harmonie/nom';
import type { Contexte, Panneau } from '../../page';
import {
  BLANC,
  bouton,
  choix,
  CLAIR,
  COULEURS,
  FAIBLE,
  largeurNombre,
  lib,
  mots,
  nombre,
  sous,
  trait,
} from '../../traits';
import { DALLE, poserLeDessin } from '../reglage/dessin';
import { poserLesLignes, RANG } from '../reglage/ligne';
import { DESSIN, LARGE, MARGE, SOUS, ZOOM } from '../reglage/place';
import { lAccordChoisi, LIGNES } from './accord';

/** De haut en bas, sous le dessin : les deux mots, ce qu'est l'accord, ses quatre réglages, ce qu'on en fait. La place du
 * milieu est la même des deux façons : rien ne saute de l'une à l'autre. */
const [MOTS, CHOIX, REGLAGES, ACTES] = [SOUS, SOUS + 30, SOUS + 148, SOUS + 200] as const;
const ROSE = COULEURS[2] ?? null;
const FONDAMENTALES = reglage('accord.fondamentale').choix;
const SORTES = reglage('accord.qualite').choix;
/** Les trente et une, les trois notes d'abord. */
const RANGEES = LES_COULEURS.flat();
const PAR_RANG = 8;
/** Quatre rangées dans la place du milieu. */
const HAUT_DE_RANG = 20;

export const panneau: Panneau = {
  touche,
  zones: (b) => [
    { ...b, nom: 'accord, le dessin', h: SOUS, dessiner: leDessin },
    { ...b, nom: 'accord, dans le ton', y: b.y + MOTS, h: 28, dessiner: laFacon },
    {
      ...b,
      nom: 'accord, lequel',
      y: b.y + CHOIX,
      h: REGLAGES - CHOIX - 4,
      dessiner: (X) => (accord.tous ? parmiTous(X) : dansLeTon(X)),
    },
    {
      ...b,
      nom: 'accord, les réglages',
      y: b.y + REGLAGES,
      h: RANG,
      dessiner(X) {
        const l = lAccordChoisi.lire(atelier.projet).slice(0, LIGNES);
        poserLesLignes(X, MARGE, 0, l, lAccordChoisi, { teinte: ROSE });
      },
    },
    { ...b, nom: 'accord, les actes', y: b.y + ACTES, h: 28, dessiner: lesActes },
  ],
};

// --- En haut -------------------------------------------------------------------------------------------------------

function leDessin(X: Contexte): void {
  if (accord.poteau && bureau.croix === null) return lePoteau(X);
  poserLeDessin(X, MARGE, DESSIN, ZOOM, atelier.projet, lAccordChoisi);
}

/** Où aller après l'accord qu'on vient de poser : celui qui y est déjà a la première flèche. */
function lesSuites(): { readonly suivant: number; readonly ecrit: number; readonly degres: readonly number[] } {
  const p = atelier.projet;
  const suivant = (rangChoisi() + 1) % nombreDAccords(p);
  const ecrit = degreDe(p, lAccord(p, suivant));
  if (suivant === rangChoisi()) return { suivant, ecrit: -1, degres: [] };
  const bons = quiIraient(p, suivant);
  return { suivant, ecrit, degres: ecrit < 0 ? bons : [ecrit, ...bons].slice(0, 4) };
}
function lePoteau(X: Contexte): void {
  const page = {
    ecran: 'poteau',
    molette: -1,
    tranche: atelier.piste,
    cle: 'poteau',
    sien: POTEAU,
    etat(p: typeof atelier.projet) {
      const a = lAccord(p, rangChoisi());
      const { ecrit, degres } = lesSuites();
      const sept = lesDegres(p, 0);
      return {
        v: [0, 0, 0, 0],
        accord: enLettres(nomDe(fondamentaleDe(a), qualiteDe(a))),
        degre: BRAS.degres[degreDe(p, a)] ?? '',
        suites: degres.map((k) => [enLettres(sept[k]?.nom ?? ''), BRAS.degres[k] ?? '']),
        vient: degres.indexOf(ecrit),
      };
    },
  };
  poserUnDessin(X, page, MARGE, DESSIN, ZOOM);
  X.cible(MARGE, DESSIN, DALLE.l * ZOOM, DALLE.h * ZOOM, {
    nom: 'le poteau',
    nue: true,
    // Une flèche écrit cet accord à la place d'après, et y va ; ailleurs, la flûte revient.
    faire(g) {
      const { suivant, degres } = lesSuites();
      const k = flecheSous((g.x - MARGE) / ZOOM, (g.y - DESSIN) / ZOOM, degres.length);
      const p = atelier.projet;
      const d = k === null ? undefined : lesDegres(p, couleurDe(qualiteDe(lAccord(p, suivant))))[degres[k] ?? -1];
      if (d === undefined) accord.poteau = false;
      else accord.poser(suivant, d.fondamentale, d.qualite, { poteau: true });
    },
  });
}

// --- Ce qu'il est ------------------------------------------------------------------------------------------------------

function laFacon(X: Contexte, _l: number, h: number): void {
  const l = LARGE / 2;
  for (const [i, [s, tous]] of (
    [
      [T.dansLeTon, false],
      [T.toutAccord, true],
    ] as const
  ).entries())
    // prettier-ignore
    bouton(X, MARGE + i * l, 0, l, h, s, () => (accord.tous = tous), { la: accord.tous === tous, teinte: ROSE, z: 1.7 });
}

/** Un nom d'accord au milieu de sa case, en lettres fines : les petites capitales écriraient « m7 » comme « M7 ». */
function nomDAccord({ E }: Contexte, cx: number, m: number, l: number, nom: string, n: number, auPlus: number): void {
  const s = enCase(nom);
  const z = Math.min(auPlus, (l - 6) / largeurNombre(s, 2, 1));
  nombre(E, cx, m - 4.5 * z, s, { z, n, a: 'c' });
}

function dansLeTon(X: Contexte): void {
  const { E } = X;
  const p = atelier.projet;
  const rang = rangChoisi();
  const a = lAccord(p, rang);
  const ici = degreDe(p, a);
  const bons = quiIraient(p, rang);
  const l = LARGE / 7;
  for (const [d, x] of lesDegres(p, couleurDe(qualiteDe(a))).entries()) {
    const cx = MARGE + (d + 0.5) * l;
    // Un accord emprunté à une autre gamme n'est aucun des sept, même sur leur fondamentale.
    const la = d === ici && x.qualite === qualiteDe(a);
    lib(E, cx, 6, BRAS.degres[d] ?? '', { n: la ? BLANC : FAIBLE, a: 'c', z: 1.3 });
    nomDAccord(X, cx, 28, l, x.nom, la ? BLANC : CLAIR, 1.6);
    if (la) sous(E, cx - 11, cx + 11, 42, { n: BLANC, teinte: ROSE });
    else if (bons.includes(d)) trait(E, [[cx - 11, 42], [cx + 11, 42]], CLAIR, { tirets: [2, 2.4], gras: 0.8 }); // prettier-ignore
    X.cible(MARGE + d * l, 0, l, 50, {
      nom: `degré ${d + 1}`,
      faire: () => accord.poser(rang, x.fondamentale, x.qualite, { poteau: true }),
    });
  }
  const w = LARGE / CHORDS.couleurs.length;
  for (const [c, nom] of CHORDS.couleurs.entries())
    bouton(X, MARGE + c * w, 58, w, 30, nom, () => accord.poser(rang, fondamentaleDe(a), enCouleur(atelier.projet, a, c)), { la: couleurDe(qualiteDe(a)) === c, teinte: ROSE, nom: `couleur ${nom}` }); // prettier-ignore
}

function parmiTous(X: Contexte): void {
  const p = atelier.projet;
  const rang = rangChoisi();
  const a = lAccord(p, rang);
  const [fond, sorte] = [fondamentaleDe(a), qualiteDe(a)];
  const { tonique, demiTons } = gammeDe(p);
  const w = LARGE / FONDAMENTALES.length;
  for (const [k, nom] of FONDAMENTALES.entries()) {
    const duTon = demiTons.includes((k - tonique + 12) % 12);
    choix(X.E, MARGE + (k + 0.5) * w, 6, nom, k === fond, { teinte: ROSE, z: 1.6, n: duTon ? CLAIR : FAIBLE });
    X.cible(MARGE + k * w, 0, w, 28, {
      nom: `fondamentale ${nom}`,
      faire: () => accord.poser(rang, k, sorte, { tous: true }),
    });
  }
  const l = LARGE / PAR_RANG;
  for (const [i, q] of RANGEES.entries()) {
    const [x, y] = [MARGE + (i % PAR_RANG) * l, 34 + Math.floor(i / PAR_RANG) * HAUT_DE_RANG];
    const la = q === sorte;
    nomDAccord(X, x + l / 2, y + 8, l, SORTES[q] ?? '', la ? BLANC : CLAIR, 1.2);
    if (la) sous(X.E, x + 5, x + l - 5, y + 16, { n: BLANC, teinte: ROSE });
    X.cible(x, y, l, HAUT_DE_RANG, {
      nom: `sorte ${SORTES[q] ?? ''}`,
      faire: () => accord.poser(rang, fond, q, { tous: true }),
    });
  }
}

function lesActes(X: Contexte, _l: number, h: number): void {
  const [n, rang] = [nombreDAccords(atelier.projet), rangChoisi()];
  const oter = (): void => {
    atelier.faire({ op: 'retirer_accord', rang });
    accord.choisir(Math.min(rang, n - 2));
  };
  mots(
    X,
    12,
    0,
    h,
    [
      [T.lier, n > 1 ? () => accord.lier() : null],
      [T.plusTot, rang > 0 ? () => accord.deplacer(rang - 1) : null],
      [T.plusTard, rang < n - 1 ? () => accord.deplacer(rang + 1) : null],
      [T.oter, n > 1 ? oter : null],
      [T.fini, () => cote.montrer('son'), { n: BLANC }],
    ],
    { ecart: 16 },
  );
}
