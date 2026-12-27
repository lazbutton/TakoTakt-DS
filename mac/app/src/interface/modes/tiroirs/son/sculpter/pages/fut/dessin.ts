// La grande frappe de la page du fût (e_fut() de outils/maquettes_grille.py) : le corps, la claque, le bruit et la note
// qui chute, calculés d'après les réglages. Aucun message du protocole ne porte l'onde d'un fût : ce sont les lois du
// moteur, importées de l'ancien écran Batterie (ecrans/batterie/dessins.ts), aux mesures de la nouvelle planche. Le
// hasard est semé : le même dessin à chaque fois. L'assemblage vient de formeDuSon() de ce même fichier, recopié.
import {
  axe,
  chemin,
  corps,
  tirage,
  type DessinId,
  type Lire,
  type Point,
} from '../../../../../../ecrans/batterie/dessins';

/** Ce que lit le dessin : ceux de l'ancien écran, et le niveau du corps. */
export type LireFrappe = (id: DessinId | 'fut_corps.niveau') => number;

export interface Barre {
  x: number;
  y: number;
  h: number;
}

export interface Frappe {
  duree: number;
  pas: number;
  /** Les lignes du temps : la place et ce qu'elle dit. */
  graduations: { ms: number; x: number; dernier: boolean }[];
  corps: string;
  claque: string;
  bruit: Barre[];
  /** La note qui chute ; vide sans corps. */
  hauteur: string;
  /** Les deux poignées : la chute (au début) et la vitesse ; null sans corps. */
  debut: Point | null;
  milieu: Point | null;
  /** La place de l'accord écrit à la fin. */
  fin: Point;
}

/** L'ampleur d'une couche à ce niveau, de 0 à 1 : douce, pour qu'une couche faible se voie encore. */
const ampleur = (niveau: number): number => (niveau <= 0 ? 0 : 0.3 + 0.7 * Math.sqrt(niveau / 100));

const PARTS = 6;
/** Une colonne par point : le plus bas et le plus haut. Une basse y est une ligne, un aigu une bande. */
function courbeDuCorps(v: Lire, x0: number, x1: number, ym: number, a: number, duree: number): Point[] {
  const colonnes = Math.max(Math.round(x1 - x0), 1);
  const brut: [number, number][] = [];
  let crete = 1e-6;
  for (let i = 0; i < colonnes; i++) {
    let [bas, haut] = [Infinity, -Infinity];
    for (let k = 0; k < PARTS; k++) {
      const y = corps(v, ((i + k / PARTS) * duree) / colonnes);
      bas = Math.min(bas, y);
      haut = Math.max(haut, y);
    }
    brut.push([bas, haut]);
    crete = Math.max(crete, -bas, haut);
  }
  return brut.flatMap(([bas, haut], i): Point[] => {
    const x = x0 + ((x1 - x0) * i) / colonnes;
    return [
      { x, y: ym - (a * haut) / crete },
      { x, y: ym - (a * bas) / crete },
    ];
  });
}

/** La claque : un coup bref, de la sorte choisie (Clic, Bois, Métal, Souffle). */
function courbeDeLaClaque(v: Lire, x: (ms: number) => number, ym: number, a: number): Point[] {
  const N = 80;
  const alea = tirage(9);
  const [sorte, durete] = [v('fut_claque.sorte'), v('fut_claque.durete') / 100];
  const debut = v('fut_claque.retard');
  const fenetre = Math.max(v('fut_claque.duree') * 4.7, 8);
  // La hauteur dit combien de tours on y voit.
  const cycles = Math.min(Math.max((v('fut_claque.hauteur') * v('fut_claque.duree')) / 1000, 2), 30) * 1.5;
  return Array.from({ length: N }, (_, i) => {
    const u = i / (N - 1);
    const env = Math.exp(-u * 8) * Math.min(1, i / (1 + 6 * (1 - durete)));
    const phi = 2 * Math.PI * cycles * u;
    const bruit = 2 * alea() - 1;
    let y: number;
    if (sorte === 1) y = 0.6 * Math.sin(phi * 0.6) + 0.4 * Math.sin(phi * 1.6);
    else if (sorte === 2) y = Math.sin(phi + 2.5 * Math.sin(phi * 1.41));
    else if (sorte === 3) y = bruit;
    else y = Math.sin(phi) + 0.35 * durete * bruit;
    return { x: x(debut + fenetre * u), y: ym - a * env * y };
  });
}

