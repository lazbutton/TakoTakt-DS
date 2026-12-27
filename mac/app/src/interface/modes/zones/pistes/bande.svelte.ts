// Ce que montre la bande des pistes et qui n'est pas au projet : ce que règlent ses faders, ceux qu'un contrôleur
// tient, la piste dont le menu est ouvert, la piste de plus qu'on demande. Une seule fois pour l'écran et pour les
// contrôleurs (S111). Ce qu'on fait des pistes : gestes.ts. Le mode d'emploi : LISEZMOI.md.
import type { Banque } from '../../../../modele/manettes/types';
import { ecrire, FINE, reglage, type IdReglage } from '../../../../gen/registre';
import type { Adresse, Sorte } from '../../../../modele';
import { SORTES } from '../../../../modele/manettes/compo';
import { atelier } from '../../../etat/atelier.svelte';
import { lieux } from '../../../etat/lieux.svelte';
import { live } from '../../../etat/live.svelte';
import { sEntendent } from '../../../etat/vues';
import { CADRE } from '../../../textes/cadre';
import { COMPO_PISTES as T } from '../../../textes/compo-pistes';
import { FEUILLE, sorteProposee } from './gestes';

/** Les places de la bande, de 1 à 8. */
export const PLACES = 8;
const GENERAL = 7;
/** Les sortes, dans l'ordre de « Nouvelle piste » : le même pour l'écran et pour le MiniLab. */
export const ORDRE_DES_SORTES: readonly Sorte[] = SORTES.map((s) => s.id);

const PAR_BANQUE = {
  volumes: 'tranche.volume',
  panos: 'tranche.pano',
  echo: 'tranche.envoi_echo',
  reverbe: 'tranche.envoi_reverbe',
} as const satisfies Record<Exclude<Banque, 'macros'>, IdReglage>;

/** Ce que règle un fader, et ce qu'on en lit. */
export interface Fader {
  readonly adresse: Adresse;
  readonly valeur: number;
  /** « −15,5 », « G 18 », « 31 % ». */
  readonly texte: string;
  /** La macro qu'il mène, quand ce sont elles ; null : un réglage de la piste de sa place. */
  readonly macro: string | null;
  /** Pour un lecteur d'écran. */
  readonly etiquette: string;
}

export class Bande {
  /** Les faders qu'un contrôleur tient, comptés de 0 ; 8 : le général. */
  tenus = $state.raw<readonly number[]>([]);
  /** La tranche dont le menu est ouvert ; null : aucun. */
  menu = $state<number | null>(null);
  private montree = $state<Sorte>('melodie');

  /** Les pistes, par tranche : s'entendent-elles ? En jouant, ce que dit le moteur, scène comprise ; à l'arrêt, les
   * coupures seules : il parlerait encore de la dernière scène (comme estEntendue de Jouer). */
  readonly entendues = $derived.by(() => (atelier.joue ? atelier.entendues : sEntendent(atelier.projet)));

  /** Ce que règlent les huit faders : la même banque que celle de Jouer et de l'APC (live.banque), gardée avec le
   * projet. */
  get banque(): Banque {
    return live.banque;
  }
  set banque(b: Banque) {
    live.banque = b;
  }

  /** La piste de plus qu'on demande : la place qu'on a pressée, telle quelle jusqu'à sa création, et la sorte
   * montrée ; null : aucune. */
  readonly nouvelle = $derived.by((): { readonly place: number; readonly sorte: Sorte } | null => {
    const f = lieux.feuille;
    if (f?.nom !== FEUILLE) return null;
    const place = typeof f.pour === 'number' ? f.pour : Math.min(atelier.places.length + 1, PLACES);
    return { place, sorte: this.montree };
  });

  /** Ouvre « Nouvelle piste » pour cette place ; null : y renonce. */
  demander(place: number | null): void {
    if (place === null) {
      if (this.nouvelle !== null) lieux.fermer();
      return;
    }
    const sorte = sorteProposee(atelier.projet, ORDRE_DES_SORTES);
    if (sorte === null) return atelier.annoncer(T.plusDePlace);
    this.montree = sorte;
    this.menu = null;
    lieux.ouvrir(FEUILLE, place);
  }
  /** Montre cette sorte, sans rien créer. */
  montrer(sorte: Sorte): void {
    this.montree = sorte;
  }

  /** Ce que règle le fader de cette place (de 1 à 8), selon la banque : la piste qui y est, ou une macro de la piste
   * choisie. null : rien. */
  fader(place: number): Fader | null {
    const { banque } = this;
    const macros = banque === 'macros';
    const tranche = macros ? atelier.piste : atelier.trancheDe(place);
    const piste = tranche === null ? undefined : atelier.projet.pistes[tranche];
    if (tranche === null || piste === undefined) return null;
    const adresse: Adresse = macros
      ? { tranche, rang: place - 1, id: 'macro.valeur' }
      : { tranche, rang: 0, id: PAR_BANQUE[banque] };
    const r = reglage(adresse.id);
    const macro = macros ? piste.son.macros[place - 1]?.nom || CADRE.dock.macro(place) : null;
    return { ...this.lire(adresse), macro, etiquette: T.fader(macro ?? r.nomLong, atelier.nomDe(tranche)) };
  }
  /** Celui du général : son volume, toujours. */
  general(): Fader {
    const adresse: Adresse = { tranche: GENERAL, rang: 0, id: 'tranche.volume' };
    return { ...this.lire(adresse), macro: null, etiquette: T.fader(reglage(adresse.id).nomLong, T.general) };
  }
  private lire(adresse: Adresse): { adresse: Adresse; valeur: number; texte: string } {
    const valeur = atelier.valeur(adresse);
    const { texte, unite } = ecrire(reglage(adresse.id), valeur);
    if (adresse.id === 'tranche.pano') return { adresse, valeur, texte: texte === '0' ? T.centre : texte };
    return { adresse, valeur, texte: unite === '%' ? `${texte}${FINE}${unite}` : texte };
  }
}

/** La bande des pistes : une seule pour toute l'app. */
export const bande = new Bande();
