// Les composants dans une vraie page : la galerie, fenêtre cachée, maniée par de vrais événements (souris
// et clavier du protocole de débogage). Les gestes de la cellule, un par un ; tout le reste au clavier ;
// l'écart avec les maquettes ; les images que tient la boucle.
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, VUES, type GalerieOuverte } from '../../outils/galerie';
import { reglage, versNorme, type IdReglage } from '../../src/gen/registre';
import { TEXTES_COMPOSANTS, TEXTES_GALERIE } from '../../src/interface/textes/composants';
import { comparerAMaquette } from '../captures/comparer';

const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `galerie-${process.pid}`);

interface Changement {
  id: string;
  valeur: number;
  geste: number;
}

let g: GalerieOuverte;

beforeAll(async () => {
  rmSync(DOSSIER, { recursive: true, force: true });
  mkdirSync(DOSSIER, { recursive: true });
  await construireGalerie(DOSSIER);
  g = await lancerGalerie(DOSSIER);
});
afterAll(async () => {
  await g.fermer();
});
afterEach(async () => {
  expect(await g.erreurs()).toEqual([]);
});

const choix = `[aria-label="${TEXTES_GALERIE.piste}"]`;
const familles = `[aria-label="${TEXTES_GALERIE.elements.familles}"]`;
const cellule = (id: string): string => `[data-reglage="${id}"] > .plaque`;
const valeur = (id: IdReglage): Promise<number> => g.executer(`window.galerie.etat.lire(${JSON.stringify(id)})`);
/** Ce que les composants ont demandé depuis la dernière fois. */
const journal = (): Promise<Changement[]> => g.executer('window.galerie.etat.journal.splice(0)');
const poser = (id: IdReglage, v: number): Promise<void> =>
  g.executer(`void (window.galerie.etat.valeurs[${JSON.stringify(id)}] = ${v})`);
const focus = (selecteur: string): Promise<void> =>
  g.executer(`document.querySelector(${JSON.stringify(selecteur)}).focus()`);
const attribut = (selecteur: string, nom: string): Promise<string | null> =>
  g.executer(`document.querySelector(${JSON.stringify(selecteur)}).getAttribute(${JSON.stringify(nom)})`);
const texte = (selecteur: string): Promise<string> =>
  g.executer(`document.querySelector(${JSON.stringify(selecteur)}).innerText`);
const compter = (selecteur: string): Promise<number> =>
  g.executer(`document.querySelectorAll(${JSON.stringify(selecteur)}).length`);

/** Laisse passer n images. */
const images = (n: number): Promise<void> =>
  g.executer(
    `(async () => { for (let i = 0; i < ${n}; i++) await new Promise((ok) => requestAnimationFrame(ok)); })()`,
  );

