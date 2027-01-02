// REC : ce qu'on joue s'écrit au pas le plus proche, ce qu'on tourne s'écrit pas après pas, dans la variation qui joue.
//
//   rec.allume          REC est enfoncé ; à l'arrêt, il attend ▶
//   rec.ouverte         une prise est en cours
//   rec.basculer()      l'allume, l'éteint
//   rec.fermer()        l'éteint : la lecture arrêtée, un appel, l'app passée derrière. La prise reste.
//
// UNE PRISE est une seule annulation, de l'allumage à l'extinction (atelier.ouvrirUnePrise).
//
// LES NOTES. Le moteur dit où en était ce qu'on entendait quand il a reçu la note (note_jouee) : le retard de la sortie n'y
// compte pas. On en ôte le temps qu'elle a passé dans la page depuis le toucher. Un pas arrondi vers l'avant n'est pas
// encore joué : l'écrire tout de suite le ferait entendre une seconde fois, juste après le doigt. Il attend donc d'être
// passé (« sansRetour »).
//
// LES RÉGLAGES. Pendant qu'on tourne, le son de la piste change pour de bon : c'est ce qu'on entend. À chaque pas que
// passe la lecture, ce pas prend la valeur du moment, en verrou. Le doigt levé, le son revient où il était, et ce qu'on a
// fait est dans les pas. Les trois pas à venir perdent leur ancien verrou tant qu'on tourne, sinon c'est lui qu'on
// entendrait ; ceux qu'on n'a pas atteints le retrouvent.
import { reglage } from '../../../gen/registre';
import type { MsgNoteJouee } from '../../../gen/protocole';
import {
  ecrireCible,
  ErreurOperation,
  sorteDe,
  TRANCHES_DE_PISTE,
  valeurDe,
  type Adresse,
  type Operation,
  type PlaceDeSuite,
} from '../../../modele';
import type { MessageDuMoteur } from '../../../pont/api';
import { metronome } from '../../etat/metronome.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { ouSuiteA } from '../../etat/suite.svelte';
import { annoncer } from '../../etabli/annonces/annoncer';
import { ecran } from '../ecran.svelte';
import { bras } from '../etat.svelte';
import { jouee } from '../pas/jouee';
import {
  DOUBLE,
  duree,
  ecartAuPas,
  ecrireLaNote,
  lePlusProche,
  partitionDe,
  rangDe,
  sansRetour,
  tientUnVerrou,
  verrouDe,
  type NoteAEcrire,
} from './lois';

const PAS_PAR_MESURE = 16;
const AUCUNE = 255;
/** Combien de pas d'avance un vieux verrou s'efface devant celui qu'on tourne. */
const DEVANT = 3;
/** Au-delà, l'heure d'un toucher n'est pas celle de cette note. En millisecondes. */
const TROP_VIEUX = 250;

interface NotePrise {
  /** Où on l'a jouée, en doubles croches. */
  readonly debut: number;
  readonly note: Omit<NoteAEcrire, 'duree'>;
  readonly kit: boolean;
  duree: number;
  /** Écrite au morceau : sa durée s'y corrige quand on la lâche. */
  ecrite: boolean;
}
interface Tourne {
  readonly adresse: Adresse;
  readonly cible: string;
  /** Le fût dont la frappe porte le verrou ; null : le pas d'un instrument. */
  readonly fut: number | null;
  /** Ce que valait le son avant le geste. */
  readonly base: number;
  geste: number;
  /** Le dernier pas de la piste qu'on a vu passer. */
  k: number;
  aEcrit: boolean;
  /** Les verrous qu'on a ôtés devant soi. */
  otes: readonly { readonly pas: number; readonly valeur: number }[];
}

class Rec {
  allume = $state(false);
  ouverte = $state(false);

  private fin: (() => void) | null = null;
  /** Où en est ce qu'on entend, en doubles croches. */
  private pas = 0;
  private tempo = 120;
  private attente: NotePrise[] = [];
  private tenues: NotePrise[] = [];
  private tournes: Tourne[] = [];
  /** Par tranche, les variations qui ont joué depuis le début de la prise : à partir de quelle mesure. */
  private variations: Record<number, { readonly mesure: number; readonly v: number }[]> = {};
  /** L'opération qu'on fait vient d'ici. */
  private soi = false;
  private heureDuToucher = 0;
  private retards: { readonly cle: string; readonly ms: number }[] = [];

  // --- L'allumer, l'éteindre ---------------------------------------------------------------------------

