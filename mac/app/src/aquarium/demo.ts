// Un morceau et des gestes pour rien : la page sans Atelier (outils/aquarium.mjs --demo), pour voir l'écran tel qu'il
// sera, sur l'iPad ou ailleurs. Elle dit les mêmes nouvelles que lui.
import type { Nature, Sujet } from '../interface/pupitre/dessin';
import { MODES, VUES, PIEUVRE } from '../interface/pupitre/ecrans/pages.js';
import { ECRANS } from '../interface/pupitre/ecrans/tous.js';
import {
  CLES,
  secondes,
  TEMPO,
  type Coup,
  type Lu,
  type MotifDessine,
  type SceneDessinee,
} from '../interface/pupitre/lecture';
import { D_OFFICE, placesDe, type Contenu, type EcranDe } from './disposition';
import type { Nouvelle } from './nouvelle';

const PAS = 16;
const VITESSE = 170;
/** Une piste : son nom, sa mesure (une force de 1 à 9 par pas), ses hauteurs l'une après l'autre, et sa durée. */
interface Motif {
  readonly nom: string;
  readonly son: string;
  readonly futs?: Readonly<Record<number, string>>;
  readonly pas?: string;
  readonly n?: readonly number[];
  readonly l?: number;
}
const PISTES: readonly Motif[] = [
  { nom: 'KICK', son: 'TEK', futs: { 0: '9...9...9...9...', 1: '....7.......7..4', 3: '..5...5...5...5.' } },
  { nom: 'PERC', son: 'TOMS', futs: { 4: '..6..6....6..5..', 5: '7......7......7.' } },
  { nom: 'BASS', son: 'SUB', pas: '..98..97..98..98', n: [40, 40, 43, 40, 45, 40, 42, 47] },
  { nom: 'ACID', son: '303', pas: '9.67.86.9.66.85.', n: [66, 78, 69, 66, 76, 72, 66, 74, 78, 70] },
  { nom: 'STAB', son: 'RAVE', pas: '...9..9....9..7.', n: [66, 70, 73, 68] },
  { nom: 'PAD', son: 'CHOIR', pas: '7...............', n: [72], l: 16 },
  { nom: 'LEAD', son: 'SAW', pas: '7.....8...6...5.', n: [69, 74, 78, 72], l: 3 },
  { nom: 'VOICE', son: 'VOX', pas: '........8.......', n: [73], l: 6 },
];
/** La piste de chaque rang : les accords, la basse, l'arpège, la mélodie, la batterie, puis les autres. */
const RANGS = [4, 2, 3, 6, 0, 5, 7, 1];
const SCENES: readonly (readonly [nom: string, mesures: number, energie: number, jouent: string])[] = [
  ['INTRO', 4, -10, '11......'],
  ['VERSE', 8, 0, '1111....'],
  ['BUILD', 8, 5, '.1.1.11.'],
  ['DROP', 16, 20, '11111.1.'],
  ['BREAK', 8, -25, '.....111'],
  ['RISE', 8, 5, '.1.1.11.'],
  ['PEAK', 16, 25, '11111111'],
  ['OUTRO', 8, -10, '11......'],
];
/** La phrase de l'ACID, telle que la montre la tablette, et les huit molettes de son son. */
const ACID = PISTES[3] ?? PISTES[0];
const NOTES = [...(ACID?.pas ?? '')].flatMap((c, k) => (c === '.' ? [] : [[k, Number(c) / 9] as const]));
const MOTIF: MotifDessine = {
  nom: ACID?.nom ?? '',
  kit: false,
  pas: PAS,
  d: 1,
  de: 0,
  vus: PAS,
  bas: 66,
  haut: 78,
  lignes: [],
  notes: NOTES.map(([k, f], i) => [k, ACID?.n?.[i % (ACID.n.length || 1)] ?? 66, 1, f] as const),
};
const HUIT: readonly (readonly [string, number])[] = [
  ['CUTOFF', 58],
  ['RESO', 72],
  ['DRIVE', 60],
  ['NOISE', 12],
  ['VIBRATO', 20],
  ['DECAY', 45],
  ['WIDTH', 35],
  ['SPACE', 50],
];
const CARTONS = [
  'carton-intro',
  'carton-verse',
  'carton-build',
  'carton-drop',
  'carton-break',
  'carton-rise',
  'carton-peak',
  'carton-outro',
];
const TOUT = SCENES.reduce((s, x) => s + x[1], 0);
/** Les gestes : un dessin, et la molette qu'on y tourne. */
const GESTES: readonly (readonly [string, number])[] = [
  ['iris', 0],
  ['mobile', 1],
  ['parapluie', 0],
  ['ricochets', 2],
  ['bateau', 0],
  ['cathedrale', 1],
  ['oiseaux', 0],
  ['phare', 1],
  ['montagnes', 1],
  ['ampoule', 0],
  ['spirographe', 1],
  ['ruban', 0],
];

