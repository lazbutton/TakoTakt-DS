// Les contrôleurs, branchés à l'app : l'APC mini mk2 écrit, le MiniLab 3 joue. Ce qu'ils font est décidé ailleurs, sans
// écran ni moteur (modele/manettes/) ; ici, on reconnaît un appareil à son port, on dit au moteur ce qui est une
// surface, on passe ce qui arrive aux rôles, et on renvoie les lumières.
//
// Il y a deux jeux de rôles, un par fenêtre, et un seul mène à la fois : manettes/des-lieux.svelte.ts dans la fenêtre
// d'aujourd'hui, manettes/de-compo.svelte.ts dans celle à deux modes. Changer de fenêtre rend ce que l'un tenait, puis
// l'autre salue les appareils et les rallume.
//
//   manettes.presents.apc            branché ? son nom, ses ports ; null : absent
//   manettes.utiliser('apc', false)  ne plus s'en servir (les Réglages)
//   manettes.regler({ lumiere: 1 })  les réglages des rôles, gardés à l'app
//   manettes.compo                   les rôles de la fenêtre à deux modes : ce qui est tenu, ce que l'app leur montre
//   manettes.etat                    ce qui est tenu, tel que le lisent les pages Contrôleurs d'aujourd'hui
//   manettes.montrees                les lumières, telles qu'envoyées : de quoi dessiner l'appareil
//   manettes.derniers.apc            le dernier message reçu
import { untrack } from 'svelte';

import type { MsgMidiPorts, MsgSurfaceMidi } from '../../gen/protocole';
import { BATTERIE } from '../../modele';
import {
  ADIEU,
  depuisOctets,
  ecartDesLumieres,
  reconnaitre,
  type Commande,
  type Etat,
  type Evenement,
  type Lumieres,
  type NomAppareil,
  type Octets,
  type Reglages,
} from '../../modele/manettes';
import type { MessageDuMoteur } from '../../pont/api';
import { HORLOGE, type Horloge } from '../../pont/regroupeur';
import { MANETTES } from '../textes/manettes';
import { atelier } from './atelier.svelte';
import { ranger, relire, type Choix, type Rangement } from './manettes/choix';
import { RolesDeCompo } from './manettes/de-compo.svelte';
import { RolesDesLieux } from './manettes/des-lieux.svelte';
import type { Hote, Jeu } from './manettes/jeu';
import {
  APPAREILS,
  AUCUN,
  memeAppareil,
  presentsDans,
  reconnues,
  roleDeLEntree,
  type Presents,
} from './manettes/ports';
import { modes } from './modes.svelte';

/** Trente fois par seconde au plus : un appareil n'en montre pas davantage. */
const ENTRE_DEUX_LUMIERES = 1000 / 30;

const bout = (l: readonly Octets[]): Uint8Array => Uint8Array.from(l.flat());

/** Le dernier message d'un appareil : ses octets, et le bouton que c'est ; null : aucun que l'app connaisse. */
export interface Dernier {
  readonly octets: readonly number[];
  readonly commande: Commande | null;
}
type ParAppareil<T> = Readonly<Record<NomAppareil, T>>;

export class Manettes {
  /** Les contrôleurs branchés, qu'on s'en serve ou non. */
  presents = $state.raw<Presents>(AUCUN);
  /** Les lumières que chaque appareil montre en ce moment. */
  montrees = $state.raw<Lumieres>({ apc: [], minilab: [] });
  derniers = $state.raw<ParAppareil<Dernier | null>>({ apc: null, minilab: null });
  /** Les touches tenues d'un clavier MIDI, sur quelque piste qu'il joue : ce que l'appareil dessiné enfonce. La batterie
   * n'y est pas, le moteur ne dit d'elle que ses fûts. */
  touches = $state.raw<readonly number[]>([]);
  private choix = $state.raw<Choix>(relire(null));

