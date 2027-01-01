// Les quatre couches d'un fût : son corps, sa claque, son bruit, sa couleur ; et l'accorder au morceau (TUNE TO KEY). Les huit
// molettes de MAIN s'écartent du son ; ici, c'est le son lui-même qu'on écrit.
//
// Un son de la DS joué tel quel n'a pas de couches : il en prend au premier geste, du même « défaire ». Une case montre déjà
// celles qu'il prendra : ce qu'on voit est ce qu'on tourne. La couleur, elle, se pose par-dessus le son de la DS sans le
// refaire.
import { reglage, type IdReglage } from '../../../gen/registre';
import { appliquer, joueTelQuel, valeurParmi, type Operation, type Projet, type Reglages } from '../../../modele';
import { joueUnSample, menerLesHuit, noteDeHz } from '../../../modele/futs/huit';
import { estDansLaGamme, gammeDuMorceau, mod } from '../../../modele/oreille/gamme';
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

const NOTES = reglage('morceau.tonique').choix;
/** La lettre de la note la plus proche, sans son octave. */
const lettreDe = (hz: number): string => NOTES[mod(noteDeHz(hz), 12)] ?? '';
/** « 43.7 F » : à côté des hertz, la note, celle qu'on accorde à la basse. Dans le grave, un hertz fait un demi-ton : son
 * dixième se lit. */
const direLaNote = (hz: number, dit: string): string => `${hz < 100 ? hz.toFixed(1) : dit} ${lettreDe(hz)}`;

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
      dit: adresse.id === 'fut_corps.accord' ? direLaNote(lire(la, adresse.id), m.dit) : m.dit,
      projet: p,
      ecrire(vers, depart) {
        if (vers === depart?.place) return rendre(p, depart.projet, tranche, fut);
        const o = m.ecrire(vers);
        return ensemble([...(avant === null ? [] : [avant]), ...(o === null ? [] : [o])]);
      },
    };
  });
}

// --- TUNE TO KEY ------------------------------------------------------------------------------------------

const hertz = (note: number): number => 440 * 2 ** ((note - 69) / 12);
/** L'octave d'un kick, de 32 à 65 Hz : du do au si. */
const DO_GRAVE = 24;
const KICK = 0;
/** Deux hauteurs qu'on ne distingue pas : un millième de demi-ton. */
const pareilles = (a: number, b: number): boolean => Math.abs(12 * Math.log2(a / b)) < 1e-3;
const noteExacte = (hz: number): number => 69 + 12 * Math.log2(hz / 440);
/** La note de la gamme la plus proche de la hauteur de cette claque, dans sa course. */
function dansLaGamme(p: Projet, hz: number): number {
  const g = gammeDuMorceau(p);
  const { min, max } = reglage('fut_claque.hauteur');
  const ici = noteExacte(hz);
  const l = Array.from({ length: 14 }, (_, i) => Math.floor(ici) - 6 + i).filter(
    (n) => estDansLaGamme(g, n) && hertz(n) >= min && hertz(n) <= max,
  );
  return l.toSorted((a, b) => Math.abs(a - ici) - Math.abs(b - ici))[0] ?? ici;
}
export interface Accord {
  /** Ce qui l'accorde ; null : il l'est déjà. */
  readonly operation: Operation | null;
}
/** Accorde ce fût à la tonique du morceau : le corps d'un kick entre 32 et 65 Hz, celui d'un autre fût à l'octave la plus
 * proche ; TUNE se repose ; sa claque, si elle s'entend, va à la note de la gamme la plus proche. null : il n'a pas de note
 * qu'on sache, un fichier ou du bruit seul. */
export function accorderAuMorceau(p: Projet, tranche: number, fut: number): Accord | null {
  const r = reglagesDuFut(p, tranche, fut);
  if (joueUnSample(r)) return null;
  const passe = joueTelQuel(r) ? passerEnCouches(tranche, fut, r) : null;
  const la = passe === null ? r : reglagesDuFut(appliquer(p, passe).projet, tranche, fut);
  if (neFaitRien(la, 'corps', 'accord')) return null;
  const { tonique } = gammeDuMorceau(p);
  const hz = lire(la, 'fut_corps.accord');
  const octave = fut === KICK ? 0 : Math.max(Math.round((noteExacte(hz) - DO_GRAVE - tonique) / 12), 0);
  const voulue = hertz(DO_GRAVE + tonique + 12 * octave);
  const a = { tranche, rang: fut };
  const faits: Operation[] = [];
  if (!pareilles(hz, voulue)) faits.push(regler({ ...a, id: 'fut_corps.accord' }, voulue));
  if (lire(la, 'fut_huit.accord') !== 0) faits.push({ op: 'regler', adresse: { ...a, id: 'fut_huit.accord' }, valeur: null }); // prettier-ignore
  if (!neFaitRien(la, 'claque', 'hauteur')) {
    const claque = lire(la, 'fut_claque.hauteur');
    const juste = hertz(dansLaGamme(p, claque));
    if (!pareilles(claque, juste)) faits.push(regler({ ...a, id: 'fut_claque.hauteur' }, juste));
  }
  return { operation: faits.length === 0 ? null : ensemble([...(passe === null ? [] : [passe]), ...faits]) };
}
/** Le nom de la tonique : ce que vise TUNE TO KEY. */
export const laTonique = (p: Projet): string => NOTES[gammeDuMorceau(p).tonique] ?? '';
