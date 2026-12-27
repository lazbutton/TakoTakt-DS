<script lang="ts">
  // Les éléments que la fenêtre à deux modes ajoute à composants/grille/ (le numéro d'une piste, M et S, le motif en
  // petit, le fader d'une place et son niveau), assemblés en places là où la planche compo/Compo les dessine : de
  // quoi les comparer à elle, et l'exemple de la bande des pistes (S105). Les mots sont ceux de la planche.
  import { reglage } from '../../../gen/registre';
  import { BATTERIE, type Projet } from '../../../modele';
  import { BoutonMS, enTeinte, FaderDePlace, Miniature, NiveauDePlace, Numero } from '../../composants/grille';
  import { lireUsine } from '../../ecrans/sonotheque/sources';
  import { miniatureDe } from '../../ecrans/morceau/boucle';
  import { taille } from '../../modes/taille';
  import '../../modes/teintes.css';
  import { morceauCompo, PISTES_DU_MORCEAU, SONS_DU_MORCEAU, type SonsDuMorceau } from './morceau';

  const T = taille(1440, 900);
  const [CW, CH] = T.place;
  const [VW, VH] = T.motif;
  /** La piste choisie, et le pas où passe la lecture. */
  const CHOISIE = BATTERIE;
  const LECTURE = 8;
  const VOLUME = reglage('tranche.volume');

  let projet = $state.raw<Projet | null>(null);
  let volumes = $state(PISTES_DU_MORCEAU.map((p) => p.volume_db));
  let coupees = $state(PISTES_DU_MORCEAU.map(() => false));
  let seules = $state(PISTES_DU_MORCEAU.map(() => false));

  const db = (v: number): string => v.toFixed(1).replace('.', ',').replace('-', '−');

  void (async () => {
    const lus = await Promise.all(SONS_DU_MORCEAU.map(async (id) => [id, await lireUsine(id)] as const));
    projet = morceauCompo(Object.fromEntries(lus) as SonsDuMorceau);
    await document.fonts.ready;
    requestAnimationFrame(() => (document.documentElement.dataset['posee'] = 'oui'));
  })();
</script>

<div class="grille page">
  <div class="bande" style:left="{T.zones.pistes.x}px" style:top="{T.zones.pistes.y}px">
    {#if projet}
      {#each PISTES_DU_MORCEAU as piste, k (piste.place)}
        {const mini = $derived(miniatureDe(projet, k))}
        {const eteinte = $derived(coupees[k] === true || (seules.includes(true) && seules[k] !== true))}
        <div class={['place', { choisie: k === CHOISIE }]} style={enTeinte(piste.teinte)} style:width="{CW}px">
          <div class="gauche" style:width="{VW}px">
            <div class="tete">
              <span class="nom"><Numero n={piste.place} eteint={eteinte} /><b class={{ eteinte }}>{piste.nom}</b></span>
              <span class="son">{piste.son}</span>
              <span class="trait"></span>
              <Miniature
                notes={mini.notes}
                rangees={mini.rangees}
                largeur={VW}
                hauteur={VH}
                choisie={k === CHOISIE}
                {eteinte}
                lecture={LECTURE}
              />
            </div>
            <div class="bas">
              <BoutonMS
                sorte="couper"
                lettre="M"
                etiquette="Couper {piste.nom}"
                actif={coupees[k] === true}
                onclick={() => (coupees[k] = coupees[k] !== true)}
              />
              <BoutonMS
                sorte="seule"
                lettre="S"
                etiquette="Écouter {piste.nom} seule"
                actif={seules[k] === true}
                onclick={() => (seules[k] = seules[k] !== true)}
              />
              <span class="ressort"></span>
              <span class="valeur">{db(volumes[k] ?? 0)}</span>
            </div>
          </div>
          <FaderDePlace
            id="tranche.volume"
            valeur={volumes[k] ?? VOLUME.defaut}
            changer={(v) => (volumes[k] = v)}
            etiquette="Volume, {piste.nom}"
            hauteur={CH - 20}
            eteint={eteinte}
          />
          <NiveauDePlace niveaux={[piste.niveau]} hauteur={CH - 20} eteint={eteinte} />
        </div>
      {/each}
    {/if}
  </div>
</div>

<style>
  .page {
    position: relative;
    width: 1440px;
    height: 900px;
    background: var(--ecran);
  }
  /* La carte de la bande : sa tête de 26, puis ses places. */
  .bande {
    position: absolute;
    width: 1408px;
    height: 170px;
    box-sizing: border-box;
    padding: 46px 14px 12px;
    display: flex;
    gap: 8px;
    border-radius: 14px;
    background: var(--facade);
  }
  .place {
    position: relative;
    height: 112px;
    box-sizing: border-box;
    flex: none;
    padding: 10px 8px 10px 10px;
    display: flex;
    gap: 8px;
    border-radius: 12px;
    background: var(--panneau);
  }
  .place.choisie {
    background: var(--releve);
    box-shadow: inset 0 0 0 1px var(--bord);
  }
  .place.choisie::before {
    content: '';
    position: absolute;
    left: 12px;
    right: 12px;
    top: 0;
    height: 3px;
    border-radius: 0 0 3px 3px;
    background: var(--piste);
  }
  .place :global(.fader) {
    margin-right: -5px;
  }
  .gauche {
    flex: none;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .tete {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
  }
  .nom {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  b {
    font-size: 13px;
    font-weight: 620;
    color: var(--texte);
    white-space: nowrap;
  }
  .choisie b {
    font-weight: 720;
    color: var(--blanc);
  }
  b.eteinte {
    color: var(--discret);
  }
  .son {
    font-size: 11px;
    font-weight: 500;
    line-height: 13px;
    color: var(--legende);
    white-space: nowrap;
  }
  .trait {
    height: 1px;
  }
  .bas {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .ressort {
    flex: 1;
  }
  .valeur {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--legende);
    white-space: nowrap;
  }
</style>