const coups = (s: string, mesure: number, n: (i: number) => number, l = 1): Coup[] => {
  let i = 0;
  return [...s].reduce<Coup[]>(
    (r, c, p) => (c === '.' ? r : [...r, { a: mesure * PAS + p, n: n(i++), l, f: Number(c) / 9 }]),
    [],
  );
};

export class Demo {
  private de = 0;
  private lu = '';
  /** On a touché : un dessin de la liste, et jusqu'à quand. */
  private choix = -1;
  private jusqua = -1;
  private readonly liste = [
    ...(PIEUVRE['vues'] ?? []),
    ...VUES,
    ...MODES.reduce<string[]>((l, m) => l.concat(m.pages.map((p) => p.f)), []),
    ...(PIEUVRE['joue'] ?? []),
    ...(PIEUVRE['veilles'] ?? []),
  ].filter((e, i, l) => ECRANS[e] !== undefined && l.indexOf(e) === i);

  /** Le dessin d'après, un moment. */
  suivante(n: number): void {
    this.choix = (this.choix + 1) % this.liste.length;
    this.jusqua = n + 8;
  }

  nouvelle(n: number): Nouvelle {
    if (this.de === 0) this.de = n;
    const pas = ((n - this.de) * VITESSE) / 15;
    const mesure = Math.floor(pas / PAS);
    let [rang, avant] = [0, 0];
    const ici = (pas / PAS) % TOUT;
    while (rang < SCENES.length - 1 && ici >= avant + (SCENES[rang]?.[1] ?? 0)) avant += SCENES[rang++]?.[1] ?? 0;
    const [, mesures, , jouent] = SCENES[rang] ?? ['', 1, 0, ''];
    const faites = ici - avant;
    const entendues = PISTES.map((_, i) => (jouent[i] === '1' ? 1 : 0));
    const cle = `${mesure} ${rang}`;
    const lu = cle === this.lu ? undefined : this.lire(mesure, rang);
    this.lu = cle;
    const p = pas % PAS;
    const niveaux = PISTES.map((x, i) => {
      if (entendues[i] === 0) return 0;
      const l = x.futs === undefined ? [x.pas ?? ''] : Object.values(x.futs);
      const age = Math.min(
        ...l.map((s) => [...s].reduce((r, c, k) => (c === '.' ? r : Math.min(r, (p - k + PAS) % PAS)), 99)),
      );
      return 0.85 * Math.exp((-age * 0.3) / (x.l ?? 1));
    });
    const sujet = this.sujet(n, pas, rang, faites, mesures, entendues);
    // On écrit pendant les calmes, on joue pendant les forts : l'écran change avec.
    const de: EcranDe = (SCENES[rang]?.[2] ?? 0) > 0 ? 'live' : 'compo';
    const { forme, cases } = D_OFFICE[de];
    return {
      h: n,
      pas,
      tempo: VITESSE,
      joue: true,
      niveaux,
      sujet,
      forme,
      cases: cases
        .slice(0, placesDe(forme).length)
        .map((c) => this.contenu(c, n, pas, rang, faites, mesures, entendues)),
      motif: MOTIF,
      ...(lu === undefined ? {} : { lu }),
    };
  }

  private lire(mesure: number, scene: number): Lu {
    return {
      tempo: VITESSE,
      rangs: RANGS,
      places: PISTES.map((_, i) => i),
      noms: PISTES.map((x) => x.nom),
      pistes: RANGS.map((t, r) => ({
        nom: CLES[r] ?? '',
        son: PISTES[t]?.son ?? '',
        kit: PISTES[t]?.futs !== undefined,
      })),
      parties: RANGS.map((t) => {
        const x = PISTES[t];
        const l = [mesure - 1, mesure, mesure + 1];
        const tout = (f: (m: number) => Coup[]): Coup[] => l.reduce<Coup[]>((s, m) => s.concat(f(m)), []);
        const { futs, n = [60] } = x ?? {};
        return {
          notes: futs === undefined ? tout((m) => coups(x?.pas ?? '', m, (i) => n[i % n.length] ?? 60, x?.l)) : [],
          futs:
            futs === undefined
              ? []
              : Array.from({ length: 8 }, (_, f) => tout((m) => coups(futs[f] ?? '', m, () => f))),
        };
      }),
      scenes: SCENES.map(([nom, mesures, energie, jouent]): SceneDessinee => ({
        nom,
        mesures,
        energie,
        jouent: RANGS.map((t) => (jouent[t] === '1' ? 1 : 0)),
      })),
      futs: Array.from({ length: 8 }, () => SCENES[scene]?.[3][0] === '1'),
    };
  }

