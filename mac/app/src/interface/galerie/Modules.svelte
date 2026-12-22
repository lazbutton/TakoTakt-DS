<script lang="ts" module>
  export type NomModule = 'osc1' | 'osc2' | 'osc3' | 'melange' | 'filtres' | 'enveloppes' | 'lfo';
</script>

<script lang="ts">
  // Les modules de la page Son, faits des composants, avec les valeurs de la maquette Main.
  import type { IdReglage } from '../../gen/registre';
  import { CelluleLibre, Choix, Enveloppe, Filtre, Harmoniques, Module, Onde, Rang, Relief } from '../composants';
  import { TEXTES_GALERIE } from '../textes/composants';
  import { AXE, COPIES, COUPURE, FILTRES, HARMONIQUES, ONDES, TABLE } from './donnees';
  import { etat } from './etat.svelte';
  import R from './R.svelte';

  let { nom, unissonTenu = false }: { nom: NomModule; unissonTenu?: boolean } = $props();
  const T = TEXTES_GALERIE.modules;
  const FIN = { de: 0.38, a: 0.62, ici: 0.57 };
  let serie = $state(0);
  let vue = $state(0);
  let lfo = $state(0);
  let allume = $state(true);

  const reg = (id: IdReglage) => ({
    id,
    valeur: etat.lire(id),
    changer: (v: number, g: number) => etat.changer(id, v, g),
  });
  const ENV = { delai: 0, attaque: 38, palier: 0, declin: 160, maintien: 87, relache: 78 };
  type Court = keyof typeof ENV;
  const COURTS = Object.keys(ENV) as Court[];
  // svelte-ignore state_referenced_locally
  if (nom === 'enveloppes') for (const c of COURTS) etat.valeurs[`env_ampli.${c}`] = ENV[c];
  // svelte-ignore state_referenced_locally
  if (nom === 'filtres') etat.valeurs['filtre1.coupure'] = COUPURE;
  const enveloppe = $derived(
    Object.fromEntries(COURTS.map((c) => [c, etat.lire(`env_ampli.${c}`)])) as Record<Court, number>,
  );
</script>

