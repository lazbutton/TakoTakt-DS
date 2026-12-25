// Les retouches du socle (S85), avec de vrais événements : une piste coupée dont on joue une note ; puis, avec le vrai
// moteur, le départ ouvert du menu du projet, qui ne redemande pas ce qu'on a dit abandonner. Sans écran :
// essais/unitaires/grille-retouches.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { CADRE } from '../../src/interface/textes/cadre';
import { COMPO_PISTES } from '../../src/interface/textes/compo-pistes';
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
  it('une note jouée sur une piste coupée : la fenêtre dit pourquoi on n’entend rien', async () => {
    await ouvrir('grille-Socle');
    const jouer = (tranche: number): Promise<unknown> =>
      lire(`window.galerie.dire([{ type: 'note_jouee', tranche: ${tranche}, note: 60, velocite: 100, midi: 0, lecture: 0,
        pas_morceau: 0 }]), true`);
    const annonces = (): Promise<string> => lire(`${q('.annonces')}.innerText.trim()`);
    await jouer(1);
    await image();
    expect(await annonces()).toBe('');
    await cliquer(`section [data-tranche="1"] ${nomme(COMPO_PISTES.couper('Basse'))}`);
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
    await g.toucher(COMPO_PISTES.couper('Basse'));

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
    await g.toucher(COMPO_PISTES.couper('Basse'));
    await g.app.page(`['keydown', 'keyup'].forEach((t) =>
      window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyD', key: 'd', bubbles: true, cancelable: true })))`);
    await g.attendre('l’annonce', `${q('.annonces')}.innerText.includes(${s(T.silences.coupee('Basse'))})`);
    await g.sansReproche();
  });
});
