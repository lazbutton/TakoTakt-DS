<script lang="ts">
  // La planche « Style » des maquettes (mac/maquettes/Style.png), vivante : 1440 × 1672. Il n'y manque
  // que les captures de la DS, qui ne sont pas des composants.
  import { TRANCHES } from '../../gen/registre';
  import { Bouton, Choix, Clavier, Facade, Niveau, Pad, Titre } from '../composants';
  import { TEXTES_GALERIE } from '../textes/composants';
  import Modules from './Modules.svelte';
  import R from './R.svelte';

  const T = TEXTES_GALERIE.planche;
  let cote = $state(1);
  let chemin = $state(0);
  let pads = $state([true, true, false, true, false, true]);
  const REPERES = [
    [632.5, 126],
    [632.5, 254],
    [632.5, 332],
    [309, 430],
  ] as const;
</script>

<div class="planche">
  <section style:gap="22px">
    <h2>{T.module.titre}</h2>
    <div class="haut">
      <div class="ds">
        <div>{T.module.horsGalerie}</div>
        <span class="note">{T.module.ds}</span>
      </div>
      <div class="grand">
        <div class="agrandi"><Modules nom="osc1" unissonTenu /></div>
        {#each REPERES as [x, y], i (i)}<span class="repere" style:left="{x}px" style:top="{y}px">{i + 1}</span>{/each}
      </div>
      <div class="legendes">
        {#each T.module.legendes as [titre, texte], i (i)}
          <div>
            <span class="n">{i + 1}</span><span class="deux"><span class="t">{titre}</span><span>{texte}</span></span>
          </div>
        {/each}
      </div>
    </div>
  </section>

  <section style:gap="20px">
    <h2>{T.cellule.titre}</h2>
    <div class="etats">
      {#snippet etat(nom: string, cellule: import('svelte').Snippet)}
        <div class="etat">
          <Facade seule rayon={9}><div class="une">{@render cellule()}</div></Facade><span>{nom}</span>
        </div>
      {/snippet}
      {#snippet repos()}<R id="filtre1.reso" v={34} premiere />{/snippet}
      {#snippet tenue()}<R id="filtre1.coupure" v={3300} tenue />{/snippet}
      {#snippet modulee()}
        <R id="osc3.position" v={38} premiere modulation={{ de: 0.24, a: 0.52, ici: 0.44 }} />
      {/snippet}
      {#snippet centre()}<R id="osc2.demi_tons" v={12} premiere />{/snippet}
      {#snippet choix()}<R id="osc2.onde" v={1} premiere />{/snippet}
      {#snippet module()}<R id="lfo1.vitesse" v={3.8} premiere teinte="citron" />{/snippet}
      {#snippet eteinte()}<R id="osc2.ecart" v={0} premiere sansEffet />{/snippet}
      {@render etat(T.cellule.repos, repos)}
      {@render etat(T.cellule.tenue, tenue)}
      {@render etat(T.cellule.modulee, modulee)}
      {@render etat(T.cellule.centre, centre)}
      {@render etat(T.cellule.choix, choix)}
      {@render etat(T.cellule.module, module)}
      {@render etat(T.cellule.sansEffet, eteinte)}
    </div>
  </section>

  <section style:gap="20px">
    <h2>{T.couleurs.titre}</h2>
    <div class="couleurs">
      {#snippet teinte(nom: string, titre: string, role: string)}
        <div class="teinte">
          <span class="aplat" style:background="var(--{nom})"></span>
          <span class="deux"><span class="nom">{titre}</span><span class="role">{role}</span></span>
        </div>
      {/snippet}
      <div>
        <span class="note">{T.couleurs.pistes}</span>
        <div class="teintes">
          {#each TRANCHES.slice(0, 5) as t, i (t.id)}
            {@render teinte(t.teinte, t.nom, T.couleurs.codes[i] ?? '')}
          {/each}
        </div>
      </div>
      <div>
        <span class="note">{T.couleurs.partout}</span>
        <div class="teintes">
          {#each T.couleurs.roles as [nom, titre, role] (nom)}{@render teinte(nom, titre, role)}{/each}
        </div>
      </div>
    </div>
    <div class="fonds">
      {#each T.couleurs.fonds as [nom, titre] (nom)}<span style:background="var(--{nom})">{titre}</span>{/each}
    </div>
  </section>

  <section style:gap="14px">
    <h2>{T.textes.titre}</h2>
    <div class="bas">
      <div class="textes">
        <div><span class="temps">124,0</span><span>{T.textes.temps}</span></div>
        <div>
          <span class="valeur">3,3<span>kHz</span></span><span>{T.textes.valeur}</span>
        </div>
        <div><span class="son">{TRANCHES[2]?.nom}</span><span>{T.textes.son}</span></div>
        <div><span class="legende">{T.textes.exempleLegende}</span><span>{T.textes.legende}</span></div>
        <div><Titre ton="texte">{T.textes.exempleTitre}</Titre><span>{T.textes.ecran}</span></div>
      </div>
      <div class="outils">
        <div style:gap="14px">
          <Bouton icone="garder" plein hauteur={40}>{T.outils.importer}</Bouton>
          <Bouton icone="de" hauteur={40}>{T.outils.varier}</Bouton>
          <Choix
            forme="pastilles"
            noms={TEXTES_GALERIE.cotes}
            choisi={cote}
            choisir={(i) => (cote = i)}
            etiquette={TEXTES_GALERIE.cote}
            hauteur={32}
          />
          <Choix
            noms={TEXTES_GALERIE.modules.chemins}
            choisi={chemin}
            choisir={(i) => (chemin = i)}
            etiquette={TEXTES_GALERIE.modules.chemin}
            hauteur={32}
          />
        </div>
        <div style:gap="28px">
          <span class="pads">
            {#each pads as allume, i (i)}
              <Pad etiquette={TEXTES_GALERIE.pas(i + 1)} {allume} joue={i === 1} onclick={() => (pads[i] = !allume)} />
            {/each}
          </span>
          <Niveau valeurs={[21 / 24]} diodes={24} longueur={7} largeur={12} ecart={3} />
        </div>
        <Clavier largeur={782} hauteur={96} premiere={48} octaves={4} tenues={[59, 62, 66, 69]} />
      </div>
    </div>
  </section>
</div>

<style>
  .planche {
    width: 1440px;
    height: 1672px;
    box-sizing: border-box;
    padding: 56px 64px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 54px;
    background: var(--facade);
  }
  section {
    display: flex;
    flex-direction: column;
  }
  h2 {
    margin: 0;
    font-size: 26px;
    line-height: 32px;
    font-weight: 680;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .note {
    font-size: 13px;
    font-weight: 550;
    color: var(--second);
    white-space: nowrap;
  }
  .deux {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .haut {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }
  .ds {
    width: 400px;
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .ds div {
    height: 612px;
    border-radius: 6px;
    background: var(--ecran);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    color: var(--discret);
  }
  .grand {
    position: relative;
    width: 643.5px;
    height: 580.8px;
    flex: none;
  }
  .agrandi {
    width: 292.5px;
    height: 264px;
    display: grid;
    transform: scale(2.2);
    transform-origin: 0 0;
  }
  .repere {
    position: absolute;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--blanc);
    color: var(--encre_ivoire);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
  }
  .legendes {
    width: 188px;
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 26px;
    padding-top: 122px;
  }
  .legendes > div {
    display: flex;
    gap: 12px;
    align-items: baseline;
    font-size: 13px;
    line-height: 18px;
    color: var(--legende);
  }
  .legendes .n {
    width: 14px;
    flex: none;
    font-size: 15px;
    line-height: normal;
    font-weight: 700;
    color: var(--blanc);
  }
  .legendes .t {
    font-size: 15px;
    line-height: normal;
    font-weight: 640;
    white-space: nowrap;
    color: var(--texte);
  }
  .etats {
    display: flex;
    gap: 22px;
  }
  .etat {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 12px;
    font-weight: 550;
    white-space: nowrap;
    color: var(--legende);
  }
  .une {
    display: flex;
  }
  .couleurs {
    display: flex;
    gap: 40px;
  }
  .couleurs > div {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .teintes {
    display: flex;
    gap: 12px;
  }
  .teinte {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .aplat {
    height: 64px;
    border-radius: 10px;
  }
  .nom {
    font-size: 14px;
    font-weight: 630;
    white-space: nowrap;
  }
  .role {
    font-size: 12px;
    line-height: 16px;
    color: var(--legende);
  }
  .fonds {
    display: flex;
    border-radius: 10px;
    overflow: hidden;
  }
  .fonds span {
    flex: 1;
    height: 52px;
    box-sizing: border-box;
    display: flex;
    align-items: flex-end;
    padding: 0 10px 7px;
    box-shadow: inset 0 0 0 1px var(--filet);
    font-size: 12px;
    font-weight: 550;
    color: var(--second);
  }
  .bas {
    display: flex;
    gap: 60px;
    align-items: flex-start;
  }
  .textes {
    width: 470px;
    flex: none;
  }
  .textes > div {
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid var(--filet);
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    color: var(--legende);
  }
  .temps {
    font-size: 22px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .valeur {
    font-size: 15px;
    font-weight: 620;
    color: var(--texte);
  }
  .valeur span {
    margin-left: 3px;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .son {
    font-size: 14px;
    font-weight: 620;
    color: var(--texte);
  }
  .legende {
    font-size: 11px;
  }
  .outils {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  .outils > div {
    display: flex;
    align-items: center;
  }
  .pads {
    display: flex;
    gap: 6px;
  }
</style>
