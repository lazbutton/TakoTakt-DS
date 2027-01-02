// Le projet ouvert et son histoire : faire, annuler, rétablir. Chaque pas rend les messages à envoyer au moteur.
import type { MessageVersMoteur } from '../gen/protocole';
import { compiler, compilerEcart, compilerOperation } from './compiler';
import { RIEN_NE_MANQUE, type Machine } from './imprimer';
import { NOMBRES } from '../gen/registre';
import { appliquer, deplacer, differences, type Operation } from './operations';
import { pluginDe, type Json, type Projet } from './projet';

interface Entree {
  /** Un numéro par état : il dit si le projet est celui qui est enregistré. */
  readonly etat: number;
  readonly refaire: Operation;
  readonly defaire: Operation;
  /** Qui était à chaque place des scènes, avant et après (Historique.scenes). */
  readonly scenes: readonly [avant: readonly number[], apres: readonly number[]];
  /** Ce qui a été demandé, pour le dire à l'écran : pour un geste, sa première opération. */
  readonly quoi: Operation;
}

interface Geste {
  readonly nom: string;
  avant: Projet;
  readonly scenes: readonly number[];
  readonly quoi: Operation;
  /** Son entrée est en haut de la pile ; pas quand il est revenu à son départ. */
  pose: boolean;
}

export type Messages = readonly MessageVersMoteur[];

/** Ceux qu'ont les scènes d'un morceau ouvert ; une scène neuve prend le suivant, jamais un qui a servi. */
const LES_PREMIERS: readonly number[] = Array.from({ length: NOMBRES.scenes }, (_, k) => k);
let suivant = NOMBRES.scenes;
/** Qui est à chaque place, après cette opération : déplacée, une scène garde son numéro ; retirée, elle le perd. */
function apresElle(o: Operation, scenes: readonly number[]): readonly number[] {
  switch (o.op) {
    case 'deplacer_scene':
      return deplacer(scenes, o.de, o.vers);
    case 'inserer_scene':
      return scenes.slice(0, -1).toSpliced(o.rang, 0, suivant++);
    case 'retirer_scene':
      return [...scenes.toSpliced(o.rang, 1), suivant++];
    case 'ensemble':
      return o.operations.reduce((l, x) => apresElle(x, l), scenes);
    default:
      return scenes;
  }
}

export class Historique {
  private passe: Entree[] = [];
  private avenir: Entree[] = [];
  private geste: Geste | null = null;
  private dernierEtat = 0;
  /** L'état d'avant la plus ancienne entrée. */
  private base = 0;
  private enregistre: number;
  /** Le numéro de la scène de chaque place. Il la suit quand elle se déplace, et revient avec elle quand on défait : qui a
   * gardé le sien la retrouve, où qu'elle soit. Il ne s'écrit pas. */
  private qui: readonly number[] = LES_PREMIERS;

  /** enregistre : faux pour un projet neuf ou importé, qui n'a pas encore de fichier. */
  constructor(
    private courant: Projet,
    enregistre = true,
    private readonly limite = 10_000,
  ) {
    this.enregistre = enregistre ? 0 : -1;
  }

  get projet(): Projet {
    return this.courant;
  }
  get scenes(): readonly number[] {
    return this.qui;
  }

  /** Les messages du projet entier : à l'ouverture, ou quand le moteur est relancé. */
  tout(): Messages {
    return compiler(this.courant, this.machine);
  }

  /** Ce que cette machine sait jouer : un bras à qui il manque un plugin y joue son impression (imprimer.ts). */
  private machine = RIEN_NE_MANQUE;
  /** Elle change : ce qu'il faut en dire au moteur, qui a déjà le morceau. */
  jouerSur(machine: Machine): Messages {
    const avant = this.machine;
    this.machine = machine;
    return avant === machine ? [] : compilerEcart(this.courant, this.courant, machine, avant);
  }

