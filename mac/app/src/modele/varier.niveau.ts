// Prévoir l'intensité d'un son sans le moteur, pour que Varier et Croiser rendent un son à son niveau tout de suite.
//
// Une voix réduite à ce qui fait son niveau : les oscillateurs, les filtres, les enveloppes, les fils, à la fréquence
// de la console, en mono, sans anti-repliement ; cinq notes au lieu des neuf de la phrase qui mesure les sons
// d'usine (moteur/src/outils/mesurer_son.cpp), puis la même intensité, en LUFS. Une vingtaine de millisecondes.
//
// Elle ne sert qu'à COMPARER deux sons proches : ce qu'elle ne sait pas (les effets, l'unisson qui bat) se retranche.
// La mesure vraie est au moteur : « atelier-moteur --intensites ». Les lois sont celles de moteur/src/voix/ ; une loi
// changée là se reporte ici (l'essai qui compare aux mesures du moteur le dirait).
import { reglage, versNorme, deNorme, borner, type IdReglage, type Reglage } from '../gen/registre';
import { onde } from '../interface/ecrans/son/ondes';
import { dessinDe, lireCible, valeurParmi, type Fil, type IdLfo, type Reglages } from './projet';
import { ouvertureDe } from './filtres';
import type { FichierSon } from './sons';
import { agit, FILTRES, lire, OSCILLATEURS, poser, telQuel, type Pose } from './varier.commun';

/** La fréquence de la console : ses filtres s'y calculent tels quels. */
const FE = 33513982 / 1024;
/** Les réglages se lisent tous les 64 échantillons (2 ms). */
const BLOC = 64;
/** L'énergie se range par cases de 25 ms. */
const CASE_S = 0.025;
const CYCLE = 1024;
const RAIDEUR = Math.log(1000);
const TEMPO = 120;

type Fonction = (t: number) => number;
const at = (a: ArrayLike<number>, i: number): number => a[i] ?? 0;
const entre = (v: number, bas: number, haut: number): number => (v < bas ? bas : v > haut ? haut : v);

// ---- Les sources.

const chemin = (u: number, raideur: number): number =>
  Math.abs(raideur) < 1e-5 ? u : Math.expm1(-raideur * u) / Math.expm1(-raideur);

/** Une enveloppe, relâchée au bout de « tenue » secondes. */
function enveloppe(v: Reglages, prefixe: 'env_ampli' | 'env_filtre' | 'env_mod', tenue: number): Fonction {
  const s = (court: 'delai' | 'attaque' | 'palier' | 'declin' | 'relache'): number =>
    lire(v, `${prefixe}.${court}`) / 1000;
  const [delai, palier] = [s('delai'), s('palier')];
  const [attaque, declin, relache] = [s('attaque'), s('declin'), s('relache')].map((x) => Math.max(x, 0.00025)) as [
    number,
    number,
    number,
  ];
  const maintien = lire(v, `${prefixe}.maintien`) / 100;
  const descente = RAIDEUR * (1 - lire(v, `${prefixe}.courbe`) / 100);
  const montee = (RAIDEUR * lire(v, `${prefixe}.courbe_attaque`)) / 100;
  const boucle = lire(v, `${prefixe}.boucle`) !== 0;
  const tenir = (t0: number): number => {
    let t = t0 - delai;
    let bas = 0;
    if (t < 0) return 0;
    const cycle = attaque + palier + declin;
    if (boucle && t >= cycle) {
      t %= cycle;
      bas = maintien;
    }
    if (t < attaque) return bas + (1 - bas) * chemin(t / attaque, montee);
    t -= attaque + palier;
    if (t < 0) return 1;
    return t < declin ? 1 + (maintien - 1) * chemin(t / declin, descente) : maintien;
  };
  const fin = tenir(tenue);
  return (t) => (t < tenue ? tenir(t) : t < tenue + relache ? fin * (1 - chemin((t - tenue) / relache, descente)) : 0);
}

const CYCLES = [32, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125, 4 / 3, 2 / 3, 1 / 3, 1 / 6, 1.5, 0.75, 0.375, 64, 1.25, 1.75];
/** Un hasard semé par un rang, de −1 à 1 : le nombre d'or. En quelques tirages il a déjà sa moyenne et son étendue, et
 * c'est le niveau moyen qu'on cherche, pas celui d'un tirage. */
const hasard = (n: number): number => 2 * (((n + 1) * 0.6180339887) % 1) - 1;

/** Un LFO ; « depuis » : l'heure où la note commence. */
function lfo(s: FichierSon, id: IdLfo, depuis: number): Fonction {
  const v = s.son.reglages;
  const l = (court: 'forme' | 'vitesse' | 'synchro' | 'division' | 'depart' | 'phase' | 'montee' | 'rapide'): number =>
    lire(v, `${id}.${court}`);
  const hz =
    l('synchro') !== 0 ? TEMPO / 60 / (CYCLES[l('division')] ?? 4) : l('vitesse') * (l('rapide') !== 0 ? 16 : 1);
  const [forme, phase, montee] = [l('forme'), l('phase') / 360, l('montee') / 1000];
  // À la note, ou une seule fois : il part d'elle.
  const uneFois = l('depart') === 3;
  const depart = l('depart') === 1 || uneFois ? 0 : depuis;
  const dessin = dessinDe(s.son, id);
  const lu = (p: number): number => {
    const i = dessin.findLastIndex((x) => x[0] <= p);
    const a = dessin[Math.max(i, 0)];
    const b = dessin[i + 1];
    if (a === undefined) return 0.5;
    if (i < 0 || b === undefined) return a[1];
    const dy = b[1] - a[1];
    return a[1] + dy * chemin((p - a[0]) / (b[0] - a[0]), RAIDEUR * a[2] * (dy < 0 ? -1 : 1));
  };
  const valeur = (x: number): number => {
    const p = x - Math.floor(x);
    switch (forme) {
      case 0:
        return p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
      case 1:
        return p < 0.5 ? 1 : -1;
      case 2:
        return 2 * p - 1;
      case 3:
        return hasard(Math.floor(x));
      case 5:
        return 1 - 2 * p;
      case 6:
        return Math.floor(p * 8) * (2 / 7) - 1;
      case 7:
        return dessin.length === 0 ? 0 : 2 * lu(p) - 1;
      default:
        return Math.sin(2 * Math.PI * p);
    }
  };
  const tours = (t: number): number => (uneFois ? Math.min((depart + t) * hz, 1 - 1e-9) : (depart + t) * hz);
  return (t) => valeur(tours(t) + phase) * (montee > 0 ? Math.min(1, t / montee) : 1);
}

