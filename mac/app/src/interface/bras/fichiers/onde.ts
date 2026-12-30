// Le son d'un fichier, travaillé avant d'entrer au morceau : une autre fréquence, une autre durée sans changer sa hauteur, sa
// force, la note qu'on y entend. Des fonctions pures, hors du fil du son.
import type { Sons } from '../../ecrans/batterie/sample';

const { PI } = Math;
/** De part et d'autre d'une trame, en trames de la plus basse des deux fréquences. */
const DEMI = 24;
/** Le sinus cardinal sous une fenêtre de Blackman-Harris : rien ne se replie au-dessus de −90 dB. */
function noyau(x: number): number {
  const u = Math.abs(x) / DEMI;
  if (u >= 1) return 0;
  const f = 0.35875 + 0.48829 * Math.cos(PI * u) + 0.14128 * Math.cos(2 * PI * u) + 0.01168 * Math.cos(3 * PI * u);
  return x === 0 ? 1 : (Math.sin(PI * x) / (PI * x)) * f;
}
const FINESSE = 512;
const NOYAU = Float32Array.from({ length: DEMI * FINESSE + 2 }, (_, i) => noyau(i / FINESSE));

/** Ce son à cette fréquence. Au-dessus de 0,46 fois la plus basse des deux, il s'éteint. */
export function refaire({ frequence, voies }: Sons, vers: number): Sons {
  if (Math.abs(vers / frequence - 1) < 1e-9) return { frequence, voies };
  const pas = frequence / vers;
  // Vers le bas, le filtre se resserre avec la bande.
  const k = Math.min(1, 1 / pas) * 0.96;
  const large = DEMI / k;
  const n = Math.max(Math.round((voies[0]?.length ?? 0) / pas), 1);
  return {
    frequence: vers,
    voies: voies.map((x) =>
      Float32Array.from({ length: n }, (_, i) => {
        const ici = i * pas;
        const [a, b] = [Math.max(Math.ceil(ici - large), 0), Math.min(Math.floor(ici + large), x.length - 1)];
        let s = 0;
        for (let j = a; j <= b; j++) {
          const p = Math.abs(ici - j) * k * FINESSE;
          const e = Math.floor(p);
          const c = NOYAU[e] ?? 0;
          s += (x[j] ?? 0) * (c + (p - e) * ((NOYAU[e + 1] ?? 0) - c));
        }
        return s * k;
      }),
    ),
  };
}

/** Une fenêtre, et de combien on cherche autour de sa place, en secondes. */
const [FENETRE, CHERCHE] = [0.042, 0.009];
/** Un coup : 5 ms qui montent de 9 dB au-dessus des 30 ms d'avant, à 30 dB au plus sous le plus fort du son ; jamais deux
 * en moins de 50 ms. Il commence une milliseconde avant d'y être. */
const [TRAME_S, AVANT_S, MONTE, SOUS, ENTRE_S] = [0.005, 0.03, 8, 0.001, 0.05];
/** Où commencent ses coups, en trames ; le premier est toujours au début. Une nappe n'en a pas d'autre. */
export function coups({ frequence, voies }: Sons): readonly number[] {
  const n = voies[0]?.length ?? 0;
  const pas = Math.max(Math.round(TRAME_S * frequence), 1);
  const energies = Float64Array.from({ length: Math.ceil(n / pas) }, (_, j) => {
    let e = 0;
    for (let i = j * pas; i < Math.min((j + 1) * pas, n); i++) {
      const x = voies.reduce((m, v) => m + (v[i] ?? 0), 0) / voies.length;
      e += x * x;
    }
    return e;
  });
  const fort = energies.reduce((m, e) => Math.max(m, e), 0);
  const [avant, entre] = [Math.round(AVANT_S / TRAME_S), Math.round(ENTRE_S * frequence)];
  const l = [0];
  /** Il a pu commencer à la fin de la trame d'avant : là où il passe le quart de sa crête, moins une milliseconde. */
  const attaque = (ici: number): number => {
    const [de, a] = [Math.max(ici - pas, (l.at(-1) ?? 0) + 1), Math.min(ici + pas, n)];
    const mono = (i: number): number => Math.abs(voies.reduce((m, v) => m + (v[i] ?? 0), 0));
    let haut = 0;
    for (let i = de; i < a; i++) haut = Math.max(haut, mono(i));
    let i = de;
    while (i < a && mono(i) < haut / 4) i++;
    return Math.max(i - Math.round(0.001 * frequence), de);
  };
  for (let j = 1; j < energies.length; j++) {
    let haut = 0;
    for (let k = Math.max(j - avant, 0); k < j; k++) haut = Math.max(haut, energies[k] ?? 0);
    const e = energies[j] ?? 0;
    if (e > MONTE * haut && e > SOUS * fort && j * pas - (l.at(-1) ?? 0) >= entre) l.push(attaque(j * pas));
  }
  return l;
}

