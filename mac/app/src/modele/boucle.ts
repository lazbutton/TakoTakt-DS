// Attraper ce qui vient de passer, et en faire une piste (S511). Le moteur garde les dernières mesures de ce que joue le
// morceau (moteur/src/live/filet.h) ; « attraper » les lui demande, il rend huit samples qui se suivent. Ici : ce qu'on en
// fait, en une opération, et ce qu'on peut en dire avant de le demander.
//
// La piste est un kit : un fût par sample, une frappe par fût, à sa place. Rien de plus n'y sonne : ses huit fûts s'arrêtent
// l'un l'autre (fut.groupe), pour qu'un tempo plus rapide coupe chaque tranche au lieu de les empiler.
import type { MsgAttrapee, MsgAttrapeeMesure, MsgAttrapeeSon } from '../gen/protocole';
import { NOMBRES, reglage, TRANCHE_MORCEAU, type IdReglage } from '../gen/registre';
import { appliquer, type Operation } from './operations';
import { aUnePiste, nomLibre, reglageDeScene, sorteDe, tranchePour } from './pistes';
import {
  BATTERIE,
  busDe,
  ETATS_MAX,
  PAS_VIDE,
  poidsDesEtats,
  poidsDesSamples,
  SON_VIDE,
  valeurParmi,
  versBase64,
  type Echantillon,
  type Pas,
  type Projet,
  futDuRang,
  pasDuRang,
} from './projet';
import { trancheEnSorte } from './sortes';
import { PAS_PAR_VARIATION, variationDeScene } from './variations';

/** Une boucle, telle que le moteur l'a rendue, entière. */
export interface Boucle {
  readonly mesures: number;
  /** La mesure du morceau où elle commence, celle que compte position.mesure. Un motif de deux mesures joue sa première aux
   * mesures paires. */
  readonly mesure: number;
  /** Le tempo auquel elle a été jouée : à un autre, ses tranches se coupent, ou laissent un silence entre elles. */
  readonly tempo: number;
  readonly frequence: number;
  readonly canaux: 1 | 2;
  /** Celui de chaque sample, qui lui rend son niveau, en dB. */
  readonly gain: number;
  /** Les octets de chacune de ses huit tranches, en base 64. */
  readonly tranches: readonly string[];
  /** Venue d'un fichier : son nom, et d'où il vient (Son.origine). Une boucle attrapée n'en a pas. */
  readonly fichier?: { readonly nom: string; readonly origine: string };
}
/** Pourquoi il n'y en a pas : rien ne joue ; trop tôt, il manque tant de noires ; un tempo sous 40. */
export interface PasDeBoucle {
  readonly pourquoi: 'arret' | 'tot' | 'lent';
  readonly manque: number;
}

/** Rassemble les messages d'une demande : prendre() rend null tant qu'il en manque. */
export class Rassemblee {
  private dite: MsgAttrapee | null = null;
  private mesure = 0;
  private readonly morceaux: Uint8Array[][] = Array.from({ length: NOMBRES.futs }, () => []);
  private recus = 0;

  constructor(private readonly jeton: number) {}

  prendre(m: MsgAttrapee | MsgAttrapeeMesure | MsgAttrapeeSon): Boucle | PasDeBoucle | null {
    if (m.jeton !== this.jeton) return null;
    if (m.type === 'attrapee') {
      if (m.suite !== 0)
        return { pourquoi: m.suite === 2 ? 'tot' : m.suite === 3 ? 'lent' : 'arret', manque: m.manque };
      this.dite = m;
      return null;
    }
    if (m.type === 'attrapee_mesure') {
      this.mesure = m.mesure;
      return null;
    }
    const d = this.dite;
    this.morceaux[m.tranche]?.push(m.octets);
    this.recus += m.octets.length;
    if (d === null || this.recus < 2 * d.canaux * d.trames.reduce((n, x) => n + x, 0)) return null;
    return {
      mesures: d.mesures,
      mesure: this.mesure,
      tempo: d.tempo,
      frequence: d.frequence,
      canaux: d.canaux === 1 ? 1 : 2,
      gain: Math.round(d.gain * 100) / 100,
      tranches: this.morceaux.map((l) => versBase64(boutABout(l))),
    };
  }
}
function boutABout(l: readonly Uint8Array[]): Uint8Array {
  const o = new Uint8Array(l.reduce((n, x) => n + x.length, 0));
  l.reduce((ou, x) => (o.set(x, ou), ou + x.length), 0);
  return o;
}

