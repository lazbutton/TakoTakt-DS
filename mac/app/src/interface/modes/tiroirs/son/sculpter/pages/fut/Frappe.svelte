<script lang="ts">
  // La frappe du fût en grand (grille/SculpterFut) : son titre, ses bascules, ses modèles (une soixantaine : une liste, que
  // son nom ouvre), puis le dessin du son
  // avec ses deux poignées, la chute de la note et sa vitesse. Tout se lit dans le projet : changer de fût ne refait
  // rien d'autre.
  import { ecrireEnLigne, NOMS_MODELES, reglage, type IdReglage } from '../../../../../../../gen/registre';
  import { Bouton, Cap, Menu, Segments } from '../../../../../../composants/grille';
  import Poignee from '../../../../../../composants/Poignee.svelte';
  import {
    kitDe,
    modeleDe,
    nomDuFut,
    passerEnCouches,
    reglagesDuModele,
    revenirTelQuel,
    telQuel,
    valeurMontree,
  } from '../../../../../../ecrans/batterie/fut';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { estDeLaDs } from '../../../../../../../modele';
  import { SCULPTER_FUT as T } from '../../../../../../textes/sculpter-fut';
  import Ecran from '../../Ecran.svelte';
  import { frappeDessinee, type LireFrappe } from './dessin';
  import { avant, type Face } from './lignes';

  /** Où commencent, dans la liste, ceux de l'Atelier ; après ses quatre, les autres de la DS (modele/futs/ds.ts). */
  const PREMIER_ATELIER = 4;

  interface Props {
    fut: number;
    face: Face;
    changerDeFace: () => void;
  }
  let { fut, face, changerDeFace }: Props = $props();

  const tranche = $derived(atelier.piste);
  const reglages = $derived(kitDe(atelier.projet, tranche).futs[fut]?.reglages ?? {});
  const nom = $derived(nomDuFut(fut));
  const modeles = $derived(NOMS_MODELES[nom] ?? []);
  const modele = $derived(modeleDe(reglages));
  const exact = $derived(telQuel(reglages));
  const lire: LireFrappe = (id) => valeurMontree(fut, reglages, id);

  let hauteur = $state(0);
  /** Les modèles ouverts : le bouton d'où ils sortent. */
  let liste: HTMLElement | null = $state.raw(null);

  function choisirModele(m: number): void {
    if (m === modele) return;
    const piste = kitDe(atelier.projet, tranche);
    const futs = piste.futs.map((x, i) => (i === fut ? reglagesDuModele(fut, m, reglages) : x.reglages));
    atelier.faire({ op: 'poser_son', tranche, son: piste.son, futs });
    // À l'arrêt, on l'entend tout de suite.
    if (!atelier.joue) {
      atelier.jeu.frapper(tranche, fut, 100);
      atelier.jeu.lever(fut);
    }
  }
  function choisirSorte(rang: number): void {
    if (rang === (exact ? 0 : 1)) return;
    atelier.faire(rang === 0 ? revenirTelQuel(tranche, fut) : passerEnCouches(tranche, fut, reglages));
  }
  /** Tirer une poignée sur un son de la DS tel quel le fait passer en couches, du même geste. */
  function regler(id: IdReglage, v: number, geste: number): void {
    const op = avant(tranche, fut, reglages, id);
    if (op !== null) atelier.faire(op, geste);
    atelier.regler({ tranche, rang: fut, id }, v, geste);
  }

  const legendes = $derived([
    { cle: 'corps', nom: T.frappe.corps, la: lire('fut_corps.actif') >= 0.5 },
    { cle: 'claque', nom: T.frappe.claque, la: lire('fut_claque.actif') >= 0.5 && lire('fut_claque.niveau') > 0 },
    { cle: 'bruit', nom: T.frappe.bruit, la: lire('fut_bruit.actif') >= 0.5 && lire('fut_bruit.niveau') > 0 },
    { cle: 'hauteur', nom: T.frappe.hauteur, la: lire('fut_corps.actif') >= 0.5 },
  ]);
</script>

