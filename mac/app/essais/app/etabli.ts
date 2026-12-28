// L'établi devant le vrai moteur, sans Electron entre la page et lui (S410) : « ouvrirEtabli » ouvre la page que montre
// une coque (mac/build/app/coque/index.html) par la coque d'essai de S402 (coque-essai.ts), sur un morceau posé dans le
// dossier de l'app, à la taille qu'on veut, et lui donne de vrais doigts. C'est l'aide des essais de toutes les fiches
// de l'établi : essais/app/etabli-<nom>.test.ts.
//
//   const e = await ouvrirEtabli('socle', TAILLES.iphone);
//   await e.piste(2);                          la piste de la place 2, touchée
//   await e.section('mix');                    une section de la ligne du haut
//   await e.nom('FILTER 2');                   un nom, au-dessus d'un écran ou sur la ligne des noms
//   await e.glisser('iris', 0, -30);           la première molette de la brique « iris », tirée de trente crans
//   await e.valeur({ tranche: 1, rang: 0, id: 'filtre1.coupure' });
//   expect(await e.debordements()).toEqual([]);     rien ne défile ni ne sort de la page
//   expect(await e.cibles()).toEqual([]);           aucune cible sous 44 points
//
// afterEach(toutFermerLesCoques) : ni fenêtre ni moteur ne restent. Par la file de l'app, un fichier à la fois. Une app
// pas reconstruite (node outils/construire.mjs) essaie la page d'avant.
import type { Section } from '../../src/interface/etat/etabli.svelte';
import { ecrireProjet, type Adresse, type Projet } from '../../src/modele';
import { ouvrirCoque, PAGE_DE_L_ETABLI, type CoqueDEssai } from './coque-essai';
import { laDemoReprise, OUTILS, s } from './parcours';

export { toutFermerLesCoques } from './coque-essai';

/** Les cinq tailles convenues (mac/PLAN-IPHONE.md, « Les noms convenus ») : l'iPhone ne se tient qu'à l'horizontal. */
export const TAILLES = {
  iphone: [844, 390],
  ipad: [1180, 820],
  debout: [820, 1180],
  mac: [1440, 900],
  grand: [2560, 1175],
} as const satisfies Record<string, readonly [number, number]>;
export type NomDeTaille = keyof typeof TAILLES;
/** Celles qu'on tient dans la main : un doigt y règle, et aucune cible n'y passe sous 44 points. */
export const AU_DOIGT: readonly NomDeTaille[] = ['iphone', 'ipad', 'debout'];
const auDoigt = ([l, h]: readonly [number, number]): boolean =>
  AU_DOIGT.some((n) => TAILLES[n][0] === l && TAILLES[n][1] === h);

export interface OptionsDEtabli {
  /** Le morceau ouvert ; sans rien : la démo, telle que l'app la reprend de la DS (jouée par le moteur de l'Atelier). */
  projet?: Projet;
  /** D'autres fichiers du dossier de l'app. */
  fichiers?: Readonly<Record<string, Uint8Array | string>>;
  /** Sans aucune section : chaque place dit son nom, comme celle d'une section qui manque. */
  nu?: boolean;
  /** L'annonce du démarrage passe (S452) ; sans rien, non : elle couvrirait deux secondes l'écran qu'on essaie. */
  reveil?: boolean;
  /** L'app relancée, sur le dossier et le localStorage de cette coque, fermée : « projet » ne sert plus. */
  reprendre?: CoqueDEssai;
  /** Sous un doigt (des cibles de 44 points, de vrais touchers) ; sans rien : selon la taille. */
  doigt?: boolean;
}

/** Une brique sur la page : sa place en points de la fenêtre, le dessin qu'elle montre, la molette allumée. */
export interface BriqueVue {
  x: number;
  y: number;
  l: number;
  h: number;
  dessin: string;
  actif: number;
}

export interface EtabliOuvert extends CoqueDEssai {
  /** Touche une section de la ligne du haut. */
  section(nom: Section): Promise<void>;
  /** Touche la piste de cette place, de 1 à 8. */
  piste(place: number): Promise<void>;
  /** Touche ce qui porte ce nom (son aria-label) : un nom au-dessus d'un écran, un mot dans un cadre, un bouton. */
  nom(nom: string): Promise<void>;
  /** Les écrans qu'on voit, par leur nom sur la page, dans l'ordre. */
  ecrans(): Promise<string[]>;
  brique(id: string): Promise<BriqueVue>;
  /** Tire la molette « molette » (0 à 3) de cette brique de « crans » (vers le haut : plus) d'un vrai doigt, ou de la
   * souris sur un Mac. « points » : ce qu'il faut glisser pour un cran (5 pour un nombre, 22 pour un choix). */
  glisser(id: string, molette: number, crans: number, points?: number): Promise<void>;
  /** Touche la molette, sans glisser ; « fois » : coup sur coup. */
  toucher(id: string, molette: number, fois?: number): Promise<void>;
  /** Un toucher à ce point de la fenêtre. */
  doigt(x: number, y: number): Promise<void>;
  /** La valeur d'un réglage dans le morceau ouvert. */
  valeur(adresse: Adresse): Promise<number>;
  /** ⌘Z, ⇧⌘Z : de vraies touches. */
  annuler(): Promise<void>;
  refaire(): Promise<void>;
  /** Ce qui défile ou sort de la page : rien, si tout tient. */
  debordements(): Promise<string[]>;
  /** Ce qui se touche et fait moins de 44 points de large ou de haut : son nom, sa taille. */
  cibles(): Promise<string[]>;
}

