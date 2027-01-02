// Les réglages du pas, sous la grille : VEL, LENGTH, CHANCE, WHEN, ROLL, NUDGE, et ce que son bras a en plus. Ils valent pour
// toutes les notes prises à la fois : un nombre avance chez chacune depuis sa valeur à elle, un choix devient le même
// partout. Les cases sont celles de l'iPhone (../../bras/sound/case.ts).
import { NOMBRES, reglage, type IdReglage, deNorme, versNorme } from '../../../gen/registre';
import { cranDe, CRANS, direLaTenue, sorteDe, tenueDe } from '../../../modele';
import { jaugeDesTours, motDeLaCondition } from '../../bras/pas/tours';
import { nouveauGeste } from '../../composants/gestes';
import { dessinerUneCase, HAUTEUR, LARGEUR } from '../../bras/sound/case';
import { sound } from '../../bras/sound/etat.svelte';
import { montrer, type Montre } from '../../bras/sound/montre';
import { atelier } from '../../etat/atelier.svelte';
import { surLaSection } from '../../etat/suite.svelte';
import { pageDUnPas } from '../../pupitre/pages';
import { PAS } from '../../textes/bras-pas';
import { KIT } from '../../textes/bureau-batterie';
import { GRILLE as T } from '../../textes/bureau-grille';
import { TAPER } from '../../textes/bureau-taper';
import { cesTranches, tranchesDe } from '../boucle/tranches';
import { bureau } from '../etat.svelte';
import type { Actes, Contexte, Geste } from '../page';
import { onTape, ouvrirLeChamp, ouvrirLeChampDe, poserLeChamp } from '../taper';
import { coupe, couleurDuBras, FAIBLE, lib, MOT } from '../traits';
import { poserUneLigne, RANG } from '../panneaux/reglage/ligne';
import { ecriture } from './etat.svelte';
import { nomDuFut } from './kit';
import {
  changerDeTranche,
  cranter,
  auPas,
  ecrit,
  futDe,
  futJoue,
  idsDe,
  joue,
  pasDe,
  lire,
  mettre,
  rangDe,
  regler,
  tenirCela,
  type Motif,
  type Vue,
} from './loi';

/** Une case de l'iPhone pose les gestes qu'on lui donne tels quels : ceux de la souris passent. */
type ActesDUneCase = NonNullable<Parameters<typeof dessinerUneCase>[7]>;

export const REGLAGES = 44;
/** Le chemin de la souris pour toute la course d'un nombre, et pour un choix de plus, en unités : ceux de l'iPhone. */
const [COURSE, CRAN] = [90, 14] as const;
/** LENGTH a soixante-treize crans, qu'on doit pouvoir viser : deux fois ce chemin. */
const [COURSE_DES_CRANS, BOUT] = [180, CRANS - 1] as const;

/** Un réglage du pas : où il se lit, ce qu'il écrit. « id » : le nom qu'il garde d'un pas à l'autre. */
interface Case {
  readonly id: string;
  readonly nom: string;
  readonly reglage: IdReglage;
  /** Un choix : combien il en a, lequel c'est, comment il se lit. */
  readonly choix?: {
    readonly n: number;
    readonly de: (v: Vue, k: number) => number;
    readonly dit: (i: number) => string;
  };
  /** LENGTH : elle va par crans, et non le long du registre. */
  readonly crans?: { readonly de: (v: Vue, k: number) => number; readonly dit: (v: Vue, k: number) => string };
  /** Mène les notes prises de « d » (un nombre, ou des crans) ou à « d » (un choix). */
  readonly mener: (v: Vue, ks: readonly number[], d: number) => Motif;
}

