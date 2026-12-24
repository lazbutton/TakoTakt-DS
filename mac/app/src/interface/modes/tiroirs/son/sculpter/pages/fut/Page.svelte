<script lang="ts">
  // La page du fût (grille/SculpterFut) : le kit est dans le fil, au-dessus ; ici la frappe dessinée, puis ses quatre
  // rangées, Corps, Claque, Bruit, Couleur. « En plus » montre ce que les huit cellules ne disent pas : les sortes de
  // chaque couche, le second son, le bruit métallique, le jeu du fût et ses scènes. La logique est celle de l'ancien
  // écran Batterie (ecrans/batterie/), importée.
  import { untrack } from 'svelte';

  import { FUTS, type IdReglage } from '../../../../../../../gen/registre';
  import { BATTERIE } from '../../../../../../../modele';
  import { nouveauGeste } from '../../../../../../composants/grille';
  import { choix } from '../../../../../../ecrans/batterie/choix';
  import { allumerCouleur, couleurAllumee, kitDe, telQuel, valeurMontree } from '../../../../../../ecrans/batterie/fut';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { Garde, parmi } from '../../../../../../etat/garder';
  import { BATTERIE_TEXTES } from '../../../../../../textes/batterie';
  import { SCULPTER_FUT as T } from '../../../../../../textes/sculpter-fut';
  import Corps from '../../Corps.svelte';
  import Rangee from '../../Rangee.svelte';
  import Reglage from '../../Reglage.svelte';
  import type { UnReglage } from '../../reglages';
  import Frappe from './Frappe.svelte';
  import Jeu from './Jeu.svelte';
  import { avant, muet, places, RANGEES, valeurAutre, type Face, type Rangee as Nom } from './lignes';

  const garde = new Garde('sculpter.fut.face', 0, parmi(2));
  const face = $derived(garde.v as Face);

  /** Le kit qu'on règle : celui de la piste choisie. */
  const tranche = $derived(atelier.piste);
  const fut = $derived(Math.min(choix.fut, FUTS.length - 1));
  const reglages = $derived(kitDe(atelier.projet, tranche).futs[fut]?.reglages ?? {});
  const exact = $derived(telQuel(reglages));

  // Un fût frappé (un pad, le clavier) devient celui qu'on règle.
  let frappes: readonly number[] = atelier.jeu.futs;
  $effect(() => {
    const tenus = atelier.jeu.futs;
    untrack(() => {
      const neuf = tenus.find((f) => !frappes.includes(f));
      if (neuf !== undefined) choix.fut = neuf;
      frappes = tenus;
    });
  });

  const NOMS: Partial<Record<IdReglage, string>> = {
    'fut_claque.coupe_bas': T.noms.coupeBas,
    'fut_jeu.muet': T.noms.muet,
    'fut_jeu.solo': T.noms.solo,
  };
  const pourquoi = (id: IdReglage): string | undefined => {
    const m = muet(reglages, id);
    return m === null ? undefined : m === 'couches' ? T.couches : BATTERIE_TEXTES.muette[m];
  };

  /** Tourner un réglage qui ne s'entend pas sur ce fût l'y fait passer, du même geste : une seule annulation. */
  function changer(id: IdReglage, v: number, geste: number): void {
    const op = avant(tranche, fut, reglages, id);
    if (op !== null) atelier.faire(op, geste);
    atelier.regler({ tranche, rang: fut, id }, v, geste);
  }

  const cellule = (id: IdReglage): UnReglage => ({
    id,
    rang: fut,
    nom: NOMS[id],
    choix: id === 'fut_corps.onde' ? T.ondes : undefined,
    pourquoi: pourquoi(id),
    valeur: valeurAutre(fut, reglages, id),
    changer: (v, geste) => changer(id, v, geste),
  });

  /** Le voyant d'une rangée : sa couche allumée ou non. Le corps d'un son de la DS tel quel ne s'éteint pas. */
  const allume = (r: Nom): boolean =>
    r === 'couleur'
      ? couleurAllumee(reglages)
      : (exact && r === 'corps') || valeurMontree(fut, reglages, `fut_${r}.actif` as 'fut_corps.actif') >= 0.5;
  function basculer(r: Nom): void {
    if (r === 'couleur') atelier.faire(allumerCouleur(tranche, fut, reglages, !allume(r)));
    else changer(`fut_${r}.actif` as IdReglage, allume(r) ? 0 : 1, nouveauGeste());
  }

  const rangees = $derived(
    RANGEES.map((cle) => {
      const t = T.rangees[cle];
      const deLaDs = exact && cle === 'corps' && face === 0;
      return {
        cle,
        nom: t.nom,
        note: deLaDs ? T.rangees.corps.ds : face === 1 ? t.enPlus : t.note,
        cellules: places(cle, face, reglages).map(cellule),
        bascule: deLaDs ? undefined : () => basculer(cle),
        allume: deLaDs || allume(cle),
        jeu: face === 1 && cle === 'couleur',
      };
    }),
  );
  /** La rangée à remplir à la main (la couleur, seconde face) : ses cellules et les scènes. */
  const cles = (c: UnReglage): string => `${tranche} ${c.id} ${c.rang}`;
</script>

<!-- Sous 440 (le son en grand), ses cellules et ses rangées perdent leur air ; la fenêtre d'aujourd'hui lui en donne 558. -->
<Corps etiquette={T.nom} ecart={7} serreSous={440}>
  <Frappe {fut} {face} changerDeFace={() => (garde.v = face === 0 ? 1 : 0)} />
  {#each rangees as r (r.cle)}
    {#if r.jeu}
      <Rangee nom={r.nom} note={r.note} allume={r.allume} basculer={r.bascule}>
        {#each r.cellules as c (cles(c))}<Reglage {...c} rangee={r.nom} />{/each}
        <!-- Une scène ne dit rien des fûts d'un kit de plus : les siens ne sont coupés que d'ici (contrats/PROJET.md). -->
        {#if tranche === BATTERIE}<Jeu {fut} />{/if}
      </Rangee>
    {:else}
      <Rangee nom={r.nom} note={r.note} allume={r.allume} basculer={r.bascule} reglages={r.cellules} cellule={152} />
    {/if}
  {/each}
</Corps>

<style>
  :global(.corps.serre > .rangee) {
    padding-block: 3px;
  }
  :global(.corps.serre .reglage .corps),
  :global(.corps.serre .scenes) {
    padding-block: 4px;
  }
</style>
