// Les cases d'un instrument, groupe par groupe : MAIN (ses huit molettes), OSC, FILTER, ENV. Les LFO sont dans
// mouvement.ts, les effets dans chaine.ts. Chaque case dit son dessin ; huit cases, deux rangées de quatre.
import { reglage, type IdReglage } from '../../../gen/registre';
import {
  joueUneMachine,
  lesHuit,
  macroVide,
  ouvertureDe,
  valeurDe,
  type Adresse,
  type Operation,
  type Ouverture,
  type Projet,
} from '../../../modele';
import { auMilieu, type RangDesHuit } from '../../../modele/futs/huit';
import { dessiner as leBoulier, FICHE as BOULIER, type Etat as DuBoulier } from '../../etabli/ecrans/boulier';
import type { Ecran } from '../../pupitre/ecrans/tous.js';
import { pageDuBoulier, type Page } from '../../pupitre/pages';
import { SOUND as T } from '../../textes/bras-sound';
import { epure } from './epure';
import {
  avecEnPlus,
  dessinDe,
  dire,
  ensemble,
  marionnette,
  montrer,
  nomDuReglage,
  motDuChoix,
  regler,
  remettre,
  type Dessin,
  type Montre,
} from './montre';
import { casesDuMod } from './mouvement';

export type Case = Montre | null;

const lire = (p: Projet, tranche: number, id: IdReglage, rang = 0): number => valeurDe(p, { tranche, rang, id });
const EPURES: Readonly<Record<string, Ecran>> = { iris: epure('iris'), diapason: epure('diapason') };
/** L'iris, le diapason, sans le nom du son ni celui de la piste ; ils la suivent toujours : chaque note les fait bouger. */
const epurer = (d: Dessin): Dessin => {
  const dessin = EPURES[d.page.ecran];
  return dessin === undefined ? d : { ...avecEnPlus(d, (q) => ({ nom: '', noms: d.page.noms?.(q) ?? [] })), dessin };
};

// --- MAIN ---------------------------------------------------------------------------------------------

/** Les huit molettes de la piste, les mêmes que sur le Mac et sous les doigts d'un contrôleur. */
export function lesHuitCases(p: Projet, tranche: number, kit: boolean): readonly Case[] {
  const son = p.pistes[tranche]?.son;
  return lesHuit(kit).map((nom, rang) => {
    const adresse: Adresse = { tranche, rang, id: 'macro.valeur' };
    const deuxCotes = kit && auMilieu(rang as RangDesHuit);
    const m = montrer(p, adresse, {
      // Un son d'avant, ou réassigné sur le Mac, a les siens.
      nom: (son?.macros[rang]?.nom ?? '') || nom,
      // Vers une machine, elle envoie son contrôle, qu'elle mène quelque chose ici ou non.
      vain: son === undefined || (macroVide(son, rang) && !joueUneMachine(p, tranche)),
      dessin: epurer(dessinDe(p, adresse)),
    });
    const v = lire(p, tranche, 'macro.valeur', rang);
    const accord = Math.round(((v - 50) * 24) / 50);
    return {
      ...m,
      centre: deuxCotes ? 0.5 : 0,
      dit: kit && rang === 0 ? `${accord > 0 ? '+' : ''}${accord}` : String(Math.round(v)),
    };
  });
}

// --- OSC ----------------------------------------------------------------------------------------------

/** L'onde « Table », la torsion éteinte, le mélange en FM : ce qui décide de ce qui s'entend. */
const TABLE = reglage('osc1.onde').choix.indexOf('Table');
const SANS_TORSION = 0;
const FM = reglage('melange.mode').choix.indexOf('FM');

const BOULIER_ECRAN: Ecran = {
  FICHE: BOULIER,
  dessiner: (toile, etat) => leBoulier(toile, etat as unknown as DuBoulier),
};
const leBoulierSur = (tranche: number, osc: number, molette: number): Dessin => ({
  page: { ...pageDuBoulier(tranche, osc), molette },
  dessin: BOULIER_ECRAN,
});

