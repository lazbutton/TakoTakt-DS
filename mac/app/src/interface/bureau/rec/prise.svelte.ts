// REC sur le Mac : ce qu'on joue s'écrit au pas le plus proche, ce qu'on tourne s'écrit pas après pas, dans la variation qui
// joue. Les lois sont celles de l'iPhone (../../bras/rec/lois.ts) ; ici, quand une prise s'ouvre et se ferme, et ce qu'une
// souris, un clavier ou un bouton branché ont de différent d'un doigt.
//
//   prise.allume       REC est enfoncé ; à l'arrêt, il attend ▶
//   prise.ouverte      elle est en cours : de là à sa fin, un seul « défaire » (atelier.ouvrirUnePrise)
//   prise.basculer()   l'allume, l'éteint
//
// LES NOTES viennent toutes du moteur (note_jouee) : la bande du bas, le clavier du Mac et un clavier branché s'écrivent donc
// pareil, là où l'on en était de ce qu'on entendait. Arrondie vers l'avant, une note attend que son pas soit passé
// (« sansRetour ») : écrite tout de suite, elle se rejouerait dans la foulée.
//
// LES RÉGLAGES. Pendant qu'on tourne, le son du bras change pour de bon. Chaque pas que passe la lecture prend la valeur du
// moment, en verrou ; le geste fini, le son revient où il était. Les pas juste devant perdent leur ancien verrou, sinon
// c'est lui qu'on entendrait ; ceux qu'on n'a pas atteints le retrouvent. Un glissé finit quand la souris se lève ; la
// molette et un bouton branché ne disent pas qu'on les lâche : leur silence le dit.
//
// LA FENÊTRE D'UN PLUGIN. Un bouton des huit qu'on y tourne s'écrit de même. Un autre vient d'abord dans les huit, où que
// l'on soit dans l'app, et s'écrit à partir de là ; faute de place il ne s'écrit pas, le plugin le garde et la pieuvre le
// dit. Ce que le plugin bouge de lui-même (un réglage tout fait) ne s'écrit jamais. Lui non plus ne dit pas qu'on lâche.
import { reglage } from '../../../gen/registre';
import type { MsgNoteJouee, MsgPluginTourne } from '../../../gen/protocole';
import {
  ecrireCible,
  effetDe,
  ErreurOperation,
  estUneBoucle,
  idDeLaPlace,
  sorteDe,
  SYNTHE,
  TRANCHES_DE_PISTE,
  valeurDe,
  valeurParmi,
  type Adresse,
  type Operation,
} from '../../../modele';
import type { MessageDuMoteur } from '../../../pont/api';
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
} from '../../bras/rec/lois';
import { jouee } from '../../bras/pas/jouee';
import { annoncer } from '../../etabli/annonces/annoncer';
import { briques } from '../../etabli/briques.svelte';
import { metronome } from '../../etat/metronome.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { GREFFONS } from '../../textes/bureau-greffons';
import { ecriture } from '../compo/etat.svelte';
import { ecran } from '../ecran.svelte';
import { bureau } from '../etat.svelte';
import { idee } from '../harmonie/idee.svelte';
import { greffes } from '../sound/greffons/etat.svelte';
import { PAS_A_L_ECRAN } from '../../etendue';

const PAR_MESURE = 16;
const AUCUNE = 255;
/** Combien de pas d'avance un vieux verrou s'efface devant celui qu'on tourne. */
const DEVANT = 3;
/** Sans un mot d'une molette ou d'un bouton pendant ce temps-là, on l'a lâché. En millisecondes. */
const SILENCE = 350;

interface Jouee {
  /** Où, en doubles croches. */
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
  /** Le bouton du plugin que tient cette place ; null : c'est un réglage à nous. */
  readonly bouton: number | null;
  /** Ce que valait le son avant le geste. */
  readonly base: number;
  geste: number;
  /** La dernière fois qu'il a bougé. */
  vu: number;
  /** Le dernier pas du bras qu'on a vu passer. */
  k: number;
  aEcrit: boolean;
  /** Les verrous qu'on a ôtés devant soi. */
  otes: readonly { readonly pas: number; readonly valeur: number }[];
}

/** Un bouton qu'on tourne dans la fenêtre d'un plugin : ce qu'il valait en commençant, et la dernière fois qu'il a bougé. */
interface ChezLui {
  readonly debut: number;
  vu: number;
}

class PriseDuBureau {
  allume = $state(false);
  ouverte = $state(false);