/** Au-delà, elle passe à 32 kHz : un mégaoctet et demi pour deux mesures, et de quoi sonner pareil pour quatre et huit. */
export const poidsPour = (mesures: number): number => 1.5e6 * Math.max(mesures / 2, 1);
/** Ce que pèsera une boucle dans le morceau, en base 64, au plus : stéréo, à 48 kHz, ou à 32 quand elle est longue. La même
 * règle que le moteur (POIDS, moteur/src/lien/boucle.h). */
export function poidsDUneBoucle(tempo: number, mesures = 2): number {
  const trame = (4 * 4) / 3;
  const secondes = (mesures * 4 * 60) / tempo;
  const couture = NOMBRES.futs * (trame * 48 + 4);
  return Math.ceil(secondes * (secondes * 48_000 * trame > poidsPour(mesures) ? 32_000 : 48_000) * trame + couture);
}

/** Le nom d'où viennent ses fûts (Fut.son.de). */
const BOUCLE = 'Loop';
/** Cette piste est-elle une boucle attrapée ? Huit fûts, qui en sont chacun une tranche. */
export const estUneBoucle = (p: Projet, tranche: number): boolean => {
  const futs = p.pistes[tranche]?.futs ?? [];
  return futs.length > 0 && futs.every((f) => f.echantillon !== undefined && f.son?.de === BOUCLE);
};
/** Ses mesures : 1, 2, 4 ou 8. */
export const mesuresDeLaBoucle = (p: Projet, tranche: number): number =>
  Math.round(valeurParmi(p.pistes[tranche]?.motif ?? {}, reglage('motif.longueur')) / PAS_PAR_VARIATION);

/** Où elle irait : une piste neuve, ou celle-là, qu'elle remplace (son son, ses effets, ses pas). */
export interface OuBoucle {
  readonly tranche?: number;
}
const trancheDe = (p: Projet, { tranche }: OuBoucle = {}): number | null => {
  if (tranche === undefined) return tranchePour(p, 'batterie');
  return aUnePiste(p, tranche) ? trancheEnSorte(p, tranche, 'batterie') : null;
};

/** Peut-on attraper maintenant ? null : oui. « pistes » : les huit sont prises ; « poids » : le morceau en porterait trop
 * (ETATS_MAX). « poids » : ce qu'elle pèse, ou pèsera (poidsDUneBoucle). */
export function pourquoiPasDeBoucle(p: Projet, poids: number, ou: OuBoucle = {}): 'pistes' | 'poids' | null {
  if (trancheDe(p, ou) === null) return 'pistes';
  // Ce qu'elle remplace s'en va avec ses samples ; ce qu'une garde retient reste.
  const q = appliquer(p, operation(p, null, 2, 0, ou)).projet;
  return poidsDesEtats(q) + poidsDesSamples(q) + poids > ETATS_MAX ? 'poids' : null;
}

/**
 * Cette boucle devient une piste : une opération, « attraper », qu'un seul « défaire » enlève. Une piste neuve, à la dernière
 * place ; ou celle qu'on dit, qui garde sa place, son nom, sa teinte et ce qu'elle était dans son type. Elle joue dans
 * toutes les scènes où sa piste jouait. Rien d'autre ne se tait : ce qu'elle porte joue encore à côté, tant qu'on ne le
 * coupe pas.
 */
