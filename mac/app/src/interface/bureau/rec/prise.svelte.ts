// REC sur le Mac : ce qu'on joue s'écrit au pas le plus proche, ce qu'on tourne s'écrit pas après pas, là où on l'entend : dans
// la section qui joue à ce pas (section.ts), ou, dans COMPO, dans la variation qui joue. Les lois sont celles de l'iPhone (../../bras/rec/lois.ts) ; ici, quand une prise s'ouvre et se ferme, et ce qu'une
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
// LA SECTION se lit au morceau, jamais au moteur, qui dit sa lettre un instant après : au premier pas écrit, son motif
// devient le sien (../compose/editeur/ecrire.ts), et sa lettre change. Aucun rang ne se garde donc d'un pas à l'autre : on garde
// le pas, et son rang se demande au moment d'écrire.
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
  appliquer,
  caseDuBras,
  ecrireCible,
  effetDe,
  ErreurOperation,
  idDeLaPlace,
  sorteDe,
  SYNTHE,
  TRANCHES_DE_PISTE,
  valeurDe,
  variationJouee,
  type Adresse,
  type Operation,
  type PlaceDeSuite,
  type Projet,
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
import { nouveauGeste } from '../../composants/gestes';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { ouSuiteA, sceneA } from '../../etat/suite.svelte';
import { GREFFONS } from '../../textes/bureau-greffons';
import { ecriture } from '../compo/etat.svelte';
import { avis } from '../compose/editeur/avis.svelte';
import { change } from '../live/change.svelte';
import { dansLaSection, type Ecrit } from '../compose/editeur/ecrire';
import { ecran } from '../ecran.svelte';
import { bureau } from '../etat.svelte';
import { idee } from '../harmonie/idee.svelte';
import { greffes } from '../sound/greffons/etat.svelte';
import { lesAutresTranches } from './boucle';
import { lettreTenue, rendreALaSection, sectionOuEcrire } from './section';

const PAR_MESURE = 16;
const AUCUNE = 255;
/** Combien de pas d'avance un vieux verrou s'efface devant celui qu'on tourne. */
const DEVANT = 3;
/** Sans un mot d'une molette ou d'un bouton pendant ce temps-là, on l'a lâché. En millisecondes. */
const SILENCE = 350;

