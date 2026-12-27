<script lang="ts">
  // Les éléments de composants/grille/ à la place exacte qu'ils ont sur la planche du système (« Le pad, dans tous
  // ses états », « Ce qu'on touche » de systeme(), outils/maquettes_grille.py) : pour les comparer à
  // grille/Systeme.png. Le reste de la planche (les titres, les couleurs, les règles) n'est pas refait.
  import {
    Bouton,
    enTeinte,
    Etiquette,
    FaderDroit,
    Molette,
    Pad,
    PetitFader,
    Repere,
    Segments,
  } from '../../composants/grille';
  import { FORCES, forceDe } from '../../ecrans/morceau/force';
  import { etat } from '../etat.svelte';

  const ETATS = [
    ['éteint', {}],
    ['un temps', { temps: true }],
    ['la lecture y passe', { joue: true }],
    ['doux', { allume: true, force: forceDe(FORCES.doux) }],
    ['moyen', { allume: true, force: forceDe(FORCES.moyen) }],
    ['fort', { allume: true }],
    ['la suite d’une note', { allume: true, queue: true }],
    ['tenu', { allume: true, tenu: true }],
    ['verrouillé', { allume: true, verrou: true }],
    ['où tomberait la note', { fantome: true }],
  ] as const;

  let brillance = $state(62);
  let volume = $state(-6);
  let echo = $state(0.38);
  let force = $state(2);
  let mode = $state(0);
  const noter =
    (id: string, poser: (v: number) => void) =>
    (v: number, geste = 0): void => {
      poser(v);
      etat.noter(id, v, geste);
    };
</script>

<div class="grille planche">
  <div class="etats" style={enTeinte('cyan')}>
    {#each ETATS as [nom, p] (nom)}
      <span class="etat"><Pad etiquette={nom} {...p} /><span class="nom">{nom}</span></span>
    {/each}
  </div>

  <div class="touche" style={enTeinte('violet')}>
    <Molette
      id="macro.valeur"
      nom="Brillance"
      numero={1}
      largeur={84}
      valeur={brillance}
      changer={noter('macro.valeur', (v) => (brillance = v))}
    />
    <PetitFader id="tranche.volume" valeur={volume} changer={noter('tranche.volume', (v) => (volume = v))} />
    <span class="pile live" style={enTeinte('citron')}>
      <FaderDroit etiquette="Écho" dose={echo} hauteur={96} changer={noter('live.echo', (v) => (echo = v))} />
      <span class="nom gras">Écho</span>
    </span>
    <span class="pile dix">
      <span class="rang">
        <Bouton icone="sortir" plein teinte="rose">Exporter</Bouton>
        <Bouton icone="de">Idées</Bouton>
        <Bouton icone="corbeille" etiquette="Effacer" />
      </span>
      <span class="rang">
        <Segments
          etiquette="Force"
          noms={['Doux', 'Moyen', 'Fort']}
          choisi={force}
          choisir={noter('force', (v) => (force = v))}
        />
        <Segments
          forme="pastilles"
          teinte="rose"
          etiquette="Mode"
          noms={['Simple', 'Complet']}
          choisi={mode}
          choisir={noter('mode', (v) => (mode = v))}
        />
      </span>
    </span>
    <span class="pile dix">
      <span class="ancre"><Etiquette gauche={0}>APC · les pads</Etiquette></span>
      <span class="ancre"><Etiquette gauche={0}>MiniLab · les 8 molettes</Etiquette></span>
    </span>
    <span class="cadre">
      <span class="panneau"></span>
      <span class="zone"><Repere texte="APC" /></span>
    </span>
  </div>
</div>

<style>
  .planche {
    position: relative;
    width: 1440px;
    height: 1300px;
    overflow: hidden;
    background: var(--facade);
  }
  .etats {
    position: absolute;
    left: 60px;
    top: 731px;
    display: flex;
    align-items: flex-end;
    gap: 18px;
  }
  .etat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }
  .nom {
    font-size: 12px;
    font-weight: 560;
    color: var(--second);
    white-space: nowrap;
  }
  .nom.gras {
    font-weight: 600;
  }
  .touche {
    position: absolute;
    left: 60px;
    top: 865px;
    display: flex;
    align-items: center;
    gap: 34px;
  }
  .pile {
    display: flex;
    flex-direction: column;
    flex: none;
  }
  .live {
    align-items: center;
    gap: 6px;
  }
  .dix {
    gap: 10px;
  }
  .rang {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .ancre {
    position: relative;
    width: 190px;
    height: 20px;
  }
  .cadre {
    position: relative;
    width: 150px;
    height: 60px;
    flex: none;
    margin-left: 10px;
  }
  .panneau {
    position: absolute;
    left: 6px;
    top: 6px;
    width: 138px;
    height: 48px;
    border-radius: 8px;
    background: var(--panneau);
  }
  .zone {
    position: absolute;
    left: 0;
    top: 0;
    width: 138px;
    height: 48px;
  }
</style>