interface NoteJouee {
  /** Au-dessus de la note du son. */
  readonly ecart: number;
  /** De 0 à 1. */
  readonly velocite: number;
  readonly tenue: number;
  /** Quand elle commence dans la phrase. */
  readonly depuis: number;
}

const DEUX_SIGNES = /^(lfo|note$|hasard$)/;
const VIAS = ['', ...Array.from({ length: 8 }, (_, i) => `macro${i + 1}`), 'velocite', 'molette', 'toucher'];

/** Les sources d'une note, par leur nom. */
function sourcesDe(s: FichierSon, n: NoteJouee): (nom: string) => Fonction {
  const faites = new Map<string, Fonction>();
  const faire = (nom: string): Fonction => {
    const macro = /^macro(\d)$/.exec(nom);
    if (macro !== null) {
      const m = lire(s.son.macros[Number(macro[1]) - 1]?.reglages ?? {}, 'macro.valeur') / 100;
      return () => m;
    }
    switch (nom) {
      case 'env_ampli':
      case 'env_filtre':
      case 'env_mod':
        return enveloppe(s.son.reglages, nom, n.tenue);
      case 'lfo1':
      case 'lfo2':
      case 'lfo3':
      case 'lfo4':
        return lfo(s, nom, n.depuis);
      case 'velocite':
        return () => n.velocite;
      case 'note':
        return () => entre((s.note + n.ecart - 60) / 60, -1, 1);
      default:
        return () => 0; // le suiveur, la molette, le toucher : au repos ; le hasard : à son milieu
    }
  };
  return (nom) => {
    let f = faites.get(nom);
    if (f === undefined) faites.set(nom, (f = faire(nom)));
    return f;
  };
}

/** Ce que les fils ajoutent à un réglage, en part de sa course. « place » : où il est de lui-même sur sa jauge ; un fil
 * borné (fil.minimum, fil.maximum) ne le pousse pas au-delà. */
function apport(r: Reglage, base: number, fils: readonly Fil[], source: (nom: string) => Fonction): Fonction {
  const place = versNorme(r, base);
  const course = r.etendueMod === null ? 1 : r.etendueMod / (r.max - r.min);
  const chacun = fils.map((f): Fonction => {
    const l = (court: 'quantite' | 'decalage' | 'courbe' | 'sens' | 'via'): number => lire(f.reglages, `fil.${court}`);
    const [gain, decalage, courbe, autour] = [l('quantite') / 100, l('decalage') / 100, l('courbe'), l('sens') === 1];
    const de = source(f.source);
    const via = l('via') === 0 ? null : source(VIAS[l('via')] ?? '');
    const deuxSignes = DEUX_SIGNES.test(f.source);
    const [mini, maxi] = [lire(f.reglages, 'fil.minimum') / 100, lire(f.reglages, 'fil.maximum') / 100];
    const borne = mini > 0 || maxi < 1;
    const [bas, haut] = [Math.min(0, Math.min(mini, maxi) - place), Math.max(0, Math.max(mini, maxi) - place)];
    return (t) => {
      let x = de(t);
      if (!autour && deuxSignes) x = 0.5 * (x + 1);
      else if (autour && !deuxSignes) x = 2 * x - 1;
      if (courbe === 1) x = x * x * x;
      else if (courbe === 2) x = Math.sign(x) * (1 - (1 - Math.abs(x)) ** 3);
      const c = gain * (x + decalage) * (via === null ? 1 : via(t));
      return borne ? entre(c * course, bas, haut) / course : c;
    };
  });
  return (t) => chacun.reduce((somme, f) => somme + f(t), 0);
}

/** La valeur d'un réglage une fois ajouté « x » de sa course, par la loi de la grille (moteur/src/noyau/grille.cpp). */
function mener(r: Reglage, base: number, x: number): number {
  // La coupure d'un filtre de la DS sort de sa course : elle n'est bornée qu'après l'enveloppe, le clavier, la vélocité.
  if (r.court === 'coupure') return base * (r.max / r.min) ** x;
  if (r.etendueMod !== null) return entre(base + x * r.etendueMod, r.min - r.etendueMod, r.max + r.etendueMod);
  return deNorme(r, entre(versNorme(r, base) + x, 0, 1));
}

/** Un réglage du son au fil d'une note. */
function lecteur(s: FichierSon, source: (nom: string) => Fonction): (id: IdReglage) => Fonction {
  const fils = s.son.fils.filter((f): f is Fil => f !== null);
  return (id) => {
    const r = reglage(id);
    const base = valeurParmi(s.son.reglages, r);
    const siens = fils.filter((f) => f.cible === id);
    if (siens.length === 0) return () => base;
    const x = apport(r, base, siens, source);
    return (t) => mener(r, base, x(t));
  };
}

// ---- Les oscillateurs.

const cycles = new Map<string, Float64Array>();
/** Un cycle de l'onde d'un oscillateur, torsion comprise. */
function cycleDe(v: Reglages, o: (typeof OSCILLATEURS)[number]): Float64Array {
  const l = (court: 'onde' | 'torsion' | 'quantite' | 'table' | 'position'): number => lire(v, `${o}.${court}`);
  const quoi = {
    onde: l('onde'),
    torsion: l('torsion'),
    quantite: Math.round(l('quantite')),
    table: l('table'),
    position: Math.round(l('position')),
  };
  if (quoi.torsion === 0) quoi.quantite = 0;
  if (quoi.onde !== 5) quoi.table = quoi.position = 0;
  const cle = Object.values(quoi).join();
  let c = cycles.get(cle);
  if (c === undefined) {
    if (cycles.size > 200) cycles.clear();
    cycles.set(cle, (c = onde(quoi, CYCLE + 1, 1)));
  }
  return c;
}

const GAIN_UNISSON = [1, 1, 0.75, 0.625, 0.546875, 0.4963, 0.4585, 0.4287];
/** L'unisson comme une seule unité de même puissance ; « cote » : la part de cette puissance hors du milieu. */
function unisson(n: number, stereo: number): { gain: number; cote: number } {
  const aCote = n - (n % 2);
  const autre = 1 - stereo;
  const [m, s] = [((1 + autre) / 2) ** 2, ((1 - autre) / 2) ** 2];
  const milieu = (n % 2) + aCote * m;
  return { gain: (GAIN_UNISSON[n] ?? 1) * Math.sqrt(milieu + aCote * s), cote: (aCote * s) / (milieu + aCote * s) };
}

/** De combien décaler l'oscillateur « rang », en demi-tons, pour que son niveau soit celui qu'il a en moyenne : un
 * unisson bat, et une phase libre tombe n'importe où. Presque accordé sur un autre (à l'octave près), il battrait trop
 * lentement pour ces quatre notes, et on ne mesurerait qu'un hasard : on l'écarte. Deux phases calées, elles, partent
 * toujours pareil : rien à écarter. */
