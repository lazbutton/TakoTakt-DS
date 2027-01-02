// Les kits, au milieu : une ligne par kit, une case par fût. Cliquer un nom fait entendre le kit entier, une case ce fût-là
// seul. `banque` de la maquette, pour un kit.
import { FUTS } from '../../../gen/registre';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { vientDe } from '../../modes/zones/futs/kits/kits';
import { FICHIERS } from '../../textes/bras-fichiers';
import { BANQUE as T } from '../../textes/bureau-banque';
import { bureau } from '../etat.svelte';
import type { Contexte, Zone } from '../page';
import type { Boite } from '../place';
import { BLANC, CLAIR, coupe, couleurDuBras, court, FAIBLE, grain, lib, mot, mots, MOT, rond, trait } from '../traits'; // prettier-ignore
import { banque } from './etat.svelte';
import { borner, ranger } from './liste';
import { laFin, TETE } from './sons';

/** Ceux des fûts, au-dessus ; les noms des kits, à gauche : un peu moins larges dans la bande de COMPOSE, pour qu'une case y
 * reste une cible. */
const FUT = 24;
const nomsDe = (l: number): number => Math.min(92, l - CASE * FUTS.length);
const CASE = 20;
/** Ce qu'il faut à une colonne pour le nom entier d'un fût. */
const ENTIER = 32;

/** Les huit fûts, en une rangée : on en choisit un. */
export function lesFuts(b: Boite, y: number): Zone {
  const noms = nomsDe(b.l);
  const colonne = (b.l - noms) / FUTS.length;
  return {
    nom: 'banque, les fûts',
    x: b.x + noms,
    y,
    l: b.l - noms,
    h: FUT,
    dessiner(X, _, h) {
      for (const [f, [nom]] of FUTS.entries()) {
        // Dans la bande, deux lettres : ceux du bas, dans le même ordre, sont en entier.
        lib(X.E, (f + 0.5) * colonne, h / 2 - 3, colonne < ENTIER ? nom.slice(0, 2) : nom, {
          a: 'c',
          z: 1.25,
          n: f === futs.choisi ? BLANC : MOT,
        });
        X.cible(f * colonne, 0, colonne, h, {
          nom: `choisir ${nom}`,
          faire() {
            // Le fichier qu'on essayait allait à l'autre fût.
            if (f !== futs.choisi) banque.lacherLesFichiers();
            futs.toucher(f, { entendre: true });
          },
        });
      }
    },
  };
}

export function lesKits(b: Boite): readonly Zone[] {
  const y = b.y + 8 + TETE + FUT;
  return [
    {
      nom: 'banque, la tête',
      x: b.x,
      y: b.y + 8,
      l: b.l,
      h: TETE,
      // À gauche, le filet de KITS et le blanc qui l'entoure.
      air: [10, 0, 14, 0],
      dessiner(X, l, h) {
        mots(X, 0, 0, h, [
          [T.kits, () => undefined, { la: true, n: BLANC }],
          [FICHIERS.ouvrir, () => banque.aller({ quoi: 'fichiers' }), { n: MOT }],
        ], { ecart: 22 }); // prettier-ignore
        laFin(X, l, h);
      },
    },
    lesFuts(b, b.y + 8 + TETE),
    { nom: 'banque, les kits', x: b.x, y, l: b.l, h: b.y + b.h - y, air: [6, 0, 6, 0], dessiner: lesLignes },
  ];
}

function lesLignes(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const p = atelier.essai ?? atelier.projet;
  const tranche = atelier.piste;
  const teinte = couleurDuBras(bureau.place);
  const { kits } = banque;
  const x = ranger(kits.length, l, h, 1);
  const haut = borner(banque.haut ?? 0, x);
  const defiler = (crans: number): void => void (banque.haut = borner(haut - crans, x));
  if (x.rangees > x.vues) X.cible(0, 0, l, h, { nom: 'défiler les kits', nue: true, molette: defiler });
  const noms = nomsDe(l);
  const colonne = (l - noms) / FUTS.length;
  for (const [i, k] of kits.slice(haut, haut + x.vues).entries()) {
    const [y, m] = [i * x.r, (i + 0.5) * x.r];
    const viennent = FUTS.map((_, f) => vientDe(p, tranche, f, k));
    const entier = viennent.every(Boolean);
    const w = mot(E, 0, m - 5, coupe(court(k.nom, 18), noms - 14, 1.7), { z: 1.7, n: entier ? BLANC : CLAIR });
    if (entier) trait(E, [[0, m + 7.5], [w, m + 7.5]], BLANC, { teinte, gras: 1.1, tirets: banque.tient ? [2.4, 2.4] : null }); // prettier-ignore
    X.cible(-5, y, noms - 3, x.r, {
      nom: `kit ${k.nom}`,
      faire: () => void banque.essayerUnKit(k),
      double: () => void banque.essayerUnKit(k).then(() => banque.prendre()),
      molette: defiler,
    });
    for (const [f, [nom]] of FUTS.entries()) {
      const cx = noms + (f + 0.5) * colonne;
      if (viennent[f] === true) {
        rond(E, cx, m, 6, BLANC, { teinte });
        grain(E, cx, m, BLANC, 2.6, teinte);
      } else grain(E, cx, m, FAIBLE, 1);
      X.cible(noms + f * colonne, y, colonne, x.r, {
        nom: `${nom} de ${k.nom}`,
        faire: () => void banque.essayerUnKit(k, f),
        molette: defiler,
      });
    }
  }
}
