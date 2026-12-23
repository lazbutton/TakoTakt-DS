<script lang="ts">
  // Un accord de la palette (tuile_accord() des maquettes) : son degré, son nom, ses notes. Un clic l'écoute et le
  // pose, Option-clic l'écoute seulement. Plein : c'est l'accord choisi ; teinté : la progression l'a déjà.
  import { ACCORDS } from '../../textes/accords';
  import { poser } from './actions';
  import type { AccordPropose } from './harmonie';

  let { accord, tenu, dans }: { accord: AccordPropose; tenu: boolean; dans: boolean } = $props();
</script>

<button
  type="button"
  class={{ tenu, dans }}
  aria-label={ACCORDS.palette.tuile(accord.nom, accord.degre, accord.notes)}
  aria-pressed={tenu}
  onclick={(e) => poser(accord, e.altKey)}
>
  <span class="degre">{accord.degre}</span><span class="nom">{accord.nom}</span>
  <span class="notes">{accord.notes}</span>
</button>

<style>
  button {
    --fond: var(--panneau);
    flex: 0 1 118px;
    min-width: 0;
    height: 84px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 3px;
    padding: 0 var(--bords, 13px);
    border-radius: 12px;
    background: var(--fond);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--blanc) 14%, var(--fond));
    white-space: nowrap;
    color: var(--legende);
  }
  button:hover {
    --fond: var(--releve);
  }
  .dans {
    --fond: color-mix(in srgb, var(--piste) 34%, var(--panneau));
  }
  .dans:hover {
    --fond: color-mix(in srgb, var(--piste) 44%, var(--panneau));
  }
  .tenu,
  .tenu:hover {
    --fond: var(--piste);
    color: var(--encre);
  }
  .tenu,
  .tenu:focus-visible {
    outline: 2px solid var(--blanc);
    outline-offset: 2px;
  }
  .degre {
    font-size: 12px;
    font-weight: 700;
  }
  .nom {
    font-size: var(--corps_nom, 19px);
    font-weight: 740;
    letter-spacing: -0.01em;
    line-height: 22px;
    color: var(--blanc);
  }
  .tenu .nom {
    color: var(--encre);
  }
  .notes {
    font-size: var(--corps_notes, 11px);
    font-weight: 550;
  }
</style>