function decalage(v: Reglages, rang: number): number {
  const o = OSCILLATEURS[rang];
  if (o === undefined || rang === 0) return 0;
  const juste = (x: (typeof OSCILLATEURS)[number]): number => 100 * lire(v, `${x}.demi_tons`) + lire(v, `${x}.fin`);
  const place = (x: (typeof OSCILLATEURS)[number]): number =>
    juste(x) + (lire(v, `${x}.unisson`) > 1 ? lire(v, `${x}.ecart`) / 2 : 0);
  let ici = place(o);
  for (const autre of OSCILLATEURS.slice(0, rang)) {
    if (lire(v, `${o}.phase`) !== 0 && lire(v, `${autre}.phase`) !== 0) continue;
    const ecart = ici - place(autre);
    const octave = ecart - 1200 * Math.round(ecart / 1200);
    if (Math.abs(octave) < ACCORDES) ici += (octave < 0 ? -ACCORDES : ACCORDES) - octave;
  }
  return (ici - juste(o)) / 100;
}
/** En centièmes : au-delà, les battements sont assez vifs pour se compenser d'une note à l'autre. */
const ACCORDES = 8;

// ---- Les filtres : deux intégrateurs trapézoïdaux, comme ceux du moteur et de la console.

/** Les trois formants d'une voyelle : leurs fréquences, leurs niveaux. */
type Voyelle = readonly [hz: readonly number[], db: readonly number[]];
const A: Voyelle = [[730, 1250, 2550], [0, -5, -12]]; // prettier-ignore
const E: Voyelle = [[400, 2050, 2700], [0, -12, -14]]; // prettier-ignore
const I: Voyelle = [[280, 2250, 3000], [0, -16, -14]]; // prettier-ignore
const O: Voyelle = [[420, 820, 2500], [0, -9, -20]]; // prettier-ignore
const OU: Voyelle = [[300, 760, 2300], [0, -14, -24]]; // prettier-ignore
/** Le chemin d'un Formant ; celui d'un AOU, une bouche qui s'ouvre. */
const [VOYELLES, BOUCHES] = [[A, E, I, O, OU], [OU, O, A]]; // prettier-ignore
const [FORMANT, AOU] = [6, 10];
/** Les types de la DS, 7 à 9 : un AOU, 10, n'en est pas. */
const estDs = (type: number): boolean => type >= 7 && type <= 9;

/** Un étage : sa mémoire, ses coefficients, ce qu'il prend du haut, de la bande et du bas. */
class Etage {
  private a = 0;
  private b = 0;
  private g = 0;
  private k = 2;
  private c = 1;
  private haut = 0;
  private bande = 0;
  private bas = 1;
  regler(hz: number, k: number, haut: number, bande: number, bas: number): void {
    this.g = Math.tan((Math.PI * entre(hz, 8, 0.45 * FE)) / FE);
    this.k = Math.max(k, 0.02);
    this.c = 1 / (1 + this.g * (this.g + this.k));
    this.haut = haut;
    this.bande = bande;
    this.bas = bas;
  }
  /** « sature » : la courbe est dans la boucle, sur ce qui entre et ce que la résonance y remet. */
  passer(x: number, sature = false): number {
    const { c } = this;
    let v1 = c * (this.a + this.g * (x - this.b));
    if (sature) {
      // Ce que la courbe retire de w baisse v1, donc w : w = w0 − boucle × retiré(w), qui se résout d'un coup, dans le
      // coude (une parabole) comme sur le plafond.
      const w0 = Math.abs(x + (2 - this.k) * v1);
      if (w0 > 1) {
        const boucle = (2 - this.k) * c * this.g;
        const coude = boucle > 1e-9 ? (Math.sqrt(1 + 2 * boucle * (w0 - 1)) - 1) / boucle : w0 - 1;
        const retire = coude < 1 ? 0.5 * coude * coude : (w0 - 1.5) / (1 + boucle);
        x -= Math.sign(x + (2 - this.k) * v1) * retire;
        v1 = c * (this.a + this.g * (x - this.b));
      }
    }
    const v2 = this.b + this.g * v1;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    return this.haut * (x - this.k * v1 - v2) + this.bande * v1 + this.bas * v2;
  }
}

/** La courbe des filtres de l'Atelier : droite jusqu'à 1, un plafond à 1,5. */
const plafonner = (v: number): number => {
  const a = Math.abs(v);
  return a <= 1 ? v : Math.sign(v) * (a < 2 ? a - 0.5 * (a - 1) ** 2 : 1.5);
};

/** Ce qu'on entend de ce qu'un bruit écrêté fabrique, en amplitude. Comme les deux nombres de « souffle » : réglé sur
 * le moteur, pour 78 bruits de 0 à 60 % de saturation (0,4 dB d'écart au plus en moyenne). */
const CASSE_ENTENDUE = 0.5;

/** La saturation de la console monte de 3,5 dB dès qu'elle est là : elle entre en fondu jusqu'à son premier cran. */
const PREMIER_CRAN = 1 / 240;