/** La queue de bruit : des barres qui retombent, avec ses éclats, son attaque et sa traîne. */
function barresDuBruit(v: Lire, x0: number, x1: number, ym: number, a: number, duree: number): Barre[] {
  const alea = tirage(7);
  const declin = Math.max(v('fut_bruit.declin'), 1);
  const [eclats, ecart] = [v('fut_bruit.eclats'), v('fut_bruit.ecart')];
  const [attaque, traine] = [v('fut_bruit.attaque'), v('fut_bruit.traine') / 100];
  const pasBarre = (duree * 3.3) / Math.max(x1 - x0, 1);
  const chute = (t: number): number => Math.exp(-t / (declin * 0.23));
  const fin = (eclats - 1) * ecart;
  const barres: Barre[] = [];
  for (let t = 0; t < fin + declin && t < duree; t += pasBarre) {
    let env = chute(t);
    if (eclats > 1) env = t < fin ? Math.exp((-3.5 * (t % ecart)) / ecart) : traine * chute(t - fin);
    if (attaque > 0) env *= Math.min(1, t / attaque);
    const h = a * env * (0.5 + 0.5 * alea());
    if (h >= 0.3) barres.push({ x: x0 + ((x1 - x0) * t) / duree, y: ym - h, h: 2 * h });
  }
  return barres;
}

/** « l » et « h » : la taille de l'écran. */
export function frappeDessinee(v: LireFrappe, l: number, h: number): Frappe {
  const [x0, x1, ym] = [16, l - 16, (h - 8) / 2];
  const { duree, pas } = axe(v);
  const x = (ms: number): number => x0 + ((x1 - x0) * ms) / duree;
  const n = Math.round(duree / pas);
  const corpsLa = v('fut_corps.actif') >= 0.5;
  const claqueLa = v('fut_claque.actif') >= 0.5 && v('fut_claque.niveau') > 0;
  const bruitLa = v('fut_bruit.actif') >= 0.5 && v('fut_bruit.niveau') > 0;
  const aCorps = corpsLa ? Math.max(h / 2 - 20, 0) * Math.sqrt(v('fut_corps.niveau') / 100) : 0;

  // La note part de « chute » demi-tons au-dessus : la planche met une chute de 18 à pleine hauteur, au-delà le trait
  // ne monte plus (la valeur écrite, elle, le dit).
  const [haut, bas] = [18, h - 28];
  const depart = v('fut_corps.chute') > 0 ? Math.min(1, Math.sqrt(v('fut_corps.chute') / 18)) : 0;
  const tau = Math.max(v('fut_corps.vitesse'), 0.05);
  const note = (ms: number): Point => ({ x: x(ms), y: bas - (bas - haut) * depart * Math.exp(-ms / tau) });

  return {
    duree,
    pas,
    graduations: Array.from({ length: n + 1 }, (_, i) => ({ ms: i * pas, x: x(i * pas), dernier: i === n })),
    corps: aCorps > 0 ? chemin(courbeDuCorps(v, x0, x1, ym, aCorps, duree)) : '',
    claque: claqueLa
      ? chemin(courbeDeLaClaque(v, x, ym, Math.max(h / 2 - 26, 0) * 1.25 * ampleur(v('fut_claque.niveau'))))
      : '',
    bruit: bruitLa
      ? barresDuBruit(v, x0, x1, ym, Math.max(h / 2 - 18, 0) * 0.55 * ampleur(v('fut_bruit.niveau')), duree)
      : [],
    hauteur: corpsLa ? chemin(Array.from({ length: 100 }, (_, i) => note((duree * i) / 99))) : '',
    debut: corpsLa ? note(0) : null,
    milieu: corpsLa ? note((duree * 22) / 99) : null,
    fin: { x: l - 20, y: note(duree).y - 7 },
  };
}
