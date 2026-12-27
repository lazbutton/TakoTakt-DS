// Les courbes que l'écran dessine, recopiées du moteur (mac/moteur/src/effets/) : la transformation de la
// Saturation, de la Distorsion et du Pli, la réponse de l'Égaliseur, la tenue du Compresseur, la
// fermeture de la Porte et la remontée de la Pompe. Ce ne sont pas des mesures : ni le lissage, ni le
// suréchantillonnage, ni la composante continue retirée n'y sont.

const lineaire = (db: number): number => 10 ** (db / 20);

// --- Les coudes et les courbes (couleur/courbes.cpp) ------------------------------------------------

const coude = (x: number, p: number): number => x / (1 + Math.abs(x) ** p) ** (1 / p);
const coudePenche = (x: number, p: number, bas: number): number => (x >= 0 ? coude(x, p) : bas * coude(x / bas, p));

function lampe(x: number): number {
  const t = Math.tanh(0.3);
  return (Math.tanh(x + 0.3) - t) / (1 - t * t);
}
function langevin(x: number): number {
  const u = 3 * x;
  return Math.abs(u) < 1e-2 ? x * (1 - (u * u) / 15) : 1 / Math.tanh(u) - 1 / u;
}

/** Les genres de la Saturation, dans l'ordre du registre : Lampe, Bande, Diode, Dure. */
const SATURATION: readonly ((x: number) => number)[] = [
  lampe,
  langevin,
  (x) => coudePenche(x, 4, 0.8),
  (x) => coude(x, 24),
];

/** À 100 % de biais, le son se promène autour de là sur la courbe (saturation.cpp). */
const BIAIS_MAX = 0.9;

/** Ce qui sort pour x entrant (−1 à 1) : la courbe moins ce qu'elle vaut au repos. */
export function saturation(genre: number, gainDb: number, biais: number): (x: number) => number {
  const f = SATURATION[Math.round(genre)] ?? lampe;
  const b = 0.01 * BIAIS_MAX * biais;
  const g = lineaire(gainDb);
  const repos = f(b);
  return (x) => f(x * g + b) - repos;
}

/** Les deux bouts de course de « forme », par genre : Douce, Dure, Fuzz, Redresse. */
const DISTORSION: readonly (readonly [(x: number) => number, (x: number) => number])[] = [
  [Math.tanh, (x) => coude(x, 4)],
  [(x) => coude(x, 6), (x) => coude(x, 32)],
  [(x) => coudePenche(x, 5, 0.6), (x) => coudePenche(x, 10, 0.12)],
  [(x) => coude(x, 4), (x) => coude(x, 4)],
];
const REDRESSE = 3;

export function distorsion(genre: number, gainDb: number, forme: number): (x: number) => number {
  const g = lineaire(gainDb);
  const k = Math.min(Math.max(Math.round(genre), 0), REDRESSE);
  const t = forme / 100;
  const [a, b] = DISTORSION[k] ?? DISTORSION[0] ?? [Math.tanh, Math.tanh];
  // Redresse : une alternance sur deux (0) ou les deux (1), avant le gain.
  if (k === REDRESSE) return (x) => a(g * 0.5 * ((1 - t) * x + (1 + t) * Math.abs(x)));
  return (x) => (1 - t) * a(g * x) + t * b(g * x);
}

/** Un pli : le sinus, arrêté à son dernier sommet, de chaque côté (haut, bas : le nombre de plis). */
const plie = (x: number, haut: number, bas: number): number =>
  Math.sin(Math.min(Math.max(x, -(bas + 0.5) * Math.PI), (haut + 0.5) * Math.PI));

export function pli(gainDb: number, etages: number, biais: number, symetrie: number): (x: number) => number {
  const g = lineaire(gainDb);
  const n = Math.round(etages);
  const b = 0.01 * (Math.PI / 2) * biais;
  const s = symetrie / 100;
  const [haut, bas] = [Math.max(0, s), Math.max(0, -s)];
  const forme = (x: number): number => (1 - haut - bas) * plie(x, n, n) + haut * plie(x, n, 0) + bas * plie(x, 0, n);
  const repos = forme(b);
  return (x) => forme(x * g + b) - repos;
}

