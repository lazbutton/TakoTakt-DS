<script lang="ts">
  // La forme du son du fût choisi, et le choix de son modèle (forme_du_son de la maquette).
  import { ecrireEnLigne, NOMS_MODELES, reglage } from '../../../gen/registre';
  import { BATTERIE } from '../../../modele';
  import { Choix, Ecran, Titre } from '../../composants';
  import { choixParTouche } from '../../composants/gestes';
  import { atelier } from '../../etat/atelier.svelte';
  import { BATTERIE_TEXTES } from '../../textes/batterie';
  import { formeDuSon, type DessinId } from './dessins';
  import {
    batterieDe,
    modeleDe,
    MODELES_DS,
    nomDuFut,
    passerEnCouches,
    reglagesDuModele,
    revenirTelQuel,
    telQuel,
    valeurMontree,
  } from './fut';

  interface Props {
    fut: number;
    hauteur: number;
  }
  let { fut, hauteur }: Props = $props();

  const T = BATTERIE_TEXTES.forme;
  const reglages = $derived(batterieDe(atelier.projet).futs[fut]?.reglages ?? {});
  const nom = $derived(nomDuFut(fut));
  const modeles = $derived(NOMS_MODELES[nom] ?? []);
  const modele = $derived(modeleDe(reglages));
  const lire = (id: DessinId): number => valeurMontree(fut, reglages, id);

  let largeur = $state(0);
  const f = $derived(largeur > 0 ? formeDuSon(lire, largeur, hauteur) : null);
  const graduations = $derived.by(() => {
    if (f === null) return [];
    const n = Math.round(f.duree / f.pas);
    return Array.from({ length: n + 1 }, (_, i) => ({ ms: i * f.pas, x: f.x(i * f.pas), dernier: i === n }));
  });
  const chute = $derived(ecrireEnLigne(reglage('fut_corps.chute'), lire('fut_corps.chute')));
  const accord = $derived(ecrireEnLigne(reglage('fut_corps.accord'), lire('fut_corps.accord')));
  const corpsLa = $derived(lire('fut_corps.actif') >= 0.5);

  function choisirModele(m: number): void {
    if (m === modele) return;
    const piste = batterieDe(atelier.projet);
    const futs = piste.futs.map((x, i) => (i === fut ? reglagesDuModele(fut, m, reglages) : x.reglages));
    atelier.faire({ op: 'poser_son', tranche: BATTERIE, son: piste.son, futs });
  }
  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }, i: number): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const vers = choixParTouche(i, modeles.length, e.key);
    if (vers === null) return;
    e.preventDefault();
    choisirModele(vers);
    const boutons = e.currentTarget.parentElement?.querySelectorAll('button');
    boutons?.[vers]?.focus();
  }
  function choisirSorte(rang: number): void {
    if (rang === (telQuel(reglages) ? 0 : 1)) return;
    atelier.faire(rang === 0 ? revenirTelQuel(fut) : passerEnCouches(fut, reglages));
  }
</script>

