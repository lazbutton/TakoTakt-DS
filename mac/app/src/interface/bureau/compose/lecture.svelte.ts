// Ce que lit COMPOSE : la section choisie, qui tourne (LOOP), ou le morceau d'un bout à l'autre (SONG).
//
//   lecture.mode               'loop' ou 'song' ; se change à l'arrêt comme en jouant
//   lecture.aller(2)           passe à cette section, à la barre ; à l'arrêt, c'est d'elle qu'on partira
//   lecture.joue               la section qu'on entend ; null : à l'arrêt
//   lecture.attend             celle qui attend la barre, et dans combien de temps elle part ; null : aucune
//   lecture.avance             où l'on en est dans celle qu'on entend, de 0 à 1 ; la lire redessine à chaque image
//
// Tout passe par le déroulé du moteur (le morceau, scène après scène). LOOP le lui fait tenir sur la section qui joue
// (« partie_tenue », ../../etabli/boucle.svelte.ts) : la page ne relance rien, et la section tourne encore dans MIX. SONG le
// laisse aller. « Lire », d'où qu'il vienne (la barre, l'espace, un contrôleur), part du début de la section qu'on montre.
//
// Elle mène depuis COMPOSE, et dans MIX, tant qu'on ne passe ni par LIVE, ni par l'ancienne page : eux lisent comme ils ont
// toujours lu.
import { untrack } from 'svelte';

import { partieQuiTourne } from '../../etabli/boucle.svelte';
import { battement } from '../../etabli/battement.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { bureau } from '../etat.svelte';
import { avantLaScene } from '../live/attente.svelte';
import { compose } from './etat.svelte';
import { laMain } from './main.svelte';
import { Suivie } from './suivie';

/** Une mesure : ses pas, ses temps. */
const [PAS, TEMPS] = [16, 4] as const;
const borne = (x: number): number => Math.min(Math.max(x, 0), 1);

class Lecture {
  private choisi = $state.raw<'loop' | 'song'>('loop');
  /** COMPOSE mène la lecture (plus haut). */
  private mene = $state.raw(false);
  /** On a déjà vu un lieu. */
  private venu = false;
  /** Celle qu'on a demandée et qu'on n'entend pas encore : elle attend dès le clic, avant que le moteur l'ait dit. */
  private voulue = $state.raw<number | null>(null);

  /** Là où LOOP et SONG agissent : la barre ne les montre qu'alors. */
  get menee(): boolean {
    return this.mene;
  }

  get mode(): 'loop' | 'song' {
    return this.choisi;
  }
  set mode(m: 'loop' | 'song') {
    this.choisi = m;
  }

  readonly joue = $derived.by((): number | null =>
    atelier.joue && atelier.ecoute === null && live.moment.quoi !== 'arret' ? live.moment.scene : null,
  );
  // Deux nombres, et non leur paire : elle ne change qu'au temps, et ne refait ce qui la lit qu'au temps.
  private readonly quiAttend = $derived.by((): number | null => {
    if (this.joue === null) return null;
    return atelier.demandee ?? (this.voulue === this.joue ? null : this.voulue);
  });
  /** Ce qui joue est la boucle d'avant (lue dans COMPO, ou un morceau neuf) : elle reste sur sa scène, quoi qu'on dise. */
  private readonly enBoucle = $derived(this.joue !== null && live.moment.quoi === 'boucle');
  private readonly dansTant = $derived.by((): number => {
    const { position } = magasin;
    if (this.quiAttend === null || position === null) return 0;
    const faits = Math.floor((Math.max(position.pas_morceau, 0) % PAS) / (PAS / TEMPS));
    return (avantLaScene() ?? 1) * TEMPS - faits;
  });
  readonly attend = $derived.by((): { readonly section: number; readonly temps: number } | null =>
    this.quiAttend === null ? null : { section: this.quiAttend, temps: this.dansTant },
  );
  get avance(): number {
    if (this.joue === null) return 0;
    const { avance, mesures } = live.moment;
    // Le moteur parle soixante fois par seconde, et par à-coups : entre deux fois, la même avance douce que les dessins.
    const dite = magasin.position?.pas_morceau ?? 0;
    return borne(avance + ((battement.direct?.pas ?? dite) - dite) / (PAS * mesures));
  }

  aller(section: number): void {
    const { joue } = this;
    // À l'arrêt, « lire » partira d'elle : rien à demander au moteur.
    if (joue === null) return;
    const attend = atelier.sceneQuiPart();
    if (section === joue) {
      // On revient à celle qu'on entend : ce qui attendait n'attend plus (redemandée, une scène s'annule).
      this.voulue = null;
      if (attend !== null) atelier.lancerScene(attend);
      return;
    }
    this.voulue = section;
    if (attend !== section) atelier.lancerLaSection(section);
  }

  /** La fenêtre l'appelle dans un effet, une fois : ce qui suit ne dépend pas de ce qu'elle montre. */
  suivre(): () => void {
    const fins = [
      partieQuiTourne.suivre(),
      $effect.root(() => {
        $effect(() => {
          const { lieu, classique } = bureau;
          untrack(() => {
            if (classique || lieu === 'live') this.mene = false;
            // L'app rouverte dans MIX y lit déjà comme COMPOSE ; en y venant de LIVE, comme lui.
            else if (lieu === 'compose' || !this.venu) this.mene = true;
            this.venu = true;
          });
        });
        $effect(() => (this.mene ? untrack(() => atelier.menerLeMorceau(() => compose.section)) : undefined));
        $effect(() => {
          if (!this.mene) return;
          partieQuiTourne.partout = true;
          partieQuiTourne.oui = this.choisi === 'loop';
          return () => void (partieQuiTourne.partout = partieQuiTourne.oui = false);
        });
        $effect(() => {
          const { joue } = this;
          if (this.mene) untrack(() => this.arriver(joue));
        });
        $effect(() => {
          if (this.mene && !this.occupee) untrack(() => this.montrer(this.suivie.refermer(this.joue, compose.section)));
        });
        // En SONG, le morceau reprend à la mesure où en était la boucle.
        $effect(() => {
          if (!this.mene || this.choisi === 'loop' || !this.enBoucle) return;
          untrack(() => atelier.lireLeMorceau(live.moment.scene, live.moment.mesure - 1));
        });
        // À l'arrêt, ce qui dit d'où l'on repartira (la barre, LIVE) le dit d'elle.
        $effect(() => {
          const { section } = compose;
          if (!this.mene || atelier.joue) return;
          const { scene, mesure } = atelier.reprise;
          if (scene !== section || mesure !== 0) untrack(() => atelier.partirDe(section));
        });
      }),
    ];
    return () => fins.forEach((f) => f());
  }
  /** Ce qu'on entend vient de changer. */
  private arriver(joue: number | null): void {
    if (joue === null || joue === this.voulue) this.voulue = null;
    // La page suit : le morceau qui passe à la suivante, ou une scène lancée d'ailleurs. Celle qu'on a demandée y est déjà.
    else if (this.voulue === null) this.montrer(this.suivie.passer(joue, compose.section, this.occupee));
  }
  private readonly suivie = new Suivie();
  private get occupee(): boolean {
    return laMain.tient;
  }
  private montrer(section: number | null): void {
    if (section !== null) compose.montrer(section);
  }
}
export const lecture = new Lecture();