/** Un oscillateur, de 1 à 3 : son onde et sa hauteur ; son unisson, et sa table ou sa torsion selon l'onde. */
export function casesDeLOsc(p: Projet, tranche: number, n: 1 | 2 | 3): readonly Case[] {
  const a = (id: IdReglage): Adresse => ({ tranche, rang: 0, id });
  const table = lire(p, tranche, `osc${n}.onde`) === TABLE;
  return [
    montrer(p, a(`osc${n}.onde`)),
    montrer(p, a(`osc${n}.demi_tons`), { dessin: leBoulierSur(tranche, n - 1, 0) }),
    montrer(p, a(`osc${n}.fin`), { dessin: leBoulierSur(tranche, n - 1, 1) }),
    niveauDeLOsc(p, tranche, n),
    montrer(p, a(`osc${n}.unisson`)),
    montrer(p, a(`osc${n}.ecart`), { vain: lire(p, tranche, `osc${n}.unisson`) <= 1 }),
    ...(table
      ? [montrer(p, a(`osc${n}.table`)), montrer(p, a(`osc${n}.position`))]
      : [
          montrer(p, a(`osc${n}.torsion`)),
          montrer(p, a(`osc${n}.quantite`), { vain: lire(p, tranche, `osc${n}.torsion`) === SANS_TORSION }),
        ]),
  ];
}
/** Son niveau : zéro s'il est éteint ; le monter l'allume, du même geste. */
export function niveauDeLOsc(p: Projet, tranche: number, n: 1 | 2 | 3): Montre {
  const adresse: Adresse = { tranche, rang: 0, id: `melange.osc${n}` };
  const actif: Adresse = { tranche, rang: 0, id: `osc${n}.actif` };
  const allume = valeurDe(p, actif) === 1;
  const m = montrer(p, adresse, {
    dessin: leBoulierSur(tranche, n - 1, 2),
    avec: { id: actif.id, vaut: 1, quand: (v) => v > 0 },
  });
  return {
    ...m,
    ...(allume ? {} : { place: 0, dit: dire(reglage(adresse.id), 0) }),
    ecrire: (place, depart) =>
      place === depart?.place ? remettre(p, depart.projet, [actif, adresse]) : m.ecrire(place),
  };
}
/** Ce que les trois ont en commun, et la voix : le sub, comment ils se mêlent, le bruit ; le jeu, la glisse, la main. */
export function casesDeLaVoix(p: Projet, tranche: number): readonly Case[] {
  const a = (id: IdReglage): Adresse => ({ tranche, rang: 0, id });
  const fm = marionnette(
    tranche,
    'fm',
    2,
    (q) => ({ source: 1, but: 1, quantite: Math.round(lire(q, tranche, 'melange.fm')) }),
    () => [T.sources.fm, T.hauteur],
  );
  return [
    montrer(p, a('melange.sub')),
    montrer(p, a('melange.mode'), { dessin: leBoulierSur(tranche, 0, 3) }),
    montrer(p, a('melange.fm'), { dessin: fm, vain: lire(p, tranche, 'melange.mode') !== FM }),
    montrer(p, a('melange.bruit'), { dessin: lIris(p, tranche, 1, 3) }),
    montrer(p, a('melange.jeu')),
    montrer(p, a('melange.glisse')),
    montrer(p, a('ampli.velocite')),
    montrer(p, a('ampli.molette')),
  ];
}

// --- FILTER -------------------------------------------------------------------------------------------

const COUPURE = 0;
const typeDe = (p: Projet, tranche: number, n: 1 | 2): string =>
  lire(p, tranche, `filtre${n}.actif`) === 0
    ? T.eteint
    : motDuChoix(reglage(`filtre${n}.type`).choix[lire(p, tranche, `filtre${n}.type`)] ?? '');
/** Ce qui ouvre ce filtre-là : sa coupure ; la voyelle d'un Formant, la bouche d'un AOU, qui n'en ont pas. */
const ouverture = (p: Projet, tranche: number, n: 1 | 2): Ouverture => ouvertureDe(lire(p, tranche, `filtre${n}.type`));
/** L'iris d'un filtre, son type à la place du nom du son, sa coupure en hertz. Celui d'un filtre qui parle s'ouvre comme
 * une bouche : fermé sur OU, grand ouvert sur A. */
function lIris(p: Projet, tranche: number, n: 1 | 2, molette: number): Dessin {
  const ici = (q: Projet) => `filtre${n}.${ouverture(q, tranche, n)}` as const;
  const ecrits = (q: Projet): readonly string[] => [dire(reglage(ici(q)), lire(q, tranche, ici(q)))];
  const nu = epurer(dessinDe(p, { tranche, rang: 0, id: `filtre${n}.coupure` }));
  const etat: Page['etat'] = (q, direct) => {
    const e = nu.page.etat(q, direct);
    const o = ouverture(q, tranche, n);
    const x = lire(q, tranche, ici(q));
    const v = o === 'coupure' ? e.v : [o === 'bouche' ? x : 100 - x, ...e.v.slice(1)];
    // Son mot suit : CUTOFF, VOWEL ou MOUTH.
    const noms = [nomDuReglage(reglage(ici(q))).toUpperCase()];
    return { ...e, v, nom: typeDe(q, tranche, n), noms, ecrits: ecrits(q) };
  };
  return { ...nu, page: { ...nu.page, etat, molette, cle: `iris ${tranche} filtre${n}` }, ecrits };
}