{#if liste}
  <Menu
    etiquette={T.modeles(nom)}
    options={modeles}
    choisi={modele}
    traits={[PREMIER_ATELIER, PREMIER_ATELIER + 4]}
    ancre={liste}
    choisir={choisirModele}
    fermer={(rendre) => {
      if (rendre) liste?.focus();
      liste = null;
    }}
  />
{/if}

<div class="frappe">
  <div class="tete">
    <div class="gauche">
      <Cap ton="blanc">{T.titres[fut]}</Cap>
      <span class="note">{exact ? T.frappe.telQuel : T.frappe.duree(frappeDessinee(lire, 100, 100).duree)}</span>
      {#if estDeLaDs(modele)}
        <Segments
          etiquette={T.sortes.nom}
          noms={T.sortes.noms}
          choisi={exact ? 0 : 1}
          choisir={choisirSorte}
          hauteur={28}
          corps={11}
          neutre
        />
      {/if}
      <Bouton
        icone="reglages"
        hauteur={28}
        corps={11}
        etiquette={T.faces.dit}
        enfonce={face === 1}
        aria-pressed={face === 1}
        onclick={changerDeFace}
      >
        {T.faces.plus}
      </Bouton>
    </div>
    <div class="droite">
      <ul aria-label={T.frappe.legendes}>
        {#each legendes as l (l.cle)}
          <li class={{ eteint: !l.la }}><i class={l.cle}></i>{l.nom}</li>
        {/each}
      </ul>
      <Bouton
        icone="bas"
        hauteur={28}
        corps={11}
        etiquette={T.modeles(nom)}
        aria-haspopup="listbox"
        aria-expanded={liste !== null}
        onclick={(e) => (liste = e.currentTarget)}
      >
        {modeles[modele] ?? ''}
      </Bouton>
    </div>
  </div>
  <div class="dessin" bind:clientHeight={hauteur}>
    <div class={['place', { dim: exact }]}>
      <Ecran {hauteur}>
        {#snippet children(l, h)}
          {const f = $derived(frappeDessinee(lire, l, h))}
          <svg width={l} height={h} role="img" aria-label={T.frappe.nom(T.titres[fut] ?? nom)}>
            {#each f.graduations as g (g.ms)}
              <line x1={g.x} x2={g.x} y1="12" y2={h - 20} />
              <text x={g.dernier ? g.x - 4 : g.x + 4} y={h - 7} text-anchor={g.dernier ? 'end' : 'start'}>
                {T.frappe.graduation(g.ms)}
              </text>
            {/each}
            {#each f.bruit as b, i (i)}<rect class="bruit" x={b.x} y={b.y} width="1.6" height={b.h} rx="0.8" />{/each}
            <path class="onde" d={f.corps} />
            <path class="claque" d={f.claque} />
            {#if f.debut && f.milieu}
              <path class="hauteur" d={f.hauteur} />
              <circle class="debut" cx={f.debut.x} cy={f.debut.y} r="5" />
              <circle class="milieu" cx={f.milieu.x} cy={f.milieu.y} r="4.5" />
              <text class="citron" x={f.debut.x + 12} y={f.debut.y + 4}>
                {ecrireEnLigne(reglage('fut_corps.chute'), lire('fut_corps.chute'))}
              </text>
              <text class="citron" x={f.fin.x} y={f.fin.y} text-anchor="end">
                {ecrireEnLigne(reglage('fut_corps.accord'), lire('fut_corps.accord'))}
              </text>
            {/if}
          </svg>
          {#if f.debut && f.milieu}
            <Poignee
              x={f.debut.x}
              y={f.debut.y}
              nom={T.frappe.chute}
              vertical={{
                id: 'fut_corps.chute',
                valeur: lire('fut_corps.chute'),
                changer: (v, g) => regler('fut_corps.chute', v, g),
              }}
            />
            <Poignee
              x={f.milieu.x}
              y={f.milieu.y}
              nom={T.frappe.vitesse}
              horizontal={{
                id: 'fut_corps.vitesse',
                valeur: lire('fut_corps.vitesse'),
                changer: (v, g) => regler('fut_corps.vitesse', v, g),
              }}
            />
          {/if}
        {/snippet}
      </Ecran>
    </div>
  </div>
</div>

<style>
  .frappe {
    flex: 0 1 184px;
    min-height: 96px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    container: frappe / inline-size;
  }
  .tete {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    height: 28px;
    padding-left: 0;
  }
  .gauche,
  .droite,
  ul,
  li {
    display: flex;
    align-items: center;
  }
  .gauche {
    gap: 14px;
    min-width: 0;
    white-space: nowrap;
  }
  .droite {
    flex: none;
    gap: 14px;
  }
  .note {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  ul {
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 11px;
    font-weight: 600;
    color: var(--second);
  }
  li {
    gap: 5px;
    white-space: nowrap;
  }
  li.eteint {
    color: var(--discret);
  }
  i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--piste);
  }
  i.claque {
    background: var(--blanc);
  }
  i.bruit {
    background: color-mix(in srgb, var(--piste) 55%, var(--ecran));
  }
  i.hauteur {
    background: var(--citron);
  }
  .dessin {
    flex: 1;
    min-height: 0;
    display: flex;
  }
  /* L'écran du lieu est une case d'une rangée : il y prend toute la largeur. */
  .place {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .dim svg {
    opacity: 0.55;
  }
  svg {
    display: block;
    overflow: hidden;
    fill: none;
  }
  line {
    stroke: var(--filet);
    stroke-dasharray: 2 5;
  }
  text {
    fill: var(--discret);
    font-size: 10px;
    font-weight: 500;
  }
  text.citron {
    fill: var(--citron);
    font-size: 11px;
    font-weight: 650;
  }
  rect.bruit {
    fill: color-mix(in srgb, var(--piste) 55%, var(--ecran));
  }
  path.onde {
    stroke: var(--piste);
    stroke-width: 2.2;
    stroke-linejoin: round;
  }
  path.claque {
    stroke: var(--blanc);
    stroke-width: 1.6;
    stroke-linejoin: round;
  }
  path.hauteur {
    stroke: var(--citron);
    stroke-width: 1.6;
    stroke-dasharray: 5 5;
  }
  circle.debut {
    fill: var(--citron);
    stroke: var(--nuit);
  }
  circle.milieu {
    fill: var(--nuit);
    stroke: var(--citron);
    stroke-width: 2;
  }
  @container frappe (max-width: 1300px) {
    ul {
      display: none;
    }
  }
  /* Une grande fenêtre : la frappe prend la place que les rangées laissent. */
  @media (min-height: 960px) {
    .frappe {
      flex: 1 1 240px;
    }
  }
</style>
