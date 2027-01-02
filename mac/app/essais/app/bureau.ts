// La nouvelle fenêtre du Mac devant le vrai moteur, dans l'app entière (S601) : « ouvrirLeBureau » ouvre l'app sur un
// morceau, passe à la nouvelle fenêtre par le menu, et lui donne une vraie souris (Input.dispatchMouseEvent). C'est l'aide
// des essais de toutes les fiches de interface/bureau/ : essais/app/bureau-<nom>.test.ts.
//
//   const b = await ouvrirLeBureau('socle', TAILLES.portable);
//   … ouvrirLeBureau('carte', TAILLES.portable, { lieu: 'compose' });      ouverte sur ce lieu
//   await b.cliquer('ligne 2');                   une cible, par son nom (celui que lui donne sa zone)
//   await b.cliquer('ligne 2', { fois: 2 });      deux clics de suite ; { droit: true } : le bouton droit
//   await b.auMenu('fûts', 'MUTE OR UNMUTE THIS DRUM', { ou });   le bouton droit, puis cette ligne de son menu (bureau/aide/)
//   await b.tirer('ligne 1', 60, 0);              tirée de soixante points vers la droite ; { maj: true } : fin
//   await b.rouler('tempo', -100);                la molette, vers le haut
//   await b.frapper('Tab');                       une vraie touche (parcours.ts)
//   expect(await b.hors()).toEqual([]);           aucune cible hors de la fenêtre
//   expect(await b.petites()).toEqual([]);        aucune sous 24 points
//
// afterEach(toutFermer), et « node outils/construire.mjs » avant : une app pas reconstruite essaie l'ancienne.
import type { NomDeLieu } from '../../src/interface/bureau/etat.svelte';
import type { Adresse, Projet } from '../../src/modele';
import { laDemoReprise, partir, s, type Depart, type Parcours } from './parcours';

export { toutFermer } from './parcours';

/** Les quatre tailles du plan. */
export const TAILLES = {
  petite: [1180, 760],
  portable: [1440, 900],
  moyenne: [1920, 1080],
  grande: [2560, 1440],
} as const satisfies Record<string, readonly [number, number]>;

/** Sur le mot d'un réglage, en haut de sa case : un clic le choisit, deux le remettent. Au milieu est son nombre : un clic y
 * ouvre le champ où le taper (S807). */
export const SUR_LE_MOT = { ou: [0.5, 0.14] } as const;

/** Ce que la page dit d'elle, tant que la nouvelle fenêtre est là (bureau/Fenetre.svelte). */
export const ICI = 'window.bureauOuvert';

/** Dans la page : tout ce qui échappe, et tout ce qu'elle écrit en erreur. */
const TRAVERS = `(() => {
  window.travers = [];
  const dire = (x) => window.travers.push(String(x?.stack ?? x).slice(0, 400));
  addEventListener('error', (e) => dire(e.error ?? e.message));
  addEventListener('unhandledrejection', (e) => dire(e.reason));
  const erreur = console.error;
  console.error = (...x) => { dire(x.map((y) => y?.stack ?? String(y)).join(' ')); erreur(...x); };
})()`;

