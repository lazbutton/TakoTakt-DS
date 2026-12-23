// La scène de Sonotheque.png : deux cents sons (les 57 de la DS, vrais, et 143 inventés aux noms et aux comptes de la
// maquette) et les kits de l'app, « Mes sons » pleins, le Chœur chargé sur l'Arpège puis réglé, sa note tenue, les coins de « Croiser »
// (page_sonotheque() d'outils/maquettes_mac.py). EnVrai.svelte l'appelle ; l'écran ne la distingue pas de la sienne.
import {
  CARACTERES,
  ecrireFichierSon,
  type Famille,
  type FichierSon,
  type MesuresSon,
  type SonIndexe,
} from '../../modele';
import { sonotheque } from '../ecrans/sonotheque/sonotheque.svelte';
import { INDEX, lireUsine } from '../ecrans/sonotheque/sources';
import { atelier } from '../etat/atelier.svelte';

/** L'Arpège. */
const PISTE = 2;

const MACROS: readonly (readonly [string, number])[] = [
  ['Voyelle', 50],
  ['Air', 20],
  ['Largeur', 92],
  ['Brillance', 45],
  ['Lenteur', 48],
  ['Battement', 55],
  ['Grain', 8],
  ['Espace', 30],
];

/** Combien de sons par famille montre la maquette. */
export const COMPTES: Readonly<Record<string, number>> = {
  nappes: 34,
  basses: 34,
  claviers: 28,
  solos: 30,
  cloches: 18,
  percussions: 18,
  bruitages: 10,
  textures: 16,
  voix: 12,
};

/** Ceux qu'on lit dans la maquette, avec ce qu'elle en dit. */
const NOMMES: readonly (readonly [string, Famille, string])[] = [
  ['Givre', 'nappes', 'brillante, métal'],
  ['Lichen', 'nappes', 'grains, douce'],
  ['Marée', 'nappes', 'souffle, lente'],
  ['Nef', 'nappes', 'voix, très longue'],
  ['Satin', 'nappes', 'douce, large'],
  ['Verre soufflé', 'nappes', 'aérienne, claire'],
  ['Voûte', 'nappes', 'grave, longue'],
  ['Zéphyr', 'nappes', 'souffle, légère'],
  ['Verre', 'textures', 'claire, fragile'],
  ['Souffle', 'textures', 'air, lent'],
  ['Orgue', 'claviers', 'plein, rond'],
];

const DESCRIPTIONS = ['douce, large', 'sombre, ronde', 'claire, brève', 'large, franche', 'grave, longue'];

/** Un tirage semé : la même scène à chaque fois. */
function tirage(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mesures(alea: () => number): MesuresSon {
  return {
    attaque: Math.round(1 + 700 * alea() ** 2),
    duree: Math.round(120 + 2600 * alea()),
    brillance: Math.round(120 * 60 ** alea()),
    largeur: Math.round(60 * alea()),
    intensite: -23,
    crete: -3,
  };
}

/** Une enveloppe en 44 colonnes, comme les sons inventés de la maquette. */
function forme(m: MesuresSon): number[] {
  return Array.from({ length: 44 }, (_, i) => {
    const t = i * 50;
    const monte = Math.min(1, t / Math.max(m.attaque, 1));
    const tombe = t < m.duree - 600 ? 1 : Math.max(0, (m.duree - t) / 600);
    return Math.round(100 * monte * (0.35 + 0.65 * tombe));
  });
}

/** 143 sons inventés, qui complètent les 57 de la DS ; les kits sont les vrais (la batterie seule les montre). */
export function deuxCentsSons(): readonly SonIndexe[] {
  const alea = tirage(7);
  const ds = INDEX.filter((s) => s.pousseDe === '' && s.ds !== '');
  const kits = INDEX.filter((s) => s.famille === 'kits');
  const poussees = INDEX.filter((s) => s.pousseDe !== '');
  const inventes: SonIndexe[] = [];
  const ajouter = (nom: string, famille: Famille, description: string): void => {
    const m = mesures(alea);
    const i = Math.floor(alea() * CARACTERES.length);
    inventes.push({
      id: `${famille}/essai_${inventes.length}`,
      nom,
      famille,
      caracteres: [CARACTERES[i] ?? 'doux', CARACTERES[(i + 3) % CARACTERES.length] ?? 'large'],
      description,
      auteur: 'TakoTakt',
      note: 60,
      ds: '',
      pousseDe: '',
      empreinte: '',
      mesures: m,
      forme: forme(m),
    });
  };
  for (const [nom, famille, description] of NOMMES) ajouter(nom, famille, description);
  for (const [famille, total] of Object.entries(COMPTES)) {
    const la = (l: readonly { famille: string }[]): number => l.filter((s) => s.famille === famille).length;
    for (let k = 1; la(ds) + la(inventes) < total; k++)
      ajouter(`Zone ${famille} ${k}`, famille as Famille, DESCRIPTIONS[k % DESCRIPTIONS.length] ?? '');
  }
  return [...ds, ...kits, ...poussees, ...inventes];
}

/** Les 57 de la DS et leurs versions poussées sont vrais ; les autres portent le son du Chœur à leur nom. */
export function source(index: readonly SonIndexe[]): {
  index: readonly SonIndexe[];
  lire(id: string): Promise<FichierSon>;
} {
  return {
    index,
    async lire(id) {
      const s = index.find((x) => x.id === id);
      if (s === undefined) throw new Error(`aucun son « ${id} »`);
      if (!id.includes('/essai_')) return lireUsine(id);
      return { ...(await lireUsine('nappes/choeur')), nom: s.nom, famille: s.famille, ds: '' };
    },
  };
}

const MIENS = ['Chœur 2', 'Basse du soir', 'Pluie', 'Vieux piano'];

export async function poserSonotheque(): Promise<void> {
  const choeur = await lireUsine('nappes/choeur');
  localStorage.setItem(
    'mes-sons',
    JSON.stringify(MIENS.map((nom, i) => ({ id: `miens/essai_${i}`, fichier: ecrireFichierSon({ ...choeur, nom }) }))),
  );
  localStorage.removeItem('sonotheque.ecoute');
  localStorage.removeItem('sonotheque.pousses');
  sonotheque.relire();
  sonotheque.utiliser(source(deuxCentsSons()));
  sonotheque.origines = ['ds', 'atelier'];

  atelier.choisirPiste(PISTE);
  atelier.onglet = 'sonotheque';
  const entree = sonotheque.entrees.find((e) => e.son.id === 'nappes/choeur');
  if (entree === undefined) throw new Error('pas de Chœur dans la sonothèque');
  await sonotheque.charger(entree);
  MACROS.forEach(([nom, valeur], rang) => {
    atelier.faire({ op: 'nommer', cible: { quoi: 'macro', tranche: PISTE, rang }, nom });
    atelier.regler({ tranche: PISTE, rang, id: 'macro.valeur' }, valeur);
  });
  atelier.annoncer('');
  sonotheque.choisirFamille('nappes');
  for (const [rang, nom] of [
    [1, 'Verre'],
    [2, 'Souffle'],
    [3, 'Orgue'],
  ] as const) {
    const id = sonotheque.entrees.find((e) => e.son.nom === nom)?.son.id;
    if (id !== undefined) sonotheque.poserAuCoin(rang, id);
  }
  sonotheque.croisement = { x: 0.59, y: 0.34 };
  atelier.jeu.jouer(PISTE, 72, 100);
  // Les variations sont là dès la première image : la capture n'attend pas qu'elles se fassent.
  sonotheque.faireVariations();
}
