// Tout grossir et retrouver sa fenêtre (S113), dans l'app entière. ⌘ +, ⌘ − et ⌘ 0 par leurs entrées du menu, aux trois
// tailles : à chaque cran la mise en page est celle de la fenêtre qu'il reste, rien n'en sort, ni une zone, ni un
// tiroir, ni une feuille, ni une bulle ; le cran de trop est refusé, et l'app le dit. Puis la taille, la place, le plein
// écran et le grossissement d'un lancement à l'autre, un écran débranché entre-temps. Les lois seules :
// essais/unitaires/place.test.ts.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { taille } from '../../src/interface/modes/taille';
import { GROSSISSEMENT } from '../../src/interface/textes/menus';
import { CRANS, tient, type Gardee } from '../../src/principal/place';
import { GRAND, HORS_D_ATTEINTE, ouvrirCompo, PORTABLE, type Compo } from './compo';
import { attendreLaFin, FAUX_MOTEUR, lancerApp, type Lancee } from './lancer';
import { s, toutFermer } from './parcours';

const PLUS_PETITE = [1180, 760] as const;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
/** Ce qu'une liste ou une page a fait défiler hors de sa vue n'est pas hors d'atteinte (la règle de compo-socle.test.ts). */
const DEFILE = `(e) => {
  const r = e.getBoundingClientRect();
  const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
  for (let p = e.parentElement; p !== null; p = p.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(p).overflow)) continue;
    const c = p.getBoundingClientRect();
    if (x < c.left || x > c.right || y < c.top || y > c.bottom) return true;
    for (let v = document.elementFromPoint(x, y); v !== null && v !== p && p.contains(v); v = v.parentElement)
      if (getComputedStyle(v).position === 'sticky') return true;
  }
  return false;
}`;
const A_PORTEE = HORS_D_ATTEINTE.replace(
  '.filter((e) => e.checkVisibility',
  `.filter((e) => !(${DEFILE})(e) && e.checkVisibility`,
);
/** Les blocs qui passent un bord de la fenêtre : les zones, le tiroir, la feuille et les bulles ouvertes. */
const DEHORS = `[...document.querySelectorAll('header, section[data-zone], section[data-tiroir], [data-feuille] > *, :popover-open')]
  .filter((e) => { const r = e.getBoundingClientRect(); return r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5; })
  .map((e) => e.dataset.zone ?? e.dataset.tiroir ?? e.className)`;

