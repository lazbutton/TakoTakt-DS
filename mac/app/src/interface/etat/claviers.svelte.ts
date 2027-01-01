// Les claviers MIDI : ceux qui sont branchés, ce que chacun joue, les boutons qui mènent une macro, et l'horloge
// reçue ou envoyée. Les notes ne passent pas par ici : elles vont droit au moteur, qui les joue à l'échantillon.
//
// Ce qu'on choisit est à l'app, pas au projet : gardé dans le rangement de la fenêtre (localStorage), et redit à
// chaque moteur neuf.
import type { EntreeMidi, MsgControleMidi, MsgHorlogeMidi, MsgMachineJoue, MsgMidiPorts } from '../../gen/protocole';
import { deNorme, NOMBRES, reglage } from '../../gen/registre';
import { BATTERIE, joueUneMachine, TRANCHES_DE_PISTE } from '../../modele';
import { reconnaitre } from '../../modele/manettes';
import type { MessageDeLInterface, MessageDuMoteur } from '../../pont/api';
import { nouveauGeste } from '../composants/gestes';
import { CLAVIERS } from '../textes/claviers';
import type { Atelier } from './atelier.svelte';

/** Où vont les notes d'un clavier, au-delà des tranches des pistes (midi_entree.vers). */
export const VERS = { canal: 254, choisie: 255 } as const;
/** Le canal de la batterie, comme la DS (le dixième). */
const CANAL_BATTERIE = 9;

export interface ChoixClavier {
  active: boolean;
  vers: number;
  /** Son horloge peut mener, quand le morceau est en EXT. */
  horloge: boolean;
}
/** Un bouton d'un clavier mène cette macro (0 à 7) de la piste que joue le clavier. */
export interface Lien {
  entree: string;
  canal: number;
  numero: number;
  macro: number;
}
/** Une sortie où un bras peut jouer une machine. « numero » : son rang parmi toutes, de 1, celui de la page de l'horloge. */
export interface SortieDeMachine {
  readonly id: string;
  readonly numero: number;
}
type Rangement = Pick<Storage, 'getItem' | 'setItem'>;

const CLE = 'claviers';
/** Un bouton qui se repose ce temps-là (en ms) commence un autre geste : une autre annulation. */
const REPOS = 800;
/** Ce que fait le dessin d'un bras dont on n'entend pas le son : plein à l'attaque, il descend vers un tiers, puis s'éteint
 * quand la note finit. En ms. */
const [RETOMBE, TIENT, FIN] = [260, 0.35, 70] as const;

export class Claviers {
  /** Les ports du Mac ; null : le moteur ne les a pas dits. */
  ports = $state.raw<MsgMidiPorts | null>(null);
  horloge = $state.raw<MsgHorlogeMidi | null>(null);
  liens = $state.raw<readonly Lien[]>([]);
  /** La macro qui attend qu'on tourne un bouton ; null : aucune. */
  apprend = $state.raw<number | null>(null);

  private choix: Record<string, ChoixClavier> = {};
  /** Le port choisi pour l'horloge du morceau ; vide : nulle part. */
  sortie = $state('');
  /** Le port de chaque bras qui joue une machine, par tranche ; et le dernier choisi, que prend un bras qui n'en a pas. */
  private ports_ = $state.raw<Readonly<Record<number, string>>>({});
  private dernier = $state('');
  /** Ce que le moteur en sait. */
  private dits: Record<number, string> = {};
  /** La dernière note partie de chaque bras, et quand elle a fini. Lue à chaque image : pas un état de Svelte. */
  private readonly jouees: Record<number, { force: number; quand: number; fin: number | null }> = {};
  private geste: { cle: string; numero: number; quand: number } | null = null;
  /** La piste que jouent les claviers quand ce n'est pas celle de l'écran : un contrôleur détaché a la sienne
   * (etat/manettes.svelte.ts). null : celle de l'écran. */
  pisteJouee: (() => number) | null = null;

  constructor(
    private readonly a: Atelier,
    private readonly rangement: Rangement | null = typeof localStorage === 'undefined' ? null : localStorage,
    private readonly maintenant: () => number = () => performance.now(),
  ) {
    this.relire();
  }

  // Avec le moteur

