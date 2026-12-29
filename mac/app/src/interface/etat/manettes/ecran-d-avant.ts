// L'écran de la fenêtre à deux modes, pour les contrôleurs (S111) : sa grille, ses pas choisis, sa bande, sa feuille
// « Nouvelle piste ».
import { motifVide } from '../../../modele';
import { NOMBRES } from '../../../gen/registre';
import { bande } from '../../modes/zones/pistes/bande.svelte';
import { creer, doubler, vider } from '../../modes/zones/pistes/gestes';
import { mettre } from '../../modes/zones/scenes/gestes';
import { ecriture } from '../../modes/zones/grille/ecriture.svelte';
import { GrilleDeCompo } from '../../modes/zones/grille/grille';
import { macros } from '../../modes/zones/son/macros.svelte';
import { MANETTES } from '../../textes/manettes';
import { atelier } from '../atelier.svelte';
import { futs } from '../futs.svelte';
import { lieux } from '../lieux.svelte';
import { modes } from '../modes.svelte';
import type { EcranDesRoles } from './ecran';
import { garder } from './garder';

export const ecranDAvant: EcranDesRoles = {
  get mode() {
    return modes.mode;
  },
  aller: (mode) => modes.aller(mode),
  get projet() {
    return atelier.projet;
  },
  choisirPiste: (tranche) => lieux.choisirPiste(tranche),
  get onglet() {
    return futs.onglet;
  },
  tourner: () => undefined,
  get attend() {
    return macros.attend;
  },

  grille(tranche) {
    const bas = tranche === atelier.piste ? ecriture.grille.bas : null;
    return new GrilleDeCompo(atelier.projet, tranche, { bas, octaves: ecriture.octaves });
  },
  get cadrage() {
    return [ecriture.grille.bas, ecriture.octaves];
  },
  get premiere() {
    return ecriture.premiereRangee;
  },
  /** Dès qu'on écrit, les notes que montre une mélodie ne bougent plus (la grille fait de même ; c'est la même valeur
   * gardée). */
  ecrire(g, o, geste) {
    if (o === null) return;
    if (g.genre === 'melodie' && g.tranche === atelier.piste) atelier.noterEcran(`composer.bas.${g.tranche}`, g.bas);
    atelier.faire(o, geste);
  },
  verrouiller: (_, rang, faire, geste) => atelier.faire(faire(rang), geste),
  etendue: () => NOMBRES.pas,
  vide: (tranche) => motifVide(atelier.projet, tranche),
  vider: (tranche, geste) => vider(tranche, geste),
  doubler: (tranche, geste) => void doubler(tranche, geste),
  get page() {
    return ecriture.page;
  },
  allerALaPage: (page) => ecriture.allerALaPage(page),
  changerOctave: (sens) => void ecriture.changerOctave(sens),
  get choisis() {
    return ecriture.choisis;
  },
  choisirCeux: (rangs) => ecriture.choisirCeux(rangs),
  garder,
  ecritSeul: false,

  get nouvelle() {
    return bande.nouvelle;
  },
  demander: (place) => bande.demander(place),
  montrer: (sorte) => bande.montrer(sorte),
  creer: (place, sorte, geste) => void creer(place, sorte, geste),

  mettre,
  get aAnnuler() {
    return atelier.aAnnuler !== null;
  },
  get aRefaire() {
    return atelier.aRefaire !== null;
  },
  annuler: () => atelier.annuler(),
  refaire: () => atelier.refaire(),
  annonces: MANETTES.annonces,
};