  /** Les rôles de la fenêtre à deux modes. */
  readonly compo: RolesDeCompo;
  private readonly desLieux: RolesDesLieux;
  /** Celui qui mène : le jeu de la fenêtre où l'on était au dernier événement. */
  private jeu = $state.raw<Jeu>() as Jeu;

  private ports: MsgMidiPorts | null = null;
  /** Ce que le moteur sait déjà de chaque entrée. */
  private dites: Record<string, string> = {};
  /** Ce qui a été envoyé à chaque appareil ; undefined : rien de sûr, tout repart. */
  private envoyees: Record<NomAppareil, Lumieres[NomAppareil] | undefined> = { apc: undefined, minilab: undefined };
  private pisteDite = -1;
  private lumierePrevue = false;
  private derniereLumiere = -Infinity;

  constructor(
    private readonly rangement: Rangement | null = typeof localStorage === 'undefined' ? null : localStorage,
    private readonly horloge: Horloge = HORLOGE,
  ) {
    this.choix = relire(rangement);
    const reglages = (): Reglages => this.choix.reglages;
    const reperes = (): boolean => this.choix.reperes;
    const hote: Hote = {
      horloge,
      get reglages() {
        return reglages();
      },
      get reperes() {
        return reperes();
      },
      envoyer: (a, octets) => void this.envoyer(a, Uint8Array.from(octets)),
      rallumer: (a) => (this.envoyees[a] = undefined),
    };
    this.desLieux = new RolesDesLieux(hote);
    this.compo = new RolesDeCompo(hote);
    this.jeu = this.jeuDeLaFenetre();
  }

  /** Ce que les appareils tiennent, dans la forme des rôles d'aujourd'hui : les pages Contrôleurs la lisent, quelle que
   * soit la fenêtre. etat.apc.branche : branché, et on s'en sert. */
  get etat(): Etat {
    return this.jeu === this.compo ? this.compo.commeDansLesLieux : this.desLieux.etat;
  }

  // --- Les réglages ----------------------------------------------------------------------------------------

  get reglages(): Reglages {
    return this.choix.reglages;
  }
  get reperes(): boolean {
    return this.choix.reperes;
  }
  utilise(a: NomAppareil): boolean {
    return this.choix.utilises[a];
  }
  regler(change: Partial<Reglages>): void {
    this.choisir({ reglages: { ...this.choix.reglages, ...change } });
  }
  montrerLesReperes(oui: boolean): void {
    this.choisir({ reperes: oui });
  }
  /** Se servir de cet appareil, ou non : débranché de l'app, il s'éteint et ne fait plus rien. */
  utiliser(a: NomAppareil, oui: boolean): void {
    this.choisir({ utilises: { ...this.choix.utilises, [a]: oui } });
    this.accorder();
  }
  private choisir(change: Partial<Choix>): void {
    this.choix = { ...this.choix, ...change };
    ranger(this.rangement, this.choix);
    this.direLesRoles();
  }

  // --- La fenêtre ------------------------------------------------------------------------------------------

  private jeuDeLaFenetre(): Jeu {
    return modes.fenetre === 'modes' ? this.compo : this.desLieux;
  }
  /** On a changé de fenêtre : l'autre jeu de rôles prend les appareils. Ce que celui d'avant tenait se rend d'abord. */
  private suivreLaFenetre(): void {
    const [avant, apres] = [this.jeu, this.jeuDeLaFenetre()];
    if (avant === apres) return;
    const siens = APPAREILS.filter((a) => avant.branche(a));
    for (const a of siens) avant.debrancher(a);
    this.jeu = apres;
    for (const a of siens) apres.brancher(a);
  }

  // --- Brancher --------------------------------------------------------------------------------------------

