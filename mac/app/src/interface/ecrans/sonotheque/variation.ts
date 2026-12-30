// Le dessin d'une variation sur son pad. Pour un instrument : un cycle et demi de ses oscillateurs mêlés, passés dans
// ses filtres, avec les lois de l'écran Son (son/ondes.ts, son/filtre.ts). Pour un kit : le coup de ses trois premiers
// fûts, l'un après l'autre. Une courbe à regarder, pas le son : les enveloppes et les effets ne s'y voient pas.
import { reglage, type IdReglage } from '../../../gen/registre';
import { estDeLaDs, valeurParmi, type FichierSon, type Reglages } from '../../../modele';
import { enDb, reponse, type Filtre } from '../son/filtre';
import { melanger, recomposer, spectre, type Spectre } from '../son/ondes';

const POINTS = 54;
const COTE = 58;
const CYCLES = 1.5;
/** La demi-hauteur du dessin. */
const HAUT = 17;

/** De combien l'écart au son de départ est grossi : à 25 %, les huit variations seraient sinon le même dessin. */
const GROSSI = 4;

const ondeDe = (son: FichierSon): number[] => (son.futs === null ? ondeDuSon(son) : ondeDuKit(son.futs));

/** « depart » : le son dont elle vient ; le dessin montre son onde, et ce qui l'en écarte en plus grand. */
export function dessinVariation(son: FichierSon, depart: FichierSon): string {
  const base = ondeDe(depart);
  const y = cadrer(ondeDe(son).map((v, k) => v + GROSSI * (v - (base[k] ?? 0))));
  return y
    .map((v, k) => {
      const x = 5 + ((COTE - 10) * k) / (POINTS - 1);
      return `${k === 0 ? 'M' : 'L'}${x.toFixed(1)} ${(COTE / 2 - HAUT * v).toFixed(1)}`;
    })
    .join('');
}

const lecteur =
  (r: Reglages) =>
  (id: string): number =>
    valeurParmi(r, reglage(id as IdReglage));

/** Ramène à la crête 1 ; un silence reste plat. */
function cadrer(y: number[]): number[] {
  const max = Math.max(...y.map(Math.abs));
  return max > 1e-6 ? y.map((v) => v / max) : y;
}

/** Un hasard semé par la place : le bruit se dessine toujours pareil. */
const grain = (k: number): number => {
  const v = Math.sin((k + 1) * 12.9898) * 43758.5453;
  return 2 * (v - Math.floor(v)) - 1;
};

function ondeDuSon(s: FichierSon): number[] {
  const lire = lecteur(s.son.reglages);
  const voix = [1, 2, 3].map((n) => {
    const osc = {
      onde: lire(`osc${n}.onde`),
      torsion: lire(`osc${n}.torsion`),
      quantite: lire(`osc${n}.quantite`),
      table: lire(`osc${n}.table`),
      position: lire(`osc${n}.position`),
    };
    const niveau = lire(`osc${n}.actif`) >= 0.5 ? lire(`melange.osc${n}`) / 100 : 0;
    return { spectre: spectre(osc), niveau, demiTons: lire(`osc${n}.demi_tons`) };
  });
  const filtre = (n: 1 | 2): Filtre => ({
    actif: lire(`filtre${n}.actif`) >= 0.5,
    type: lire(`filtre${n}.type`),
    coupure: lire(`filtre${n}.coupure`),
    reso: lire(`filtre${n}.reso`),
    voyelle: lire(`filtre${n}.voyelle`),
    bouche: lire(`filtre${n}.bouche`),
    melange: lire(`filtre${n}.melange`),
  });
  const passe = filtrer(melanger(voix).somme, [filtre(1), filtre(2)], lire('filtres.routage') >= 0.5, s.note);
  const y = Array.from(recomposer(passe, POINTS, CYCLES));
  const bruit = lire('melange.bruit') / 100;
  return cadrer(y.map((v, k) => v + bruit * grain(k)));
}

/** Le spectre passé dans les filtres, harmonique par harmonique, sur la note du son. */
function filtrer(s: Spectre, filtres: [Filtre, Filtre], parallele: boolean, note: number): Spectre {
  const f0 = 440 * 2 ** ((note - 69) / 12);
  const sortie = { amplitude: s.amplitude.slice(), phase: s.phase.slice() };
  for (let k = 1; k <= sortie.amplitude.length; k++) {
    const [re, im] = reponse(filtres, parallele, f0 * k);
    sortie.amplitude[k - 1] = (sortie.amplitude[k - 1] ?? 0) * 10 ** (enDb([re, im]) / 20);
    sortie.phase[k - 1] = (sortie.phase[k - 1] ?? 0) + Math.atan2(im, re);
  }
  return sortie;
}

/** Ce qu'un fût frappe : sa hauteur, sa durée (ms), son volume, sa part de bruit. */
function coup(f: Reglages): { hz: number; ton: number; bruit: number; declin: number; volume: number } {
  const lire = lecteur(f);
  // Un fût de la console rejoué tel quel se règle par ses quatre réglages de la DS.
  if (estDeLaDs(lire('fut.modele')) && lire('fut.couches') === 0) {
    const modele = lire('fut.modele');
    // Tek et Zap se dessinent comme un Kick : c'est au Kick que leur nom se choisit d'abord.
    const bruit = modele === 0 || modele > 7 ? 0 : modele === 1 ? 0.5 : 1;
    return {
      hz: 40 + 4 * lire('fut.ds_accord'),
      ton: 1 - bruit,
      bruit,
      declin: 20 + 4 * lire('fut.ds_declin'),
      volume: lire('fut.ds_volume') / 127,
    };
  }
  return {
    hz: lire('fut_corps.accord'),
    ton: lire('fut_corps.actif') >= 0.5 ? lire('fut_corps.niveau') / 100 : 0,
    bruit: lire('fut_bruit.actif') >= 0.5 ? lire('fut_bruit.niveau') / 100 : 0,
    declin: Math.max(lire('fut_corps.declin'), lire('fut_bruit.declin')),
    volume: lire('fut_couleur.volume') / 100,
  };
}

function ondeDuKit(futs: readonly Reglages[]): number[] {
  const coups = futs.slice(0, 3).map(coup);
  const large = Math.floor(POINTS / 3);
  const y = Array.from({ length: POINTS }, (_, k) => {
    const c = coups[Math.min(2, Math.floor(k / large))];
    if (c === undefined) return 0;
    const t = (k % large) / large;
    // Les cycles suivent la hauteur en octaves, la chute le déclin : de quoi voir qu'ils ont bougé.
    const cycles = Math.max(1, Math.log2(c.hz / 20));
    const chute = Math.exp((-t * 600) / Math.max(30, c.declin));
    return c.volume * chute * (c.ton * Math.sin(2 * Math.PI * cycles * t) + c.bruit * grain(k));
  });
  return cadrer(y);
}
