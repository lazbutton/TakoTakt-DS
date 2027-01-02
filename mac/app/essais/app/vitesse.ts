// Ce que vaut la machine, pour les essais qui jugent une durée : les visées de l'app, en millisecondes, valent sur le Mac de
// l'utilisateur ; une machine plus lente en a d'autant plus, jamais une machine plus rapide.

/**
 * Un calcul toujours le même, qui ne doit rien à l'app, et ce qu'il prend : du code pour la page. Du même travail que les
 * dessins, des listes de points parcourues et leurs distances : il prend neuf dixièmes de l'image la plus lourde (RING), la
 * toile le reste. Un calcul d'entiers ne disait rien d'elle : sur un même Mac, il allait de 4,7 à 9 ms.
 */
export const ETALON = `(() => {
  const rond = (x, r) => Array.from({ length: 256 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 128), 42 + r * Math.sin((i * Math.PI) / 128)]);
  return () => {
    const de = performance.now();
    for (let k = window.etalon = 0; k < 8; k++) {
      const [A, B] = [rond(70 + k, 20), rond(86 - k, 18)];
      window.etalon += A.filter((p) => !B.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.7)).map((p) => [p[0] + Math.sin(p[1]), p[1]]).length;
    }
    return performance.now() - de;
  };
})()`;
/**
 * Dix étalons, chacun le meilleur de trois, à donner à « lenteur » : une valeur de la page. Dans une page neuve, les dix
 * premiers tours prennent jusqu'au double, le temps que le navigateur ait compilé ce calcul ; le milieu des dix l'ignore.
 */
export const ETALONS = `(() => { const e = ${ETALON}; return Array.from({ length: 10 }, () => Math.min(e(), e(), e())); })()`;
/** Ce qu'il prend sur le Mac de l'utilisateur, au milieu des 372 mesures de « bureau-tour » : 3,7 ms, à un dixième près. */
const SUR_LE_MAC = 3.7;

export const milieu = (l: readonly number[]): number => [...l].sort((a, b) => a - b)[l.length >> 1] ?? NaN;
/** Combien de fois cette machine est plus lente que le Mac, d'après ce qu'y a pris l'étalon ; 1 au moins. */
export const lenteur = (etalons: readonly number[]): number => Math.max(1, milieu(etalons) / SUR_LE_MAC);

/** Au-dessus, la mesure d'une image se refait : la moitié de ce que les essais permettent (16 ms). */
const DOUTEUSE = 8;
/**
 * Ce que coûte une image, en millisecondes du Mac. Du code pour la page : `${MESURER}(ecran)` rend une fonction à qui l'on
 * donne ce qui précède chaque image, et combien en faire (un multiple de cinq). Cinq séries, chacune ramenée à la vitesse
 * de la machine pendant qu'elle se faisait, et la meilleure : un à-coup ne fait qu'ajouter du temps, un cœur lent ralentit
 * l'étalon autant que le dessin, et ce qui ne pèse qu'une image sur dix est dans toutes. Tant qu'aucune n'est bonne, vingt
 * de plus : sur GitHub, une machine gênée plus d'une seconde a gâté trois séries sur cinq, et celle du milieu disait 13 ms
 * d'un dessin qui en prend 3,5.
 */
export const mesurer = (etalon: string): string => `((ecran) => {
  const un = ${etalon}, etalonner = () => Math.min(un(), un(), un());
  for (let i = 0; i < 4; i++) etalonner();
  return (avant, fois = 100) => {
    let [i, la, meilleure] = [0, etalonner(), Infinity];
    for (let serie = 0; serie < 5 || (serie < 25 && meilleure > ${DOUTEUSE}); serie++) {
      let t = 0;
      for (const fin = i + fois / 5; i < fin; i++) { avant(i); const de = performance.now(); ecran.image(); t += performance.now() - de; }
      const apres = etalonner();
      meilleure = Math.min(meilleure, t / (fois / 5) / Math.max(1, Math.min(la, apres) / ${SUR_LE_MAC}));
      la = apres;
    }
    return +meilleure.toFixed(2);
  };
})`;
export const MESURER = mesurer(ETALON);
