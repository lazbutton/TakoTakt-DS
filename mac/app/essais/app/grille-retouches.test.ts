// Les retouches du socle (S85), avec de vrais événements : la tête de lecture qui bouge sans rien remettre en page, les
// traits de la boucle, sa loupe sur la fenêtre du rouleau, une piste coupée dont on joue une note ; puis, avec le vrai
// moteur, le départ ouvert du menu du projet, qui ne redemande pas ce qu'on a dit abandonner. Sans écran :
// essais/unitaires/grille-retouches.test.ts. Les zones contre les planches : grille-vues.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { CADRE } from '../../src/interface/textes/cadre';
import { ROULEAU } from '../../src/interface/textes/composer-complet';
import { DEPART } from '../../src/interface/textes/depart';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { ouvrirLaGrille, type Grille } from './grille';
import { s, toutFermer } from './parcours';

const T = FENETRE;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-retouches-${process.pid}`);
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

  const lire = <R>(code: string): Promise<R> => g.executer<R>(code);
  const image = (): Promise<unknown> =>
    lire('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
  async function ouvrir(vue: string): Promise<void> {
    expect(await g.ouvrir(vue, 1440, 900)).toBe(false);
    await g.executer(POSEE);
  }
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  const position = (pas: string): string =>
    `window.galerie.dire([{ type: 'position', lecture: 1, mesure: 0, temps: 0, pas: 0, pas_morceau: ${pas}, accord: 0,
      scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }]);`;

  it('la tête de lecture avance sans rien remettre en page, sur des pixels entiers', async () => {
    await ouvrir('grille-Socle');
    await g.commande('Performance.enable');
    const misesEnPage = async (): Promise<number> => {
      const { metrics } = await g.commande<{ metrics: { name: string; value: number }[] }>('Performance.getMetrics');
      return metrics.find((m) => m.name === 'LayoutCount')?.value ?? NaN;
    };
    await lire(`(async () => { ${position('8')} await new Promise((ok) => requestAnimationFrame(ok)); })()`);
    await image();
    const avant = await misesEnPage();
    // Trente images dans le même pas : elle seule bouge.
    const places = await lire<number[]>(`(async () => {
      const places = [];
      for (let i = 0; i < 30; i++) {
        ${position('8 + i / 31')}
        await new Promise((ok) => requestAnimationFrame(ok));
        places.push(new DOMMatrix(getComputedStyle(${q('.boucle .lecture')}).transform).e);
      }
      return places;
    })()`);
    // Menée par « left », elle en demandait une à chaque image, et la fenêtre entière était repeinte.
    expect((await misesEnPage()) - avant).toBeLessThanOrEqual(2);
    expect(places.every((x) => Number.isInteger(x))).toBe(true);
    expect((places.at(-1) ?? 0) - (places[0] ?? 0)).toBeGreaterThanOrEqual(17);
    // À sa place : au pas 9 de la boucle, par-dessus le temps.
    const [tete, temps] = await lire<[number, number]>(`(() => {
      const milieu = (r) => r.x + r.width / 2;
      const t = ${q('.boucle .regle')}.getBoundingClientRect();
      return [milieu(${q('.boucle .lecture')}.getBoundingClientRect()), t.x + (t.width * (8 + 29 / 31)) / 64];
    })()`);
    expect(Math.abs(tete - temps)).toBeLessThanOrEqual(1);
  });

  it('une miniature a trois traits au plus par mesure ; une frappe n’en redessine que les siens', async () => {
    await ouvrir('grille-Composer');
    await lire(`outils.atelier.faire({ op: 'poser_pas', tranche: 4, rang: 0, pas: Array.from({ length: 512 }, (_, i) => (
      { reglages: { 'frappe.actif': 1, 'frappe.velocite': [100, 72, 45][i % 3] }, verrous: {} })) }), true`);
    await image();
    const traits = await lire<number[]>(
      `[...document.querySelectorAll('.boucle .mini svg')].map((m) => m.querySelectorAll('path, rect').length)`,
    );
    expect(traits).toHaveLength(5);
    expect(traits[4]).toBe(12);
    for (const n of traits) expect(n).toBeLessThanOrEqual(12);
    // Ce que change une frappe dans toute la boucle : son trait, et celui de sa nouvelle force.
    const touches = await lire<string[]>(`(async () => {
      const vus = new Set();
      const o = new MutationObserver((l) => l.forEach((m) => vus.add([...document.querySelectorAll('.boucle path')].indexOf(m.target))));
      o.observe(${q('.boucle')}, { subtree: true, childList: true, attributes: true, characterData: true });
      outils.atelier.regler({ tranche: 4, rang: 36, id: 'frappe.velocite' }, 45);
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      o.disconnect();
      return [...vus].sort();
    })()`);
    expect(touches).toHaveLength(2);
    expect(touches).not.toContain(-1);
    await g.photographier(join(DOSSIER, 'batterie-pleine.png'));
  });

  it('en complet, la loupe entoure ce que montre le rouleau : quatre, deux ou une mesure', async () => {
    await ouvrir('grille-ComposerComplet');
    /** Les mesures qu'entoure la loupe, et celles que la règle met en blanc. */
    const entourees = (): Promise<{ loupe: number[]; regle: string[] }> =>
      lire(`(() => {
        const t = ${q('.boucle .regle')}.getBoundingClientRect();
        const l = ${q('.boucle .loupe')}.getBoundingClientRect();
        const une = t.width / 4;
        const loupe = [0, 1, 2, 3].filter((k) => l.left <= t.x + k * une && l.right >= t.x + (k + 1) * une);
        return { loupe, regle: [...document.querySelectorAll('.boucle .regle .ici')].map((b) => b.innerText.trim()) };
      })()`);
    const voir = (rang: number): Promise<void> =>
      cliquer(`${nomme(ROULEAU.voirCombien)} [role=radio]:nth-child(${rang})`);
    expect(await entourees()).toEqual({ loupe: [0, 1, 2, 3], regle: [] });
    await voir(2);
    expect(await entourees()).toEqual({ loupe: [0, 1], regle: ['1', '2'] });
    await cliquer(nomme(ROULEAU.apres));
    expect(await entourees()).toEqual({ loupe: [2, 3], regle: ['3', '4'] });
    await g.photographier(join(DOSSIER, 'loupe-deux.png'));
    await voir(1);
    await cliquer(nomme(T.boucle.regarder(2)));
    expect(await entourees()).toEqual({ loupe: [1], regle: ['2'] });
    // La fenêtre est à chaque piste : la basse a gardé ses quatre mesures.
    await cliquer(nomme(T.boucle.choisir('Basse')));
    expect((await entourees()).loupe).toEqual([0, 1, 2, 3]);
  });

  it('une note jouée sur une piste coupée : la fenêtre dit pourquoi on n’entend rien', async () => {
    await ouvrir('grille-Socle');
    const jouer = (tranche: number): Promise<unknown> =>
      lire(`window.galerie.dire([{ type: 'note_jouee', tranche: ${tranche}, note: 60, velocite: 100, midi: 0, lecture: 0,
        pas_morceau: 0 }]), true`);
    const annonces = (): Promise<string> => lire(`${q('.annonces')}.innerText.trim()`);
    await jouer(1);
    await image();
    expect(await annonces()).toBe('');
    await cliquer(`.couper${nomme(CADRE.pistes.couper('Basse'))}`);
    await jouer(1);
    await image();
    expect(await annonces()).toBe(T.silences.coupee('Basse'));
    await g.photographier(join(DOSSIER, 'coupee.png'));
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  const feuille = (g: Grille, nom: string | null): Promise<unknown> =>
    g.attendre(`la feuille ${nom}`, `(${q('[data-feuille]')}?.dataset.feuille ?? null) === ${s(nom)}`);
  const titre = (g: Grille): Promise<string> => g.app.page(`${q('header .projet .nom')}.innerText`);
  /** Le menu du projet, puis cette entrée. */
  async function menu(g: Grille, entree: string): Promise<void> {
    const option = `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(entree)})`;
    await g.toucher(CADRE.barre.projet(await titre(g)));
    await g.attendre('le menu du projet', `${option} !== undefined`);
    await g.app.page(`${option}.click()`);
  }

  it('le menu du projet ouvre le départ ; ce qu’on y a dit abandonner ne se redemande qu’une fois revenu', async () => {
    const g = await ouvrirLaGrille('retouches-depart');
    const nom = await titre(g);
    await g.toucher(CADRE.pistes.couper('Basse'));

    // « Annuler » (la réponse, sans une autre d'avance) : on reste au projet.
    await menu(g, T.barre.depart);
    await g.app.page(`window.atelier.fichiers.recents().then(() => new Promise((ok) => setTimeout(ok, 50)))`);
    expect((await g.ou()).feuille).toBeNull();

    // « Abandonner » : le départ. Échap rend le projet, qui se défend de nouveau.
    await g.app.demander({ faire: 'dialogues', chemins: ['abandonner'] });
    await menu(g, T.barre.depart);
    await feuille(g, 'depart');
    await g.photo('depart');
    await g.touche('Escape');
    await feuille(g, null);
    await g.touche('n', { metaKey: true });
    await g.app.page(`window.atelier.fichiers.recents().then(() => new Promise((ok) => setTimeout(ok, 50)))`);
    expect(await titre(g)).toBe(nom);

    // De nouveau au départ, et cette fois un choix : aucune réponse n'attend, une question laisserait tout en place.
    await g.app.demander({ faire: 'dialogues', chemins: ['abandonner'] });
    await menu(g, T.barre.depart);
    await feuille(g, 'depart');
    await g.toucher(DEPART.nouveau.titre);
    await feuille(g, null);
    expect(await titre(g)).toBe(CADRE.sansTitre);
    await g.sansReproche();
  });

  it('au clavier du Mac, sur une piste coupée : le moteur redit la note, la fenêtre dit qu’on ne l’entend pas', async () => {
    const g = await ouvrirLaGrille('retouches-coupee');
    await g.choisir(1);
    await g.toucher(CADRE.pistes.couper('Basse'));
    await g.app.page(`['keydown', 'keyup'].forEach((t) =>
      window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyD', key: 'd', bubbles: true, cancelable: true })))`);
    await g.attendre('l’annonce', `${q('.annonces')}.innerText.includes(${s(T.silences.coupee('Basse'))})`);
    await g.sansReproche();
  });
});