describe('la cellule', () => {
  beforeAll(async () => {
    expect(await g.ouvrir('elements')).toBe(false); // la fenêtre reste cachée
  });
  const P = 'osc3.position';
  afterEach(async () => {
    await g.touche('Escape');
    await poser(P, 40);
    await journal();
  });

  it('se glisse : de côté ou vers le haut, d’un seul geste', async () => {
    await poser(P, 40);
    const [x, y] = await g.milieu(cellule(P));
    await g.glisser([
      [x, y],
      [x + 10, y],
      [x + 20, y],
      [x + 20, y - 20],
    ]);
    expect(await valeur(P)).toBe(60);
    const faits = await journal();
    expect(faits.map((c) => c.valeur)).toEqual([45, 50, 60]);
    expect(new Set(faits.map((c) => c.geste)).size).toBe(1);
    await g.glisser([
      [x, y],
      [x - 20, y],
    ]);
    const [autre] = await journal();
    expect(autre?.valeur).toBe(50);
    expect(autre?.geste).not.toBe(faits[0]?.geste);
  });

  it('se glisse dix fois plus fin avec Maj', async () => {
    await poser(P, 40);
    const [x, y] = await g.milieu(cellule(P));
    await g.glisser(
      [
        [x, y],
        [x + 20, y],
      ],
      { maj: true },
    );
    expect(await valeur(P)).toBe(41);
  });

  it('ne change pas d’un simple clic : elle se prend', async () => {
    const [x, y] = await g.milieu(cellule(P));
    await g.cliquer(x, y);
    expect(await journal()).toEqual([]);
    expect(await attribut(cellule(P), 'class')).toContain('tenue');
    // Un tremblement de deux pixels n'est pas un glissé.
    await g.glisser([
      [x, y],
      [x + 2, y - 2],
    ]);
    expect(await journal()).toEqual([]);
  });

  it('rend la valeur par défaut d’un Option-clic', async () => {
    const [x, y] = await g.milieu(cellule('filtre1.env'));
    expect(await valeur('filtre1.env')).toBe(7);
    await g.cliquer(x, y, 1, { option: true });
    expect(await valeur('filtre1.env')).toBe(0);
    expect((await journal()).length).toBe(1);
  });

  it('se tape après un double clic : Entrée pose, Échap renonce, l’incompréhensible se refuse', async () => {
    const C = 'filtre1.coupure';
    const champ = `[data-reglage="${C}"] input`;
    await poser(C, 3355);
    const [x, y] = await g.milieu(cellule(C));
    const ouvrir = async (): Promise<void> => {
      await g.cliquer(x, y, 2);
      expect(await compter(champ)).toBe(1);
    };
    await ouvrir();
    await g.ecrire('1,2 kHz');
    await g.touche('Enter');
    expect(await valeur(C)).toBe(1200);
    expect(await texte(cellule(C))).toContain('1.2');
    expect(await compter(champ)).toBe(0);
    // Le focus revient à la cellule : les flèches y vont tout de suite.
    await g.touche('ArrowUp');
    expect(await valeur(C)).toBeGreaterThan(1200);
    await poser(C, 3355);
    await journal();

    await ouvrir();
    await g.ecrire('500');
    await g.touche('Escape');
    expect(await valeur(C)).toBe(3355);

    // Rien de changé : la valeur garde ses décimales, que l'écran arrondit à 3,4 kHz.
    await ouvrir();
    await g.touche('Enter');
    expect(await valeur(C)).toBe(3355);

    await ouvrir();
    await g.ecrire('beaucoup');
    await g.touche('Enter');
    expect(await compter(`${champ}[aria-invalid="true"]`)).toBe(1);
    expect(await journal()).toEqual([]);
    await g.touche('Escape');
    expect(await compter(champ)).toBe(0);
  });

  it('se règle aux flèches ; une touche tenue ne fait qu’un geste', async () => {
    await poser(P, 40);
    await focus(cellule(P));
    await g.touche('ArrowUp');
    await g.touche('ArrowRight', { maj: true });
    await g.touche('ArrowLeft');
    await g.touche('PageUp');
    expect((await journal()).map((c) => c.valeur)).toEqual([41, 41.1, 40.1, 50.1]);
    await g.touche('End');
    expect(await valeur(P)).toBe(100);
    await g.touche('Home');
    expect(await valeur(P)).toBe(0);
    await journal();
    await g.touche('ArrowUp');
    await g.touche('ArrowUp', { repetee: true });
    await g.touche('ArrowUp', { repetee: true });
    const tenue = await journal();
    expect(tenue.map((c) => c.valeur)).toEqual([1, 2, 3]);
    expect(new Set(tenue.map((c) => c.geste)).size).toBe(1);
    await g.touche('Delete');
    expect(await valeur(P)).toBe(reglage(P).defaut);
  });

  it('suit la molette quand on la tient, et seulement alors', async () => {
    await poser(P, 40);
    const [x, y] = await g.milieu(cellule(P));
    await g.rouler(x, y, -40);
    expect(await valeur(P)).toBe(40);
    await g.cliquer(x, y);
    await g.rouler(x, y, -40);
    expect(await valeur(P)).toBe(42);
  });

  it('ouvre la liste de ses choix, au double clic ou par Entrée', async () => {
    const D = 'lfo2.division';
    // Seize, et les trois d'après : 16 bars, 5/16, 7/16.
    const COMBIEN = 19;
    const choix = `[data-reglage="${D}"] [role=option]`;
    await poser(D, 3);
    const [x, y] = await g.milieu(cellule(D));
    await g.cliquer(x, y, 2);
    expect(await compter(choix)).toBe(COMBIEN);
    await g.touche('ArrowDown');
    await g.touche('ArrowDown');
    await g.touche('Enter');
    expect(await valeur(D)).toBe(5);
    expect(await texte(cellule(D))).toContain('1/4');
    expect(await compter(choix)).toBe(0);
    await g.touche('Enter');
    expect(await compter(choix)).toBe(COMBIEN);
    await g.touche('Escape');
    expect(await compter(choix)).toBe(0);
    expect(await valeur(D)).toBe(5);
    // Un clic ailleurs la ferme aussi.
    await g.touche('Enter');
    await g.cliquer(720, 40);
    await images(2); // le navigateur prévient à l'image suivante
    expect(await compter(choix)).toBe(0);
    // Une bascule bascule.
    await focus(cellule('lfo2.synchro'));
    await g.touche('Enter');
    expect(await valeur('lfo2.synchro')).toBe(1);
    expect(await attribut(cellule('lfo2.synchro'), 'aria-checked')).toBe('true');
  });

  it('dit sa valeur aux lecteurs d’écran', async () => {
    await poser('filtre1.coupure', 3300);
    expect(await attribut(cellule('filtre1.coupure'), 'aria-valuetext')).toBe(
      `3.3\u202fkHz, ${TEXTES_COMPOSANTS.cellule.modulee}`,
    );
    expect(await attribut(cellule('filtre1.coupure'), 'aria-label')).toBe('Cutoff');
    expect(await attribut(cellule('filtre1.coupure'), 'aria-valuemax')).toBe('20000');
  });
});

