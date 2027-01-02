// Ce que lit COMPOSE : la section choisie, qui tourne (LOOP), ou le morceau d'un bout à l'autre (SONG).
//
//   lecture.mode               'loop' ou 'song' ; se change à l'arrêt comme en jouant
//   lecture.aller(2)           passe à cette section, à la barre ; à l'arrêt, c'est d'elle qu'on partira
//   lecture.joue               la section qu'on entend ; null : à l'arrêt
//   lecture.attend             celle qui attend la barre, et dans combien de temps elle part ; null : aucune
//   lecture.avance             où l'on en est dans celle qu'on entend, de 0 à 1 ; la lire redessine à chaque image
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';

class Lecture {
  mode = $state.raw<'loop' | 'song'>('loop');

  readonly joue = $derived.by((): number | null =>
    atelier.joue && live.moment.quoi !== 'arret' ? live.moment.scene : null,
  );
  private readonly quiAttend = $derived(this.joue === null ? null : atelier.demandee);
  get attend(): { readonly section: number; readonly temps: number } | null {
    return this.quiAttend === null ? null : { section: this.quiAttend, temps: 4 };
  }
  get avance(): number {
    return this.joue === null ? 0 : live.moment.avance;
  }

  aller(section: number): void {
    if (this.joue !== null && section !== this.joue) atelier.lancerScene(section);
  }
}
export const lecture = new Lecture();
