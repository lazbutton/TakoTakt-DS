// La suite d'accords qu'on entend, et d'où elle se compte (modele/suites.ts) : ce que demande tout ce qui lit un accord ou un pas
// à la place où en est la lecture.
//
//   ouSuite()          en jouant : celle de la section qu'on entend, et où elle a commencé, en impulsions depuis le début du
//                      morceau ; à l'arrêt, celle de la section d'où l'on repartirait, comptée de zéro
//   ouSuiteA(pas)      celle qui jouait à cette place (en doubles croches), pour une note jouée il y a un instant : la section a
//                      pu changer entre-temps. Après la barre qui vient, celle qui suit
//
// « motifs » dit en plus d'où se comptent les pas : du début du morceau, ou de la section quand elles repartent.
import type { MessageDuMoteur } from '../../pont/api';
import { placeDeSuite, type PlaceDeSuite } from '../../modele';
import { atelier } from './atelier.svelte';
import { magasin } from './magasin.svelte';

const PAS_PAR_MESURE = 16;
/** La boucle tourne, aucune scène n'attend : on ne sait pas où elle finira. */
const FIN_INCONNUE = 65_535;
const AUCUNE = 255;
/** Combien de sections passées on retient : une note attend au plus quelques pas avant de s'écrire. */
const RETENUES = 32;

interface Passee {
  /** La mesure du morceau où elle est partie. */
  readonly mesure: number;
  readonly scene: number;
}

class Suites {
  private passees: readonly Passee[] = [];
  private jusqua = FIN_INCONNUE;
  private lit = false;

  // Un nombre chacun : ce qui les lit ne se refait qu'au changement de section, pas à chaque position.
  private readonly enLecture = $derived.by(() => atelier.joue && atelier.ecoute === null);
  // À l'arrêt : la scène où le morceau s'est arrêté ; s'il n'a pas été lu, celle de la boucle.
  private readonly scene = $derived.by((): number =>
    this.enLecture || atelier.deroule === null ? (magasin.position?.scene ?? 0) : atelier.reprise.scene,
  );
  private readonly mesure = $derived.by((): number => (this.enLecture ? (magasin.tours?.depuis ?? 0) : 0));
  readonly ici = $derived.by((): PlaceDeSuite => placeDeSuite(atelier.projet, this.scene, this.mesure));

  readonly entendre = (m: MessageDuMoteur): void => {
    if (m.type === 'tours') {
      this.jusqua = m.jusqua;
      const derniere = this.passees.at(-1);
      if (derniere !== undefined && m.depuis < derniere.mesure) this.passees = [];
      if (derniere?.mesure !== m.depuis)
        this.passees = [...this.passees.slice(1 - RETENUES), { mesure: m.depuis, scene: derniere?.scene ?? 0 }];
      return;
    }
    if (m.type !== 'position') return;
    // Une lecture neuve. (À l'arrêt, on garde : la prise qu'on vient de finir s'écrit encore.)
    if (m.lecture === 1 && !this.lit) this.passees = [];
    this.lit = m.lecture === 1;
    // « position » a pu passer la barre avant que « tours » le dise : la section d'avant garde la sienne.
    if (!this.lit || m.mesure >= this.jusqua) return;
    const mesure = this.passees.at(-1)?.mesure ?? magasin.tours?.depuis ?? 0;
    this.passees = [...this.passees.slice(0, -1), { mesure, scene: m.scene }];
  };

  a(pas: number): PlaceDeSuite {
    const mesure = Math.floor(pas / PAS_PAR_MESURE + 1e-6);
    const derniere = this.passees.at(-1);
    if (derniere === undefined) return this.ici;
    if (mesure >= this.jusqua && this.jusqua > derniere.mesure)
      return placeDeSuite(atelier.projet, this.quiSuit(derniere.scene), this.jusqua);
    const la = this.passees.findLast((x) => x.mesure <= mesure) ?? derniere;
    return placeDeSuite(atelier.projet, la.scene, la.mesure);
  }
  private quiSuit(scene: number): number {
    const dite = atelier.joueLeMorceau ? atelier.deroule?.suivante : magasin.position?.scene_suivante;
    return dite === undefined || dite === AUCUNE ? scene : dite;
  }
}
const suites = new Suites();
magasin.entendre(suites.entendre);

export const ouSuite = (): PlaceDeSuite => suites.ici;
export const ouSuiteA = (pas: number): PlaceDeSuite => suites.a(pas);
