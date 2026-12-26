// Le tiroir des accords de la fenêtre à deux modes (S109). Dans la galerie, devant un faux moteur : sa place aux cinq
// tailles, rien qui sorte ni qui déborde, sur un kit comme sur une mélodie ; ouvert sans accord choisi ; par la bande de
// la grille (qu'un kit n'a pas : ses fûts ne suivent pas l'accord) ; fermé ; chaque geste avec de vrais événements, son
// annulation, et la bande de la grille qui suit ; et, faute de planche à lui, le tiroir
// contre grille/Accord, morceau par morceau, à sa nouvelle place. Avec le vrai moteur : poser, colorer, déplacer,
// allonger, ajouter, retirer s'entendent sur les pistes qui suivent l'accord, et s'annulent. La barre et le panneau du
// son contre compo/Compo, tiroir ouvert : compo-vues.test.ts. Les gestes du lieu eux-mêmes : grille-accords.test.ts.
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { reglage } from '../../src/gen/registre';
import { notesDe } from '../../src/interface/etat/accords';
import { taille, type Place } from '../../src/interface/modes/taille';
import { rangALaMesure } from '../../src/interface/modes/tiroirs/accords/choisi';
import { ACCORDS as T } from '../../src/interface/textes/accords';
import { CADRE } from '../../src/interface/textes/cadre';
import { COMPOSER } from '../../src/interface/textes/composer';
import { MODES_TEXTES } from '../../src/interface/textes/modes';
import type { Reglages } from '../../src/modele';
import { comparer, MAQUETTES } from '../captures/comparer';
import { GRAND, MOYEN, ouvrirCompo, PORTABLE, type Compo } from './compo';
import { ACCORDS, auMorceauDe, BASSE, projetNu, regle, s, toutFermer } from './parcours';

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const qualite = (nom: string): number => reglage('accord.qualite').choix.indexOf(nom);

/** Une tuile de la progression : son accord, puis sa durée en mesures ou en temps. */
const d = (nom: string, n: number): string => `${nom} ${T.progression.mesures(n)}`;
const b = (nom: string, n: number): string => `${nom} ${T.progression.temps(n)}`;
const TIROIR = 'section[data-tiroir="accords"]';
/** Ce que le tiroir dit de la progression : « Bmaj7 2 bars », et l'accord choisi. */
const PROGRESSION = `[...document.querySelectorAll('[data-accord]')].map((e) => e.innerText.trim().replace(/\\s+/g, ' '))`;
const CHOISI = `document.querySelector('[data-accord][aria-pressed=true]')?.innerText.trim().replace(/\\s+/g, ' ')`;
/** La bande d'accords au-dessus de la grille, que le tiroir recouvre : les noms, dans l'ordre. */
const BANDE = `[...document.querySelectorAll('section[data-zone="grille"] .accords button .nom')].map((e) => e.innerText)`;
const DEPART = [d('Bmaj7', 2), d('Bm7', 1), d('D', 1)];

