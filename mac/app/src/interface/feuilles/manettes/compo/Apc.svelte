<script lang="ts">
  // L'APC mini en Compo (compo/CompoApc) : chaque bouton avec son rôle et ce qui est imprimé dessous, les vues de ses
  // pads, et ses gestes. En Live, les pads sont les scènes : les noms et les gestes suivent.
  import { Cap } from '../../../composants/grille';
  import { DROITE, IMPRIME, lumieres, type Etat, type Image } from '../../../../modele/manettes/compo';
  import { manettes } from '../../../etat/manettes.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { nomDeScene, nombreDeScenes } from '../../../modes/zones/scenes/matrice/gestes';
  import { COMPO_MANETTES } from '../../../textes/compo-manettes-pages';
  import { MANETTES_PAGES } from '../../../textes/manettes-pages';
  import Dernier from '../Dernier.svelte';
  import DessinApc from '../DessinApc.svelte';
  import { mesuresApc } from '../mesures';
  import type { Geste, Touche } from './geste';
  import Groupe from './Groupe.svelte';
  import { lireApcDeCompo } from './lampes';
  import Tete from './Tete.svelte';
  import { etatMontre, fadersApc, LES_DEUX, lumieresDe, padsTenus, pisteChoisie } from './vivant';

  const T = COMPO_MANETTES.apc;
  const K = COMPO_MANETTES.touches;
  const A = mesuresApc(42);
  const petit = mesuresApc(15);
  const z = A.zones;

  const image = $derived(manettes.compo.image);
  const apc = $derived(lireApcDeCompo(lumieresDe('apc', image), manettes.reglages.lumiere));
  const piste = $derived(pisteChoisie(image));
  const teinte = $derived(piste?.teinte ?? 'rose');
  const faders = $derived(fadersApc(image));
  const shift = $derived(etatMontre().apc.shift);
  const live = $derived(modes.mode === 'live');
  /** En Live et sans Shift, un bouton de droite lance la scène de sa rangée. */
  const droite = $derived(
    live && !shift ? T.droite.map((_, k) => (k < nombreDeScenes() ? nomDeScene(k) : T.sansScene)) : [...T.droite],
  );

  /** Ce que montreraient les pads, sur ce morceau, dans la vue Pas et dans la vue Notes. La batterie n'a pas de notes :
   * la vue Notes montre alors la première mélodie. */
  function vue(notes: boolean): ReturnType<typeof lireApcDeCompo> {
    const etat: Etat = { ...LES_DEUX, apc: { ...LES_DEUX.apc, notes } };
    let { choisie } = image;
    if (notes && piste?.sorte === 'batterie') {
      const places = image.places.map((p, k) => ({ sorte: p?.sorte, place: k + 1 }));
      const autre = places.find((p) => p.sorte === 'melodie') ?? places.find((p) => p.sorte && p.sorte !== 'batterie');
      choisie = autre?.place ?? choisie;
    }
    const montre: Image = { ...image, mode: 'compo', choisie, nouvelle: null };
    return lireApcDeCompo(lumieres(etat, montre, manettes.reglages).apc, manettes.reglages.lumiere);
  }
  const vues = $derived([
    { quoi: 'pas', voyants: vue(false), dit: T.vues.pas, bouton: DROITE.pas },
    { quoi: 'notes', voyants: vue(true), dit: T.vues.notes, bouton: DROITE.notes },
  ] as const);

  // --- Les gestes ------------------------------------------------------------------------------------------

  const imprime = (k: number, couleur = 'vert'): Touche => ({ texte: IMPRIME.droite[k] ?? '', teinte: couleur });
  const bas = (k: number): Touche => ({ texte: IMPRIME.bas[k] ?? '' });
  const SHIFT: Touche = { texte: K.shift, plein: true };
  const UNE_PISTE: Touche = { texte: K.piste, teinte: 'rouge' };
  const pad = (texte: string): Touche => ({ texte, teinte });
  const fleche = (icone: 'gauche' | 'droite' | 'haut' | 'bas'): Touche => ({ texte: K[icone], icone });
  const geste = (dit: readonly [string, string], ...touches: Geste['touches']): Geste => ({ touches, dit });

  const FADERS = [geste(T.volumes, SHIFT, [bas(0), bas(1)]), geste(T.envois, SHIFT, [bas(2), bas(3)])];
  const pistes = $derived(
    live
      ? [geste(T.live.couper, UNE_PISTE), geste(T.live.seule, SHIFT, imprime(DROITE.seule))]
      : [
          geste(T.choisir, UNE_PISTE),
          geste(T.nouvelle, { texte: K.placeLibre, teinte: 'rouge' }),
          geste(T.couper, imprime(DROITE.couper), UNE_PISTE),
          geste(T.seule, imprime(DROITE.seule), UNE_PISTE),
          geste(T.garde, SHIFT, imprime(DROITE.couper)),
          geste(T.vider, imprime(DROITE.effacer), UNE_PISTE),
        ],
  );
  const ecrire = $derived(
    live
      ? [
          geste(T.live.case, pad(K.pad)),
          geste(T.live.lancer, { texte: K.aDroite, teinte: 'vert' }),
          geste(T.live.ecrire, SHIFT, [imprime(DROITE.pas), imprime(DROITE.notes)]),
        ]
      : [
          geste(T.poser, pad(K.pad)),
          geste(T.note, pad(K.padTenu), { texte: K.touche }),
          geste(T.verrou, pad(K.padTenu), { texte: K.molette }),
          geste(T.plusieurs, imprime(DROITE.choisir), pad(K.pads)),
          geste(T.page, SHIFT, [fleche('gauche'), fleche('droite')]),
          geste(T.octave, SHIFT, [fleche('haut'), fleche('bas')]),
          geste(T.fut, imprime(DROITE.couper), pad(K.pad)),
          geste(T.lesVues, [imprime(DROITE.pas), imprime(DROITE.notes)]),
        ],
  );
  const suite = $derived(
    live
      ? [
          geste(T.live.refaire, SHIFT, imprime(DROITE.effacer)),
          geste(T.garder, SHIFT, imprime(DROITE.garder)),
          geste(T.lire, SHIFT, imprime(DROITE.lire)),
        ]
      : [
          geste(T.annuler, imprime(DROITE.effacer)),
          geste(T.garder, imprime(DROITE.garder)),
          geste(T.lire, imprime(DROITE.lire)),
          // Au bas de la colonne, là où la planche est vide : plus haut, il la décalerait toute d'une ligne.
          geste(T.effacer, imprime(DROITE.effacer), pad(K.pad)),
        ],
  );
