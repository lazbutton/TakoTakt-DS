// TakoTakt Atelier : regroupe des messages en lots, soixante lots par seconde au plus. Il sert dans
// les deux sens : ce que l'interface envoie au moteur (un curseur qu'on tire donne des centaines de
// valeurs par seconde), et la télémétrie que le moteur envoie à l'interface.
//
//   - Au repos, un lot part tout de suite : à la fin de la tâche en cours, pour qu'un accord joué
//     d'un geste reste ensemble. Ensuite, un lot tous les soixantièmes de seconde au plus.
//   - Deux messages de même clé dans le même lot : le dernier remplace le premier, à sa place.
//   - Un message sans clé (null) ne se perd jamais, et rien ne le traverse : une valeur envoyée
//     après lui n'ira pas remplacer celle d'avant. « Coupure 300, pose un effet, coupure 500 »
//     arrive donc en entier et dans l'ordre.
//   - Un message pressé n'attend pas son soixantième : le lot part à la fin de la tâche en cours, avec ce qui
//     attendait devant lui.

/** Le temps vu du regroupeur : le vrai, ou celui qu'un essai fait avancer. */
export interface Horloge {
  /** En millisecondes. */
  maintenant(): number;
  /** À la fin de la tâche en cours. */
  bientot(faire: () => void): void;
  plusTard(ms: number, faire: () => void): void;
}

export const HORLOGE: Horloge = {
  maintenant: () => performance.now(),
  bientot: (faire) => queueMicrotask(faire),
  plusTard: (ms, faire) => void setTimeout(faire, ms),
};

export const LOTS_PAR_SECONDE = 60;
const INTERVALLE = 1000 / LOTS_PAR_SECONDE;

export class Regroupeur<M> {
  private lot: M[] = [];
  /** La place dans le lot de chaque clé, depuis le dernier message sans clé. */
  private places = new Map<string, number>();
  private dernier = -Infinity;
  private prevu = false;

  constructor(
    private readonly cle: (message: M) => string | null,
    private readonly partir: (lot: M[]) => void,
    private readonly horloge: Horloge = HORLOGE,
    private readonly presse: (message: M) => boolean = () => false,
  ) {}

  ajouter(message: M): void {
    const cle = this.cle(message);
    const place = cle === null ? undefined : this.places.get(cle);
    if (cle === null) this.places.clear();
    if (place === undefined) {
      if (cle !== null) this.places.set(cle, this.lot.length);
      this.lot.push(message);
    } else {
      this.lot[place] = message;
    }
    if (this.presse(message)) {
      // La minuterie qui attendait trouvera un lot vide, ou ce qui sera venu d'ici là.
      this.horloge.bientot(() => this.vraimentPartir());
      return;
    }
    if (this.prevu) return;
    this.prevu = true;
    this.horloge.bientot(() => this.tenter());
  }

  /** Fait partir tout de suite ce qui attend : avant une demande qui passe par un autre canal et en dépend. */
  presser(): void {
    this.vraimentPartir();
  }

  /** Oublie ce qui attend. */
  vider(): void {
    this.lot = [];
    this.places.clear();
  }

  private tenter(): void {
    // Une minuterie peut sonner un rien trop tôt : c'est l'heure qui décide, pas elle.
    const reste = this.dernier + INTERVALLE - this.horloge.maintenant();
    if (reste > 0) {
      this.horloge.plusTard(Math.ceil(reste), () => this.tenter());
      return;
    }
    this.prevu = false;
    this.vraimentPartir();
  }

  private vraimentPartir(): void {
    if (this.lot.length === 0) return;
    const lot = this.lot;
    this.vider();
    this.dernier = this.horloge.maintenant();
    this.partir(lot);
  }
}
