<script lang="ts">
  // Sous les molettes : pour le Kick, sa queue dans la salle et la basse qui s'efface ; pour les autres, le pano et qui
  // l'étouffe ; pour tous, au bout de combien de pas il recommence.
  import { ecrireEnLigne, reglage, type IdReglage } from '../../../../gen/registre';
  import { baisseDe, etouffePar, etoufferPar, laBasse, pousseeDeLaBasse, pousserLaBasse } from '../../../../modele';
  import { Glissiere, nouveauGeste, Segments } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { FUTS } from '../../../textes/futs';
  import { FUTS_PANNEAU as T } from '../../../textes/futs-panneau';
  import { bouclerLeFut } from '../grille/gestes';
  import { GrilleDePiste } from '../grille/lois/grille';
  import type { Disposition } from './disposition';
  import Rangee from './Rangee.svelte';

  let { d, largeur }: { d: Disposition; largeur: number } = $props();

  const KICK = 0;
  const BOUCLES = [8, 12, 16, 32, 64];
  /** Qui étouffe d'habitude : le charley, le kick, la caisse, puis les autres. */
  const D_HABITUDE = [2, 0, 1, 4, 3, 5, 6, 7];
  const rail = $derived(largeur - 138);
  const choix = $derived(largeur - 78);

  const tranche = $derived(atelier.piste);
  const f = $derived(futs.choisi);
  const p = $derived(atelier.projet);
  const lire = (id: IdReglage, rang = 0): number => atelier.valeur({ tranche, rang, id });
  const regler = (id: IdReglage, valeur: number, geste: number, rang = 0): void =>
    atelier.regler({ tranche, rang, id }, valeur, geste);

  const grille = $derived(new GrilleDePiste(p, tranche));
  const longueur = $derived(grille.longueurDe(f));
  const boucles = $derived(BOUCLES.includes(longueur) ? BOUCLES : [longueur, 16, 32, 64]);
  function boucler(l: number | undefined): void {
    const o = l === undefined ? null : bouclerLeFut(grille, f, l);
    if (o !== null) atelier.faire(o, nouveauGeste());
  }

  const poussee = $derived(pousseeDeLaBasse(p, tranche));
  const baisse = $derived(-baisseDe(poussee));
  function pousser(q: number, geste: number): void {
    const o = pousserLaBasse(atelier.projet, tranche, q);
    if (o !== null) atelier.faire(o, geste);
    else if (q > 0) atelier.annoncer(T.pleine);
  }

  const par = $derived(etouffePar(p, tranche, f));
  const candidats = $derived.by((): (number | null)[] => {
    const l = [...(par === null ? [] : [par]), ...D_HABITUDE.filter((x) => x !== f && x !== par)].slice(0, 3);
    return [null, ...l.sort((a, b) => D_HABITUDE.indexOf(a) - D_HABITUDE.indexOf(b))];
  });
  function etouffer(x: number | null | undefined): void {
    if (x === undefined || x === par) return;
    const o = etoufferPar(p, tranche, f, x);
    if (o === null) atelier.annoncer(T.sansGroupe);
    else atelier.faire(o, nouveauGeste());
  }
</script>

{#if f === KICK}
  <Rangee
    nom={T.grondement}
    hauteur={d.ligne}
    aide="futs-grondement"
    valeur={ecrireEnLigne(reglage('grondement.quantite'), lire('grondement.quantite'))}
  >
    <Glissiere
      id="grondement.quantite"
      valeur={lire('grondement.quantite')}
      changer={(v, geste) => regler('grondement.quantite', v, geste)}
      largeur={rail}
      etiquette={T.grondement}
    />
  </Rangee>
  <Rangee
    nom={T.pousse}
    hauteur={d.ligne}
    aide="futs-pousse"
    pourquoi={laBasse(p) === null ? T.sansBasse : undefined}
    valeur={poussee === 0 ? T.non : Number.isFinite(baisse) && baisse < 60 ? T.db(baisse) : T.silence}
  >
    <Glissiere id="grondement.quantite" valeur={poussee} changer={pousser} largeur={rail} etiquette={T.pousse} />
  </Rangee>
{:else}
  <Rangee
    nom={T.pano}
    hauteur={d.ligne}
    valeur={ecrireEnLigne(reglage('fut_couleur.pano'), lire('fut_couleur.pano', f))}
  >
    <Glissiere
      id="fut_couleur.pano"
      valeur={lire('fut_couleur.pano', f)}
      changer={(v, geste) => regler('fut_couleur.pano', v, geste, f)}
      largeur={rail}
      centre
      etiquette={T.pano}
    />
  </Rangee>
  <Rangee nom={T.etouffe} hauteur={d.ligne} aide="futs-etouffe">
    <Segments
      etiquette={T.etouffe}
      noms={candidats.map((x) => (x === null ? T.personne : FUTS.nom(x)))}
      choisi={candidats.indexOf(par)}
      choisir={(i) => etouffer(candidats[i])}
      hauteur={d.choix}
      largeur={choix}
      corps={11}
    />
  </Rangee>
{/if}
<Rangee nom={T.boucle} hauteur={d.ligne} aide="futs-boucle">
  <Segments
    etiquette={T.boucle}
    noms={boucles.map(String)}
    choisi={boucles.indexOf(longueur)}
    choisir={(i) => boucler(boucles[i])}
    hauteur={d.choix}
    largeur={choix}
    corps={11}
  />
</Rangee>