  /** Relie les contrôleurs à l'app, après atelier.brancher ; rend de quoi les délier. */
  brancher(): () => void {
    const m = atelier.magasin;
    const claviers = atelier.claviers;
    claviers.pisteJouee = () => (this.pisteDite = this.jeu.pisteDuClavier());
    const fins = [
      m.auChangement(() => this.moteurNeuf()),
      m.entendre(this.prendre),
      $effect.root(() => {
        $effect(() => {
          untrack(() => this.accorder());
        });
        $effect(() => {
          // Tout ce dont dépend ce qu'on montre : la fenêtre, l'app, les réglages, ce que tient chaque appareil.
          void [modes.fenetre, this.choix];
          this.jeu.observer();
          untrack(() => this.suivreLApp());
        });
      }),
    ];
    return () => {
      for (const f of fins) f();
      claviers.pisteJouee = null;
    };
  }

  /** L'app a changé, à la souris ou d'un contrôleur : l'écran, le moteur et les lumières doivent le dire. Rien ne bouge
   * si rien n'a changé. */
  suivreLApp(): void {
    this.suivreLaFenetre();
    this.jeu.suivre();
    if (this.jeu.pisteDuClavier() !== this.pisteDite) atelier.claviers.direPiste();
    this.allumerBientot();
  }

  private readonly prendre = (m: MessageDuMoteur): void => {
    switch (m.type) {
      case 'midi_ports':
        this.voirLesPorts(m);
        break;
      case 'surface_midi':
        this.entendre(m);
        break;
      case 'note_jouee':
        // Celles d'un clavier MIDI seulement : un pad de l'APC en vue Notes passe par l'app.
        if (m.midi === 1 && m.tranche !== BATTERIE) this.voirLaTouche(m.note, m.velocite > 0);
        if (m.midi === 1) this.recevoir({ sorte: 'touche', piste: m.tranche, note: m.note, velocite: m.velocite });
        break;
      default:
        break;
    }
  };

  private voirLaTouche(note: number, tenue: boolean): void {
    const autres = this.touches.filter((n) => n !== note);
    if (tenue || autres.length !== this.touches.length) this.touches = tenue ? [...autres, note] : autres;
  }

  /** Le moteur est tombé, ou un autre arrive : il ne sait rien, et plus rien n'est tenu. */
  private moteurNeuf(): void {
    for (const a of APPAREILS) this.rendre(a);
    this.ports = null;
    this.presents = AUCUN;
    this.touches = [];
    this.dites = {};
    this.pisteDite = -1;
    // Avant le projet, donc avant midi_lire : aucun pad ne jouera de note en attendant.
    this.direLesRoles();
    this.jeu.suivre();
  }

  /** Dit au moteur le rôle de chaque entrée connue, s'il ne le sait pas déjà. */
  private direLesRoles(): void {
    for (const [id, nom] of Object.entries(this.choix.connus)) {
      const l = roleDeLEntree(id, nom, this.choix);
      const cle = JSON.stringify(l);
      if (this.dites[id] !== cle && atelier.magasin.envoyer(...l)) this.dites[id] = cle;
    }
  }

  private voirLesPorts(m: MsgMidiPorts): void {
    const premiers = this.ports === null;
    this.ports = m;
    const connus = reconnues(this.choix.connus, m);
    if (connus !== this.choix.connus) this.choisir({ connus });
    const avant = this.presents;
    const deja = APPAREILS.filter((a) => this.jeu.branche(a));
    this.accorder(!premiers);
    // Un appareil a pu s'en aller et revenir entre deux nouvelles : éteint, il doit tout rapprendre.
    for (const a of deja) {
      if (!this.jeu.branche(a) || !memeAppareil(avant[a], this.presents[a])) continue;
      this.jeu.saluer(a);
      this.allumerBientot();
    }
  }