/** Un filtre, 1 ou 2. Ce qui mène sa coupure (son enveloppe, la hauteur, la force) se voit sur la marionnette. */
export function casesDuFiltre(p: Projet, tranche: number, n: 1 | 2): readonly Case[] {
  const a = (nom: string): Adresse => ({ tranche, rang: 0, id: `filtre${n}.${nom}` as IdReglage });
  // Régler un filtre éteint l'allume.
  const avec = { id: `filtre${n}.actif`, vaut: 1 } as const;
  const mene = (nom: 'env' | 'suivi' | 'velocite', source: number): Dessin =>
    marionnette(
      tranche,
      `filtre${n} ${nom}`,
      2,
      (q) => ({ source, but: COUPURE, quantite: Math.round(lire(q, tranche, `filtre${n}.${nom}`)) }),
      () => [T.sources[nom], T.coupure],
    );
  return [
    type(p, tranche, n),
    montrer(p, a(ouverture(p, tranche, n)), { avec, dessin: lIris(p, tranche, n, 0) }),
    montrer(p, a('reso'), { avec, dessin: lIris(p, tranche, n, 1) }),
    montrer(p, a('env'), { avec, dessin: mene('env', 2) }),
    montrer(p, a('suivi'), { avec, dessin: mene('suivi', 5) }),
    montrer(p, a('velocite'), { avec, dessin: mene('velocite', 4) }),
    montrer(p, a('saturation'), { avec, dessin: lIris(p, tranche, n, 2) }),
    montrer(p, { tranche, rang: 0, id: 'melange.bruit' }, { dessin: lIris(p, tranche, n, 3) }),
  ];
}
/** Ce qui menait l'ouverture d'un filtre mène, quand son type change, ce qui l'ouvre maintenant : un LFO, une molette ne
 * se taisent pas parce qu'on a choisi AOU. « depuis » : le projet d'où part le geste. */
function garderLesFils(p: Projet, depuis: Projet, tranche: number, n: 1 | 2, type: number): readonly Operation[] {
  const [de, vers] = [`filtre${n}.${ouverture(depuis, tranche, n)}`, `filtre${n}.${ouvertureDe(type)}`];
  const ici = p.pistes[tranche]?.son.fils ?? [];
  return (depuis.pistes[tranche]?.son.fils ?? []).flatMap((fil, rang): readonly Operation[] => {
    if (fil?.cible !== de) return [];
    // Ses bornes étaient à l'autre réglage.
    const reglages = Object.fromEntries(
      Object.entries(fil.reglages).filter(([id]) => !/^fil\.(min|max)imum$/.test(id)),
    );
    const la = vers === de ? fil : { ...fil, cible: vers, reglages };
    return ici[rang]?.cible === la.cible ? [] : [{ op: 'poser_fil', tranche, rang, fil: la }];
  });
}
/** Éteint, puis ses types. */
function type(p: Projet, tranche: number, n: 1 | 2): Montre {
  const adresse: Adresse = { tranche, rang: 0, id: `filtre${n}.type` };
  const actif: Adresse = { tranche, rang: 0, id: `filtre${n}.actif` };
  const allume = valeurDe(p, actif) === 1;
  const m = montrer(p, adresse, { dessin: lIris(p, tranche, n, -1) });
  return {
    ...m,
    choix: (m.choix ?? 0) + 1,
    place: allume ? m.place + 1 : 0,
    dit: typeDe(p, tranche, n),
    ecrire(place, depart) {
      const depuis = depart?.projet ?? p;
      const revenir = place === depart?.place;
      const la = revenir ? valeurDe(depuis, actif) : place > 0 ? 1 : 0;
      // Éteint, un filtre garde son type et ce qui le mène.
      const vers = revenir ? valeurDe(depuis, adresse) : la === 0 ? m.place : place - 1;
      return ensemble([
        ...(valeurDe(p, actif) === la ? [] : [regler(actif, la)]),
        ...(vers === m.place ? [] : [regler(adresse, vers)]),
        ...(revenir || la === 1 ? garderLesFils(p, depuis, tranche, n, vers) : []),
      ]);
    },
  };
}

// --- ENV ----------------------------------------------------------------------------------------------

const TEMPS = ['attaque', 'declin', 'maintien', 'relache'] as const;
const enveloppe = (p: Projet, tranche: number, module: string, noms?: readonly string[]): readonly Case[] =>
  TEMPS.map((nom, i) =>
    montrer(p, { tranche, rang: 0, id: `${module}.${nom}` as IdReglage }, { ...(noms?.[i] ? { nom: noms[i] } : {}) }),
  );
/** Le volume et le filtre l'un sous l'autre ; puis MOD, et ce qu'elle mène. */
export const casesDeLEnveloppe = (p: Projet, tranche: number, quel: number): readonly Case[] =>
  quel === 0
    ? [...enveloppe(p, tranche, 'env_ampli'), ...enveloppe(p, tranche, 'env_filtre', T.duFiltre)]
    : [...enveloppe(p, tranche, 'env_mod'), ...casesDuMod(p, tranche), null, null];
