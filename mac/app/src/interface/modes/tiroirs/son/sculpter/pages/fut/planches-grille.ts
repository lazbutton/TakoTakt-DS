// La page du fût contre sa planche : le kit, la frappe du Kick dessinée, ses quatre rangées. La planche est un dessin :
// ses valeurs sont posées ici (le Kick en Rond, en couches), et le kit du morceau donne ses modèles. Ce qui s'en écarte
// encore est dans « raison » : une loi dessinée au lieu d'une forme, les jauges à leur vraie place.
import type { IdReglage } from '../../../../../../../gen/registre';
import type { OutilsDeVue, VueGrille } from '../../../../../../galerie/grille/types';

const BATTERIE = 4;

/** Ce que montre la planche pour le Kick. */
const KICK: Partial<Record<IdReglage, number>> = {
  'fut.modele': 0,
  'fut.couches': 1,
  'fut_corps.onde': 0,
  'fut_corps.accord': 52,
  'fut_corps.chute': 18,
  'fut_corps.vitesse': 26,
  'fut_corps.declin': 285,
  'fut_corps.courbe': -40,
  'fut_corps.fm': 0,
  'fut_corps.phase': 0,
  'fut_corps.niveau': 100,
  'fut_claque.sorte': 0,
  'fut_claque.hauteur': 2400,
  'fut_claque.duree': 6,
  'fut_claque.coupe_bas': 1200,
  'fut_claque.durete': 64,
  'fut_claque.retard': 0,
  'fut_claque.hasard': 12,
  'fut_claque.velocite': 70,
  'fut_claque.niveau': 24,
  'fut_bruit.sorte': 0,
  'fut_bruit.filtre': 1,
  'fut_bruit.coupure': 3100,
  'fut_bruit.reso': 20,
  'fut_bruit.declin': 110,
  'fut_bruit.attaque': 0,
  'fut_bruit.eclats': 1,
  'fut_bruit.stereo': 60,
  'fut_bruit.niveau': 12,
  'fut_couleur.saturation': 35,
  'fut_couleur.ecrase': 20,
  'fut_couleur.graves': 3,
  'fut_couleur.aigus': 0,
  'fut_couleur.volume': 100,
  'fut_couleur.pano': 0,
  'fut_couleur.echo': 0,
  'fut_couleur.reverbe': 8,
};

/** Les modèles qu'écrit la planche, du Kick à la Ride. */
const MODELES = [0, 0, 0, 4, 4, 4, 4, 4];

async function poser(o: OutilsDeVue): Promise<void> {
  // Pour les essais, dans la galerie seulement (le type est déclaré par ../../vue.ts).
  window.sculpter = { atelier: o.atelier, lieux: o.lieux, pont: o.pont };
  const { atelier } = o;
  MODELES.forEach((modele, rang) => atelier.regler({ tranche: BATTERIE, rang, id: 'fut.modele' }, modele));
  for (const [id, valeur] of Object.entries(KICK) as [IdReglage, number][])
    atelier.regler({ tranche: BATTERIE, rang: 0, id }, valeur);
  // Les cellules de la planche ne portent aucune bande de modulation.
  const fils = atelier.projet.pistes[BATTERIE]?.son.fils ?? [];
  fils.forEach((fil, rang) => {
    if (fil !== null) atelier.faire({ op: 'poser_fil', tranche: BATTERIE, rang, fil: null });
  });
  atelier.noterEcran('sculpter.page.kit', 'fut');
  atelier.noterEcran('batterie.fut', 0);
  await o.souffler();
  // « Accord » est tenu, comme sur la planche.
  document.querySelector<HTMLElement>('[data-reglage="fut_corps.accord"] [tabindex]')?.focus();
}

export const VUES: readonly VueGrille[] = [
  {
    nom: 'SculpterFut',
    planche: 'grille/SculpterFut',
    etat: { expert: true, tiroir: 'son', piste: BATTERIE, manettes: { apc: true, minilab: true } },
    poser,
    zones: {
      'le kit': {
        x: 16,
        y: 114,
        largeur: 1408,
        hauteur: 78,
        permis: 0.025,
        raison: 'le bandeau du kit dessine les formes d’après les réglages du kit Néon, la planche les schématise',
      },
      'le titre de la frappe': {
        x: 26,
        y: 214,
        largeur: 232,
        hauteur: 28,
        permis: 0.015,
        raison: 'la durée s’écrit avec l’espace fine de l’app (« 300 ms »), la planche avec une espace ordinaire',
      },
      'les légendes et les modèles': { x: 700, y: 214, largeur: 714, hauteur: 28 },
      'la frappe dessinée': {
        x: 26,
        y: 250,
        largeur: 1368,
        hauteur: 148,
        permis: 0.05,
        raison:
          'le corps suit la loi d’enveloppe du moteur, qui s’éteint plus vite que le trait de la planche ; l’écran va jusqu’au bord des rangées (1388), vingt de plus que sur la planche',
      },
      'le corps': { x: 26, y: 405, largeur: 1388, hauteur: 82 },
      'la claque': { x: 26, y: 494, largeur: 1388, hauteur: 82 },
      'le bruit': { x: 26, y: 583, largeur: 1388, hauteur: 82 },
      'la couleur': { x: 26, y: 672, largeur: 1388, hauteur: 82 },
    },
  },
];