describe('le rang à la mesure regardée', () => {
  it('suit les durées, et la progression qui se répète', () => {
    const durees = [8, 4, 4];
    expect([0, 1, 2, 3].map((m) => rangALaMesure(durees, m))).toEqual([0, 0, 1, 2]);
    expect(rangALaMesure([2, 2], 3)).toBe(0);
    expect(rangALaMesure([2, 4, 2], 1)).toBe(1);
    expect(rangALaMesure([], 2)).toBe(0);
  });
});

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `compo-accords-${process.pid}`);
  const RELEVE = join(import.meta.dirname, '..', '..', '..', 'build', 'ecarts-accords.txt');
  let g: GalerieOuverte;

  beforeAll(async () => {
    writeFileSync(RELEVE, '');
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
  async function ouvrir(vue: string, largeur = 1440, hauteur = 900): Promise<void> {
    expect(await g.ouvrir(`compo-${vue}`, largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
  }
  /** Ce que fait le reste de la fenêtre (la bande des pistes, un contrôleur), sans la toucher. */
  const faire = async (code: string): Promise<void> => {
    await lire(code);
    await image();
  };
  const cliquer = async (selecteur: string, option = false): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y, 1, { option });
    await image();
  };
  /** Les planches s'ouvrent sur la batterie, et la bande des accords est au-dessus d'une mélodie. */
  const surLesAccords = (): Promise<void> => faire(`window.compo.lieux.choisirPiste(${ACCORDS})`);
  const photo = (nom: string, l?: number, h?: number): Promise<void> =>
    g.photographier(join(DOSSIER, `${nom}.png`), l, h);
  const progression = (): Promise<string[]> => lire(PROGRESSION);
  const bande = (): Promise<string[]> => lire(BANDE);
  const tiroir = (): Promise<string | null> => lire(`${q('section[data-tiroir]')}?.dataset.tiroir ?? null`);
  const annuler = (): Promise<void> => cliquer(`header ${nomme(CADRE.barre.annuler)}`);
  const accord = (rang: number): string => `[data-accord="${rang}"]`;
  const segment = (rangee: string, rang: number): string => `${nomme(rangee)} [role=radio]:nth-child(${rang + 1})`;
  const place = (selecteur: string): Promise<Place> =>
    lire(
      `(() => { const r = ${q(selecteur)}.getBoundingClientRect(); return { x: r.x, y: r.y, largeur: r.width, hauteur: r.height }; })()`,
    );
  /** Ce qui se touche et sort du tiroir ou passe dessous, et ce qui déborde. */
  const reproches = (): Promise<string[]> =>
    lire(`(() => {
      const t = ${q(TIROIR)}, cadre = t.getBoundingClientRect();
      const hors = [...t.querySelectorAll('button, [role=button], [role=radio]')]
        .filter((e) => e.checkVisibility())
        .filter((e) => {
          const r = e.getBoundingClientRect();
          if (r.left < cadre.left || r.top < cadre.top || r.right > cadre.right + 0.5 || r.bottom > cadre.bottom + 0.5) return true;
          const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return !(e.contains(vu) || vu?.contains(e));
        }).map((e) => 'touche : ' + (e.getAttribute('aria-label') ?? e.innerText));
      const textes = [...t.querySelectorAll('.palette .rangee button, .tous .accord')]
        .filter((e) => [...e.children].some((x) => {
          const [a, b] = [x.getBoundingClientRect(), e.getBoundingClientRect()];
          return a.right > b.right - 2 || a.bottom > b.bottom;
        })).map((e) => 'texte : ' + e.innerText);
      const debords = ['.tete', '.palette', '.couleur', '.progression', '.tous']
        .map((s) => t.querySelector(s))
        .filter((e) => e !== null && e.checkVisibility())
        .filter((e) => e.getBoundingClientRect().bottom > cadre.bottom + 0.5 || e.scrollWidth > e.clientWidth + 1)
        .map((e) => 'déborde : ' + e.className);
      // La progression reste sous la palette : elle ne la recouvre pas.
      const [p, b] = [t.querySelector('.palette').getBoundingClientRect(), t.querySelector('.en-bas').getBoundingClientRect()];
      return [...hors, ...textes, ...debords, ...(b.top < p.bottom - 0.5 ? ['la progression monte sur la palette'] : [])];
    })()`);

  describe('sa place', () => {
    it.each([
      [1180, 760],
      [1440, 900],
      [1680, 1050],
      [1920, 1080],
      [2560, 1440],
    ])('%i × %i : celle de la grille ; rien ne sort ni ne déborde, à neuf notes et seize accords', async (l, h) => {
      await ouvrir('Accords', l, h);
      expect(await place('section[data-tiroir]')).toEqual(taille(l, h).tiroirs.accords);
      expect(await reproches()).toEqual([]);
      await photo(`taille-${l}`, l, h);
      // Le centre ne se touche plus ; le son et les pistes restent. D'abord le kit des planches, puis une mélodie.
      for (const [centre, droite] of [
        ['futs', 'fut'],
        ['grille', 'son'],
      ]) {
        if (centre === 'grille') await surLesAccords();
        expect(
          await lire(
            `[...document.querySelectorAll('section[data-zone]')].filter((z) => z.inert).map((z) => z.dataset.zone)`,
          ),
        ).toEqual([centre]);
        expect(
          await lire(`(() => {
            const r = ${q(`section[data-zone="${droite}"]`)}.getBoundingClientRect();
            return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('section[data-zone]')?.dataset.zone;
          })()`),
        ).toBe(droite);
        expect(await reproches(), centre).toEqual([]);
      }
      // Neuf notes : les noms et les notes les plus longs.
      await cliquer(segment(T.couleur.notes.etiquette, 2));
      expect(await reproches()).toEqual([]);
      await photo(`taille-${l}-neuvieme`, l, h);
      const avant = await place('.progression');
      await cliquer(nomme(T.palette.autre));
      expect(await reproches()).toEqual([]);
      // « Autre accord » prend la place de la palette : la progression ne bouge pas.
      expect((await place('.progression')).y).toBe(avant.y);
      await photo(`taille-${l}-tous`, l, h);
      await lire(
        `[...document.querySelectorAll('.tous button')].find((b) => b.innerText.trim() === ${s(T.tous.retour)}).click()`,
      );
      await image();
      for (let i = 0; i < 13; i++) await cliquer('.progression > button');
      expect((await progression()).length).toBe(16);
      expect(await reproches()).toEqual([]);
      await photo(`taille-${l}-seize`, l, h);
    });
  });

  describe('ce qu’il montre', () => {
    it('ouvert sans accord choisi : celui de la mesure qu’on regarde, qui devient le choisi', async () => {
      await ouvrir('Socle');
      for (const [mesure, nom] of [
        [0, d('Bmaj7', 2)],
        [2, d('Bm7', 1)],
        [3, d('D', 1)],
      ] as const) {
        await faire(
          `window.compo.modes.fermerTiroir(); window.compo.lieux.choisirPiste(4); window.compo.lieux.regarder(${mesure});
           window.compo.modes.ouvrirTiroir('accords')`,
        );
        expect(await lire(CHOISI), `mesure ${mesure + 1}`).toBe(nom);
        expect(await lire(`window.compo.lieux.accord`), `mesure ${mesure + 1}`).toBe(
          DEPART.indexOf(nom as (typeof DEPART)[number]),
        );
      }
      // Choisir une piste dans la bande oublie l'accord : le tiroir reste, et reprend celui de la mesure.
      await faire(`window.compo.lieux.choisirPiste(0); window.compo.lieux.regarder(2)`);
      expect(await tiroir()).toBe('accords');
      expect(await lire(CHOISI)).toBe(d('Bm7', 1));
    });

    it('la bande de la grille l’ouvre sur l’accord touché', async () => {
      await ouvrir('Socle');
      await surLesAccords();
      await faire(`window.compo.lieux.regarder(3)`);
      expect(await bande()).toEqual(['D']);
      await cliquer(`section[data-zone="grille"] ${nomme(COMPOSER.accord('D'))}`);
      expect(await tiroir()).toBe('accords');
      expect(await lire(CHOISI)).toBe(d('D', 1));
      expect(await lire(`${q('.couleur .nom')}.innerText`)).toBe('D');
    });

    it('Échap, « Replier » et Tab le replient ; la grille revient', async () => {
      await ouvrir('Accords');
      await surLesAccords();
      await g.touche('Escape');
      await image();
      expect(await tiroir()).toBeNull();
      expect(await lire(`${q('section[data-zone="grille"]')}.inert`)).toBe(false);
      await faire(`window.compo.modes.ouvrirTiroir('accords')`);
      await cliquer(`${TIROIR} ${nomme(MODES_TEXTES.tiroirs.fermer)}`);
      expect(await tiroir()).toBeNull();
      await faire(`window.compo.modes.ouvrirTiroir('accords')`);
      await g.touche('Tab');
      await image();
      expect(await tiroir()).toBeNull();
    });
  });

  describe('chaque geste, et son annulation ; la bande de la grille suit', () => {
    /** La fenêtre aux quatre mesures : la bande montre toute la progression. Rien à annuler que le swing du morceau. */
    async function preparer(): Promise<void> {
      await ouvrir('Socle');
      await surLesAccords();
      await faire(`window.compo.modes.voirMesures(4); window.compo.modes.ouvrirTiroir('accords');
        window.compo.lieux.choisirAccord(1)`);
      expect(await progression()).toEqual(DEPART);
      expect(await bande()).toEqual(['Bmaj7', 'Bm7', 'D']);
    }
    /** Ce que la progression et la bande disent, puis, une fois annulé, ce qu'elles disaient au départ. */
    async function fait(accords: readonly string[], noms: readonly string[], annulations = 1): Promise<void> {
      expect(await progression()).toEqual(accords);
      expect(await bande()).toEqual(noms);
      for (let i = 0; i < annulations; i++) await annuler();
      expect(await progression()).toEqual(DEPART);
      expect(await bande()).toEqual(['Bmaj7', 'Bm7', 'D']);
      // Annuler rend le projet, pas le choix : on reprend le second accord, comme au départ.
      await faire(`window.compo.lieux.choisirAccord(1)`);
    }
    const rien = async (): Promise<void> => {
      await annuler();
      expect(await lire(`${q(`header ${nomme(CADRE.barre.annuler)}`)}.disabled`)).toBe(true);
      expect(await progression()).toEqual(DEPART);
      await cliquer(`header ${nomme(CADRE.barre.refaire)}`);
    };
    afterAll(async () => {
      await faire(`window.compo.modes.voirMesures(null)`);
    });

    it('poser un accord, et sa couleur ; avec Option, écouter seulement', async () => {
      await preparer();
      const em7 = `${TIROIR} ${nomme(T.palette.tuile('Em7', 'iv', 'E G B D'))}`;
      await cliquer(em7, true);
      await rien();
      await cliquer(em7);
      await fait([d('Bmaj7', 2), d('Em7', 1), d('D', 1)], ['Bmaj7', 'Em7', 'D']);
      await cliquer(segment(T.couleur.notes.etiquette, 2));
      await fait([d('Bmaj7', 2), d('Bm9', 1), d('D', 1)], ['Bmaj7', 'Bm9', 'D']);
      await cliquer(segment(T.couleur.renversement.etiquette, 1));
      await fait([d('Bmaj7', 2), d('Bm7/D', 1), d('D', 1)], ['Bmaj7', 'Bm7/D', 'D']);
    });

    it('« Autre accord »', async () => {
      await preparer();
      await cliquer(nomme(T.palette.autre));
      await cliquer(`${TIROIR} ${nomme(T.palette.tuile('B6', 'I', 'B D# F# G#'))}`);
      await fait([d('Bmaj7', 2), d('B6', 1), d('D', 1)], ['Bmaj7', 'B6', 'D']);
    });

    it('déplacer : les deux boutons, et glisser', async () => {
      await preparer();
      await cliquer(nomme(T.avancer));
      await fait([d('Bm7', 1), d('Bmaj7', 2), d('D', 1)], ['Bm7', 'Bmaj7', 'D']);
      await cliquer(nomme(T.reculer));
      await fait([d('Bmaj7', 2), d('D', 1), d('Bm7', 1)], ['Bmaj7', 'D', 'Bm7']);
      const [x, y] = await g.milieu(accord(0));
      const [fin] = await g.milieu(accord(2));
      await g.glisser([
        [x, y],
        [x + 60, y],
        [fin + 10, y],
      ]);
      await image();
      await fait([d('Bm7', 1), d('D', 1), d('Bmaj7', 2)], ['Bm7', 'D', 'Bmaj7']);
    });

    it('allonger : la durée, et le bord qu’on tire ; tout le glissé s’annule d’un coup', async () => {
      await preparer();
      const large = (): Promise<number> =>
        lire(
          `document.querySelectorAll('section[data-zone="grille"] .accords button')[1].getBoundingClientRect().width`,
        );
      const avant = await large();
      await cliquer(segment(T.duree, 2));
      expect(await large()).toBeGreaterThan(avant * 1.8);
      // Cinq mesures : D est au-delà des quatre que la bande montre.
      await fait([d('Bmaj7', 2), d('Bm7', 2), d('D', 1)], ['Bmaj7', 'Bm7']);
      const bord = await lire<[number, number]>(
        `(() => { const r = ${q(accord(1))}.getBoundingClientRect(); return [r.right - 4, r.y + r.height / 2]; })()`,
      );
      await g.glisser([bord, [bord[0] + 20, bord[1]], [bord[0] + 40, bord[1]], [bord[0] + 64, bord[1]]]);
      await image();
      await fait([d('Bmaj7', 2), d('Bm7', 2), d('D', 1)], ['Bmaj7', 'Bm7']);
    });

    it('ajouter, retirer', async () => {
      await preparer();
      await cliquer(nomme(T.progression.ajouterQuoi('B')));
      await fait([...DEPART, d('B', 1)], ['Bmaj7', 'Bm7', 'D']);
      await cliquer(nomme(T.retirer));
      expect(await progression()).toEqual([d('Bmaj7', 2), d('D', 1)]);
      await annuler();
      expect(await progression()).toEqual(DEPART);
      await cliquer(accord(1));
      await g.touche('Delete');
      await image();
      expect(await progression()).toEqual([d('Bmaj7', 2), d('D', 1)]);
      await annuler();
      expect(await bande()).toEqual(['Bmaj7', 'Bm7', 'D']);
    });
  });

  // Aucune planche de Compo ne montre le tiroir : ses morceaux se comparent à ceux de grille/Accord, découpés à la
  // place qu'ils y ont (REFERENCE), puis posés sur la capture à leur nouvelle place.
  describe('contre grille/Accord, morceau par morceau', () => {
    type Rect = { x: number; y: number; largeur: number; hauteur: number };
    /** Le rectangle qui entoure ces éléments, à partir de leurs sélecteurs. */
    const entoure = (selecteurs: readonly string[]): Promise<Rect | null> =>
      lire(`(() => {
        const r = ${s(selecteurs)}.flatMap((q) => [...document.querySelectorAll(q)]).map((e) => e.getBoundingClientRect());
        if (r.length === 0) return null;
        const x = Math.round(Math.min(...r.map((a) => a.left))), y = Math.round(Math.min(...r.map((a) => a.top)));
        return { x, y, largeur: Math.round(Math.max(...r.map((a) => a.right))) - x, hauteur: Math.round(Math.max(...r.map((a) => a.bottom))) - y };
      })()`);
    const MORCEAUX: Readonly<Record<string, readonly string[]>> = {
      'la tête, à gauche': [':is(.accords, .dedans) > .tete > :nth-child(-n + 3)'],
      'la tête, les durées': [':is(.accords, .dedans) > .tete > [role=radiogroup]'],
      'la tête, les boutons': [':is(.accords, .dedans) > .tete > .boutons'],
      'sa couleur et le clavier': ['.couleur'],
      // La boucle a aussi sa « progression » : on vise celle du lieu.
      'la progression': [':is(.accords, .dedans) .progression > *'],
      'les accords de la tonalité': ['.palette .rangee:nth-of-type(2) > *'],
      'les empruntés': ['.palette .rangee:nth-of-type(4) > *'],
    };
    /** Leur place dans la planche (1440 × 900). */
    const REFERENCE: Readonly<Record<string, Rect>> = {
      'la tête, à gauche': { x: 32, y: 356, largeur: 258, hauteur: 30 },
      'la tête, les durées': { x: 876, y: 356, largeur: 322, hauteur: 30 },
      'la tête, les boutons': { x: 1210, y: 356, largeur: 198, hauteur: 30 },
      'sa couleur et le clavier': { x: 1120, y: 398, largeur: 288, hauteur: 355 },
      'la progression': { x: 54, y: 676, largeur: 422, hauteur: 36 },
      'les accords de la tonalité': { x: 54, y: 420, largeur: 1000, hauteur: 84 },
      'les empruntés': { x: 54, y: 548, largeur: 874, hauteur: 84 },
    };
    const rogner = (fichier: string, r: Rect): Buffer => {
      const image = PNG.sync.read(readFileSync(fichier));
      const part = new PNG({ width: r.largeur, height: r.hauteur });
      PNG.bitblt(image, part, r.x, r.y, r.largeur, r.hauteur, 0, 0);
      return PNG.sync.write(part);
    };

    it.each([
      // Au portable, les tuiles sont quatre par quatre, plus larges : elles ne se comparent pas.
      [...PORTABLE, ['la tête, à gauche', 'sa couleur et le clavier', 'la progression']],
      [...MOYEN, Object.keys(MORCEAUX)],
      [...GRAND, Object.keys(MORCEAUX)],
    ])('%i × %i', async (l, h, voulus) => {
      await ouvrir('Accords', l, h);
      const capture = join(DOSSIER, `planche-${l}.png`);
      await g.photographier(capture, l, h);
      const mesures: string[] = [];
      for (const nom of voulus) {
        const reference = REFERENCE[nom];
        const ici = await entoure((MORCEAUX[nom] ?? []).map((m) => `${TIROIR} ${m}`));
        if (reference === undefined || ici === null) throw new Error(`${nom} : introuvable`);
        // La largeur suit les mots, anglais à l'écran et français sur la planche.
        expect(ici.hauteur, nom).toBe(reference.hauteur);
        const sien = { ...ici, largeur: reference.largeur };
        const e = comparer(rogner(capture, sien), rogner(join(MAQUETTES, 'grille', 'Accord.png'), reference), {
          ecarts: join(DOSSIER, 'ecarts', `${l}-${nom.replaceAll(/[^\p{L}\d]+/gu, '-')}.png`),
        });
        const dit = `${nom} : ${(e.part * 100).toFixed(2).replace('.', ',')} %`;
        mesures.push(e.part >= 0.01 ? `! ${dit}` : dit);
      }
      // La planche est en français : l'écart se relève sans juger, comme dans compo-vues (mac/PLAN-SIMPLE.md).
      appendFileSync(RELEVE, `${l} × ${h} : ${mesures.join(' ; ')}\n`);
    });
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  // La piste Accords et la Basse, en sinus, sans filtre : le spectre dit alors chaque note. Ses bandes font un sixième
  // d'octave. La Basse joue le degré : la fondamentale de l'accord, qu'elle suit.
  const [BANDES, DE_HZ, A_HZ] = [64, 20, 20_000];
  const bande = (note: number): number =>
    Math.floor((BANDES * Math.log((440 * 2 ** ((note - 69) / 12)) / DE_HZ)) / Math.log(A_HZ / DE_HZ));
  const sinus = (tranche: number) => [
    regle(tranche, 'osc1.onde', 3),
    regle(tranche, 'osc1.phase', 1),
    regle(tranche, 'filtre1.actif', 0),
    regle(tranche, 'env_ampli.attaque', 5),
    regle(tranche, 'env_ampli.relache', 5),
    regle(tranche, 'motif.longueur', 16),
    ...Array.from({ length: 16 }, (_, i) => regle(tranche, 'pas.actif', 1, i)),
  ];
  const depart = projetNu(
    ...sinus(ACCORDS),
    ...sinus(BASSE),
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

  async function ouvrir(nom: string): Promise<Compo> {
    const c = await ouvrirCompo(nom, PORTABLE, { projet: depart });
    // Par la bande de la grille, comme on le fait à la main.
    await c.toucher(COMPOSER.accord('Bmaj7'));
    await c.attendre('le tiroir', `${q(TIROIR)} !== null`);
    await c.app.page(`void window.atelier.moteur.envoyer(1, [{ type: 'ecoute', sondes: 255, spectres: 1 }])`);
    // Chaque spectre des deux pistes, et l'accord que jouait le moteur.
    await c.app.page(`(() => {
      window.entendus = [];
      window.atelier.moteur.recevoir((lot) => {
        for (const m of lot) if (m.type === 'spectres') window.entendus.push({
          accord: window.ici?.lecture === 1 ? window.ici.accord : null,
          points: [...m.tranches[${ACCORDS}].points], basse: [...m.tranches[${BASSE}].points] });
      });
    })()`);
    return c;
  }
  /** Attend un spectre où sonnent toutes les notes de cet accord et aucune autre ; « rang » : pendant que le moteur dit
   * jouer l'accord de ce rang (null : à l'arrêt). */
  async function entendre(c: Compo, a: Reglages, rang: number | null): Promise<void> {
    const bandes = [...new Set(notesDe(a).map(bande))];
    await c.app.page('window.entendus.length = 0');
    await c.attendre(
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
  /** Attend que la basse joue la fondamentale de cet accord, à quelque octave que ce soit : sa bande la plus forte. */
  async function basseSur(c: Compo, a: Reglages, rang: number): Promise<void> {
    const fondamentale = Number(a['accord.fondamentale']);
    const voulues = [1, 2, 3, 4, 5].map((o) => bande(12 * o + 12 + fondamentale));
    await c.app.page('window.entendus.length = 0');
    await c.attendre(
      `la basse sur ${fondamentale} au rang ${rang}`,
      `window.entendus.some(({ accord, basse }) => {
        if (accord !== ${rang}) return false;
        const haut = Math.max(...basse);
        return haut > -60 && ${s(voulues)}.some((b) => Math.abs(basse.indexOf(haut) - b) <= 1);
      })`,
    );
  }
  const durees = (c: Compo, attendues: readonly number[]): Promise<unknown> =>
    // Les pas du morceau où chaque accord a été dit : son début et sa fin tombent là où la progression le veut.
    c.attendre(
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
  const vu = (c: Compo, attendu: string[]): Promise<unknown> =>
    c.attendre(attendu.join(', '), `JSON.stringify(${PROGRESSION}) === ${s(s(attendu))}`);
  const surLaBande = (c: Compo, nom: string): Promise<unknown> =>
    c.attendre(`${nom} sur la bande`, `${BANDE}.includes(${s(nom)})`);

  it('poser, colorer, déplacer, allonger, ajouter, retirer : cela s’entend, la basse suit, et s’annule', async () => {
    const c = await ouvrir('compo-accords-moteur');
    const [bmaj7, emaj7, em7, fis7] = [accord(11, 'maj7'), accord(4, 'maj7'), accord(4, 'm7'), accord(6, '7')];
    await vu(c, [b('Bmaj7', 2), b('Emaj7', 2)]);
    await c.lire();
    await entendre(c, bmaj7, 0);
    await basseSur(c, bmaj7, 0);
    await entendre(c, emaj7, 1);
    await basseSur(c, emaj7, 1);

    // Poser Em7 (le quatrième degré emprunté) à la place de Bmaj7 : la basse passe de B à E.
    await c.touche('Enter', {}, accordDe(0));
    await c.toucher(T.palette.tuile('Em7', 'iv', 'E G B D'));
    await entendre(c, em7, 0);
    await basseSur(c, em7, 0);
    await surLaBande(c, 'Em7');
    await c.annuler();
    await entendre(c, bmaj7, 0);
    await basseSur(c, bmaj7, 0);

    // Sa couleur : une octave plus bas.
    await c.app.page(`document.querySelectorAll(${s(`${nomme(T.couleur.octave.etiquette)} [role=radio]`)})[1].click()`);
    await entendre(c, { ...bmaj7, 'accord.octave': -1 }, 0);
    await c.annuler();
    await entendre(c, bmaj7, 0);

    // Le déplacer : l'autre passe devant.
    await c.toucher(T.reculer);
    await vu(c, [b('Emaj7', 2), b('Bmaj7', 2)]);
    await entendre(c, emaj7, 0);
    await basseSur(c, emaj7, 0);
    await entendre(c, bmaj7, 1);
    await c.annuler();
    await entendre(c, bmaj7, 0);

    // L'allonger par la durée, puis au clavier : le moteur y reste quatre temps, puis trois.
    await c.oublier();
    await durees(c, [2, 2]);
    await c.touche('Enter', {}, accordDe(0));
    await c.toucher(T.durees[1].nom);
    await c.oublier();
    await durees(c, [4, 2]);
    await c.annuler();
    await c.oublier();
    await durees(c, [2, 2]);
    await c.touche('ArrowRight', { shiftKey: true }, accordDe(0));
    await c.oublier();
    await durees(c, [3, 2]);
    await c.annuler();
    await c.oublier();
    await durees(c, [2, 2]);

    // En ajouter un (après E, le quatrième degré : F#7), puis le retirer.
    await c.toucher(T.progression.ajouterQuoi('F#7'));
    await vu(c, [b('Bmaj7', 2), b('Emaj7', 2), b('F#7', 2)]);
    await surLaBande(c, 'F#7');
    await entendre(c, fis7, 2);
    await basseSur(c, fis7, 2);
    await c.toucher(T.retirer);
    await c.oublier();
    await durees(c, [2, 2]);
    await c.annuler();
    await entendre(c, fis7, 2);
    await c.annuler();
    await vu(c, [b('Bmaj7', 2), b('Emaj7', 2)]);
    await c.arreter();

    // « Écouter » : l'accord choisi sonne seul, puis se tait, et rien n'est à annuler de plus. Choisir le premier le
    // fait entendre aussi : on attend qu'il se taise.
    await c.touche('Enter', {}, accordDe(0));
    await c.tait(ACCORDS, 1);
    await c.toucher(T.ecouter);
    await entendre(c, accord(11, 'maj7'), null);
    await c.tait(ACCORDS, 1);
    expect(await c.app.page(`${q(`header ${nomme(CADRE.barre.annuler)}`)}.disabled`)).toBe(true);
    await c.photo('compo-accords-fin');
    await c.sansReproche();
  });
});

/** La pastille de cet accord dans la progression. */
const accordDe = (rang: number): string => `[data-accord="${rang}"]`;