describe('les autres composants', () => {
  beforeAll(async () => {
    await g.ouvrir('elements');
  });
  afterEach(async () => {
    await journal();
  });

  it('un point de l’enveloppe suit le doigt, dans ses deux réglages', async () => {
    const point = `[aria-label="${TEXTES_COMPOSANTS.enveloppe.declin}"]`;
    const [x, y] = await g.milieu(`[data-essai=modules] ${point}`);
    const avant = [await valeur('env_ampli.declin'), await valeur('env_ampli.maintien')];
    await g.glisser([
      [x, y],
      [x + 30, y + 10],
    ]);
    const [xa, ya] = await g.milieu(`[data-essai=modules] ${point}`);
    expect(Math.abs(xa - x - 30)).toBeLessThan(0.6);
    expect(Math.abs(ya - y - 10)).toBeLessThan(0.6);
    expect(await valeur('env_ampli.declin')).toBeGreaterThan(avant[0] ?? 0);
    expect(await valeur('env_ampli.maintien')).toBeLessThan(avant[1] ?? 0);
    const faits = await journal();
    expect(new Set(faits.map((c) => c.geste)).size).toBe(1);
    // Aux flèches : de côté le déclin, de haut en bas le maintien.
    await focus(`[data-essai=modules] ${point}`);
    await g.touche('ArrowUp');
    await g.touche('ArrowRight');
    expect((await journal()).map((c) => c.id)).toEqual(['env_ampli.maintien', 'env_ampli.declin']);
  });

  it('une enveloppe dont l’échelle s’adapte la fige pendant qu’on tient un point', async () => {
    const point = `.trois [aria-label="${TEXTES_COMPOSANTS.enveloppe.relache}"]`;
    const [x, y] = await g.milieu(point);
    await g.commande('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x - 40, y, button: 'left', buttons: 1 });
    const [tenu] = await g.milieu(point);
    expect(Math.abs(tenu - x + 40)).toBeLessThan(0.6);
    await g.commande('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: x - 40,
      y,
      button: 'left',
      clickCount: 1,
    });
    const [lache] = await g.milieu(point);
    expect(lache).toBeGreaterThan(tenu + 5);
  });

  it('le point d’un filtre règle la coupure de côté, la résonance de haut en bas', async () => {
    await poser('filtre1.coupure', 3300);
    await poser('filtre1.reso', 20);
    const point = `[aria-label="${TEXTES_GALERIE.modules.filtre(1)}"]`;
    const [x, y] = await g.milieu(point);
    await g.glisser([
      [x, y],
      [x - 50, y],
    ]);
    const coupure = await valeur('filtre1.coupure');
    expect(coupure).toBeLessThan(3000);
    expect(Math.abs((await g.milieu(point))[0] - x + 50)).toBeLessThan(0.6);
    expect(await valeur('filtre1.reso')).toBe(20);
    await g.glisser([
      [x - 50, y],
      [x - 50, y - 30],
    ]);
    expect(await valeur('filtre1.reso')).toBe(50);
    expect(versNorme(reglage('filtre1.coupure'), await valeur('filtre1.coupure'))).toBeCloseTo(
      versNorme(reglage('filtre1.coupure'), coupure),
      6,
    );
  });

  it('le curseur suit le doigt, se tape et se règle au clavier', async () => {
    const curseur = '.fader [role=slider]';
    const [x, y] = await g.milieu(curseur);
    await g.glisser([
      [x, y],
      [x, y - 30],
    ]);
    const [fait] = await journal();
    // 124 pixels de course : 30 de plus que −6 dB (0,66) sur la réglette.
    expect(versNorme(reglage('tranche.volume'), fait?.valeur ?? 0)).toBeCloseTo(0.66 + 30 / 124, 6);
    await g.touche('Enter');
    await g.ecrire('-12');
    await g.touche('Enter');
    expect((await journal())[0]?.valeur).toBe(-12);
    await g.touche('ArrowDown');
    expect((await journal())[0]?.valeur).toBeLessThan(-12);
    expect(await attribut(curseur, 'aria-label')).toBe(`Volume, ${TEXTES_GALERIE.elements.sortie}`);
  });

  it('le clavier joue au doigt, en glissant, et aux touches', async () => {
    const clavier = `[aria-label="${TEXTES_COMPOSANTS.clavier}"]`;
    const c = await g.executer<{ x: number; y: number }>(
      `(({ x, y }) => ({ x, y }))(document.querySelector('${clavier}').getBoundingClientRect())`,
    );
    const pas = 600 / 29;
    await g.glisser([
      [c.x + pas * 0.5, c.y + 100],
      [c.x + pas * 1.5, c.y + 100],
    ]);
    expect((await journal()).map((e) => [e.id, e.valeur])).toEqual([
      ['jouer', 36],
      ['relacher', 36],
      ['jouer', 38],
      ['relacher', 38],
    ]);
    await focus(clavier);
    await g.touche('ArrowRight');
    await g.touche('Enter');
    expect((await journal()).map((e) => [e.id, e.valeur])).toEqual([
      ['jouer', 39],
      ['relacher', 39],
    ]);
  });

  it('la molette de hauteur revient au milieu quand on la lâche', async () => {
    const [x, y] = await g.milieu(`[aria-label="${TEXTES_GALERIE.molettes[0]}"]`);
    await g.glisser([
      [x, y],
      [x, y - 19],
    ]);
    expect((await journal()).map((e) => e.valeur)).toEqual([0.75, 0.5]);
  });

  it('un choix, une liste et un tableau se parcourent aux flèches', async () => {
    await focus(`${choix} [aria-checked=true]`);
    await g.touche('ArrowRight');
    expect(await texte(`${choix} [aria-checked=true]`)).toBe('Bass');
    expect(await g.executer('document.activeElement.innerText')).toBe('Bass');
    await focus(`${familles} [aria-selected=true]`);
    await g.touche('End');
    expect(await texte(`${familles} [aria-selected=true]`)).toContain(TEXTES_GALERIE.elements.lignes[3][0]);
    await focus('table [aria-selected=true]');
    await g.touche('ArrowDown');
    await g.touche(' ');
    expect(await compter('table tr:nth-child(2) [aria-checked=true]')).toBe(1);
    await g.touche('Enter');
    expect(await journal()).toMatchObject([{ id: 'ouvrir', valeur: 1 }]);
  });

  it('les dessins prennent la teinte de la piste dès qu’on en change', async () => {
    // Le nombre de pixels d'une teinte sur la toile de l'onde.
    const pixels = (rvb: readonly number[]): Promise<number> =>
      g.executer(`(async () => {
        for (let i = 0; i < 6; i++) await new Promise((ok) => requestAnimationFrame(ok));
        // Une copie : relire la toile elle-même la ferait passer au processeur.
        const t = document.querySelector('[data-essai=modules] canvas');
        const c = new OffscreenCanvas(t.width, t.height).getContext('2d', { willReadFrequently: true });
        c.drawImage(t, 0, 0);
        const d = c.getImageData(0, 0, t.width, t.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 250 && ${JSON.stringify(rvb)}.every((v, k) => Math.abs(d[i + k] - v) < 4)) n++;
        return n;
      })()`);
    const piste = (nom: string): Promise<void> =>
      g.executer(`[...document.querySelectorAll('${choix} button')].find((b) => b.innerText === '${nom}').click()`);
    await piste('Chords');
    expect(await pixels([0xf7, 0x73, 0xad])).toBeGreaterThan(100);
    await piste('Arp');
    expect(await pixels([0x4a, 0xc6, 0x8c])).toBeGreaterThan(100);
    expect(await pixels([0xf7, 0x73, 0xad])).toBe(0);
  });
});

