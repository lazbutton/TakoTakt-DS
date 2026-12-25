// Le socle d'« au plus simple » (mac/PLAN-SIMPLE.md, S200) : l'interrupteur « Expert » de la barre, son entrée au
// menu, ce qu'il cache et ce qu'il rend, focus compris ; la barre aux six tailles, avec et sans la ligne d'aide ; dans
// l'app, Expert qui revient au lancement suivant et ne va jamais au morceau.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/simple-socle
//
// La place que la barre laisse à l'aide, taille par taille : mac/build/simple-barre.txt.
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import compo from '../../../maquettes/compo/donnees.json';
import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { CLE_EXPERT } from '../../src/interface/etat/modes.svelte';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { COMMANDES } from '../../src/interface/textes/menus';
import { SIMPLE } from '../../src/interface/textes/simple';
import { auDepartDeCompo, HORS_D_ATTEINTE, ouvrirCompo, PORTABLE } from './compo';
import { FAUX_MOTEUR } from './lancer';
import { s, toutFermer } from './parcours';

const E = SIMPLE.expert;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const TAILLES = compo.tailles.map((t) => t.fenetre as [number, number]);
const INTERRUPTEUR = 'header [role=switch]';
const TEMOIN = '[data-temoin="expert"]';
const AIDE = 'header [data-barre="aide"]';
/** À cette largeur et en dessous, la barre se resserre et l'aide n'est pas posée (ETROITE de modes/Barre.svelte). */
const ETROITE = 1250;