{#if nom === 'osc1'}
  <Module titre="Osc 1" droite="Sinus" choisir={() => undefined} {allume} basculer={() => (allume = !allume)}>
    {#snippet ecran()}<Onde points={ONDES.sinus} copies={COPIES} />{/snippet}
    <Rang>
      <R id="osc1.onde" v={3} premiere /><R id="osc1.demi_tons" /><R id="osc1.fin" modulation={FIN} /><R
        id="osc1.phase"
      />
    </Rang>
    <Rang>
      <R id="osc1.torsion" premiere />
      {#if unissonTenu}<R id="osc1.unisson" v={5} tenue />{:else}<R id="osc1.unisson" v={5} />{/if}
      <R id="osc1.ecart" v={14} /><R id="osc1.stereo" v={70} />
    </Rang>
  </Module>
{:else if nom === 'osc2'}
  <Module titre="Osc 2" droite="Triangle" choisir={() => undefined}>
    {#snippet ecran()}<Onde points={ONDES.tri} force={0.78} />{/snippet}
    <Rang>
      <R id="osc2.onde" v={2} premiere /><R id="osc2.demi_tons" v={12} /><R id="osc2.fin" modulation={FIN} /><R
        id="osc2.phase"
      />
    </Rang>
    <Rang>
      <R id="osc2.torsion" premiere /><R id="osc2.unisson" /><R id="osc2.ecart" sansEffet /><R
        id="osc2.stereo"
        sansEffet
      />
    </Rang>
  </Module>
{:else if nom === 'osc3'}
  <Module titre="Osc 3" droite="Voyelles" choisir={() => undefined}>
    {#snippet ecran()}
      <Relief images={TABLE.images} courante={TABLE.courante} position={0.38} plage={[0.24, 0.52]} />
    {/snippet}
    <Rang>
      <R id="osc3.onde" v={5} premiere /><R id="osc3.demi_tons" /><R
        id="osc3.fin"
        v={4}
        modulation={{ de: 0.42, a: 0.66, ici: 0.61 }}
      /><R id="osc3.position" v={38} modulation={{ de: 0.24, a: 0.52, ici: 0.44 }} />
    </Rang>
    <Rang>
      <R id="osc3.torsion" v={2} premiere /><R id="osc3.quantite" v={18} /><R id="osc3.unisson" v={3} /><R
        id="osc3.ecart"
        v={9}
      />
    </Rang>
  </Module>
{:else if nom === 'melange'}
  <Module titre={T.melange}>
    {#snippet ecran()}<Harmoniques parts={HARMONIQUES.parts} bruit={HARMONIQUES.bruit} />{/snippet}
    <Rang>
      <R id="melange.osc1" v={88} premiere /><R id="melange.osc2" v={12} /><R id="melange.osc3" v={22} /><R
        id="melange.sub"
      />
    </Rang>
    <Rang>
      <R id="melange.bruit" v={14} premiere modulation={{ de: 0.14, a: 0.34, ici: 0.2 }} /><R id="melange.mode" /><R
        id="melange.jeu"
      /><R id="melange.glisse" />
    </Rang>
  </Module>
{:else if nom === 'filtres'}
  <Module titre={T.filtres} tenu>
    {#snippet ecran()}
      <Filtre
        reponse={FILTRES.reponse}
        seule={FILTRES.seule}
        raies={FILTRES.raies}
        balayage={FILTRES.balayage}
        axe={AXE}
        points={[
          {
            numero: '1',
            nom: T.filtre(1),
            db: FILTRES.points.un.db,
            frequence: etat.lire('filtre1.coupure'),
            plein: true,
            horizontal: reg('filtre1.coupure'),
            vertical: reg('filtre1.reso'),
          },
          { numero: '2', nom: T.filtre(2), ...FILTRES.points.deux, vertical: reg('filtre2.reso') },
        ]}
      />
    {/snippet}
    {#snippet outils()}
      <Choix noms={T.chemins} choisi={serie} choisir={(i) => (serie = i)} etiquette={T.chemin} hauteur={24} />
    {/snippet}
    <Rang>
      <span class="numero"><span class="un">1</span></span>
      <R id="filtre1.type" premiere part={1.15} />
      <R id="filtre1.coupure" tenue modulation={{ de: 0.748, a: 0.8, ici: 0.775 }} /><R id="filtre1.reso" /><R
        id="filtre1.env"
        v={7}
      /><R id="filtre1.suivi" v={50} /><R id="filtre1.velocite" v={31} /><R id="filtre1.saturation" />
    </Rang>
    <Rang>
      <span class="numero"><span>2</span></span>
      <R id="filtre2.type" v={6} premiere part={1.15} />
      <R id="filtre2.voyelle" v={35} modulation={{ de: 0.35, a: 0.7, ici: 0.5 }} /><R id="filtre2.reso" v={62} /><R
        id="filtre2.env"
      /><R id="filtre2.suivi" /><R id="filtre2.velocite" /><R id="filtre2.melange" v={40} />
    </Rang>
  </Module>
{:else if nom === 'enveloppes'}
  <Module titre={T.enveloppes}>
    {#snippet ecran()}
      <Enveloppe
        prefixe="env_ampli"
        valeurs={enveloppe}
        changer={etat.changer}
        echelle={{ duree: 620, tenue: 430 }}
        derriere={[
          { valeurs: { delai: 0, attaque: 18, palier: 0, declin: 160, maintien: 63, relache: 78 } },
          { valeurs: { delai: 0, attaque: 260, palier: 0, declin: 300, maintien: 30, relache: 120 }, module: true },
        ]}
      />
    {/snippet}
    {#snippet outils()}
      <Choix forme="ecran" noms={T.envs} choisi={vue} choisir={(i) => (vue = i)} etiquette={T.enveloppes} />
    {/snippet}
    <Rang>
      <R id="env_ampli.delai" premiere /><R id="env_ampli.attaque" /><R id="env_ampli.palier" /><R
        id="env_ampli.declin"
      />
    </Rang>
    <Rang>
      <R id="env_ampli.maintien" premiere /><R id="env_ampli.relache" /><R id="env_ampli.courbe" v={-60} /><R
        id="env_ampli.boucle"
      />
    </Rang>
  </Module>
{:else}
  <Module titre="LFO" teinte="citron">
    {#snippet ecran()}<Onde points={ONDES.lfo} marges={{ haut: 37, bas: 17 }} tete={47 / 139} />{/snippet}
    {#snippet outils()}
      <Choix forme="ecran" noms={['1', '2', '3', '4']} choisi={lfo} choisir={(i) => (lfo = i)} etiquette="LFO" />
    {/snippet}
    <Rang>
      <R id="lfo1.forme" v={4} premiere /><R id="lfo1.vitesse" v={3.8} /><R id="lfo1.synchro" /><R id="lfo1.depart" />
    </Rang>
    <Rang>
      <R id="lfo1.montee" v={240} premiere /><R id="lfo1.phase" />
      <CelluleLibre legende={T.vers} unite="c" place={0.34} part={2.1}>
        {#snippet texte()}{T.but} <span class="dose">±34</span>{/snippet}
      </CelluleLibre>
    </Rang>
  </Module>
{/if}

<style>
  .numero {
    width: 26px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .numero span {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 700;
    color: var(--blanc);
    box-shadow: inset 0 0 0 1.5px var(--piste);
  }
  .numero .un {
    background: var(--blanc);
    color: var(--encre);
    box-shadow: none;
  }
  .dose {
    color: var(--citron);
  }
</style>