describe('tout se fait au clavier', () => {
  it('Tab va à chaque élément qu’on touche, qui a un nom et montre son focus', async () => {
    await g.ouvrir('elements');
    const attendus = await g.executer<number>(
      `[...document.querySelectorAll('button, a, input, [tabindex]')].filter((e) => e.tabIndex >= 0 && !e.disabled).length`,
    );
    const vus = new Set<number>();
    for (let i = 0; i < attendus; i++) {
      await g.touche('Tab');
      const ici = await g.executer<{ n: number; nom: string; anneau: boolean; quoi: string }>(`(() => {
        const e = document.activeElement;
        e.dataset.vu ??= String((window.vus = (window.vus ?? 0) + 1));
        const s = getComputedStyle(e);
        const cadre = getComputedStyle(e.closest('label') ?? e);
        return {
          n: Number(e.dataset.vu),
          nom: (e.getAttribute('aria-label') ?? e.innerText).trim(),
          // L'anneau, ou le cadre blanc d'une cellule tenue et du champ de recherche, ou le curseur cerclé.
          anneau: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 1.5) ||
            (/252, 252, 255/.test(cadre.boxShadow)) || e.querySelector('svg.tenu') !== null,
          quoi: e.outerHTML.slice(0, 120),
        };
      })()`);
      vus.add(ici.n);
      expect(ici.nom, ici.quoi).not.toBe('');
      expect(ici.anneau, `${ici.nom} : ${ici.quoi}`).toBe(true);
    }
    expect(vus.size).toBe(attendus);
    expect(attendus).toBeGreaterThan(60);
  });

  it('aucun bouton sans nom, aucune cible de moins de 20 pixels', async () => {
    const fautes = await g.executer<string[]>(`[...document.querySelectorAll('button, [role=slider], [role=switch]')]
      .filter((e) => {
        const c = e.getBoundingClientRect();
        const plus = getComputedStyle(e, '::after');
        const debord = plus.content !== 'none' && plus.position === 'absolute' ? -parseFloat(plus.top) : 0;
        const nom = (e.getAttribute('aria-label') ?? e.innerText).trim();
        return nom === '' || Math.min(c.width, c.height) + 2 * Math.max(debord, 0) < 20;
      })
      .map((e) => e.outerHTML.slice(0, 160))`);
    expect(fautes).toEqual([]);
  });
});