interface Jouee {
  /** Où, en doubles croches. */
  readonly debut: number;
  readonly note: Omit<NoteAEcrire, 'duree' | 'rang' | 'ou'>;
  readonly kit: boolean;
  /** La lettre qu'une main faisait jouer là à ce bras, quand on l'a jouée (section.ts). */
  readonly lettre: (pas: number) => number | null;
  /** Où elle est écrite : son bras peut jouer autre chose quand on la lâche. */
  la: La | null;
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
  otes: readonly (Situe & { readonly valeur: number })[];
}
/** Où s'écrit un pas : dans cette section, ou dans cette variation. */
type Place = { readonly section: number } | { readonly variation: number };
const cleDe = (x: Place): string => ('section' in x ? `section ${x.section}` : `variation ${x.variation}`);
/** Où, et d'où s'y comptent les pas et les accords. */
interface La {
  readonly place: Place;
  readonly ou: PlaceDeSuite;
}
/** Un pas du morceau, et où il s'écrit : décidé une fois, il ne change plus. */
interface Situe {
  readonly k: number;
  readonly la: La;
}
/** Le rang d'un pas dans le morceau qu'on écrit ; d'un kit, celui de la frappe de ce fût. */
type Rang = (x: Situe, fut: number | null) => number;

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
  /** Toute la prise est un seul geste. */
  private numero = 0;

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
    // Ce qu'elle a écrit n'est plus à reprendre (reprendre.ts).
    atelier.prises.vider();
    this.fin?.();
    this.fin = null;
  }
  private ouvrir(): void {
    if (this.ouverte || atelier.ecoute !== null) return;
    this.ouverte = true;
    this.pleinesDites = false;
    this.numero = nouveauGeste();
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
  /** Où s'écrit ce pas, d'après ce qu'on entendait là. */
  private situer(tranche: number, k: number, lettreDe = lettreTenue(tranche)): Situe {
    const pas = (k * (partitionDe(atelier.projet, tranche)?.d ?? DOUBLE)) / DOUBLE;
    const lettre = lettreDe(pas);
    const section = lettre === null ? sectionOuEcrire(sceneA(pas)) : null;
    const place = section === null ? { variation: lettre ?? this.variationA(tranche, k) } : { section };
    return { k, la: { place, ou: ouSuiteA(pas) } };
  }
  private situerLaNote({ note: { tranche, k }, lettre, la }: Jouee): Situe {
    return la === null ? this.situer(tranche, k, lettre) : { k, la };
  }
  /** Là où il est aujourd'hui. */
  private rang(tranche: number, { k, la: { place, ou } }: Situe, fut: number | null): number {
    const p = atelier.projet;
    const depart = 'section' in place ? variationJouee(p, tranche, place.section) : place.variation;
    return rangDe(p, tranche, k, depart, fut, ou);
  }
  /** Écrit ces pas d'un bras, chacun là où on l'entend. « quoi » reçoit ceux d'une place, et le morceau où la section a déjà
   * son motif à elle. « rallume » : une note posée là où le bras se tait l'y fait jouer ; un réglage, non. */
  private ecrire<T extends Situe>(
    tranche: number,
    pas: readonly T[],
    quoi: (p: Projet, siens: readonly T[], rang: Rang) => readonly Operation[],
    rallume: boolean,
  ): void {
    const places = new Map<string, [Place, T[]]>(); // eslint-disable-line svelte/prefer-svelte-reactivity
    for (const x of pas) {
      const { place } = x.la;
      places.set(cleDe(place), [place, [...(places.get(cleDe(place))?.[1] ?? []), x]]);
    }
    for (const [x, siens] of places.values()) {
      const dans = (p: Projet, depart: number): readonly Operation[] =>
        quoi(p, siens, ({ k, la }, fut) => rangDe(p, tranche, k, depart, fut, la.ou));
      if ('section' in x) {
        this.ecrireChezElle(x.section, tranche, dans, rallume);
        continue;
      }
      const avant = atelier.projet;
      this.faire(dans(avant, x.variation));
      // Un motif lancé à la main dans LIVE est à des sections : elles changent, et l'écran les nomme.
      if (atelier.meneLeMorceau) change.ecrit(this.numero, tranche, avant);
    }
  }
  private ecrireChezElle(
    section: number,
    tranche: number,
    dans: (p: Projet, depart: number) => readonly Operation[],
    rallume: boolean,
  ): void {
    let e: Ecrit | null;
    try {
      e = dansLaSection(atelier.projet, section, tranche, (p, depart) => {
        const operations = quiVont(p, dans(p, depart));
        return operations.length === 0 ? null : { op: 'ensemble', nom: 'enregistrer', operations };
      });
    } catch (x) {
      if (x instanceof ErreurOperation) return;
      throw x;
    }
    if (e === null) return;
    rendreALaSection(section, tranche, rallume || caseDuBras(atelier.projet, section, tranche)?.joue === true);
    // Dans cet ordre, et jamais d'un coup : le moteur apprendrait la lettre avant ses pas.
    for (const o of [...e.mise, e.notes, ...(rallume ? e.allume : [])]) this.faire([o]);
    avis.ecrit(section, tranche, this.numero, rallume ? e : { ...e, allume: [] });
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
    const decalage = metronome.libre ? ecartAuPas(p, tranche, k, debut, this.tempo, kit ? note : null) : 0;
    const n: Jouee = {
      ...{ debut, note: { tranche, note, velocite, k, decalage }, kit, duree: 1, ecrite: false },
      ...{ lettre: lettreTenue(tranche), la: null },
    };
    this.tenues.push(n);
    this.attente.push(n);
    this.ecrireCeQuiAttend(false);
  };
  private lacher(n: Jouee, fin: number): void {
    n.duree = duree(atelier.projet, n.note.tranche, n.debut, Math.max(fin, n.debut));
    const { tranche } = n.note;
    if (!n.ecrite || n.duree <= 1 || n.kit || !vaut(n)) return;
    const tenir = (rang: number): Operation => ({
      op: 'regler',
      adresse: { tranche, rang, id: 'pas.duree' },
      valeur: n.duree,
    });
    this.ecrire(tranche, [this.situerLaNote(n)], (_, l, rang) => l.map((x) => tenir(rang(x, null))), false);
  }
  private ecrireCeQuiAttend(tout: boolean): void {
    if (this.attente.length === 0) return;
    const p = atelier.projet;
    const rangDeLaNote = (n: Jouee): number =>
      this.rang(n.note.tranche, this.situerLaNote(n), n.kit ? n.note.note : null);
    const mures = this.attente.filter(
      (n) => tout || this.pas >= sansRetour(p, n.note.tranche, n.note.k, rangDeLaNote(n), this.parMs, n.note.decalage),
    );
    if (mures.length === 0) return;
    this.attente = this.attente.filter((n) => !mures.includes(n));
    // D'un accord, la plus haute reste : un pas n'en porte qu'une.
    const gardees = new Map<string, Jouee>(); // eslint-disable-line svelte/prefer-svelte-reactivity
    for (const n of mures) {
      const cle = `${n.note.tranche} ${cleDe(this.situerLaNote(n).la.place)} ${rangDeLaNote(n)}`;
      const autre = gardees.get(cle);
      if (autre === undefined || n.note.note >= autre.note.note) gardees.set(cle, n);
    }
    for (const tranche of new Set(mures.map((n) => n.note.tranche))) {
      const siennes = [...gardees.values()].filter((n) => n.note.tranche === tranche && vaut(n));
      for (const n of siennes) [n.la, n.ecrite] = [this.situerLaNote(n).la, true];
      this.ecrire(
        tranche,
        siennes.map((n) => ({ ...this.situerLaNote(n), n })),
        (q, l, rangDuPas) =>
          l.flatMap(({ k, la, n }) => {
            const rang = rangDuPas({ k, la }, n.kit ? n.note.note : null);
            const o = ecrireLaNote(q, { ...n.note, rang, duree: n.duree, ou: la.ou });
            return o === null ? [] : [...lesAutresTranches(q, tranche, rang, n.note.note), o];
          }),
        true,
      );
    }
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
  private tourner(t: Tourne): void {
    const p = atelier.projet;
    const { tranche } = t.adresse;
    const part = partitionDe(p, tranche);
    if (part === null) return;
    const ici = this.kIci(tranche);
    // Le geste a commencé au milieu d'un pas : c'est au suivant qu'on écrit.
    if (ici <= t.k) return;
    const valeur = valeurDe(p, t.adresse);
    // Une image sautée : les pas qu'on n'a pas vus passer prennent la même valeur.
    const passes: number[] = [];
    for (let k = Math.max(t.k + 1, ici - DEVANT); k <= ici; k++) passes.push(k);
    t.k = ici;
    const longueur = t.fut === null ? part.longueur : part.longueurDe(t.fut);
    const devant = Array.from({ length: Math.min(DEVANT, longueur - 1) }, (_, j) => ici + 1 + j);
    this.ecrire(
      tranche,
      [...passes, ...devant].map((k) => this.situer(tranche, k)),
      (q, siens, rang) =>
        siens.flatMap(({ k, la }): Operation[] => {
          const pas = rang({ k, la }, t.fut);
          const lui = (x: Situe): boolean => cleDe(x.la.place) === cleDe(la.place) && rang(x, t.fut) === pas;
          if (k <= ici) {
            t.otes = t.otes.filter((x) => !lui(x));
            if (!tientUnVerrou(q, tranche, pas, t.cible)) return [];
            t.aEcrit = true;
            return [{ op: 'verrouiller', tranche, pas, cible: t.cible, valeur }];
          }
          const vieux = verrouDe(q, tranche, pas, t.cible);
          if (vieux === null || t.otes.some(lui)) return [];
          t.otes = [...t.otes, { k, la, valeur: vieux }];
          return [{ op: 'verrouiller', tranche, pas, cible: t.cible, valeur: null }];
        }),
      false,
    );
  }
  /** Le geste est fini : les pas portent ce qu'il a fait, le son revient où il était. */
  private finirDeTourner(t: Tourne): void {
    const p = atelier.projet;
    const { tranche } = t.adresse;
    if (sorteDe(p, tranche) === null || !tientEncore(t)) return;
    // Un geste trop bref pour qu'un pas soit passé : il est au pas où on l'a fait.
    const bref = t.aEcrit ? [] : [{ ...this.situer(tranche, t.k), valeur: valeurDe(p, t.adresse) }];
    this.ecrire(
      tranche,
      [...bref, ...t.otes],
      (q, siens, rang) =>
        siens.flatMap(({ valeur, ...x }): Operation[] => {
          const pas = rang(x, t.fut);
          if (!tientUnVerrou(q, tranche, pas, t.cible)) return [];
          return [{ op: 'verrouiller', tranche, pas, cible: t.cible, valeur }];
        }),
      false,
    );
    this.faire([{ op: 'regler', adresse: t.adresse, valeur: t.base }]);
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
/** Celles qui vont encore, une fois les autres ôtées : un effet remplacé, un réglage qui n'est plus là. */
function quiVont(p: Projet, operations: readonly Operation[]): readonly Operation[] {
  const va = (q: Projet, o: Operation): Projet | null => {
    try {
      return appliquer(q, o).projet;
    } catch (x) {
      if (x instanceof ErreurOperation) return null;
      throw x;
    }
  };
  let q = p;
  return operations.filter((o) => {
    const apres = va(q, o);
    q = apres ?? q;
    return apres !== null;
  });
}
/** Son bras est-il toujours là, et de la même sorte ? */
function vaut({ note: { tranche }, kit }: Jouee): boolean {
  return sorteDe(atelier.projet, tranche) !== null && atelier.estUnKit(tranche) === kit;
}
export const prise = new PriseDuBureau();
