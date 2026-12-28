<!-- TONE (S422) : l'iris de FILTER 1 et 2, avec le type du filtre à la place du nom du son ; on le touche, il passe au
     suivant. À côté, BODY : le diapason, les quatre dernières des huit molettes du son. -->
<script lang="ts" module>
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import { pageDe } from '../../../../../pupitre/pages';
  import { ETABLI_TONE as T, ETAPES_DU_SON } from '../../../../../textes/etabli-sound';
  import type { PageDeSection } from '../../../../plan/pages';

  const aller = (): void => etabli.passerA('tone');
  export const auPlan: readonly PageDeSection[] = [
    {
      nom: ETAPES_DU_SON.tone,
      pour: 'inst',
      rang: 2,
      aller,
      brique: (p) => pageDe(p, { tranche: atelier.piste, rang: 0, id: 'filtre1.coupure' }),
    },
    {
      nom: T.corps,
      pour: 'inst',
      rang: 2.1,
      aller,
      brique: (p) => pageDe(p, { tranche: atelier.piste, rang: 4, id: 'macro.valeur' }),
    },
  ];
</script>

<script lang="ts">
  import { reglage, type IdReglage } from '../../../../../../gen/registre';
  import { valeurDe, type Adresse } from '../../../../../../modele';
  import { suivant } from '../../../../brique';
  import Brique from '../../../../Brique.svelte';
  import Lieu from '../../../../Lieu.svelte';
  import type { Place } from '../../../../places';
  import { court as ecrit } from '../../../../lettres';
  import { nomCourt } from '../../ciel';
  import type { Fil } from '../../etapes';
  import { moletteAvec } from '../../molettes';

  const fil: Fil = $props();

  const PLACES: readonly Place[] = [
    { ecrans: [{ id: 'iris', noms: T.filtres }] },
    { ecrans: [{ id: 'diapason', noms: [T.corps] }] },
  ];
  const ETEINT = 0.55;
  /** Le bas du nom, sur le dessin : au-dessus, à gauche de l'iris, c'est le type du filtre. */
  const NOM = { droite: 46, bas: 18 } as const;

  const p = $derived(atelier.projet);
  const montre = $derived(atelier.essai ?? p);
  const tranche = $derived(atelier.piste);
  const f = $derived(etabli.quelDe('iris') === 1 ? 'filtre2' : 'filtre1');
  const a = (id: IdReglage, rang = 0): Adresse => ({ tranche, rang, id });
  const eteint = $derived(valeurDe(montre, a(`${f}.actif`)) === 0);
  const type = $derived(reglage(`${f}.type`).choix[valeurDe(montre, a(`${f}.type`))] ?? '');

  /** Régler un filtre éteint l'allume, du même geste. */
  const allume = $derived({ id: `${f}.actif`, vaut: 1 } as const);
  const filtre = $derived([
    moletteAvec(tranche, `${f}.coupure`, allume),
    moletteAvec(tranche, `${f}.reso`, allume),
    moletteAvec(tranche, `${f}.saturation`, allume),
    a('melange.bruit'),
  ]);
  const corps = $derived([4, 5, 6, 7].map((rang) => a('macro.valeur', rang)));

  function toucher(x: number, y: number, mot: string | null): boolean {
    if (mot === null || x > NOM.droite || y > NOM.bas) return false;
    const la = a(`${f}.type`);
    if (eteint) atelier.regler(a(`${f}.actif`), 1);
    else atelier.regler(la, suivant(reglage(la.id), atelier.valeur(la)));
    return true;
  }
</script>

<Lieu page="inst:tone" places={PLACES} {...fil}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'iris'}
      <Brique
        id="iris"
        page={pageDe(p, a(`${f}.coupure`))}
        molettes={filtre}
        largeur={pose.largeur}
        ou={pose.ou}
        plus={{ piste: '', nom: type }}
        lueur={eteint ? ETEINT : 1}
        dire={T.filtres[pose.quel] ?? ''}
        {toucher}
      />
    {:else}
      <Brique
        id="diapason"
        page={pageDe(p, a('macro.valeur', 4))}
        molettes={corps}
        largeur={pose.largeur}
        ou={pose.ou}
        plus={{ piste: '', nom: ecrit(nomCourt(montre, tranche)) }}
        dire={T.corps}
      />
    {/if}
  {/snippet}
</Lieu>
