// Les huit molettes d'un fût (S302) : des écarts autour de son son. Au repos, elles ne changent rien.
//
// La loi est écrite deux fois : ici, pour que l'écran dise la valeur qui en résulte (« 330 ms », « G0 »), et dans
// moteur/src/batterie/huit.cpp, qui la joue. Les deux lisent les mêmes vecteurs, contrats/vecteurs/futs/huit.json :
// ce qui change ici s'y reporte. L'ordre est celui de HUIT_D_UN_KIT.
import { borner, ecrire, reglage, versNorme, type Ecrit, type IdReglage } from '../../gen/registre';
import { valeurParmi, type Reglages } from '../projet';

/** Leurs réglages, dans l'ordre des huit : Tune, Tone, Drive, Noise, Snap, Decay, Width, Space. */
export const HUIT_DU_FUT = [
  'fut_huit.accord',
  'fut_huit.couleur',
  'fut_huit.saturation',
  'fut_huit.bruit',
  'fut_huit.claque',
  'fut_huit.declin',
  'fut_huit.largeur',
  'fut_huit.espace',
] as const satisfies readonly IdReglage[];
/** De 0 (Tune) à 7 (Space). */
export type RangDesHuit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

const MODELES_DS = 4;
const lire = (r: Reglages, id: IdReglage): number => valeurParmi(r, reglage(id));
const allume = (r: Reglages, id: IdReglage): boolean => lire(r, id) >= 0.5;

/** Un son de la DS rejoué avec les entiers de la DS : les huit molettes n'y font rien (`passerEnCouches` d'abord). */
export const joueTelQuel = (r: Reglages): boolean => lire(r, 'fut.modele') < MODELES_DS && !allume(r, 'fut.couches');

/** Ce fût a-t-il un corps, qui fait sa hauteur et sa durée ? Sinon c'est son bruit. */
export const aUnCorps = (r: Reglages): boolean =>
  allume(r, 'fut_corps.actif') && lire(r, 'fut_corps.niveau') > 20 && lire(r, 'fut_corps.accord') < 1200;

/** Les huit sont-elles toutes au repos ? */
export const huitAuRepos = (r: Reglages): boolean => HUIT_DU_FUT.every((id) => lire(r, id) === reglage(id).defaut);

/** Les mêmes réglages, les huit au repos : ce que laisse « prendre un son ». */
export const sansLesHuit = (r: Reglages): Reglages =>
  HUIT_DU_FUT.some((id) => id in r)
    ? Object.fromEntries(Object.entries(r).filter(([id]) => !(HUIT_DU_FUT as readonly string[]).includes(id)))
    : r;

/** Ce que joue le fût : ses réglages, les huit appliquées. Les mêmes si elles sont au repos, ou sur un son de la DS tel
 * quel. Pour une frappe : ses verrous par-dessus les réglages du fût, puis ceci. */
export function menerLesHuit(r: Reglages): Reglages {
  if (joueTelQuel(r) || huitAuRepos(r)) return r;
  const [accord, couleur, saturation, bruit, claque, declin, largeur, espace] = HUIT_DU_FUT.map((id) =>
    lire(r, id),
  ) as unknown as readonly [number, number, number, number, number, number, number, number];
  const v: Record<string, number> = {};
  const poser = (id: IdReglage, x: number): void => {
    v[id] = borner(reglage(id), x);
  };
  // Une couche éteinte compte pour un niveau de 0 : la monter l'allume.
  const monter = (actif: IdReglage, niveau: IdReglage, x: number): void => {
    if (x === 0) return;
    const n = (allume(r, actif) ? lire(r, niveau) : 0) + x;
    poser(niveau, n);
    if (n > 0) poser(actif, 1);
  };
  const t = 2 ** (accord / 12);
  const k = couleur / 100;

  poser('fut_corps.accord', lire(r, 'fut_corps.accord') * t);
  poser('fut_bruit.accord', lire(r, 'fut_bruit.accord') + accord);
  poser('fut_claque.hauteur', lire(r, 'fut_claque.hauteur') * Math.sqrt(t) * 2 ** (1.2 * k));
  poser('fut_bruit.coupure', lire(r, 'fut_bruit.coupure') * (aUnCorps(r) ? 1 : t ** 0.6) * 2 ** (1.4 * k));
  if (couleur !== 0 || saturation !== 0) {
    // La couleur éteinte compte pour rien du tout : ni saturation, ni écrasement, ni graves, ni aigus.
    const la = allume(r, 'fut_couleur.actif');
    const de = (id: IdReglage): number => (la ? lire(r, id) : 0);
    poser('fut_couleur.aigus', de('fut_couleur.aigus') + 12 * k);
    poser('fut_couleur.graves', de('fut_couleur.graves') - 4 * k);
    poser('fut_couleur.saturation', de('fut_couleur.saturation') + saturation);
    poser('fut_couleur.ecrase', de('fut_couleur.ecrase'));
    poser('fut_couleur.actif', 1);
  }
  monter('fut_bruit.actif', 'fut_bruit.niveau', bruit);
  monter('fut_claque.actif', 'fut_claque.niveau', claque);
  poser('fut_corps.declin', lire(r, 'fut_corps.declin') * declin);
  poser('fut_bruit.declin', lire(r, 'fut_bruit.declin') * declin);
  poser('fut_claque.duree', lire(r, 'fut_claque.duree') * Math.sqrt(declin));
  poser('fut_bruit.stereo', lire(r, 'fut_bruit.stereo') + largeur);
  poser('fut_couleur.reverbe', lire(r, 'fut_couleur.reverbe') + espace);
  return { ...r, ...v };
}