describe('dans la galerie, devant un faux moteur', () => {
  // Pas le dossier de l'app de l'essai du bas (« simple-socle-<pid> »), qui le vide en se lançant.
  const DOSSIER = join(
    import.meta.dirname,
    '..',
    '..',
    '..',
    'build',
    'essais-app',
    `simple-socle-galerie-${process.pid}`,
  );
  const RELEVE = join(import.meta.dirname, '..', '..', '..', 'build', 'simple-barre.txt');
  let g: GalerieOuverte;

  beforeAll(async () => {
    rmSync(DOSSIER, { recursive: true, force: true });
    mkdirSync(DOSSIER, { recursive: true });
    writeFileSync(RELEVE, '');
    await construireGalerie(DOSSIER);
    g = await lancerGalerie(DOSSIER);
  });
  afterAll(async () => {
    await g.fermer();
  });
  afterEach(async () => {
    expect(await g.erreurs()).toEqual([]);
  });

  async function ouvrir(vue: string, largeur = 1440, hauteur = 900): Promise<void> {
    expect(await g.ouvrir(vue, largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
  }
  const lire = <V>(code: string): Promise<V> => g.executer<V>(code);
  const image = (): Promise<unknown> => lire('new Promise((ok) => requestAnimationFrame(() => ok(true)))');
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  /** Ce que la fenêtre dit d'Expert : son attribut, l'interrupteur, le témoin, ce qui est gardé à l'app. */
  const etat = (): Promise<{ fenetre: string; coche: string; temoin: boolean; garde: string | null }> =>
    lire(`({
      fenetre: ${q('.fenetre.modes')}.dataset.expert,
      coche: ${q(INTERRUPTEUR)}.getAttribute('aria-checked'),
      temoin: ${q(TEMOIN)} !== null,
      garde: localStorage.getItem(${s(CLE_EXPERT)}),
    })`);
  const annonce = (): Promise<string> => lire(`${q('.annonces')}.innerText.trim()`);
  const focus = (): Promise<string> =>
    lire(`(() => {
      const e = document.activeElement;
      if (e === null || e === document.body) return 'nulle part';
      return (e.dataset.temoin ?? e.getAttribute('role') ?? e.tagName) + (e.matches(':focus-visible') ? ', vu' : '');
    })()`);

  describe('« Expert »', () => {
    it('éteint au départ ; l’interrupteur l’allume et l’éteint, l’app le dit, et ce qu’il cache paraît et disparaît', async () => {
      await ouvrir('compo-TemoinExpert');
      expect(await etat()).toMatchObject({ fenetre: 'non', coche: 'false', temoin: false });
      expect(await lire(`${q(INTERRUPTEUR)}.getAttribute('aria-label')`)).toBe(E.nom);
      expect(await lire(`${q(INTERRUPTEUR)}.title`)).toBe(E.bulle(false));

      await cliquer(INTERRUPTEUR);
      expect(await etat()).toEqual({ fenetre: 'oui', coche: 'true', temoin: true, garde: 'oui' });
      expect(await annonce()).toBe(E.allume);
      expect(await lire(`${q(INTERRUPTEUR)}.title`)).toBe(E.bulle(true));
      await g.photographier(join(DOSSIER, 'expert-allume.png'));

      await cliquer(INTERRUPTEUR);
      expect(await etat()).toEqual({ fenetre: 'non', coche: 'false', temoin: false, garde: 'non' });
      expect(await annonce()).toBe(E.eteint);
      // Touché à la souris, l'interrupteur ne garde pas le focus : la barre d'espace reste à la lecture.
      expect(await focus()).toBe('nulle part');
      await g.photographier(join(DOSSIER, 'expert-eteint.png'));
    });

    it('l’interrupteur ne change pas de place en changeant d’état : rien ne bouge dans la barre', async () => {
      await ouvrir('compo-TemoinExpert');
      const places = (): Promise<number[]> =>
        lire(
          `[...document.querySelectorAll('header button, header [role=radiogroup], header .position')].flatMap((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })`,
        );
      const avant = await places();
      await lire(`void window.compo.modes.mettreExpert(true)`);
      await image();
      expect((await etat()).temoin).toBe(true);
      expect(await places()).toEqual(avant);
    });

    it('caché, rien ne prend le focus ; ce qui l’avait au clavier le rend à l’interrupteur', async () => {
      await ouvrir('compo-TemoinExpert');
      // Éteint : le témoin n'est pas dans la page. En remontant du début, on tombe sur autre chose.
      await g.touche('Tab', { maj: true });
      expect(await focus()).not.toContain('expert');
      expect(await lire(`${q(TEMOIN)} === null`)).toBe(true);

      // Allumé : il est dans la page, et se prend au clavier, avec son anneau (⌥Tab y mène, d'élément en élément).
      await lire(`void window.compo.modes.mettreExpert(true)`);
      await image();
      let ici = await focus();
      for (let i = 0; i < 400 && ici !== 'expert, vu'; i++) {
        await g.touche('Tab', { option: true });
        ici = await focus();
      }
      expect(ici).toBe('expert, vu');

      // Éteint par le menu ou par ⌥⌘E pendant qu'on y est : le focus ne se perd pas, il va à l'interrupteur.
      await lire(`void window.compo.modes.basculerExpert()`);
      await image();
      expect(await etat()).toMatchObject({ fenetre: 'non', temoin: false });
      expect(await focus()).toBe('switch, vu');

      // Et de là, au clavier, on le rallume : Entrée presse l'interrupteur.
      await g.touche('Enter');
      await image();
      expect(await etat()).toMatchObject({ fenetre: 'oui', coche: 'true', temoin: true });
      expect(await annonce()).toBe(E.allume);
    });

    it('le réglage changé d’ailleurs (un autre document, un essai) : la fenêtre suit, sans rien annoncer', async () => {
      await ouvrir('compo-TemoinExpert');
      const dire = (v: string): Promise<unknown> =>
        lire(`(async () => {
          window.compo.atelier.annoncer('');
          localStorage.setItem(${s(CLE_EXPERT)}, ${s(v)});
          window.dispatchEvent(new StorageEvent('storage', { key: ${s(CLE_EXPERT)}, newValue: ${s(v)} }));
          await new Promise((ok) => requestAnimationFrame(ok));
        })()`);
      await dire('oui');
      expect(await etat()).toEqual({ fenetre: 'oui', coche: 'true', temoin: true, garde: 'oui' });
      expect(await annonce()).toBe('');
      await dire('non');
      expect(await etat()).toEqual({ fenetre: 'non', coche: 'false', temoin: false, garde: 'non' });
      expect(await annonce()).toBe('');
    });

    it('une vue de la galerie dit si elle le veut : sans rien, il est éteint, même après une vue qui l’avait', async () => {
      await ouvrir('compo-TemoinExpert');
      await lire(`void window.compo.modes.mettreExpert(true)`);
      await ouvrir('compo-Socle');
      expect((await etat()).fenetre).toBe('non');
    });
  });

  describe('la barre, aux six tailles des maquettes', () => {
    /** Chaque élément de la barre, et sa place. */
    const ELEMENTS = `[...document.querySelectorAll('header .feux, header .app, header .histoire, header [role=radiogroup], header .transport, header .position, header .tempo, header .ton, header [data-barre="aide"], header .alerte, header [role=switch], header span.manettes, header .exporter')]
      .filter((e) => e.checkVisibility())
      .map((e) => { const r = e.getBoundingClientRect(); return { quoi: e.getAttribute('role') ?? e.dataset.barre ?? e.className.split(' ')[0], x: r.left, fin: r.right, y: r.top, bas: r.bottom }; })`;
    interface Element {
      quoi: string;
      x: number;
      fin: number;
      y: number;
      bas: number;
    }
    const milieu = (): Promise<number> =>
      lire(`(() => { const r = ${q('header .milieu')}.getBoundingClientRect(); return r.x + r.width / 2; })()`);
    /** Le long texte qu'une aide pourrait dire : bien plus que sa place. */
    const LONG = 'Step · click: add or remove · drag: paint · option-drag: velocity · right-click: hold · '.repeat(6);

    it.each(TAILLES)(
      '%i × %i : l’interrupteur à gauche des contrôleurs, l’aide entre la tonalité et lui, rien ne se recouvre',
      async (l, h) => {
        const lignes: string[] = [];
        for (const duo of [false, true]) {
          for (const expert of [false, true]) {
            await ouvrir('compo-Socle', l, h);
            await lire(`(async () => {
              window.compo.lieux.manettes = { apc: ${duo}, minilab: ${duo}, bcr: false, lies: true, reperes: false };
              window.compo.modes.mettreExpert(${expert});
              await new Promise((ok) => requestAnimationFrame(ok));
            })()`);
            const cas = `${l} × ${h}, ${duo ? 'le duo branché' : 'sans contrôleur'}, Expert ${expert ? 'allumé' : 'éteint'}`;
            const vus = await lire<Element[]>(ELEMENTS);
            const de = (quoi: string): Element => {
              const e = vus.find((v) => v.quoi === quoi);
              if (e === undefined) throw new Error(`${cas} : pas de « ${quoi} » dans la barre`);
              return e;
            };
            // Rien ne sort de la fenêtre, rien ne se recouvre : de gauche à droite, chacun finit avant le suivant.
            const ordre = [...vus].sort((a, b) => a.x - b.x);
            for (const [i, e] of ordre.entries()) {
              expect(e.x, `${cas} : ${e.quoi}`).toBeGreaterThanOrEqual(0);
              expect(e.fin, `${cas} : ${e.quoi}`).toBeLessThanOrEqual(l);
              expect(e.bas, `${cas} : ${e.quoi}`).toBeLessThanOrEqual(52);
              const suivant = ordre[i + 1];
              if (suivant !== undefined)
                expect(e.fin, `${cas} : ${e.quoi} sous ${suivant.quoi}`).toBeLessThanOrEqual(suivant.x + 0.5);
            }
            expect(await lire(HORS_D_ATTEINTE), cas).toEqual([]);
            // La lecture reste au milieu de la fenêtre.
            expect(Math.abs((await milieu()) - l / 2), cas).toBeLessThanOrEqual(1.5);
            // L'interrupteur : après la tonalité, avant les contrôleurs et Exporter.
            const [ton, bouton, manettes, exporter] = [de('ton'), de('switch'), de('manettes'), de('exporter')];
            expect(bouton.x, cas).toBeGreaterThan(ton.fin);
            expect(bouton.fin, cas).toBeLessThanOrEqual(manettes.x);
            expect(manettes.fin, cas).toBeLessThanOrEqual(exporter.x);
            // Il se touche : au moins 24 de haut, et son mot se lit en entier.
            expect(bouton.bas - bouton.y, cas).toBeGreaterThanOrEqual(24);
            expect(
              await lire(
                `(() => { const d = ${q(INTERRUPTEUR + ' .dit')}; return d.scrollWidth <= d.clientWidth && d.innerText; })()`,
              ),
              cas,
            ).toBe(E.nom);

            // La place de l'aide : entre la tonalité et l'interrupteur, sauf dans une fenêtre étroite, où elle n'est pas posée.
            const aide = vus.find((v) => v.quoi === 'aide');
            if (l <= ETROITE) {
              expect(aide, cas).toBeUndefined();
              if (duo && expert) await g.photographier(join(DOSSIER, `barre-${l}-${h}.png`), l, h);
              lignes.push(`${cas} : pas d'aide (fenêtre étroite)`);
              continue;
            }
            if (aide === undefined) throw new Error(`${cas} : la place de l'aide manque`);
            expect(aide.x, cas).toBeGreaterThan(ton.fin);
            expect(aide.fin, cas).toBeLessThanOrEqual(bouton.x);
            lignes.push(
              `${cas} : l'aide a ${Math.round(aide.fin - aide.x)} de large, de ${Math.round(aide.x)} à ${Math.round(aide.fin)}`,
            );

            // Sans l'aide, puis avec une aide bien trop longue : rien d'autre ne bouge, elle coupe ce qui dépasse.
            await lire(`(async () => {
              const ligne = document.createElement('span');
              ligne.textContent = ${s(LONG)};
              ${q(AIDE)}.append(ligne);
              await new Promise((ok) => requestAnimationFrame(ok));
            })()`);
            expect(await lire<Element[]>(ELEMENTS), `${cas}, avec l'aide`).toEqual(vus);
            expect(await lire(`${q(AIDE)}.scrollWidth > ${q(AIDE)}.clientWidth`), cas).toBe(true);
            expect(await lire(HORS_D_ATTEINTE), `${cas}, avec l'aide`).toEqual([]);
            expect(Math.abs((await milieu()) - l / 2), `${cas}, avec l'aide`).toBeLessThanOrEqual(1.5);
            if (duo && expert) await g.photographier(join(DOSSIER, `barre-${l}-${h}.png`), l, h);
            await lire(`void ${q(AIDE + ' span')}.remove()`);
          }
        }
        appendFileSync(RELEVE, `${lignes.join('\n')}\n`);
      },
    );
  });
});

describe('dans l’app', () => {
  afterEach(toutFermer);
  const FAUX = { ATELIER_MOTEUR: FAUX_MOTEUR };
  const expertDit = `document.querySelector('.fenetre.modes').dataset.expert`;
  const garde = `localStorage.getItem(${s(CLE_EXPERT)})`;
  const annonces = `document.querySelector('.annonces').innerText.trim()`;

  it('au premier lancement il est éteint ; l’interrupteur et le menu le changent ; il revient au lancement suivant, et n’est jamais au morceau', async () => {
    // Au départ, la barre est réduite : l'app, les contrôleurs, et rien d'autre. Pas d'interrupteur.
    const c = await auDepartDeCompo('simple-socle', { env: FAUX });
    expect(
      await c.app.page(`[...document.querySelectorAll('header button')].map((b) => b.getAttribute('aria-label'))`),
    ).toEqual([FENETRE.barre.manettes, FENETRE.barre.manettes]);
    await c.touche('Escape', {}, '[data-feuille]');
    await c.feuille(null);

    // Jamais lancée : éteint, et rien de gardé.
    expect(await c.app.page(expertDit)).toBe('non');
    expect(await c.app.page(garde)).toBeNull();
    expect((await c.ou()).expert).toBe(false);

    // L'interrupteur de la barre, trouvé par son nom.
    await c.toucher(E.nom);
    await c.attendre('Expert allumé', `${expertDit} === 'oui'`);
    expect(await c.app.page(annonces)).toBe(E.allume);
    expect(await c.app.page(garde)).toBe('oui');

    // Présentation › Expert : la même bascule. (Son raccourci, ⌥⌘E, est celui de cette entrée : macOS le mène à elle.)
    expect(COMMANDES.expert.raccourci).toBe('Alt+CmdOrCtrl+E');
    await c.app.demander({ faire: 'menu', id: 'expert' });
    await c.attendre('Expert éteint', `${expertDit} === 'non'`);
    expect(await c.app.page(annonces)).toBe(E.eteint);
    expect(await c.app.page(garde)).toBe('non');
    await c.app.demander({ faire: 'menu', id: 'expert' });
    await c.attendre('Expert rallumé', `${expertDit} === 'oui'`);
    await c.photo('expert');

    // Il n'est pas au morceau : le fichier enregistré pendant qu'il est allumé n'en dit rien.
    const ecrit = await c.enregistrer('Sans Expert');
    expect(ecrit.texte).not.toMatch(/expert/i);

    // Le changer ne modifie pas le morceau : enregistré, il le reste, et l'app se quitte sans rien demander.
    await c.app.demander({ faire: 'menu', id: 'expert' });
    await c.attendre('Expert éteint', `${expertDit} === 'non'`);
    await c.app.demander({ faire: 'menu', id: 'expert' });
    await c.attendre('Expert allumé', `${expertDit} === 'oui'`);
    const donnees = join(c.app.dossier, 'donnees');
    await c.app.demander({ faire: 'quitter' }).catch(() => undefined);
    expect(await c.app.fin).toBe(0);

    // Relancée sur les mêmes données, devant le vrai moteur et un autre morceau : il revient allumé, sans annonce.
    const d = await ouvrirCompo('simple-socle-retour', PORTABLE, { env: { ATELIER_DONNEES: donnees } });
    expect((await d.ou()).expert).toBe(true);
    expect(await d.app.page(`${q(INTERRUPTEUR)}.getAttribute('aria-checked')`)).toBe('true');
    expect(await d.app.page(annonces)).not.toContain(E.nom);
    // « expert » d'un essai : sans annonce, et gardé aussi.
    await d.expert(false);
    expect((await d.ou()).expert).toBe(false);
    expect(await d.app.page(annonces)).not.toContain(E.nom);
    expect(await d.app.page(garde)).toBe('non');
    // Le morceau enregistré pendant qu'il était allumé ne le rallume pas : il est à l'app.
    await d.ouvrir(ecrit.chemin);
    expect((await d.ou()).expert).toBe(false);
    await d.sansReproche();
    await d.app.demander({ faire: 'quitter' }).catch(() => undefined);
    expect(await d.app.fin).toBe(0);

    // Et un essai qui le veut dès l'ouverture, d'où qu'on vienne.
    const e = await ouvrirCompo('simple-socle-voulu', PORTABLE, {
      faux: true,
      expert: true,
      env: { ATELIER_DONNEES: donnees },
    });
    expect((await e.ou()).expert).toBe(true);
    expect(await e.app.page(annonces)).not.toContain(E.nom);
    expect(e.app.journal()).not.toMatch(/message refusé|Uncaught|TypeError|ReferenceError/);
  });
});