  /** Fait une opération. Celles d'un même geste, à la suite, s'annulent d'un coup : donner le même nom à toutes
   * (un par appui), et finirGeste au relâchement. */
  faire(o: Operation, geste?: string): Messages {
    const { projet, inverse, messages } = compilerOperation(this.courant, o, this.machine);
    if (geste === undefined || this.geste?.nom !== geste) this.geste = null;
    if (projet === this.courant) return [];
    const [avant, scenes] = [this.courant, this.qui];
    this.courant = projet;
    this.qui = apresElle(o, scenes);
    this.avenir = [];
    if (geste === undefined) {
      // Rétabli, ce qu'on a tourné chez un plugin doit lui revenir ; le garder, lui, ne dit rien au moteur.
      const duPlugin = o.op === 'garder_etat' || o.op === 'garder_bouton';
      const refaire: Operation = duPlugin ? { op: 'remettre', noeuds: differences(projet, avant) } : o;
      this.empiler({ etat: ++this.dernierEtat, refaire, defaire: inverse, scenes: [scenes, this.qui], quoi: o });
      return messages;
    }
    const g = (this.geste ??= { nom: geste, avant, scenes, quoi: o, pose: false });
    if (g.pose) this.passe.pop();
    const retour = differences(g.avant, projet);
    g.pose = retour.length > 0;
    if (g.pose) {
      const defaire: Operation = { op: 'remettre', noeuds: retour };
      const refaire: Operation = { op: 'remettre', noeuds: differences(projet, g.avant) };
      this.empiler({ etat: ++this.dernierEtat, refaire, defaire, scenes: [g.scenes, this.qui], quoi: g.quoi });
    }
    return messages;
  }

  /** Le doigt se lève : la suite sera une autre annulation. */
  finirGeste(): void {
    this.geste = null;
  }

  annuler(): Messages {
    this.geste = null;
    const e = this.passe.pop();
    if (e === undefined) return [];
    this.avenir.push(e);
    this.qui = e.scenes[0];
    return this.passer(e.defaire);
  }

  retablir(): Messages {
    this.geste = null;
    const e = this.avenir.pop();
    if (e === undefined) return [];
    this.passe.push(e);
    this.qui = e.scenes[1];
    return this.passer(e.refaire);
  }

  /** Ce qu'annulerait annuler (« Annuler : Coupure »), ou null. */
  get aAnnuler(): Operation | null {
    return this.passe.at(-1)?.quoi ?? null;
  }

  get aRetablir(): Operation | null {
    return this.avenir.at(-1)?.quoi ?? null;
  }

  /** Le projet diffère-t-il de son fichier ? */
  get modifie(): boolean {
    return this.etat !== this.enregistre;
  }

  /** Le projet vient d'être écrit dans son fichier. « enPassant » : l'app l'a fait d'elle-même (S650), le geste en cours
   * reste une seule annulation. */
  marquerEnregistre(enPassant = false): void {
    if (!enPassant) this.geste = null;
    this.enregistre = this.etat;
  }

  /** L'état de l'écran (l'onglet, le zoom) : il s'enregistre avec le projet, sans s'annuler ni le dire modifié. */
  noterEcran(cle: string, valeur: Json): void {
    this.geste = null;
    this.courant = { ...this.courant, ecran: { ...this.courant.ecran, [cle]: valeur } };
  }

  /** Ce que l'app apprend d'un plugin sans que personne n'y ait touché : son état tel qu'on vient de le poser, ou relu avant
   * d'enregistrer. Comme l'état de l'écran, il s'enregistre sans s'annuler ni dire le projet modifié. */
  completer(o: Extract<Operation, { op: 'garder_etat' }>): void {
    const avec = (p: Projet): Projet =>
      pluginDe(p, o.tranche, o.emplacement)?.id === o.id ? appliquer(p, o).projet : p;
    this.courant = avec(this.courant);
    // Le geste en cours ne l'a pas fait : le défaire ne l'emporte pas.
    if (this.geste !== null) this.geste.avant = avec(this.geste.avant);
  }

  private get etat(): number {
    return this.passe.at(-1)?.etat ?? this.base;
  }

  private passer(o: Operation): Messages {
    const { projet, messages } = compilerOperation(this.courant, o, this.machine);
    this.courant = projet;
    return messages;
  }

  private empiler(e: Entree): void {
    this.passe.push(e);
    if (this.passe.length > this.limite) this.base = this.passe.shift()?.etat ?? this.base;
  }
}
