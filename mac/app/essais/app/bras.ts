// L'iPhone debout devant le vrai moteur, sans Electron entre la page et lui (S501) : « ouvrirLesBras » ouvre la page que
// montre la coque d'un iPhone, à la taille d'un iPhone tenu debout, marges sûres comprises, et lui donne de vrais
// doigts. C'est l'aide des essais de toutes les fiches de interface/bras/ : essais/app/bras-<nom>.test.ts.
//
//   const b = await ouvrirLesBras('socle', IPHONES.pro);
//   await b.toucher('onglet sound');              une cible, par son nom (celui que lui donne sa page)
//   await b.tenir('bras 2');                      le doigt y reste plus de 330 ms
//   await b.glisser('ligne 1', 60);               tirée de soixante points vers la droite
//   await b.valeur({ tranche: 1, rang: 0, id: 'filtre1.coupure' });
//   expect(await b.hors()).toEqual([]);           aucune cible hors de l'écran
//   expect(await b.petites()).toEqual([]);        aucune sous 44 points
//
// afterEach(toutFermerLesCoques), et « node outils/construire.mjs » avant : une page pas reconstruite essaie l'ancienne.
import { ecrireProjet, type Adresse, type Projet } from '../../src/modele';
import { ouvrirCoque, PAGE_DE_L_ETABLI, type CoqueDEssai } from './coque-essai';
import { laDemoReprise, s } from './parcours';

export { toutFermerLesCoques } from './coque-essai';

export interface IPhone {
  readonly l: number;
  readonly h: number;
  readonly haut: number;
  readonly bas: number;
}
/** Les trois tailles de la fiche, et ce que chacun garde en haut et en bas. */
export const IPHONES = {
  pro: { l: 393, h: 852, haut: 59, bas: 34 },
  petit: { l: 375, h: 667, haut: 20, bas: 0 },
  grand: { l: 430, h: 932, haut: 59, bas: 34 },
} as const satisfies Record<string, IPhone>;