describe('tout grossir', () => {
  afterEach(toutFermer);

  const annonce = (texte: string): string => `${q('.annonces')}.innerText.includes(${s(texte)})`;
  /** La page mesure ce que ce cran laisse de la fenêtre, et ses zones sont à la place que dit cette taille. */
  async function auCran(c: Compo, cran: number, [l, h]: readonly [number, number]): Promise<void> {
    const [pl, ph] = await c.attendre<[number, number]>(
      `le cran ${cran}`,
      `Math.abs(innerWidth - ${l / cran}) < 1 && Math.abs(innerHeight - ${h / cran}) < 1 && [innerWidth, innerHeight]`,
    );
    const t = taille(pl, ph);
    const { x, y, largeur, hauteur } = t.zones.pistes;
    await c.attendre(
      `la mise en page de ${pl} × ${ph}`,
      `((r) => Math.abs(r.x - ${x}) < 0.1 && Math.abs(r.y - ${y}) < 0.1 && Math.abs(r.width - ${largeur}) < 0.1 && Math.abs(r.height - ${hauteur}) < 0.1)(${q('section[data-zone="pistes"]')}.getBoundingClientRect())`,
    );
    expect((await c.ou()).bande).toBe(t.bande);
  }
  /** Tout ce qui s'ouvre, l'un après l'autre : rien ne sort de la fenêtre. */
  async function rienNeSort(c: Compo, ou: string): Promise<void> {
    const voir = async (quoi: string): Promise<void> => {
      await c.app.page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
      expect(await c.app.page(DEHORS), `${ou}, ${quoi}`).toEqual([]);
      expect(await c.app.page(A_PORTEE), `${ou}, ${quoi}`).toEqual([]);
    };
    await voir('Compo');
    // Le menu de la première place et de la dernière, puis « Nouvelle piste » : des bulles posées d'après modes.taille.
    for (const place of [1, 6]) {
      await c.app.page(
        `${q(`[data-place="${place}"] .choisir`)}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`,
      );
      await c.attendre('le menu', `${q('[data-menu-de-piste]')} !== null`);
      expect(await c.app.page(DEHORS), `${ou}, le menu de la place ${place}`).toEqual([]);
      await c.app.page(`${q('[data-menu-de-piste]')}.hidePopover()`);
      await c.attendre('le menu fermé', `${q('[data-menu-de-piste]')} === null`);
    }
    await c.app.page(`${q('[data-place="8"]')}.click()`);
    await c.attendre('« Nouvelle piste »', `${q('[data-feuille="piste"]')} !== null`);
    await voir('Nouvelle piste');
    await c.touche('Escape');
    await c.attendre('aucune feuille', `${q('[data-feuille]')} === null`);
    await c.tiroir('son');
    await voir('le son en grand');
    await c.tiroir(null);
    if ((await c.ou()).bande === 'places') {
      await c.tiroir('mixage');
      await voir('le mixage');
      await c.tiroir(null);
    }
    await c.app.page(`${q('section[data-zone="grille"] .accords button')}.click()`);
    await c.attendre('les accords', `${q('section[data-tiroir="accords"]')} !== null`);
    await voir('les accords');
    await c.tiroir(null);
    for (const [commande, feuille] of [
      ['reglages', 'reglages'],
      ['controleurs', 'manettes'],
      ['importer', 'importer'],
      ['exporter', 'exporter'],
    ] as const) {
      await c.app.demander({ faire: 'menu', id: commande });
      await c.attendre(feuille, `${q(`[data-feuille="${feuille}"]`)} !== null`);
      await voir(feuille);
      await c.touche('Escape', {}, '[data-feuille]');
      await c.attendre('aucune feuille', `${q('[data-feuille]')} === null`);
    }
    await c.mode('live');
    await voir('Live');
    await c.mode('compo');
  }

  it.each([PLUS_PETITE, PORTABLE, GRAND])(
    '%i × %i : chaque cran, rien ne sort ; le cran de trop est refusé et se dit ; ⌘ 0 revient',
    async (l, h) => {
      const c = await ouvrirCompo(`compo-grossir-${l}`, [l, h]);
      const menu = (id: string): Promise<unknown> => c.app.demander({ faire: 'menu', id });
      const crans = CRANS.filter((x) => tient(x, l, h));
      for (const [i, cran] of crans.entries()) {
        if (i > 0) await menu('grossir');
        await auCran(c, cran, [l, h]);
        await rienNeSort(c, `à ${cran}`);
        await c.photo(`cran-${cran}`);
      }
      const dernier = crans.at(-1) ?? 1;
      await menu('grossir');
      await c.attendre('le refus', annonce(GROSSISSEMENT.auPlus));
      await auCran(c, dernier, [l, h]);
      for (const cran of crans.slice(0, -1).reverse()) {
        await menu('reduire');
        await auCran(c, cran, [l, h]);
      }
      await menu('reduire');
      await c.attendre('le refus', annonce(GROSSISSEMENT.auMoins));
      if (crans.length > 1) {
        await menu('grossir');
        await auCran(c, crans[1] ?? 1, [l, h]);
        await menu('taille-normale');
      }
      await auCran(c, 1, [l, h]);
      await c.sansReproche();
    },
  );

  it('la fenêtre rapetisse : le cran redescend tant qu’il faut, et revient avec elle', async () => {
    const c = await ouvrirCompo('compo-grossir-tirer', GRAND, { faux: true });
    for (let i = 0; i < 3; i++) await c.app.demander({ faire: 'menu', id: 'grossir' });
    await auCran(c, 1.5, GRAND);
    await c.app.demander({ faire: 'taille', largeur: 1440, hauteur: 900 });
    await auCran(c, 1.1, PORTABLE);
    await c.app.demander({ faire: 'taille', largeur: 1180, hauteur: 760 });
    await auCran(c, 1, PLUS_PETITE);
    await c.app.demander({ faire: 'taille', largeur: 2560, hauteur: 1440 });
    await auCran(c, 1.5, GRAND);
  });

  it('la fenêtre d’aujourd’hui grossit aussi : elle se mesure de même, rien n’en sort', async () => {
    const c = await ouvrirCompo('compo-grossir-lieux', PORTABLE, { faux: true });
    await c.app.demander({ faire: 'menu', id: 'fenetre' });
    await c.attendre('la fenêtre d’aujourd’hui', `${q('.fenetre')}.dataset.lieu === 'composer'`);
    await c.app.demander({ faire: 'menu', id: 'grossir' });
    await c.attendre('le cran 1,1', `innerWidth === ${Math.floor(1440 / 1.1)}`);
    for (const lieu of ['composer', 'jouer', 'sculpter', 'mixer']) {
      await c.app.demander({ faire: 'menu', id: lieu });
      await c.attendre(lieu, `${q('.fenetre')}.dataset.lieu.startsWith(${s(lieu)})`);
      await c.app.page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
      expect(await c.app.page(A_PORTEE), lieu).toEqual([]);
      await c.photo(`lieux-${lieu}`);
    }
  });
});

