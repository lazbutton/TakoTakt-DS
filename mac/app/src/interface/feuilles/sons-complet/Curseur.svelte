<script lang="ts">
  // Une réglette horizontale pour ce qui n'est pas un réglage du registre (le rayon de la carte, l'écart des
  // variations) : glisser, les flèches, Page haut et bas, Début et Fin. Elle ne change pas le projet. Le dessin est
  // celui de glissiere() des maquettes (composants/grille/Glissiere porte un réglage du registre) ; les gestes sont
  // recopiés de ecrans/sonotheque/Reglette.svelte.
  interface Props {
    valeur: number;
    min: number;
    max: number;
    changer: (valeur: number) => void;
    largeur: number;
    etiquette: string;
    texte: string;
    /** Pour un essai. */
    nom: string;
  }
  let { valeur, min, max, changer, largeur, etiquette, texte, nom }: Props = $props();

  const place = $derived((valeur - min) / (max - min));

  let glisse = false;
  function aller(e: PointerEvent & { currentTarget: Element }): void {
    const b = e.currentTarget.getBoundingClientRect();
    changer(min + ((e.clientX - b.left) / b.width) * (max - min));
  }
  function prendre(e: PointerEvent & { currentTarget: EventTarget & HTMLElement }): void {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    glisse = true;
    aller(e);
  }
  function touche(e: KeyboardEvent): void {
    const pas: Readonly<Record<string, number>> = {
      ArrowUp: 1,
      ArrowRight: 1,
      ArrowDown: -1,
      ArrowLeft: -1,
      PageUp: 10,
      PageDown: -10,
    };
    const de = pas[e.key] ?? 0;
    const vers = e.key === 'Home' ? min : e.key === 'End' ? max : de === 0 ? null : valeur + de;
    if (vers === null) return;
    e.preventDefault();
    changer(vers);
  }
</script>

<div
  class="curseur"
  data-garde-focus
  data-curseur={nom}
  role="slider"
  tabindex="0"
  aria-label={etiquette}
  aria-valuemin={min}
  aria-valuemax={max}
  aria-valuenow={valeur}
  aria-valuetext={texte}
  style:width="{largeur}px"
  onpointerdown={prendre}
  onpointermove={(e) => {
    if (glisse) aller(e);
  }}
  onpointerup={() => (glisse = false)}
  onpointercancel={() => (glisse = false)}
  onkeydown={touche}
>
  <span class="fond"></span>
  <span class="plein" style:width="{place * 100}%"></span>
  <span class="poignee" style:left="calc({place * 100}% - 6px)"></span>
</div>

<style>
  .curseur {
    position: relative;
    flex: none;
    height: 18px;
    cursor: pointer;
    touch-action: none;
    outline: none;
  }
  .fond,
  .plein {
    position: absolute;
    left: 0;
    top: 7px;
    height: 4px;
    border-radius: 2px;
  }
  .fond {
    right: 0;
    background: var(--creux);
  }
  .plein {
    background: var(--piste);
  }
  .poignee {
    position: absolute;
    top: 2px;
    width: 12px;
    height: 14px;
    border-radius: 4px;
    background: var(--ivoire);
    box-shadow: 0 1px 2px var(--nuit);
  }
  .curseur:focus-visible .poignee {
    box-shadow:
      0 1px 2px var(--nuit),
      0 0 0 1.5px var(--blanc);
  }
</style>