  /** Accorde ce dont on se sert à ce qui est branché et aux réglages. */
  private accorder(dire = false): void {
    const avant = this.presents;
    const presents = presentsDans(this.ports);
    this.presents = presents;
    this.direLesRoles();
    for (const a of APPAREILS) {
      const change = !memeAppareil(avant[a], presents[a]);
      if (dire && change && (avant[a] === null) !== (presents[a] === null))
        atelier.annoncer(MANETTES.annonces[presents[a] === null ? 'parti' : 'arrive'](a));
      const sert = this.choix.utilises[a] && presents[a] !== null;
      if (sert && (change || !this.jeu.branche(a))) {
        this.rendre(a);
        this.jeu.brancher(a);
        this.suivreLApp();
      } else if (!sert && this.jeu.branche(a)) {
        this.rendre(a);
        this.envoyer(a, bout(ADIEU[a]));
      }
    }
  }

  /** Cet appareil n'est plus là, au besoin en plein geste : ce qu'il tenait se rend. */
  private rendre(a: NomAppareil): void {
    // Débranché touche enfoncée, il ne dira jamais qu'elle se lève.
    if (a === 'minilab') this.touches = [];
    if (this.jeu.branche(a)) {
      this.jeu.debrancher(a);
      this.suivreLApp();
    }
    this.envoyees[a] = undefined;
    this.montrees = { ...this.montrees, [a]: [] };
    this.derniers = { ...this.derniers, [a]: null };
  }

  // --- Ce qui arrive ---------------------------------------------------------------------------------------

  private entendre(m: MsgSurfaceMidi): void {
    const nom = this.ports?.entrees.find((e) => e.id === m.entree)?.nom;
    const port = nom === undefined ? null : reconnaitre(nom);
    if (port === null || !this.jeu.branche(port.appareil)) return;
    const ev = depuisOctets(port, m.message, m.heure * 1000);
    const commande = ev !== null && 'canal' in ev ? this.jeu.commandeDe(ev) : null;
    this.derniers = { ...this.derniers, [port.appareil]: { octets: Array.from(m.message), commande } };
    if (ev !== null) this.recevoir(ev);
  }

  private recevoir(ev: Evenement): void {
    // La fenêtre a pu changer sans que l'effet soit encore passé.
    this.suivreLaFenetre();
    const avant = this.jeu.programme;
    this.jeu.recevoir(ev);
    // Le message suivant du même lot doit voir ce que celui-ci a changé.
    this.suivreLApp();
    if (this.jeu.programme === 'arturia' && avant !== 'arturia') atelier.annoncer(MANETTES.annonces.programme);
  }

  // --- Les lumières ----------------------------------------------------------------------------------------

  private envoyer(a: NomAppareil, messages: Uint8Array): boolean {
    const sortie = this.presents[a]?.sortie ?? null;
    return sortie !== null && atelier.magasin.envoyer({ type: 'midi_envoyer', id: sortie, messages });
  }

  /** Les lumières partiront à la fin de la tâche en cours, ou dès que l'appareil peut en prendre d'autres. */
  private allumerBientot(): void {
    if (this.lumierePrevue || !APPAREILS.some((a) => this.jeu.branche(a))) return;
    this.lumierePrevue = true;
    this.horloge.bientot(() => this.allumer());
  }
  private allumer(): void {
    const reste = this.derniereLumiere + ENTRE_DEUX_LUMIERES - this.horloge.maintenant();
    if (reste > 0) {
      this.horloge.plusTard(Math.ceil(reste), () => this.allumer());
      return;
    }
    this.lumierePrevue = false;
    const apres = this.jeu.lumieres();
    for (const a of APPAREILS) {
      if (!this.jeu.branche(a)) continue;
      const ecart = ecartDesLumieres(this.envoyees[a], apres[a]);
      if (ecart.length === 0) continue;
      this.derniereLumiere = this.horloge.maintenant();
      if (this.envoyer(a, bout(ecart))) this.envoyees[a] = apres[a];
      this.montrees = { ...this.montrees, [a]: apres[a] };
    }
  }
}

/** Ceux de l'app : entree.ts les branche. */
export const manettes = new Manettes();