describe('la boucle d’image', () => {
  it('trente dessins animés tiennent 60 images par seconde', async () => {
    const IMAGES = 240;
    await g.ouvrir('cadence');
    // Le temps de calcul du fil de la page, pas celui de l'horloge : une machine chargée n'y change rien.
    await g.commande('Performance.enable', { timeDomain: 'threadTicks' });
    const calcul = async (): Promise<number> => {
      const { metrics } = await g.commande<{ metrics: { name: string; value: number }[] }>('Performance.getMetrics');
      return (metrics.find((m) => m.name === 'TaskDuration')?.value ?? NaN) * 1000;
    };
    let sautees = Infinity;
    // Les images sautées se comptent à l'heure de l'écran, qu'une machine chargée fait mentir (d'autres
    // sessions qui compilent, la machine virtuelle de la CI, sans carte graphique). Elles ne sont
    // comptées que sur demande, machine calme : « make -C mac cadence » (ATELIER_CADENCE=1), trois
    // essais, et il en faut un sans faute. Le temps de calcul par image, lui, fait foi partout.
    const ecranFiable = process.env['ATELIER_CADENCE'] === '1';
    for (let essai = 0; essai < (ecranFiable ? 3 : 1) && sautees > 0; essai++) {
      const avant = await calcul();
      const r = await g.executer<{ heures: number[]; images: number; dessins: number }>(`(async () => {
        const avant = { ...window.galerie.compte };
        const heures = [];
        for (let i = 0; i < ${IMAGES}; i++) heures.push(await new Promise((ok) => requestAnimationFrame(ok)));
        const { images, dessins } = window.galerie.compte;
        return { heures, images: images - avant.images, dessins: dessins - avant.dessins };
      })()`);
      const parImage = ((await calcul()) - avant) / IMAGES;
      // Une image de la boucle par image de l'écran, et chacun des trente dessins, une fois, dans chacune.
      expect(r.images).toBe(IMAGES);
      expect(r.dessins).toBe(30 * IMAGES);
      // La moitié de ce que dure une image à 60 par seconde (16,7 ms) : il reste de quoi faire le reste.
      expect(parImage).toBeGreaterThan(0);
      expect(parImage).toBeLessThan(8);
      sautees = r.heures
        .slice(1)
        .reduce((s, t, i) => s + Math.max(0, Math.round((t - (r.heures[i] ?? t)) / (1000 / 60)) - 1), 0);
    }
    expect(ecranFiable ? sautees : 0).toBe(0);
  });

  it('ne tourne pas quand rien ne bouge', async () => {
    await g.ouvrir('elements');
    await images(10);
    const compte = (): Promise<number> => g.executer('window.galerie.compte.images');
    const avant = await compte();
    await images(30);
    expect(await compte()).toBe(avant);
  });
});

