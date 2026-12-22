<script lang="ts">
  // Une molette de clavier (hauteur, modulation) : ce n'est pas un réglage gardé, c'est un geste. Sa
  // valeur va de 0 à 1 ; avec « rappel », elle revient au milieu quand on la lâche.
  interface Props {
    nom: string;
    valeur: number;
    changer: (valeur: number) => void;
    rappel?: boolean;
    hauteur?: number;
  }
  let { nom, valeur, changer, rappel = false, hauteur = 96 }: Props = $props();

  const y = $derived(3 + (1 - valeur) * (hauteur - 20));
  let depart: { y: number; valeur: number } | null = null;

  const poser = (v: number): void => changer(Math.min(Math.max(v, 0), 1));

  function lacher(): void {
    if (depart === null) return;
    depart = null;
    if (rappel) poser(0.5);
  }

  function touche(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const vers = {
      ArrowUp: valeur + 0.05,
      ArrowRight: valeur + 0.05,
      ArrowDown: valeur - 0.05,
      ArrowLeft: valeur - 0.05,
      PageUp: valeur + 0.25,
      PageDown: valeur - 0.25,
      Home: 0,
      End: 1,
      Delete: rappel ? 0.5 : 0,
      Backspace: rappel ? 0.5 : 0,
    }[e.key];
    if (vers === undefined) return;
    e.preventDefault();
    poser(vers);
  }
</script>

<span class="molette">
  <span
    class="piste"
    role="slider"
    tabindex="0"
    aria-label={nom}
    aria-orientation="vertical"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow={Math.round(valeur * 100)}
    onpointerdown={(e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.focus();
      e.currentTarget.setPointerCapture(e.pointerId);
      depart = { y: e.clientY, valeur };
    }}
    onpointermove={(e) => {
      if (depart !== null) poser(depart.valeur + (depart.y - e.clientY) / (hauteur - 20));
    }}
    onpointerup={lacher}
    onpointercancel={lacher}
    onkeydown={touche}
    onkeyup={(e) => {
      if (rappel && e.key.startsWith('Arrow')) poser(0.5);
    }}
  >
    <svg width="22" height={hauteur} aria-hidden="true">
      <rect class="fond" width="22" height={hauteur} rx="6" />
      <rect class="fente" x="10" y="6" width="2" height={hauteur - 12} rx="1" />
      {#if rappel}<rect class="milieu" x="7" y={hauteur / 2 - 0.5} width="8" height="1" />{/if}
      <rect class="ivoire" x="2" {y} width="18" height="14" rx="4" />
      <rect class="ombre" x="5" y={y + 6.5} width="12" height="1" />
    </svg>
  </span>
  <span class="nom">{nom}</span>
</span>

<style>
  .molette {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
  .piste {
    border-radius: 6px;
    touch-action: none;
    cursor: grab;
  }
  .nom {
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
    color: var(--legende);
  }
  svg {
    display: block;
  }
  .fond {
    fill: var(--ecran);
  }
  .fente {
    fill: var(--creux);
  }
  .milieu {
    fill: var(--discret);
  }
  .ivoire {
    fill: var(--ivoire);
  }
  .ombre {
    fill: var(--ivoire_ombre);
  }
</style>