const ETAT = 'window.etabliOuvert';

export async function ouvrirEtabli(
  nom: string,
  taille: readonly [number, number] = TAILLES.iphone,
  options: OptionsDEtabli = {},
): Promise<EtabliOuvert> {
  const tactile = options.doigt ?? auDoigt(taille);
  const c = await ouvrirCoque(nom, {
    fichiers: {
      ...(options.reprendre === undefined && { 'Demo.atelier': ecrireProjet(options.projet ?? laDemoReprise()) }),
      ...options.fichiers,
    },
    ...(options.reprendre !== undefined && { reprendre: options.reprendre }),
    taille,
    page: PAGE_DE_L_ETABLI,
    suite: `?${[...(options.nu === true ? ['nu'] : []), ...(options.reveil === true ? [] : ['calme'])].join('&')}`,
  });
  // Un doigt : la page le sait (pointer: coarse), et les touchers sont de vrais touchers.
  await c.commande('Emulation.setTouchEmulationEnabled', { enabled: tactile, maxTouchPoints: 5 });
  await c.commande('Emulation.setEmitTouchEventsForMouse', { enabled: false });
  // La fenêtre est cachée : sans cela, une touche du clavier n'irait nulle part.
  await c.commande('Emulation.setFocusEmulationEnabled', { enabled: true });
  await c.page(OUTILS);
  await c.attendre("l'établi", `document.querySelector('.etabli-page .lieu') !== null`);
  await c.attendre('le moteur prêt', `document.documentElement.dataset.moteur === 'pret'`);
  await c.attendre('le morceau ouvert', `${ETAT}.atelier.places.length > 0`);
  // Le doigt est émulé après le chargement : la page l'apprend par un événement, un instant plus tard. Sur un appareil
  // elle le sait d'emblée. Sans l'attendre, une mesure prise trop tôt voit la page d'une souris (le « + » des pistes à
  // 30 points au lieu de 44) : c'était l'échec qui venait par intermittence à l'iPad.
  await c.attendre(
    tactile ? 'la page se sait sous un doigt' : 'la page se sait sous une souris',
    `${ETAT}.mesure.doigt === ${tactile} && matchMedia('(pointer: coarse)').matches === ${tactile}`,
  );

  const image = (): Promise<unknown> =>
    c.page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
  // Et la page s'est redessinée à sa taille de doigt.
  await image();
  const attendreUnPeu = (ms: number): Promise<void> => new Promise((suite) => setTimeout(suite, ms));

  async function doigt(x: number, y: number, dx = 0, dy = 0): Promise<void> {
    if (tactile) {
      await c.commande('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let i = 1; i <= 10 && (dx !== 0 || dy !== 0); i++) {
        const p = { x: x + (dx * i) / 10, y: y + (dy * i) / 10 };
        await c.commande('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
        await attendreUnPeu(12);
      }
      await c.commande('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      const souris = (type: string, px: number, py: number, appuye: boolean): Promise<unknown> =>
        c.commande('Input.dispatchMouseEvent', {
          type,
          x: px,
          y: py,
          button: type === 'mouseMoved' && !appuye ? 'none' : 'left',
          buttons: appuye ? 1 : 0,
          clickCount: 1,
        });
      await souris('mouseMoved', x, y, false);
      await souris('mousePressed', x, y, true);
      for (let i = 1; i <= 10 && (dx !== 0 || dy !== 0); i++) {
        await souris('mouseMoved', x + (dx * i) / 10, y + (dy * i) / 10, true);
        await attendreUnPeu(12);
      }
      await souris('mouseReleased', x + dx, y + dy, false);
    }
    await image();
  }
  /** Le milieu de ce qui porte ce nom ; l'erreur le nomme s'il n'y est pas. */
  async function milieuDe(quoi: string, selecteur: string): Promise<[number, number]> {
    return c.attendre<[number, number]>(
      quoi,
      `(() => { const e = ${selecteur}; if (!e) return null; const r = e.getBoundingClientRect();
        return r.width > 0 ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`,
    );
  }
  const brique = (id: string): Promise<BriqueVue> =>
    c.attendre<BriqueVue>(
      `la brique « ${id} »`,
      `(() => { const b = document.querySelector('canvas[data-ecran=${s(id)}]'); if (!b) return null;
        const r = b.getBoundingClientRect();
        return { x: r.left, y: r.top, l: r.width, h: r.height, dessin: b.dataset.dessin, actif: Number(b.dataset.actif) }; })()`,
    );
  /** Le bas de la colonne d'une molette : là où le dessin écrit sa valeur. */
  async function pointDeLaMolette(id: string, molette: number): Promise<[number, number]> {
    const b = await brique(id);
    return [b.x + (b.l * (molette + 0.5)) / 4, b.y + b.h * 0.8];
  }

  const etabli: EtabliOuvert = {
    ...c,
    doigt: (x, y) => doigt(x, y),
    async section(nomDeSection) {
      await doigt(
        ...(await milieuDe(
          `la section ${nomDeSection}`,
          `document.querySelector('[data-section=${s(nomDeSection)}]')`,
        )),
      );
      await c.attendre(`la section ${nomDeSection}, ouverte`, `${ETAT}.etabli.section === ${s(nomDeSection)}`);
      await image();
    },
    async piste(place) {
      await doigt(...(await milieuDe(`la piste ${place}`, `document.querySelector('[data-piste="${place}"]')`)));
      await c.attendre(
        `la piste ${place}, choisie`,
        `document.querySelector('[data-piste="${place}"]')?.getAttribute('aria-selected') === 'true'`,
      );
      await image();
    },
    async nom(quoi) {
      await doigt(...(await milieuDe(`« ${quoi} », à toucher`, `window.bouton(${s(quoi)})`)));
      await image();
    },
    ecrans: () =>
      c.page<string[]>(`[...document.querySelectorAll('.etabli-page [data-pose]')].map((e) => e.dataset.pose)`),
    brique,
    async glisser(id, molette, crans, points = 5) {
      const [x, y] = await pointDeLaMolette(id, molette);
      // Les cinq premiers points ne comptent pas (un appui n'est pas encore un glissé) ; un demi-cran de marge.
      const sens = Math.sign(crans);
      await doigt(x, y, 0, -sens * (Math.abs(crans) * points + 5 + points / 2));
    },
    async toucher(id, molette, fois = 1) {
      const [x, y] = await pointDeLaMolette(id, molette);
      for (let i = 0; i < fois; i++) await doigt(x, y);
    },
    valeur: (adresse) => c.page<number>(`${ETAT}.atelier.valeur(${s(adresse)})`),
    async annuler() {
      await touche(c, 'z', false);
      await image();
    },
    async refaire() {
      await touche(c, 'z', true);
      await image();
    },
    debordements: () =>
      c.page<string[]>(`(() => {
        const dit = [];
        const page = document.querySelector('.etabli-page');
        const de = (e) => e.dataset.pose ?? e.dataset.ecran ?? e.getAttribute('aria-label') ?? e.className;
        if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight)
          dit.push('la page défile');
        for (const e of page.querySelectorAll('.lieu, .etabli, .pistes, .tuiles')) {
          if (e.scrollHeight > e.clientHeight + 1) dit.push(e.className + ' dépasse de ' + (e.scrollHeight - e.clientHeight) + ' en hauteur');
          if (e.scrollWidth > e.clientWidth + 1) dit.push(e.className + ' dépasse de ' + (e.scrollWidth - e.clientWidth) + ' en largeur');
        }
        // Ce qui se voit ou se touche doit être entier dans la fenêtre.
        for (const e of page.querySelectorAll('canvas[data-ecran], [data-pose], button, [role=tab], .bande')) {
          const r = e.getBoundingClientRect();
          if (r.width === 0 || getComputedStyle(e).visibility === 'hidden') continue;
          if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
            dit.push(de(e) + ' sort de la fenêtre : ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(' '));
        }
        return dit;
      })()`),
    cibles: () =>
      c.page<string[]>(`[...document.querySelectorAll('.etabli-page button, .etabli-page [role=tab]')]
        .filter((b) => { const r = b.getBoundingClientRect();
          return r.width > 0 && getComputedStyle(b).visibility !== 'hidden' && b.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5); })
        .map((b) => { const r = b.getBoundingClientRect();
          return (b.getAttribute('aria-label') ?? '?') + ' ' + Math.round(r.width) + ' × ' + Math.round(r.height); })`),
  };
  return etabli;
}

/** ⌘Z ou ⇧⌘Z, comme d'un clavier branché. */
async function touche(c: CoqueDEssai, key: string, maj: boolean): Promise<void> {
  const commun = { key, code: `Key${key.toUpperCase()}`, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) };
  // 4 : ⌘ ; 8 : Maj.
  const modifiers = 4 + (maj ? 8 : 0);
  await c.commande('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, ...commun });
  await c.commande('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, ...commun });
}
