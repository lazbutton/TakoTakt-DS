// Le grand dessin vit avec le son (S807) : ce que mesure le moteur, et rien d'autre, le fait bouger. Un dessin du Pupitre ne
// se retouche pas : il reçoit un autre état. Ses nombres restent ceux du réglage : ils se lisent, ils ne courent pas.
//
//   l'iris         s'ouvre et se ferme avec ce que les fils du bras font de chacun de ses quatre réglages
//   la nef         ses arcs restent allumés aussi loin que va la queue de la réverbe, d'après le niveau qui en sort
//   le diapason    de même, les ondes de son pied (SPACE)
//
// À l'arrêt, chacun est celui du réglage, et rien ne se redessine.
import { lireCible, type Adresse, type Projet } from '../../../../modele';
import { largeurFin, petit } from '../../../etabli/lettres';
import { epure } from '../../../bras/sound/epure';
import type { Modulations } from '../../../etat/regards.svelte';
import type { Ecran } from '../../../pupitre/ecrans/tous.js';
import type { Direct } from '../../../pupitre/pages';
import { courseDe } from './course';
import type { Case, Dessin } from './groupe';

const borne = (x: number, max = 1): number => Math.min(Math.max(x, 0), max);

/** Les réglages que mène cette macro, celui de son premier fil d'abord : CUTOFF ouvre le filtre. */
function buts(p: Projet, a: Adresse): readonly Adresse[] {
  if (a.id !== 'macro.valeur') return [a];
  const source = `macro${a.rang + 1}`;
  return (p.pistes[a.tranche]?.son.fils ?? []).flatMap((f) => {
    if (f?.source !== source) return [];
    const c = lireCible(f.cible);
    return [{ tranche: a.tranche, rang: c.rang, id: c.id as Adresse['id'] }];
  });
}
/** De combien ce que mène ce réglage est loin de sa place, en ce moment : de −1 à 1. */
export function ecartMene(p: Projet, a: Adresse, dites: Modulations | null): number {
  if (dites === null) return 0;
  for (const but of buts(p, a)) {
    const la = courseDe(p, but, dites);
    if (la !== null && la.ici !== null) return la.ici - la.fixe;
  }
  return 0;
}

/** La queue qu'on entend, de 0 à 1, en part de ce qui s'allume : pleine au plus fort, un tiers quand il ne reste rien. */
const queue = (niveau: number): number => 1 / 3 + (2 / 3) * borne(niveau);

const DECLIN = 2;
const ESPACE = 3;
/** Ce que le moteur mesure fait de ses quatre valeurs ; null : ce dessin n'en vit pas. */
export function valeursVives(
  ecran: string,
  v: readonly number[],
  siens: readonly (Case | undefined)[],
  tranche: number,
  p: Projet,
  d: Direct,
  dites: Modulations | null,
): readonly number[] | null {
  if (ecran === 'iris')
    return v.map((x, i) => {
      const m = siens[i];
      return m ? borne(x + 100 * ecartMene(p, m.adresse, dites), 100) : x;
    });
  const rang = ecran === 'cathedrale' ? DECLIN : ecran === 'diapason' ? ESPACE : -1;
  return rang < 0 ? null : v.map((x, i) => (i === rang ? x * queue(d.niveaux[tranche] ?? 0) : x));
}

/** Le dessin qui sait écrire un autre nombre que celui qu'il montre (« ecrits ») : sans lui, le réglage semblerait bouger. */
const qui = new Map<string, Ecran>();
function ecrire(ecran: string): Ecran {
  const e = qui.get(ecran) ?? (ecran === 'cathedrale' ? laNef() : epure(ecran));
  qui.set(ecran, e);
  return e;
}
/** Récrit, le déclin perd le petit « s » que la nef pose après lui : le voici, à sa place et dans son gris. */
function laNef(): Ecran {
  const e = epure('cathedrale');
  return {
    FICHE: e.FICHE,
    dessiner(T, etat, t) {
      e.dessiner(T, etat, t);
      const s = (etat['ecrits'] as readonly (string | undefined)[] | undefined)?.[DECLIN];
      if (s === undefined) return;
      const x = 80 + (largeurFin(s, 4) - 5) / 2;
      petit(T, x + 2, 58, 'S', etat.actif < 0 ? 7 : etat.actif === DECLIN ? 15 : 3);
    },
  };
}
const enSecondes = (s: number): string => (s < 10 ? s.toFixed(1) : String(Math.round(s)));

/** Ce dessin, qui vit tant que la lecture tourne. « cases » : le groupe qu'il montre ; « joue », « dites » : maintenant. */
export function rendreVivant(d: Dessin, cases: readonly Case[], joue: boolean, dites: Modulations | null): Dessin {
  const { page } = d;
  if (!joue || !VIFS.has(page.ecran)) return d;
  const siens = [0, 1, 2, 3].map((i) =>
    cases.find((c) => c?.dessin.page.cle === page.cle && c.dessin.page.molette === i),
  );
  return {
    ...d,
    dessin: ecrire(page.ecran),
    page: {
      ...page,
      etat(p, direct) {
        const etat = page.etat(p, direct);
        const vives = valeursVives(page.ecran, etat.v, siens, page.tranche, p, direct, dites);
        if (vives === null) return etat;
        const deja = (etat as { ecrits?: readonly (string | undefined)[] }).ecrits ?? [];
        // Ce qu'on a changé garde son nombre ; un choix, son mot.
        const ecrits = etat.v.map(
          (x, i) =>
            deja[i] ??
            (vives[i] === x ? undefined : page.ecran === 'cathedrale' ? enSecondes(x) : String(Math.round(x))),
        );
        return { ...etat, v: vives, ecrits };
      },
    },
  };
}
const VIFS: ReadonlySet<string> = new Set(['iris', 'cathedrale', 'diapason']);
