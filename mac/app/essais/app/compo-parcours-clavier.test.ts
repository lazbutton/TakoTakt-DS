// La fenêtre à deux modes au clavier seul (S114). Dans la galerie, de vraies touches : ⌃Tab passe d'une partie de la
// fenêtre à l'autre, ⌥Tab s'arrête sur tout ce qui se touche, avec un anneau qu'on voit ; un tiroir et une feuille
// ouverts au clavier rendent le focus en se fermant ; ⌘C, ⌘X, ⌘V, ⌘D, et le menu Édition à la souris. Puis l'app, avec
// le vrai moteur : du départ au WAV, sans une seule souris.
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { ACCORDS as TEXTES_ACCORDS } from '../../src/interface/textes/accords';
import { CADRE } from '../../src/interface/textes/cadre';
import { COMPO_GRILLE } from '../../src/interface/textes/compo-grille';
import { COMPO_PISTES } from '../../src/interface/textes/compo-pistes';
import { COMPO_SON } from '../../src/interface/textes/compo-son';
import { COMPOSER } from '../../src/interface/textes/composer';
import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { JOUER } from '../../src/interface/textes/jouer';
import { MIXER } from '../../src/interface/textes/mixer';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { lireProjet, sorteDe, valeurDe, type Projet } from '../../src/modele';
import { HUIT_D_UN_INSTRUMENT } from '../../src/modele/huit';
import { auDepartDeCompo, GRAND, lireWav, PORTABLE, type Compo } from './compo';
import { ARPEGE, BASSE, BATTERIE, ECHO, laDemo, MELODIE, s, toutFermer } from './parcours';

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const NOM = `((e) => e === null || e === document.body ? '' : (e.getAttribute('aria-label') ?? e.innerText.trim().split('\\n')[0]))`;

