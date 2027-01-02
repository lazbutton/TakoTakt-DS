// Le filtre : ce qu'il laisse passer, par-dessus ce qui en sort. Le spectre est celui d'avant les effets, puisque le filtre est
// avant eux. Une unité de haut vaut autant de décibels pour l'un que pour l'autre : leurs pentes se comparent. On tire la
// courbe : de côté ce qui l'ouvre (une coupure, une voyelle, une bouche), en hauteur la résonance.
import { deNorme, reglage } from '../../../../gen/registre';
import type { Projet } from '../../../../modele';
import { frequenceDe } from '../../../ecrans/son/filtre';
import { atelier } from '../../../etat/atelier.svelte';
import { VOIR as T } from '../../../textes/compose-voir';
import { bureau } from '../../etat.svelte';
import type { Contexte, Geste } from '../../page';
import { CIBLE } from '../../place';
import { nomme, remise, type Groupe, type Montre } from '../../panneaux/reglage/groupe';
import { BLANC, ETEINT, FAIBLE, grain, lib, rond, trait } from '../../traits';
import { AIGU, BAS, courbeDe, filtresDe, gainDesFiltres, GRAVE, hertzALaPlace, placeDuHertz, sonne, type DeuxFiltres } from '../courbe'; // prettier-ignore
import { groupeDe } from '../etapes';
import { montre, son } from '../etat.svelte';
import { placeMenee } from '../liens';
import { TITRE, titre } from './communs';
import { chemins } from './loi';
import { regarder } from './regarder.svelte';

const PIED = 11;
/** La course en hauteur, en dB : de +24 à −48 pour la courbe, de −6 à −78 pour le spectre. */
const [COURSE, AU_PLUS] = [72, 24] as const;
const REPERES = [[100, '100'], [1000, '1K'], [10000, '10K']] as const; // prettier-ignore

/** Les repères de fréquence et le sol ; rend la hauteur du sol. */
export function axe({ E }: Contexte, l: number, h: number): number {
  const sol = h - PIED;
  for (const [hz, dit] of REPERES) {
    const u = l * placeDuHertz(hz);
    trait(E, [[u, TITRE + 2], [u, sol]], 2, { gras: 0.5 }); // prettier-ignore
    lib(E, u, sol + 4, dit, { n: FAIBLE, z: 1.1, a: 'c' });
  }
  trait(E, [[0, sol], [l, sol]], ETEINT, { gras: 0.6 }); // prettier-ignore
  return sol;
}

// --- La courbe ------------------------------------------------------------------------------------------------

/** La dernière calculée : elle ne change qu'avec le son du bras, et l'écran se refait trente fois par seconde. */
let gardee: { readonly son: unknown; readonly l: number; readonly db: readonly number[] } | null = null;
function courbe(p: Projet, tranche: number, l: number): readonly number[] {
  const sien = p.pistes[tranche]?.son;
  if (gardee !== null && gardee.son === sien && gardee.l === l) return gardee.db;
  const lus = filtresDe(p, tranche);
  // Une crête fine, les dents d'un peigne : un point par unité et demie.
  const n = Math.round(l / 1.5);
  const db = Array.from({ length: n + 1 }, (_, i) => gainDesFiltres(lus, hertzALaPlace(i / n)));
  gardee = { son: sien, l, db };
  return db;
}

// --- Le tirer ---------------------------------------------------------------------------------------------------

/** Celui dont on prend la poignée : le plus proche de la souris, parmi ceux qui sont allumés ; sinon celui de la page. */
function lequel({ filtres }: DeuxFiltres, x: number, l: number, page: 1 | 2): 1 | 2 {
  const loin = (n: 1 | 2): number => {
    const f = filtres[n === 1 ? 0 : 1];
    return f.actif ? Math.abs(l * placeDuHertz(frequenceDe(f)) - x) : Infinity;
  };
  const [un, deux] = [loin(1), loin(2)];
  return un === deux ? page : un < deux ? 1 : 2;
}
const groupe = (tranche: number, n: 1 | 2): Groupe => groupeDe({ tranche, etape: 'filtre', page: n - 1, fut: 0 }, montre()); // prettier-ignore
/** Ce qui ouvre ce filtre, et sa résonance : les cases de la page FILTER, dont l'écriture allume un filtre éteint. */
function lesDeux(g: Groupe, p: Projet, n: 1 | 2): readonly [Montre, Montre] | null {
  const cases = g.lire(p);
  const ouvre = cases.find((m) => m !== null && /\.(coupure|voyelle|bouche)$/.test(m.adresse.id));
  const reso = cases.find((m) => m?.adresse.id === `filtre${n}.reso`);
  return ouvre && reso ? [ouvre, reso] : null;
}
let pris: { readonly n: 1 | 2; readonly g: Groupe; readonly tranche: number; readonly depart: readonly [Montre, Montre] } | null = null; // prettier-ignore