/** « roule » : l'un des pas qu'on règle a des répétitions. « serre » : ils sont huit, les mots longs n'y tiennent plus. */
function casesDe(v: Vue, roule: boolean, serre: boolean): readonly Case[] {
  const ids = idsDe(v.sorte);
  const c = PAS.cases;
  const nombre = (id: IdReglage, nom: string): Case => ({
    id,
    nom,
    reglage: id,
    mener: (x, ks, d) => regler(x, ks, id, d),
  });
  const choix = (id: IdReglage, nom: string, min: number, n: number, dit: (i: number) => string): Case => ({
    id,
    nom,
    reglage: id,
    choix: { n, de: (x, k) => lire(auPas(x, k).p, id) - min, dit },
    mener: (x, ks, i) => mettre(x, ks, id, i + min),
  });
  const tenue = (x: Vue, k: number): number => tenueDe(auPas(x, k).p.reglages);
  const duree: Case = {
    ...nombre('pas.duree', c.duree),
    crans: { de: (x, k) => cranDe(tenue(x, k)), dit: (x, k) => direLaTenue(tenue(x, k)) },
    mener: cranter,
  };
  const tranche: Case = {
    id: 'tranche',
    nom: T.tranche,
    reglage: ids.actif,
    choix: { n: NOMBRES.futs, de: (x, k) => auPas(x, k).fut, dit: (i) => String(i + 1) },
    mener: (x, ks, i) => changerDeTranche(x, ks, i),
  };
  return [
    nombre(ids.velocite, c.velocite),
    ...(v.sorte === 'tranche' ? [tranche] : v.sorte === 'kit' ? [] : [duree]),
    nombre(ids.chance, c.chance),
    choix(ids.condition, c.condition, 0, reglage(ids.condition).choix?.length ?? 1, motDeLaCondition),
    choix(ids.roulement, c.roulement, 1, 4, (i) => PAS.fois(i + 1)),
    nombre(ids.decalage, c.decalage),
    ...(v.sorte === 'degre'
      ? [choix('pas.degre', c.note, 0, 6, (i) => (serre && i === 0 ? T.tonique : (PAS.degres[i] ?? '')))]
      : []),
    ...(sorteDe(atelier.projet, v.tranche) === 'basse' || v.sorte === 'note'
      ? [choix('pas.glisse', c.glisse, 0, 2, (i) => (i === 0 ? 'OFF' : 'ON'))]
      : []),
    // Au bout, pour que rien ne bouge : ses répétitions montent ou descendent, et il faut qu'il y en ait.
    ...(roule ? [nombre(v.sorte === 'kit' || v.sorte === 'tranche' ? 'frappe.elan' : 'pas.elan', T.elan)] : []),
  ];
}
/** Les pas qu'on règle : ceux qu'on a pris, sinon le dernier touché s'il joue. */
function vises(v: Vue): readonly number[] {
  const prises = ecriture.prisesDans(v);
  if (prises.length > 0) return prises;
  const ici = ecriture.case;
  return joue(v, auPas(v, ici)) ? [ici] : [];
}

/** Le geste en cours : le motif d'où il est parti, et la place du réglage alors. */
let mene: { readonly numero: number; readonly v: Vue; readonly ks: readonly number[]; readonly de: number } | null =
  null;

export function reglages(X: Contexte, l: number, h: number): void {
  const v = ecriture.vue;
  if (v === null) return;
  const ks = vises(v);
  const k = ks[0] ?? ecriture.case;
  const roule = ks.some((x) => lire(auPas(v, x).p, idsDe(v.sorte).roulement) > 1);
  const cases = casesDe(v, roule, roule && v.sorte === 'degre');
  const w = Math.min(LARGEUR, l / (cases.length + (v.sorte === 'tranche' ? 2 : 0)));
  // Une case de l'iPhone se touche sur toute sa largeur ; serrées, chacune a la sienne, pour ses mots comme pour son cadre.
  const serres = Object.create(X, { cible: { value: ((x, y, _, k2, a) => X.cible(x, y, w, k2, a)) as Contexte['cible'] } }) as Contexte; // prettier-ignore
  for (const [i, c] of cases.entries()) {
    const m = laMontre(v, k, c, ks.length === 0);
    const tape = onTape(c.id);
    const vue = tape ? { ...m, dit: '', jauge: () => undefined } : m;
    dessinerUneCase(serres, i * w - 4, 0, h, vue, sound.lieu, couleurDuBras(bureau.place), gestes(v, k, c) as ActesDUneCase, w); // prettier-ignore
    if (tape) poserLeChamp(X.E, i * w - 4, (h - HAUTEUR) / 2, w);
  }
  if (v.sorte === 'tranche') {
    // La hauteur et le sens sont à la tranche que joue le pas.
    const g = cesTranches(v.tranche, tranchesDe(ks));
    for (const [i, m] of g.lire(atelier.projet).entries())
      if (m !== null) poserUneLigne(X, (cases.length + i) * w - 4, (h - RANG) / 2, m, g, { l: w, teinte: couleurDuBras(bureau.place) }); // prettier-ignore
  }
  if (v.sorte !== 'kit') return;
  // Sur un kit, une rangée de plus au-dessus règle tous les fûts : celle-ci dit de quel coup elle est.
  const dit = ks.length > 1 ? T.coups(ks.length) : KIT.unCoup(nomDuFut(atelier.projet.pistes[v.tranche], futDe(k)), pasDe(k) + 1); // prettier-ignore
  lib(X.E, l, h / 2 - 3, coupe(dit, l - cases.length * w, 1.25), { a: 'd', n: ks.length === 0 ? FAIBLE : MOT, z: 1.25 }); // prettier-ignore
}

