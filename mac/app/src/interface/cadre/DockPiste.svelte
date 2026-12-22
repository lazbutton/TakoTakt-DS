<script lang="ts">
  // Le bas de la fenêtre : les huit macros de la piste, les molettes et le clavier ; pour la batterie, huit
  // pads (dock() et dock_pads() des maquettes).
  import { FUTS, MOLETTES, NOMBRES } from '../../gen/registre';
  import { BATTERIE } from '../../modele';
  import { Clavier, Dock, Menu, Molette, nomDeNote, PadFrappe } from '../composants';
  import { atelier } from '../etat/atelier.svelte';
  import type { Lien } from '../etat/claviers.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { FUTS_DS } from '../etat/vues';
  import { CADRE } from '../textes/cadre';
  import { CLAVIERS } from '../textes/claviers';

  const T = CADRE.dock;
  const tranche = $derived(atelier.piste);
  const macros = $derived(
    Array.from({ length: NOMBRES.macros }, (_, rang) => ({
      nom: atelier.projet.pistes[tranche]?.son.macros[rang]?.nom || T.macro(rang + 1),
      valeur: atelier.valeur({ tranche, rang, id: 'macro.valeur' }),
      attend: atelier.claviers.apprend === rang ? CLAVIERS.page.tourne : undefined,
      lien: dire(atelier.claviers.lienDe(rang)),
    })),
  );

  // Un bouton d'un clavier MIDI mène une macro : un clic droit l'apprend, ou l'oublie.
  function dire(lien: Lien | undefined): string | undefined {
    if (lien === undefined) return undefined;
    const clavier = atelier.claviers.ports?.entrees.find((e) => e.id === lien.entree)?.nom;
    return CLAVIERS.page.bouton(lien.numero, clavier ?? CLAVIERS.page.inconnu);
  }
  let menu = $state.raw<{ rang: number; ancre: HTMLElement } | null>(null);
  const actions = $derived.by(() => {
    const c = atelier.claviers;
    const rang = menu?.rang ?? 0;
    const lien = c.lienDe(rang);
    return [
      c.apprend === rang
        ? { nom: CLAVIERS.macro.renoncer, faire: () => c.apprendre(null) }
        : { nom: CLAVIERS.macro.apprendre, faire: () => apprendre(rang) },
      ...(lien === undefined ? [] : [{ nom: CLAVIERS.macro.oublier(lien.numero), faire: () => c.delier(rang) }]),
    ];
  });
  function apprendre(rang: number): void {
    if ((atelier.claviers.ports?.entrees.length ?? 0) === 0) atelier.annoncer(CLAVIERS.macro.sansClavier, true);
    else atelier.claviers.apprendre(rang);
  }
  function touche(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || atelier.claviers.apprend === null || e.defaultPrevented) return;
    e.preventDefault();
    atelier.claviers.apprendre(null);
  }

  // La console DS n'a que trois fûts : du côté DS, les cinq autres pads ne sonnent pas. Du côté Atelier, tous.
  const batterieALaDS = $derived(atelier.valeur({ tranche: BATTERIE, rang: 0, id: 'piste.cote' }) === 0);

  // Les molettes sont des gestes, pas des réglages : rien ne les garde.
  let hauteur = $state(0.5);
  let modulation = $state(0);
  const HAUTEUR = 0;
  const MODULATION = 1;
  function tourner(quoi: number, valeur: number): void {
    magasin.envoyer({ type: 'molette', tranche, quoi, valeur });
  }
</script>

<svelte:window onkeydown={touche} />

<Dock
  {macros}
  changerMacro={(rang, v, g) => atelier.regler({ tranche, rang, id: 'macro.valeur' }, v, g)}
  menuMacro={(rang, ancre) => (menu = { rang, ancre })}
>
  {#if tranche === BATTERIE}
    <div class="pads" role="group" aria-label={T.pads}>
      {#each FUTS as [nom, note], fut (fut)}
        <PadFrappe
          {nom}
          note={nomDeNote(note)}
          sonne={atelier.jeu.futs.includes(fut)}
          disabled={batterieALaDS && fut >= FUTS_DS}
          frapper={(v) => atelier.jeu.frapper(fut, v)}
          lever={() => atelier.jeu.lever(fut)}
        />
      {/each}
    </div>
  {:else}
    <div class="molettes">
      <Molette
        nom={MOLETTES[HAUTEUR].nom}
        valeur={hauteur}
        rappel
        changer={(v) => {
          hauteur = v;
          tourner(HAUTEUR, v * 2 - 1);
        }}
      />
      <Molette
        nom={MOLETTES[MODULATION].nom}
        valeur={modulation}
        changer={(v) => {
          modulation = v;
          tourner(MODULATION, v);
        }}
      />
    </div>
    <Clavier
      largeur={712}
      hauteur={114}
      tenues={atelier.jeu.notes}
      jouer={(note, v) => atelier.jeu.jouer(tranche, note, v)}
      relacher={(note) => atelier.jeu.relacher(note)}
    />
  {/if}
</Dock>

{#if menu}
  {const m = $derived(menu)}
  <Menu
    etiquette={CLAVIERS.macro.menu(macros[m.rang]?.nom ?? '')}
    options={actions.map((a) => a.nom)}
    choisi={-1}
    ancre={m.ancre}
    choisir={(i) => actions[i]?.faire()}
    fermer={(rendre) => {
      const { ancre } = m;
      menu = null;
      if (rendre) ancre.focus();
    }}
  />
{/if}

<style>
  .molettes {
    display: flex;
    gap: 8px;
  }
  .pads {
    width: 786px;
    flex: none;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
</style>
