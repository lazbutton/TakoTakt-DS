// Les quatre couches d'un fût : son corps, sa claque, son bruit, sa couleur. Les huit
// molettes de MAIN s'écartent du son ; ici, c'est le son lui-même qu'on écrit.
//
// Un son de la DS joué tel quel n'a pas de couches : il en prend au premier geste, du même « défaire ». Une case montre déjà
// celles qu'il prendra : ce qu'on voit est ce qu'on tourne. La couleur, elle, se pose par-dessus le son de la DS sans le
// refaire.
import { reglage, type IdReglage } from '../../../gen/registre';
import { appliquer, joueTelQuel, valeurParmi, type Operation, type Projet, type Reglages } from '../../../modele';
import { joueUnSample, menerLesHuit } from '../../../modele/futs/huit';
import { allumerCouleur, couleurAllumee, donnerLaCouleur, passerEnCouches } from '../../ecrans/batterie/fut';
import { pageDUnFut } from '../../pupitre/pages';
import { reglagesDuFut, rendre } from './kit';
import { ensemble, montrer, regler, type Montre } from './montre';

export const COUCHES_DU_FUT = ['corps', 'claque', 'bruit', 'couleur'] as const;
export type CoucheDuFut = (typeof COUCHES_DU_FUT)[number];

/** Ce qu'une page du téléphone en montre : huit cases. */
const LES_HUIT = {
  corps: ['accord', 'chute', 'vitesse', 'declin', 'courbe', 'fm', 'onde', 'niveau'],
  claque: ['sorte', 'hauteur', 'duree', 'durete', 'retard', 'coupe_bas', 'velocite', 'niveau'],
  bruit: ['sorte', 'filtre', 'coupure', 'reso', 'declin', 'attaque', 'eclats', 'niveau'],
  couleur: ['genre', 'saturation', 'ecrase', 'graves', 'aigus', 'velocite'],
} as const satisfies Record<CoucheDuFut, readonly string[]>;
/** Ce que le Mac a la place de montrer de plus, à la suite. */
const EN_PLUS = {
  corps: ['second', 'rapport', 'second_declin', 'phase'],
  claque: ['hasard'],
  bruit: ['stereo', 'accord', 'mele', 'ecart', 'traine', 'hasard'],
  couleur: ['echo', 'reverbe'],
} as const satisfies Record<CoucheDuFut, readonly string[]>;

const METAL = reglage('fut_bruit.sorte').choix.indexOf('Metal');
const lire = (r: Reglages, id: IdReglage): number => valeurParmi(r, reglage(id));
const coucheDe = (id: string): CoucheDuFut | null => COUCHES_DU_FUT.find((c) => id.startsWith(`fut_${c}.`)) ?? null;

/** Ce qu'il faut au fût avant d'y écrire ce réglage d'une couche, pour qu'il s'entende ; null : rien. */
export function preparerLaCouche(tranche: number, fut: number, r: Reglages, id: IdReglage): Operation | null {
  const couche = coucheDe(id);
  if (couche === null) return null;
  if (couche === 'couleur') {
    if (!(LES_HUIT.couleur as readonly string[]).includes(id.slice('fut_couleur.'.length))) return null;
    return donnerLaCouleur(tranche, fut, r, id) ?? (couleurAllumee(r) ? null : allumerCouleur(tranche, fut, r, true));
  }
  const passe = joueTelQuel(r) ? passerEnCouches(tranche, fut, r) : null;
  // Éteinte, elle vaut un niveau de 0 : monter LEVEL l'allume.
  if (id !== `fut_${couche}.niveau` || lire(r, `fut_${couche}.actif`) !== 0) return passe;
  const a = { tranche, rang: fut };
  const allumer = [regler({ ...a, id: `fut_${couche}.actif` }, 1), regler({ ...a, id }, 0)];
  return ensemble([...(passe === null ? [] : [passe]), ...allumer]);
}

/** Ce réglage ne changerait-il rien au son ? « r » : le fût, une fois préparé. */
function neFaitRien(r: Reglages, couche: CoucheDuFut, nom: string): boolean {
  const v = menerLesHuit(r);
  if (couche === 'couleur') {
    const pousse = lire(v, 'fut_couleur.saturation') > 0;
    if (nom === 'genre') return !pousse;
    // Un son de la DS tel quel garde sa loi ; sans rien qui sature ni n'écrase, pousser plus fort revient au même.
    return nom === 'velocite' && (joueTelQuel(r) || !(pousse || lire(v, 'fut_couleur.ecrase') > 0));
  }
  // Un fichier joue à la place du corps.
  if (couche === 'corps' && joueUnSample(r)) return true;
  if (nom === 'niveau') return false;
  if (lire(v, `fut_${couche}.actif`) === 0 || lire(v, `fut_${couche}.niveau`) === 0) return true;
  switch (`${couche} ${nom}`) {
    case 'corps vitesse':
      return lire(v, 'fut_corps.chute') === 0;
    case 'corps rapport':
      return lire(v, 'fut_corps.second') === 0 && lire(v, 'fut_corps.fm') === 0;
    case 'corps second_declin':
      return lire(v, 'fut_corps.second') === 0;
    case 'bruit ecart':
    case 'bruit traine':
      return lire(v, 'fut_bruit.eclats') < 2;
    case 'bruit accord':
    case 'bruit mele':
      return lire(v, 'fut_bruit.sorte') !== METAL;
    case 'bruit hasard':
      // Le métal est fait de carrés : rien n'y est tiré au sort, que le bruit blanc qu'on y mêle.
      return lire(v, 'fut_bruit.sorte') === METAL && lire(v, 'fut_bruit.mele') === 0;
  }
  return false;
}

/** Les réglages de cette couche ; « tout » : ceux que le téléphone laisse de côté aussi. */
export function casesDeLaCouche(
  p: Projet,
  tranche: number,
  fut: number,
  couche: CoucheDuFut,
  tout = false,
): readonly Montre[] {
  const r = reglagesDuFut(p, tranche, fut);
  const dessin = { page: pageDUnFut(tranche, fut, -1) };
  return [...LES_HUIT[couche], ...(tout ? EN_PLUS[couche] : [])].map((nom): Montre => {
    const adresse = { tranche, rang: fut, id: `fut_${couche}.${nom}` as IdReglage };
    const avant = preparerLaCouche(tranche, fut, r, adresse.id);
    const q = avant === null ? p : appliquer(p, avant).projet;
    const la = reglagesDuFut(q, tranche, fut);
    const m = montrer(q, adresse, { dessin, vain: neFaitRien(la, couche, nom) });
    return {
      ...m,
      projet: p,
      ecrire(vers, depart) {
        if (vers === depart?.place) return rendre(p, depart.projet, tranche, fut);
        const o = m.ecrire(vers);
        return ensemble([...(avant === null ? [] : [avant]), ...(o === null ? [] : [o])]);
      },
    };
  });
}