  /** Un dessin, avec ce que sa fiche en dit et ce qu'on y ajoute, au temps du morceau. */
  private poser(ecran: string, nature: Nature, pas: number, etat: object, plus: Partial<Sujet> = {}): Sujet {
    const repos = ECRANS[ecran]?.FICHE.repos ?? { v: [0, 0, 0, 0] };
    const tout = { ...repos, actif: -1, ...etat };
    return { cle: ecran, ecran, nature, t: secondes(pas), v: VITESSE / TEMPO, tranche: 3, etat: tout, ...plus };
  }
  private vue(ecran: string, pas: number, rang: number, entendues: readonly number[]): Sujet {
    const jouent = RANGS.map((x) => entendues[x] ?? 0);
    return this.poser(ecran, 'vue', pas, { nb: 8, jouent, energie: 0.6, scenes: [SCENES[rang]?.[0] ?? ''] });
  }
  /** Ce qui passe en grand : le carton de la scène, une vue, un réglage qu'on touche, une autre vue. */
  private sujet(
    n: number,
    pas: number,
    rang: number,
    faites: number,
    mesures: number,
    entendues: readonly number[],
  ): Sujet {
    const scene = SCENES[rang]?.[0] ?? '';
    if (n < this.jusqua) return this.vue(this.liste[this.choix] ?? 'vue-danse', pas, rang, entendues);
    if (faites < 1.7)
      return this.poser(CARTONS[rang] ?? 'carton-drop', 'scene', pas, { nom: scene }, { t: secondes(faites * PAS) });
    const reste = Math.ceil(mesures - faites);
    if ((scene === 'BUILD' || scene === 'RISE') && reste <= 4)
      return this.poser('carton-compte', 'compte', pas, { reste }, { t: secondes(pas % PAS) });
    const tour = Math.floor(pas / PAS / TOUT) * SCENES.length + rang;
    if (faites > 4 && faites < 6.8) {
      const [ecran, i] = GESTES[tour % GESTES.length] ?? ['iris', 0];
      const f = ECRANS[ecran]?.FICHE;
      const m = f?.molettes[i];
      const [de, a] = [m?.de ?? 0, m?.choix === undefined ? (m?.a ?? 100) : m.choix.length - 1];
      const x = de + (a - de) * (0.5 + 0.42 * Math.sin((faites - 4) * 2.4));
      const v = [...(f?.repos.v ?? [0, 0, 0, 0])];
      v[i] = Number.isInteger(de) && Number.isInteger(a) ? Math.round(x) : x;
      return this.poser(ecran, 'geste', pas, { v, actif: faites < 6.2 ? i : -1 }, { cle: `${ecran} ${tour}` });
    }
    const k = 2 * tour + (faites < 5 ? 0 : 1);
    const l = k % 2 === 0 ? (PIEUVRE['vues'] ?? VUES) : VUES;
    return this.vue(l[Math.floor(k / 2) % l.length] ?? 'vue-danse', pas, rang, entendues);
  }
  /** Ce que montre une case ; null : ce qui passe. */
  private contenu(
    c: Contenu,
    n: number,
    pas: number,
    rang: number,
    faites: number,
    mesures: number,
    entendues: readonly number[],
  ): Sujet | null {
    const poser = (ecran: string, etat: object): Sujet => this.poser(ecran, 'vue', pas, etat);
    switch (c) {
      case 'suit':
        return null;
      case 'joue':
        return poser('tablette-joue', {
          noms: PISTES.map((x) => x.nom),
          coupees: entendues.map((e) => 1 - e),
          choisie: 3,
        });
      case 'chemin': {
        const suit = rang + 1 < SCENES.length ? rang + 1 : -1;
        return poser('tablette-chemin', {
          ici: rang,
          avance: faites / mesures,
          reste: Math.ceil(mesures - faites),
          suit,
        });
      }
      case 'notes':
        return poser('tablette-notes', { pose: -1, age: 99 });
      case 'son': {
        const tenue = n % 6 < 3 ? Math.floor(n / 6) % 8 : -1;
        const huit = HUIT.map(([, v], i) => Math.round(v + (i === tenue ? 26 * Math.sin((n % 3) * 2.1) : 0)));
        const quoi = HUIT[tenue]?.[0] ?? '';
        const place = 3;
        return poser('tablette-son', {
          nom: '303',
          noms: HUIT.map(([x]) => x),
          huit,
          tenue,
          quoi,
          combien: `${huit[tenue] ?? ''}`,
          place,
        });
      }
      case 'accords': {
        const k = Math.floor(pas / 16) % 4;
        return poser('tablette-accords', { ici: k, avance: (pas % 16) / 16 });
      }
      case 'effets':
        return poser('mobile', { scene: SCENES[rang]?.[0] ?? '', reste: Math.ceil(mesures - faites) });
      case 'paysage':
        return this.vue('ville', pas, rang, entendues);
    }
  }
}
