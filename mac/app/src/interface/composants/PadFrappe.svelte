<script lang="ts">
  // Un pad ivoire qu'on frappe : les fûts de la batterie. Plus bas, plus fort, comme le clavier.
  interface Props {
    nom: string;
    note: string;
    /** Il sonne. */
    sonne?: boolean;
    /** Il n'y a rien à frapper là. */
    disabled?: boolean;
    frapper: (velocite: number) => void;
    lever?: (() => void) | undefined;
  }
  let { nom, note, sonne = false, disabled = false, frapper, lever }: Props = $props();
</script>

<button
  type="button"
  class={{ sonne }}
  {disabled}
  onpointerdown={(e) => {
    if (e.button !== 0) return;
    const cadre = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    frapper(Math.round(Math.min(Math.max(30 + (97 * (e.clientY - cadre.top)) / (cadre.height * 0.9), 1), 127)));
  }}
  onpointerup={() => lever?.()}
  onpointercancel={() => lever?.()}
  onkeydown={(e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat) return;
    e.preventDefault();
    frapper(100);
  }}
  onkeyup={(e) => {
    if (e.key === 'Enter' || e.key === ' ') lever?.();
  }}
>
  <span class="nom">{nom}</span><span class="note">{note}</span>
</button>

<style>
  button {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    min-width: 0;
    padding: 8px 12px 0;
    border-radius: 9px;
    background: var(--ivoire);
    box-shadow: inset 0 -5px 0 var(--ivoire_ombre);
    color: var(--encre_ivoire);
    touch-action: none;
  }
  button:disabled {
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
    color: var(--discret);
    cursor: default;
  }
  button:disabled .note {
    color: var(--discret);
  }
  .sonne {
    background: var(--piste);
    box-shadow: inset 0 -5px 0 color-mix(in srgb, black 25%, var(--piste));
  }
  .nom {
    font-size: 14px;
    font-weight: 680;
  }
  .note {
    font-size: 11px;
    font-weight: 600;
    color: var(--encre_note);
  }
  .sonne .note {
    color: var(--encre);
  }
</style>