</script>

<div class="page" style:--piste="var(--{teinte})">
  <Tete titre={T.titre} sous={live ? T.sousLive : T.sous} {piste} />

  <div class="rangee">
    <div class="gauche">
      <div class="cap">
        <Cap>{T.chaque}</Cap>
        <span>{T.dessous}</span>
      </div>
      <div class="boite" style:width="{A.w + 108}px" style:height="{A.h + 72}px">
        <DessinApc
          mesures={A}
          voyants={apc}
          {faders}
          {shift}
          tenus={padsTenus()}
          etiquette={MANETTES_PAGES.dessins.apc}
        />
        {#each droite as nom, k (k)}
          <span
            class="droite"
            data-role-droite={k}
            style:left="{A.w + 12}px"
            style:top="{z.droite.y + k * (A.ph + A.g) - 2}px"
            style:height="{A.ph + 4}px"
          >
            <span class="action">{nom}</span>
            <span class="imprime">{IMPRIME.droite[k]}</span>
          </span>
        {/each}
        <span class="droite" style:left="{A.w + 12}px" style:top="{z.shift.y - 2}px" style:height="{A.bh + 4}px">
          <span class="action">{K.shift}</span>
        </span>
        {#each T.bas as nom, k (k)}
          {const p = $derived(image.places[k] ?? null)}
          <span
            class="bas"
            data-role-bas={k}
            style:left="{z.bas.x + k * (A.u + A.g) - 4}px"
            style:top="{A.h + 10}px"
            style:width="{A.u + 8}px"
          >
            <span class={['numero', { libre: p === null }]} style:--fond={p ? `var(--${p.teinte})` : undefined}>
              {k + 1}
            </span>
            <span class={['sous', { rien: live && k >= 4 }]}>{nom}</span>
            <span class="imprime">{IMPRIME.bas[k]}</span>
          </span>
        {/each}
        <span class="dit pistes" style:left="{A.w + 12}px" style:top="{A.h + 12}px">
          {live ? T.lesPistesLive : T.lesPistes}
        </span>
        <span class="dit" style:left="{A.w + 12}px" style:top="{A.h + 38}px">{T.avecShift}</span>
      </div>

      <div class="dernier"><Dernier appareil="apc" /></div>

      <div class="vues">
        <Cap>{T.vues.titre}</Cap>
        <div class="deux">
          {#each vues as v (v.quoi)}
            <div class="vue" data-vue={v.quoi}>
              <DessinApc mesures={petit} voyants={v.voyants} {faders} etiquette={v.dit[0]} />
              <span class="texte">
                <span class="nom">
                  <strong>{v.dit[0]}</strong>
                  <span class="puce">{IMPRIME.droite[v.bouton]}</span>
                </span>
                <span class="phrase">{v.dit[1]}</span>
              </span>
            </div>
          {/each}
        </div>
      </div>
    </div>

    <div class="colonne">
      <Groupe titre={T.groupes.pistes} gestes={pistes} />
      <Groupe titre={T.groupes.faders} gestes={FADERS} />
    </div>
    <div class="colonne">
      <Groupe titre={live ? T.groupes.scenes : T.groupes.ecrire} gestes={ecrire} />
      <Groupe titre={T.groupes.suite} gestes={suite} />
    </div>
  </div>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .rangee {
    display: flex;
    align-items: flex-start;
    gap: 34px;
  }
  .gauche {
    display: flex;
    flex: none;
    flex-direction: column;
  }
  .cap {
    display: flex;
    align-items: baseline;
    gap: 8px;
    white-space: nowrap;
  }
  .cap span {
    color: var(--legende);
    font-size: 12px;
    font-weight: 500;
  }
  .boite {
    position: relative;
    display: flex;
    align-items: flex-start;
    margin-top: 14px;
  }
  .droite,
  .bas,
  .dit {
    position: absolute;
    display: flex;
    flex-direction: column;
    white-space: nowrap;
  }
  .droite {
    justify-content: center;
  }
  .bas {
    align-items: center;
  }
  .action {
    color: var(--blanc);
    font-size: 13px;
    font-weight: 680;
    line-height: 15px;
  }
  .imprime {
    color: var(--legende);
    font-size: 9.5px;
    font-weight: 650;
    letter-spacing: 0.05em;
    line-height: 12px;
  }
  .bas .imprime {
    font-size: 9px;
  }
  .numero {
    display: flex;
    box-sizing: border-box;
    width: 18px;
    height: 18px;
    align-items: center;
    justify-content: center;
    margin-bottom: 9px;
    border-radius: 6px;
    background: var(--fond);
    color: var(--nuit);
    font-size: 11px;
    font-weight: 800;
  }
  .numero.libre {
    border: 1px dashed var(--eteint);
    color: var(--discret);
  }
  .sous {
    color: var(--second);
    font-size: 10.5px;
    font-weight: 650;
    line-height: 14px;
  }
  /* En Live, l'octave et la page n'ont rien à déplacer. */
  .sous.rien {
    color: var(--discret);
  }
  .dit {
    color: var(--legende);
    font-size: 10.5px;
    font-weight: 600;
  }
  .dit.pistes {
    font-size: 11.5px;
  }
  .dernier {
    position: relative;
    height: 0;
  }
  /* Le dernier message se pose sur la ligne du titre des deux vues : il ne déplace rien quand l'appareil arrive. */
  .dernier :global(p) {
    position: absolute;
    top: 16px;
    left: 204px;
  }
  .vues {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 16px;
  }
  .deux {
    display: flex;
    gap: 16px;
  }
  .vue {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .texte {
    display: flex;
    width: 104px;
    flex-direction: column;
    gap: 3px;
  }
  .nom {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  strong {
    color: var(--blanc);
    font-size: 14px;
    font-weight: 720;
  }
  .puce {
    display: inline-flex;
    height: 22px;
    align-items: center;
    padding: 0 7px;
    border-radius: 6px;
    background: var(--releve);
    box-shadow: inset 0 0 0 1px var(--bord);
    color: var(--vert);
    font-size: 11px;
    font-weight: 720;
  }
  .phrase {
    color: var(--legende);
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
  }
  .colonne {
    display: flex;
    flex: 1 1 0;
    min-width: 0;
    flex-direction: column;
    gap: 22px;
  }
</style>