class Filtre {
  private readonly a = new Etage();
  private readonly b = new Etage();
  private readonly c = new Etage();
  private readonly ligne = new Float64Array(4096);
  private place = 0;
  private retard = 100;
  private retour = 0;
  private pousse = 1;
  private fondu = 1;
  private rendu = 1;
  private readonly type: number;
  private readonly souffler: () => number;
  /** Ce qu'il y a de bruit au-dessus de ce qu'on calcule ici, et de combien la courbe le laisse passer. */
  private souffle = 0;
  private bruite = false;
  private efface = 1;
  private entree = 1e-9;
  private sortie = 1e-9;
  constructor(type: number, souffler: () => number) {
    this.type = type;
    this.souffler = souffler;
  }
  /**
   * f : la coupure une fois déplacée (un filtre qui parle : de combien elle l'est). r, s : résonance et saturation, de 0 à 1.
   * bruit : le niveau du bruit qui entre. Dans le moteur il monte jusqu'à 96 kHz, et une saturation qui commence le
   * prend en entier (elle s'en garde au-dessus de 36 kHz dès 5 %) : il s'y écrase bien plus qu'il ne s'entend. Zéro s'il
   * y en a peu : c'est alors l'onde qui décide de ce que fait la courbe. Celui de la DS n'a rien au-dessus de 16 kHz.
   */
  regler(f: number, r: number, s: number, voyelle: number, bruit: number, bruitDeLaDs: boolean): void {
    this.bruite = s > 0 && bruit > 0;
    this.souffle = this.bruite && !bruitDeLaDs ? bruit * Math.sqrt(0.9 + 1.6 * (1 - Math.min(1, s / 0.05)) ** 2) : 0;
    const { a, b, c } = this;
    const { type } = this;
    if (estDs(type)) {
      const k = 2 - (2 - 5243 / 65536) * r;
      a.regler(f, k, type === 9 ? 1 : 0, type === 8 ? 1 : 0, type === 7 ? 1 : 0);
      this.pousse = s > 0 ? 1 + 15 * s : 0;
      this.fondu = Math.min(1, s / PREMIER_CRAN);
      if (this.bruite) {
        // Dès la première frappe, la courbe est à son régime : un charley ne dure que quelques blocs.
        if (this.entree < 1e-6) {
          const force = this.pousse * Math.hypot(bruit, this.souffle);
          for (let k = 0; k < 256; k++) this.ecraser(force * this.souffler());
        }
        this.efface = this.sortie / this.entree;
      }
      return;
    }
    this.pousse = 0.5 * Math.exp(3.4538776 * s);
    this.rendu = 2 * Math.exp(-0.25 * 3.4538776 * s);
    const k = Math.SQRT2 - (Math.SQRT2 + 0.05) * r;
    if (type === 1) {
      const p = Math.min(1, (r * (Math.SQRT2 + 0.05)) / Math.SQRT2);
      const [fa, fb] = [Math.hypot(1 - p, p), Math.hypot(1 + p, p)];
      a.regler(f * fa, (2 * (1 - p)) / fa, 0, 0, 1);
      b.regler(f * fb, (2 * (1 + p)) / fb, 0, 0, 1);
    } else if (type === 5) {
      this.retour = Math.min(0.5 + 0.54 * r, 0.99);
      this.retard = entre(Math.round(FE / f), 1, 4095);
      this.rendu *= Math.sqrt(1 - Math.min(this.retour, 0.9) ** 2);
    } else if (type === FORMANT || type === AOU) {
      const finesse = 2.5 * 12 ** r;
      const chemin = type === AOU ? BOUCHES : VOYELLES;
      const place = (entre(voyelle, 0, 100) * (chemin.length - 1)) / 100;
      const i = Math.min(Math.floor(place), chemin.length - 2);
      const [de, vers] = [chemin[i], chemin[i + 1]];
      if (de === undefined || vers === undefined) return;
      [a, b, c].forEach((e, n) => {
        const hz = at(de[0], n) * (at(vers[0], n) / at(de[0], n)) ** (place - i);
        const db = at(de[1], n) + (at(vers[1], n) - at(de[1], n)) * (place - i);
        e.regler(hz * f, 1 / finesse, 0, ((n % 2 === 0 ? 1 : -1) * 10 ** (db / 20)) / Math.sqrt(2.5 * finesse), 0);
      });
    } else if (type === 4) a.regler(f, Math.SQRT2 - (Math.SQRT2 - 0.02) * r, 1, 0, 1);
    else a.regler(f, k, type === 2 ? 1 : 0, type === 3 ? 1 : 0, type === 0 ? 1 : 0);
  }
  /** La saturation de la console ; et ce qu'elle laisse passer en moyenne, au fil du son. */
  private ecraser(z: number): number {
    const y = entre(z, -1, 1);
    const v = 1.5 * y - 0.5 * y * y * y;
    this.entree += z * z;
    this.sortie += z * v;
    return v;
  }
  passer(x: number): number {
    const { a, b, c } = this;
    if (estDs(this.type)) {
      if (this.pousse === 0) return a.passer(x);
      const u = this.souffle > 0 ? this.souffle * this.souffler() : 0;
      const z = this.pousse * (x + u);
      const v = this.ecraser(z);
      if (!this.bruite) return a.passer(x + this.fondu * (v - x));
      // Ce que la courbe laisse du son lui-même ; et ce qu'elle fabrique, étalé bien au-dessus de ce qu'on entend.
      const sature = this.efface * this.pousse * x + CASSE_ENTENDUE * (v - this.efface * z);
      return a.passer(x + this.fondu * (sature - x));
    }
    const v = this.pousse * x;
    const y = this.type >= 5 ? plafonner(v) : v;
    switch (this.type) {
      case 1:
        return this.rendu * b.passer(a.passer(y, true));
      case 5: {
        const v = y + this.retour * plafonner(at(this.ligne, (this.place - this.retard + 4096) & 4095));
        this.ligne[this.place] = v;
        this.place = (this.place + 1) & 4095;
        return this.rendu * plafonner(v);
      }
      case 6:
        return this.rendu * (a.passer(y) + b.passer(y) + c.passer(y));
      default:
        return this.rendu * a.passer(y, true);
    }
  }
}

// ---- La pesée de l'oreille (la norme des LUFS), à cette fréquence.

const [PLATEAU, COUPE] = ((): readonly [readonly number[], readonly number[]] => {
  const k1 = Math.tan((Math.PI * 1681.974450955533) / FE);
  const q1 = 0.7071752369554196;
  const haut = 10 ** (3.999843853973347 / 20);
  const bande = haut ** 0.4996667741545416;
  const a = 1 + k1 / q1 + k1 * k1;
  const k2 = Math.tan((Math.PI * 38.13547087602444) / FE);
  const q2 = 0.5003270373238773;
  const b = 1 + k2 / q2 + k2 * k2;
  return [
    [
      (haut + (bande * k1) / q1 + k1 * k1) / a,
      (2 * (k1 * k1 - haut)) / a,
      (haut - (bande * k1) / q1 + k1 * k1) / a,
      (2 * (k1 * k1 - 1)) / a,
      (1 - k1 / q1 + k1 * k1) / a,
    ],
    [1, -2, 1, (2 * (k2 * k2 - 1)) / b, (1 - k2 / q2 + k2 * k2) / b],
  ];
})();

/** Une cellule du second ordre. */
class Cellule {
  private u = 0;
  private w = 0;
  private readonly b0: number;
  private readonly b1: number;
  private readonly b2: number;
  private readonly a1: number;
  private readonly a2: number;
  constructor(c: readonly number[]) {
    this.b0 = at(c, 0);
    this.b1 = at(c, 1);
    this.b2 = at(c, 2);
    this.a1 = at(c, 3);
    this.a2 = at(c, 4);
  }
  passer(x: number): number {
    const y = this.b0 * x + this.u;
    this.u = this.b1 * x - this.a1 * y + this.w;
    this.w = this.b2 * x - this.a2 * y;
    return y;
  }
}