/** Le réglage que cette molette montre : celui dont elle écrit la valeur. Tone n'en a pas, il en mène quatre. */
export function montrePar(r: Reglages, rang: RangDesHuit): IdReglage | null {
  switch (rang) {
    case 0:
      return aUnCorps(r) ? 'fut_corps.accord' : null;
    case 1:
      return null;
    case 2:
      return 'fut_couleur.saturation';
    case 3:
      return 'fut_bruit.niveau';
    case 4:
      return 'fut_claque.niveau';
    case 5:
      return aUnCorps(r) ? 'fut_corps.declin' : 'fut_bruit.declin';
    case 6:
      return 'fut_bruit.stereo';
    case 7:
      return 'fut_couleur.reverbe';
  }
}

/** L'interrupteur de la couche de ce réglage : éteinte, il vaut 0. */
const COUCHE: Partial<Record<IdReglage, IdReglage>> = {
  'fut_couleur.saturation': 'fut_couleur.actif',
  'fut_bruit.niveau': 'fut_bruit.actif',
  'fut_claque.niveau': 'fut_claque.actif',
  'fut_bruit.stereo': 'fut_bruit.actif',
};
const entendu = (r: Reglages, id: IdReglage): number => {
  const couche = COUCHE[id];
  return couche === undefined || allume(r, couche) ? lire(r, id) : 0;
};

/** La note la plus proche de cette fréquence (60 pour C3). */
export const noteDeHz = (hz: number): number => Math.round(69 + 12 * Math.log2(hz / 440));

/** Ce que cette molette écrit : la valeur qui résulte d'elle, « G0 », « 330 » et « ms », « 70 » et « % ». Un fût sans
 * corps n'a pas de note : l'écart, en demi-tons. */
export function valeurDesHuit(r: Reglages, rang: RangDesHuit): Ecrit {
  const id = montrePar(r, rang);
  if (id === null) return ecrire(reglage(HUIT_DU_FUT[rang]), lire(r, HUIT_DU_FUT[rang]));
  const x = entendu(menerLesHuit(r), id);
  return rang === 0 ? ecrire(reglage('fut.note'), noteDeHz(x)) : ecrire(reglage(id), x);
}

/** Tune, Tone et Decay se tournent autour de leur milieu ; les cinq autres montrent leur résultat, de rien à tout. */
const AUTOUR: ReadonlySet<number> = new Set([0, 1, 5]);
/** La molette a-t-elle son repos au milieu de sa course ? */
export const auMilieu = (rang: RangDesHuit): boolean => AUTOUR.has(rang);

/** Où en est cette molette sur sa course, de 0 à 1. */
export function placeDesHuit(r: Reglages, rang: RangDesHuit): number {
  const id = montrePar(r, rang);
  return AUTOUR.has(rang) || id === null
    ? versNorme(reglage(HUIT_DU_FUT[rang]), lire(r, HUIT_DU_FUT[rang]))
    : versNorme(reglage(id), entendu(menerLesHuit(r), id));
}

/** Ce qu'il faut écrire à la molette (`HUIT_DU_FUT[rang]`) pour qu'elle en soit là : l'inverse de `placeDesHuit`. */
export function ecartPourLaPlace(r: Reglages, rang: RangDesHuit, place: number): number {
  const huit = reglage(HUIT_DU_FUT[rang]);
  const t = Math.min(Math.max(place, 0), 1);
  // Decay va de ×0,25 à ×4 en rapport, les deux autres tout droit.
  if (rang === 5) return borner(huit, 4 ** (2 * t - 1));
  if (AUTOUR.has(rang)) return borner(huit, huit.min + t * (huit.max - huit.min));
  const id = montrePar(r, rang);
  return id === null ? huit.defaut : borner(huit, 100 * t - entendu(r, id));
}

/** Pourquoi cette molette ne change rien sur ce fût ; null : elle s'entend. « telQuel » : un son de la DS joué tel quel
 * (`passerEnCouches` le règle) ; « sansBruit » : Width n'élargit que le bruit, et il n'y en a pas. */
export function sansEffet(r: Reglages, rang: RangDesHuit): 'telQuel' | 'sansBruit' | null {
  if (joueTelQuel(r)) return 'telQuel';
  return rang === 6 && entendu(menerLesHuit(r), 'fut_bruit.niveau') === 0 ? 'sansBruit' : null;
}
