<script lang="ts">
  // La rangée d'un LFO : son écran, ses huit réglages (ceux de la planche). Calé sur le tempo, c'est sa division qui se
  // règle. Passer au dessin sans points part de la forme qu'on avait, d'une seule annulation. Le huitième réglage est
  // le sens de tous les fils qui partent de ce LFO (fil.sens) : « Stéréo », sans effet dans le moteur, n'est pas là.
  import { reglage, type IdReglage } from '../../../../../../../gen/registre';
  import { LFOS, type IdLfo } from '../../../../../../../modele';
  import { Bouton, BoutonNu, Menu, nouveauGeste, Segments } from '../../../../../../composants/grille';
  import { dessiner, pointsDe } from '../../../../../../ecrans/modulation/fils';
  import {
    ALLURES,
    allureDe,
    FORME,
    hertzLibres,
    semer,
    type TempsLfo,
  } from '../../../../../../ecrans/modulation/lois';
  import { teteDuLfo } from '../../../../../../ecrans/modulation/sources';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { magasin } from '../../../../../../etat/magasin.svelte';
  import { MODULATION } from '../../../../../../textes/modulation';
  import { MOUVEMENT as T } from '../../../../../../textes/sculpter-mouvement';
  import Rangee from '../../Rangee.svelte';
  import type { UnReglage } from '../../reglages';
  import DessinLfo from './DessinLfo.svelte';
  import { noteDuLfo, placesDe, sensCommun } from './mouvement';

  interface Props {
    /** 1 à 4. */
    numero: number;
    /** La rangée du troisième LFO : elle montre aussi le quatrième. */
    choisirNumero?: ((numero: number) => void) | undefined;
  }
  let { numero, choisirNumero }: Props = $props();

  /** Les divisions du cycle où vont les points (0 : libre) : les noms de MODULATION.lfo.grilles. */
  const GRILLES = [0, 4, 8, 16, 32];
  let grille = $state(3);
  let menuGrille = $state<HTMLElement | null>(null);
  let crayon = $state(false);

  const tranche = $derived(atelier.piste);
  const lfo = $derived<IdLfo>(LFOS[numero - 1] ?? 'lfo1');
  const nom = $derived(T.lfo.nom(numero));
  const id = (court: string): IdReglage => `${lfo}.${court}` as IdReglage;
  const lire = (court: string): number => atelier.valeur({ tranche, rang: 0, id: id(court) });
  const fils = $derived(atelier.projet.pistes[tranche]?.son.fils ?? []);

  const forme = $derived(lire('forme'));
  const synchro = $derived(lire('synchro') >= 0.5);
  const points = $derived(pointsDe(atelier, tranche, lfo));
  const temps = $derived<TempsLfo>({
    synchro,
    division: lire('division'),
    vitesse: lire('vitesse'),
    rapide: lire('rapide') >= 0.5,
    depart: lire('depart'),
    phase: lire('phase'),
    tempo: magasin.position?.tempo || atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.tempo' }),
  });
  const tete = $derived(
    teteDuLfo(
      atelier.regards.modulations(tranche),
      numero,
      temps,
      atelier.joue ? (magasin.position?.pas_morceau ?? null) : null,
    ),
  );

  /** Passer au dessin ; sans points, il part de la forme qu'on avait : une seule annulation. */
  function choisirForme(f: number, geste: number): void {
    const adresse = { tranche, rang: 0, id: id('forme') };
    if (f === FORME.dessin && points.length === 0) {
      atelier.faire(
        {
          op: 'ensemble',
          nom: 'dessiner',
          operations: [
            { op: 'regler', adresse, valeur: f },
            { op: 'dessiner', tranche, lfo, points: semer(forme) },
          ],
        },
        geste,
      );
    } else atelier.regler(adresse, f, geste);
  }

  function basculerCrayon(): void {
    crayon = !crayon;
    if (crayon && forme !== FORME.dessin) choisirForme(FORME.dessin, nouveauGeste());
  }
  // Le crayon ne sert qu'au dessin : il se pose quand on quitte le dessin, le LFO ou la piste.
  $effect.pre(() => {
    if (forme !== FORME.dessin) crayon = false;
  });

  const sens = $derived(sensCommun(fils, lfo));
  const reglageSens = $derived.by((): UnReglage => {
    const s = T.lfo.sens;
    const changer = (v: number, geste: number): void => {
      for (const rang of placesDe(fils, lfo)) atelier.regler({ tranche, rang, id: 'fil.sens' }, v, geste);
    };
    return {
      id: 'fil.sens',
      rang: numero - 1,
      nom: s.nom,
      choix: s.choix,
      valeur: sens === 1 ? 1 : 0,
      changer,
      ...(sens === null ? { texte: s.sansFil, pourquoi: s.pourquoi } : sens === 'mixte' ? { texte: s.mixte } : {}),
    };
  });

  /** Libre, calé, ou libre et seize fois plus vite. */
  const reglageAllure = $derived.by((): UnReglage => ({
    id: id('synchro'),
    choix: T.lfo.allures,
    valeur: ALLURES.indexOf(allureDe(temps)),
    changer: (v, geste) => {
      const vers = ALLURES[v];
      const operations = [
        { op: 'regler', adresse: { tranche, rang: 0, id: id('synchro') }, valeur: vers === 'calee' ? 1 : 0 },
        { op: 'regler', adresse: { tranche, rang: 0, id: id('rapide') }, valeur: vers === 'rapide' ? 1 : 0 },
      ] as const;
      atelier.faire({ op: 'ensemble', nom: 'regler', operations }, geste);
    },
  }));

  const reglages = $derived<UnReglage[]>([
    { id: id('forme'), changer: choisirForme },
    synchro ? { id: id('division'), nom: reglage(id('vitesse')).nom } : { id: id('vitesse') },
    reglageAllure,
    { id: id('depart') },
    { id: id('montee') },
    { id: id('phase') },
    { id: id('lissage') },
    reglageSens,
  ]);