class Pesee {
  private readonly plateau = new Cellule(PLATEAU);
  private readonly coupe = new Cellule(COUPE);
  passer(x: number): number {
    return this.coupe.passer(this.plateau.passer(x));
  }
}

// ---- Une note, puis la phrase.

/** Un générateur de bruit semé (xorshift), de −1 à 1. */
function bruiteur(graine: number): () => number {
  let x = graine;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return x / 2147483648;
  };
}

/** Le bruit rose, d'après le blanc : trois pôles. */
function rosir(m: Float64Array, w: number): number {
  m[0] = 0.99765 * at(m, 0) + 0.099046 * w;
  m[1] = 0.963 * at(m, 1) + 0.2965164 * w;
  m[2] = 0.57 * at(m, 2) + 1.0526913 * w;
  return 0.43 * (at(m, 0) + at(m, 1) + at(m, 2) + 0.1848 * w);
}

/** Un oscillateur pendant un bloc : sa place dans son cycle, son pas, son niveau. */
interface Unite {
  readonly cycle: Float64Array;
  readonly bruit: boolean;
  phase: number;
  pas: number;
  g: number;
}

/** Ajoute l'oscillateur au bloc ; rend sa nouvelle phase. */
function ajouter({ cycle, bruit, phase, pas, g }: Unite, hasards: () => number, x: Float64Array): number {
  if (g <= 0) return (phase + BLOC * pas) % 1;
  let p = phase;
  for (let i = 0; i < BLOC; i++) {
    x[i] = at(x, i) + g * (bruit ? hasards() : at(cycle, (p * CYCLE) | 0));
    p += pas;
    if (p >= 1) p -= 1;
  }
  return p;
}

/** Les deux premiers liés : 1, synchro (le second repart avec le premier) ; 2, FM (il en pousse la phase) ; 3, anneau. */
function lier(
  un: Unite & { readonly sinus: boolean },
  deux: Unite,
  mode: number,
  indice: number,
  hasards: () => number,
  x: Float64Array,
): void {
  let [p, q] = [un.phase, deux.phase];
  for (let i = 0; i < BLOC; i++) {
    const b = deux.bruit ? hasards() : at(deux.cycle, (q * CYCLE) | 0);
    let a: number;
    if (mode === 2) {
      const f = p + indice * b;
      a = un.sinus ? Math.sin(2 * Math.PI * f) : at(un.cycle, ((f - Math.floor(f)) * CYCLE) | 0);
    } else a = un.bruit ? hasards() : at(un.cycle, (p * CYCLE) | 0);
    x[i] = at(x, i) + a * un.g + (mode === 3 ? a * b : b) * deux.g;
    p += un.pas;
    q += deux.pas;
    if (p >= 1) {
      p -= 1;
      if (mode === 1) q = p * (deux.pas / un.pas);
    }
    q -= Math.floor(q);
  }
  un.phase = p;
  deux.phase = q;
}

interface Jouee {
  /** L'énergie par cases de 25 ms, les deux côtés ajoutés. */
  readonly cases: Float64Array;
  /** La part de cette énergie qui est de côté, et celle qui est du bruit. */
  readonly cote: number;
  readonly bruit: number;
}