const doux = (x: number): number => x * x * (3 - 2 * x);
/** Ce qu'un morceau garde de celui d'avant, en fondant : assez pour qu'on n'entende pas la couture, trop peu pour la voir. */
const ENCHAINE_S = 0.002;
/**
 * Le même son, à la même hauteur, sur « trames » trames. Chaque coup garde son attaque entière : le son se coupe à ses coups,
 * et chaque morceau s'étire seul ; le suivant arrive à sa place, par-dessus la fin du précédent. Sans coups, d'un trait.
 */
export function etirer(sons: Sons, trames: number): Sons {
  const { frequence, voies } = sons;
  const de = voies[0]?.length ?? 0;
  if (de === 0 || trames <= 0 || trames === de) return sons;
  const l = coups(sons);
  if (l.length < 2) return dUnTrait(sons, trames);
  const [r, F] = [trames / de, Math.max(Math.round(ENCHAINE_S * frequence), 1)];
  const sorties = voies.map(() => new Float32Array(trames + F));
  for (const [k, a] of l.entries()) {
    const b = l[k + 1];
    const [ici, la] = [Math.round(a * r), b === undefined ? trames : Math.round(b * r)];
    if (la <= ici) continue;
    // Il déborde sur le suivant, qu'il laisse entrer sans fondu.
    const deborde = b === undefined ? 0 : F;
    const morceau = dUnTrait({ frequence, voies: voies.map((v) => v.subarray(a, b ?? de)) }, la - ici + deborde);
    for (const [c, s] of sorties.entries()) {
      const v = morceau.voies[c];
      if (v === undefined) continue;
      for (let i = 0; i < v.length; i++) {
        const passe = i - (la - ici);
        s[ici + i] = (s[ici + i] ?? 0) + (v[i] ?? 0) * (passe < 0 ? 1 : 1 - doux((passe + 1) / (F + 1)));
      }
    }
  }
  return { frequence, voies: sorties.map((s) => s.slice(0, trames)) };
}

/**
 * D'un trait : des fenêtres qui se croisent, chacune prise là où elle prolonge le mieux la précédente (WSOLA). La première
 * entre sans fondu. Les deux voies avancent ensemble : l'image ne bouge pas.
 */
function dUnTrait({ frequence, voies }: Sons, trames: number): Sons {
  const de = voies[0]?.length ?? 0;
  if (de === 0 || trames <= 0 || trames === de) return { frequence, voies: voies.map((v) => v.slice(0, trames)) };
  const H = Math.round((FENETRE * frequence) / 2);
  const N = 2 * H;
  const D = Math.round(CHERCHE * frequence);
  const rapport = de / trames;
  const somme = Float32Array.from({ length: de + N + 2 * D }, (_, i) => voies.reduce((s, v) => s + (v[i] ?? 0), 0));
  const poids = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((PI * (i + 0.5)) / H));
  const sorties = voies.map(() => new Float32Array(trames + N));
  const ajouter = (ou: number, a: number, debut: boolean): void => {
    for (const [c, v] of voies.entries()) {
      const s = sorties[c];
      if (s === undefined) continue;
      // La toute première entre sans fondu : une boucle commence par son attaque.
      for (let i = 0; i < N; i++)
        s[ou + i] = (s[ou + i] ?? 0) + (v[a + i] ?? 0) * (debut && i < H ? 1 : (poids[i] ?? 0));
    }
  };
  ajouter(0, 0, true);
  let avant = 0;
  for (let ou = H; ou < trames; ou += H) {
    const vise = Math.round(ou * rapport);
    // Ce qui suivait la dernière fenêtre dans le son d'origine : la prochaine lui ressemble le plus possible.
    const suite = avant + H;
    const [bas, haut] = [Math.max(vise - D, 0), Math.min(vise + D, Math.max(de - 1, 0))];
    const mesurer = (a: number, saut: number): number => {
      let [xy, yy] = [0, 1e-9];
      for (let i = 0; i < H; i += saut) {
        const y = somme[a + i] ?? 0;
        xy += (somme[suite + i] ?? 0) * y;
        yy += y * y;
      }
      return xy / Math.sqrt(yy);
    };
    let [mieux, ici] = [-Infinity, Math.min(vise, haut)];
    const essayer = (a: number, saut: number): void => {
      const m = mesurer(a, saut);
      if (m > mieux) [mieux, ici] = [m, a];
    };
    for (let a = bas; a <= haut; a += 8) essayer(a, 8);
    const autour = ici;
    mieux = -Infinity;
    for (let a = Math.max(autour - 8, bas); a <= Math.min(autour + 8, haut); a++) essayer(a, 2);
    ajouter(ou, ici, false);
    avant = ici;
  }
  return { frequence, voies: sorties.map((s) => s.slice(0, trames)) };
}