  basculer(): void {
    if (this.allume) return this.fermer();
    this.allume = true;
    if (atelier.joue) this.ouvrir();
  }
  fermer(): void {
    this.allume = false;
    if (!this.ouverte) return;
    // Ce qui attendait son tour s'écrit : plus rien ne le rejouera.
    for (const t of this.tournes) this.finirDeTourner(t);
    this.tournes = [];
    for (const n of this.tenues) this.lacher(n, this.pas);
    this.tenues = [];
    this.ecrireCeQuiAttend(true);
    this.ouverte = false;
    atelier.prises.auJouer = null;
    this.fin?.();
    this.fin = null;
  }
  private ouvrir(): void {
    if (this.ouverte || atelier.ecoute !== null) return;
    this.ouverte = true;
    this.oublier();
    this.variations = {};
    for (const t of atelier.places) this.variations[t] = [{ mesure: 0, v: jouee(t) }];
    this.fin = atelier.ouvrirUnePrise({
      avantDeFaire: (o, geste) => this.voir(o, geste),
      defaite: () => this.oublier(),
    });
    atelier.prises.auJouer = this.noter;
    void annoncer('pieuvre-enregistre', { piste: Math.max(bras.place - 1, 0), mesures: 0 }, 1.2);
  }
  private oublier(): void {
    this.attente = [];
    this.tenues = [];
    this.tournes = [];
    this.retards = [];
  }

  /** Suit le moteur tant que la page est là ; rend de quoi arrêter. */
  suivre(): () => void {
    const fin = magasin.entendre(this.entendre);
    return () => {
      this.fermer();
      fin();
    };
  }
  private readonly entendre = (m: MessageDuMoteur): void => {
    if (m.type === 'variations') return this.suivreLesVariations(m.jouent, m.attendent, m.mesures);
    if (m.type !== 'position') return;
    if (m.lecture === 0) {
      // Une prise finie avec la lecture ; à l'arrêt, un REC qui attend continue d'attendre.
      if (this.ouverte) this.fermer();
      return;
    }
    if (this.allume && !this.ouverte) this.ouvrir();
    this.pas = m.pas_morceau;
    this.tempo = m.tempo;
    if (this.ouverte) this.avancer();
  };
  private avancer(): void {
    this.ecrireCeQuiAttend(false);
    for (const t of this.tournes) {
      this.tourner(t);
      if (!ecran.doigts.tientLeGeste(t.geste)) this.finirDeTourner(t);
    }
    this.tournes = this.tournes.filter((t) => ecran.doigts.tientLeGeste(t.geste));
  }
  /** Fait ces opérations d'un coup. Ce qu'elles visent a pu changer pendant la prise (un bras devenu un autre, un effet
   * remplacé) : celles qui ne vont plus se perdent, les autres restent. */
  private faire(operations: readonly Operation[]): void {
    if (operations.length === 0) return;
    this.soi = true;
    try {
      if (!this.essayer({ op: 'ensemble', nom: 'enregistrer', operations }))
        for (const o of operations) this.essayer(o);
    } finally {
      this.soi = false;
    }
  }
  private essayer(o: Operation): boolean {
    try {
      atelier.faire(o);
      return true;
    } catch (x) {
      if (x instanceof ErreurOperation) return false;
      throw x;
    }
  }

  // --- Quelle variation ----------------------------------------------------------------------------------

  private suivreLesVariations(
    jouent: readonly number[],
    attendent: readonly number[],
    mesures: readonly number[],
  ): void {
    if (!this.ouverte) return;
    const ici = Math.floor(this.pas / PAS_PAR_MESURE);
    for (const [i, t] of TRANCHES_DE_PISTE.entries()) {
      const siennes = (this.variations[t] ??= [{ mesure: 0, v: jouent[i] ?? 0 }]);
      // Celle qui attendait a pu être annulée.
      while (siennes.length > 1 && (siennes.at(-1)?.mesure ?? 0) > ici) siennes.pop();
      const v = jouent[i] ?? 0;
      if (siennes.at(-1)?.v !== v) siennes.push({ mesure: ici, v });
      const suivante = attendent[i] ?? AUCUNE;
      if (suivante !== AUCUNE) siennes.push({ mesure: mesures[i] ?? 0, v: suivante });
    }
  }
  /** Celle que jouait cette piste au pas k : une note arrondie à la mesure suivante est déjà dans celle qui y part. */
  private variationA(tranche: number, k: number): number {
    const part = partitionDe(atelier.projet, tranche);
    const mesure = Math.floor((k * (part?.d ?? DOUBLE)) / DOUBLE / PAS_PAR_MESURE);
    return this.variations[tranche]?.findLast((x) => x.mesure <= mesure)?.v ?? jouee(tranche);
  }
  /** La section où est ce pas, sa suite et d'où tout s'y compte : elle a pu changer depuis qu'on y a joué. */
  private sectionA(tranche: number, k: number): PlaceDeSuite {
    return ouSuiteA((k * (partitionDe(atelier.projet, tranche)?.d ?? DOUBLE)) / DOUBLE);
  }