  private fin: (() => void) | null = null;
  /** Où en est ce qu'on entend, en doubles croches. */
  private pas = 0;
  private tempo = 120;
  private attente: Jouee[] = [];
  private tenues: Jouee[] = [];
  private tournes: Tourne[] = [];
  private chezEux: Record<string, ChezLui> = {};
  /** On a dit, dans cette prise, qu'il n'y avait plus de place. */
  private pleinesDites = false;
  /** Par tranche, les variations qui ont joué depuis le début : à partir de quelle mesure. */
  private variations: Record<number, { readonly mesure: number; readonly v: number }[]> = {};
  /** L'opération qu'on fait vient d'ici. */
  private soi = false;

  // --- L'allumer, l'éteindre ------------------------------------------------------------------------------------

  basculer(): void {
    if (this.allume) return this.fermer();
    // Une idée qu'on n'a pas gardée s'en va : on n'enregistre que par-dessus ce qui est écrit.
    idee.revenir();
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
    this.pleinesDites = false;
    this.oublier();
    this.variations = {};
    for (const t of atelier.places) this.variations[t] = [{ mesure: 0, v: jouee(t) }];
    this.fin = atelier.ouvrirUnePrise({
      avantDeFaire: (o, geste) => this.voir(o, geste),
      defaite: () => this.oublier(),
    });
    atelier.prises.auJouer = this.noter;
    lireLesPlugins();
    void annoncer('pieuvre-enregistre', { piste: Math.max(bureau.place - 1, 0), mesures: 0 }, 1.2);
  }
  private oublier(): void {
    this.attente = [];
    this.tenues = [];
    this.tournes = [];
    this.chezEux = {};
  }