  /** Ce qu'il faut redire à un moteur neuf, après le projet. */
  messages(): MessageDeLInterface[] {
    const l: MessageDeLInterface[] = Object.entries(this.choix).map(([id, c]) => enMessage(id, c));
    if (this.sortie !== '') l.push({ type: 'midi_sortie', id: this.sortie });
    this.dits = {};
    l.push(...this.portsADire());
    l.push({ type: 'midi_piste', tranche: this.pisteJouee?.() ?? this.a.piste }, { type: 'midi_lire' });
    return l;
  }
  /** Le moteur est tombé, ou un autre arrive. */
  oublier(): void {
    this.ports = null;
    this.horloge = null;
  }
  readonly prendre = (m: MessageDuMoteur): void => {
    switch (m.type) {
      case 'midi_ports':
        this.ports = m;
        this.direPiste();
        this.direLesPorts();
        break;
      case 'horloge_midi':
        this.horloge = m;
        break;
      case 'controle_midi':
        this.tourner(m);
        break;
      case 'machine_joue':
        this.noter(m);
        break;
      default:
        break;
    }
  };
  /** L'app a choisi une autre piste : celle que jouent les claviers, s'il y en a. */
  direPiste(): void {
    if ((this.ports?.entrees.length ?? 0) === 0) return;
    this.a.magasin.envoyer({ type: 'midi_piste', tranche: this.pisteJouee?.() ?? this.a.piste });
  }

  // Choisir

  /** Change ce qu'on fait d'un clavier branché. */
  regler(e: EntreeMidi, change: Partial<ChoixClavier>): void {
    const avant: ChoixClavier = { active: e.active !== 0, vers: e.vers, horloge: e.horloge !== 0 };
    this.choix[e.id] = { ...avant, ...change };
    this.ranger();
    this.a.magasin.envoyer(enMessage(e.id, this.choix[e.id] ?? avant), { type: 'midi_lire' });
  }
  /** Où part l'horloge du morceau ; vide : nulle part. */
  choisirSortie(id: string): void {
    this.sortie = id;
    this.ranger();
    this.a.magasin.envoyer({ type: 'midi_sortie', id }, { type: 'midi_lire' });
  }

  // Les bras qui jouent une machine

  /** Où un bras peut jouer : ni une session réseau, ni un contrôleur, qui n'a pas de son. */
  readonly sortiesDeMachine: readonly SortieDeMachine[] = $derived.by(() => {
    const entrees = this.ports?.entrees ?? [];
    return (this.ports?.sorties ?? []).flatMap(({ id, nom }, i) =>
      reconnaitre(nom) !== null || entrees.some((e) => e.reseau !== 0 && e.nom === nom) ? [] : [{ id, numero: i + 1 }],
    );
  });
  /** Le port de ce bras : le sien, le dernier qu'on a choisi pour un autre, ou le seul branché ; vide : aucun. */
  portDe(tranche: number): string {
    const [seule, autre] = this.sortiesDeMachine;
    return this.ports_[tranche] ?? (this.dernier || (autre === undefined ? (seule?.id ?? '') : ''));
  }
  choisirPort(tranche: number, id: string): void {
    this.ports_ = { ...this.ports_, [tranche]: id };
    this.dernier = id;
    this.ranger();
    this.direLesPorts();
  }
  private portsADire(): MessageDeLInterface[] {
    return TRANCHES_DE_PISTE.flatMap((tranche): MessageDeLInterface[] => {
      const id = this.portDe(tranche);
      if (!joueUneMachine(this.a.projet, tranche) || (this.dits[tranche] ?? '') === id) return [];
      this.dits[tranche] = id;
      return [{ type: 'piste_port', tranche, id }];
    });
  }
  /** Le morceau a changé, ou les ports : ceux des bras qui jouent une machine, s'il y a du neuf. */
  direLesPorts(): void {
    const l = this.portsADire();
    if (l.length > 0) this.a.magasin.envoyer(...l);
  }
  private noter(m: MsgMachineJoue): void {
    const quand = this.maintenant();
    const avant = this.jouees[m.tranche];
    if (m.velocite > 0) this.jouees[m.tranche] = { force: m.velocite / 127, quand, fin: null };
    else if (avant !== undefined) avant.fin ??= quand;
  }
  /** Ce que vaut, pour son dessin, un bras dont le son est ailleurs : de 0 à 1. */
  force(tranche: number): number {
    const j = this.jouees[tranche];
    if (j === undefined) return 0;
    const ici = this.maintenant();
    const tenue = j.force * (TIENT + (1 - TIENT) * Math.exp(-(ici - j.quand) / RETOMBE));
    const f = j.fin === null ? tenue : tenue * Math.exp(-(ici - j.fin) / FIN);
    return f < 0.01 ? 0 : f;
  }

  // Les boutons