function jouer(s: FichierSon, n: NoteJouee): Jouee {
  const v = s.son.reglages;
  const source = sourcesDe(s, n);
  const lit = lecteur(s, source);
  const note = s.note + n.ecart;
  const mode = lire(v, 'osc1.actif') !== 0 && lire(v, 'osc2.actif') !== 0 ? lire(v, 'melange.mode') : 0;

  // Un unisson de voix entières (melange.unisson « Voix ») : on en joue une, avec son sous-oscillateur et son bruit, et
  // leur gain vient après le premier filtre, s'il les filtre une à une (un type DS, en série).
  const nbVoix = lire(v, 'melange.unisson') === 1 ? lire(v, 'osc1.unisson') : 1;
  const ensemble = nbVoix > 1 ? unisson(nbVoix, lire(v, 'osc1.stereo') / 100) : null;
  const parVoix = lire(v, 'filtre1.actif') !== 0 && estDs(lire(v, 'filtre1.type')) && lire(v, 'filtres.routage') === 0;
  const avant = ensemble !== null && !parVoix ? ensemble.gain : 1;
  const apres = ensemble !== null && parVoix ? ensemble.gain : 1;

  const oscs = OSCILLATEURS.map((o, rang) => {
    const enBruit = lire(v, `${o}.onde`) === 4;
    const n = enBruit ? 1 : lire(v, `${o}.unisson`);
    const large =
      ensemble === null
        ? unisson(n, lire(v, `${o}.stereo`) / 100)
        : { gain: avant * (enBruit ? 1 : Math.sqrt(n / nbVoix)), cote: ensemble.cote };
    return {
      cycle: cycleDe(v, o),
      bruit: lire(v, `${o}.onde`) === 4,
      sinus: lire(v, `${o}.onde`) !== 5,
      actif: lire(v, `${o}.actif`) !== 0,
      phase: lire(v, `${o}.phase`) !== 0 ? 0 : 0.5 + 0.5 * hasard(rang + 7),
      demiTons: lire(v, `${o}.demi_tons`) + decalage(v, rang),
      fin: lit(`${o}.fin`),
      niveau: lit(`melange.${o}`),
      ...large,
      pas: 0,
      g: 0,
    };
  });
  const [un, deux, trois] = oscs;
  if (un === undefined || deux === undefined || trois === undefined)
    return { cases: new Float64Array(1), cote: 0, bruit: 0 };
  const hasards = bruiteur(0x2545f491 ^ note);
  const souffler = bruiteur(0x1b56c4e9 ^ note);
  const filtres = FILTRES.filter((f) => lire(v, `${f}.actif`) !== 0).map((f) => ({
    f: new Filtre(lire(v, `${f}.type`), souffler),
    formant: ouvertureDe(lire(v, `${f}.type`)) !== 'coupure',
    ds: estDs(lire(v, `${f}.type`)),
    haut: lire(v, `${f}.type`) === 2 || lire(v, `${f}.type`) === 9,
    coupure: lit(`${f}.coupure`),
    reso: lit(`${f}.reso`),
    env: lit(`${f}.env`),
    suivi: lit(`${f}.suivi`),
    velocite: lit(`${f}.velocite`),
    saturation: lit(`${f}.saturation`),
    // Ce que dit un filtre qui parle ; les autres ne la lisent pas.
    voyelle: lit(`${f}.${lire(v, `${f}.type`) === AOU ? 'bouche' : 'voyelle'}`),
    melange: lit(`${f}.melange`),
    part: 1,
    gain: 1,
  }));
  const parallele = lire(v, 'filtres.routage') !== 0;
  const [sub, bruit, fm, volume] = [lit('melange.sub'), lit('melange.bruit'), lit('melange.fm'), lit('ampli.volume')];
  const cycleSub = cycleDe({ 'osc1.onde': [3, 1, 2][lire(v, 'melange.sub_onde')] ?? 3 }, 'osc1');
  const sousOctave = lire(v, 'melange.sub_octave') !== 0 ? 0.25 : 0.5;
  const sorteDeBruit = lire(v, 'melange.bruit_sorte');
  const bandeDeBruit = new Etage();
  const hzDuBruit = lire(v, 'melange.bruit_frequence');
  bandeDeBruit.regler(hzDuBruit, 1 / 3, 0, Math.sqrt((16364.25 * 6) / (Math.PI * hzDuBruit)) / 3, 0);
  const rose = new Float64Array(3);

  const [ampli, envFiltre] = [source('env_ampli'), source('env_filtre')];
  const velocite = 1 - (lire(v, 'ampli.velocite') / 100) * (1 - n.velocite);
  const fin = n.tenue + Math.min(2, lire(v, 'env_ampli.relache') / 1000);
  const cases = new Float64Array(Math.ceil(fin / CASE_S) + 2);
  const peser = new Pesee();
  const x = new Float64Array(BLOC);
  const entree = new Float64Array(BLOC);
  let [phaseSub, gain, totalCote, totalBruit, total] = [0, 0, 0, 0, 0];

  for (let debut = 0; debut < fin * FE; debut += BLOC) {
    const t = debut / FE;
    for (const o of oscs) {
      o.pas = Math.min(0.45, (440 * 2 ** ((note + o.demiTons + o.fin(t) / 100 - 69) / 12)) / FE);
      o.g = o.actif ? (entre(o.niveau(t), 0, 100) / 100) * o.gain : 0;
      totalCote += o.g * o.g * o.cote;
      total += o.g * o.g;
    }
    const [gSub, gBruit] = [(avant * entre(sub(t), 0, 100)) / 100, (avant * entre(bruit(t), 0, 100)) / 100];
    if (ensemble !== null) totalCote += (gSub * gSub + gBruit * gBruit) * ensemble.cote;
    total += gSub * gSub + gBruit * gBruit;
    let [duBruit, enTout] = [gBruit * gBruit, gSub * gSub + gBruit * gBruit];
    for (const o of oscs) {
      enTout += o.g * o.g;
      if (o.bruit) duBruit += o.g * o.g;
    }
    totalBruit += duBruit;
    const partDeBruit = enTout > 0 ? duBruit / enTout : 0;
    const indice = entre(fm(t), 0, 100) / 50;
    for (const f of filtres) {
      const dt =
        f.env(t) * envFiltre(t) +
        (f.suivi(t) / 100) * (note - 60) +
        ((127 * n.velocite - 64) * f.velocite(t) * 1.27 * 0.75) / 256;
      const mene = f.ds ? f.coupure(t) : entre(f.coupure(t), 20, 20000);
      const hz = (f.formant ? 1 : mene) * 2 ** (dt / 12);
      f.f.regler(
        hz,
        f.reso(t) / 100,
        f.saturation(t) / 100,
        f.voyelle(t),
        partDeBruit > 0.3 ? Math.sqrt(duBruit) : 0,
        sorteDeBruit === 3,
      );
      f.part = f.melange(t) / 100;
      // Un bruit (celui de la DS excepté) monte plus haut que ce qu'on calcule ici : ce qu'un passe-haut en laisse s'arrête à 21 kHz, pas à 16.
      const bas = Math.min(hz, 12000);
      f.gain = f.haut && sorteDeBruit !== 3 ? 1 + partDeBruit * (Math.sqrt((21000 - bas) / (FE / 2 - bas)) - 1) : 1;
    }
    const cible = ampli(t + BLOC / FE) * (volume(t) / 100) * velocite;
    // Éteinte pour de bon : le reste de la note est du silence.
    if (t > n.tenue && cible < 1e-4) break;
    const pente = (cible - gain) / BLOC;
    let energie = 0;
    x.fill(0);
    if (mode === 0) {
      un.phase = ajouter(un, hasards, x);
      deux.phase = ajouter(deux, hasards, x);
    } else lier(un, deux, mode, indice, hasards, x);
    trois.phase = ajouter(trois, hasards, x);
    phaseSub = ajouter(
      { cycle: cycleSub, bruit: false, phase: phaseSub, pas: un.pas * sousOctave, g: gSub },
      hasards,
      x,
    );
    if (gBruit > 0) {
      for (let i = 0; i < BLOC; i++) {
        let w = hasards();
        if (sorteDeBruit === 1) w = rosir(rose, w);
        else if (sorteDeBruit === 2) w = bandeDeBruit.passer(w);
        x[i] = at(x, i) + w * gBruit;
      }
    }
    if (parallele && filtres.length > 0) {
      entree.set(x);
      x.fill(0);
      for (const f of filtres)
        for (let i = 0; i < BLOC; i++) x[i] = at(x, i) + f.part * f.gain * f.f.passer(at(entree, i));
    } else {
      filtres.forEach(({ f, part, gain: rendu }, rang) => {
        const g = rang === 0 ? apres : 1;
        for (let i = 0; i < BLOC; i++) {
          const y = at(x, i);
          x[i] = g * (y + part * (rendu * f.passer(y) - y));
        }
      });
    }
    for (let i = 0; i < BLOC; i++) {
      gain += pente;
      const y = peser.passer(at(x, i) * gain);
      energie += y * y;
    }
    const ou = Math.floor(t / CASE_S);
    cases[ou] = at(cases, ou) + (2 * energie) / (CASE_S * FE);
  }
  const part = (x: number): number => (total > 0 ? x / total : 0);
  return { cases, cote: part(totalCote), bruit: part(totalBruit) };
}

/** Les cinq notes qu'on joue, et où elles vont dans la phrase. L'accord : sa fondamentale et sa quinte, qui tombent
 * ailleurs dans un filtre à pics étroits ; sa tierce, entre les deux, vaut leur moyenne. */
const NOTES: readonly NoteJouee[] = [
  { ecart: 0, velocite: 90 / 127, tenue: 2.4, depuis: 0 },
  { ecart: 7, velocite: 100 / 127, tenue: 2.15, depuis: 0.25 },
  { ecart: 0, velocite: 110 / 127, tenue: 0.9, depuis: 3 },
  { ecart: 12, velocite: 100 / 127, tenue: 0.45, depuis: 4.5 },
  { ecart: 10, velocite: 70 / 127, tenue: 0.2, depuis: 5 },
];
const PHRASE: readonly (readonly [notes: readonly number[], debut: number, tenue: number])[] = [
  [[0], 0, 2.4],
  [[0, 1], 0.125, 2.275],
  [[1], 0.25, 2.15],
  [[2], 3, 0.9],
  [[3], 4, 0.45],
  [[3], 4.5, 0.45],
  [[4], 5, 0.2],
  [[4], 5.25, 0.2],
  [[2], 5.5, 0.5],
];

