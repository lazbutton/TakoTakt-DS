// Jouer complet (S75) : ses gestes devant un faux moteur, dans la galerie ; puis, avec le vrai moteur, Garder ici, qui
// écrit dans la scène ce qui joue, et une scène déplacée, qui change l'ordre qu'on entend. Ses zones contre la planche :
// grille-vues.test.ts (-t JouerComplet). Sa logique sans écran : essais/unitaires/jouer-complet.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import type { MsgDeroule } from '../../src/gen/protocole';
import { CADRE } from '../../src/interface/textes/cadre';
import { JOUER } from '../../src/interface/textes/jouer';
import { JOUER_COMPLET } from '../../src/interface/textes/jouer-complet';
import { morceau, ouvrirLaGrille, type Grille } from './grille';
import { auMorceauDe, BASSE, BATTERIE, MELODIE, projetFait, s, toutFermer } from './parcours';

const T = JOUER_COMPLET;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const DEPART = ['Intro', 'Couplet', 'Refrain', 'Pont', 'Refrain', 'Fin'];
/** Les scènes du déroulé, de gauche à droite. */
const BLOCS = `[...document.querySelectorAll('[data-bloc]')]
  .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
  .map((b) => b.dataset.nom)`;
const CARTE = '[data-scene-choisie]';
/** Les treize cases d'une scène dans la matrice : 1 où la colonne joue. */
const cases = (rang: number, nom: string): string =>
  `[...document.querySelectorAll('[aria-label$=${s(JOUER.matrice.joue('', rang, nom).trim())}]')]
    .map((b) => (b.getAttribute('aria-pressed') === 'true' ? '1' : '0')).join('')`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-deroule-${process.pid}`);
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
  async function ouvrir(largeur = 1440, hauteur = 900): Promise<void> {
    expect(await g.ouvrir('grille-JouerComplet', largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
  }
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
  };
  const attribut = (selecteur: string, nom: string): Promise<string | null> =>
    lire(`${q(selecteur)}?.getAttribute(${s(nom)}) ?? null`);
  const texte = (selecteur: string): Promise<string> => lire(`${q(selecteur)}.innerText`);
  const blocs = (): Promise<string[]> => lire(BLOCS);
  /** Les rangées de la matrice, dans leur ordre. */
  const scenes = (): Promise<string[]> =>
    lire(`[...document.querySelectorAll('[data-scene] .nom')].map((e) => e.innerText)`);
  const annuler = (): Promise<void> => cliquer(`header ${nomme(CADRE.barre.annuler)}`);
  const choisie = (): Promise<[number, string]> =>
    lire(`[Number(${q(CARTE)}.dataset.sceneChoisie), ${q(`${CARTE} input`)}.value]`);
  const compte = (): Promise<string> => texte('[data-compte]');
  /** Glisse un bloc du déroulé de tant de mesures (le morceau en a 72). */
  async function glisserLeBloc(rang: number, mesures: number): Promise<void> {
    const [x, y] = await g.milieu(`[data-bloc="${rang}"]`);
    const dx = mesures * (await lire<number>(`${q(nomme(T.deroule.nom))}.clientWidth / 72`));
    await g.glisser([
      [x, y],
      [x + dx / 2, y],
      [x + dx, y],
    ]);
  }

  it.each([
    [1180, 760],
    [1440, 760],
    [1280, 800],
    [1440, 900],
    [1920, 1100],
  ])('dans une fenêtre de %i × %i, tout ce qu’on touche est dedans, et rien ne se recouvre', async (l, h) => {
    await ouvrir(l, h);
    await g.photographier(join(DOSSIER, `jouer-complet-${l}-${h}.png`), l, h);
    const dehors = await lire<
      string[]
    >(`[...document.querySelectorAll('button, [role=button], [role=slider], [role=radio], input')]
      .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.classList.contains('plus'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
        const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e.contains(vu) || vu?.contains(e));
      })
      .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
    expect(dehors).toEqual([]);
    // Les noms des scènes et des colonnes se lisent en entier, au déroulé comme dans la matrice.
    expect(
      await lire(
        `[...document.querySelectorAll('[data-scene] .nom, [data-bloc] .nom, .tete .nom')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.innerText)`,
      ),
    ).toEqual([]);
    // Chaque carte tient ce qu'elle porte : rien ne la déborde, ni ne défile.
    expect(
      await lire(`[...document.querySelectorAll('.lieu .carte')]
        .filter((c) => c.scrollWidth > c.clientWidth || c.scrollHeight > c.clientHeight)
        .map((c) => c.innerText.slice(0, 20) + ' ' + c.scrollWidth + '/' + c.clientWidth + ' ' + c.scrollHeight + '/' + c.clientHeight)`),
    ).toEqual([]);
    // Treize colonnes : autant de têtes, et de tranches sous elles, chacune à l'aplomb de sa colonne.
    const aplomb = await lire<number[]>(`(() => {
      const milieu = (e) => { const r = e.getBoundingClientRect(); return r.x + r.width / 2; };
      const tetes = [...document.querySelectorAll('.tete')];
      const tranches = [...document.querySelectorAll('[data-colonne]')];
      return tetes.length === 13 && tranches.length === 13 ? tetes.map((t, i) => Math.abs(milieu(t) - milieu(tranches[i]))) : [99];
    })()`);
    expect(Math.max(...aplomb)).toBeLessThan(1);
  });

  it('le déroulé : glisser une scène la déplace, en une annulation ; un petit geste la choisit seulement', async () => {
    await ouvrir();
    expect(await blocs()).toEqual(DEPART);
    expect(await compte()).toBe(T.deroule.compte(6, 72, '2 min 19'));
    // Sans rien désigner, la scène choisie est celle qui suit : le Pont.
    expect(await choisie()).toEqual([3, 'Pont']);

    await glisserLeBloc(3, -25);
    expect(await blocs()).toEqual(['Intro', 'Pont', 'Couplet', 'Refrain', 'Refrain', 'Fin']);
    expect(await scenes()).toEqual(['Intro', 'Pont', 'Couplet', 'Refrain', 'Refrain', 'Fin']);
    expect(await choisie()).toEqual([1, 'Pont']);
    await g.photographier(join(DOSSIER, 'deplacee.png'));
    await annuler();
    expect(await blocs()).toEqual(DEPART);
    // La choisie reste le Pont, revenu à son rang.
    expect(await choisie()).toEqual([3, 'Pont']);

    // Lâchée trop près : rien ne bouge, rien à annuler.
    const refaire = `header ${nomme(CADRE.barre.refaire)}`;
    await glisserLeBloc(0, 2);
    expect(await blocs()).toEqual(DEPART);
    expect(await choisie()).toEqual([0, 'Intro']);
    expect(await lire(`${q(refaire)}.disabled`)).toBe(false);
  });

  it('au clavier : Maj et une flèche déplacent la scène, une flèche seule passe à la voisine', async () => {
    await ouvrir();
    await lire(`${q('[data-bloc="1"]')}.focus()`);
    await g.touche('ArrowRight', { maj: true });
    expect(await blocs()).toEqual(['Intro', 'Refrain', 'Couplet', 'Pont', 'Refrain', 'Fin']);
    // Le focus suit la scène.
    expect(await lire(`document.activeElement.dataset.nom`)).toBe('Couplet');
    await g.touche('ArrowRight');
    expect(await lire(`document.activeElement.dataset.nom`)).toBe('Pont');
    await g.touche('Enter');
    expect(await choisie()).toEqual([3, 'Pont']);
    await annuler();
    expect(await blocs()).toEqual(DEPART);
  });

  it('la scène choisie : la nommer, la durer, la doubler, la retirer ; chacun s’annule d’un coup', async () => {
    await ouvrir();
    await cliquer('[data-bloc="1"]');
    expect(await choisie()).toEqual([1, 'Couplet']);
    const mesures = (): Promise<string> => texte(`${CARTE} [data-mesures]`);

    await cliquer(`${CARTE} input`);
    await lire(`${q(`${CARTE} input`)}.select()`);
    await g.ecrire('Break');
    await g.touche('Enter');
    expect(await blocs()).toEqual(['Intro', 'Break', 'Refrain', 'Pont', 'Refrain', 'Fin']);
    expect(await scenes()).toEqual(await blocs());
    await annuler();
    expect(await choisie()).toEqual([1, 'Couplet']);

    expect(await mesures()).toBe('16');
    await cliquer(nomme(T.scene.moins));
    expect(await mesures()).toBe('12');
    expect(await compte()).toBe(T.deroule.compte(6, 68, '2 min 11'));
    await annuler();
    expect(await mesures()).toBe('16');

    await cliquer(nomme(T.scene.dupliquer));
    expect(await blocs()).toEqual(['Intro', 'Couplet', 'Couplet', 'Refrain', 'Pont', 'Refrain', 'Fin']);
    expect(await choisie()).toEqual([2, 'Couplet']);
    await annuler();
    expect(await blocs()).toEqual(DEPART);

    await cliquer('[data-bloc="5"]');
    await cliquer(nomme(T.scene.retirer));
    expect(await blocs()).toEqual(DEPART.slice(0, 5));
    expect(await choisie()).toEqual([4, 'Refrain']);
    await annuler();
    expect(await blocs()).toEqual(DEPART);
  });

  it('Garder ici écrit dans la scène les treize cases de ce qui joue, en une annulation', async () => {
    await ouvrir();
    const intro = (): Promise<string> => lire(cases(1, 'Intro'));
    await cliquer('[data-bloc="0"]');
    const avant = await intro();
    expect(avant).toHaveLength(13);
    // Le moteur dit : ni la basse, ni le charley, ni le clap.
    await lire(`(async () => {
      window.galerie.dire(${s([{ type: 'jouent', pistes: [1, 0, 1, 1, 1], futs: [1, 1, 0, 1, 0, 1, 1, 1] }])});
      await new Promise((ok) => setTimeout(ok, 40));
    })()`);
    await cliquer(`${CARTE} .garder button`);
    expect(await intro()).toBe('1011111010111');
    await g.photographier(join(DOSSIER, 'garder.png'));
    await annuler();
    expect(await intro()).toBe(avant);
  });

  it('les treize faders : les neuf à treize règlent leur fût, jamais le général', async () => {
    await ouvrir();
    const fader = (colonne: number): string => `[data-colonne="${colonne}"] [role=slider]`;
    const valeur = async (selecteur: string): Promise<number> => Number(await attribut(selecteur, 'aria-valuenow'));
    const id = (colonne: number): Promise<string | null> =>
      attribut(`[data-colonne="${colonne}"] [data-reglage]`, 'data-reglage');
    const general = await valeur('.general [role=slider]');
    for (let colonne = 8; colonne < 13; colonne++) {
      expect(await id(colonne)).toBe('fut_couleur.volume');
      const avant = await valeur(fader(colonne));
      const [x, y] = await g.milieu(fader(colonne));
      await g.glisser([
        [x, y],
        [x, y + 30],
        [x, y + 60],
      ]);
      expect(await valeur(fader(colonne))).toBeLessThan(avant - 10);
      expect(await valeur('.general [role=slider]')).toBe(general);
      await annuler();
      expect(await valeur(fader(colonne))).toBe(avant);
    }
    const banque = (nom: string): Promise<unknown> =>
      lire(
        `[...document.querySelectorAll('${nomme(JOUER.faders.banque)} [role=radio]')].find((b) => b.innerText === ${s(nom)}).click()`,
      );
    await banque(JOUER.faders.banques.panos);
    expect([await id(3), await id(12)]).toEqual(['tranche.pano', 'fut_couleur.pano']);
    await banque(JOUER.faders.banques.echo);
    expect([await id(3), await id(12)]).toEqual(['tranche.envoi_echo', 'fut_couleur.echo']);
    // Huit macros à une piste : les cinq dernières colonnes n'en ont pas.
    await banque(JOUER.faders.banques.macros);
    expect([await id(0), await id(7), await id(8), await id(12)]).toEqual(['macro.valeur', 'macro.valeur', null, null]);
    await g.photographier(join(DOSSIER, 'macros.png'));
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  /** Le morceau des maquettes, plus court : une mesure fait une seconde, une scène huit mesures. */
  const court = () =>
    projetFait(morceau(), [
      auMorceauDe('morceau.tempo', 240),
      ...[0, 1, 2, 3, 4, 5].map((rang) => auMorceauDe('scene.cycle', 8, rang)),
    ]);
  const deroules = (g: Grille): Promise<MsgDeroule[]> => g.recus('deroule');
  const dernier = (champ: string): string => `window.recus.filter((m) => m.type === 'deroule').at(-1)?.${champ}`;
  const rangee = (g: Grille, rang: number, nom: string): Promise<string> => g.app.page(cases(rang, nom));

  it('« Garder ici » écrit dans la scène qui joue ce qu’on y a isolé, et une annulation la rend', async () => {
    const g = await ouvrirLaGrille('jouer-complet-garder', { projet: court() });
    await g.lieu('jouer');
    await g.mode('complet');
    await g.toucher(JOUER.scenes.lancer(3, 'Refrain'));
    await g.sonne(BASSE);
    await g.sonne(BATTERIE);
    const avant = await rangee(g, 3, 'Refrain');
    // La mélodie seule : la basse et la batterie se taisent, et c'est ce qu'on garde dans le Refrain.
    await g.toucher(JOUER.faders.isoler('Mélodie'));
    await g.tait(BASSE);
    await g.tait(BATTERIE);
    await g.app.page(`${q('[data-bloc="2"]')}.click()`);
    await g.app.page(`${q(`${CARTE} .garder button`)}.click()`);
    await g.attendre(
      'les cases écrites',
      `${q(nomme(JOUER.matrice.joue('Basse', 3, 'Refrain')))}.ariaPressed === 'false'`,
    );
    // La batterie se tait tout entière : sa case s'éteint ; celles des fûts restent, pour quand on la rallumera.
    const gardee = `00010${avant.slice(5)}`;
    expect(await rangee(g, 3, 'Refrain')).toBe(gardee);
    // L'écoute seule rendue, la scène dit encore qu'il n'y a que la mélodie.
    await g.toucher(JOUER.faders.isoler('Mélodie'));
    await g.releves(30);
    await g.tait(BASSE);
    await g.tait(BATTERIE);
    await g.sonne(MELODIE);
    await g.photo('gardee');
    // Deux gestes (garder, puis rendre l'écoute seule) : le second se défait, puis Garder ici d'un coup.
    await g.annuler();
    await g.annuler();
    expect(await rangee(g, 3, 'Refrain')).toBe(avant);
    await g.sansReproche();
  });

  it('une scène déplacée change l’ordre qu’on entend', async () => {
    const g = await ouvrirLaGrille('jouer-complet-ordre', { projet: court() });
    await g.lieu('jouer');
    await g.mode('complet');
    // Le Couplet, qui a une basse, passe devant l'Intro, qui n'en a pas.
    await g.app.page(`${q('[data-bloc="1"]')}.focus()`);
    await g.touche('ArrowLeft', { shiftKey: true }, '[data-bloc="1"]');
    await g.attendre('le Couplet devant', `${BLOCS}[0] === 'Couplet'`);
    await g.lire();
    await g.attendre('la première scène', `${dernier('scene')} === 0`);
    await g.sonne(BASSE, 5);
    expect((await deroules(g)).filter((d) => d.lecture === 1).every((d) => d.scene === 0)).toBe(true);
    await g.attendre('le Couplet à l’écran', `document.querySelector('.droite .carte .scene').innerText === 'Couplet'`);
    await g.photo('couplet-devant');
    await g.arreter();
    // Remise à sa place : c'est l'Intro, sans basse, qui ouvre.
    await g.annuler();
    await g.attendre('l’Intro devant', `${BLOCS}[0] === 'Intro'`);
    await g.oublier();
    await g.app.page(`${q('[data-bloc="0"]')}.click()`);
    await g.lire();
    await g.attendre('la lecture', `${dernier('lecture')} === 1`);
    await g.releves(30);
    await g.tait(BASSE);
    await g.sansReproche();
  });

  it('une scène déplacée pendant qu’elle joue joue toujours, à sa mesure, et l’annulation la suit aussi', async () => {
    const g = await ouvrirLaGrille('jouer-complet-suivre', { projet: court() });
    await g.lieu('jouer');
    await g.mode('complet');
    await g.toucher(JOUER.scenes.lancer(2, 'Couplet'));
    await g.attendre('le Couplet, sa deuxième mesure', `${dernier('scene')} === 1 && ${dernier('mesure')} >= 1`);
    await g.sonne(BASSE, 5);
    const nom = `document.querySelector('.droite .carte .scene').innerText`;
    const place = `[...window.recus.filter((m) => m.type === 'deroule' && m.lecture === 1)].map((m) => [m.scene, m.pas_scene])`;
    await g.oublier();
    await g.touche('ArrowLeft', { shiftKey: true }, '[data-bloc="1"]');
    await g.attendre('le Couplet devant', `${BLOCS}[0] === 'Couplet' && ${dernier('scene')} === 0`);
    await g.annuler();
    await g.attendre('à sa place', `${BLOCS}[1] === 'Couplet' && ${dernier('scene')} === 1`);
    await g.releves(10);
    // Sa place n'a jamais reculé ni sauté ; la basse, que l'Intro n'a pas, ne s'est pas tue ; l'écran la nomme toujours.
    const pas = (await g.app.page<[number, number][]>(place)).map(([, p]) => p);
    expect(pas.length).toBeGreaterThan(5);
    for (const [i, p] of pas.entries()) if (i > 0) expect(p - (pas[i - 1] ?? 0)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...pas) - Math.min(...pas)).toBeLessThan(16 * 7);
    expect(await g.app.page(nom)).toBe('Couplet');
    await g.sonne(BASSE, 5);
    await g.sansReproche();
  });
});