</script>

<Rangee
  {nom}
  note={noteDuLfo(forme, synchro, hertzLibres(temps))}
  {reglages}
  large={172}
  tete={84}
  cellule={87}
  source={lfo}
>
  {#snippet ecran(l: number, h: number)}
    <div class="ecran">
      <DessinLfo
        {l}
        {h}
        {lfo}
        {nom}
        {forme}
        {points}
        {tete}
        aimant={GRILLES[grille] ?? 0}
        {crayon}
        dessiner={(p, g) => dessiner(atelier, tranche, lfo, p, g)}
      />
      {#if choisirNumero}
        <span class="autre">
          <Segments
            etiquette={T.lfo.autre}
            noms={['3', '4']}
            choisi={numero - 3}
            choisir={(i) => choisirNumero(i + 3)}
            hauteur={22}
            corps={10}
          />
        </span>
      {/if}
      <span class={['outils', { tenu: crayon }]}>
        <Bouton
          hauteur={22}
          corps={10}
          etiquette="{MODULATION.lfo.aimant} : {MODULATION.lfo.grilles[grille]}"
          aria-haspopup="listbox"
          onclick={(e) => (menuGrille = e.currentTarget as HTMLElement)}
        >
          {MODULATION.lfo.grilles[grille]}
        </Bouton>
        <BoutonNu
          icone="crayon"
          cote={22}
          taille={13}
          enfonce={crayon}
          etiquette="{MODULATION.lfo.dessiner} : {nom}"
          onclick={basculerCrayon}
        />
      </span>
    </div>
  {/snippet}
</Rangee>

{#if menuGrille}
  <Menu
    etiquette={MODULATION.lfo.aimant}
    options={MODULATION.lfo.grilles}
    choisi={grille}
    ancre={menuGrille}
    choisir={(i) => (grille = i)}
    fermer={(rendre) => {
      if (rendre) menuGrille?.focus();
      menuGrille = null;
    }}
  />
{/if}

<style>
  .ecran {
    position: absolute;
    inset: 0;
  }
  .autre {
    position: absolute;
    top: 3px;
    left: 3px;
    opacity: 0.85;
  }
  /* Les outils du dessin se montrent au survol de l'écran, au clavier, ou crayon pris. */
  .outils {
    position: absolute;
    right: 3px;
    bottom: 3px;
    display: flex;
    gap: 2px;
    opacity: 0;
  }
  .ecran:hover .outils,
  .outils:focus-within,
  .outils.tenu {
    opacity: 1;
  }
</style>
