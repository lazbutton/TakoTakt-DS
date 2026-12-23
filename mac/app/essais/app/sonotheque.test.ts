// L'écran Sonothèque. Avec le vrai moteur, dans l'app construite : les sons y sont, sans le dépôt à côté ; écouter
// n'écrit rien, charger écrit ; « Garder » survit à la fermeture ; « Poussés » à l'import. Avec deux cents sons
// inventés (la galerie) : la liste, les filtres, la recherche et la carte.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { reglage } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { IMPORTER } from '../../src/interface/textes/importer';
import { SONOTHEQUE as T } from '../../src/interface/textes/sonotheque';
import { entreesDe } from '../../src/interface/ecrans/sonotheque/catalogue';
import { lireIndex, lireProjet, valeurDe } from '../../src/modele';
import type { MessageDuMoteur } from '../../src/pont/api';
import { APP, attendreLaFin, lancerApp, montrerLInterface, vivant, type Lancee } from './lancer';

const DEMO = join(import.meta.dirname, '../../../contrats/vecteurs/import/demo.sds');
const BUILD = join(import.meta.dirname, '../../../build/essais-app');
const INDEX = lireIndex(readFileSync(join(import.meta.dirname, '../../../sons/index.json'), 'utf8'));
/** Les sons de la liste, hors kits : la version poussée est une version de sa ligne. */
const SONS = entreesDe(INDEX, []).filter((e) => e.son.famille !== 'kits').length;
const KITS = entreesDe(INDEX, [])
  .filter((e) => e.son.famille === 'kits')
  .map((e) => e.son);
const s = JSON.stringify;

const ouvertes: Lancee[] = [];
afterEach(() => {
  for (const app of ouvertes.splice(0)) if (vivant(app.processus.pid ?? 0)) app.processus.kill('SIGKILL');
});

/** Ce qu'il faut pour manier une page : la galerie ou l'app. */
interface Page {
  executer<T>(code: string): Promise<T>;
}

/** Attend que cette expression soit vraie : un fait, jamais une durée. */
const quand = <T>(p: Page, expression: string): Promise<T> =>
  p.executer<T>(`new Promise((ok) => {
    const voir = () => { const v = (${expression}); if (v) ok(v); else setTimeout(voir, 20); };
    voir();
  })`);

/** Le bouton (ou la puce, la cellule) de ce nom : son aria-label, sinon la première ligne de son texte. */
const BOUTON = `((nom) => [...document.querySelectorAll('button, [role=slider], [role=option]')].find(
  (b) => !b.disabled && (b.getAttribute('aria-label') ?? b.innerText.trim().split('\\n')[0]) === nom))`;
async function toucher(p: Page, nom: string): Promise<void> {
  await quand(p, `${BOUTON}(${s(nom)}) !== undefined`);
  await p.executer(`${BOUTON}(${s(nom)}).click()`);
}

