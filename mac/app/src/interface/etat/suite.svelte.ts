// La suite d'accords qu'on entend, et d'où elle se compte (modele/suites.ts) : ce que demande tout ce qui lit un accord ou un pas
// à la place où en est la lecture.
//
//   ouSuite()          en jouant : celle de la section qu'on entend, et où elle a commencé, en impulsions depuis le début du
//                      morceau ; à l'arrêt, celle de la section d'où l'on repartirait, comptée de zéro
//   ouSection()        la section qu'on entend, par son rang : celle dont ouSuite() dit la suite
//   ouSuiteA(pas)      celle qui jouait à cette place (en doubles croches), pour une note jouée il y a un instant : la section a
//                      pu changer entre-temps. Après la barre qui vient, celle qui suit
//
//   ouDansCetteLecture()  la même question, à garder avec une note : CAPTURE se touche après l'arrêt, ou la lecture relancée
//   sceneA(pas), sceneDansCetteLecture()  les mêmes, pour la scène : c'est dans elle que la note s'écrit
//   sousLaSuite(p, d)  ce morceau et cette place, tels que les lit un dessin du Pupitre, qui ne sait que la suite A ;
//                      surLaSection(page) fait de même d'une de ses pages
//
// « motifs » dit en plus d'où se comptent les pas : du début du morceau, ou de la section quand elles repartent.
import type { MessageDuMoteur } from '../../pont/api';
import { IMPULSIONS, placeDeSuite, vueDUnTrait, type PlaceDeSuite, type Projet } from '../../modele';
import type { Page } from '../pupitre/pages';
import { atelier } from './atelier.svelte';
import { magasin } from './magasin.svelte';

const PAS_PAR_MESURE = 16;
const PAS_EN_IMPULSIONS = IMPULSIONS.mesure / PAS_PAR_MESURE;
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

/** Une lecture, d'un départ à l'arrêt : les sections qu'on y a entendues. Ce qu'on y a joué la garde, pour s'écrire plus tard. */
class UneLecture {
  private passees: readonly Passee[] = [];
  private jusqua = FIN_INCONNUE;
  private suivante = 0;

  get derniere(): Passee | undefined {
    return this.passees.at(-1);
  }
  /** On entend cette scène, partie à cette mesure ; elle finit à « jusqua », et celle-là la suivra. */
  noter(la: Passee, jusqua: number, suivante: number): void {
    const avant = this.derniere?.mesure === la.mesure ? this.passees.slice(0, -1) : this.passees;
    this.passees = [...avant.slice(1 - RETENUES), la];
    [this.jusqua, this.suivante] = [jusqua, suivante];
  }
  private la(pas: number): Passee | null {
    const mesure = Math.floor(pas / PAS_PAR_MESURE + 1e-6);
    const { derniere } = this;
    if (derniere === undefined) return null;
    if (mesure >= this.jusqua) return { scene: this.suivante, mesure: this.jusqua };
    return this.passees.findLast((x) => x.mesure <= mesure) ?? derniere;
  }
  readonly a = (pas: number): PlaceDeSuite => {
    const la = this.la(pas);
    return la === null ? suites.ici : placeDeSuite(atelier.projet, la.scene, la.mesure);
  };
  readonly scene = (pas: number): number => this.la(pas)?.scene ?? suites.scene;
}

class Suites {
  lecture = new UneLecture();
  private lit = false;

  // Un nombre chacun : ce qui les lit ne se refait qu'au changement de section, pas à chaque position.
  private readonly enLecture = $derived.by(() => atelier.joue && atelier.ecoute === null);
  // À l'arrêt : celle que jouerait « lire », la boucle ou le morceau, selon le lieu où l'on est.
  readonly scene = $derived.by((): number =>
    this.enLecture || !atelier.meneLeMorceau ? (magasin.position?.scene ?? 0) : atelier.reprise.scene,
  );
  private readonly mesure = $derived.by((): number => (this.enLecture ? (magasin.tours?.depuis ?? 0) : 0));
  readonly ici = $derived.by((): PlaceDeSuite => placeDeSuite(atelier.projet, this.scene, this.mesure));

  /** Tout se note à « position », d'après le dernier « tours » : en s'arrêtant, le moteur remet « tours » à zéro avant de dire
   * l'arrêt, et ce zéro-là n'est celui d'aucune section. */
  readonly entendre = (m: MessageDuMoteur): void => {
    if (m.type !== 'position') return;
    if (m.lecture !== 1) {
      this.lit = false;
      return;
    }
    if (!this.lit) this.lecture = new UneLecture();
    this.lit = true;
    const { depuis, jusqua } = magasin.tours ?? { depuis: 0, jusqua: FIN_INCONNUE };
    // « position » a pu passer la barre, ou revenir en arrière, avant que « tours » le dise : au prochain.
    if (m.mesure >= jusqua || m.mesure < depuis) return;
    if (depuis < (this.lecture.derniere?.mesure ?? 0)) this.lecture = new UneLecture();
    this.lecture.noter({ mesure: depuis, scene: m.scene }, jusqua, this.quiSuit(m.scene));
  };
  /** Un moteur neuf : il n'a encore rien joué. */
  readonly oublier = (): void => {
    this.lecture = new UneLecture();
    this.lit = false;
  };
  private quiSuit(scene: number): number {
    const dite = atelier.joueLeMorceau ? atelier.deroule?.suivante : magasin.position?.scene_suivante;
    return dite === undefined || dite === AUCUNE ? scene : dite;
  }
}
const suites = new Suites();
magasin.entendre(suites.entendre);
magasin.auChangement(suites.oublier);

export const ouSuite = (): PlaceDeSuite => suites.ici;
/** La section elle-même, par son rang. */
export const ouSection = (): number => suites.scene;
export const ouSuiteA = (pas: number): PlaceDeSuite => suites.lecture.a(pas);
/** La même question, gardée avec ce qu'on joue maintenant : elle vaut encore une fois la lecture arrêtée, ou une autre partie. */
export const ouDansCetteLecture = (): ((pas: number) => PlaceDeSuite) => suites.lecture.a;
export const sceneA = (pas: number): number => suites.lecture.scene(pas);
export const sceneDansCetteLecture = (): ((pas: number) => number) => suites.lecture.scene;
/** Ce morceau, pour qui compte tout d'un trait et ne lit que la suite A : elle y est celle qu'on entend. À regarder, jamais à
 * écrire. Un morceau sans section à part se rend tel quel. */
export const sousSesAccords = (p: Projet): Projet => vueDUnTrait(p, suites.ici);
/** Le même, et la place où il s'y lit. */
export function sousLaSuite<D extends { readonly pas: number }>(p: Projet, d: D): readonly [Projet, D] {
  const { motifs } = suites.ici;
  return [sousSesAccords(p), motifs === 0 ? d : { ...d, pas: Math.max(d.pas - motifs / PAS_EN_IMPULSIONS, 0) }];
}
/** Ce morceau, tel qu'on regarde cette section d'en bas, comptée de son premier pas : une grille, des pads. */
export const sousLesSiens = (p: Projet): Projet => vueDUnTrait(p, { suite: suites.ici.suite, depuis: 0, motifs: 0 });
/** Une page du Pupitre dont le dessin lit un accord ou les pas : sous ceux de la section qu'on entend. */
export function surLaSection(page: Page): Page {
  const { etat, pas } = page;
  const dessus: Page = { ...page, etat: (p, d) => etat(...sousLaSuite(p, d)) };
  return pas === undefined ? dessus : { ...dessus, pas: (p, d) => pas(...sousLaSuite(p, d)) };
}