function laMontre(v: Vue, k: number, c: Case, vain: boolean): Montre {
  const m = montrer(atelier.essai ?? atelier.projet, { tranche: v.tranche, rang: rangDe(v, k), id: c.reglage }, {
    nom: c.nom,
    vain,
    dessin: { page: surLaSection(pageDUnPas(v.tranche, 0, -1)) },
  }); // prettier-ignore
  if (c.crans !== undefined) return { ...m, id: c.id, place: c.crans.de(v, k) / BOUT, dit: c.crans.dit(v, k) };
  if (c.choix === undefined) return { ...m, id: c.id };
  const place = c.choix.de(v, k);
  const choisi = { ...m, id: c.id, choix: c.choix.n, place, centre: 0, dit: c.choix.dit(place) };
  if (c.reglage !== idsDe(v.sorte).condition) return choisi;
  return { ...choisi, jauge: jaugeDesTours(place, v.tranche, pasDe(ecrit(v, k)), futJoue(v, k)) };
}

/** Une valeur tapée est la même pour toutes les notes prises. Le temps de la taper, le morceau a pu passer à une autre section :
 * elle va aux notes où l'on a ouvert le champ. */
function taper(v: Vue, k: number, c: Case): void {
  const ks = vises(v);
  const ecrire = (f: (u: Vue, ks: readonly number[]) => Motif): void => {
    const ici = ecriture.relire(v);
    if (ici !== null) ecriture.ecrire(ici, f(ici, ks), nouveauGeste());
  };
  if (c.crans === undefined) return ouvrirLeChampDe(c.id, c.reglage, lire(auPas(v, k).p, c.reglage), (n) => ecrire((u, ks) => mettre(u, ks, c.reglage, n))); // prettier-ignore
  const { max, unite } = reglage('pas.duree');
  ouvrirLeChamp(c.id, { texte: c.crans.dit(v, k), unite, bornes: TAPER.bornes('0.1', String(max)) }, (texte) => {
    const t = Number.parseFloat(texte.replace(',', '.'));
    if (Number.isFinite(t) && t > 0) ecrire((u, ks) => tenirCela(u, ks, t));
  });
}
function gestes(v: Vue, k: number, c: Case): Actes {
  const r = reglage(c.reglage);
  const place =
    c.choix?.de(v, k) ??
    (c.crans === undefined ? versNorme(r, lire(auPas(v, k).p, c.reglage)) : c.crans.de(v, k) / BOUT);
  const course = c.crans === undefined ? COURSE : COURSE_DES_CRANS;
  const aller = (u: Vue, ks: readonly number[], numero: number, vers: number, de: number): void => {
    // Un nombre avance d'autant chez chacune ; un choix devient le même partout.
    const d =
      c.crans !== undefined
        ? Math.round((vers - de) * BOUT)
        : c.choix === undefined
          ? Math.round(deNorme(r, vers)) - Math.round(deNorme(r, de))
          : vers;
    ecriture.ecrire(u, c.mener(u, ks, d), numero);
  };
  return {
    nom: `réglage ${c.id}`,
    curseur: 'ns-resize',
    valeur: () => place,
    faire(g) {
      if (bureau.croix !== c.id) bureau.croix = c.id;
      // Un choix déjà pris : le suivant.
      else if (c.choix !== undefined) aller(v, vises(v), g.numero, (place + 1) % c.choix.n, place);
    },
    glisser(d, de, g) {
      if (bureau.croix !== c.id) bureau.croix = c.id;
      if (mene?.numero !== g.numero) {
        const ici = ecriture.relire(v) ?? v;
        mene = { numero: g.numero, v: ici, ks: vises(ici), de };
      }
      const vers =
        c.choix === undefined
          ? Math.min(Math.max(mene.de + d / course, 0), 1)
          : Math.min(Math.max(Math.round(mene.de + d / CRAN), 0), c.choix.n - 1);
      aller(mene.v, mene.ks, g.numero, vers, mene.de);
    },
    ...(c.choix === undefined && bureau.croix === c.id ? { taper: () => taper(v, k, c) } : {}),
    // Remettre un nombre : la valeur du registre chez toutes. Un choix avance à chaque clic, vif ou non.
    ...(c.choix === undefined
      ? {
          double: (g: Geste) => {
            const ici = ecriture.relire(v) ?? v;
            const ks = vises(ici);
            const motif = mettre(ici, ks, c.reglage, r.defaut);
            // Les deux réglages que dit LENGTH : un pas entier.
            ecriture.ecrire(
              ici,
              c.crans === undefined ? motif : mettre({ ...ici, motif }, ks, 'pas.part', 100),
              g.numero,
            );
          },
        }
      : {}),
    molette: true,
  };
}
