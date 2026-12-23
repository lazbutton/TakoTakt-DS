// Les accords de la nouvelle interface (S66). Dans la galerie, devant un faux moteur : chaque geste avec de vrais
// événements, et son annulation ; toutes les tailles de fenêtre. Avec le vrai moteur : ce qu'on pose, déplace, allonge
// ou retire s'entend et s'annule, note par note ; un accord écouté ne laisse rien. La planche : grille-vues.test.ts.
// L'harmonie elle-même : essais/unitaires/grille-accords.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { reglage } from '../../src/gen/registre';
import { notesDe } from '../../src/interface/etat/accords';
import { ACCORDS as T } from '../../src/interface/textes/accords';
import { CADRE } from '../../src/interface/textes/cadre';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { valeurParmi, type Reglages } from '../../src/modele';
import { ouvrirLaGrille, type Grille } from './grille';
import { ACCORDS, auMorceauDe, projetNu, regle, s, toutFermer } from './parcours';

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const qualite = (nom: string): number => reglage('accord.qualite').choix.indexOf(nom);

/** Ce que la page dit de la progression : « Bmaj7 2 mes. », et l'accord choisi. */
const PROGRESSION = `[...document.querySelectorAll('[data-accord]')].map((e) => e.innerText.trim().replace(/\\s+/g, ' '))`;
const CHOISI = `document.querySelector('[data-accord][aria-pressed=true]')?.innerText.trim().replace(/\\s+/g, ' ')`;
const DEPART = ['Bmaj7 2 mes.', 'Bm7 1 mes.', 'D 1 mes.'];

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-accords-${process.pid}`);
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
  async function ouvrir(largeur = 1440, hauteur = 900): Promise<void> {
    expect(await g.ouvrir('grille-Accord', largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
  }
  const cliquer = async (selecteur: string, option = false): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y, 1, { option });
    await image();
  };
  const photo = (nom: string, l?: number, h?: number): Promise<void> =>
    g.photographier(join(DOSSIER, `${nom}.png`), l, h);
  const progression = (): Promise<string[]> => lire(PROGRESSION);
  const choisi = (): Promise<string> => lire(CHOISI);
  /** La boucle : « Bmaj7 I ». */
  const boucle = (): Promise<string[]> =>
    lire(`[...document.querySelectorAll('.boucle .accords button')].map((b) =>
      b.querySelector('.accord').innerText + ' ' + b.querySelector('.degre').innerText)`);
  const annuler = (): Promise<void> => cliquer(`header ${nomme(CADRE.barre.annuler)}`);
  /** Rien n'est à annuler que le dernier geste des planches (le swing). */
  const intact = async (): Promise<void> => {
    await annuler();
    expect(await lire(`${q(`header ${nomme(CADRE.barre.annuler)}`)}.disabled`)).toBe(true);
    expect(await progression()).toEqual(DEPART);
    await cliquer(`header ${nomme(CADRE.barre.refaire)}`);
  };
  const accord = (rang: number): string => `[data-accord="${rang}"]`;
  const segment = (rangee: string, rang: number): string => `${nomme(rangee)} [role=radio]:nth-child(${rang + 1})`;
  const coche = (rangee: string): Promise<string | null> =>
    lire(`${q(`${nomme(rangee)} [aria-checked=true]`)}?.innerText.trim() ?? null`);
  const tuiles = (): Promise<string[]> =>
    lire(
      `[...document.querySelectorAll('.palette .rangee')].map((r) => [...r.querySelectorAll('.nom')].map((n) => n.innerText).join(' '))`,
    );

  describe('la palette', () => {
    it('un clic pose l’accord à la place de celui qu’on a choisi ; Option-clic n’écrit rien', async () => {
      await ouvrir();
      const em7 = nomme(T.palette.tuile('Em7', 'iv', 'E G B D'));
      await cliquer(em7, true);
      expect(await progression()).toEqual(DEPART);
      await intact();

      await cliquer(em7);
      expect(await progression()).toEqual(['Bmaj7 2 mes.', 'Em7 1 mes.', 'D 1 mes.']);
      expect(await boucle()).toEqual(['Bmaj7 I', 'Em7 iv', 'D bIII']);
      expect(await lire(`${q(em7)}.getAttribute('aria-pressed')`)).toBe('true');
      await annuler();
      expect(await progression()).toEqual(DEPART);
      // Reposer le même n'est rien à annuler.
      await cliquer(nomme(T.palette.tuile('Bm7', 'i', 'B D F# A')));
      await intact();
    });

    it('elle a autant de notes que l’accord choisi', async () => {
      await ouvrir();
      expect(await tuiles()).toEqual(['Bmaj7 C#m7 D#m7 Emaj7 F#7 G#m7 A#m7b5', 'Bm7 C#m7b5 Dmaj7 Em7 F#m7 Gmaj7 A7']);
      await cliquer(accord(2));
      expect(await choisi()).toBe('D 1 mes.');
      expect(await tuiles()).toEqual(['B C#m D#m E F# G#m A#dim', 'Bm C#dim D Em F#m G A']);
      await photo('triades');
    });

    it('la tonalité change la palette et les degrés, jamais ce qui est écrit', async () => {
      await ouvrir();
      await cliquer(`header ${nomme(FENETRE.barre.tonalite('B majeur'))}`);
      await lire(`new Promise((ok) => {
        const voir = () => (document.activeElement.getAttribute('role') === 'option' ? ok(true) : setTimeout(voir, 10));
        voir();
      })`);
      await lire(`[...document.querySelectorAll('[role=option]')].find((o) => o.innerText === 'D').click()`);
      await image();
      expect(await progression()).toEqual(DEPART);
      expect(await boucle()).toEqual(['Bmaj7 VI', 'Bm7 vi', 'D I']);
      expect((await tuiles())[0]).toBe('Dmaj7 Em7 F#m7 Gmaj7 A7 Bm7 C#m7b5');
      await photo('tonalite');
    });

    it('« Autre accord » : douze fondamentales, vingt et une qualités ; l’accord d’ailleurs se montre sur sa tuile', async () => {
      await ouvrir();
      await cliquer(nomme(T.palette.autre));
      expect(await lire(`document.querySelectorAll('.tous .accord').length`)).toBe(21);
      await photo('tous');
      // Regarder une autre fondamentale n'écrit rien.
      await lire(`[...document.querySelectorAll('.fondamentale')].find((b) => b.innerText === 'C').click()`);
      await image();
      await intact();
      await cliquer(nomme(T.palette.tuile('C6', 'bII', 'C E G A')), true);
      await intact();
      await cliquer(nomme(T.palette.tuile('C6', 'bII', 'C E G A')));
      expect(await progression()).toEqual(['Bmaj7 2 mes.', 'C6 1 mes.', 'D 1 mes.']);
      await lire(
        `[...document.querySelectorAll('.tous button')].find((b) => b.innerText.trim() === ${s(T.tous.retour)}).click()`,
      );
      await image();
      expect(await lire(`${q(nomme(T.palette.autreChoisi('C6', 'bII')))} !== null`)).toBe(true);
      await photo('ailleurs');
      await annuler();
      expect(await progression()).toEqual(DEPART);
    });
  });

  describe('la couleur', () => {
    it('chaque choix se pose et s’annule ; avec Option, il s’écoute seulement', async () => {
      await ouvrir();
      const C = T.couleur;
      const nom = (): Promise<string> => lire(`${q('.couleur .nom')}.innerText`);
      for (const [rangee, rang, attendu, vu] of [
        [C.notes.etiquette, 2, 'Bm9', '9e'],
        [C.renversement.etiquette, 1, 'Bm7/D', '1'],
        [C.voicing.etiquette, 1, 'Bm7/F#', 'Drop 2'],
        [C.octave.etiquette, 3, 'Bm7', '+1'],
      ] as const) {
        const avant = await coche(rangee);
        await cliquer(segment(rangee, rang), true);
        expect(await coche(rangee), rangee).toBe(avant);
        await intact();
        await cliquer(segment(rangee, rang));
        expect(await coche(rangee)).toBe(vu);
        expect(await nom()).toBe(attendu);
        await annuler();
        expect(await coche(rangee)).toBe(avant);
        await intact();
      }
      // Le clavier montre les notes telles qu'elles sonnent.
      expect(await lire(`${q('.clavier svg')}.getAttribute('aria-label')`)).toBe(C.clavier('B3 D4 F#4 A4'));
    });

    it('ce qui ne serait pas juste est gris : la neuvième du troisième degré, le troisième renversement d’une triade', async () => {
      await ouvrir();
      const gris = (rangee: string): Promise<string[]> =>
        lire(`[...document.querySelectorAll(${s(`${nomme(rangee)} :disabled`)})].map((b) => b.innerText.trim())`);
      expect(await gris(T.couleur.notes.etiquette)).toEqual([]);
      await cliquer(nomme(T.palette.tuile('D#m7', 'iii', 'D# F# A# C#')));
      expect(await gris(T.couleur.notes.etiquette)).toEqual(['9e']);
      await cliquer(accord(2));
      expect(await gris(T.couleur.renversement.etiquette)).toEqual(['3']);
    });
  });

  describe('la progression', () => {
    it('glisser déplace : une barre dit où, un geste fait une annulation', async () => {
      await ouvrir();
      const [x, y] = await g.milieu(accord(0));
      const [ailleurs] = await g.milieu(accord(2));
      // En route, on voit où il tombera, et rien n'est encore écrit.
      const souris = (type: string, a: number): Promise<unknown> =>
        g.commande('Input.dispatchMouseEvent', { type, x: a, y, button: 'left', buttons: 1, clickCount: 1 });
      await souris('mousePressed', x);
      await souris('mouseMoved', x + 60);
      await souris('mouseMoved', ailleurs + 10);
      await image();
      expect(await lire(`${q('.progression .barre')} !== null`)).toBe(true);
      expect(await progression()).toEqual(DEPART);
      await photo('glisse');
      await g.commande('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: ailleurs + 10,
        y,
        button: 'left',
        clickCount: 1,
      });
      await image();
      expect(await progression()).toEqual(['Bm7 1 mes.', 'D 1 mes.', 'Bmaj7 2 mes.']);
      expect(await choisi()).toBe('Bmaj7 2 mes.');
      expect(await boucle()).toEqual(['Bm7 i', 'D bIII', 'Bmaj7 I']);
      await annuler();
      expect(await progression()).toEqual(DEPART);
      await intact();
    });

    it('glisser vers la gauche, et revenir : le premier déplace, le second n’écrit rien', async () => {
      await ouvrir();
      const [x, y] = await g.milieu(accord(2));
      const [debut] = await g.milieu(accord(0));
      await g.glisser([
        [x, y],
        [x - 40, y],
        [debut - 10, y],
      ]);
      await image();
      expect(await progression()).toEqual(['D 1 mes.', 'Bmaj7 2 mes.', 'Bm7 1 mes.']);
      await annuler();
      await g.glisser([
        [x, y],
        [x - 60, y],
        [x, y],
      ]);
      await image();
      await intact();
    });

    it('tirer le bord allonge, et la boucle suit ; tout le glissé s’annule d’un coup', async () => {
      await ouvrir();
      const bord = await lire<[number, number]>(
        `(() => { const r = ${q(accord(1))}.getBoundingClientRect(); return [r.right - 4, r.y + r.height / 2]; })()`,
      );
      const large = (): Promise<number> =>
        lire(`document.querySelectorAll('.boucle .accords button')[1].getBoundingClientRect().width`);
      const avant = await large();
      await g.glisser([bord, [bord[0] + 20, bord[1]], [bord[0] + 40, bord[1]], [bord[0] + 64, bord[1]]]);
      await image();
      expect(await progression()).toEqual(['Bmaj7 2 mes.', 'Bm7 2 mes.', 'D 1 mes.']);
      expect(await large()).toBeGreaterThan(avant * 1.9);
      expect(await coche(T.duree)).toBe('2 mesures');
      await annuler();
      await intact();
      await g.glisser([bord, [bord[0] - 10, bord[1]], [bord[0] - 16, bord[1]]]);
      await image();
      expect(await progression()).toEqual(['Bmaj7 2 mes.', 'Bm7 3 t.', 'D 1 mes.']);
      expect(await coche(T.duree)).toBeNull();
    });

    it('ajouter, retirer, avancer, reculer, la durée', async () => {
      await ouvrir();
      // Après D, d'ailleurs que la tonalité : le premier degré. Il a autant de notes que D, et sa durée.
      const ajouter = nomme(T.progression.ajouterQuoi('B'));
      await cliquer(ajouter, true);
      await intact();
      await cliquer(ajouter);
      expect(await progression()).toEqual([...DEPART, 'B 1 mes.']);
      expect(await choisi()).toBe('B 1 mes.');
      await cliquer(nomme(T.avancer));
      expect(await progression()).toEqual(['Bmaj7 2 mes.', 'Bm7 1 mes.', 'B 1 mes.', 'D 1 mes.']);
      expect(await choisi()).toBe('B 1 mes.');
      await cliquer(nomme(T.reculer));
      expect(await progression()).toEqual([...DEPART, 'B 1 mes.']);
      await cliquer(segment(T.duree, 0));
      expect(await choisi()).toBe('B 2 t.');
      await cliquer(nomme(T.retirer));
      expect(await progression()).toEqual(DEPART);
      for (let i = 0; i < 5; i++) await annuler();
      await intact();
    });

    it('au clavier : les flèches choisissent, déplacent, allongent ; Suppr retire ; il en reste toujours un', async () => {
      await ouvrir();
      await cliquer(accord(0));
      expect(await choisi()).toBe('Bmaj7 2 mes.');
      await g.touche('ArrowRight');
      await image();
      expect(await choisi()).toBe('Bm7 1 mes.');
      await g.touche('ArrowRight', { maj: true });
      await image();
      expect(await choisi()).toBe('Bm7 5 t.');
      await g.touche('ArrowRight', { option: true });
      await image();
      expect(await progression()).toEqual(['Bmaj7 2 mes.', 'D 1 mes.', 'Bm7 5 t.']);
      for (let i = 0; i < 3; i++) {
        await g.touche('Delete');
        await image();
      }
      expect(await progression()).toEqual(['Bmaj7 2 mes.']);
      expect(await lire(`${q(nomme(T.retirer))}.disabled`)).toBe(true);
      for (let i = 0; i < 4; i++) await annuler();
      await intact();
    });
  });

  describe('une fenêtre de n’importe quelle taille', () => {
    /** Ce qui se touche et sort, ou se recouvre ; et les textes des tuiles qui débordent de la leur. */
    const reproches = (): Promise<string[]> =>
      lire(`[
        ...[...document.querySelectorAll('.lieu button, .lieu [role=button], .lieu [role=radio]')].filter((e) => {
          const r = e.getBoundingClientRect();
          const l = document.querySelector('.fenetre .lieu').getBoundingClientRect();
          if (r.left < l.left || r.top < l.top || r.right > l.right + 0.5 || r.bottom > l.bottom + 0.5) return true;
          const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return !(e.contains(vu) || vu?.contains(e));
        }).map((e) => 'touche : ' + (e.getAttribute('aria-label') ?? e.innerText)),
        ...[...document.querySelectorAll('.palette .rangee button')]
          .filter((e) => [...e.children].some((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right - 2))
          .map((e) => 'texte : ' + e.innerText),
        ...[...document.querySelectorAll('.couleur, .couleur > *')]
          .filter((e) => e.getBoundingClientRect().bottom > document.querySelector('.fenetre .lieu').getBoundingClientRect().bottom)
          .map((e) => 'couleur : ' + e.className),
      ]`);

    it.each([
      [1180, 760],
      [1280, 800],
      [1440, 900],
      [1920, 1100],
    ])('%i × %i : rien ne sort, rien ne déborde, avec les accords les plus longs et seize accords', async (l, h) => {
      await ouvrir(l, h);
      expect(await reproches()).toEqual([]);
      await photo(`taille-${l}`, l, h);
      await cliquer(segment(T.couleur.notes.etiquette, 2));
      expect(await reproches()).toEqual([]);
      await cliquer(nomme(T.palette.autre));
      expect(await reproches()).toEqual([]);
      await photo(`taille-${l}-tous`, l, h);
      await lire(
        `[...document.querySelectorAll('.tous button')].find((b) => b.innerText.trim() === ${s(T.tous.retour)}).click()`,
      );
      for (let i = 0; i < 13; i++) await cliquer('.palette .progression > button');
      expect((await progression()).length).toBe(16);
      expect(await lire(`${q('.palette .progression > button')}.disabled`)).toBe(true);
      expect(await reproches()).toEqual([]);
      await photo(`taille-${l}-seize`, l, h);
    });

    it('en mode complet, le même lieu', async () => {
      await ouvrir();
      await cliquer('header [role=radiogroup] [role=radio]:nth-child(2)');
      expect(await lire(`${q('.fenetre')}.dataset.lieu`)).toBe('accords');
      expect(await reproches()).toEqual([]);
      await photo('complet');
    });
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  // La piste Accords seule, en sinus : le spectre dit alors chaque note. Ses bandes font un sixième d'octave.
  const [BANDES, DE_HZ, A_HZ] = [64, 20, 20_000];
  const bande = (note: number): number =>
    Math.floor((BANDES * Math.log((440 * 2 ** ((note - 69) / 12)) / DE_HZ)) / Math.log(A_HZ / DE_HZ));
  const depart = projetNu(
    regle(ACCORDS, 'osc1.onde', 3),
    regle(ACCORDS, 'osc1.phase', 1),
    regle(ACCORDS, 'filtre1.actif', 0),
    regle(ACCORDS, 'env_ampli.attaque', 5),
    regle(ACCORDS, 'env_ampli.relache', 5),
    regle(ACCORDS, 'motif.longueur', 16),
    ...Array.from({ length: 16 }, (_, i) => regle(ACCORDS, 'pas.actif', 1, i)),
    auMorceauDe('morceau.tonique', 11),
    auMorceauDe('morceau.nb_accords', 2),
    auMorceauDe('accord.fondamentale', 11, 0),
    auMorceauDe('accord.qualite', qualite('maj7'), 0),
    auMorceauDe('accord.duree', 2, 0),
    auMorceauDe('accord.fondamentale', 4, 1),
    auMorceauDe('accord.qualite', qualite('maj7'), 1),
    auMorceauDe('accord.duree', 2, 1),
  );
  const accord = (fondamentale: number, nom: string, plus: Reglages = {}): Reglages => ({
    'accord.fondamentale': fondamentale,
    'accord.qualite': qualite(nom),
    ...plus,
  });

  async function ouvrir(nom: string): Promise<Grille> {
    const g = await ouvrirLaGrille(nom, { projet: depart });
    await g.app.page(`void window.atelier.moteur.envoyer(1, [{ type: 'ecoute', sondes: 255, spectres: 1 }])`);
    // Chaque spectre, et l'accord que jouait le moteur.
    await g.app.page(`(() => {
      window.entendus = [];
      window.atelier.moteur.recevoir((lot) => {
        for (const m of lot) if (m.type === 'spectres') window.entendus.push({
          accord: window.ici?.lecture === 1 ? window.ici.accord : null, points: [...m.tranches[${ACCORDS}].points] });
      });
    })()`);
    await g.toucher(FENETRE.boucle.choisirProgression);
    await g.attendre('les accords', `document.querySelector('.fenetre').dataset.lieu === 'accords'`);
    return g;
  }
  /** Attend un spectre où sonnent toutes les notes de cet accord et aucune autre ; « rang » : pendant que le moteur dit
   * jouer l'accord de ce rang (null : à l'arrêt). */
  async function entendre(g: Grille, a: Reglages, rang: number | null): Promise<void> {
    const bandes = [...new Set(notesDe(a).map(bande))];
    await g.app.page('window.entendus.length = 0');
    await g.attendre(
      `${notesDe(a).join(' ')} au rang ${String(rang)}`,
      `window.entendus.some(({ accord, points }) => {
        if (accord !== ${String(rang)}) return false;
        const haut = Math.max(...points);
        if (haut < -60) return false;
        const la = points.flatMap((p, i) => (p > haut - 12 ? [i] : []));
        const voulues = ${s(bandes)};
        const pres = (x, l) => l.some((y) => Math.abs(x - y) <= 1);
        return voulues.every((b) => pres(b, la)) && la.every((b) => pres(b, voulues));
      })`,
    );
  }
  const durees = (g: Grille, attendues: readonly number[]): Promise<unknown> =>
    // Les pas du morceau où chaque accord a été dit : son début et sa fin tombent là où la progression le veut.
    g.attendre(
      `les durées ${attendues.join(' ')}`,
      `(() => {
        const total = ${attendues.reduce((x, y) => x + y, 0) * 4};
        const vus = window.recus.filter((m) => m.type === 'position' && m.lecture === 1);
        const bornes = ${s(attendues.map((_, i) => attendues.slice(0, i).reduce((x, y) => x + y, 0) * 4))};
        const du = (p) => bornes.findLastIndex((b) => b <= p % total);
        const loin = (p) => [...bornes, total].every((b) => Math.abs((p % total) - b) > 0.6);
        const surs = vus.filter((m) => loin(m.pas_morceau)).slice(-40);
        return surs.length === 40 && new Set(surs.map((m) => m.accord)).size === bornes.length
          && surs.every((m) => m.accord === du(m.pas_morceau));
      })()`,
    );

  it('poser, colorer, déplacer, allonger, ajouter, retirer : cela s’entend, et s’annule', async () => {
    const g = await ouvrir('grille-accords-moteur');
    const [bmaj7, emaj7, gism7, fis7] = [accord(11, 'maj7'), accord(4, 'maj7'), accord(8, 'm7'), accord(6, '7')];
    const vu = (attendu: string[]): Promise<unknown> =>
      g.attendre(attendu.join(', '), `JSON.stringify(${PROGRESSION}) === ${s(s(attendu))}`);
    await g.lire();
    await entendre(g, bmaj7, 0);
    await entendre(g, emaj7, 1);
    await g.toucher(T.progression.accord(1, 'Bmaj7', '2 t.'));

    // Poser G#m7 à la place de Bmaj7.
    await g.app.page(`document.querySelector('[data-accord="0"]').focus()`);
    await g.touche('Enter', {}, '[data-accord="0"]');
    await g.toucher(T.palette.tuile('G#m7', 'vi', 'G# B D# F#'));
    await entendre(g, gism7, 0);
    await g.annuler();
    await entendre(g, bmaj7, 0);

    // Sa couleur : une octave plus bas.
    await g.app.page(`document.querySelectorAll(${s(`${nomme(T.couleur.octave.etiquette)} [role=radio]`)})[1].click()`);
    await entendre(g, { ...bmaj7, 'accord.octave': -1 }, 0);
    await g.annuler();
    await entendre(g, bmaj7, 0);

    // Le déplacer : l'autre passe devant.
    await g.toucher(T.reculer);
    await vu(['Emaj7 2 t.', 'Bmaj7 2 t.']);
    await entendre(g, emaj7, 0);
    await entendre(g, bmaj7, 1);
    await g.annuler();
    await entendre(g, bmaj7, 0);

    // L'allonger : le moteur y reste quatre temps.
    await g.oublier();
    await durees(g, [2, 2]);
    await g.touche('Enter', {}, '[data-accord="0"]');
    await g.toucher('1 mesure');
    await g.oublier();
    await durees(g, [4, 2]);
    await g.annuler();
    await g.oublier();
    await durees(g, [2, 2]);

    // En ajouter un (après E, le quatrième degré : F#7), puis le retirer.
    await g.toucher(T.progression.ajouterQuoi('F#7'));
    await vu(['Bmaj7 2 t.', 'Emaj7 2 t.', 'F#7 2 t.']);
    await entendre(g, fis7, 2);
    await g.toucher(T.retirer);
    await g.oublier();
    await durees(g, [2, 2]);
    await g.annuler();
    await entendre(g, fis7, 2);
    await g.annuler();
    await vu(['Bmaj7 2 t.', 'Emaj7 2 t.']);
    await g.arreter();
    await g.photo('fin');
    await g.sansReproche();
  });

  it('écouter sans poser : on l’entend, il se tait, et rien n’en reste ; pas même à garder', async () => {
    const g = await ouvrir('grille-accords-ecoute');
    const optionClic = (nom: string): Promise<unknown> =>
      g.app.page(`window.bouton(${s(nom)}).dispatchEvent(new MouseEvent('click', { bubbles: true, altKey: true }))`);
    const gism7 = T.palette.tuile('G#m7', 'vi', 'G# B D# F#');

    // À l'arrêt : l'accord sonne, puis se tait seul.
    await optionClic(gism7);
    await entendre(g, accord(8, 'm7'), null);
    // Le moteur ne redit pas un silence : son dernier relevé suffit.
    await g.tait(ACCORDS, 1);
    // « Écouter » : l'accord choisi.
    await g.toucher(T.ecouter);
    await entendre(g, accord(11, 'maj7'), null);
    await g.tait(ACCORDS, 1);

    // Pendant la lecture, ce qu'on joue à la main se garde (●) ; ce qu'on écoute, non.
    const aGarder = `!document.querySelector(${s(nomme(FENETRE.barre.garder))}).disabled`;
    await g.lire();
    await g.oublier();
    await optionClic(gism7);
    await g.attendre(
      'les quatre notes redites, puis lâchées',
      `window.recus.filter((m) => m.type === 'note_jouee' && m.lecture === 1).length >= 8`,
    );
    expect(await g.app.page(aGarder)).toBe(false);
    await g.app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', key: 'a', bubbles: true }))`);
    await g.attendre('de quoi garder', aGarder);
    await g.app.page(`window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyA', key: 'a', bubbles: true }))`);
    // Une écoute de plus ne reprend pas ce qu'on a joué.
    await g.oublier();
    await optionClic(gism7);
    await g.attendre('redites', `window.recus.filter((m) => m.type === 'note_jouee').length >= 8`);
    expect(await g.app.page(aGarder)).toBe(true);
    await g.arreter();

    // Ni le projet, ni son historique.
    expect(await g.app.page(`document.querySelector(${s(`header ${nomme(CADRE.barre.annuler)}`)}).disabled`)).toBe(
      true,
    );
    const { projet } = await g.enregistrer();
    expect(projet.morceau).toEqual(depart.morceau);
    expect(projet.pistes[ACCORDS]?.pas).toEqual(depart.pistes[ACCORDS]?.pas);
    expect(valeurParmi(projet.morceau.accords[0] ?? {}, reglage('accord.qualite'))).toBe(qualite('maj7'));
    await g.sansReproche();
  });
});
