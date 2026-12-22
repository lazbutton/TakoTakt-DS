<script lang="ts">
  // Les scènes du set, en pads : les toucher les lance (scenes() des maquettes). Leurs voyants disent, et
  // changent, les pistes qu'elles font jouer ; leur nombre de mesures se glisse ou se tape.
  import { NOMBRES, reglage, TRANCHES } from '../../../gen/registre';
  import { auMorceau, NOMME_VIDE, valeurParmi, type Nomme } from '../../../modele';
  import { BoutonNu, Icone, Menu, nouveauGeste, Titre } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { PAS } from '../../textes/pas';
  import Mesures from './Mesures.svelte';

  /** Les réglages scene.* des cinq pistes, dans l'ordre des tranches. */
  const JOUENT = ['scene.accords', 'scene.basse', 'scene.arpege', 'scene.melodie', 'scene.batterie'] as const;
  const CYCLE = reglage('scene.cycle');

  const nombre = $derived(atelier.valeur(auMorceau('morceau.nb_scenes')));
  const scenes = $derived(
    atelier.projet.morceau.scenes.slice(0, nombre).map((s, i) => ({
      nom: s.nom === '' ? PAS.scene(i + 1) : s.nom,
      cycle: valeurParmi(s.reglages, CYCLE),
      jouent: JOUENT.map((id) => valeurParmi(s.reglages, reglage(id)) !== 0),
    })),
  );
  const position = $derived(magasin.position);
  const ici = $derived(position?.scene ?? -1);
  const attend = $derived(position?.lecture === 1 ? position.scene_suivante : -1);
  /** La mesure où l'on en est dans la scène qui joue, à partir de 1 ; 0 à l'arrêt. */
  const mesure = $derived(position?.lecture === 1 ? position.mesure_scene + 1 : 0);

  const lancer = (scene: number): boolean => magasin.envoyer({ type: 'scene', scene });

  const originale = (i: number): Nomme => atelier.projet.morceau.scenes[i] ?? NOMME_VIDE;
  function ajouter(): void {
    // Une scène neuve part de la dernière : on en change ce qu'on veut.
    const modele = originale(nombre - 1);
    atelier.faire({ op: 'inserer_scene', rang: nombre, scene: { ...modele, nom: PAS.scene(nombre + 1) } });
  }

  let menu = $state<{ rang: number; ancre: HTMLElement } | null>(null);
  let nomme = $state(-1);
  const M = PAS.menu;
  const actions = $derived.by(() => {
    const i = menu?.rang ?? 0;
    return [
      { texte: M.renommer, faire: () => (nomme = i) },
      ...(nombre < NOMBRES.scenes
        ? [
            {
              texte: M.dupliquer,
              faire: () => atelier.faire({ op: 'inserer_scene', rang: i + 1, scene: originale(i) }),
            },
          ]
        : []),
      ...(i > 0
        ? [{ texte: M.avancer, faire: () => atelier.faire({ op: 'deplacer_scene', de: i, vers: i - 1 }) }]
        : []),
      ...(i < nombre - 1
        ? [{ texte: M.reculer, faire: () => atelier.faire({ op: 'deplacer_scene', de: i, vers: i + 1 }) }]
        : []),
      ...(nombre > 1 ? [{ texte: M.supprimer, faire: () => atelier.faire({ op: 'retirer_scene', rang: i }) }] : []),
    ];
  });

  function nommer(i: number, nom: string | null): void {
    if (nomme !== i) return;
    nomme = -1;
    if (nom !== null && nom.trim() !== scenes[i]?.nom)
      atelier.faire({ op: 'nommer', cible: { quoi: 'scene', rang: i }, nom });
  }
</script>

