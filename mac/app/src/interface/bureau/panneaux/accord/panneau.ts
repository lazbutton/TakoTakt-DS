// L'accord choisi, à droite de COMPO : on y vient en le cliquant dans la suite. `accords` de la maquette. IN KEY : les sept
// de la tonalité, en pointillé ceux qui viendraient bien, et cinq couleurs. ANY CHORD : les douze fondamentales, les vingt et
// une sortes. En haut, la flûte ; un degré qu'on vient de poser montre le poteau, et ses flèches écrivent l'accord d'après.
import {
  couleurDe,
  degreDe,
  fondamentaleDe,
  lAccord,
  lesDegres,
  nomDe,
  qualiteDe,
  quiIraient,
} from '../../../bras/chords/loi';
import { flecheSous, POTEAU } from '../../../bras/chords/poteau';
import { atelier } from '../../../etat/atelier.svelte';
import { BRAS } from '../../../textes/bras-socle';
import { HARMONIE as T } from '../../../textes/bureau-harmonie';
import { bureau } from '../../etat.svelte';
import { poserUnDessin } from '../../dessin';
import { accord } from '../../harmonie/accord.svelte';
import { cote, touche } from '../../harmonie/cote.svelte';
import { enLettres } from '../../harmonie/nom';
import type { Contexte, Panneau } from '../../page';
import { BLANC, bouton, mots } from '../../traits';
import { DALLE, poserLeDessin } from '../reglage/dessin';
import { poserLesLignes, RANG } from '../reglage/ligne';
import { DESSIN, LARGE, MARGE, SOUS, ZOOM } from '../reglage/place';
import { lAccordChoisi, LIGNES } from './accord';
import { teinteDesAccords } from '../../harmonie/teinte';
import { dansLeTon, parmiTous } from './choix';

/** De haut en bas, sous le dessin : les deux mots, ce qu'est l'accord, ses quatre réglages, ce qu'on en fait. La place du
 * milieu est la même des deux façons : rien ne saute de l'une à l'autre. */
const [MOTS, CHOIX, REGLAGES, ACTES] = [SOUS, SOUS + 30, SOUS + 148, SOUS + 200] as const;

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
      dessiner: (X) => X.dans(MARGE, 0, accord.tous ? parmiTous : dansLeTon),
    },
    {
      ...b,
      nom: 'accord, les réglages',
      y: b.y + REGLAGES,
      h: RANG,
      dessiner(X) {
        const l = lAccordChoisi.lire(atelier.projet).slice(0, LIGNES);
        poserLesLignes(X, MARGE, 0, l, lAccordChoisi, { teinte: teinteDesAccords() });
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
  const { vue: p, place } = accord;
  const suivant = (place + 1) % accord.nombre;
  const ecrit = degreDe(p, lAccord(p, suivant));
  if (suivant === place) return { suivant, ecrit: -1, degres: [] };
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
    etat() {
      const { vue: p, place } = accord;
      const a = lAccord(p, place);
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
      const p = accord.vue;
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
    bouton(X, MARGE + i * l, 0, l, h, s, () => (accord.tous = tous), { la: accord.tous === tous, teinte: teinteDesAccords(), z: 1.7 });
}

function lesActes(X: Contexte, _l: number, h: number): void {
  const { nombre: n, place: rang } = accord;
  const oter = (): void => {
    accord.faire((_, [k = 0]) => [{ op: 'retirer_accord', rang: k }, Math.min(k, n - 2)]);
    accord.choisir(accord.place);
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