  // --- Les notes -----------------------------------------------------------------------------------------

  /** Un doigt vient de se poser ou de bouger : l'heure que lui donne le système (event.timeStamp). */
  toucher(heure: number): void {
    this.heureDuToucher = heure;
  }
  /** Cette note part au moteur, jouée par ce doigt. */
  partir(tranche: number, note: number): void {
    if (!this.ouverte) return;
    const ms = performance.now() - this.heureDuToucher;
    this.retards = [...this.retards.slice(-31), { cle: `${tranche} ${note}`, ms: ms >= 0 && ms < TROP_VIEUX ? ms : 0 }];
  }
  private leRetard(tranche: number, note: number): number {
    const i = this.retards.findIndex((x) => x.cle === `${tranche} ${note}`);
    if (i < 0) return 0;
    const [r] = this.retards.splice(i, 1);
    return r?.ms ?? 0;
  }
  private get parMs(): number {
    return this.tempo / 15_000;
  }

  private readonly noter = (m: MsgNoteJouee): void => {
    const { tranche, note, velocite } = m;
    if (velocite === 0) {
      const i = this.tenues.findIndex((x) => x.note.tranche === tranche && x.note.note === note);
      const [n] = i < 0 ? [] : this.tenues.splice(i, 1);
      if (n !== undefined) this.lacher(n, m.pas_morceau);
      return;
    }
    // Pendant le décompte, une note jouée plus d'un pas avant le départ n'est pas de la prise.
    if (m.lecture === 0) return;
    const p = atelier.projet;
    if (sorteDe(p, tranche) === null) return;
    const debut = Math.max(m.pas_morceau - this.leRetard(tranche, note) * this.parMs, 0);
    const k = lePlusProche(p, tranche, debut);
    const kit = atelier.estUnKit(tranche);
    const rang = rangDe(p, tranche, k, this.variationA(tranche, k), kit ? note : null, this.sectionA(tranche, k));
    const decalage = metronome.libre ? ecartAuPas(p, tranche, k, debut, this.tempo, kit ? note : null) : 0;
    const n: NotePrise = { debut, note: { tranche, note, velocite, k, rang, decalage }, kit, duree: 1, ecrite: false };
    this.tenues.push(n);
    this.attente.push(n);
    this.ecrireCeQuiAttend(false);
  };
  private lacher(n: NotePrise, fin: number): void {
    n.duree = duree(atelier.projet, n.note.tranche, n.debut, Math.max(fin, n.debut));
    const { tranche, rang } = n.note;
    if (n.ecrite && n.duree > 1 && !n.kit && this.vaut(n))
      this.faire([{ op: 'regler', adresse: { tranche, rang, id: 'pas.duree' }, valeur: n.duree }]);
  }
  /** Son bras est-il toujours là, et de la même sorte ? */
  private vaut(n: NotePrise): boolean {
    const { tranche } = n.note;
    return sorteDe(atelier.projet, tranche) !== null && atelier.estUnKit(tranche) === n.kit;
  }
  private ecrireCeQuiAttend(tout: boolean): void {
    if (this.attente.length === 0) return;
    const p = atelier.projet;
    const mures = this.attente.filter(
      (n) => tout || this.pas >= sansRetour(p, n.note.tranche, n.note.k, n.note.rang, this.parMs, n.note.decalage),
    );
    if (mures.length === 0) return;
    this.attente = this.attente.filter((n) => !mures.includes(n));
    // D'un accord, la plus haute reste : un pas n'en porte qu'une.
    const gardees = new Map<string, NotePrise>(); // eslint-disable-line svelte/prefer-svelte-reactivity
    for (const n of mures) {
      const cle = `${n.note.tranche} ${n.note.rang}`;
      const autre = gardees.get(cle);
      if (autre === undefined || n.note.note >= autre.note.note) gardees.set(cle, n);
    }
    const operations = [...gardees.values()].flatMap((n) => {
      if (!this.vaut(n)) return [];
      n.ecrite = true;
      return [ecrireLaNote(p, { ...n.note, duree: n.duree, ou: this.sectionA(n.note.tranche, n.note.k) }) ?? []].flat();
    });
    this.faire(operations);
  }