/** Ce que vaut, en puissance, le son traité de ces effets à côté du son direct que leur part remplace : une réverbe
 * s'étale (et rend moins d'un son qui s'éteint), un écho s'efface sous le son qui joue, un phaser creuse le
 * sien, un hachoir en coupe les deux tiers. Réglé sur les sons d'usine. */
const RENDU: Readonly<Record<string, number>> = {
  reverbe: 0.7,
  echo: 0.3,
  chorus: 1,
  flanger: 1,
  phaser: 0.1,
  grains: 0.35,
  anneau: 0.5,
  hachoir: 0.35,
  rotatif: 1,
  vibrato: 1,
};

/** Ce que l'Exciteur à 100 % retranche d'un bruit, en part de lui-même. */
const CREUX_DU_BRUIT = 1.5;
/** Ce que le premier filtre laisse d'un bruit là où l'Exciteur le creuse, en part de ce qu'il en laisse : bien au-dessus
 * de sa fréquence. Près d'elle, ses deux coupe-bas tournent la phase, et rien ne se retranche. */
function partCreusee(s: FichierSon, frequence: number): number {
  const hz = Math.min(21000, 1.7 * frequence);
  const v = s.son.reglages;
  const type = lire(v, 'filtre1.actif') === 0 ? -1 : lire(v, 'filtre1.type');
  const coupure = lire(v, 'filtre1.coupure');
  if (type === -1) return 1 - hz / 21000;
  if (type === 2 || type === 9) return Math.min(1, (21000 - hz) / (21000 - Math.min(coupure, 20000)));
  return type === 3 || type === 8 ? Number(coupure > hz) : Math.max(0, 1 - hz / coupure);
}

/** Ce que la chaîne d'effets fait au niveau, en dB, pour ce qu'on sait en dire : la largeur, et la part de ceux qui
 * ajoutent un son décorrélé (RENDU). Leurs réglages au repos des macros. */
function gainDesEffets(s: FichierSon, jouee: Jouee): number {
  const fils = s.son.fils.filter((f): f is Fil => f !== null);
  const source = sourcesDe(s, { ecart: 0, velocite: 0.8, tenue: 1, depuis: 0 });
  let db = 0;
  let { cote } = jouee;
  s.effets.forEach((e, rang) => {
    if (!agit(e)) return;
    const l = (id: IdReglage): number => {
      const r = reglage(id);
      const siens = fils.filter((f) => {
        const c = lireCible(f.cible);
        return c.id === id && c.rang === rang && !DEUX_SIGNES.test(f.source);
      });
      const base = valeurParmi(e.reglages, r);
      return siens.length === 0 ? base : borner(r, mener(r, base, apport(r, base, siens, source)(0.5)));
    };
    if (e.sorte === 'largeur') {
      // Sa part traitée s'ajoute au son d'entrée : le milieu et son propre côté en phase, le côté fabriqué en plus.
      const m = l('largeur.melange') / 100;
      const sortie = m * 10 ** (l('largeur.sortie') / 20);
      const largeur = (sortie * l('largeur.largeur')) / 100;
      const milieu = (1 - m + sortie) ** 2 * (1 - cote);
      const fabrique = (largeur * Math.min(1, l('largeur.decalage'))) ** 2 * (1 - cote);
      const cotes = (1 - m + largeur) ** 2 * cote + fabrique;
      db += 10 * Math.log10(milieu + cotes);
      cote = cotes / (milieu + cotes);
    } else if (e.sorte === 'exciteur') {
      // Ses harmoniques impaires (4u³ − 3u) retranchent le son lui-même tant qu'il est loin de sa crête, et un bruit y
      // est presque toujours : ses aigus baissent au lieu de monter.
      if (l('exciteur.harmoniques') === 0) return;
      const garde = 1 - (l('exciteur.melange') / 100) * CREUX_DU_BRUIT * (l('exciteur.quantite') / 100);
      const aigus = jouee.bruit * partCreusee(s, l('exciteur.frequence'));
      db += 10 * Math.log10(1 - aigus + aigus * garde * garde);
    } else if (e.sorte === 'resonateur') {
      // Accordé sur la note (« suivi »), il résonne avec elle ; d'un bruit, il ne garde que quelques raies.
      const m = l('resonateur.melange') / 100;
      const rendu = 0.05 + (l('resonateur.suivi') !== 0 ? 20 : 1) * (1 - jouee.bruit) ** 2;
      db += 10 * Math.log10((1 - m) ** 2 + rendu * m * m);
    } else if (Object.hasOwn(RENDU, e.sorte)) {
      // hasOwn : la sorte vient d'un fichier, et tout objet a déjà un « constructor ».
      const m = l(`${e.sorte}.melange` as IdReglage) / 100;
      const tenu = lire(s.son.reglages, 'env_ampli.maintien') / 100;
      const reste =
        e.sorte === 'echo' ? (1 - l('echo.efface') / 125) ** 2 : e.sorte === 'reverbe' ? 0.3 + 0.7 * tenu : 1;
      db += 10 * Math.log10((1 - m) ** 2 + (RENDU[e.sorte] ?? 0) * reste * m * m);
    }
  });
  return db;
}

/** Le silence : le bas de l'échelle, comme « --intensites ». */
export const SILENCE = -200;

/**
 * L'intensité d'un instrument, à peu près celle que mesurerait le moteur, en LUFS. À comparer à celle d'un son proche,
 * jamais à prendre pour une mesure. Un kit n'est pas prévu : null.
 */