describe('la fenêtre retrouvée', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `compo-retrouver-${process.pid}`);
  const DONNEES = join(DOSSIER, 'donnees');
  const FICHIER = join(DONNEES, 'fenetre.json');
  const DEUX_ECRANS = '[[0, 25, 2560, 1415], [2560, 0, 1920, 1080]]';
  const UN_ECRAN = '[[0, 25, 2560, 1415]]';
  let app: Lancee | null = null;

  const lancer = async (nom: string, ecrans?: string): Promise<Lancee> => {
    app = lancerApp(
      `compo-retrouver-${nom}`,
      {
        ATELIER_RESTE: '1',
        ATELIER_MOTEUR: FAUX_MOTEUR,
        ATELIER_DONNEES: DONNEES,
        ...(ecrans === undefined ? {} : { ATELIER_ECRANS: ecrans }),
      },
      'modes',
    );
    await app.resultat();
    return app;
  };
  const quitter = async (a: Lancee): Promise<Gardee> => {
    await a.demander({ faire: 'quitter' }).catch(() => undefined);
    await a.fin;
    app = null;
    return JSON.parse(readFileSync(FICHIER, 'utf8')) as Gardee;
  };
  const mesures = (a: Lancee): Promise<unknown> => a.page('[screenX, screenY, innerWidth, innerHeight]');

  afterEach(async () => {
    app?.processus.kill('SIGKILL');
    await attendreLaFin(app?.processus.pid ?? 0);
    app = null;
  });

  it('la taille, le plein écran et le grossissement reviennent au lancement suivant', async () => {
    rmSync(DOSSIER, { recursive: true, force: true });
    mkdirSync(DONNEES, { recursive: true });
    const a = await lancer('un', UN_ECRAN);
    // Rien n'est gardé : la taille d'origine.
    expect(await a.page('[innerWidth, innerHeight]')).toEqual([1440, 900]);
    await a.demander({ faire: 'taille', largeur: 1700, hauteur: 1000 });
    await a.demander({ faire: 'menu', id: 'grossir' });
    await a.quand('innerWidth === 1545');
    await a.demander({ faire: 'plein-ecran', oui: true });
    const gardee = await quitter(a);
    expect(gardee).toMatchObject({
      cadre: { largeur: 1700, hauteur: 1000 },
      pleinEcran: true,
      grossissement: 1.1,
    });

    const b = await lancer('deux', UN_ECRAN);
    await b.quand('innerWidth === 1545 && innerHeight === 909');
    expect(await b.demander({ faire: 'plein-ecran' })).toBe(true);
    expect((await b.demander({ faire: 'etat' })) as object).toMatchObject({ fenetreVisible: false });
    await b.demander({ faire: 'plein-ecran', oui: false });
    expect(await quitter(b)).toEqual({ ...gardee, pleinEcran: false });

    const c = await lancer('trois', UN_ECRAN);
    await c.quand('innerWidth === 1545');
    expect(await c.demander({ faire: 'plein-ecran' })).toBe(false);
    await quitter(c);
  });

  it('la place revient ; son écran débranché, la fenêtre va au milieu de celui qui reste', async () => {
    mkdirSync(DONNEES, { recursive: true });
    const gardee: Gardee = {
      cadre: { x: 2700, y: 40, largeur: 1500, hauteur: 950 },
      pleinEcran: false,
      grossissement: 1,
    };
    writeFileSync(FICHIER, JSON.stringify(gardee));
    const a = await lancer('deux-ecrans', DEUX_ECRANS);
    expect(await mesures(a)).toEqual([2700, 40, 1500, 950]);
    expect(await quitter(a)).toEqual(gardee);
    const b = await lancer('un-ecran', UN_ECRAN);
    expect(await mesures(b)).toEqual([530, 257, 1500, 950]);
    await quitter(b);
  });

  it('un fichier abîmé ne coûte que la place ; sans les écrans de l’essai, la taille est toujours celle d’origine', async () => {
    mkdirSync(DONNEES, { recursive: true });
    writeFileSync(FICHIER, '{ "cadre": ');
    const a = await lancer('abime', UN_ECRAN);
    expect(await a.page('[innerWidth, innerHeight]')).toEqual([1440, 900]);
    await quitter(a);
    writeFileSync(
      FICHIER,
      JSON.stringify({ cadre: { x: 0, y: 25, largeur: 1700, hauteur: 1000 }, pleinEcran: true, grossissement: 1.1 }),
    );
    const b = await lancer('essai', undefined);
    expect(await b.page('[innerWidth, innerHeight]')).toEqual([1440, 900]);
    expect(await b.demander({ faire: 'plein-ecran' })).toBe(false);
    await quitter(b);
  });
});
