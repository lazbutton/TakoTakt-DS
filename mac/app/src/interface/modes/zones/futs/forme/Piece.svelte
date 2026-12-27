<script lang="ts">
  // « Shape » (S320 ; laForme() d'outils/maquettes_batterie/ecrans.js) : le rythme en bandeau, qui joue toujours ; la frappe
  // en grand et ses poignées ; dessous, quatre cartes ; à droite, Vary, Keep et le niveau. Les gestes : forme.svelte.ts.
  import { reglage } from '../../../../../gen/registre';
  import { NIVEAU_MIN, niveauDuFut, sonDuFut, valeurParmi } from '../../../../../modele';
  import {
    Bouton,
    enTeinte,
    FaderDroit,
    Glissiere,
    Icone,
    nouveauGeste,
    Segments,
    Toile,
  } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { futs } from '../../../../etat/futs.svelte';
  import { lieux } from '../../../../etat/lieux.svelte';
  import { modes } from '../../../../etat/modes.svelte';
  import { FUTS } from '../../../../textes/futs';
  import { FUTS_FORME as T } from '../../../../textes/futs-forme';
  import { FUTS_LIGNES } from '../../../../textes/futs-lignes';
  import { panneau } from '../../fut/panneau.svelte';
  import { dessinerLeRythme } from '../loupe/dessin';
  import { loupe } from '../loupe/loupe.svelte';
  import Tete from '../loupe/Tete.svelte';
  import { dessinerLaForme, type DonneesDeForme } from './dessin';
  import { forme } from './forme.svelte';
  import { COUCHES, niveauDe, reglagesDeLaCouche, unSample, type CoucheDeForme, type NomDePoignee } from './lois';

  const t = $derived(forme.taille);
  const h = $derived(t.pieces.forme.hauteur);
  const g = $derived(forme.geometrie);
  const fut = $derived(forme.fut);
  const nom = $derived(FUTS.nom(fut));
  const corps = $derived(niveauDe(forme.vus, 'corps') > 0);
  const sample = $derived(unSample(forme.vus));
  const legende = $derived(sample ? T.legende.sample : corps ? T.legende.corps : T.legende.souffle);
  const niveaux = $derived({
    corps: niveauDe(forme.vus, 'corps'),
    claque: niveauDe(forme.vus, 'claque'),
    bruit: niveauDe(forme.vus, 'bruit'),
    couleur: niveauDe(forme.vus, 'couleur'),
  });
  const carte = $derived((t.pas.largeur - 3 * 8) / 4);
  /** Dans la plus petite fenêtre, quatre matières de front prennent sur les marges de leur carte. */
  const etroite = $derived(carte < 150);
  const dansLaCarte = $derived(carte - (etroite ? 10 : 22));
  /** « Vary » et « Keep », au-dessus du niveau. */
  const BOUTONS = 70;
  const nomDe = (c: CoucheDeForme): string => (c === 'corps' && sample ? T.leSample : T.couches[c]);
  const db = $derived(niveauDuFut(forme.siens));
  const volume = $derived(FUTS_LIGNES.db(db > NIVEAU_MIN ? db : -Infinity));

  const rythme = $derived({
    xs: loupe.disposition.xs,
    pw: loupe.disposition.pw,
    parTemps: loupe.disposition.parTemps,
    colonnes: loupe.colonnes,
    coups: loupe.coups,
    muet: loupe.muet,
  });
  const donnees = $derived.by((): DonneesDeForme => ({
    g,
    parPas: loupe.parPas,
    couches: forme.couches,
    crete: forme.crete,
    corps: corps && !sample ? { r: forme.vus, part: forme.partDuCorps } : null,
  }));
  const teinteDe = (c: CoucheDeForme): string =>
    c === 'corps' || (c === 'bruit' && !corps)
      ? futs.teinte(fut)
      : { claque: 'blanc', bruit: 'legende', couleur: 'rouge' }[c];

  let dessin: HTMLElement | undefined = $state();
  const place = (e: PointerEvent): readonly [number, number] => {
    const r = dessin?.getBoundingClientRect();
    return [e.clientX - (r?.left ?? 0), e.clientY - (r?.top ?? 0)];
  };
  function prendre(e: PointerEvent & { currentTarget: HTMLElement }, p: NomDePoignee): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    forme.prendre(p, ...place(e));
  }
  function touche(e: KeyboardEvent, p: NomDePoignee): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (forme.touche(p, e.key, e.shiftKey, e.repeat)) e.preventDefault();
  }
  const revenir = (): void => void (futs.vue = 'lignes');
  function echapper(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented || lieux.feuille !== null || modes.tiroir !== null) return;
    e.preventDefault();
    revenir();
  }
  // Le fader rend une dose, sans numéro de geste : un appui, une annulation.
  let geste = 0;
  // Un autre fût, une autre piste, la main dessus : le geste finit là.
  $effect(() => {
    void [atelier.piste, fut];
    return () => forme.quitter();
  });
