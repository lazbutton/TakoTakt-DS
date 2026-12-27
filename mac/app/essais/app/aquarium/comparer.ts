// Chaque dessin du Pupitre sur deux toiles : celle de la mini-fenêtre, et celle de l'iPad. Au repos, une molette tournée,
// sa pieuvre sortie. Puis les passages de l'un à l'autre, sur celle de l'iPad. Chargée par principal.mjs, fenêtre cachée.
import { ToileLumiere, type Photo } from '../../../src/aquarium/toile-lumiere';
import { dessiner, seCache, type Sujet } from '../../../src/interface/pupitre/dessin';
import { PIEUVRE } from '../../../src/interface/pupitre/ecrans/pages.js';
import { ToileCanvas } from '../../../src/interface/pupitre/ecrans/toile-hd.js';
import { ECRANS, type Etat } from '../../../src/interface/pupitre/ecrans/tous.js';

export interface Comparaison {
  readonly nom: string;
  /** Combien de pavés de quatre points sur quatre diffèrent nettement ; −1 : il n'a pas pu se dessiner. */
  readonly loin: number;
  /** La différence, en part de la lumière du dessin. */
  readonly part: number;
  readonly erreur?: string;
}

const [L, H, P] = [1024, 512, 4];
const [canvasA, canvasB] = [document.createElement('canvas'), document.createElement('canvas')];
const [A, B] = [new ToileCanvas(canvasA), new ToileLumiere(canvasB)];
A.tailler(L);
B.tailler(L, H);
const releve = Object.assign(document.createElement('canvas'), { width: L, height: H });
const pinceau = releve.getContext('2d', { willReadFrequently: true });

/** L'image, en pavés : le bord d'un trait lissé autrement ne compte pas, un trait de travers si. */
function paves(c: HTMLCanvasElement): Float32Array {
  pinceau?.drawImage(c, 0, 0);
  const d = pinceau?.getImageData(0, 0, L, H).data ?? [];
  const r = new Float32Array((L / P) * (H / P));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < L; x++) {
      const i = Math.floor(y / P) * (L / P) + Math.floor(x / P);
      r[i] = (r[i] ?? 0) + (d[(y * L + x) * 4 + 1] ?? 0) / 255 / P / P;
    }
  return r;
}
const surB = (faire: () => void): void => {
  B.commencer();
  B.effacer();
  B.placer(0, 0, L / 128, [0, 0, L, H]);
  faire();
  B.finir();
  B.montrer();
};

function comparer(nom: string, quoi: string): Comparaison {
  const f = ECRANS[nom]?.FICHE as { repos: Etat; tourne?: object; calme?: object } | undefined;
  const plus = quoi === 'tourne' ? f?.tourne : quoi === 'cachette' ? f?.calme : {};
  const etat = { ...f?.repos, actif: -1, ...plus } as Etat;
  const t = typeof etat['t'] === 'number' ? etat['t'] : 1.3;
  const s: Sujet = { cle: nom, ecran: nom, nature: 'vue', t, v: 0, tranche: -1, etat };
  const vie = quoi === 'cachette' ? 1 : 0;
  try {
    A.effacer();
    dessiner(A, s, vie);
    A.finir();
    const a = paves(canvasA);
    surB(() => dessiner(B, s, vie));
    const b = paves(canvasB);
    let [ecart, clair, loin] = [0, 0, 0];
    a.forEach((v, i) => {
      const d = Math.abs(v - (b[i] ?? 0));
      ecart += d;
      clair += v;
      if (d > 0.15) loin++;
    });
    return { nom: `${nom} ${quoi}`, loin, part: ecart / Math.max(clair, 1) };
  } catch (e) {
    return { nom: `${nom} ${quoi}`, loin: -1, part: 1, erreur: String(e) };
  }
}

/** Un passage : au début, l'image d'avant ; à la fin, celle d'après ; entre les deux, il dessine quelque chose. */
function passer(nom: string): Comparaison {
  const poser = (ecran: string): Photo =>
    B.photographier(null, L, H, () => {
      B.effacer();
      B.placer(0, 0, L / 128, [0, 0, L, H]);
      const etat = { ...ECRANS[ecran]?.FICHE.repos, actif: -1 } as Etat;
      dessiner(B, { cle: '', ecran, nature: 'vue', t: 1.3, v: 0, tranche: -1, etat }, 0);
      B.finir();
    });
  try {
    const [avant, apres] = [poser('iris'), poser('roue')];
    const image = (k: number): Float32Array => {
      const etat = { v: [0, 0, 0, 0], actif: -1, avant, apres, k };
      surB(() => ECRANS[nom]?.dessiner(B, etat, 0));
      return paves(canvasB);
    };
    const seule = (ecran: string): Float32Array => {
      const etat = { ...ECRANS[ecran]?.FICHE.repos, actif: -1 } as Etat;
      surB(() => dessiner(B, { cle: '', ecran, nature: 'vue', t: 1.3, v: 0, tranche: -1, etat }, 0));
      return paves(canvasB);
    };
    const loin = (x: Float32Array, y: Float32Array): number =>
      x.reduce((n, v, i) => n + (Math.abs(v - (y[i] ?? 0)) > 0.15 ? 1 : 0), 0);
    const [debut, fin] = [image(0), image(1)];
    const milieu = image(0.5).reduce((a, b) => a + b, 0);
    const part = milieu > 50 ? 0 : 1;
    return { nom, loin: loin(debut, seule('iris')) + loin(fin, seule('roue')), part };
  } catch (e) {
    return { nom, loin: -1, part: 1, erreur: String(e) };
  }
}

const passages = new Set(PIEUVRE.passages);
(window as unknown as { bilan: Comparaison[] }).bilan = Object.keys(ECRANS).flatMap((nom) =>
  passages.has(nom)
    ? [passer(nom)]
    : ['repos', 'tourne', ...(seCache(nom) ? ['cachette'] : [])].map((quoi) => comparer(nom, quoi)),
);