const ligne = (nom: string): string => `document.querySelector('[role=row][aria-label=${s(nom)}]')`;
const taper = (p: Page, texte: string): Promise<unknown> =>
  p.executer(`(() => {
    const champ = document.querySelector('input[aria-label=${s(T.liste.chercher)}]');
    champ.value = ${s(texte)};
    champ.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
const cliquerLigne = (p: Page, nom: string, fois = 1): Promise<unknown> =>
  p.executer(`${ligne(nom)}.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: ${fois} }))`);
/** Le nombre de sons de la liste : la hauteur de ses lignes. */
const combien = (p: Page): Promise<number> =>
  p.executer<number>(`parseFloat(document.querySelector('[role=rowgroup]').style.height || '0') / 34`);
const compte = async (p: Page, n: number): Promise<void> => {
  await quand(p, `parseFloat(document.querySelector('[role=rowgroup]')?.style.height ?? '-1') === ${n * 34}`);
};
const texte = (p: Page): Promise<string> => p.executer('document.body.innerText');
const bandeau = `(document.querySelector('.bandeau span')?.innerText ?? '')`;

/** Les huit variations sont faites (le module n'est plus « occupé ») : leurs dessins. */
const variations = (p: Page): Promise<string[]> =>
  quand<string[]>(
    p,
    `(() => {
      const g = document.querySelector('[role=group][aria-label=${s(T.varier.titre)}]');
      return g?.getAttribute('aria-busy') === 'false' && [...g.querySelectorAll('path')].map((c) => c.getAttribute('d'));
    })()`,
  );
/** Ce qu'on lit à la case du son, en haut. */
const enHaut = (nom: string): string =>
  `document.querySelector('[aria-label=${s(CADRE.onglets.choisir(nom))}]') !== null`;
/** Le point de « Croiser », poussé à un coin : vingt pas de 5 % dans chaque sens. */
const auCoin = (p: Page, gaucheDroite: string, hautBas: string): Promise<unknown> =>
  p.executer(`(() => {
    const zone = document.querySelector('.croiser [role=application]');
    for (const key of [${s(gaucheDroite)}, ${s(hautBas)}])
      for (let i = 0; i < 20; i++) zone.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  })()`);

// --- L'app construite, avec le vrai moteur ------------------------------------------------------------------------

/** La démo est ouverte : on est revenu à la piste, avec ses onglets. */
const importee = (p: Page): Promise<unknown> =>
  quand(p, `${BOUTON}(${s(CADRE.onglets.noms.sonotheque)}) !== undefined`);

/** L'app devant une carte R4 qui porte la démo. */
async function ouvrir(nom: string, env: Record<string, string> = {}): Promise<{ app: Lancee; page: Page }> {
  const dossier = join(BUILD, `sono-volumes-${nom}-${process.pid}`);
  rmSync(dossier, { recursive: true, force: true });
  const projets = join(dossier, 'R4', 'takotakt', 'projets');
  mkdirSync(projets, { recursive: true });
  copyFileSync(DEMO, join(projets, 'demo.sds'));
  const app = lancerApp(nom, { ATELIER_RESTE: '1', ATELIER_VOLUMES: dossier, ...env });
  ouvertes.push(app);
  await app.resultat();
  await montrerLInterface(app, 'ancienne');
  await app.page(`(() => {
    window.recus = [];
    window.atelier.moteur.recevoir((lot) => window.recus.push(...lot));
  })()`);
  return { app, page: { executer: (code) => app.page(code) } };
}

const sansErreur = async (app: Lancee): Promise<void> => {
  const erreurs = (await app.page<MessageDuMoteur[]>('window.recus')).filter((m) => m.type === 'erreur');
  expect(erreurs).toEqual([]);
};

/** « Enregistrer sous » un fichier neuf (on attend son annonce) : ce que le projet écrit, sans la vue. */
let enregistrements = 0;
async function ecrit(app: Lancee, page: Page): Promise<{ texte: string; sansLaVue: unknown }> {
  const nom = `essai-${++enregistrements}`;
  const ou = join(app.dossier, `${nom}.atelier`);
  await app.demander({ faire: 'dialogues', chemins: [ou] });
  await app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', metaKey: true, shiftKey: true }))`);
  await quand(page, `document.body.innerText.includes(${s(CADRE.annonces.enregistre(nom))})`);
  const texte = readFileSync(ou, 'utf8');
  const sansLaVue = Object.fromEntries(Object.entries(JSON.parse(texte) as object).filter(([c]) => c !== 'ecran'));
  return { texte, sansLaVue };
}