</script>

<svelte:window onkeydown={echapper} />

<div class="forme" style={enTeinte(futs.teinte(fut))} data-forme={fut}>
  <div class="gauche" style:width="{t.padsDesFuts}px">
    <p><b>{nom}</b><span>{sonDuFut(atelier.projet, atelier.piste, fut).nom}</span></p>
    <ul class={{ serree: h < 300 }}>
      {#each legende as [teinte, quoi, dit] (quoi)}
        <li>
          <i class={teinte}></i><span>
            <b>{quoi}</b>{#if h >= 300}<small>{dit}</small>{/if}
          </span>
        </li>
      {/each}
    </ul>
    {#if modes.expert}
      <Bouton
        hauteur={28}
        corps={12}
        icone="reglages"
        data-aide="futs-forme-tout"
        onclick={() => modes.ouvrirTiroir('son')}
      >
        {T.tout}
      </Bouton>
    {/if}
    <Bouton hauteur={30} corps={12} data-aide="futs-forme-retour" onclick={revenir}>{T.retour}</Bouton>
  </div>

  <div class="milieu" style:left="{t.pas.x}px" style:width="{t.pas.largeur}px">
    <div class="rythme" style:height="{forme.bandeau}px">
      <Toile dessin={dessinerLeRythme} donnees={rythme} /><Tete />
    </div>
    <div class="dessin" style:height="{g.h}px" bind:this={dessin}>
      <div class="toile"><Toile dessin={dessinerLaForme} {donnees} etiquette={T.dessin(nom)} /></div>
      {#each forme.poignees as p (p.nom)}
        <div
          class={['poignee', p.teinte, p.sens, { tenue: forme.tenue === p.nom }]}
          role="slider"
          tabindex="0"
          aria-label={T.poignees[p.nom]}
          aria-valuenow={Math.round(p.sens === 'y' ? g.h - p.y : p.x)}
          aria-valuemin="0"
          aria-valuemax={Math.round(p.sens === 'y' ? g.h : g.l)}
          aria-valuetext={p.dit}
          data-poignee={p.nom}
          data-aide="futs-forme-{p.nom}"
          style:left="{p.vx - 13}px"
          style:top="{p.vy - 13}px"
          onpointerdown={(e) => prendre(e, p.nom)}
          onpointermove={(e) => forme.glisser(...place(e), e.shiftKey)}
          onpointerup={() => forme.lacher()}
          onpointercancel={() => forme.lacher()}
          onlostpointercapture={() => forme.lacher()}
          onkeydown={(e) => touche(e, p.nom)}
        >
          <i></i><span class="mot" style:left="{p.mot.x - p.vx + 13}px" style:top="{p.mot.y - p.vy + 13}px">
            <b>{T.poignees[p.nom]}</b>{p.dit}
          </span>
        </div>
      {/each}
    </div>
    <div class="cartes">
      {#each COUCHES as c (c)}
        {const siens = $derived(reglagesDeLaCouche(forme.vus, c))}
        <div class={['carte', { etroite, muette: niveaux[c] <= 0 }]} style={enTeinte(teinteDe(c))} data-couche={c}>
          <div class="nom">
            <i></i><b>{nomDe(c)}</b><span>{niveaux[c] > 0 ? `${Math.round(niveaux[c])} %` : T.eteinte}</span>
          </div>
          <Glissiere
            id={siens.niveau}
            valeur={niveaux[c]}
            changer={(v, geste_) => forme.reglerLaCouche(c, v, geste_)}
            largeur={dansLaCarte}
            hauteur={16}
            etiquette={T.niveau(nomDe(c))}
          />
          <Segments
            etiquette={T.matiere(nomDe(c))}
            noms={reglage(siens.matiere).choix}
            choisi={Math.round(valeurParmi(forme.vus, reglage(siens.matiere)))}
            choisir={(i) => forme.choisirLaMatiere(c, i)}
            hauteur={24}
            corps={etroite ? 10 : 10.5}
            largeur={dansLaCarte}
            neutre={c === 'claque' || (c === 'bruit' && corps)}
          />
        </div>
      {/each}
    </div>
  </div>

  <div class="droite" style:left="{t.niveaux.x}px" style:width="{t.niveaux.largeur}px">
    <button type="button" data-aide="futs-forme-varier" onclick={() => panneau.varier()}>
      <Icone nom="de" taille={13} />{T.varier}
    </button>
    <button type="button" data-aide="futs-forme-garder" onclick={() => panneau.garder()}>
      <Icone nom="coche" taille={13} />{T.garder}
    </button>
    <div
      class="niveau"
      onpointerdowncapture={() => (geste = nouveauGeste())}
      onkeydowncapture={(e) => e.repeat || (geste = nouveauGeste())}
    >
      <FaderDroit
        dose={forme.dose}
        changer={(dose) => forme.reglerLeNiveau(dose, geste)}
        etiquette={T.volume(nom)}
        dit={volume}
        hauteur={Math.max(h - Math.max(forme.bandeau, BOUTONS) - 56, 60)}
      />
      <span>{volume}</span>
    </div>
  </div>
</div>

<style>
  .forme {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .gauche,
  .droite,
  .milieu {
    position: absolute;
    top: 0;
    bottom: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
  }
  .gauche {
    left: 0;
    padding: 12px;
    gap: 8px;
    border-radius: 12px;
    background: var(--panneau);
    overflow: hidden;
  }
  p {
    margin: 0;
    display: flex;
    flex-direction: column;
    line-height: 1.25;
  }
  p b {
    font-size: 19px;
    font-weight: 740;
    color: var(--blanc);
  }
  p span {
    font-size: 11.5px;
    font-weight: 560;
    color: color-mix(in srgb, var(--blanc) 40%, var(--piste));
  }
  ul {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 4px 0 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow: hidden;
  }
  .serree {
    gap: 3px;
  }
  li {
    display: flex;
    gap: 8px;
  }
  li i {
    width: 9px;
    height: 9px;
    margin-top: 3px;
    flex: none;
    border-radius: 50%;
    background: var(--c);
  }
  li b {
    display: block;
    font-size: 12px;
    font-weight: 660;
    color: var(--texte);
  }
  small {
    display: block;
    font-size: 11px;
    font-weight: 500;
    line-height: 14px;
    color: var(--legende);
  }
  .fut {
    --c: color-mix(in srgb, var(--blanc) 25%, var(--piste));
  }
  .citron {
    --c: var(--citron);
  }
  .blanc {
    --c: var(--blanc);
  }
  .gris {
    --c: var(--legende);
  }
  .milieu {
    gap: 10px;
  }
  .rythme {
    position: relative;
    flex: none;
    border-radius: 6px;
    overflow: hidden;
  }
  .dessin {
    position: relative;
    flex: none;
    touch-action: none;
  }
  .toile {
    position: absolute;
    inset: 0;
    border-radius: 12px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    overflow: hidden;
  }
  .poignee {
    position: absolute;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    touch-action: none;
  }
  .xy {
    cursor: move;
  }
  .x {
    cursor: ew-resize;
  }
  .y {
    cursor: ns-resize;
  }
  .poignee > i {
    position: absolute;
    inset: 6px;
    box-sizing: border-box;
    border-radius: 50%;
    background: var(--c);
    border: 2.5px solid var(--ecran);
    box-shadow: 0 0 0 1.8px var(--c);
  }
  .poignee:hover > i,
  .tenue > i {
    box-shadow: 0 0 0 3px var(--c);
  }
  .tenue {
    z-index: 2;
  }
  .mot {
    position: absolute;
    height: 18px;
    padding: 0 6px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
    pointer-events: none;
    font-size: 10.5px;
    font-weight: 560;
    color: var(--second);
    background: color-mix(in srgb, var(--ecran) 86%, transparent);
  }
  .mot b {
    font-weight: 680;
    color: var(--c);
  }
  .cartes {
    flex: none;
    height: 84px;
    display: flex;
    gap: 8px;
  }
  .carte {
    flex: 1 1 0;
    min-width: 0;
    box-sizing: border-box;
    padding: 9px 11px;
    border-radius: 11px;
    background: var(--panneau);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  /* Chaque matière y prend la place de son mot, pas un quart de la rangée : « Diode » ne touche plus « Hard ». */
  .etroite {
    padding-inline: 5px;
  }
  .etroite .nom {
    padding-inline: 4px;
  }
  .etroite :global([role='radio']) {
    flex: 1 1 auto;
    padding: 0;
  }
  .nom {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .nom i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--piste);
  }
  .nom b {
    flex: 1;
    font-size: 13px;
    font-weight: 690;
    color: var(--blanc);
  }
  .nom span {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--legende);
  }
  .muette .nom i {
    background: none;
    box-shadow: inset 0 0 0 1.5px var(--eteint);
  }
  .muette .nom b {
    color: var(--legende);
  }
  .droite {
    gap: 5px;
  }
  .droite button {
    flex: none;
    height: 32px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    font-size: 10.5px;
    font-weight: 640;
    color: var(--second);
    background: var(--panneau);
  }
  .droite button:hover {
    color: var(--blanc);
    background: var(--survol);
  }
  .niveau {
    flex: 1;
    min-height: 0;
    margin-top: 5px;
    border-radius: 10px;
    background: var(--panneau);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    font-size: 11px;
    font-weight: 620;
    color: var(--second);
  }
</style>
