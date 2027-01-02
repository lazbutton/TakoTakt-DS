// Le grand dessin de COMPO : ce que joue la mesure où l'on écrit. Les oiseaux d'une mélodie et d'une basse, les tulipes des
// accords, la grenouille d'un arpège ; le réglage du pas qu'on tourne s'y allume. Ceux de l'iPhone (../../bras/pas/pas.ts),
// sur la mesure du dernier pas touché. On y clique un pas pour le choisir.
import { reglage, type IdReglage } from '../../../gen/registre';
import {
  PAS_PAR_VARIATION,
  PAS_VIDE,
  sorteDe,
  tenueDe,
  valeurParmi,
  type Projet,
  rangDeFrappe,
  PAS_PAR_MOITIE,
  pasEcrit,
  tourDe,
} from '../../../modele';
import { leRuban } from '../../bras/boucle/cases';
import { jouee, luA } from '../../bras/pas/jouee';
import { dessinDesTours } from '../../bras/pas/tours';
import { TULIPES, type Coup } from '../../bras/pas/tulipes';
import { enTranches } from '../../bras/pas/vue';
import { enHaut } from '../../bras/sound/haut';
import { dessinDUnPas, sansCadre } from '../../bras/sound/epure';
import { Partition } from '../../ecrans/pas/partition';
import { avecLaPiste, enMesure, enPhrase } from '../../ecrans/pas/phrase';
import { atelier } from '../../etat/atelier.svelte';
import { ouSuite, surLaSection } from '../../etat/suite.svelte';
import { pageDe, pageDUneFrappe, pageDUnPas } from '../../pupitre/pages';
import { quiJoueCeBras, type DessinDuHaut } from '../dessin';
import { bureau } from '../etat.svelte';
import { futs } from '../../etat/futs.svelte';
import { ecriture } from './etat.svelte';
import { auPas, ecrit, futJoue, pasDe, rangDe } from './loi';

/** À l'arrêt, et quand la lecture est ailleurs : la tête attend là, passé le dernier temps. */
const AILLEURS = 14;
/** La molette du dessin que porte chaque réglage du pas. */
const OISEAUX: Readonly<Record<string, number>> = { 'pas.degre': 1, 'pas.duree': 2, 'pas.velocite': 3 };
const NID: Readonly<Record<string, number>> = {
  'pas.chance': 0,
  'pas.roulement': 1,
  'pas.decalage': 2,
  'pas.glisse': 3,
};
const COUPS_DU_KIT: Readonly<Record<string, number>> = { 'frappe.velocite': 2, 'frappe.roulement': 3 };
const COUPS: Readonly<Record<string, number>> = { 'pas.velocite': 1, 'pas.duree': 2, 'pas.chance': 3 };

const RUBAN: Readonly<Record<string, number>> = { tranche: 0, 'fut_echantillon.sens': 2 };

