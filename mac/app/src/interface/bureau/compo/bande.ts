// La bande de pas des bras qui suivent les accords, et d'une boucle : la hauteur d'un pavé est sa force, sa largeur sa
// durée. `bande` de la maquette (outils/maquettes_bureau/source/compo.js). Ce que fait la souris : souris.ts.
import { sorteDe } from '../../../modele';
import { laForme } from '../../bras/boucle/cases';
import { onde } from '../../bras/boucle/tranches';
import { atelier } from '../../etat/atelier.svelte';
import type { Contexte } from '../page';
import {
  arc,
  BLANC,
  CLAIR,
  ETEINT,
  FAIBLE,
  grain,
  largeurNombre,
  lib,
  MOT,
  nombre,
  rond,
  trait,
  type Teinte,
} from '../traits';
import { ecriture } from './etat.svelte';
import { apresLaFin, cadreDeChoix, finDeLaPhrase, invite, molette, neuves, teinteDuBras, temps } from './grille';
import type { Note } from './loi';
import { lumiereDeLaForce, plein } from './reperes/encre';
import { moment } from './reperes/moment.svelte';
import { AIR, BAS, paveDe, SOUS } from './reperes/paves';
import { commencer, lacher, oterSous, suivre, type Ici, type Surface } from './souris';
import { zoom } from './zoom.svelte';

export function bande(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const v = ecriture.vue;
  if (v === null) return;
  const f = zoom.fenetre(v.tranche, v.n);
  const sol = h - SOUS;
  const course = sol - AIR - BAS;
  const w = l / f.large;
  const [premier, fin] = temps(X, v, f, w, sol);
  trait(E, [[0, sol], [l, sol]], ETEINT, { gras: 0.6 }); // prettier-ignore

  const toutes = ecriture.notes;
  const poses = new Set(toutes.map((x) => x.k));
  // Un numéro par pas, ou par temps, ou par demi-mesure : ce qu'il en tient sans qu'ils se touchent.
  const saute = [1, 4, 8, 16].find((n) => n * w >= 15) ?? 16;
  for (let k = Math.ceil(premier / saute) * saute; k < fin; k += saute)
    lib(E, (k + 0.5 - f.de) * w, sol + 5, String(k + 1), {
      n: poses.has(k) ? CLAIR : k < v.lus && k % 4 === 0 ? MOT : ETEINT,
      a: 'c',
      z: 1.2,
    });

  const prises = new Set(ecriture.sel);
  const neuve = neuves(v);
  const teinte = teinteDuBras(v.tranche);
  finDeLaPhrase(X, v, w, 0, sol, v.lus, teinte, f.de);
  const dit = ceQuIlDit();
  for (const x of toutes) {
    const q = paveDe(v, x, f, l, h, 1, 0);
    if (q === null) continue;
    const { x: a, l: long, y: cime, r: c } = q;
    const prise = prises.has(x.c);
    const apres = x.k >= v.lus;
    const sienne = apres || moment.seTaisent.has(x.c) ? null : teinte;
    const n = apres ? apresLaFin(prise) : prise ? BLANC : sienne === null ? FAIBLE : 9 + (6 * x.velocite) / 127;
    plein(E, a, cime, long, sol - 1 - cime, c, lumiereDeLaForce(x.velocite) * (sienne === null ? 0.3 : 0.7), sienne);
    trait(
      E,
      [[a, sol - 1], [a, cime + c], ...arc(a + c, cime + c, c, c, 0.75, 1), ...arc(a + long - c, cime + c, c, c, 0, 0.25), [a + long, sol - 1]], // prettier-ignore
      n,
      {
        teinte: prise ? null : sienne,
        gras: prise ? 1.4 : 0.9,
        tirets: neuve(x) || x.chance < 100 || x.condition !== 0 ? [2.6, 2.6] : null,
      },
    );
    dit(E, x, a, long, cime, sol, apres ? n : prise ? BLANC : CLAIR, sienne);
    const encre = apres ? n : BLANC;
    if (x.verrou) rond(E, a + long - 6, sol - 8, 1.8, encre);
    if (x.roulement > 1) for (let i = 0; i < x.roulement; i++) grain(E, a + 6 + i * 4, sol - 6, encre, 0.9);
  }
  if (toutes.length === 0) invite(X, l, sol);
  cadreDeChoix(X, w, sol, f.de);

  const s: Surface = { v, lignes: 1, haut: 0, bout: Math.min(7 / w, 0.5) };
  const ou = (x: number, y: number): Ici => ({
    k: f.de + x / w,
    l: Math.min(Math.max(y / sol, 0), 1),
    force: Math.min(Math.max((sol - BAS - y) / course, 0), 1),
  });
  X.cible(0, 0, l, h, {
    nom: 'grille',
    nue: true,
    curseur: ecriture.choisit ? 'cell' : 'crosshair',
    suivre: (x, y, debut, numero, g) => (debut ? commencer(s, ou(x, y), numero, g) : suivre(ou(x, y), g)),
    lacher,
    droit: (g) => oterSous(s, ou(g.x, g.y), g.numero),
    molette: molette(v, l, h),
  });
}

/** Ce qu'on lit dans un pavé : l'accord qui y sonne, la tranche d'une boucle, la montée d'un arpège. */
type Dire = (
  E: Contexte['E'],
  x: Note,
  a: number,
  long: number,
  cime: number,
  sol: number,
  n: number,
  teinte: Teinte | null,
) => void;
function ceQuIlDit(): Dire {
  const v = ecriture.vue;
  const p = atelier.essai ?? atelier.projet;
  const piste = v === null ? undefined : p.pistes[v.tranche];
  if (v === null || piste === undefined) return () => undefined;
  if (v.sorte === 'tranche') {
    // Son numéro, et son onde telle que le moteur la rend : plus haute, ou à l'envers, elle se voit ainsi.
    const formes = laForme(p, v.tranche);
    return (E, x, a, long, cime, sol, n, teinte) => {
      if (long > 8) lib(E, a + long / 2, cime + 5, String(x.hauteur + 1), { a: 'c', n, z: 1.3 });
      const [haut, bas] = [cime + 15, sol - 5];
      if (long > 14 && bas - haut > 8)
        onde({ E } as unknown as Parameters<typeof onde>[0], formes[x.hauteur] ?? [], a + 3, long - 6, (haut + bas) / 2, (bas - haut) / 2, Math.max(n - 3, 2), teinte); // prettier-ignore
    };
  }
  if (sorteDe(p, v.tranche) === 'accords') {
    // Une phrase plus courte que la suite d'accords passe sous l'un, puis sous l'autre : celui du tour où l'on est.
    const { accords } = moment;
    return (E, x, a, long, cime, _, n) => {
      const nom = accords.find((q) => x.k >= q.k && x.k < q.fin)?.nom ?? '';
      const z = Math.min(2, (long - 8) / largeurNombre(nom, 2, 1));
      if (z > 0.75) nombre(E, a + 5, cime + 8, nom, { z, n });
    };
  }
  return (E, _, a, long, cime, sol, n) => {
    if (long <= 14) return;
    const pente = Math.min(7, (sol - cime - 14) / 4);
    for (let i = 0; i < 4; i++) grain(E, a + long / 2 - 6 + i * 4, sol - 8 - i * pente, n, 1.2);
  };
}