describe('dans la galerie, de vraies touches', () => {
  const DOSSIER = join(import.meta.dirname, '../../../build/essais-app', `compo-parcours-clavier-${process.pid}`);
  let g: GalerieOuverte;

  beforeAll(async () => {
    rmSync(DOSSIER, { recursive: true, force: true });
    mkdirSync(DOSSIER, { recursive: true });
    await construireGalerie(DOSSIER);
    g = await lancerGalerie(DOSSIER);
  });
  afterAll(() => g.fermer());
  afterEach(async () => expect(await g.erreurs()).toEqual([]));

  const lire = <V>(code: string): Promise<V> => g.executer<V>(code);
  const image = (): Promise<unknown> => lire('new Promise((ok) => requestAnimationFrame(() => ok(true)))');
  async function ouvrir([l, h]: readonly [number, number] = PORTABLE, etat = ''): Promise<void> {
    await g.ouvrir('compo-Socle', l, h);
    await g.executer(POSEE);
    await lire(`void (() => { const { atelier, modes, lieux } = window.compo; ${etat} })()`);
    await image();
  }
  /** Où est le focus : la partie de la fenêtre, et l'élément. */
  const ici = (): Promise<[string, string]> =>
    lire(`(() => {
      const e = document.activeElement;
      const partie = e?.closest('header, section[data-zone], section[data-tiroir]');
      return [partie?.dataset.zone ?? partie?.dataset.tiroir ?? partie?.tagName.toLowerCase() ?? '', ${NOM}(e)];
    })()`);
  const partie = async (maj = false): Promise<string> => {
    await g.touche('Tab', { ctrl: true, maj });
    return (await ici())[0];
  };

  it('⌃Tab : la grille d’abord, puis chaque partie, et l’on revient où l’on était dans chacune', async () => {
    await ouvrir(PORTABLE, `lieux.choisirPiste(${MELODIE})`);
    await g.touche('Tab', { ctrl: true });
    expect(await ici()).toEqual(['grille', COMPOSER.grille('Mélodie')]);
    expect(await partie()).toBe('son');
    await g.touche('Tab', { ctrl: true });
    expect(await ici()).toEqual(['pistes', COMPO_PISTES.choisir('Mélodie')]);
    await g.touche('Tab', { ctrl: true });
    expect(await ici()).toEqual(['header', CADRE.barre.arreter]);
    // ⌥Tab avance dans la partie ; on l'y retrouve après un tour.
    await g.touche('Tab', { option: true });
    await g.touche('Tab', { option: true });
    const la = await ici();
    expect(la[0]).toBe('header');
    expect(la[1]).not.toBe(CADRE.barre.arreter);
    expect([await partie(true), await partie(true), await partie(true)]).toEqual(['pistes', 'son', 'grille']);
    expect(await partie(true)).toBe('header');
    expect(await ici()).toEqual(la);
    // Le mode n'a pas bougé : Tab seul en change.
    expect(await lire('window.compo.modes.mode')).toBe('compo');
    await g.touche('Tab');
    expect(await lire('window.compo.modes.mode')).toBe('live');
    await image();
    expect([await partie(), await partie(), await partie()]).toEqual(['scenes', 'live', 'pistes']);
  });

  it('un tiroir vient à la place de ce qu’il recouvre ; une feuille garde Tab pour elle', async () => {
    const tour = async (n: number): Promise<string[]> => {
      const l: string[] = [];
      for (let i = 0; i < n; i++) l.push(await partie());
      return l;
    };
    await ouvrir(PORTABLE, `modes.ouvrirTiroir('son')`);
    expect(await tour(4)).toEqual(['son', 'pistes', 'header', 'son']);
    await ouvrir(PORTABLE, `modes.ouvrirTiroir('accords')`);
    // La piste choisie est la batterie : à droite, le panneau d'un kit.
    expect(await tour(5)).toEqual(['accords', 'fut', 'pistes', 'header', 'accords']);
    await ouvrir(PORTABLE, `modes.ouvrirTiroir('mixage')`);
    expect(await tour(3)).toEqual(['mixage', 'header', 'mixage']);
    await ouvrir(PORTABLE, `lieux.ouvrir('exporter')`);
    await g.touche('Tab', { ctrl: true });
    expect(await lire(`document.activeElement.closest('[data-feuille]') !== null`)).toBe(true);
  });

  it('ouverts au clavier, un tiroir et une feuille rendent le focus en se fermant ; à la souris, rien ne l’a', async () => {
    await ouvrir(PORTABLE, `lieux.choisirPiste(${MELODIE})`);
    const focus = (nom: string): Promise<void> =>
      lire(`[...document.querySelectorAll('section[data-zone] button')].find((b) => ${NOM}(b) === ${s(nom)}).focus()`);
    // « Changer » n'est qu'à Expert (S220).
    await lire('void window.compo.modes.mettreExpert(true)');
    await image();
    // Une touche d'abord : Chromium montre le focus de qui se sert du clavier.
    await partie();
    await focus(COMPO_SON.sculpter);
    await g.touche('Enter');
    await image();
    expect((await ici())[0]).toBe('son');
    expect(await lire(`document.activeElement.closest('[data-tiroir]') !== null`)).toBe(true);
    await g.touche('Escape');
    await image();
    expect(await lire(`document.activeElement.closest('[data-tiroir]')`)).toBeNull();
    expect((await ici())[1]).toBe(COMPO_SON.sculpter);
    await focus(FENETRE.dock.changer);
    await g.touche('Enter');
    await image();
    expect(await lire(`${q('[data-feuille]')}?.dataset.feuille`)).toBe('sons-complet');
    await g.touche('Escape');
    await image();
    expect((await ici())[1]).toBe(FENETRE.dock.changer);
    // À la souris.
    const [x, y] = await lire<[number, number]>(
      `(() => { const r = [...document.querySelectorAll('section[data-zone] button')].find((b) => ${NOM}(b) === ${s(COMPO_SON.sculpter)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`,
    );
    await g.cliquer(x, y);
    await image();
    await g.touche('Escape');
    await image();
    expect(await lire('document.activeElement === document.body')).toBe(true);
  });

  /** Ce qui se touche, vu, et que ni Tab ni les flèches d'un groupe n'atteindraient. */
  const PERDUS = `[...document.querySelectorAll('button, [role=button], [role=slider], [role=switch], [role=radio], input')]
    .filter((e) => e.checkVisibility() && !e.disabled && e.closest('[inert]') === null && e.tabIndex < 0)
    .filter((e) => e.closest('[role=radiogroup], [role=application], [role=grid], [role=listbox], [role=toolbar], [role=group], [role=tablist]') === null)
    .map((e) => e.className + ' ' + ${NOM}(e))`;
  /** L'allure d'un élément et de ce qui l'entoure : elle change quand il a le focus, ou l'on ne sait pas où l'on est. */
  const ALLURE = `((e) => {
    const l = [e, ...[...e.querySelectorAll('*')].slice(0, 60)];
    for (let p = e.parentElement, i = 0; p !== null && i < 3; p = p.parentElement, i++) l.push(p);
    return l.map((x) => ((c) => [c.outlineStyle, c.outlineWidth, c.outlineColor, c.boxShadow, c.backgroundColor, c.color, c.stroke].join())(getComputedStyle(x))).join('|');
  })`;
  const LIEUX: readonly (readonly [string, string, readonly [number, number]])[] = [
    ['Compo', '', PORTABLE],
    ['Live', `modes.aller('live')`, PORTABLE],
    ['le son en grand', `modes.ouvrirTiroir('son')`, PORTABLE],
    ['le son en grand, en Expert', `modes.mettreExpert(true); modes.ouvrirTiroir('son')`, PORTABLE],
    ['le mixage', `modes.ouvrirTiroir('mixage')`, PORTABLE],
    ['les accords', `modes.ouvrirTiroir('accords')`, PORTABLE],
    ['les tranches d’une grande fenêtre', '', GRAND],
  ];
  it.each(LIEUX)('%s : ⌥Tab s’arrête sur tout ce qui se touche, et l’on voit où', async (_, etat, taille) => {
    await ouvrir(taille, etat);
    expect(await lire(PERDUS)).toEqual([]);
    const attendus = await lire<number>(`(() => {
      window.vus = new Set();
      window.sansAnneau = [];
      window.avant = null;
      window.attendus = [...document.querySelectorAll('button, input, [tabindex]')]
        .filter((e) => e.tabIndex >= 0 && !e.disabled && e.checkVisibility() && e.closest('[inert]') === null);
      return window.attendus.length;
    })()`);
    for (let i = 0; i < attendus + 4; i++) {
      await g.touche('Tab', { option: true });
      await lire(`void (() => {
        const e = document.activeElement;
        if (window.avant !== null) {
          const [a, allure] = window.avant;
          if (a.isConnected && a !== e && ${ALLURE}(a) === allure) window.sansAnneau.push(${NOM}(a) || a.className);
        }
        window.avant = e === document.body ? null : [e, ${ALLURE}(e)];
        window.vus.add(e);
      })()`);
    }
    expect(await lire(`window.attendus.filter((e) => e.isConnected && !window.vus.has(e)).map(${NOM})`)).toEqual([]);
    expect(await lire(`[...new Set(window.sansAnneau)]`)).toEqual([]);
    expect(await lire('window.compo.modes.mode')).toBe(etat.includes('live') ? 'live' : 'compo');
  });

  const joue = (rang: number, tranche = BATTERIE): Promise<boolean> =>
    lire(
      `window.compo.atelier.valeur({ tranche: ${tranche}, rang: ${rang}, id: ${s(tranche === BATTERIE ? 'frappe.actif' : 'pas.actif')} }) === 1`,
    );

  it('⌘A, ⌘C, ⌘X, ⌘V, ⌘D : où que soit le focus ; pas sous un tiroir, ni dans un champ', async () => {
    await ouvrir(
      PORTABLE,
      `lieux.choisirPiste(${BATTERIE}); for (const rang of [36, 37, 40]) atelier.regler({ tranche: 4, rang, id: 'frappe.actif' }, 0);`,
    );
    const [x, y] = await g.milieu(
      `[aria-label="${COMPOSER.case('Kick', 5)}"], [aria-label="${COMPO_GRILLE.case('Kick', 1, 5)}"]`,
    );
    await g.cliquer(x, y, 1, { maj: true });
    expect(await joue(4)).toBe(true);
    await g.touche('c', { cmd: true });
    // La mesure 3, d'un clic sur son bouton, qui ne garde pas le focus.
    const [mx, my] = await g.milieu(`[aria-label="${COMPO_GRILLE.mesure(3)}"]`);
    await g.cliquer(mx, my);
    expect(await joue(36)).toBe(false);
    await g.touche('v', { cmd: true });
    expect(await joue(36)).toBe(true);
    await g.touche('d', { cmd: true });
    expect(await joue(37)).toBe(true);
    await g.touche('x', { cmd: true });
    expect([await joue(36), await joue(37)]).toEqual([true, false]);
    await g.touche('z', { cmd: true });
    expect(await joue(37)).toBe(true);
    await g.touche('a', { cmd: true });
    // Sous un tiroir, la grille ne se voit pas : rien ne s'y colle.
    await lire(`window.compo.modes.ouvrirTiroir('son')`);
    await image();
    const projet = await lire<string>('JSON.stringify(window.compo.atelier.projet)');
    for (const t of ['x', 'v', 'd']) await g.touche(t, { cmd: true });
    expect((await lire<string>('JSON.stringify(window.compo.atelier.projet)')) === projet).toBe(true);
  });

  it('le menu Édition, à la souris : copier, coller, couper', async () => {
    await ouvrir(
      PORTABLE,
      `lieux.choisirPiste(${BATTERIE}); atelier.regler({ tranche: 4, rang: 36, id: 'frappe.actif' }, 0);`,
    );
    const [x, y] = await g.milieu(
      `[aria-label="${COMPOSER.case('Kick', 5)}"], [aria-label="${COMPO_GRILLE.case('Kick', 1, 5)}"]`,
    );
    await g.cliquer(x, y, 1, { maj: true });
    // Ce que fait macOS d'une entrée du menu : la commande d'édition de la page, sans touche. (Une touche qui n'écrit
    // rien la porte ici.)
    const menu = (commande: string): Promise<unknown> =>
      g.commande('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'F13', code: 'F13', commands: [commande] });
    await menu('copy');
    const [mx, my] = await g.milieu(`[aria-label="${COMPO_GRILLE.mesure(3)}"]`);
    await g.cliquer(mx, my);
    await menu('paste');
    expect(await joue(36)).toBe(true);
    await menu('cut');
    expect(await joue(36)).toBe(false);
  });
});

describe('dans l’app, avec le vrai moteur', () => {
  afterEach(toutFermer);
  /** ⌥Tab : Tab seul change de mode. */
  const OPTION = { option: true } as const;
  const vers = (c: Compo, nom: string): Promise<void> => c.tabJusqua(nom, 250, OPTION);
  const entrer = async (c: Compo, nom: string): Promise<void> => {
    await vers(c, nom);
    await c.frapper('Enter');
  };
  /** ⌃Tab jusqu'à cette partie de la fenêtre. */
  async function partie(c: Compo, nom: string): Promise<void> {
    const vues: string[] = [];
    for (let i = 0; i < 6; i++) {
      await c.frapper('Tab', { ctrl: true });
      const la = await c.app.page<string>(
        `((p) => p?.dataset.zone ?? p?.dataset.tiroir ?? 'barre')(document.activeElement.closest('header, section[data-zone], section[data-tiroir]'))`,
      );
      if (la === nom) return;
      vues.push(la);
    }
    throw new Error(`⌃Tab ne mène pas à « ${nom} » ; vu : ${vues.join(' | ')}`);
  }
  const tiroir = (c: Compo, nom: string | null): Promise<unknown> =>
    c.attendre(`le tiroir ${nom}`, `(${q('section[data-tiroir]')}?.dataset.tiroir ?? null) === ${s(nom)}`);

  it('du départ au morceau enregistré et exporté, sans une seule souris', async () => {
    const c = await auDepartDeCompo('compo-clavier');
    await entrer(c, DEPART.reprendre.titre);
    await c.feuille('importer');
    await c.attendre('la démo lue', `window.bouton('Démo') !== undefined`);
    await entrer(c, REPRENDRE.reprendre);
    await c.feuille(null);

    // Les pistes : la Basse. La grille : un pas plus loin, posé ou retiré ; copié, collé dix pas après.
    await partie(c, 'grille');
    await partie(c, 'pistes');
    await entrer(c, COMPO_PISTES.choisir('Bass'));
    await partie(c, 'grille');
    for (let i = 0; i < 3; i++) await c.frapper('ArrowRight');
    await c.frapper('Enter');
    await c.attendre('de quoi annuler', `window.bouton(${s(CADRE.barre.annuler)}) !== undefined`);
    await c.frapper('a', { cmd: true });
    await c.frapper('d', { cmd: true });

    // Le son : une macro, le suivant ; Sculpter se déplie, une page, Échap rend le focus.
    await partie(c, 'son');
    await vers(c, FENETRE.dock.macro(1, HUIT_D_UN_INSTRUMENT[0]));
    await c.frapper('PageUp');
    // « Changer » n'est qu'à Expert (S220).
    await c.expert(true);
    await entrer(c, FENETRE.dock.changer);
    await c.feuille('sons-complet');
    await c.frapper('Escape');
    await c.feuille(null);
    await entrer(c, COMPO_SON.sculpter);
    await tiroir(c, 'son');
    await entrer(c, SCULPTER.fil.etages.mouvement);
    await c.attendre('la page Mouvement', `${q('.sculpter[data-page]')}.dataset.page === 'mouvement'`);
    await c.frapper('Escape');
    await tiroir(c, null);
    expect(await c.app.page('window.nom(document.activeElement)')).toBe(COMPO_SON.sculpter);

    // Les accords, de la bande au-dessus de la grille : le premier devient le sixième degré.
    await partie(c, 'grille');
    const accord = await c.app.page<string>(`window.nom(${q('section[data-zone="grille"] .accords button')})`);
    await c.frapper('Tab', { maj: true });
    for (let i = 0; i < 12 && (await c.app.page<string>('window.nom(document.activeElement)')) !== accord; i++)
      await c.frapper('Tab', { maj: true });
    await c.frapper('Enter');
    await tiroir(c, 'accords');
    const vi = await c.app.page<string>(
      `[...document.querySelectorAll('section[data-tiroir] button')].map(window.nom).find((n) => n.includes(${s(TEXTES_ACCORDS.palette.tuile('', 'vi', ''))}))`,
    );
    await entrer(c, vi);
    await c.frapper('Escape');
    await tiroir(c, null);

    // Le mixage : le fader de l'Écho descend, l'Arpège se coupe ; Espace, sur un fader, lit et arrête.
    await partie(c, 'pistes');
    await entrer(c, COMPO_PISTES.mixage);
    await tiroir(c, 'mixage');
    await entrer(c, COMPO_PISTES.couper('Arp'));
    await vers(c, MIXER.tranche.fader('Echo'));
    await c.frapper('PageDown');
    await c.frapper(' ');
    await c.attendre('la lecture', 'window.ici?.lecture === 1');
    await c.entendre(BASSE, true);
    await c.entendre(ARPEGE, false);
    await c.frapper(' ');
    await c.attendre('l’arrêt', 'window.ici?.lecture === 0');
    await c.frapper('Escape');
    await tiroir(c, null);

    // Une piste de plus : la feuille prend le clavier, les flèches choisissent la sorte, Entrée la crée.
    await partie(c, 'pistes');
    await entrer(c, COMPO_PISTES.ajouter(6));
    await c.feuille('piste');
    await c.frapper('ArrowLeft');
    const sorte = await c.app.page<string>('document.activeElement.dataset.sorte');
    await c.frapper('Enter');
    await c.feuille(null);
    await c.attendre('la sixième piste', `${q('[data-place="6"] .choisir')} !== null`);
    // Elle arrive sans une note : la grille en reçoit une. (⌃Tab y revient à l'accord, d'où l'on était parti.)
    await partie(c, 'grille');
    await vers(c, await c.app.page<string>(`window.nom(${q('section[data-zone="grille"] [role=application]')})`));
    await c.frapper('ArrowRight');
    await c.frapper('Enter');

    // Live : une case de la matrice bascule, une scène de plus.
    await c.frapper('Tab');
    await c.attendre('Live', `${q('.fenetre')}.dataset.mode === 'live'`);
    await partie(c, 'scenes');
    await c.frapper('ArrowRight');
    const [case_, jouait] = await c.app.page<[string, string]>(
      `[document.activeElement.dataset.case, document.activeElement.ariaPressed]`,
    );
    expect(case_).toBe('0-1');
    await c.frapper('Enter');
    await c.attendre('la case a changé', `document.activeElement.ariaPressed !== ${s(jouait)}`);
    await entrer(c, JOUER.scenes.ajouter);
    await c.frapper('Tab');
    await c.attendre('Compo', `${q('.fenetre')}.dataset.mode === 'compo'`);

    // ⇧⌘S, puis ce que dit le fichier.
    const chemin = join(c.dossier, 'Clavier.atelier');
    await c.app.demander({ faire: 'dialogues', chemins: [chemin] });
    await c.frapper('s', { cmd: true, maj: true });
    await c.attendre('enregistré', `document.body.innerText.includes(${s(CADRE.annonces.enregistre('Clavier'))})`);
    const p = lireProjet(readFileSync(chemin, 'utf8'));
    const demo = laDemo();
    const v = (x: Projet, tranche: number, id: Parameters<typeof valeurDe>[1]['id'], rang = 0): number =>
      valeurDe(x, { tranche, rang, id });
    const pleins = (x: Projet, t: number): number =>
      (x.pistes[t]?.pas ?? []).filter((y) => y.reglages['pas.actif'] === 1).length;
    expect(pleins(p, BASSE)).not.toBe(pleins(demo, BASSE));
    expect(v(p, BASSE, 'macro.valeur')).not.toBe(v(demo, BASSE, 'macro.valeur'));
    expect(v(p, 255, 'accord.fondamentale')).not.toBe(v(demo, 255, 'accord.fondamentale'));
    expect([v(p, ARPEGE, 'tranche.muet'), v(p, ECHO, 'tranche.volume') < 0]).toEqual([1, true]);
    expect(p.places).toHaveLength(6);
    expect(sorteDe(p, p.places[5] ?? -1)).toBe(sorte);
    expect(pleins(p, p.places[5] ?? -1)).toBe(1);
    expect(v(p, 255, 'scene.basse')).toBe(jouait === 'true' ? 0 : 1);
    expect(v(p, 255, 'morceau.nb_scenes')).toBe(v(demo, 255, 'morceau.nb_scenes') + 1);

    // ⌘E, la boucle aux flèches, Exporter ; le fichier s'entend.
    await c.frapper('e', { cmd: true });
    await c.feuille('exporter');
    await c.attendre('où', `${q('[data-chemin]')}.innerText !== ''`);
    await vers(c, await c.app.page<string>(`window.nom(${q('[data-choix][tabindex="0"], [data-choix]')})`));
    await c.frapper('ArrowDown');
    await c.attendre('la boucle', `${q('[data-choix=boucle]')}.ariaChecked === 'true'`);
    await c.attendre('son nom', `${q('[data-chemin]')}.innerText.includes(${s(EXPORTER.nomDeLaBoucle('Clavier'))})`);
    await entrer(c, EXPORTER.exporter);
    await c.feuille(null);
    const wav = join(c.app.dossier, 'donnees', 'TakoTakt', `${EXPORTER.nomDeLaBoucle('Clavier')}.wav`);
    expect(existsSync(wav)).toBe(true);
    expect(lireWav(readFileSync(wav)).crete).toBeGreaterThan(-20);
    await c.sansReproche();
  }, 300_000);
});