  /** Suit le moteur tant que la fenêtre est là ; rend de quoi arrêter. */
  suivre(): () => void {
    const fin = magasin.entendre(this.entendre);
    return () => {
      this.fermer();
      fin();
    };
  }
  private readonly entendre = (m: MessageDuMoteur): void => {
    if (m.type === 'variations') return this.suivreLesVariations(m.jouent, m.attendent, m.mesures);
    if (m.type === 'plugin_tourne') return this.chezLui(m);
    if (m.type !== 'position') return;
    if (m.lecture === 0) {
      // Une prise finit avec la lecture ; à l'arrêt, un REC qui attend continue d'attendre.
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
    const reste: Tourne[] = [];
    for (const t of this.tournes) {
      if (!tientEncore(t)) continue;
      this.tourner(t);
      if (this.tient(t)) reste.push(t);
      else this.finirDeTourner(t);
    }
    this.tournes = reste;
  }
  private tient(t: Tourne): boolean {
    return ecran.souris.numeroTenu === t.geste || performance.now() - t.vu < SILENCE;
  }
  /** Fait ces opérations d'un coup. Ce qu'elles visent a pu changer pendant la prise (un bras devenu un autre, un effet
   * remplacé) : celles qui ne vont plus se perdent, les autres restent. */
  private faire(operations: readonly Operation[]): void {
    if (operations.length === 0) return;
    this.soi = true;
    try {
      if (!essayer({ op: 'ensemble', nom: 'enregistrer', operations })) for (const o of operations) essayer(o);
    } finally {
      this.soi = false;
    }
  }

  // --- Quelle variation -------------------------------------------------------------------------------------------

  private suivreLesVariations(
    jouent: readonly number[],
    attendent: readonly number[],
    mesures: readonly number[],
  ): void {
    if (!this.ouverte) return;
    const ici = Math.floor(this.pas / PAR_MESURE);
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
  /** Celle que jouait ce bras au pas k : une note arrondie à la mesure suivante est déjà dans celle qui y part. */
  private variationA(tranche: number, k: number): number {
    const part = partitionDe(atelier.projet, tranche);
    const mesure = Math.floor((k * (part?.d ?? DOUBLE)) / DOUBLE / PAR_MESURE);
    return this.variations[tranche]?.findLast((x) => x.mesure <= mesure)?.v ?? jouee(tranche);
  }

  // --- Les notes ----------------------------------------------------------------------------------------------------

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
    const debut = Math.max(m.pas_morceau, 0);
    const k = lePlusProche(p, tranche, debut);
    const kit = atelier.estUnKit(tranche);
    const rang = rangDe(p, tranche, k, this.variationA(tranche, k), kit ? note : null);
    const decalage = metronome.libre ? ecartAuPas(p, tranche, k, debut, this.tempo) : 0;
    const n: Jouee = { debut, note: { tranche, note, velocite, k, rang, decalage }, kit, duree: 1, ecrite: false };
    this.tenues.push(n);
    this.attente.push(n);
    this.ecrireCeQuiAttend(false);
  };
  private lacher(n: Jouee, fin: number): void {
    n.duree = duree(atelier.projet, n.note.tranche, n.debut, Math.max(fin, n.debut));
    const { tranche, rang } = n.note;
    if (n.ecrite && n.duree > 1 && !n.kit && vaut(n))
      this.faire([{ op: 'regler', adresse: { tranche, rang, id: 'pas.duree' }, valeur: n.duree }]);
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
    const gardees = new Map<string, Jouee>(); // eslint-disable-line svelte/prefer-svelte-reactivity
    for (const n of mures) {
      const cle = `${n.note.tranche} ${n.note.rang}`;
      const autre = gardees.get(cle);
      if (autre === undefined || n.note.note >= autre.note.note) gardees.set(cle, n);
    }
    this.faire(
      [...gardees.values()].flatMap((n) => {
        if (!vaut(n)) return [];
        n.ecrite = true;
        const o = ecrireLaNote(p, { ...n.note, duree: n.duree });
        return o === null ? [] : [...lesAutresTranches(n), o];
      }),
    );
    if (mures.some((n) => n.note.tranche === atelier.piste && !n.kit)) ecriture.recadrer();
  }

  // --- Les réglages -------------------------------------------------------------------------------------------------

  /** Une opération va se faire : si c'est un réglage du son qu'on tourne, on le suit. */
  private voir(o: Operation, geste: number | undefined): void {
    if (this.soi || !this.ouverte) return;
    if (o.op === 'tenir_bouton') {
      // Il vient d'entrer dans les huit : il reviendra à ce qu'il valait avant qu'on y touche.
      const lui = o.bouton && this.chezEux[cleDuBouton(o.tranche, o.emplacement, o.bouton.bouton)];
      if (!lui || !o.bouton || performance.now() - lui.vu >= SILENCE) return;
      const adresse = { tranche: o.tranche, rang: o.emplacement, id: idDeLaPlace(o.place) };
      this.suivreUn(adresse, 0, { bouton: o.bouton.bouton, base: lui.debut });
      return;
    }
    if (geste === undefined) return;
    if (o.op === 'ensemble') {
      for (const x of o.operations) this.voir(x, geste);
      return;
    }
    if (o.op === 'garder_bouton') {
      const { tranche, emplacement: rang, place, bouton } = o;
      if (this.aLaMain(tranche, rang, bouton, o.valeur))
        this.suivreUn({ tranche, rang, id: idDeLaPlace(place) }, geste, { bouton });
      return;
    }
    if (o.op !== 'regler' || !reglage(o.adresse.id).seVerrouille) return;
    this.suivreUn(o.adresse, geste);
  }
  /** « bouton » : cette place tient celui-là, qu'on tourne chez son plugin ; « base » : ce qu'il valait, s'il n'y était pas. */
  private suivreUn(
    adresse: Adresse,
    geste: number,
    { bouton = null, base = atelier.valeur(adresse) }: { bouton?: number | null; base?: number } = {},
  ): void {
    if (sorteDe(atelier.projet, adresse.tranche) === null) return;
    const cible = ecrireCible(adresse.id, adresse.rang);
    const vu = performance.now();
    const deja = this.tournes.find((t) => t.adresse.tranche === adresse.tranche && t.cible === cible);
    if (deja !== undefined) {
      deja.geste = geste;
      deja.vu = vu;
      return;
    }
    // Un réglage de fût va à une frappe de ce fût ; ce que tout le kit partage, à celle du fût choisi.
    const fut = !atelier.estUnKit(adresse.tranche)
      ? null
      : reglage(adresse.id).portee === 'fut'
        ? adresse.rang
        : futs.choisi;
    const k = this.kIci(adresse.tranche);
    this.tournes.push({ adresse, cible, fut, bouton, base, geste, vu, k, aEcrit: false, otes: [] });
  }

  // La fenêtre d'un plugin

  /** On y tourne un bouton. L'app a déjà rangé sa valeur s'il est dans les huit ; sinon il y vient, comme dans SOUND. */
  private chezLui({ tranche, emplacement: rang, bouton, geste, valeur }: MsgPluginTourne): void {
    if (!this.ouverte || geste !== 1 || sorteDe(atelier.projet, tranche) === null) return;
    const cle = cleDuBouton(tranche, rang, bouton);
    const vu = performance.now();
    const deja = this.chezEux[cle];
    if (deja !== undefined && vu - deja.vu < SILENCE) deja.vu = vu;
    else {
      // Une case saute d'un coup : ce qu'elle valait est dans la liste lue à l'ouverture.
      const lu = atelier.plugins.boutons(tranche, rang)?.boutons.find((b) => b.bouton === bouton);
      this.chezEux[cle] = { debut: lu?.valeur ?? valeur, vu };
    }
    if (!greffes.sansPlace(tranche, rang, bouton)) return void greffes.suivre(tranche, rang);
    if (this.pleinesDites) return;
    this.pleinesDites = true;
    briques.passer('annonce-oups', { quoi: GREFFONS.pleines }, 2.2);
  }
  /** Cette valeur vient-elle d'une main dans sa fenêtre, ou le plugin l'a-t-il changée de lui-même ? */
  private aLaMain(tranche: number, rang: number, bouton: number, valeur: number): boolean {
    const touche = atelier.plugins.touche(tranche, rang);
    if (touche?.bouton === bouton && touche.valeur === valeur) return true;
    const lui = this.chezEux[cleDuBouton(tranche, rang, bouton)];
    return lui !== undefined && performance.now() - lui.vu < SILENCE;
  }
  /** Le pas de ce bras où en est ce qu'on entend. */
  private kIci(tranche: number): number {
    const part = partitionDe(atelier.projet, tranche);
    return part === null ? 0 : Math.floor((this.pas * DOUBLE) / part.d + 1e-6);
  }
  private rang(t: Tourne, k: number): number {
    const { tranche } = t.adresse;
    return rangDe(atelier.projet, tranche, k, this.variationA(tranche, k), t.fut);
  }
  private tourner(t: Tourne): void {
    const p = atelier.projet;
    const { tranche } = t.adresse;
    const part = partitionDe(p, tranche);
    if (part === null) return;
    const ici = this.kIci(tranche);
    // Le geste a commencé au milieu d'un pas : c'est au suivant qu'on écrit.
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
  /** Le geste est fini : les pas portent ce qu'il a fait, le son revient où il était. */
  private finirDeTourner(t: Tourne): void {
    const p = atelier.projet;
    const { tranche } = t.adresse;
    if (sorteDe(p, tranche) === null || !tientEncore(t)) return;
    const operations: Operation[] = [];
    // Un geste trop bref pour qu'un pas soit passé : il est au pas où on l'a fait.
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

/** Ce que valent les boutons de chaque plugin, avant qu'on y touche : un bouton hors des huit n'est pas au morceau. */
function lireLesPlugins(): void {
  const p = atelier.projet;
  for (const tranche of atelier.places)
    for (let rang = 0; rang <= SYNTHE; rang++)
      if (effetDe(p, tranche, rang)?.plugin !== undefined) atelier.plugins.lireLesBoutons(tranche, rang);
}
const cleDuBouton = (tranche: number, rang: number, bouton: number): string => `${tranche}/${rang} ${bouton}`;
/** Le plugin est toujours là, et sa place tient toujours ce bouton. */
function tientEncore({ adresse, bouton }: Tourne): boolean {
  if (bouton === null) return true;
  const tenus = effetDe(atelier.projet, adresse.tranche, adresse.rang)?.plugin?.boutons ?? [];
  return tenus.some((b, k) => b?.bouton === bouton && idDeLaPlace(k) === adresse.id);
}
function essayer(o: Operation): boolean {
  try {
    atelier.faire(o);
    return true;
  } catch (x) {
    if (x instanceof ErreurOperation) return false;
    throw x;
  }
}
/** Son bras est-il toujours là, et de la même sorte ? */
function vaut({ note: { tranche }, kit }: Jouee): boolean {
  return sorteDe(atelier.projet, tranche) !== null && atelier.estUnKit(tranche) === kit;
}
/** Une boucle ne joue qu'une tranche à la fois : celle qu'on joue prend la place de celle qui était à ce pas. */
function lesAutresTranches({ note: { tranche, rang, note } }: Jouee): readonly Operation[] {
  const p = atelier.projet;
  if (!estUneBoucle(p, tranche)) return [];
  const pas = rang % PAS_A_L_ECRAN;
  return (p.pistes[tranche]?.futs ?? []).flatMap((f, fut): readonly Operation[] =>
    fut === note || valeurParmi(f.frappes[pas]?.reglages ?? {}, reglage('frappe.actif')) === 0
      ? []
      : [{ op: 'regler', adresse: { tranche, rang: fut * PAS_A_L_ECRAN + pas, id: 'frappe.actif' }, valeur: 0 }],
  );
}
export const prise = new PriseDuBureau();
