// Jouer (S69) : ses gestes devant un faux moteur, dans la galerie ; puis, avec le vrai moteur, le morceau des maquettes
// lu scène après scène, une scène lancée et annulée, couper et écouter seule. Ses zones contre la planche :
// grille-vues.test.ts (-t Jouer). Sa logique sans écran : essais/unitaires/jouer-deroule.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import type { MsgDeroule } from '../../src/gen/protocole';
import { CADRE } from '../../src/interface/textes/cadre';
import { JOUER } from '../../src/interface/textes/jouer';
import { morceau, ouvrirLaGrille, type Grille } from './grille';
import { auMorceauDe, BASSE, BATTERIE, GENERAL, MELODIE, projetFait, s, toutFermer } from './parcours';

const T = JOUER;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-jouer-${process.pid}`);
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
    expect(await g.ouvrir('grille-Jouer', largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
  }
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
  };
  const attribut = (selecteur: string, nom: string): Promise<string | null> =>
    lire(`${q(selecteur)}?.getAttribute(${s(nom)}) ?? null`);
  const texte = (selecteur: string): Promise<string> => lire(`${q(selecteur)}.innerText`);
  const noms = (): Promise<string[]> =>
    lire(`[...document.querySelectorAll('[data-scene] .nom')].map((e) => e.innerText)`);
  const annuler = (): Promise<void> => cliquer(`header ${nomme(CADRE.barre.annuler)}`);
  /** Choisit cette ligne du menu ouvert. */
  const choisir = (option: string): Promise<unknown> =>
    lire(`(async () => {
      const ligne = () => [...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(option)});
      while (ligne() === undefined) await new Promise((ok) => setTimeout(ok, 10));
      ligne().click();
      await new Promise((ok) => requestAnimationFrame(ok));
    })()`);
  const dire = (lot: unknown[]): Promise<unknown> =>
    lire(`(async () => {
      window.galerie.dire(${s(lot)});
      await new Promise((ok) => setTimeout(ok, 40));
    })()`);

  it.each([
    [1180, 760],
    [1440, 760],
    [1280, 800],
    [1920, 1100],
  ])('dans une fenêtre de %i × %i, tout ce qu’on touche est dedans, et rien ne se recouvre', async (l, h) => {
    await ouvrir(l, h);
    await g.photographier(join(DOSSIER, `jouer-${l}-${h}.png`), l, h);
    // Un pad « au survol » (le menu d'une scène) n'a pas de largeur : il ne se touche qu'une fois là.
    const dehors = await lire<
      string[]
    >(`[...document.querySelectorAll('button, [role=button], [role=slider], [role=radio]')]
      .filter((e) => e.checkVisibility() && !e.classList.contains('plus'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
        const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e.contains(vu) || vu?.contains(e));
      })
      .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
    expect(dehors).toEqual([]);
    // Le nom de chaque scène se lit en entier.
    expect(
      await lire(
        `[...document.querySelectorAll('[data-scene] .nom')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.innerText)`,
      ),
    ).toEqual([]);
    // Chaque carte tient ce qu'elle porte : rien ne la déborde, ni ne défile.
    expect(
      await lire(`[...document.querySelectorAll('.lieu .carte')]
        .filter((c) => c.scrollWidth > c.clientWidth || c.scrollHeight > c.clientHeight)
        .map((c) => c.innerText.slice(0, 20) + ' ' + c.scrollWidth + '/' + c.clientWidth + ' ' + c.scrollHeight + '/' + c.clientHeight)`),
    ).toEqual([]);
  });

  it('un pad dit si la colonne joue dans la scène ; les flèches et Entrée font de même ; tout s’annule', async () => {
    await ouvrir();
    const pad = nomme(T.matrice.joue('Mélodie', 1, 'Intro'));
    expect(await attribut(pad, 'aria-pressed')).toBe('false');
    await cliquer(pad);
    expect(await attribut(pad, 'aria-pressed')).toBe('true');
    await g.touche('ArrowRight');
    await g.touche('ArrowDown');
    const batterie = nomme(T.matrice.joue('Batterie', 2, 'Couplet'));
    expect(await lire(`document.activeElement === ${q(batterie)}`)).toBe(true);
    await g.touche('Enter');
    expect(await attribut(batterie, 'aria-pressed')).toBe('false');
    await annuler();
    expect(await attribut(batterie, 'aria-pressed')).toBe('true');
    await annuler();
    expect(await attribut(pad, 'aria-pressed')).toBe('false');
  });

  it('la rangée qui joue montre ce qu’on entend, pas seulement ce que dit la scène', async () => {
    await ouvrir();
    const fond = (colonne: string): Promise<string> =>
      lire(`getComputedStyle(${q(nomme(T.matrice.joue(colonne, 3, 'Refrain')))}).backgroundColor`);
    const pleine = await fond('Basse');
    // Le moteur dit que la basse s'est tue : son pad s'assombrit, sa tête s'éteint ; la scène, elle, n'a pas changé.
    await dire([{ type: 'jouent', pistes: [1, 0, 1, 1, 1], futs: [1, 1, 0, 1, 1, 1, 1, 1] }]);
    expect(await fond('Basse')).not.toBe(pleine);
    expect(await attribut(nomme(T.matrice.joue('Basse', 3, 'Refrain')), 'aria-pressed')).toBe('true');
    expect(await lire(`${q(nomme(T.matrice.choisir('Basse')))}.classList.contains('muette')`)).toBe(true);
    expect(await lire(`${q(nomme(T.matrice.choisir('Charley')))}.classList.contains('muette')`)).toBe(true);
    expect(await lire(`${q(nomme(T.matrice.choisir('Mélodie')))}.classList.contains('muette')`)).toBe(false);
    await g.photographier(join(DOSSIER, 'entendu.png'));
  });

  it('nommer, doubler, déplacer, retirer, ajouter une scène : chacun s’annule d’un coup', async () => {
    await ouvrir();
    const depart = ['Intro', 'Couplet', 'Refrain', 'Pont', 'Refrain', 'Fin'];
    expect(await noms()).toEqual(depart);
    const menu = async (rang: number, nom: string, action: string): Promise<void> => {
      await lire(`${q(nomme(T.scenes.menu(rang, nom)))}.click()`);
      await choisir(action);
    };

    await menu(4, 'Pont', T.scenes.actions.nommer);
    await g.ecrire('Break');
    await g.touche('Enter');
    expect((await noms())[3]).toBe('Break');
    await annuler();
    expect(await noms()).toEqual(depart);

    await menu(2, 'Couplet', T.scenes.actions.doubler);
    expect(await noms()).toEqual(['Intro', 'Couplet', 'Couplet', 'Refrain', 'Pont', 'Refrain', 'Fin']);
    await annuler();

    await menu(4, 'Pont', T.scenes.actions.avancer);
    expect(await noms()).toEqual(['Intro', 'Couplet', 'Pont', 'Refrain', 'Refrain', 'Fin']);
    await annuler();
    await menu(1, 'Intro', T.scenes.actions.reculer);
    expect((await noms()).slice(0, 2)).toEqual(['Couplet', 'Intro']);
    await annuler();

    await menu(6, 'Fin', T.scenes.actions.retirer);
    expect(await noms()).toEqual(depart.slice(0, 5));
    expect(await texte('.morceau .duree span:last-child')).toBe('2 min 03');
    await annuler();
    expect(await noms()).toEqual(depart);

    // Une place vide : une scène de plus, comme la dernière.
    await cliquer(`.neuve`);
    expect((await noms())[6]).toBe(T.scenes.scene(7));
    expect(await lire(`document.querySelectorAll('.neuve').length`)).toBe(1);
    await annuler();
    expect(await noms()).toEqual(depart);
    await g.photographier(join(DOSSIER, 'scenes.png'));
  });

  it('une durée se choisit par quatre mesures, et la durée du morceau suit', async () => {
    await ouvrir();
    await cliquer(nomme(T.scenes.duree(4, 'Pont')));
    await lire(`new Promise((ok) => {
      const voir = () => (document.activeElement.getAttribute('role') === 'option' ? ok(true) : setTimeout(voir, 10));
      voir();
    })`);
    const proposees = await lire<string[]>(
      `[...document.querySelectorAll('[role=option]')].map((o) => o.innerText.trim())`,
    );
    expect(proposees.every((d) => parseInt(d, 10) % 4 === 0)).toBe(true);
    await g.photographier(join(DOSSIER, 'duree.png'));
    await choisir(T.scenes.dureeEnMesures(24));
    expect(await texte(nomme(T.scenes.duree(4, 'Pont')))).toBe(T.scenes.mesures(24));
    // 88 mesures à 124.
    expect(await texte('.morceau .duree span:last-child')).toBe('2 min 50');
    await annuler();
    expect(await texte('.morceau .duree span:last-child')).toBe('2 min 19');
  });

  it('une scène demandée porte une croix, et « En ce moment » dit quand elle part ; à l’arrêt, d’où l’on repart', async () => {
    await ouvrir();
    const deroule = {
      type: 'deroule',
      lecture: 1,
      fini: 0,
      scene: 2,
      mesure: 5,
      mesures: 16,
      pas_scene: 88,
      suivante: 4,
      demandee: 1,
      reste: 3,
    };
    const carte = '.droite .carte:first-child';
    await dire([deroule]);
    expect(await lire(`${q(nomme(T.scenes.annuler(5, 'Refrain')))} !== null`)).toBe(true);
    const dit = await texte(carte);
    expect(dit).toContain(T.moment.dans(3));
    expect(dit).toContain(T.moment.annuler);
    await g.photographier(join(DOSSIER, 'demandee.png'));
    // La dernière scène : rien ne suit, Suivante n'a rien à lancer.
    await dire([{ ...deroule, scene: 5, mesures: 8, suivante: 255, demandee: 0 }]);
    expect(await texte(carte)).toContain(T.moment.fin);
    expect(await lire(`${q(`${carte} .bouton button`)}.disabled`)).toBe(true);
    // Arrêté en route.
    const position = { type: 'position', lecture: 0, mesure: 0, temps: 0, pas: 0, pas_morceau: 0, accord: 0 };
    await dire([
      { ...position, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 },
      { ...deroule, lecture: 0, demandee: 0 },
    ]);
    const arrete = await texte(carte);
    expect(arrete).toContain('Refrain');
    expect(arrete).toContain(T.moment.arret);
    expect(arrete).toContain(T.moment.duDebut);
    // À l'arrêt, une tête ne s'éteint que si sa colonne est coupée, quoi que dise encore la scène de la boucle.
    await dire([{ type: 'jouent', pistes: [1, 0, 1, 0, 1], futs: [0, 0, 1, 1, 1, 1, 1, 1] }]);
    expect(await lire(`document.querySelectorAll('.tete.muette').length`)).toBe(0);
    await cliquer(nomme(T.faders.couper('Caisse')));
    expect(await lire(`[...document.querySelectorAll('.tete.muette .nom')].map((e) => e.innerText)`)).toEqual([
      'Caisse',
    ]);
    await g.photographier(join(DOSSIER, 'arret.png'));
  });

  it('les faders : un glissé suit la souris et fait une annulation ; chaque banque règle ce qu’elle dit', async () => {
    await ouvrir();
    const fader = (colonne: number): string => `[data-colonne="${colonne}"] [role=slider]`;
    const valeur = async (colonne: number): Promise<number> => Number(await attribut(fader(colonne), 'aria-valuenow'));
    const id = (colonne: number): Promise<string | null> =>
      attribut(`[data-colonne="${colonne}"] [data-reglage]`, 'data-reglage');
    expect(await valeur(1)).toBe(-4.3);
    const [x, y] = await g.milieu(fader(1));
    await g.glisser([
      [x, y],
      [x, y + 20],
      [x, y + 60],
    ]);
    expect(await valeur(1)).toBeLessThan(-15);
    await annuler();
    expect(await valeur(1)).toBe(-4.3);

    const banque = (nom: string): Promise<unknown> =>
      lire(
        `[...document.querySelectorAll('${nomme(T.faders.banque)} [role=radio]')].find((b) => b.innerText === ${s(nom)}).click()`,
      );
    await banque(T.faders.banques.panos);
    expect([await id(3), await valeur(3), await id(5)]).toEqual(['tranche.pano', -12, 'fut_couleur.pano']);
    await g.photographier(join(DOSSIER, 'panos.png'));
    await banque(T.faders.banques.echo);
    expect([await id(3), await valeur(3), await id(6)]).toEqual(['tranche.envoi_echo', 49, 'fut_couleur.echo']);
    await banque(T.faders.banques.reverbe);
    expect([await id(2), await valeur(2)]).toEqual(['tranche.envoi_reverbe', 38]);
    // Les macros sont celles de la piste choisie : on la choisit en haut de sa colonne.
    await banque(T.faders.banques.macros);
    await cliquer(nomme(T.matrice.choisir('Basse')));
    expect([await id(0), await valeur(0)]).toEqual(['macro.valeur', 34]);
    expect(await attribut(nomme(T.matrice.choisir('Basse')), 'aria-pressed')).toBe('true');
    expect(await texte('.banques .mot')).toBe(T.faders.macrosDe('Basse'));
    await g.photographier(join(DOSSIER, 'macros.png'));
  });

  it('le live : un pad vaut 0,5 tant qu’on le tient ; un fader reste ; son nom le remet au repos', async () => {
    await ouvrir();
    const tenu = (effet: string): Promise<string | null> => attribut(`button[data-effet=${effet}]`, 'aria-pressed');
    expect(await tenu('gel')).toBe('false');
    // Un appui, regardé avant et après son lever.
    const vus = await lire<string[]>(`(async () => {
      const b = ${q('button[data-effet=gel]')};
      const image = () => new Promise((ok) => requestAnimationFrame(ok));
      const vus = [];
      b.setPointerCapture = () => {};
      b.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 1, bubbles: true }));
      await image();
      vus.push(b.getAttribute('aria-pressed'));
      b.dispatchEvent(new PointerEvent('pointerup', { button: 0, pointerId: 1, bubbles: true }));
      await image();
      vus.push(b.getAttribute('aria-pressed'));
      return vus;
    })()`);
    expect(vus).toEqual(['true', 'false']);
    // Une vraie souris, au même endroit : rien ne reste tenu.
    await cliquer('button[data-effet=flanger]');
    expect(await tenu('flanger')).toBe('false');

    const [x, y] = await g.milieu('[data-effet=filtre] [role=slider]');
    await g.glisser([
      [x, y],
      [x, y - 20],
      [x, y - 44],
    ]);
    expect(await attribut('[data-effet=filtre] [role=slider]', 'aria-valuenow')).toBe('50');
    await cliquer(nomme(T.live.remettre(T.live.doses.filtre)));
    expect(await attribut('[data-effet=filtre] [role=slider]', 'aria-valuenow')).toBe('0');
    // Rien de tout cela n'est au projet : le dernier geste à annuler est resté celui des planches.
    expect(await lire(`${q(`header ${nomme(CADRE.barre.refaire)}`)}.disabled`)).toBe(true);
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  /** Le morceau des maquettes, plus court : une mesure fait une seconde, une scène deux mesures. */
  const court = () =>
    projetFait(morceau(), [
      auMorceauDe('morceau.tempo', 240),
      ...[0, 1, 2, 3, 4, 5].map((rang) => auMorceauDe('scene.cycle', 2, rang)),
    ]);
  const deroules = (g: Grille): Promise<MsgDeroule[]> => g.recus('deroule');
  /** Les scènes qu'on a entendues, dans l'ordre. */
  const suite = async (g: Grille): Promise<number[]> =>
    (await deroules(g))
      .filter((d) => d.lecture === 1)
      .map((d) => d.scene)
      .filter((v, i, t) => v !== t[i - 1]);
  const dernier = (champ: string): string => `window.recus.filter((m) => m.type === 'deroule').at(-1)?.${champ}`;

  it('à Jouer, lire lit le morceau : chaque scène part seule, et il s’arrête au bout ; à Composer, la boucle', async () => {
    const g = await ouvrirLaGrille('jouer-deroule', { projet: court() });
    await g.lire();
    await g.sonne(BATTERIE);
    expect(await deroules(g)).toEqual([]);
    await g.arreter();
    await g.lieu('jouer');
    await g.oublier();
    await g.lire();
    // L'Intro n'a pas de basse, le Couplet en a une.
    await g.attendre('la première scène', `${dernier('scene')} === 0`);
    await g.attendre('la deuxième', `${dernier('scene')} === 1`);
    await g.sonne(BASSE, 5);
    await g.attendre(
      'le Couplet à l’écran',
      `${q('.droite .carte .scene')}.innerText === 'Couplet' || ${dernier('scene')} > 1`,
    );
    await g.photo('couplet');
    await g.attendre('la fin', `${dernier('fini')} === 1 && window.ici.lecture === 0`);
    expect(await suite(g)).toEqual([0, 1, 2, 3, 4, 5]);
    // Deux mesures chacune, à la mesure près : aucune n'a duré plus.
    expect(Math.max(...(await deroules(g)).map((d) => d.mesure))).toBe(1);
    await g.attendre('de quoi relire', `window.bouton(${s(CADRE.barre.lire)}) !== undefined`);
    await g.sansReproche();
  });

  it('une scène lancée part à sa mesure et la suite reprend ; la relancer pendant qu’elle attend l’annule', async () => {
    const g = await ouvrirLaGrille('jouer-lancer', {
      projet: projetFait(court(), [auMorceauDe('scene.cycle', 8, 0), auMorceauDe('morceau.depart', 1)]),
    });
    await g.lieu('jouer');
    await g.lire();
    await g.attendre('l’Intro', `${dernier('scene')} === 0`);
    // Elle attend les quatre mesures : le temps de la voir, et de l'annuler.
    await g.toucher(T.scenes.lancer(4, 'Pont'));
    await g.attendre('elle attend', `${dernier('demandee')} === 1 && ${dernier('suivante')} === 3`);
    await g.photo('demandee');
    await g.toucher(T.scenes.annuler(4, 'Pont'));
    await g.attendre('annulée', `${dernier('demandee')} === 0 && ${dernier('suivante')} === 1`);
    await g.toucher(T.scenes.lancer(4, 'Pont'));
    await g.attendre('le Pont', `${dernier('scene')} === 3`);
    const tous = await deroules(g);
    const i = tous.findIndex((d) => d.scene === 3);
    // La première position du Pont est à son début ; l'Intro s'est quittée au bout d'une quatrième mesure.
    expect(tous[i]?.mesure).toBe(0);
    expect((tous[i - 1]?.mesure ?? 0) % 4).toBe(3);
    await g.attendre('la suite', `${dernier('scene')} === 4`);
    expect(await suite(g)).toEqual([0, 3, 4]);
    // Arrêté en route, il repart de là.
    await g.arreter();
    const la = await g.app.page<number>(dernier('scene'));
    await g.oublier();
    await g.lire();
    await g.attendre('la reprise', `${dernier('lecture')} === 1`);
    expect((await deroules(g)).find((d) => d.lecture === 1)?.scene).toBe(la);
    await g.sansReproche();
  });

  it('couper, écouter seule, un fût seul, une case de la scène : cela s’entend, et s’annule', async () => {
    const g = await ouvrirLaGrille('jouer-couper', {
      projet: projetFait(morceau(), [auMorceauDe('scene.cycle', 64, 2)]),
    });
    await g.lieu('jouer');
    await g.toucher(T.scenes.lancer(3, 'Refrain'));
    await g.sonne(BASSE);
    await g.toucher(T.faders.couper('Basse'));
    await g.tait(BASSE);
    await g.toucher(T.faders.couper('Basse'));
    await g.sonne(BASSE);

    await g.toucher(T.faders.isoler('Mélodie'));
    await g.tait(BASSE);
    await g.tait(BATTERIE);
    await g.sonne(MELODIE);
    await g.annuler();
    await g.sonne(BATTERIE);

    // Une case éteinte dans la scène qui joue se tait tout de suite.
    await g.app.page(`${q(nomme(T.matrice.joue('Basse', 3, 'Refrain')))}.click()`);
    await g.tait(BASSE);
    await g.photo('case-eteinte');
    await g.annuler();
    await g.sonne(BASSE);

    // Le kick seul : aucun autre fût ne sonne, ni aucune autre piste.
    await g.toucher(T.faders.isoler('Kick'));
    await g.tait(BASSE);
    await g.oublier();
    await g.releves(120);
    const futs = (await g.recus('niveaux')).map((n) => n.futs);
    expect(Math.max(...futs.map((f) => f[0] ?? -200))).toBeGreaterThan(-60);
    // Ce qui sonnait encore a fini : on juge la seconde moitié.
    const apres = futs.slice(Math.floor(futs.length / 2));
    expect(Math.max(...apres.flatMap((f) => f.slice(1)))).toBeLessThan(-100);
    await g.photo('kick-seul');
    // La scène qui joue ne le joue plus : isolé, il s'entend encore ; rendu, elle le tait.
    const kick = async (): Promise<number> => {
      await g.oublier();
      await g.releves(120);
      const vus = (await g.recus('niveaux')).map((n) => n.futs[0] ?? -200);
      return Math.max(...vus.slice(Math.floor(vus.length / 2)));
    };
    await g.app.page(`${q(nomme(T.matrice.joue('Kick', 3, 'Refrain')))}.click()`);
    expect(await kick()).toBeGreaterThan(-60);
    await g.photo('kick-seul-hors-scene');
    await g.toucher(T.faders.isoler('Kick'));
    await g.sonne(BASSE);
    expect(await kick()).toBeLessThan(-100);
    await g.annuler();
    await g.annuler();
    await g.annuler();
    await g.sonne(BASSE);

    // Le fader du général, tout en bas.
    await g.touche('Home', {}, `.general [role=slider]`);
    await g.tait(GENERAL);
    await g.annuler();
    await g.sonne(GENERAL);
    await g.sansReproche();
  });
});