export function attraper(p: Projet, b: Boucle, ou: OuBoucle = {}): Extract<Operation, { op: 'ensemble' }> {
  const samples = b.tranches.map((octets, f): Echantillon => ({
    nom: `${BOUCLE} ${f + 1}`,
    frequence: b.frequence,
    canaux: b.canaux,
    octets,
  }));
  return operation(p, samples, b.mesures, b.gain, ou, b.fichier);
}

/** Où elle a pris place : à lire dans le projet d'avant l'opération. */
export const trancheDeLaBoucle = trancheDe;

function operation(
  p: Projet,
  samples: readonly Echantillon[] | null,
  mesures: number,
  gain: number,
  ou: OuBoucle,
  fichier?: Boucle['fichier'],
): Extract<Operation, { op: 'ensemble' }> {
  const [de, tranche] = [ou.tranche, trancheDe(p, ou) ?? BATTERIE];
  const mener = (id: IdReglage, valeur: number | null, t = tranche, rang = 0): Operation => ({
    op: 'regler',
    adresse: { tranche: t, rang, id },
    valeur,
  });
  const arriver: Operation[] =
    de === undefined
      ? [{ op: 'ajouter_piste', sorte: 'batterie', nom: nomLibre(p, BOUCLE) }]
      : sorteDe(p, de) === 'batterie'
        ? []
        : [{ op: 'changer_sorte', tranche: de, sorte: 'batterie' }];
  const q = arriver.reduce((r, o) => appliquer(r, o).projet, p);
  const piste = q.pistes[tranche];
  const entre = (PAS_PAR_VARIATION * mesures) / NOMBRES.futs;
  const frappe: Pas = { reglages: { 'frappe.actif': 1, 'frappe.velocite': 127 }, verrous: {} };
  const frappes = Array.from({ length: NOMBRES.futs * NOMBRES.pas }, (_, i) =>
    pasDuRang(i) === futDuRang(i) * entre ? frappe : PAS_VIDE,
  );
  // Ce que les scènes disaient de cette piste : quelle variation, et, pour la batterie, lesquels de ses fûts.
  const [sien, variation] = [reglageDeScene(tranche), variationDeScene(tranche)];
  const scenes = q.morceau.scenes.flatMap((s, rang) =>
    Object.keys(s.reglages)
      .filter((id) => id === variation || (tranche === BATTERIE && id !== sien && id.startsWith('scene.fut')))
      .map((id) => mener(id as IdReglage, null, TRANCHE_MORCEAU, rang)),
  );
  return {
    op: 'ensemble',
    nom: 'attraper',
    operations: [
      ...arriver,
      // (Devenue un kit, elle n'a plus de synthé.)
      ...(busDe(q, tranche)?.effets ?? []).flatMap((e, emplacement): Operation[] =>
        e === null ? [] : [{ op: 'poser_effet', tranche, emplacement, effet: null }],
      ),
      { op: 'poser_son', tranche, son: { ...SON_VIDE, ...fichier } },
      ...(piste?.futs ?? []).map((f, fut): Operation => {
        const echantillon = samples?.[fut];
        const note = f.reglages['fut.note'];
        return {
          op: 'poser_fut',
          tranche,
          fut,
          reglages: {
            ...(note === undefined ? {} : { 'fut.note': note }),
            ...(echantillon === undefined ? {} : { 'fut_echantillon.actif': 1, 'fut_echantillon.gain': gain }),
            'fut.groupe': 1,
          },
          son: { nom: `${BOUCLE} ${fut + 1}`, sorte: 'sample', de: BOUCLE },
          echantillon: echantillon ?? null,
        };
      }),
      { op: 'poser_pas', tranche, rang: 0, pas: frappes },
      ...Object.keys(piste?.motif ?? {}).map((id) => mener(id as IdReglage, null)),
      mener('motif.longueur', PAS_PAR_VARIATION * mesures),
      ...Object.keys(piste?.tranche ?? {}).map((id) => mener(id as IdReglage, null)),
      ...scenes,
      mener('piste.cote', 1),
    ],
  };
}
