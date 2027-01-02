// Où en est le tour en six gestes (S829). Le morceau d'exemple est prêté à la place du nôtre (atelier.preter) ; tant que
// le tour dure, on relève dix fois par seconde où est la cible de l'étape et si son geste est fait. L'étape suivante
// attend que la main soit levée. Ce qui reste d'un tour : qu'on l'a vu, et l'étape où on l'a quitté (localStorage).
import { untrack } from 'svelte';

import { atelier } from '../../etat/atelier.svelte';
import { TOUR } from '../../textes/compose-tour';
import { compose } from '../compose/etat.svelte';
import { lecture } from '../compose/lecture.svelte';
import { ecran } from '../ecran.svelte';
import { bureau } from '../etat.svelte';
import { chansons, montrerLesMorceaux } from '../feuilles/songs/etat.svelte';
import { tracer } from '../mouvement';
import { quelle } from '../quelle.svelte';
import { lExemple } from './exemple';
import { ETAPES, faite, viser, type Releve, type Vise } from './loi';

/** Le tour a été montré : il ne part plus de lui-même. */
export const VU = 'tour.vu';
/** Le rang de l'étape où on l'a quitté ; 0 : il reprend au début. */
export const QUITTE = 'tour.etape';
/** Ce qui se trace quand le trait change de cible. */
export const TRAIT = 'tour';
const RYTHME = 100;

const lu = (cle: string): string | null => {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
};
const noter = (cle: string, valeur: string): void => {
  try {
    localStorage.setItem(cle, valeur);
  } catch {
    // Un rangement plein : on reverra le tour.
  }
};

function releve(): Releve {
  const p = atelier.projet;
  const la = bureau.lieu === 'compose';
  return {
    joue: atelier.joue,
    pas: JSON.stringify(p.pistes.map((x) => x && [x.pas, x.futs.map((f) => f.frappes)])),
    sons: JSON.stringify(p.pistes.map((x) => x && [x.son.nom, x.son.origine])),
    reglages: JSON.stringify([
      p.pistes.map((x) => x && { ...x, pas: null, futs: x.futs.map((f) => ({ ...f, frappes: null })) }),
      p.retours,
      p.general,
      p.morceau,
    ]),
    demandee: atelier.sceneQuiPart() ?? (la ? (lecture.attend?.section ?? null) : null),
    reprise: atelier.reprise.scene,
    section: la ? compose.section : null,
    exporte: atelier.exporte,
  };
}

class Tour {
  /** Le rang de l'étape ; ETAPES.length : le dernier mot ; null : pas de tour. */
  etape = $state<number | null>(null);
  /** Ce que montre le trait. */
  vise = $state.raw<Vise | null>(null);

  private avant: Releve | null = null;
  /** Le geste est fait : la suite attend que la main soit levée. */
  private atteinte = false;
  private enRoute = false;
  private parti = false;
  private rendre: (() => void) | null = null;
  /** La feuille des morceaux était ouverte : sur les cinq départs, ou non ; null : elle ne l'était pas. */
  private morceaux: boolean | null = null;
  private minuterie: ReturnType<typeof setInterval> | undefined;
  private finir_: (() => void) | null = null;

  /** La fenêtre vient d'arriver : au premier lancement, le tour part de lui-même. Un essai le demande (ATELIER_TOUR). */
  auLancement(): void {
    if (this.parti) return;
    this.parti = true;
    if (window.atelier.menu?.tour === true && lu(VU) === null) void this.commencer();
  }

  /** Le début, ou l'étape où on l'a quitté ; déjà là, rien. */
  async commencer(): Promise<void> {
    if (this.etape !== null || this.enRoute) return;
    this.enRoute = true;
    try {
      quelle.montrer('neuve');
      const exemple = await lExemple(bureau.lieu === 'compose' ? 'compose' : 'compo');
      atelier.arreter();
      const morceaux = bureau.feuille === 'songs' ? chansons.neuf : null;
      bureau.fermer();
      const rendre = await atelier.preter(exemple, TOUR.pasEnregistre);
      if (rendre === null) {
        if (morceaux !== null) montrerLesMorceaux(morceaux);
        return;
      }
      noter(VU, '1');
      this.rendre = rendre;
      this.morceaux = morceaux;
      // La demande d'export peut être reprise aussitôt (la boîte refermée) : on ne l'attend pas du relevé.
      this.finir_ = $effect.root(() => {
        $effect(() => {
          if (atelier.exporte && ETAPES[untrack(() => this.etape) ?? -1] === 'exporter') this.atteinte = true;
        });
      });
      const quitte = Number(lu(QUITTE) ?? 0);
      this.passer(Number.isInteger(quitte) && quitte >= 0 && quitte < ETAPES.length ? quitte : 0);
      this.minuterie = setInterval(() => this.voir(), RYTHME);
    } finally {
      this.enRoute = false;
    }
  }

  private passer(rang: number): void {
    this.etape = rang;
    this.atteinte = false;
    this.avant = releve();
    this.vise = null;
    noter(QUITTE, String(rang < ETAPES.length ? rang : 0));
    this.voir();
  }

  private voir(): void {
    const rang = this.etape;
    if (rang === null) return;
    // Un autre morceau vient de s'ouvrir : le tour s'arrête là, et lui reste.
    if (!atelier.enVisite) return this.oublier();
    const etape = ETAPES[rang];
    if (etape === undefined) {
      if (this.vise !== null) this.vise = null;
      return;
    }
    const ici = releve();
    if (etape === 'reglage' && this.avant !== null && ici.sons !== this.avant.sons) this.avant = ici;
    else if (this.avant !== null && faite(etape, this.avant, ici)) this.atteinte = true;
    if (this.atteinte && ecran.souris.tient === null) return this.passer(rang + 1);
    const q = viser(ecran.cibles, etape, ecran.place.droite?.x ?? ecran.place.L / 2, bureau.lieu);
    const v = this.vise;
    if (q?.nom === v?.nom && q?.x === v?.x && q?.y === v?.y && q?.l === v?.l && q?.h === v?.h) return;
    this.vise = q;
    if (q !== null && q.nom !== v?.nom) tracer(TRAIT);
  }

  /** Laisse le tour là : le morceau d'avant revient. */
  sauter(): void {
    if (this.etape !== null) this.finir();
  }

  /** Le morceau d'avant revient, comme on l'avait laissé. */
  finir(): void {
    const { rendre, morceaux } = this;
    this.oublier();
    atelier.arreter();
    bureau.fermer();
    rendre?.();
    if (morceaux !== null) montrerLesMorceaux(morceaux);
  }

  private oublier(): void {
    clearInterval(this.minuterie);
    this.finir_?.();
    this.finir_ = null;
    this.rendre = null;
    this.morceaux = null;
    this.avant = null;
    this.etape = null;
    this.vise = null;
  }
}

export const tour = new Tour();
