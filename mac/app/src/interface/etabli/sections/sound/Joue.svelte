<!-- Elle, à l'instrument de la piste : elle joue ce que joue la lecture ; à l'arrêt, la note qu'on vient de jouer. On la
     touche, et le son s'entend : plus à droite, plus haut, dans la gamme du morceau ; un kit, un fût après l'autre. -->
<script lang="ts">
  import { sorteDe } from '../../../../modele';
  import { gammeDe } from '../../../ecrans/morceau/gamme';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { pageDeQuiJoue } from '../../../pupitre/pages';
  import { battement } from '../../battement.svelte';
  import { DALLE, type Suite } from '../../brique';
  import Brique from '../../Brique.svelte';
  import { instrumentDe } from '../../pistes/loi';
  import type { Pose } from '../../places';
  import { nomCourt } from './ciel';

  const { pose, dire }: { pose: Pose; dire: string } = $props();

  const tranche = $derived(atelier.piste);
  const p = $derived(atelier.essai ?? atelier.projet);
  const instrument = $derived(instrumentDe(p, tranche));
  const page = $derived(instrument === null ? null : pageDeQuiJoue(tranche, instrument.dessin, () => battement.joue));
  const plus = $derived({ son: nomCourt(p, tranche) });

  /** Deux octaves d'un bord à l'autre, à partir de celle où joue une piste de cette sorte. */
  const GRAVES = { accords: 48, basse: 24, arpege: 48, melodie: 60, batterie: 36 } as const;
  const OCTAVES = 2;
  const FUTS = 8;
  function noteEn(x: number): number {
    const { demiTons, tonique } = gammeDe(p);
    const degres = demiTons.length * OCTAVES;
    const d = Math.min(Math.max(Math.floor((x / DALLE.l) * degres), 0), degres - 1);
    const grave = GRAVES[sorteDe(p, tranche) ?? 'accords'] + tonique;
    return grave + 12 * Math.floor(d / demiTons.length) + (demiTons[d % demiTons.length] ?? 0);
  }
  function toucher(x: number): boolean | Suite {
    if (atelier.kit) {
      futs.toucher(Math.min(Math.max(Math.floor((x / DALLE.l) * FUTS), 0), FUTS - 1), { entendre: true });
      return true;
    }
    const la = tranche;
    let tenue = noteEn(x);
    atelier.jeu.jouer(la, tenue, 100);
    return {
      bouge: (ici) => {
        const n = noteEn(ici);
        if (n === tenue) return;
        atelier.jeu.relacher(tenue);
        atelier.jeu.jouer(la, n, 100);
        tenue = n;
      },
      fin: () => atelier.jeu.relacher(tenue),
    };
  }
</script>

<Brique id="joue" {page} largeur={pose.largeur} ou={pose.ou} {plus} {dire} {toucher} />