/** Ce qu'on entend de sa force, en dB sous la pleine échelle : ses 400 ms les plus fortes, ses graves un peu effacés. */
export function force({ frequence, voies }: Sons): number {
  const n = voies[0]?.length ?? 0;
  const bloc = Math.max(Math.min(Math.round(0.4 * frequence), n), 1);
  // Un son plus court qu'un dixième de seconde s'entend comme s'il le durait.
  const sur = Math.max(bloc, 0.1 * frequence);
  const carres = new Float64Array(n + 1);
  const pente = Math.exp((-2 * PI * 80) / frequence);
  for (const v of voies) {
    let [x1, y1] = [0, 0];
    for (let i = 0; i < n; i++) {
      const x = v[i] ?? 0;
      y1 = pente * (y1 + x - x1);
      x1 = x;
      carres[i + 1] = (carres[i + 1] ?? 0) + (y1 * y1) / voies.length;
    }
  }
  for (let i = 1; i <= n; i++) carres[i] = (carres[i] ?? 0) + (carres[i - 1] ?? 0);
  let fort = 0;
  const saut = Math.max(Math.round(bloc / 8), 1);
  for (let i = 0; i + bloc <= n; i += saut) fort = Math.max(fort, (carres[i + bloc] ?? 0) - (carres[i] ?? 0));
  return 10 * Math.log10(Math.max(fort / sur, 1e-12));
}
export const crete = ({ voies }: Sons): number => voies.reduce((m, v) => v.reduce((k, x) => Math.max(k, Math.abs(x)), m), 0); // prettier-ignore
export const enDb = (x: number): number => 20 * Math.log10(Math.max(x, 1e-9));
export const doser = ({ frequence, voies }: Sons, db: number): Sons => {
  const g = 10 ** (db / 20);
  return { frequence, voies: voies.map((v) => v.map((x) => x * g)) };
};
export const trancher = ({ frequence, voies }: Sons, de: number, a: number): Sons => ({
  frequence,
  voies: voies.map((v) => {
    const s = new Float32Array(a - de);
    s.set(v.subarray(Math.min(de, v.length), Math.min(a, v.length)));
    return s;
  }),
});

// --- La note ---------------------------------------------------------------------------------------------------------------

/** Ce qu'il faut de ressemblance d'un cycle au suivant pour y croire. */
const SUR = 0.2;
/** Une fenêtre qui dit une hauteur, et ce qu'elle regarde, en secondes. */
const VUE = 0.05;
/** La hauteur qu'on entend, en demi-tons MIDI, centièmes compris ; null : un bruit, une batterie, un accord. YIN, sur plusieurs
 * fenêtres de sa partie qui dure : elles doivent s'accorder. */
export function hauteur(s: Sons): number | null {
  // Bien assez pour un fondamental, et huit fois moins de calcul.
  const { frequence, voies } = refaire(s, 11_025);
  const n = voies[0]?.length ?? 0;
  const x = Float32Array.from({ length: n }, (_, i) => voies.reduce((a, v) => a + (v[i] ?? 0), 0));
  const [court, long] = [Math.floor(frequence / 1400), Math.ceil(frequence / 32)];
  const vue = Math.round(VUE * frequence);
  if (n < long + vue) return null;
  const forts: { readonly a: number; readonly e: number }[] = [];
  const places = 24;
  for (let k = 0; k < places; k++) {
    const a = Math.round(((n - long - vue) * k) / (places - 1));
    let e = 0;
    for (let i = 0; i < vue; i++) e += (x[a + i] ?? 0) ** 2;
    forts.push({ a, e });
  }
  const seuil = Math.max(...forts.map((f) => f.e)) * 0.02;
  const lues = forts
    .filter((f) => f.e > seuil)
    .flatMap(({ a }) => {
      const h = uneFenetre(x, a, vue, court, long, frequence);
      return h === null ? [] : [h];
    });
  if (lues.length < Math.max(3, forts.filter((f) => f.e > seuil).length * 0.5)) return null;
  const milieu = lues.toSorted((p, q) => p - q)[lues.length >> 1] ?? 0;
  const pres = lues.filter((h) => Math.abs(h - milieu) < 0.5);
  if (pres.length < lues.length * 0.6) return null;
  return pres.reduce((t, h) => t + h, 0) / pres.length;
}
function uneFenetre(x: Float32Array, a: number, vue: number, court: number, long: number, f: number): number | null {
  const d = new Float32Array(long + 1);
  let somme = 0;
  for (let t = 1; t <= long; t++) {
    let s = 0;
    for (let i = 0; i < vue; i++) s += ((x[a + i] ?? 0) - (x[a + i + t] ?? 0)) ** 2;
    somme += s;
    d[t] = somme > 0 ? (s * t) / somme : 1;
  }
  for (let t = court; t < long; t++) {
    if ((d[t] ?? 1) >= SUR) continue;
    while (t + 1 < long && (d[t + 1] ?? 1) < (d[t] ?? 1)) t++;
    const [g, m, r] = [d[t - 1] ?? 1, d[t] ?? 1, d[t + 1] ?? 1];
    const e = g + r - 2 * m;
    return 69 + 12 * Math.log2(f / (t + (e > 0 ? (g - r) / (2 * e) : 0)) / 440);
  }
  return null;
}