  // --- Les réglages --------------------------------------------------------------------------------------

  /** Une opération va se faire : si c'est un réglage du son qu'un doigt tourne, on le suit. */
  private voir(o: Operation, geste: number | undefined): void {
    if (this.soi || geste === undefined || !this.ouverte) return;
    if (o.op === 'ensemble') {
      for (const x of o.operations) this.voir(x, geste);
      return;
    }
    if (o.op !== 'regler' || !reglage(o.adresse.id).seVerrouille) return;
    const { adresse } = o;
    if (sorteDe(atelier.projet, adresse.tranche) === null) return;
    const cible = ecrireCible(adresse.id, adresse.rang);
    const deja = this.tournes.find((t) => t.adresse.tranche === adresse.tranche && t.cible === cible);
    if (deja !== undefined) {
      deja.geste = geste;
      return;
    }
    // Un réglage de fût va à une frappe de ce fût ; ce que tout le kit partage, à celle du fût choisi.
    const fut = !atelier.estUnKit(adresse.tranche)
      ? null
      : reglage(adresse.id).portee === 'fut'
        ? adresse.rang
        : futs.choisi;
    this.tournes.push({
      adresse,
      cible,
      fut,
      base: atelier.valeur(adresse),
      geste,
      k: this.kIci(adresse.tranche),
      aEcrit: false,
      otes: [],
    });
  }
  /** Le pas de cette piste où en est ce qu'on entend. */
  private kIci(tranche: number): number {
    const part = partitionDe(atelier.projet, tranche);
    return part === null ? 0 : Math.floor((this.pas * DOUBLE) / part.d + 1e-6);
  }
  private rang(t: Tourne, k: number): number {
    const { tranche } = t.adresse;
    return rangDe(atelier.projet, tranche, k, this.variationA(tranche, k), t.fut, this.sectionA(tranche, k));
  }
  private tourner(t: Tourne): void {
    const p = atelier.projet;
    const { tranche } = t.adresse;
    const part = partitionDe(p, tranche);
    if (part === null) return;
    const ici = this.kIci(tranche);
    // Le doigt a commencé au milieu d'un pas : c'est au suivant qu'on écrit.
    if (ici <= t.k) return;
    const valeur = valeurDe(p, t.adresse);
    const operations: Operation[] = [];
    // Une image sautée : les pas qu'on n'a pas vus passer prennent la même valeur.
    for (let k = Math.max(t.k + 1, ici - DEVANT); k <= ici; k++) {
      const pas = this.rang(t, k);
      t.otes = t.otes.filter((x) => x.pas !== pas);
      if (!tientUnVerrou(p, tranche, pas, t.cible)) continue;
      operations.push({ op: 'verrouiller', tranche, pas, cible: t.cible, valeur });
      t.aEcrit = true;
    }
    t.k = ici;
    const longueur = t.fut === null ? part.longueur : part.longueurDe(t.fut);
    for (let j = 1; j <= Math.min(DEVANT, longueur - 1); j++) {
      const pas = this.rang(t, ici + j);
      const vieux = verrouDe(p, tranche, pas, t.cible);
      if (vieux === null || t.otes.some((x) => x.pas === pas)) continue;
      t.otes = [...t.otes, { pas, valeur: vieux }];
      operations.push({ op: 'verrouiller', tranche, pas, cible: t.cible, valeur: null });
    }
    this.faire(operations);
  }
  /** Le doigt est levé : les pas portent ce qu'il a fait, le son revient où il était. */
  private finirDeTourner(t: Tourne): void {
    const p = atelier.projet;
    const { tranche } = t.adresse;
    if (sorteDe(p, tranche) === null) return;
    const operations: Operation[] = [];
    // Un coup trop bref pour qu'un pas soit passé : il est au pas où on l'a donné.
    if (!t.aEcrit) {
      const pas = this.rang(t, t.k);
      if (tientUnVerrou(p, tranche, pas, t.cible))
        operations.push({ op: 'verrouiller', tranche, pas, cible: t.cible, valeur: valeurDe(p, t.adresse) });
    }
    for (const { pas, valeur } of t.otes) operations.push({ op: 'verrouiller', tranche, pas, cible: t.cible, valeur });
    operations.push({ op: 'regler', adresse: t.adresse, valeur: t.base });
    this.faire(operations);
  }
}
export const rec = new Rec();