<div class="scenes">
  <div class="ligne"><Titre>{PAS.scenes}</Titre><span class="mot">{PAS.enMesures}</span></div>
  <div class="pads" role="group" aria-label={PAS.scenes}>
    {#each scenes as s, i (i)}
      <div
        class={['pad', { joue: i === ici, attend: i === attend }]}
        style:flex-grow={10 + s.cycle}
        role="presentation"
        oncontextmenu={(e) => {
          e.preventDefault();
          menu = { rang: i, ancre: e.currentTarget };
        }}
      >
        <button
          type="button"
          class="lancer"
          aria-label={PAS.lancer(i + 1, s.nom)}
          aria-pressed={i === ici}
          onclick={() => lancer(i)}
        ></button>
        <div class="tete">
          {#if nomme === i}
            <input
              type="text"
              value={s.nom}
              aria-label={PAS.nomDeLaScene}
              maxlength="80"
              autocomplete="off"
              spellcheck="false"
              onkeydown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') nommer(i, e.currentTarget.value);
                else if (e.key === 'Escape') nommer(i, null);
              }}
              onblur={(e) => nommer(i, e.currentTarget.value)}
              {@attach (champ) => {
                champ.focus();
                champ.select();
              }}
            />
          {:else}
            <span class="nom">{s.nom}</span>
          {/if}
          <Mesures
            nom={PAS.dureeDeLaScene(s.nom)}
            valeur={s.cycle}
            ici={i === ici ? mesure : 0}
            changer={(v, g) => atelier.regler(auMorceau('scene.cycle', i), v, g)}
          />
        </div>
        <div class="pistes">
          {#each JOUENT as id, t (id)}
            <button
              type="button"
              class={['piste', { on: s.jouent[t] }]}
              style:--ton="var(--{TRANCHES[t]?.teinte})"
              aria-label={PAS.joueDansLaScene(TRANCHES[t]?.nom ?? '', s.nom)}
              aria-pressed={s.jouent[t]}
              onclick={() => atelier.regler(auMorceau(id, i), s.jouent[t] === true ? 0 : 1, nouveauGeste())}
            ></button>
          {/each}
        </div>
        <span class="menu">
          <BoutonNu
            icone="bas"
            taille={13}
            etiquette={PAS.menuDeLaScene(s.nom)}
            onclick={(e) => {
              if (e.currentTarget instanceof HTMLElement) menu = { rang: i, ancre: e.currentTarget };
            }}
          />
        </span>
        <div class={['avance', { serree: s.cycle > 24 }]} aria-hidden="true">
          {#each { length: s.cycle }, m (m)}<span class={{ faite: i === ici && m < mesure }}></span>{/each}
        </div>
      </div>
    {/each}
    <button
      type="button"
      class="plus"
      aria-label={PAS.ajouterUneScene}
      disabled={nombre >= NOMBRES.scenes}
      onclick={ajouter}
    >
      <Icone nom="plus" taille={16} />
    </button>
  </div>
</div>

{#if menu}
  {const m = $derived(menu)}
  <Menu
    etiquette={PAS.menuDeLaScene(scenes[m.rang]?.nom ?? '')}
    ancre={m.ancre}
    options={actions.map((a) => a.texte)}
    choisi={-1}
    choisir={(i) => void actions[i]?.faire()}
    fermer={(rendre) => {
      const { ancre } = m;
      menu = null;
      if (rendre && nomme < 0) ancre.focus();
    }}
  />
{/if}

<style>
  .scenes {
    padding: 4px 9px 7px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .ligne {
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .mot {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .pads {
    display: flex;
    gap: 6px;
  }
  .pad {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    height: 74px;
    box-sizing: border-box;
    padding: 9px 11px 10px;
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background: var(--releve);
    box-shadow: inset 0 1px 0 var(--bord);
  }
  .pad:hover {
    background: var(--survol);
  }
  .pad.joue {
    background: color-mix(in srgb, var(--vert) 24%, var(--panneau));
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--vert) 70%, var(--panneau));
  }
  .pad.attend {
    box-shadow: inset 0 0 0 1.5px var(--vert);
  }
  /* Tout le pad se touche ; ce qui se règle est posé dessus. */
  .lancer {
    position: absolute;
    inset: 0;
    border-radius: 8px;
  }
  .tete {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 6px;
    pointer-events: none;
  }
  .nom {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
    font-weight: 640;
    color: var(--texte);
  }
  .joue .nom {
    color: var(--blanc);
  }
  input {
    position: relative;
    pointer-events: auto;
    flex: 1;
    min-width: 0;
    height: 17px;
    box-sizing: border-box;
    margin: 0 0 0 -4px;
    padding: 0 3px;
    border: 0;
    border-radius: 4px;
    background: var(--ecran);
    color: var(--blanc);
    font: inherit;
    font-size: 14px;
    font-weight: 640;
    user-select: text;
    cursor: text;
  }
  input:focus {
    outline: none;
    box-shadow: 0 0 0 1.5px var(--piste);
  }
  .pistes {
    position: relative;
    display: flex;
    align-items: center;
    gap: 5px;
    pointer-events: none;
  }
  .piste {
    position: relative;
    pointer-events: auto;
    width: 8px;
    height: 8px;
    flex: none;
    box-sizing: border-box;
    border-radius: 50%;
    border: 1.5px solid var(--eteint);
  }
  .piste.on {
    border: 0;
    background: var(--ton);
  }
  .piste:hover {
    box-shadow: 0 0 0 2px var(--creux);
  }
  /* Le voyant fait 8 ; sa cible, 13 sur 22, sans déborder sur son voisin. */
  .piste::after {
    content: '';
    position: absolute;
    inset: -8px -3.5px;
  }
  /* Dans le coin, sous les voyants : même sur un pad étroit, il n'en couvre aucun. */
  .menu {
    position: absolute;
    right: 5px;
    bottom: 4px;
    border-radius: 5px;
    background: var(--survol);
    opacity: 0;
    pointer-events: none;
  }
  .pad:hover .menu,
  .pad:focus-within .menu {
    opacity: 1;
    pointer-events: auto;
  }
  .avance {
    display: flex;
    gap: 2px;
    pointer-events: none;
  }
  .avance.serree {
    gap: 1px;
  }
  .avance span {
    flex: 1;
    height: 3px;
    border-radius: 1.5px;
    background: var(--creux);
  }
  .avance .faite {
    background: var(--vert);
  }
  .plus {
    width: 40px;
    height: 74px;
    flex: none;
    box-sizing: border-box;
    border: 1.5px dashed var(--creux);
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--second);
  }
  .plus:hover:not(:disabled) {
    background: var(--releve);
  }
  .plus:disabled {
    color: var(--eteint);
    cursor: default;
  }
</style>