/** La réduction des Bits : des marches de 2^(1 − bits), entre ±1. */
export function marches(bits: number, gainDb: number): (x: number) => number {
  const pas = 2 ** (1 - bits);
  const g = lineaire(gainDb);
  return (x) => {
    const v = Math.min(Math.max(x * g, -1), 1);
    return Math.round(v / pas) * pas;
  };
}

// --- L'Égaliseur (couleur/bandes.cpp) ---------------------------------------------------------------

export const SORTES_BANDE = { plateauBas: 0, cloche: 1, plateauHaut: 2, coupeBas: 3, coupeHaut: 4 } as const;

export interface Bande {
  type: number;
  frequence: number;
  gain: number;
  largeur: number;
}

/** Le carré du gain d'un biquad analogique n2 s² + n1 s + n0 sur d2 s² + d1 s + d0, en s = i u. */
function carre(n2: number, n1: number, n0: number, d2: number, d1: number, d0: number, u: number): number {
  return ((n0 - n2 * u * u) ** 2 + (n1 * u) ** 2) / ((d0 - d2 * u * u) ** 2 + (d1 * u) ** 2);
}

/** Le gain (linéaire) d'une bande à la fréquence f : la théorie de bandes.cpp. */
export function gainBande({ type, frequence, gain, largeur }: Bande, f: number): number {
  const u = f / frequence;
  const A = 10 ** (gain / 40);
  const q = 1 / Math.sqrt(2 * largeur);
  switch (Math.round(type)) {
    case SORTES_BANDE.plateauBas:
      return Math.sqrt(A * A * carre(1, Math.sqrt(A) / q, A, A, Math.sqrt(A) / q, 1, u));
    case SORTES_BANDE.plateauHaut:
      return Math.sqrt(A * A * carre(A, Math.sqrt(A) / q, 1, 1, Math.sqrt(A) / q, A, u));
    case SORTES_BANDE.coupeBas:
      return Math.sqrt(carre(1, 0, 0, 1, 1 / q, 1, u));
    case SORTES_BANDE.coupeHaut:
      return Math.sqrt(carre(0, 0, 1, 1, 1 / q, 1, u));
    default: {
      const inverseQ = 2 * Math.sinh((Math.LN2 / 2) * largeur);
      return Math.sqrt(carre(1, A * inverseQ, 1, 1, inverseQ / A, 1, u));
    }
  }
}

/** La courbe de l'Égaliseur à f, en dB : les quatre bandes et le coupe-bas (12 dB par octave, retiré à 20 Hz). */
export function egaliseurDb(bandes: readonly Bande[], coupeBas: number, f: number): number {
  let g = bandes.reduce((p, b) => p * gainBande(b, f), 1);
  if (coupeBas > 20) g *= gainBande({ type: SORTES_BANDE.coupeBas, frequence: coupeBas, gain: 0, largeur: 1 }, f);
  return 20 * Math.log10(Math.max(g, 1e-6));
}

// --- La dynamique (dynamique/compression.h, volet.h) ------------------------------------------------

/** De combien le compresseur baisse un son de ce niveau, une fois établi : le genou est parabolique. */
export function reductionTenue(niveau: number, seuil: number, taux: number, genou: number): number {
  const depasse = niveau - seuil;
  const pente = 1 - 1 / taux;
  if (2 * depasse <= -genou) return 0;
  if (2 * depasse >= genou) return pente * depasse;
  const x = depasse + 0.5 * genou;
  return (pente * x * x) / (2 * genou);
}

/** La part du chemin faite à la part t (0 à 1) du temps : sans angle aux bouts ; f place la moitié. */
export function volet(t: number, f: number): number {
  const u = Math.min(Math.max(t, 0), 1);
  const x = u / (u + f * (1 - u));
  return 0.5 - 0.5 * Math.cos(Math.PI * x);
}

/** La courbe de remontée de la Pompe : −100 % place la moitié au neuvième du temps, +100 % aux huit. */
export const facteurDeCourbe = (courbe: number): number => 8 ** (courbe / 100);

/** La Porte : sa fermeture place la moitié du chemin au tiers. */
export const FACTEUR_PORTE = 0.5;
