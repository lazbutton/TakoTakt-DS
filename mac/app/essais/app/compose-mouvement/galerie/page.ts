// La page d'essai des mouvements : à gauche la maquette, que l'essai y charge telle quelle ; à droite les nôtres, aux mêmes
// places, à la même heure. L'heure est à l'essai : rien ne bouge qu'il ne l'ait dit.
import { Toile } from '../../../../src/interface/bras/toile';
import {
  ambre,
  bras,
  contour,
  corde,
  courant,
  ouvrir,
  pincer,
  trace,
  tracer,
  type NoteQuiCourt,
} from '../../../../src/interface/bureau/mouvement';
import { mouvements } from '../../../../src/interface/bureau/mouvement/registre';
import type { Contexte } from '../../../../src/interface/bureau/page';
import { BLANC, couleurDuBras, ETEINT, FOND, pave, trait } from '../../../../src/interface/bureau/traits';

/** Points de la maquette par unité, à 1440 × 900. */
const S = 1.5;
const u = (x: number): number => x / S;
const canvas = document.querySelector<HTMLCanvasElement>('#nous');
if (canvas === null) throw new Error('pas de toile');
const E = new Toile(canvas);
E.regler(1440, 900, { x: 0, y: 0, s: S }, 1);

const vraie = performance.now.bind(performance);
let heure = 100;
performance.now = () => heure * 1000;

const X = (joue = true): Contexte =>
  ({ E, joue, pas: 0, age: (cle: string, duree: number) => mouvements.age(cle, duree) }) as unknown as Contexte;

/** Ce que la maquette dit de son morceau : ses colonnes, ses notes. */
interface Morceau {
  readonly bras: number;
  readonly sections: readonly (readonly [x: number, l: number])[];
  readonly notes: readonly { readonly p: number; readonly l: number; readonly y: number }[];
}
const essai = {
  /** Il est cette heure-là. */
  a(t: number): void {
    heure = t;
  },
  noircir: () => E.noircir(),
  /** Tout part d'un coup, comme dans la maquette : les fils des bras, les noms, les notes de la section. */
  partir(m: Morceau): void {
    for (let i = 0; i < m.bras; i++) pincer(`rang ${i}`, 0.9);
    m.sections.forEach((_, k) => pincer(`section ${k}`, 1.4));
    tracer('notes', 32);
    ouvrir('panneau');
  },
  tout(m: Morceau, niveaux: readonly number[], notes: readonly NoteQuiCourt[], attend: number): void {
    E.noircir();
    const x = X();
    for (let i = 0; i < m.bras; i++) {
      const y = 172 + i * 36;
      const teinte = couleurDuBras(i + 1);
      const la = i === 1;
      bras(x, { x: u(54), y: u(114) }, { x: u(97), y: u(y - 5) }, { niveau: niveaux[i] ?? 0, long: 1, rang: i, combien: m.bras, la, teinte }); // prettier-ignore
      corde(x, `rang ${i}`, u(94), u(1084), u(y + 18), la ? 7 : ETEINT, { teinte: la ? teinte : null, gras: 0.45 });
    }
    m.sections.forEach(([a, l], k) => {
      if (k === attend) ambre(x, u(a), u(a + l - 12), u(121));
      else corde(x, `section ${k}`, u(a), u(a + l - 12), u(121), k === 1 ? BLANC : FOND);
    });
    for (const { p, l, y } of m.notes) {
      const part = trace(x, 'notes', p);
      if (part > 0.02) trait(E, pave(u(96 + p * 31.25 + 1.5), u(y - 7.5), u(Math.max(14, l * 31.25 - 3) * part), u(15), u(7)), BLANC, { gras: 0.6, teinte: couleurDuBras(2) }); // prettier-ignore
    }
    const fil = [[1086, 415], [1122, 415], [1122, 828], [1140, 828]].map(([a = 0, b = 0]) => ({ x: u(a), y: u(b) })); // prettier-ignore
    courant(x, fil, notes, couleurDuBras(2));
    contour(x, 'panneau', u(400), u(428), u(346), u(118));
    E.rendre();
  },
  /** Une corde seule, aux places de la maquette. */
  corde(l: number): void {
    E.noircir();
    corde(X(), 'seule', u(30), u(30 + l), u(90), BLANC);
    E.rendre();
  },
  pincer: () => pincer('seule'),
  ambre(joue: boolean): void {
    E.noircir();
    ambre(X(joue), u(30), u(430), u(90));
    E.rendre();
  },
  /** Le milieu, pesé par sa clarté, de ce qui est peint dans cette boîte d'une toile ; en pixels, de haut en bas ou de
   * gauche à droite. */
  milieu(ou: 'ecran' | 'nous', x: number, y: number, l: number, h: number, sens: 'x' | 'y'): number {
    const c = document.querySelector<HTMLCanvasElement>(`#${ou}`)?.getContext('2d');
    const d = c?.getImageData(x, y, l, h).data ?? new Uint8ClampedArray();
    let [somme, poids] = [0, 0];
    for (let i = 0; i < d.length / 4; i++) {
      const v = (d[4 * i] ?? 0) + (d[4 * i + 1] ?? 0) + (d[4 * i + 2] ?? 0);
      somme += v * (sens === 'x' ? i % l : Math.floor(i / l));
      poids += v;
    }
    return somme / poids;
  },
  /** Ce que coûtent dix cordes et trois courants à la fois, en ms par image : le calcul, puis avec le dessin fini. */
  cout(l: number, h: number, d: number): { calcul: number; peint: number } {
    const toile = document.createElement('canvas');
    const T = new Toile(toile);
    const s = Math.min(l / 960, h / 588);
    T.regler(l, h, { x: 0, y: 0, s }, d);
    const x = { ...X(), E: T } as Contexte;
    for (let i = 0; i < 10; i++) pincer(`cout ${i}`);
    const fil = [[700, 20], [740, 20], [740, 500], [760, 500]].map(([a = 0, b = 0]) => ({ x: a, y: b })); // prettier-ignore
    const notes = [0.05, 0.2, 0.35].map((age) => ({ age, de: 100, force: 1 }));
    const unTour = (): void => {
      for (let i = 0; i < 10; i++) corde(x, `cout ${i}`, 40, 640, 40 + 20 * i, BLANC);
      for (const n of notes) courant(x, fil, [n], couleurDuBras(3));
      T.rendre();
    };
    const serie = (fin: () => void): number => {
      const TOURS = 100;
      const de = vraie();
      for (let i = 0; i < TOURS; i++) {
        heure += 0.0001;
        unTour();
      }
      fin();
      return (vraie() - de) / TOURS;
    };
    const lire = (): void => void T.c.getImageData(0, 0, 1, 1);
    for (let i = 0; i < 3; i++) serie(lire);
    const mieux = (fin: () => void): number => Math.min(...Array.from({ length: 7 }, () => serie(fin)));
    return { calcul: mieux(() => undefined), peint: mieux(lire) };
  },
};
export type Essai = typeof essai;
Object.assign(window, { essai });
document.documentElement.dataset.prete = 'oui';