  /** Le prochain bouton qui tourne mènera cette macro ; null : on renonce. */
  apprendre(macro: number | null): void {
    this.apprend = macro;
  }
  /** Le bouton qui mène cette macro ; undefined : aucun. */
  lienDe(macro: number): Lien | undefined {
    return this.liens.find((l) => l.macro === macro);
  }
  /** Le bouton qui mène cette macro ne la mène plus. */
  delier(macro: number): void {
    this.liens = this.liens.filter((l) => l.macro !== macro);
    this.ranger();
  }

  private tourner(m: MsgControleMidi): void {
    const meme = (l: Lien): boolean => l.entree === m.entree && l.canal === m.canal && l.numero === m.numero;
    if (this.apprend !== null) {
      const macro = this.apprend;
      this.apprend = null;
      // Un bouton, une macro : le dernier appris l'emporte des deux côtés.
      const autres = this.liens.filter((l) => !meme(l) && l.macro !== macro);
      this.liens = [...autres, { entree: m.entree, canal: m.canal, numero: m.numero, macro }];
      this.ranger();
      this.a.annoncer(CLAVIERS.appris(macro + 1));
    }
    const lien = this.liens.find(meme);
    if (lien === undefined || this.a.ecoute !== null) return;
    const id = 'macro.valeur';
    const adresse = { tranche: this.pisteDe(m), rang: lien.macro, id } as const;
    // Un clavier peut viser une piste que ce projet n'a pas.
    if (this.a.placeDe(adresse.tranche) === null) return;
    this.a.regler(adresse, deNorme(reglage(id), m.valeur), this.gesteDe(`${adresse.tranche} ${lien.macro}`));
  }
  private pisteDe(m: MsgControleMidi): number {
    const vers = this.ports?.entrees.find((e) => e.id === m.entree)?.vers ?? VERS.choisie;
    if (TRANCHES_DE_PISTE.includes(vers)) return vers;
    if (vers === VERS.canal) {
      if (m.canal < BATTERIE) return m.canal;
      if (m.canal === CANAL_BATTERIE) return BATTERIE;
    }
    return this.a.piste;
  }
  /** Tant que le même bouton tourne, une seule annulation. */
  private gesteDe(cle: string): number {
    const quand = this.maintenant();
    const suite = this.geste?.cle === cle && quand - this.geste.quand < REPOS;
    this.geste = { cle, numero: suite && this.geste ? this.geste.numero : nouveauGeste(), quand };
    return this.geste.numero;
  }

  // Garder

  private ranger(): void {
    this.rangement?.setItem(
      CLE,
      JSON.stringify({
        choix: this.choix,
        sortie: this.sortie,
        liens: this.liens,
        machines: this.ports_,
        machine: this.dernier,
      }),
    );
  }
  /** Ce qui est écrit peut venir d'une autre version : ce qui ne se lit pas s'oublie. */
  private relire(): void {
    let lu: unknown;
    try {
      lu = JSON.parse(this.rangement?.getItem(CLE) ?? 'null');
    } catch {
      return;
    }
    if (!objet(lu)) return;
    if (objet(lu['choix'])) {
      for (const [id, c] of Object.entries(lu['choix'])) {
        if (objet(c) && typeof c['active'] === 'boolean' && octet(c['vers']) && typeof c['horloge'] === 'boolean')
          this.choix[id] = { active: c['active'], vers: c['vers'], horloge: c['horloge'] };
      }
    }
    if (typeof lu['sortie'] === 'string') this.sortie = lu['sortie'];
    if (typeof lu['machine'] === 'string') this.dernier = lu['machine'];
    if (objet(lu['machines'])) {
      const siens = Object.entries(lu['machines']);
      this.ports_ = Object.fromEntries(
        siens.filter(
          (x): x is [string, string] => TRANCHES_DE_PISTE.includes(Number(x[0])) && typeof x[1] === 'string',
        ),
      );
    }
    if (Array.isArray(lu['liens'])) this.liens = (lu['liens'] as unknown[]).filter(estUnLien);
  }
}

const enMessage = (id: string, c: ChoixClavier): MessageDeLInterface => ({
  type: 'midi_entree',
  id,
  active: c.active ? 1 : 0,
  vers: c.vers,
  horloge: c.horloge ? 1 : 0,
});
const objet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const octet = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 255;
const estUnLien = (v: unknown): v is Lien =>
  objet(v) &&
  typeof v['entree'] === 'string' &&
  octet(v['canal']) &&
  octet(v['numero']) &&
  octet(v['macro']) &&
  v['macro'] < NOMBRES.macros;