describe('dans l’app construite', () => {
  it('les sons sont dans l’app : pas de dépôt à côté', () => {
    // Chaque son d'usine est un morceau de l'interface, chargé quand on en a besoin.
    const fichiers = readdirSync(join(APP, 'interface', 'assets'));
    for (const son of ['choeur', 'reese', 'flute_pousse']) {
      expect(
        fichiers.some((f) => f.startsWith(son) && f.endsWith('.js')),
        son,
      ).toBe(true);
    }
  });

  it('importe la démo : écoute sans rien écrire, cherche, filtre, charge et annule', async () => {
    const { app, page } = await ouvrir('sono-demo');
    await toucher(page, CADRE.pistes.importer);
    await toucher(page, IMPORTER.importer(1));
    await importee(page);
    const avant = await ecrit(app, page);

    await toucher(page, 'Arpège');
    await toucher(page, CADRE.onglets.noms.sonotheque);
    await quand(page, `${ligne('Brume')} !== null || document.querySelector('[role=row][data-son]') !== null`);
    await compte(page, SONS);
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'demo-1440.png') });

    // La recherche, les familles.
    await taper(page, 'brume');
    await quand(page, `${ligne('Brume')} !== null && document.querySelectorAll('[role=row][data-son]').length < 5`);
    await taper(page, '');
    await compte(page, SONS);
    await page.executer(`[...document.querySelectorAll('.filtres button')]
      .find((b) => b.innerText.startsWith(${s(T.familles.noms.basses)})).click()`);
    await compte(page, entreesDe(INDEX, []).filter((e) => e.son.famille === 'basses').length);
    await page.executer(`[...document.querySelectorAll('.filtres button')]
      .find((b) => b.innerText.startsWith(${s(T.familles.tous)})).click()`);
    await compte(page, SONS);

    // Écouter pendant que ça joue : le son s'entend, rien ne s'écrit.
    await toucher(page, CADRE.barre.lire);
    await quand(page, `window.recus.some((m) => m.type === 'position' && m.lecture === 1 && m.pas_morceau > 2)`);
    const annuler = `${BOUTON}(${s(CADRE.barre.annuler)}) !== undefined`;
    const annulable = await page.executer<boolean>(annuler);
    await taper(page, 'brume');
    await quand(page, `${ligne('Brume')} !== null`);
    await cliquerLigne(page, 'Brume');
    await quand(page, `${bandeau} === ${s(T.ecoute.bandeau('Brume'))}`);
    expect(await texte(page)).toContain(T.ecoute.marque);
    expect(await page.executer<boolean>(annuler)).toBe(annulable);
    expect((await ecrit(app, page)).sansLaVue).toEqual(avant.sansLaVue);
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'demo-ecoute.png') });

    // Échap rend celui de la piste.
    await page.executer(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
    await quand(page, `document.querySelector('.bandeau') === null`);
    expect((await ecrit(app, page)).sansLaVue).toEqual(avant.sansLaVue);

    // Un double clic charge : le son, le côté Atelier, le fader à 0 dB (et on le dit). Une annulation le reprend.
    await cliquerLigne(page, 'Brume', 2);
    await quand(page, `document.body.innerText.includes(${s(T.annonces.fader('Arpège'))})`);
    const charge = lireProjet((await ecrit(app, page)).texte);
    expect(charge.pistes[2]?.son.origine).toBe('nappes/brume');
    expect(valeurDe(charge, { tranche: 2, rang: 0, id: 'piste.cote' })).toBe(1);
    expect(valeurDe(charge, { tranche: 2, rang: 0, id: 'tranche.volume' })).toBe(0);
    expect(valeurDe(lireProjet(avant.texte), { tranche: 2, rang: 0, id: 'tranche.volume' })).toBeLessThan(0);
    await app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true }))`);
    expect((await ecrit(app, page)).sansLaVue).toEqual(avant.sansLaVue);

    // Le suivant de l'en-tête, puis la carte : un son par flèche.
    await toucher(page, CADRE.onglets.suivant);
    await quand(page, `document.querySelector('[aria-label=${s(CADRE.onglets.choisir('Chœur'))}]') === null`);
    await page.executer(`document.querySelector('[aria-label=${s(T.carte.etiquette)}]')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))`);
    await quand(page, `${bandeau} !== ''`);
    await sansErreur(app);
  });

  it('Varier : les mêmes huit pour la même graine ; écouter n’écrit rien, charger écrit la variation', async () => {
    const { app, page } = await ouvrir('sono-varier');
    await toucher(page, CADRE.onglets.noms.sonotheque);
    await compte(page, SONS);
    const avant = await ecrit(app, page);
    const ecouter = async (nom: string): Promise<string[]> => {
      await taper(page, nom);
      await quand(page, `${ligne(nom)} !== null`);
      await cliquerLigne(page, nom);
      await quand(page, `${bandeau} === ${s(T.ecoute.bandeau(nom))}`);
      return variations(page);
    };
    const brume = await ecouter('Brume');
    expect(brume).toHaveLength(8);
    expect(new Set(brume).size).toBeGreaterThan(4);
    expect(await ecouter('Reese')).not.toEqual(brume);
    // La même graine, le même départ : les mêmes huit.
    expect(await ecouter('Brume')).toEqual(brume);

    await toucher(page, T.varier.variation(3));
    await quand(page, enHaut(T.varier.variationDe('Brume', 3)));
    expect((await ecrit(app, page)).sansLaVue).toEqual(avant.sansLaVue);
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'varier.png') });
    // Écouter une variation n'en change pas le départ : les huit restent.
    expect(await variations(page)).toEqual(brume);

    await toucher(page, T.varier.encore);
    await quand(
      page,
      `document.querySelector('[role=group][aria-label=${s(T.varier.titre)}] path')?.getAttribute('d') !== ${s(brume[0] ?? '')}`,
    );
    const encore = await variations(page);
    expect(encore).not.toEqual(brume);

    await toucher(page, T.varier.variation(3));
    await quand(page, `${bandeau} !== ''`);
    await toucher(page, T.ecoute.charger);
    await quand(page, `document.querySelector('.bandeau') === null`);
    const charge = lireProjet((await ecrit(app, page)).texte);
    expect(charge.pistes[0]?.son.origine).toBe('nappes/brume');
    // La piste prend le nom de la variation, dans le projet aussi, et n'est « modifié » qu'une fois retouchée.
    const nom = T.varier.variationDe('Brume', 3);
    expect(charge.pistes[0]?.son.nom).toBe(nom);
    await quand(page, enHaut(nom));
    const marque = `document.querySelector('.entete .marque')?.textContent ?? ''`;
    expect(await page.executer(marque)).toBe('');
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'variation-chargee.png') });
    // Une variation de la variation dit encore de quel son elle vient.
    await variations(page);
    await toucher(page, T.varier.variation(5));
    await quand(page, enHaut(T.varier.variationDe('Brume', 5)));
    await toucher(page, T.ecoute.rendre);
    await page.executer(`(() => {
      const macro = document.querySelector('footer [role=slider], .dock [role=slider]');
      macro.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
      macro.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    })()`);
    await quand(page, `(${marque}) === ${s(T.ecoute.modifie)}`);
    await quand(page, enHaut(nom));
    await sansErreur(app);
  });

  it('Croiser : un coin rend son son ; en glissant, le mélange attend l’image', async () => {
    const { app, page } = await ouvrir('sono-croiser');
    await toucher(page, CADRE.onglets.noms.sonotheque);
    await compte(page, SONS);
    await taper(page, 'brume');
    await quand(page, `${ligne('Brume')} !== null`);
    await cliquerLigne(page, 'Brume', 2);
    await quand(page, enHaut('Brume'));
    const charge = await ecrit(app, page);

    // Le coin haut gauche est celui du départ : le son de la piste, ici tel que Brume l'écrit.
    await cliquerLigne(page, 'Brume');
    await quand(page, `${bandeau} !== ''`);
    await auCoin(page, 'ArrowLeft', 'ArrowUp');
    await quand(page, `${bandeau} === ${s(T.ecoute.bandeau(T.croiser.croisement))}`);
    await toucher(page, T.ecoute.charger);
    await quand(page, `document.querySelector('.bandeau') === null`);
    expect((await ecrit(app, page)).sansLaVue).toEqual(charge.sansLaVue);

    // Au milieu, un autre son.
    await auCoin(page, 'ArrowRight', 'ArrowDown');
    await quand(page, `${bandeau} !== ''`);
    await toucher(page, T.ecoute.charger);
    await quand(page, `document.querySelector('.bandeau') === null`);
    expect((await ecrit(app, page)).sansLaVue).not.toEqual(charge.sansLaVue);

    // Un glissé : le point suit la main tout de suite, le mélange se fait à l'image suivante.
    const aussitot = await page.executer<boolean>(`(() => {
      const zone = document.querySelector('.croiser [role=application]');
      zone.setPointerCapture = () => {};
      const b = zone.getBoundingClientRect();
      const la = (type, x) => zone.dispatchEvent(new PointerEvent(type, {
        bubbles: true, button: 0, pointerId: 1, clientX: b.left + x * b.width, clientY: b.top + b.height / 2 }));
      la('pointerdown', 0.3);
      for (const x of [0.4, 0.5, 0.6]) la('pointermove', x);
      return document.querySelector('.bandeau') === null;
    })()`);
    expect(aussitot).toBe(true);
    await quand(page, `${bandeau} === ${s(T.ecoute.bandeau(T.croiser.croisement))}`);
    await sansErreur(app);
  });

  it('la batterie : des kits, leurs voisins, leurs variations, et rien qu’on ne puisse croiser', async () => {
    const { app, page } = await ouvrir('sono-kits');
    await toucher(page, 'Batterie');
    await toucher(page, CADRE.onglets.noms.sonotheque);
    await compte(page, KITS.length);
    const [premier, second] = KITS;
    if (premier === undefined || second === undefined) throw new Error('il faut deux kits');
    // En haut, la batterie dit le fût qu'on règle : le nom du kit se lit à sa piste.
    const enBoite = (nom: string): string => `document.body.innerText.includes(${s(`Batterie\n${nom}`)})`;
    const origine = async (): Promise<string | undefined> =>
      lireProjet((await ecrit(app, page)).texte).pistes[4]?.son.origine;
    await cliquerLigne(page, premier.nom, 2);
    await quand(page, enBoite(premier.nom));
    expect(await origine()).toBe(premier.id);
    await toucher(page, CADRE.onglets.suivant);
    await quand(page, enBoite(second.nom));
    expect(await origine()).toBe(second.id);

    expect(new Set(await variations(page)).size).toBeGreaterThan(1);
    await toucher(page, T.varier.variation(2));
    await quand(page, enHaut(T.varier.variationDe(second.nom, 2)));
    // Les quatre coins sont des kits, et le point les mêle.
    const coins = await page.executer<string[]>(
      `[...document.querySelectorAll('.croiser [role=application] text')].map((t) => t.textContent.trim())`,
    );
    for (const coin of coins) expect(KITS.map((k) => k.nom)).toContain(coin);
    await auCoin(page, 'ArrowRight', 'ArrowDown');
    await quand(page, `${bandeau} === ${s(T.ecoute.bandeau(T.croiser.croisement))}`);
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'batterie.png') });
    await toucher(page, T.ecoute.charger);
    await quand(page, `document.querySelector('.bandeau') === null`);
    await sansErreur(app);
  });

  it('« Poussés » à l’import : chaque piste venue de la DS reçoit sa version poussée', async () => {
    const { app, page } = await ouvrir('sono-pousses');
    await toucher(page, CADRE.pistes.importer);
    await toucher(page, reglage('importer.sons').choix[1] ?? '');
    await quand(page, `document.body.innerText.includes(${s(T.ecoute.pousse(''))}.trim())`);
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'pousses.png') });
    await toucher(page, IMPORTER.importer(1));
    await importee(page);
    const projet = lireProjet((await ecrit(app, page)).texte);
    for (const t of [0, 1, 2, 3]) {
      expect(projet.pistes[t]?.son.origine, `piste ${t}`).toMatch(/_pousse$/);
      expect(valeurDe(projet, { tranche: t, rang: 0, id: 'piste.cote' }), `piste ${t}`).toBe(1);
    }
    expect(valeurDe(projet, { tranche: 4, rang: 0, id: 'piste.cote' })).toBe(0);
    await sansErreur(app);
  });

  it('un projet neuf : charger, garder ; « Mes sons » survit à la fermeture', async () => {
    const donnees = join(BUILD, `sono-donnees-${process.pid}`);
    rmSync(donnees, { recursive: true, force: true });
    const premiere = await ouvrir('sono-garder', { ATELIER_DONNEES: donnees });
    await toucher(premiere.page, CADRE.onglets.noms.sonotheque);
    await compte(premiere.page, SONS);
    // La piste a son son par défaut : « Garder » le range sans toucher au projet.
    await toucher(premiere.page, CADRE.onglets.garder);
    await quand(premiere.page, `document.body.innerText.includes(${s(T.origine.miens(1))})`);
    await compte(premiere.page, SONS + 1);
    await premiere.app.demander({ faire: 'capture', chemin: join(premiere.app.dossier, 'neuf-1440.png') });
    await premiere.app.demander({ faire: 'quitter' });
    expect(await attendreLaFin(premiere.app.processus.pid ?? 0)).toBe(true);

    const seconde = await ouvrir('sono-relire', { ATELIER_DONNEES: donnees });
    await toucher(seconde.page, CADRE.onglets.noms.sonotheque);
    await compte(seconde.page, SONS + 1);
    await quand(seconde.page, `document.body.innerText.includes(${s(T.origine.miens(1))})`);
    await sansErreur(seconde.app);
  });
});

// --- Deux cents sons inventés, devant un faux moteur -------------------------------------------------------------

describe('avec deux cents sons', () => {
  const DOSSIER = join(BUILD, `sono-galerie-${process.pid}`);
  let g: GalerieOuverte;
  beforeAll(async () => {
    rmSync(DOSSIER, { recursive: true, force: true });
    await construireGalerie(DOSSIER);
    g = await lancerGalerie(DOSSIER);
  });
  afterAll(async () => {
    await g.fermer();
  });

  async function ouvrirScene(largeur = 1440, hauteur = 900): Promise<void> {
    await g.ouvrir('cadre-Sonotheque', largeur, hauteur);
    await g.executer(POSEE);
    // La scène s'ouvre sur les nappes, sans « Mes sons » : on montre tout.
    await toucher(g, T.origine.miens(4));
    await g.executer(`[...document.querySelectorAll('.filtres button')]
      .find((b) => b.innerText.startsWith(${s(T.familles.tous)})).click()`);
    await compte(g, 204);
  }
  const lignes = (): Promise<number> => g.executer<number>(`document.querySelectorAll('[role=rowgroup] > *').length`);
  const famille = (nom: string): Promise<unknown> =>
    g.executer(
      `[...document.querySelectorAll('.filtres button')].find((b) => b.innerText.startsWith(${s(nom)})).click()`,
    );

  afterEach(async () => {
    expect(await g.erreurs()).toEqual([]);
  });

  it('la liste ne dessine que ce qu’on voit, et se parcourt jusqu’au bout', async () => {
    await ouvrirScene();
    expect(await lignes()).toBeLessThan(30);
    const defiler = `document.querySelector('[role=grid]')`;
    await g.executer(`${defiler}.scrollTop = ${defiler}.scrollHeight`);
    await quand(
      g,
      `[...document.querySelectorAll('[role=row][data-son]')].some(
      (l) => l.getAttribute('aria-rowindex') === '${204 + 1}')`,
    );
    expect(await lignes()).toBeLessThan(30);
    // Au clavier : la flèche garde le focus sur la ligne, même hors de ce qu'on voyait.
    await g.executer(`${defiler}.scrollTop = 0`);
    await quand(g, `document.querySelector('[aria-rowindex="2"]') !== null`);
    await g.executer(`document.querySelector('[aria-rowindex="2"]').focus()`);
    await g.touche('End');
    await quand(g, `document.activeElement?.getAttribute('aria-rowindex') === '${204 + 1}'`);
    await g.touche('Home');
    await quand(g, `document.activeElement?.getAttribute('aria-rowindex') === '2'`);
  });

  it('les familles (textures, voix, kits), les origines, les caractères et la recherche', async () => {
    await ouvrirScene();
    await famille(T.familles.noms.textures);
    await compte(g, 16);
    await famille(T.familles.noms.voix);
    await compte(g, 12);
    await famille(T.familles.tous);
    await compte(g, 204);
    await toucher(g, T.origine.ds(57));
    await compte(g, 147);
    await toucher(g, T.origine.ds(57));
    await toucher(g, T.caractere.noms.metal);
    await quand(g, `parseFloat(document.querySelector('[role=rowgroup]').style.height) < ${204 * 34}`);
    const metal = await combien(g);
    expect(metal).toBeGreaterThan(0);
    await toucher(g, T.caractere.noms.metal);
    await taper(g, 'zone voix');
    await compte(g, 12);
    await taper(g, 'rien de tel');
    await compte(g, 0);
    expect(await texte(g)).toContain(T.liste.rien);
    await taper(g, '');
    await compte(g, 204);

    // La batterie ne prend que les kits.
    await toucher(g, 'Batterie');
    await compte(g, KITS.length);
    expect(await texte(g)).toContain(T.familles.noms.kits);
  });

  it('la carte : autour d’un son, à un rayon ; un clic l’écoute', async () => {
    await ouvrirScene();
    const points = await g.executer<number>(`document.querySelectorAll('circle[data-son]').length`);
    // Les miens n'ont pas été mesurés : ils ne sont pas sur la carte.
    expect(points).toBe(200);
    await toucher(g, T.carte.montre);
    await toucher(g, T.carte.voisins);
    await quand(g, `parseFloat(document.querySelector('[role=rowgroup]').style.height) < ${204 * 34}`);
    const proches = await combien(g);
    await g.executer(`document.querySelector('[aria-label=${s(T.carte.rayon)}]')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))`);
    await quand(g, `parseFloat(document.querySelector('[role=rowgroup]').style.height) > ${proches * 34}`);
  });

  it.each([
    [1440, 900],
    [1180, 760],
  ])('tient dans %i × %i', async (l, h) => {
    await ouvrirScene(l, h);
    await g.photographier(join(DOSSIER, `sono-${l}-${h}.png`), l, h);
    const deborde = await g.executer<string[]>(`[...document.querySelectorAll('.filtres, .liste, .carte, [role=grid]')]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5; })
      .map((e) => e.className)`);
    expect(deborde).toEqual([]);
  });
});
