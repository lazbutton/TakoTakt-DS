// La scène de Batterie.png : la batterie de la démo, ses cinq autres fûts remplis comme la maquette, le Kick
// refait en couches sur les valeurs qu'elle montre, ses macros, et l'Accord qu'on tient. EnVrai.svelte
// l'appelle ; seuls des gestes de l'app la posent.
import { NOMBRES, type IdReglage } from '../../gen/registre';
import { BATTERIE, PAS_VIDE, type Pas } from '../../modele';
import { choix } from '../ecrans/batterie/choix';
import { batterieDe, reglagesDuModele } from '../ecrans/batterie/fut';
import { atelier } from '../etat/atelier.svelte';
import type { FauxPont } from '../etat/faux';

declare global {
  interface Window {
    /** Pour les essais de l'écran Batterie : l'app et ce qu'elle a envoyé. */
    batterie?: { atelier: typeof atelier; pont: FauxPont };
  }
}

/** Les macros de la maquette, dans l'ordre. */
const MACROS: readonly (readonly [string, number])[] = [
  ['Poids', 72],
  ['Claque', 24],
  ['Longueur', 48],
  ['Crasse', 35],
  ['Salle', 8],
  ['Accord', 39],
  ['Serre', 20],
  ['Hasard', 12],
];

/** Les modèles de la maquette : Rond, Claire, 808, Long, Salle, Peau, Bois, Cloche. */
const MODELES = [0, 0, 0, 4, 4, 4, 4, 4];

/** Le Kick de la maquette, en couches. */
const KICK: Readonly<Record<string, number>> = {
  'fut.couches': 1,
  'fut_corps.accord': 52,
  'fut_corps.chute': 18,
  'fut_corps.vitesse': 26,
  'fut_corps.declin': 285,
  'fut_corps.courbe': -40,
  'fut_corps.fm': 0,
  'fut_corps.phase': 0,
  'fut_corps.niveau': 100,
  'fut_claque.hauteur': 2400,
  'fut_claque.duree': 6,
  'fut_claque.coupe_bas': 1200,
  'fut_claque.durete': 64,
  'fut_claque.retard': 0,
  'fut_claque.hasard': 12,
  'fut_claque.velocite': 70,
  'fut_claque.niveau': 24,
  'fut_bruit.sorte': 1,
  'fut_bruit.filtre': 1,
  'fut_bruit.coupure': 3100,
  'fut_bruit.reso': 20,
  'fut_bruit.declin': 110,
  'fut_bruit.attaque': 0,
  'fut_bruit.eclats': 1,
  'fut_bruit.stereo': 60,
  'fut_bruit.niveau': 12,
  'fut_couleur.genre': 0,
  'fut_couleur.saturation': 35,
  'fut_couleur.ecrase': 20,
  'fut_couleur.graves': 3,
  'fut_couleur.aigus': 0,
  'fut_couleur.volume': 100,
  'fut_couleur.pano': 0,
  'fut_couleur.echo': 0,
  'fut_couleur.reverbe': 8,
};

/** Les frappes des fûts que la démo laisse vides : pas → [vélocité, chance]. */
const FRAPPES: readonly (readonly [number, ReadonlyMap<number, readonly [number, number]>])[] = [
  [3, new Map([14, 30, 46, 62].map((k) => [k, [90, 100] as const]))],
  [
    4,
    new Map<number, readonly [number, number]>([
      [12, [80, 100]],
      [28, [80, 100]],
      [44, [80, 100]],
      [60, [96, 100]],
      [62, [60, 70]],
    ]),
  ],
  [5, new Map()],
  [
    6,
    new Map(
      [3, 6, 11, 19, 22, 27, 35, 38, 43, 51, 54, 59].map((k) => [
        k,
        [45 + ((k * 37) % 50), k % 3 === 0 ? 60 : 100] as const,
      ]),
    ),
  ],
  [7, new Map()],
];

export async function poserBatterie(pont: FauxPont): Promise<void> {
  atelier.choisirPiste(BATTERIE);
  atelier.onglet = 'son';
  choix.fut = 0;
  // Comme sur la maquette : du côté Atelier (la démo vient de la DS).
  atelier.regler({ tranche: BATTERIE, rang: 0, id: 'piste.cote' }, 1);
  MACROS.forEach(([nom, valeur], rang) => {
    atelier.faire({ op: 'nommer', cible: { quoi: 'macro', tranche: BATTERIE, rang }, nom });
    atelier.regler({ tranche: BATTERIE, rang, id: 'macro.valeur' }, valeur);
  });
  atelier.regler({ tranche: BATTERIE, rang: 0, id: 'motif.longueur' }, NOMBRES.pas);
  const piste = batterieDe(atelier.projet);
  const futs = piste.futs.map((x, f) => reglagesDuModele(f, MODELES[f] ?? 0, x.reglages));
  atelier.faire({ op: 'poser_son', tranche: BATTERIE, son: piste.son, futs });
  for (const [id, valeur] of Object.entries(KICK))
    atelier.regler({ tranche: BATTERIE, rang: 0, id: id as IdReglage }, valeur);
  for (const [f, frappes] of FRAPPES) {
    const pas: Pas[] = Array.from({ length: NOMBRES.pas }, (_, k) => {
      const [velocite, chance] = frappes.get(k) ?? [];
      return velocite === undefined || chance === undefined
        ? PAS_VIDE
        : { reglages: { 'frappe.actif': 1, 'frappe.velocite': velocite, 'frappe.chance': chance }, verrous: {} };
    });
    atelier.faire({ op: 'poser_pas', tranche: BATTERIE, rang: f * NOMBRES.pas, pas });
  }
  window.batterie = { atelier, pont };
  atelier.jeu.frapper(0, 100);
  // L'écran se pose, puis on prend l'Accord, comme sur la maquette.
  await new Promise((ok) => setTimeout(ok, 60));
  document.querySelector<HTMLElement>('[data-reglage="fut_corps.accord"] [tabindex]')?.focus();
}