export function leDessin(): DessinDuHaut | null {
  const p = atelier.projet;
  const tranche = atelier.piste;
  if (ecriture.sorte === null) return quiJoueCeBras(tranche);
  const { vue, case: c } = ecriture;
  // La case WHEN a son dessin, le même que sur l'iPhone.
  if (vue !== null && (bureau.croix === 'pas.condition' || bureau.croix === 'frappe.condition'))
    return enHaut(dessinDesTours({ tranche, rang: rangDe(vue, c), id: bureau.croix }, pasDe(ecrit(vue, c)), futJoue(vue, c))); // prettier-ignore
  if (ecriture.sorte === 'tranche') return leRubanDuPas(tranche);
  if (ecriture.sorte === 'kit') return leDessinDuKit(tranche);
  const k = ecriture.pas;
  const j = k % PAS_PAR_VARIATION;
  const lue = atelier.projet.pistes[tranche];
  const tour = lue === undefined ? PAS_PAR_MOITIE : tourDe(lue);
  const variation = Math.floor(pasEcrit(ecriture.depart(), k, tour) / PAS_PAR_VARIATION);
  /** Le morceau comme si ce bras ne jouait que cette mesure, et où passe la lecture dedans. */
  const mesure = (q: Projet): Projet => {
    const piste = q.pistes[tranche];
    return piste === undefined ? q : avecLaPiste(q, tranche, enMesure(piste, variation));
  };
  const tete = (pas: number): number | null => {
    const piste = atelier.projet.pistes[tranche];
    if (!atelier.joue || piste === undefined || jouee(tranche) !== ecriture.depart()) return null;
    const lu = luA(atelier.projet, tranche, piste, pas) - variation * PAS_PAR_VARIATION;
    return lu >= 0 && lu < PAS_PAR_VARIATION ? lu : null;
  };
  const croix = bureau.croix ?? '';
  const sorte = sorteDe(p, tranche);
  if (ecriture.sorte === 'accord' && sorte === 'arpege') {
    const page = pageDe(p, { tranche, rang: 0, id: 'motif.sens' });
    return page === null ? null : { ...surLaSection(page), molette: -1, sien: sansCadre(page.ecran) };
  }
  if (ecriture.sorte === 'accord' && sorte === 'accords')
    return {
      ecran: 'tulipes',
      molette: COUPS[croix] ?? -1,
      tranche,
      cle: `tulipes ${tranche}`,
      sien: TULIPES,
      etat(q, d) {
        const piste = mesure(q).pistes[tranche];
        const l = piste?.pas.slice(0, PAS_PAR_VARIATION) ?? [];
        const v = (x: (typeof l)[number], id: IdReglage): number => valeurParmi(x.reglages, reglage(id));
        const lui = l[j] ?? PAS_VIDE;
        const coups = l.flatMap((x, i): Coup[] =>
          v(x, 'pas.actif') === 0
            ? []
            : [{ p: i, f: v(x, 'pas.velocite') / 127, l: tenueDe(x.reglages), c: v(x, 'pas.chance') }],
        );
        const accord =
          piste === undefined ? '' : new Partition(q.morceau, piste, tranche, ouSuite()).accordA(d.pas * 6).nom;
        const dits = [j + 1, v(lui, 'pas.velocite'), tenueDe(lui.reglages), Math.round(v(lui, 'pas.chance'))];
        return { v: dits, coups, accord, tete: tete(d.pas) ?? -1 };
      },
    };
  const nid = NID[croix];
  const page = pageDUnPas(tranche, j, nid ?? OISEAUX[croix] ?? -1, nid === undefined ? 'oiseaux' : 'nid');
  return {
    ...page,
    cle: `${page.cle} ${variation}`,
    sien: dessinDUnPas(page.ecran),
    etat: (q, d) => enTranches(mesure(q), page, d),
    pas: (_, d) => tete(d.pas) ?? AILLEURS,
  };
}

/** Le ruban d'une boucle : la tranche du dernier pas touché entre deux coups de ciseaux, et ce qu'on en règle. */
function leRubanDuPas(tranche: number): DessinDuHaut {
  const v = ecriture.vue;
  const fut = v === null ? 0 : auPas(v, ecriture.case).fut;
  const { page, dessin } = leRuban(tranche, RUBAN[bureau.croix ?? ''] ?? -1, fut);
  return { ...page, cle: `ruban ${tranche} ${fut}`, ...(dessin === undefined ? {} : { sien: dessin }) };
}

/** Les vagues d'un kit, sur la mesure du dernier coup touché ; ENERGY et FILL EVERY y ont leur parapluie. */
function leDessinDuKit(tranche: number): DessinDuHaut | null {
  const croix = bureau.croix ?? '';
  for (const id of ['motif.energie', 'motif.relance'] as const) {
    if (croix !== id) continue;
    const page = pageDe(atelier.projet, { tranche, rang: 0, id });
    if (page !== null) return { ...page, sien: sansCadre(page.ecran) };
  }
  const { pas: k } = ecriture;
  const depart = ecriture.depart();
  const rang = rangDeFrappe(futs.choisi, k);
  // Le motif tourné : le pas k de la phrase y est au rang k, et l'on lit la mesure qui le porte.
  const page = pageDUneFrappe(tranche, rang, COUPS_DU_KIT[croix] ?? -1);
  const tourne = (q: Projet): Projet => {
    const piste = q.pistes[tranche];
    return piste === undefined ? q : avecLaPiste(q, tranche, enPhrase(piste, depart));
  };
  return {
    ...page,
    cle: `${page.cle} ${depart}`,
    sien: sansCadre(page.ecran),
    etat: (q, d) => page.etat(tourne(q), d),
  };
}

/** Le pas que touche ce point du dessin (en points de sa dalle) : sur les oiseaux et les tulipes. null : rien à y choisir. */
export function pasDuDessin(x: number): number | null {
  const sorte = sorteDe(atelier.projet, atelier.piste);
  if (
    ecriture.sorte === null ||
    ecriture.sorte === 'tranche' ||
    ecriture.sorte === 'kit' ||
    (ecriture.sorte === 'accord' && sorte !== 'accords')
  )
    return null;
  const [x0, l] = ecriture.sorte === 'accord' ? [8, 7.5] : [12, 7];
  const j = Math.min(Math.max(Math.round((x - x0) / l), 0), PAS_PAR_VARIATION - 1);
  return Math.floor(ecriture.pas / PAS_PAR_VARIATION) * PAS_PAR_VARIATION + j;
}