/** Sur la page FILTER, le prendre le choisit, et sa page vient. Ailleurs, rien d'autre ne change. */
function prendre(x: number, l: number, page: 1 | 2 | null): void {
  const { tranche } = son;
  const p = atelier.projet;
  const n = lequel(filtresDe(p, tranche), x, l, page ?? 1);
  const g = groupe(tranche, n);
  const depart = lesDeux(g, p, n);
  pris = depart === null ? null : { n, g, tranche, depart };
  if (depart === null || page === null) return;
  son.aller('filtre', n - 1);
  bureau.croix = depart[0].id;
}
const borne = (v: number): number => Math.min(Math.max(v, 0), 1);
function tirer(g: Geste, l: number, h: number): void {
  if (pris === null) return;
  const { depart, g: cases } = pris;
  const [dx, dy] = chemins(g.dx, g.dy, g.sens);
  // La poignée suit la souris : la course d'une coupure est en octaves, comme l'axe.
  const large = depart[0].adresse.id.endsWith('coupure') ? Math.log(AIGU / GRAVE) / Math.log(20000 / 20) : 1;
  const axes = [
    { m: depart[0], d: (dx / l) * large },
    { m: depart[1], d: -dy / h },
  ] as const;
  const bouge = axes.some(({ d }) => d !== 0);
  for (const { m, d } of axes) {
    const ici = nomme(cases, atelier.projet, m.id);
    // Revenu d'où il vient, un réglage rend tout ce que le geste a écrit pour lui, le filtre éteint compris : l'autre axe, s'il
    // bouge encore, en a besoin allumé.
    if (d === 0 && bouge && ici?.place === m.place) continue;
    const o = ici?.ecrire(borne(m.place + d), d === 0 && bouge ? undefined : m) ?? null;
    if (o !== null) atelier.faire(o, g.numero);
  }
}
/** Deux clics : les deux se reposent. */
function reposer(g: Geste, page: 1 | 2 | null): void {
  if (pris === null) return;
  const { depart, g: cases } = pris;
  // Sur sa page, comme le son l'avait quand on l'a pris.
  const sien = page === null ? cases : son.groupe;
  for (const { id } of depart) {
    const m = nomme(sien, atelier.projet, id);
    const o = m === null ? null : remise(sien, atelier.projet, m);
    if (o !== null) atelier.faire(o, g.numero);
  }
}

// --- La vue -----------------------------------------------------------------------------------------------------

/** « page » : celui que montre la page FILTER ; null : on n'y est pas. */
export function leFiltre(X: Contexte, l: number, h: number, page: 1 | 2 | null = null): void {
  const { E } = X;
  const { tranche, teinte } = son;
  regarder({ effets: tranche });
  regarder({ sondes: tranche });
  const p = montre();
  const lus = filtresDe(p, tranche);
  const ici = page ?? (lus.filtres[0].actif || !lus.filtres[1].actif ? 1 : 2);
  const cases = lesDeux(groupe(tranche, ici), p, ici);
  const eteint = !lus.filtres[ici === 1 ? 0 : 1].actif;
  const nom = lus.filtres[0].actif && lus.filtres[1].actif ? `${T.filtre} ${ici}` : T.filtre;
  titre(X, l, nom, eteint ? T.eteint : lu(cases?.[0] ?? null), eteint ? FAIBLE : BLANC);
  const haut = TITRE + 2;
  const sol = axe(X, l, h);
  const k = (sol - haut) / COURSE;
  const s = atelier.regards.spectreDesEffets(tranche);
  if (s !== null && sonne(s.avant)) {
    const points = courbeDe(s.avant, BAS, BAS + COURSE).map(([x, y]) => [x * l, sol - y * (sol - haut)] as const);
    trait(E, points, 10, { teinte, gras: 0.8 });
  }
  const aLaHauteur = (db: number): number => Math.min(Math.max(haut + (AU_PLUS - db) * k, haut), sol);
  const db = courbe(p, tranche, l);
  trait(E, db.map((v, i) => [(l * i) / (db.length - 1), aLaHauteur(v)] as const), eteint ? FAIBLE : BLANC, { gras: 0.9 }); // prettier-ignore
  lus.filtres.forEach((f, i) => {
    if (!f.actif) return;
    const hz = Math.min(Math.max(frequenceDe(f), GRAVE), AIGU);
    const [x, y] = [l * placeDuHertz(hz), aLaHauteur(gainDesFiltres(lus, hz))];
    E.vider(x - 2.4, y - 2.4, 4.8, 4.8);
    rond(E, x, y, 2.6, BLANC);
    const mene = X.joue ? ouElleEst(p, tranche, i === 0 ? 1 : 2) : null;
    if (mene !== null && mene >= GRAVE && mene <= AIGU) grain(E, l * placeDuHertz(mene), sol, BLANC, 1.7, teinte);
  });
  // Dans une petite vue, elle déborde sur son titre.
  const hc = Math.max(sol - haut, CIBLE / X.place.s);
  X.cible(0, sol - hc, l, hc, {
    nom: 'tirer le filtre',
    nue: true,
    curseur: 'move',
    molette: true,
    prendre: (g) => prendre(g.x, l, page),
    glisser: (_, __, g) => tirer(g, l, sol - haut),
    double: (g) => reposer(g, page),
    lacher: () => (pris = null),
  });
}
/** « 466 HZ », « 1.3 KHZ » ; d'une voyelle, son nom. */
function lu(m: Montre | null): string {
  if (m === null || !m.adresse.id.endsWith('coupure')) return m?.dit ?? '';
  return m.dit.endsWith('K') ? `${m.dit.slice(0, -1)} KHZ` : `${m.dit} HZ`;
}
/** Où un LFO ou le kick mènent la coupure en ce moment, en Hz ; null : rien de connu, ou une voyelle. */
function ouElleEst(p: Projet, tranche: number, n: 1 | 2): number | null {
  const dites = atelier.regards.modulations(tranche);
  if (dites === null) return null;
  const id = `filtre${n}.coupure` as const;
  const place = placeMenee(p, { tranche, rang: 0, id }, (source) => {
    const rang = /^lfo([1-4])$/.exec(source)?.[1];
    if (rang !== undefined) return dites.valeurs[Number(rang) - 1] ?? null;
    return source === 'suiveur' ? dites.suiveur : null;
  });
  return place === null ? null : deNorme(reglage(id), place);
}