<Ecran {hauteur} seul>
  <div class="mesure" bind:clientWidth={largeur}>
    {#if f !== null}
      <svg width={largeur} height={hauteur} aria-hidden="true">
        {#each f.bruit as b, i (i)}
          <rect class="bruit" x={b.x - 0.8} y={b.y} width="1.6" height={b.h} />
        {/each}
        <path class="aire" d={f.aireCorps} />
        <path class="corps" d={f.corps} />
        <path class="claque" d={f.claque} />
        {#if f.hauteur !== ''}
          <path class="hauteur" d={f.hauteur} />
          <circle cx={f.debut.x} cy={f.debut.y} r="4" />
          <text class="citron" x={f.x(f.duree * 0.03)} y={f.debut.y + 5}>{chute}</text>
          <text class="citron" x={f.fin.x} y={f.fin.y} text-anchor="end">{accord}</text>
        {/if}
        {#each graduations as g (g.ms)}
          <line x1={g.x} x2={g.x} y1={hauteur - 20} y2={hauteur - 16} />
          <text class="temps" x={g.x} y={hauteur - 5} text-anchor={g.ms === 0 ? 'start' : g.dernier ? 'end' : 'middle'}>
            {T.ms(g.ms)}
          </text>
        {/each}
      </svg>
    {/if}
  </div>
  <div class="titre">
    <div class="gauche">
      <Titre ton="blanc">{nom}</Titre>
      <ul aria-label={T.nom(nom)}>
        <li class={{ eteint: !corpsLa }}><i class="corps"></i>{T.corps}</li>
        <li class={{ eteint: lire('fut_claque.actif') < 0.5 }}><i class="claque"></i>{T.claque}</li>
        <li class={{ eteint: lire('fut_bruit.actif') < 0.5 }}><i class="bruit"></i>{T.bruit}</li>
        <li class={{ eteint: !corpsLa }}><i class="hauteur"></i>{T.hauteur}</li>
      </ul>
    </div>
    <div class="droite">
      {#if modele < MODELES_DS}
        <Choix
          forme="ecran"
          hauteur={22}
          noms={BATTERIE_TEXTES.sortes.noms}
          choisi={telQuel(reglages) ? 0 : 1}
          choisir={choisirSorte}
          etiquette={BATTERIE_TEXTES.sortes.nom}
        />
        <span class="trait"></span>
      {/if}
      <div class="modeles" role="radiogroup" aria-label={BATTERIE_TEXTES.modeles(nom)}>
        {#each modeles as m, i (i)}
          {#if i === MODELES_DS}<span class="trait"></span>{/if}
          <button
            type="button"
            role="radio"
            aria-checked={i === modele}
            tabindex={i === modele ? 0 : -1}
            onclick={() => choisirModele(i)}
            onkeydown={(e) => touche(e, i)}
          >
            {m}
          </button>
        {/each}
      </div>
    </div>
  </div>
</Ecran>

<style>
  .mesure {
    position: absolute;
    inset: 0;
  }
  svg {
    display: block;
    overflow: hidden;
    fill: none;
  }
  .aire {
    fill: color-mix(in srgb, var(--piste) 20%, transparent);
  }
  .corps {
    stroke: var(--piste);
    stroke-width: 1.8;
    stroke-linejoin: round;
  }
  rect.bruit {
    fill: color-mix(in srgb, var(--piste) 42%, var(--ecran));
  }
  path.claque {
    stroke: var(--blanc);
    stroke-width: 1.2;
    stroke-linejoin: round;
  }
  path.hauteur {
    stroke: var(--citron);
    stroke-width: 1.6;
    stroke-dasharray: 5 4;
  }
  circle {
    fill: var(--ecran);
    stroke: var(--citron);
    stroke-width: 1.8;
  }
  line {
    stroke: var(--bord);
  }
  text {
    fill: var(--legende);
    font-size: 11px;
    font-weight: 500;
  }
  text.citron {
    fill: var(--citron);
    font-weight: 600;
  }
  .titre {
    position: absolute;
    left: 12px;
    right: 8px;
    top: 7px;
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .gauche,
  .droite,
  ul,
  li,
  .modeles {
    display: flex;
    align-items: center;
  }
  .gauche {
    gap: 16px;
    min-width: 0;
    overflow: hidden;
  }
  ul {
    gap: 16px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 12px;
    font-weight: 550;
    color: var(--second);
  }
  li {
    gap: 6px;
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
    background: color-mix(in srgb, var(--piste) 42%, var(--ecran));
  }
  i.hauteur {
    background: var(--citron);
  }
  .droite {
    flex: none;
    gap: 0;
  }
  .modeles {
    gap: 1px;
  }
  .trait {
    width: 1px;
    height: 14px;
    margin: 0 5px;
    background: var(--bord);
  }
  .modeles button {
    position: relative;
    height: 22px;
    padding: 0 9px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    color: var(--legende);
  }
  /* 22 de haut, 26 à viser. */
  .modeles button::after {
    content: '';
    position: absolute;
    inset: -2px 0;
  }
  .modeles button:hover {
    color: var(--texte);
  }
  .modeles button[aria-checked='true'] {
    background: color-mix(in srgb, var(--piste) 34%, var(--ecran));
    color: var(--blanc);
  }
  @container batterie (max-width: 1100px) {
    ul {
      display: none;
    }
  }
</style>