export interface CibleVue {
  readonly nom: string;
  /** En points de la page. */
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
}
export interface OptionsDesBras {
  /** Le morceau ouvert ; sans rien : la démo, telle que l'app la reprend de la DS. */
  projet?: Projet;
  fichiers?: Readonly<Record<string, Uint8Array | string>>;
  /** Pixels par point : 3 sur un iPhone. */
  finesse?: number;
}
export interface BrasOuverts extends CoqueDEssai {
  cibles(): Promise<CibleVue[]>;
  /** Le milieu de cette cible ; attend qu'elle y soit. */
  ou(nom: string): Promise<CibleVue & { mx: number; my: number }>;
  toucher(nom: string): Promise<void>;
  tenir(nom: string, ms?: number): Promise<void>;
  glisser(nom: string, dx: number, dy?: number): Promise<void>;
  /** Pose, déplace, lève tous les doigts d'un coup : ceux qu'on ne nomme plus se lèvent. */
  doigts(type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', points: readonly Doigt[]): Promise<void>;
  valeur(adresse: Adresse): Promise<number>;
  /** Attend deux images : ce qu'on vient de faire se voit. */
  image(): Promise<void>;
  hors(): Promise<string[]>;
  petites(sauf?: RegExp): Promise<string[]>;
  tourner(couche: boolean): Promise<void>;
}
export type Doigt = readonly [x: number, y: number, id?: number];

export const ETAT = 'window.brasOuverts';

export async function ouvrirLesBras(
  nom: string,
  iphone: IPhone = IPHONES.pro,
  options: OptionsDesBras = {},
): Promise<BrasOuverts> {
  const c = await ouvrirCoque(nom, {
    fichiers: { 'Demo.atelier': ecrireProjet(options.projet ?? laDemoReprise()), ...options.fichiers },
    taille: [iphone.l, iphone.h],
    page: PAGE_DE_L_ETABLI,
    suite: '?calme&iphone',
  });
  const poserLaTaille = async (l: number, h: number, marges: object): Promise<void> => {
    await c.commande('Emulation.setDeviceMetricsOverride', {
      width: l,
      height: h,
      deviceScaleFactor: options.finesse ?? 2,
      mobile: false,
    });
    await c.commande('Emulation.setSafeAreaInsetsOverride', { insets: marges });
  };
  await poserLaTaille(iphone.l, iphone.h, { top: iphone.haut, bottom: iphone.bas });
  await c.commande('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await c.commande('Emulation.setFocusEmulationEnabled', { enabled: true });
  await c.attendre('les bras', `${ETAT}?.ecran.mesure.haut === ${iphone.haut} && ${ETAT}.ecran.images > 0`);
  await c.attendre('le moteur prêt', `document.documentElement.dataset.moteur === 'pret'`);

  const image = async (): Promise<void> =>
    void (await c.page(
      'new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => ok(true)))))',
    ));
  await image();
  const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
  const cibles = (): Promise<CibleVue[]> =>
    c.page(`(() => { const e = ${ETAT}.ecran, p = e.place;
      return e.cibles.map((q) => ({ nom: q.nom, x: (q.x + p.x0) * p.s, y: (q.y + p.y0) * p.s, l: q.l * p.s, h: q.h * p.s })); })()`);
  const ou = async (quoi: string): Promise<CibleVue & { mx: number; my: number }> => {
    for (let i = 0; i < 100; i++) {
      const q = (await cibles()).findLast((x) => x.nom === quoi);
      if (q !== undefined) return { ...q, mx: q.x + q.l / 2, my: q.y + q.h / 2 };
      await attendre(30);
    }
    throw new Error(`pas de cible « ${quoi} » : ${(await cibles()).map((x) => x.nom).join(', ')}`);
  };
  const doigts: BrasOuverts['doigts'] = async (type, points) =>
    void (await c.commande('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y, id = 1]) => ({ x, y, id })),
    }));

  return {
    ...c,
    cibles,
    ou,
    image,
    doigts,
    async toucher(quoi) {
      const q = await ou(quoi);
      await doigts('touchStart', [[q.mx, q.my]]);
      await doigts('touchEnd', []);
      await image();
    },
    async tenir(quoi, ms = 450) {
      const q = await ou(quoi);
      await doigts('touchStart', [[q.mx, q.my]]);
      await attendre(ms);
      await doigts('touchEnd', []);
      await image();
    },
    async glisser(quoi, dx, dy = 0) {
      const q = await ou(quoi);
      await doigts('touchStart', [[q.mx, q.my]]);
      for (let i = 1; i <= 8; i++) await doigts('touchMove', [[q.mx + (dx * i) / 8, q.my + (dy * i) / 8]]);
      await doigts('touchEnd', []);
      await image();
    },
    valeur: (adresse) => c.page<number>(`${ETAT}.atelier.valeur(${s(adresse)})`),
    async hors() {
      const [l, h] = [iphone.l, iphone.h];
      return (await cibles())
        .filter((q) => q.x < -0.5 || q.y < 0 || q.x + q.l > l + 0.5 || q.y + q.h > h - iphone.bas + 0.5)
        .map((q) => `${q.nom} : ${[q.x, q.y, q.x + q.l, q.y + q.h].map(Math.round).join(' ')}`);
    },
    async petites(sauf) {
      return (await cibles())
        .filter((q) => Math.min(q.l, q.h) < 43.5 && !(sauf?.test(q.nom) ?? false))
        .map((q) => `${q.nom} : ${q.l.toFixed(1)} × ${q.h.toFixed(1)}`);
    },
    async tourner(couche) {
      if (couche) await poserLaTaille(iphone.h, iphone.l, { left: iphone.haut, right: iphone.haut, bottom: 21 });
      else await poserLaTaille(iphone.l, iphone.h, { top: iphone.haut, bottom: iphone.bas });
      await image();
    },
  };
}