export interface CibleVue {
  readonly nom: string;
  /** En points de la page. */
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
}
interface OptionsDeSouris {
  readonly maj?: boolean;
  readonly alt?: boolean;
  /** Où, dans la cible, de 0 à 1 ; sans rien : son milieu. */
  readonly ou?: readonly [number, number];
}
export interface BureauOuvert extends Parcours {
  cibles(): Promise<CibleVue[]>;
  /** Le milieu de cette cible ; attend qu'elle y soit. */
  ou(nom: string): Promise<CibleVue & { mx: number; my: number }>;
  souris(type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', x: number, y: number, o?: object): Promise<void>;
  cliquer(nom: string, o?: OptionsDeSouris & { readonly droit?: boolean; readonly fois?: number }): Promise<void>;
  /** Le bouton droit, puis cette ligne du menu : ce que le bouton droit faisait seul avant lui. */
  auMenu(nom: string, mot: string, o?: OptionsDeSouris): Promise<void>;
  tirer(nom: string, dx: number, dy: number, o?: OptionsDeSouris): Promise<void>;
  rouler(nom: string, dy: number, o?: OptionsDeSouris): Promise<void>;
  valeur(adresse: Adresse): Promise<number>;
  /** Attend que ce qu'on vient de faire se voie. */
  image(): Promise<void>;
  hors(): Promise<string[]>;
  petites(sauf?: RegExp): Promise<string[]>;
  /** Donne cette taille à la fenêtre ; « finesse » : pixels par point. */
  aLaTaille(taille: readonly [number, number], finesse?: number): Promise<void>;
  /** « Réduire les animations » de macOS : demandé ou non, quoi que dise la machine ; null : ce qu'elle dit. */
  moinsDeMouvement(oui: boolean | null): Promise<void>;
  /** Ce que la page a dit de travers depuis qu'elle est ouverte : rien, si tout va bien. Relevé dans la page : le journal de
   * l'app, lui, n'entend pas ses erreurs. */
  plaintes(): Promise<string[]>;
}

export interface OptionsDuBureau extends Omit<Depart, 'projet'> {
  /** Le morceau ouvert ; sans rien : la démo, telle que l'app la reprend de la DS. */
  readonly projet?: Projet;
  readonly finesse?: number;
  /** Là où elle s'ouvre ; sans rien : où elle s'ouvre d'elle-même. */
  readonly lieu?: NomDeLieu;
}

export async function ouvrirLeBureau(
  nom: string,
  taille: readonly [number, number] = TAILLES.portable,
  { projet = laDemoReprise(), finesse = 1, lieu, ...depart }: OptionsDuBureau = {},
): Promise<BureauOuvert> {
  const p = await partir(nom, { ...depart, projet });
  const commande = (quoi: string, parametres: object): Promise<unknown> =>
    p.app.demander({ faire: 'commande', nom: quoi, parametres });
  await p.app.page(TRAVERS);
  await p.app.demander({ faire: 'menu', id: 'fenetre-neuve' });
  await p.attendre('la nouvelle fenêtre', `${ICI}?.ecran.images > 0`);

  const image = async (): Promise<void> =>
    void (await p.app.page(
      'new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => ok(true)))))',
    ));
  const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
  const cibles = (): Promise<CibleVue[]> =>
    p.app.page(`(() => { const e = ${ICI}.ecran, { s } = e.place;
      return e.cibles.map((q) => ({ nom: q.nom, x: q.x * s, y: q.y * s, l: q.l * s, h: q.h * s })); })()`);
  const ou: BureauOuvert['ou'] = async (quoi) => {
    for (let i = 0; i < 100; i++) {
      const q = (await cibles()).findLast((x) => x.nom === quoi);
      if (q !== undefined) return { ...q, mx: q.x + q.l / 2, my: q.y + q.h / 2 };
      await attendre(30);
    }
    throw new Error(`pas de cible « ${quoi} » : ${(await cibles()).map((x) => x.nom).join(', ')}`);
  };
  const modificateurs = ({ maj = false, alt = false }: OptionsDeSouris): number => (maj ? 8 : 0) + (alt ? 1 : 0);
  const souris: BureauOuvert['souris'] = async (type, x, y, o = {}) =>
    void (await commande('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...o }));
  const point = async (quoi: string, { ou: [u, v] = [0.5, 0.5] }: OptionsDeSouris): Promise<[number, number]> => {
    const q = await ou(quoi);
    return [q.x + q.l * u, q.y + q.h * v];
  };

  const b: BureauOuvert = {
    ...p,
    cibles,
    ou,
    image,
    souris,
    async cliquer(quoi, o = {}) {
      const [x, y] = await point(quoi, o);
      const plus = { modifiers: modificateurs(o), button: o.droit === true ? 'right' : 'left' };
      await souris('mouseMoved', x, y, { button: 'none' });
      for (let i = 0; i < (o.fois ?? 1); i++) {
        await souris('mousePressed', x, y, plus);
        await souris('mouseReleased', x, y, plus);
      }
      await image();
    },
    async auMenu(quoi, mot, o = {}) {
      await b.cliquer(quoi, { ...o, droit: true });
      await b.cliquer(`menu : ${mot}`);
    },
    async tirer(quoi, dx, dy, o = {}) {
      const [x, y] = await point(quoi, o);
      const plus = { modifiers: modificateurs(o) };
      await souris('mousePressed', x, y, plus);
      for (let i = 1; i <= 8; i++) await souris('mouseMoved', x + (dx * i) / 8, y + (dy * i) / 8, plus);
      await souris('mouseReleased', x + dx, y + dy, plus);
      await image();
    },
    async rouler(quoi, dy, o = {}) {
      const [x, y] = await point(quoi, o);
      await souris('mouseMoved', x, y, { button: 'none' });
      await commande('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy, modifiers: modificateurs(o) }); // prettier-ignore
      await image();
    },
    valeur: (adresse) => p.app.page(`${ICI}.atelier.valeur(${s(adresse)})`),
    hors: async () => {
      const [l, h] = await p.app.page<[number, number]>('[innerWidth, innerHeight]');
      return (await cibles())
        .filter((q) => q.x < -0.5 || q.y < -0.5 || q.x + q.l > l + 0.5 || q.y + q.h > h + 0.5)
        .map((q) => q.nom);
    },
    petites: async (sauf) =>
      (await cibles())
        .filter((q) => Math.min(q.l, q.h) < 23.95 && sauf?.test(q.nom) !== true)
        .map((q) => `${q.nom} ${q.l.toFixed(1)} × ${q.h.toFixed(1)}`),
    async aLaTaille([l, h], d = finesse) {
      // Celle d'une fois d'avant tiendrait la page à l'ancienne taille.
      await commande('Emulation.clearDeviceMetricsOverride', {});
      await p.taille(l, h);
      await commande('Emulation.setDeviceMetricsOverride', {
        width: l,
        height: h,
        deviceScaleFactor: d,
        mobile: false,
      });
      await p.attendre(`${l} × ${h}`, `${ICI}.ecran.mesure.l === ${l} && ${ICI}.ecran.mesure.h === ${h} && devicePixelRatio === ${d}`); // prettier-ignore
      await image();
    },
    async moinsDeMouvement(oui) {
      const value = oui === null ? '' : oui ? 'reduce' : 'no-preference';
      await commande('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });
    },
    plaintes: () => p.app.page('window.travers'),
  };
  // Sans quoi le réglage de la machine décide si la fenêtre fond : sur celles de GitHub, elle ne fondait jamais.
  await b.moinsDeMouvement(false);
  await b.aLaTaille(taille);
  if (lieu !== undefined) {
    if (!(await p.app.page<boolean>(`${ICI}.bureau.aller(${s(lieu)})`))) throw new Error(`« ${lieu} » n'est pas fait`);
    await b.image();
  }
  return b;
}