describe('l’écart avec les maquettes', () => {
  // La part de pixels qui diffèrent, zone par zone (outils/galerie.ts). Les planches ne jugent plus
  // (mac/PLAN-SIMPLE.md) : elles sont en français, l'écran en anglais. L'écart se relève, avec un « ! » devant ce qui
  // passe l'ancienne tolérance, comme dans compo-vues.
  const RELEVE = join(DOSSIER, '..', '..', 'ecarts-galerie.txt');
  beforeAll(() => writeFileSync(RELEVE, ''));
  const PERMIS: Readonly<Record<string, number>> = {
    'le module agrandi': 0.005,
    Filtres: 0.005,
    'un spectre (Accords)': 0.01,
    'le spectre du général': 0.015,
  };
  it.each(VUES)('$vue contre $planche.png', async ({ vue, planche, hauteur, zones }) => {
    await g.ouvrir(vue, 1440, hauteur);
    const photo = join(DOSSIER, `${vue}.png`);
    await g.photographier(photo, 1440, hauteur);
    for (const [nom, zone] of Object.entries(zones)) {
      const r = comparerAMaquette(photo, planche, { zone, ecarts: join(DOSSIER, 'ecarts', `${vue}-${nom}.png`) });
      expect(Number.isFinite(r.part), `${planche}, ${nom}`).toBe(true);
      const permis = PERMIS[nom] ?? 0.0025;
      const pc = (r.part * 100).toFixed(2).replace('.', ',');
      appendFileSync(RELEVE, `${r.part >= permis ? '! ' : ''}${planche}, ${nom} : ${pc} %\n`);
    }
  });
});
