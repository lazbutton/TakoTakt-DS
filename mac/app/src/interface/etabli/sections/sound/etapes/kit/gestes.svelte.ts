// Ce qu'on fait d'un kit sur l'établi (S425) : choisir un fût et l'entendre, prendre son son dans un autre kit, tourner
// ses huit molettes. Les opérations sont celles de la fenêtre du Mac (modele/futs/, zones/futs/kits/) ; un geste, une
// annulation. À l'arrêt, le fût se fait entendre ; en lecture, la boucle le joue.
import {
  VIDE,
  joueTelQuel,
  HUIT_DU_FUT,
  type Adresse,
  type RangDesHuit,
  type Reglages,
} from '../../../../../../modele';
import { kitDe, passerEnCouches } from '../../../../../ecrans/batterie/fut';
import type { Entree } from '../../../../../ecrans/sonotheque/catalogue';
import { sonotheque } from '../../../../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../../../../etat/atelier.svelte';
import { futs } from '../../../../../etat/futs.svelte';
import { KITS_A_L_ECRAN } from '../../../../../etendue';
import { lignesDesKits, prendreLaCase, vientDe, type LigneDeKit } from '../../../../../modes/zones/futs/kits/kits';
import { jouerALaMain } from '../../../../../pupitre/morceau';
import { battement } from '../../../../battement.svelte';
import type { MoletteLibre } from '../../../../brique';
import { avant } from '../../garde.svelte';
import { huitTournee, kitTourne } from './lois';

const FORCE = 100;
/** Ce qu'on laisse entre deux frappes d'un fût qu'on règle à l'arrêt, en ms. */
const REDIRE = 160;

/** Les réglages du fût choisi, dans le morceau. */
export const reglagesDuFut = (): Reglages => kitDe(atelier.projet, atelier.piste).futs[futs.choisi]?.reglages ?? VIDE;
export const auFut = (id: Adresse['id']): Adresse => ({ tranche: atelier.piste, rang: futs.choisi, id });

/** Choisit ce fût et le frappe. */
export const frapper = (fut: number): void => futs.toucher(fut, { entendre: true, force: FORCE });
/** À appeler en créant l'écran : un fût frappé à la main (un verre, la bande, un contrôleur) fait tinter les dessins. */
export function tinter(): void {
  let vus: readonly number[] = [];
  $effect(() => {
    const la = atelier.jeu.futs;
    for (const f of la) {
      if (vus.includes(f)) continue;
      jouerALaMain(atelier.piste, f, FORCE, performance.now() / 1000);
      battement.tenir();
    }
    vus = la;
  });
}
let derniere = -Infinity;
/** À l'arrêt, ce qu'on vient de changer s'entend, sans mitrailler tout le long d'un glissé. */
export function redire(): void {
  const n = performance.now();
  if (atelier.joue || n - derniere < REDIRE) return;
  derniere = n;
  frapper(futs.choisi);
}

/** DRUM : le fût d'à côté. */
export const LE_FUT: MoletteLibre = {
  choix: true,
  tourner: (n) => frapper(Math.min(Math.max(futs.choisi + n, 0), 7)),
  toucher: () => frapper((futs.choisi + 1) % 8),
};

// --- Les kits ---------------------------------------------------------------------------------------------------

/** Ceux d'usine, dans l'ordre de la carte des sons. */
export const lesKits = (): readonly LigneDeKit[] => lignesDesKits(sonotheque.entrees, () => null);
/** La rangée n'en tient que huit : les premiers, celui de la piste à la place du dernier s'il est plus loin. */
export function kitsDeLaRangee(): readonly LigneDeKit[] {
  const tous = lesKits();
  const huit = tous.slice(0, KITS_A_L_ECRAN);
  const ici = tous.find((l) => l.entree.son.id === kitDeLaPiste());
  return ici === undefined || huit.includes(ici) ? huit : [...huit.slice(0, -1), ici];
}
/** Le kit de la piste, quand elle en vient ; '' : de nulle part qu'on sache. */
export const kitDeLaPiste = (): string => atelier.projet.pistes[atelier.piste]?.son.origine ?? '';
/** Tout le kit, les fûts épinglés gardés. */
export const prendreLeKit = (e: Entree): Promise<void> => avant.prendre(e);

function prendreDansUnKit(vers: (ici: number, combien: number) => number, geste: number): void {
  const kits = lesKits();
  if (kits.length === 0) return;
  const [p, tranche, f] = [atelier.projet, atelier.piste, futs.choisi];
  const ici = kits.findIndex((l) => vientDe(p, tranche, f, l));
  const la = vers(ici, kits.length);
  const ligne = kits[la];
  const operation = ligne === undefined || la === ici ? null : prendreLaCase(p, tranche, f, ligne);
  if (operation === null) return;
  atelier.faire(operation, geste);
  redire();
}
/** KIT : le même fût, pris dans un autre kit. */
export const LE_SON: MoletteLibre = {
  choix: true,
  tourner: (n, geste) => prendreDansUnKit((ici, combien) => kitTourne(ici, n, combien), geste),
  toucher: (_, geste) => prendreDansUnKit((ici, combien) => (ici + 1) % combien, geste),
};

// --- Les huit molettes --------------------------------------------------------------------------------------------

function ecrire(rang: RangDesHuit, valeur: number | null, geste: number): void {
  const [tranche, f] = [atelier.piste, futs.choisi];
  // Un son de la DS joué tel quel les ignore : il passe en couches, dans la même annulation.
  const r = reglagesDuFut();
  if (joueTelQuel(r)) atelier.faire(passerEnCouches(tranche, f, r), geste);
  atelier.faire({ op: 'regler', adresse: auFut(HUIT_DU_FUT[rang]), valeur }, geste);
  redire();
}
/** Une des huit, de TUNE à SPACE. Deux touchers la rendent au son. */
export const uneDesHuit = (rang: RangDesHuit): MoletteLibre => ({
  tourner: (n, geste) => ecrire(rang, huitTournee(reglagesDuFut(), rang, n), geste),
  toucher: (deux, geste) => {
    if (deux) ecrire(rang, null, geste);
  },
});