export function intensitePrevue(s: FichierSon): number | null {
  if (s.futs !== null) return null;
  const jouees = NOTES.map((n) => jouer(s, n));
  // Une piste à une seule voix : une note coupe la précédente.
  const seule = lire(s.son.reglages, 'melange.jeu') !== 0;
  const energie = new Float64Array(Math.ceil(8 / CASE_S));
  PHRASE.forEach(([notes, debut, tenue], rang) => {
    const suivante = seule ? (PHRASE[rang + 1]?.[1] ?? 8) : 8;
    const ici = Math.round(debut / CASE_S);
    for (const n of notes) {
      const cases = jouees[n]?.cases ?? [];
      // Une note plus courte que celle qu'on a jouée saute à sa relâche.
      const saut = Math.round(((NOTES[n]?.tenue ?? 0) - tenue) / CASE_S);
      for (let k = 0; k + ici < Math.min(energie.length, suivante / CASE_S); k++) {
        energie[ici + k] = at(energie, ici + k) + at(cases, k < tenue / CASE_S ? k : k + saut) / notes.length;
      }
    }
  });
  // Des blocs de 0,4 s, un par dixième ; ceux à plus de 10 LU sous la moyenne ne comptent pas.
  const blocs: number[] = [];
  for (let i = 0; i + 16 <= energie.length; i += 4) {
    let somme = 0;
    for (let k = 0; k < 16; k++) somme += at(energie, i + k);
    blocs.push(somme / 16);
  }
  const lufs = (e: number): number => (e > 0 ? -0.691 + 10 * Math.log10(e) : SILENCE);
  const moyenne = (l: readonly number[]): number => (l.length === 0 ? 0 : l.reduce((a, b) => a + b, 0) / l.length);
  const audibles = blocs.filter((e) => lufs(e) > -70);
  const seuil = moyenne(audibles) / 10;
  const niveau = lufs(moyenne(audibles.filter((e) => e > seuil)));
  return niveau <= SILENCE ? SILENCE : niveau + (jouees[0] === undefined ? 0 : gainDesEffets(s, jouees[0]));
}

// ---- Remettre un son à son niveau.

const VOLUME = reglage('ampli.volume');
const SORTIE = reglage('largeur.sortie');
/** Le réglage qui porte le niveau d'un fût : celui de la console, s'il se rejoue tel quel sans prendre de couleur. */
const volumeDuFut = (f: Reglages): Reglage =>
  reglage(telQuel(f) && lire(f, 'fut.ds_couleur') === 0 ? 'fut.ds_volume' : 'fut_couleur.volume');

/** Ces réglages, le volume de l'ampli multiplié ; et les fils qui le mènent (un trémolo), d'autant. */
function multiplierLeVolume(s: FichierSon, fois: number): FichierSon {
  const reglages: Pose = { ...s.son.reglages };
  poser(reglages, VOLUME, valeurParmi(reglages, VOLUME) * fois);
  const quantite = reglage('fil.quantite');
  const fils = s.son.fils.map((f) => {
    if (f?.cible !== VOLUME.id) return f;
    const v: Pose = { ...f.reglages };
    poser(v, quantite, valeurParmi(v, quantite) * fois);
    // Ses bornes sont des places sur la course du volume : elles montent avec lui.
    for (const borne of [reglage('fil.minimum'), reglage('fil.maximum')]) {
      if (typeof v[borne.id] === 'number') poser(v, borne, valeurParmi(v, borne) * fois);
    }
    return { ...f, reglages: v };
  });
  return { ...s, son: { ...s.son, reglages, fils } };
}

interface Monte {
  readonly son: FichierSon;
  readonly manque: number;
}
/** En dB : moins ne s'entend pas, et ne vaut pas de toucher au son. */
const SENSIBLE = 0.05;
const manqueDe = (db: number): number => (Math.abs(db) < SENSIBLE ? 0 : db);

function parLeVolume(s: FichierSon, db: number): Monte {
  const volume = valeurParmi(s.son.reglages, VOLUME);
  if (volume <= 0) return { son: s, manque: db };
  const fois = Math.min(100 / volume, 10 ** (db / 20));
  return { son: multiplierLeVolume(s, fois), manque: manqueDe(db - 20 * Math.log10(fois)) };
}

/** À la sortie de la dernière Largeur, compte tenu de ce qu'elle laisse passer sans le traiter. */
function parLaLargeur(s: FichierSon, db: number): Monte {
  const ou = s.effets.findLastIndex((e) => agit(e) && e.sorte === 'largeur');
  const e = s.effets[ou];
  const m = e ? lire(e.reglages, 'largeur.melange') / 100 : 0;
  if (!e || m === 0) return { son: s, manque: db };
  const gain = (sortie: number): number => 1 - m + m * 10 ** (sortie / 20);
  const avant = valeurParmi(e.reglages, SORTIE);
  const voulu = (gain(avant) * 10 ** (db / 20) - (1 - m)) / m;
  const v: Pose = { ...e.reglages };
  poser(v, SORTIE, m === 1 ? avant + db : voulu > 0 ? 20 * Math.log10(voulu) : SORTIE.min);
  const donne = 20 * Math.log10(gain(valeurParmi(v, SORTIE)) / gain(avant));
  const effets = s.effets.map((x, i) => (i === ou ? { ...e, reglages: v } : x));
  return { son: { ...s, effets }, manque: manqueDe(db - donne) };
}

/**
 * Le son, monté de tant de dB (baissé, si c'est négatif), là où la sonothèque règle le niveau d'un son
 * (mac/sons/LISEZMOI.md) : à la sortie de sa Largeur s'il en a une qui prend tout le son, sinon au volume de son
 * ampli (puis à cette sortie, s'il bute) ; un kit, au volume de ses fûts. « manque » : ce que la course de ces réglages n'a pas pu donner, en dB.
 *
 * C'est aussi de quoi ramener un son dont le moteur a mesuré l'intensité : monterDe(son, −23 − mesure).
 */
export function monterDe(s: FichierSon, db: number): Monte {
  if (Math.abs(db) < SENSIBLE) return { son: s, manque: 0 };
  if (s.futs !== null) {
    // Le volume d'un fût va au carré. Tous montent d'autant, et s'arrêtent ensemble quand l'un est au bout de sa course :
    // l'équilibre du kit ne change pas.
    const plein = Math.max(...s.futs.map((f) => valeurParmi(f, volumeDuFut(f)) / volumeDuFut(f).max));
    const fois = Math.min(10 ** (db / 40), plein > 0 ? 1 / plein : 1);
    const futs = s.futs.map((f) => {
      const v: Pose = { ...f };
      poser(v, volumeDuFut(f), valeurParmi(f, volumeDuFut(f)) * fois);
      return v;
    });
    return { son: { ...s, futs }, manque: manqueDe(db - 40 * Math.log10(fois)) };
  }
  const pleine = s.effets.some((e) => agit(e) && e.sorte === 'largeur' && lire(e.reglages, 'largeur.melange') === 100);
  // Une Largeur qui ne prend qu'une part du son ne vient qu'en second : quand le volume est au bout de sa course.
  const [premier, second] = pleine ? [parLaLargeur, parLeVolume] : [parLeVolume, parLaLargeur];
  const un = premier(s, db);
  return un.manque === 0 ? un : second(un.son, un.manque);
}
