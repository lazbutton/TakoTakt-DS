// Composer en mode complet, le rouleau (S74) : chaque geste dans une vraie page, par de vrais événements, et son
// annulation d'un seul ⌘Z ; les fenêtres petites ; ce que coûte une image avec 640 notes ; puis, avec le vrai moteur,
// ce qu'on y fait s'entend, et un morceau passe d'un mode à l'autre sans rien perdre. Sa vue contre la planche :
// grille-vues.test.ts ; ce que chaque geste écrit : unitaires/rouleau.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { ROULEAU } from '../../src/interface/textes/composer-complet';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { ouvrirLaGrille, type Grille } from './grille';
import { BATTERIE, MELODIE, s, toutFermer } from './parcours';

const T = ROULEAU;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const SURFACE = '[role=application]';

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-rouleau-${process.pid}`);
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
  const souffler = (): Promise<void> =>
    lire('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())))');

  // La surface du rouleau, et ses rangées : lues, jamais supposées
  let cadre = { x: 0, y: 0, l: 0, h: 0 };
  let [bas, rangees] = [66, 24];
  const x = (k: number): number => cadre.x + ((k + 0.5) * cadre.l) / 64;
  const y = (note: number): number => cadre.y + ((bas + rangees - 1 - note + 0.5) * cadre.h) / rangees;
  async function mesurer(): Promise<void> {
    cadre = await lire(`(() => {
      const r = document.querySelector('${SURFACE}').getBoundingClientRect();
      return { x: r.x, y: r.y, l: r.width, h: r.height };
    })()`);
  }
  /** Ouvre la vue de la planche, lâche le rectangle qu'elle tient, arrête la lecture. */
  async function ouvrir(piste: number = MELODIE, largeur = 1440, hauteur = 900): Promise<void> {
    expect(await g.ouvrir('grille-ComposerComplet', largeur, hauteur)).toBe(false); // la fenêtre reste cachée
    await g.executer(POSEE);
    await lire(`(() => {
      document.querySelector('${SURFACE}').dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      window.galerie.dire([{ type: 'position', lecture: 0, mesure: 0, temps: 0, pas: 0, pas_morceau: 0, accord: 0,
        scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }]);
      rouleau.lieux.choisirPiste(${piste});
    })()`);
    await souffler();
    await souffler();
    [bas, rangees] = piste === BATTERIE ? [0, 8] : [66, 24];
    await mesurer();
  }

  const [OPTION, COMMANDE, MAJ] = [1, 4, 8];
  /** Une touche avec ses modifieurs ; g.touche ne connaît pas ⌘. */
  async function touche(key: string, modifiers = 0): Promise<void> {
    const codes: Record<string, number> = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Backspace: 8 };
    const commun = { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, modifiers };
    const windowsVirtualKeyCode = codes[key] ?? key.toUpperCase().charCodeAt(0);
    await g.commande('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...commun, windowsVirtualKeyCode });
    await g.commande('Input.dispatchKeyEvent', { type: 'keyUp', ...commun, windowsVirtualKeyCode });
    await souffler();
  }
  const annuler = (): Promise<void> => touche('z', COMMANDE);
  const cliquer = async (selecteur: string): Promise<void> => {
    const [cx, cy] = await g.milieu(selecteur);
    await g.cliquer(cx, cy);
    await souffler();
  };

  /** La piste choisie, réglages triés : annuler les rend égaux, pas toujours dans le même ordre. */
  const piste = (): Promise<string> =>
    lire(`(() => {
      const trier = (v) => Array.isArray(v) ? v.map(trier) : v !== null && typeof v === 'object'
        ? Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([c, w]) => [c, trier(w)]) : v;
      const p = rouleau.atelier.projet.pistes[rouleau.atelier.piste];
      return JSON.stringify(trier([p.motif, p.pas, p.futs.map((f) => f.frappes)]));
    })()`);
  /** Les pas qui jouent : leur place, leur note, leur durée. */
  const notes = (): Promise<[number, number, number][]> =>
    lire(`rouleau.atelier.projet.pistes[rouleau.atelier.piste].pas.flatMap((p, i) =>
      p.reglages['pas.actif'] === 1 ? [[i, p.reglages['pas.note'] ?? 60, p.reglages['pas.duree'] ?? 1]] : [])`);
  const unPas = (i: number, id: string): Promise<number | null> =>
    lire(`rouleau.atelier.projet.pistes[rouleau.atelier.piste].pas[${i}].reglages[${s(id)}] ?? null`);
  const verrou = (i: number, cible: string): Promise<number | null> =>
    lire(`rouleau.atelier.projet.pistes[rouleau.atelier.piste].pas[${i}].verrous[${s(cible)}] ?? null`);
  /** Ce que dit le panneau : combien de pas, et quelles notes. */
  const titre = (): Promise<string[]> =>
    lire(`[...document.querySelector('.panneau .titre').querySelectorAll('span')].map((e) => e.innerText.trim())
      .filter((t, i, l) => t !== '' && l.indexOf(t) === i)`);

  /** Fait un geste, dit ce qu'il a changé, et vérifie qu'un seul ⌘Z le défait. */
  async function etAnnuler(faire: () => Promise<void>, verifier: () => Promise<void>): Promise<void> {
    const avant = await piste();
    await faire();
    await souffler();
    expect(await piste()).not.toBe(avant);
    await verifier();
    await annuler();
    expect(await piste()).toBe(avant);
  }
  /** Choisit d'un rectangle A#4, G#4 et F#4, aux pas 8, 12 et 14 : ceux de la planche. */
  const choisirLesTrois = async (): Promise<void> => {
    await g.glisser([
      [x(15.9), y(83)],
      [x(12), y(80)],
      [x(7.6), y(78) - 3],
    ]);
    await souffler();
  };
  /** Au milieu d'une voie (0 : la force ; 1 : le verrou), à cette part de sa hauteur. */
  const dansLaVoie = (voie: number, part: number): number => cadre.y + cadre.h + 4 + voie * 30 + 26 - part * 24;

  describe('plusieurs notes à la fois', () => {
    beforeAll(() => ouvrir());
    beforeEach(choisirLesTrois);

    it('un rectangle les choisit ; Maj ajoute et retire', async () => {
      expect(await titre()).toEqual(['TROIS PAS', 'A#4, G#4, F#4']);
      await g.cliquer(x(24.5), y(78), 1, { maj: true });
      await souffler();
      expect((await titre())[0]).toBe('QUATRE PAS');
      await g.cliquer(x(9), y(82), 1, { maj: true });
      await souffler();
      expect((await titre())[0]).toBe('TROIS PAS');
      await g.photographier(join(DOSSIER, 'choisies.png'));
    });
    it('se déplacent, dans le temps et en hauteur', async () => {
      await etAnnuler(
        () =>
          g.glisser([
            [x(9), y(82)],
            [x(10), y(83)],
            [x(11), y(84)],
          ]),
        async () => {
          const l = await notes();
          expect(l).toEqual(
            expect.arrayContaining([
              [10, 84, 3],
              [14, 82, 2],
              [16, 80, 2],
            ]),
          );
          expect(l.map(([k]) => k)).not.toContain(8);
        },
      );
    });
    it('dans la gamme seule, elles n’en sortent pas', async () => {
      await lire(`rouleau.atelier.noterEcran('composer-complet.notes', 0)`);
      await souffler();
      // Quatorze rangées au lieu de vingt-quatre : A#4 est la quatrième depuis le haut (E5, D#5, C#5, B4, A#4).
      const rang = (n: number): number => cadre.y + ((n + 0.5) * cadre.h) / 14;
      await g.photographier(join(DOSSIER, 'gamme.png'));
      await etAnnuler(
        () =>
          g.glisser([
            [x(9), rang(4)],
            [x(9), rang(3)],
            [x(9), rang(2)],
          ]),
        async () =>
          expect(await notes()).toEqual(
            expect.arrayContaining([
              [8, 85, 3],
              [12, 83, 2],
              [14, 82, 2],
            ]),
          ),
      );
      await lire(`rouleau.atelier.noterEcran('composer-complet.notes', 1)`);
      await souffler();
    });
    it('s’allongent d’un bout qu’on tire', async () => {
      const bout = cadre.x + (11 * cadre.l) / 64 - 3;
      await etAnnuler(
        () =>
          g.glisser([
            [bout, y(82)],
            [bout + cadre.l / 64, y(82)],
          ]),
        async () =>
          expect(await notes()).toEqual(
            expect.arrayContaining([
              [8, 82, 4],
              [12, 80, 3],
              [14, 78, 3],
            ]),
          ),
      );
    });
    it('leur force se règle au panneau, et dans la voie : toutes d’autant', async () => {
      const [cx, cy] = await g.milieu('.panneau [data-reglage="pas.velocite"]');
      const forces = async (): Promise<(number | null)[]> => [
        await unPas(8, 'pas.velocite'),
        await unPas(12, 'pas.velocite'),
        await unPas(14, 'pas.velocite'),
      ];
      expect(await forces()).toEqual([null, 72, null]); // 100, la valeur par défaut, ne s'écrit pas
      await etAnnuler(
        () =>
          g.glisser([
            [cx, cy],
            [cx - 10, cy],
            [cx - 30, cy],
          ]),
        async () => {
          const [a, b, c] = await forces();
          expect(a).toBeLessThan(90);
          expect([b, c]).toEqual([(a ?? 0) - 28, a]);
        },
      );
      await etAnnuler(
        () => g.cliquer(x(8), dansLaVoie(0, 0.46)),
        async () => {
          const [a, b, c] = await forces();
          expect(Math.abs((a ?? 0) - 50)).toBeLessThan(6);
          expect([b, c]).toEqual([(a ?? 0) - 28, a]);
        },
      );
    });
    it('un verrou se pose sur les trois, à la réglette ; Suppr et Option-clic les libèrent', async () => {
      const ECHO = 'tranche.envoi_echo';
      const echos = async (): Promise<(number | null)[]> => [
        await verrou(8, ECHO),
        await verrou(12, ECHO),
        await verrou(14, ECHO),
      ];
      expect(await echos()).toEqual([62, 62, 62]);
      const reglette = `.verrou [data-reglage="${ECHO}"]`;
      const [cx, cy] = await g.milieu(reglette);
      await etAnnuler(
        () =>
          g.glisser([
            [cx, cy],
            [cx + 20, cy],
          ]),
        async () => {
          const [a, b, c] = await echos();
          expect(a).toBeGreaterThan(65);
          expect([b, c]).toEqual([a, a]);
        },
      );
      await etAnnuler(
        () => g.cliquer(cx, cy, 1, { option: true }),
        async () => expect(await echos()).toEqual([null, null, null]),
      );
      await g.cliquer(cx, cy);
      await etAnnuler(
        () => touche('Backspace'),
        async () => expect(await echos()).toEqual([null, null, null]),
      );
    });
    it('« Verrouiller » en ajoute un, module par module ; la voie le montre', async () => {
      const prendre = async (nom: string): Promise<void> => {
        await lire(
          `[...document.querySelectorAll('[role=option]')].find((e) => e.textContent.trim() === ${s(nom)}).click()`,
        );
        await souffler();
      };
      const [bx, by] = await g.milieu('.panneau button[aria-haspopup]');
      await etAnnuler(
        async () => {
          await g.cliquer(bx, by);
          await prendre(T.verrous.sous('Filtre 1'));
          await prendre('Filtre 1, Résonance');
        },
        async () => {
          for (const k of [8, 12, 14]) expect(await verrou(k, 'filtre1.reso')).not.toBeNull();
          expect(await lire(`document.querySelector('.voie .cible .nom').innerText.trim()`)).toBe('Réso');
        },
      );
      await etAnnuler(
        async () => {
          await g.cliquer(bx, by);
          await prendre(T.verrous.toutLiberer);
        },
        async () => expect(await verrou(8, 'filtre1.coupure')).toBeNull(),
      );
    });
    it('⌘C, ⌘V, ⌘X, ⌘D, Suppr ; « Doubler » les redit après elles', async () => {
      await touche('c', COMMANDE);
      await g.cliquer(x(20), y(70));
      await etAnnuler(
        () => touche('v', COMMANDE),
        async () =>
          expect(await notes()).toEqual(
            expect.arrayContaining([
              [20, 82, 3],
              [24, 80, 2],
              [26, 78, 2],
            ]),
          ),
      );
      await choisirLesTrois();
      const sans = async (): Promise<void> =>
        expect((await notes()).map(([k]) => k).filter((k) => [8, 12, 14].includes(k))).toEqual([]);
      await etAnnuler(() => touche('x', COMMANDE), sans);
      await choisirLesTrois();
      await etAnnuler(() => touche('Backspace'), sans);
      await choisirLesTrois();
      const double = async (): Promise<void> => expect(await notes()).toContainEqual([15, 82, 3]);
      await etAnnuler(() => touche('d', COMMANDE), double);
      await choisirLesTrois();
      await etAnnuler(() => cliquer(nomme(T.doubler)), double);
    });
  });

  describe('une note, un outil', () => {
    beforeAll(() => ouvrir());

    it('Choisir : un clic dans le vide ne pose rien ; deux posent ; deux sur une note l’effacent', async () => {
      const avant = await piste();
      await g.cliquer(x(4), y(86));
      expect(await piste()).toBe(avant);
      await new Promise((ok) => setTimeout(ok, 700)); // un autre clic, pas la suite du premier
      await etAnnuler(
        () => g.cliquer(x(4), y(86), 2),
        async () => expect(await notes()).toContainEqual([4, 86, 1]),
      );
      await new Promise((ok) => setTimeout(ok, 700));
      await etAnnuler(
        () => g.cliquer(x(8), y(82), 2),
        async () => expect((await notes()).map(([k]) => k)).not.toContain(8),
      );
    });
    it('Option recopie ce qu’on traîne', async () => {
      await etAnnuler(
        () =>
          g.glisser(
            [
              [x(9), y(82)],
              [x(27), y(82)],
              [x(28), y(82)],
            ],
            { option: true },
          ),
        async () =>
          expect(await notes()).toEqual(
            expect.arrayContaining([
              [8, 82, 3],
              [27, 82, 3],
            ]),
          ),
      );
    });
    it('Écrire : un trait pose une note de sa longueur', async () => {
      await cliquer(nomme(T.outil.ecrire));
      await etAnnuler(
        () =>
          g.glisser([
            [x(17.6), y(87)],
            [x(19), y(87)],
            [x(20), y(87)],
          ]),
        async () => expect(await notes()).toContainEqual([18, 87, 3]),
      );
    });
    it('Effacer : passer sur les notes les ôte, d’une annulation', async () => {
      await cliquer(nomme(T.outil.effacer));
      await etAnnuler(
        () =>
          g.glisser([
            [x(0), y(78)],
            [x(4), y(78)],
            [x(7), y(78)],
          ]),
        async () => expect((await notes()).map(([k]) => k).slice(0, 2)).toEqual([3, 8]),
      );
      await cliquer(nomme(T.outil.choisir));
    });
    it('au clavier : un autre pas, déplacer, monter, la durée, éteindre', async () => {
      await g.cliquer(x(8), y(82));
      await touche('ArrowRight');
      expect((await titre())[1]).toBe(T.pas.vide);
      await touche('ArrowLeft', MAJ);
      expect((await titre())[0]).toBe('DEUX PAS');
      await g.cliquer(x(8), y(82));
      for (const [cle, modifieurs, attendue] of [
        ['ArrowRight', OPTION, [9, 82, 3]],
        ['ArrowUp', 0, [8, 83, 3]],
        ['ArrowDown', MAJ, [8, 70, 3]],
        ['+', 0, [8, 82, 4]],
      ] as const) {
        await g.cliquer(x(8), y(82));
        await etAnnuler(
          () => touche(cle, modifieurs),
          async () => expect(await notes()).toContainEqual(attendue),
        );
      }
      await g.cliquer(x(8), y(82));
      await etAnnuler(
        () => g.touche('Enter'),
        async () => expect(await unPas(8, 'pas.actif')).toBeNull(),
      );
    });
    it('un verrou se trace d’un trait qui ne saute aucun pas ; Option le relâche', async () => {
      const C = 'filtre1.coupure';
      await cliquer(nomme(T.verrous.montrer('Coupure')));
      await etAnnuler(
        () =>
          g.glisser([
            [x(2), dansLaVoie(1, 0.05)],
            [x(6), dansLaVoie(1, 1)],
          ]),
        async () => {
          const l = await Promise.all([2, 3, 4, 5, 6].map((k) => verrou(k, C)));
          expect(l.map((v) => v !== null)).toEqual([true, true, true, true, true]);
          expect([...l].sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual(l);
          await g.cliquer(x(4), dansLaVoie(1, 0.5), 1, { option: true });
          expect(await verrou(4, C)).toBeNull();
          await annuler();
          expect(await verrou(4, C)).not.toBeNull();
        },
      );
    });
    it('le panneau : la durée, la chance, répéter, l’élan ; sa suite : la note, la glisse', async () => {
      await g.cliquer(x(8), y(82));
      await souffler();
      const choix = (nom: string, rang: number): string => `.panneau ${nomme(nom)} [role=radio]:nth-child(${rang})`;
      await etAnnuler(
        () => cliquer(choix(T.pas.duree, 5)),
        async () => expect(await unPas(8, 'pas.duree')).toBe(6),
      );
      await etAnnuler(
        () => cliquer(choix(T.pas.repeter, 3)),
        async () => expect(await unPas(8, 'pas.roulement')).toBe(3),
      );
      await cliquer(nomme(T.pas.suite));
      await etAnnuler(
        () => cliquer(choix(T.pas.glisse, 2)),
        async () => expect(await unPas(8, 'pas.glisse')).toBe(1),
      );
      await g.photographier(join(DOSSIER, 'suite.png'));
      await cliquer(nomme(T.pas.suite));
      await etAnnuler(
        () => cliquer(choix(T.motif.longueur, 2)),
        async () =>
          expect(await lire(`rouleau.atelier.valeur({ tranche: ${MELODIE}, rang: 0, id: 'motif.longueur' })`)).toBe(32),
      );
    });
    it('« Idées » propose un motif, le clic suivant un autre ; chacun s’annule', async () => {
      const vus: string[] = [];
      for (let i = 0; i < 2; i++)
        await etAnnuler(
          () => cliquer(`.tete .serre button:first-child`),
          async () => {
            vus.push(await piste());
            if (i === 0) await g.photographier(join(DOSSIER, 'idee.png'));
          },
        );
      expect(vus[0]).not.toBe(vus[1]);
    });
  });

  describe('ce qu’on voit', () => {
    beforeAll(() => ouvrir());
    const temps = (): Promise<string[]> =>
      lire(`[...document.querySelectorAll('.temps .mesure')].map((e) => e.innerText)`);

    it('une, deux ou quatre mesures ; les pages, et la mesure qu’on touche dans la boucle', async () => {
      const voir = (rang: number): Promise<void> => cliquer(`${nomme(T.voirCombien)} [role=radio]:nth-child(${rang})`);
      expect(await temps()).toEqual(['1', '2', '3', '4']);
      await voir(2);
      expect(await temps()).toEqual(['1', '2']);
      await g.photographier(join(DOSSIER, 'deux-mesures.png'));
      await cliquer(nomme(T.apres));
      expect(await temps()).toEqual(['3', '4']);
      await voir(1);
      await cliquer(nomme(FENETRE.boucle.regarder(3)));
      expect(await temps()).toEqual(['3']);
      await g.photographier(join(DOSSIER, 'une-mesure.png'));
      // Une note posée là tombe dans la troisième mesure.
      await mesurer();
      await new Promise((ok) => setTimeout(ok, 700));
      await etAnnuler(
        () => g.cliquer(cadre.x + (2.5 * cadre.l) / 16, y(86), 2),
        async () => expect(await notes()).toContainEqual([34, 86, 1]),
      );
      await voir(3);
      expect(await temps()).toEqual(['1', '2', '3', '4']);
    });
    it('les pistes derrière se retirent et reviennent, et le projet s’en souvient', async () => {
      const puces = (): Promise<string[]> =>
        lire(`[...document.querySelectorAll('.tete .puce')].map((e) => e.innerText.trim())`);
      expect(await puces()).toEqual(['Accords', 'Basse']);
      await cliquer(nomme(T.derriereRetirer('Basse')));
      expect(await puces()).toEqual(['Accords']);
      await cliquer(nomme(T.derriereChoisir));
      await lire(
        `[...document.querySelectorAll('[role=option]')].find((e) => e.textContent.trim() === 'Arpège').click()`,
      );
      await souffler();
      expect(await puces()).toEqual(['Accords', 'Arpège']);
      expect(await lire(`rouleau.atelier.ecran['pas.3'].derriere`)).toEqual([true, false, true, true]);
    });
    it('une note hors de la gamme garde sa rangée quand on n’écrit que dans elle', async () => {
      const rangs = (): Promise<number> => lire(`document.querySelectorAll('.clavier rect').length`);
      await cliquer(`${nomme(T.lesquellesDire)} [role=radio]:nth-child(1)`);
      expect(await rangs()).toBe(14);
      await lire(`void rouleau.atelier.regler({ tranche: ${MELODIE}, rang: 3, id: 'pas.note' }, 74)`);
      await souffler();
      expect(await rangs()).toBe(15);
      await annuler();
      await cliquer(`${nomme(T.lesquellesDire)} [role=radio]:nth-child(2)`);
      expect(await rangs()).toBe(24);
    });
    it('le pas choisi est celui que voient les contrôleurs, et l’inverse', async () => {
      await g.cliquer(x(19), y(73));
      await souffler();
      expect(await lire(`rouleau.lieux.pasTenu`)).toEqual({ pas: 19, rangee: 16 });
      await lire(`void rouleau.lieux.tenir({ pas: 40, rangee: 9 })`);
      await souffler();
      expect(await titre()).toEqual(['LE PAS', 'G#4', '3.3.1']);
    });
    it.each([
      [0, 'accords', 11],
      [1, 'basse', 8],
      [2, 'arpege', 8],
    ])('la piste %i s’édite aussi', async (t, nom, k) => {
      await ouvrir(t);
      await g.photographier(join(DOSSIER, `${nom}.png`));
      const [bx, by] = [x(k), cadre.y + cadre.h / 2];
      await lire(`rouleau.atelier.regler({ tranche: ${t}, rang: 0, id: 'motif.longueur' }, 64)`);
      await souffler();
      await cliquer(nomme(T.outil.effacer));
      await etAnnuler(
        () =>
          g.glisser([
            [cadre.x + 2, cadre.y + 2],
            ...Array.from({ length: 24 }, (_, i): [number, number] => [bx, cadre.y + ((i + 0.5) * cadre.h) / 24]),
            [bx, by],
          ]),
        async () => undefined,
      );
      await cliquer(nomme(T.outil.choisir));
    });
  });

  describe('les huit fûts', () => {
    beforeAll(() => ouvrir(BATTERIE));
    // Le premier fût est en haut.
    const yf = (f: number): number => cadre.y + ((f + 0.5) * cadre.h) / 8;
    const frappe = (f: number, k: number): Promise<{ joue: boolean; verrous: Record<string, number> }> =>
      lire(`(() => {
        const p = rouleau.atelier.projet.pistes[4].futs[${f}].frappes[${k}];
        return { joue: p.reglages['frappe.actif'] === 1, verrous: p.verrous };
      })()`);

    it('se dessinent, se posent d’un trait, s’ôtent', async () => {
      await g.photographier(join(DOSSIER, 'batterie.png'));
      await cliquer(nomme(T.outil.ecrire));
      await etAnnuler(
        () =>
          g.glisser([
            [x(17), yf(5)],
            [x(20), yf(5)],
          ]),
        async () => {
          for (const k of [17, 18, 19, 20]) expect((await frappe(5, k)).joue).toBe(true);
        },
      );
      await etAnnuler(
        () => g.cliquer(x(4), yf(0)),
        async () => expect((await frappe(0, 4)).joue).toBe(false),
      );
      await cliquer(nomme(T.outil.choisir));
    });
    it('un groupe passe d’un fût à l’autre ; un verrou vise son fût', async () => {
      await g.glisser([
        [x(3.2), yf(0) - 12],
        [x(8.6), yf(0) + 12],
      ]);
      await souffler();
      expect((await titre())[0]).toBe('DEUX PAS');
      await etAnnuler(
        () =>
          g.glisser([
            [x(4), yf(0)],
            [x(5), yf(4)],
            [x(5), yf(5)],
          ]),
        async () => {
          expect([(await frappe(5, 5)).joue, (await frappe(5, 9)).joue, (await frappe(0, 4)).joue]).toEqual([
            true,
            true,
            false,
          ]);
        },
      );
      const [cx, cy] = await g.milieu('.verrou [data-reglage="fut_corps.declin"]');
      await g.cliquer(x(4), yf(1));
      await etAnnuler(
        () =>
          g.glisser([
            [cx, cy],
            [cx - 20, cy],
          ]),
        async () => expect(Object.keys((await frappe(1, 4)).verrous)).toEqual(['fut_corps.declin@1']),
      );
    });
  });

  describe('la place', () => {
    it.each([
      [1180, 760],
      [1440, 760],
      [1280, 800],
      [1920, 1100],
    ])('%i × %i : tout ce qu’on touche est dans la fenêtre, rien ne se recouvre', async (l, h) => {
      for (const t of [MELODIE, BATTERIE]) {
        await ouvrir(t, l, h);
        await g.photographier(join(DOSSIER, `rouleau-${t}-${l}-${h}.png`), l, h);
        const dehors = await lire<
          string[]
        >(`[...document.querySelectorAll('.lieu :is(button, [role=slider], [role=application])')]
          .filter((e) => e.checkVisibility({ opacityProperty: true }))
          .filter((e) => {
            const r = e.getBoundingClientRect();
            const c = document.querySelector('.fenetre .lieu').getBoundingClientRect();
            if (r.left < c.left || r.top < c.top || r.right > c.right + 0.5 || r.bottom > c.bottom + 0.5) return true;
            const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !(e.contains(vu) || vu?.contains(e));
          })
          .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
        expect(dehors).toEqual([]);
        expect(
          await lire(
            `(() => { const p = document.querySelector('.panneau'); return p.scrollHeight - p.clientHeight; })()`,
          ),
        ).toBeLessThanOrEqual(0);
      }
    });
  });

  describe('640 notes à l’écran', () => {
    const calcul = async (): Promise<number> => {
      const { metrics } = await g.commande<{ metrics: { name: string; value: number }[] }>('Performance.getMetrics');
      return (metrics.find((m) => m.name === 'TaskDuration')?.value ?? NaN) * 1000;
    };
    it('la lecture : moins de deux planchers de calcul par image ; tout le motif qu’on traîne tient dans une image', async () => {
      await ouvrir(0);
      // Des accords de cinq notes à chaque triple croche : 640 notes sur quatre mesures, sans compter les autres.
      await lire(`(() => {
        const { atelier: a } = rouleau;
        const regler = (id, valeur, tranche = 0, rang = 0) => a.regler({ tranche, rang, id }, valeur);
        regler('motif.longueur', 64);
        regler('motif.division', 4);
        for (const i of [0, 1, 2]) regler('accord.qualite', 16, 255, i);
        a.faire({ op: 'poser_pas', tranche: 0, rang: 0,
          pas: Array.from({ length: 64 }, (_, i) => ({ reglages: { 'pas.actif': 1, 'pas.velocite': 40 + i }, verrous: { 'filtre1.coupure': 900 } })) });
      })()`);
      await souffler();
      await touche('a', COMMANDE);
      await g.photographier(join(DOSSIER, '640-notes.png'));
      expect((await titre())[0]).toBe('64 PAS');
      // Le temps de calcul du fil de la page, pas celui de l'horloge. En millisecondes il suit encore la vitesse des
      // cœurs : la même lecture a donné 0,6 à 1,1 ms (S74), puis 2,02 à 2,27 un jour sur deux, sur la machine de la CI
      // comme ici, où 2 ms étaient la borne. Elle se compte donc en planchers, comme dans grille-composer : ce que coûte
      // une image où ne change qu'un carré de 4 px, repris toutes les six images, parce que la vitesse change aussi
      // pendant l'essai.
      await lire(`(() => {
        const e = document.createElement('div');
        e.id = 'temoin';
        e.style.cssText = 'position: fixed; left: 0; top: 0; width: 4px; height: 4px; background: var(--rose)';
        document.body.append(e);
      })()`);
      await g.commande('Performance.enable', { timeDomain: 'threadTicks' });
      const images = async (faire: string, n: number, depuis = 0): Promise<number> => {
        const avant = await calcul();
        await lire(`(async () => {
          const e = document.querySelector('${SURFACE}');
          const r = e.getBoundingClientRect();
          const souris = (type, x, y) => e.dispatchEvent(new PointerEvent(type,
            { clientX: r.x + x, clientY: r.y + y, bubbles: true, cancelable: true }));
          for (let i = ${depuis}; i < ${depuis + n}; i++) {
            ${faire}
            await new Promise((ok) => requestAnimationFrame(ok));
          }
          souris('pointerup', 0, 0);
        })()`);
        return (await calcul()) - avant;
      };
      const IMAGES = 120;
      const parImage = async (faire: string): Promise<number> => (await images(faire, IMAGES)) / IMAGES;
      const PLANCHER = `document.querySelector('#temoin').style.opacity = i % 2 ? '1' : '0.5';`;
      // La même lecture qu'avant, image pour image : un pas de plus toutes les quatre images, cent vingt images.
      const LECTURE = `window.galerie.dire([{ type: 'position', lecture: 1, mesure: 0, temps: 0, pas: 0,
        pas_morceau: i / 4, accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }]);`;
      const [TOURS, PAR_TOUR] = [IMAGES / 6, 6];
      let [lecture, plancher] = [0, 0];
      for (let tour = 0; tour < TOURS; tour++) {
        plancher += (await images(PLANCHER, PAR_TOUR, tour * PAR_TOUR)) / IMAGES;
        lecture += (await images(LECTURE, PAR_TOUR, tour * PAR_TOUR)) / IMAGES;
      }
      // Tout le motif avance ou recule d'un pas à chaque image : 64 pas récrits, tout redessiné. On le tient par la
      // première note qu'on trouve sous le doigt.
      const avant = await piste();
      const glisse = await parImage(`
        const pas = r.width / 128;
        if (i === 0) for (let y = 3; y < r.height && !window.tenu; y += 4) {
          souris('pointermove', pas * 40.4, y);
          await new Promise((ok) => requestAnimationFrame(ok));
          if (e.classList.contains('note')) { window.tenu = y; souris('pointerdown', pas * 40.4, y); }
        }
        souris('pointermove', pas * (40.4 + (i % 9)), window.tenu);`);
      console.log(
        `640 notes, calcul par image : lecture ${lecture.toFixed(2)} ms, ${(lecture / plancher).toFixed(2)} fois le plancher (${plancher.toFixed(2)} ms) ; tout le motif traîné ${glisse.toFixed(2)} ms`, // prettier-ignore
      );
      expect(await lire(`typeof window.tenu`)).toBe('number');
      expect(await piste()).not.toBe(avant);
      expect(plancher).toBeGreaterThan(0);
      expect(lecture).toBeGreaterThan(0);
      // Deux planchers : les 2 ms visées tiennent donc dès qu'une image où rien ne bouge coûte moins de 1 ms, et la
      // borne suit la machine quand elle va moins vite. Mesuré le 24 décembre 2026, à vingt minutes d'écart sur la même
      // machine calme : 2,10 à 2,27 ms pour 1,21 à 1,38 de plancher, puis 0,63 à 0,93 ms pour 0,39 à 0,54 ; le rapport,
      // lui, 1,64 à 1,73 puis 1,62 à 1,74 ; 1,61 à 1,74 sous six boucles vides à priorité normale ; 1,79 sur la machine
      // de la CI. Le rouleau tel que S74 l'a rendu, rejoué le même jour avec ce même essai : 1,92 à 2,09 : ce que la
      // tête de lecture a gagné depuis (S85) se verrait revenir. Seul l'essai mis en tâche de fond (taskpolicy -b, les
      // cœurs économes, sous six boucles vides) s'en écarte : 1,25 à 2,08, une passe sur dix-huit au-dessus de 2. Là, il
      // ne juge que la machine.
      expect(lecture / plancher).toBeLessThan(2);
      // Et quoi qu'il en soit, dans une image à 120 par seconde.
      expect(lecture).toBeLessThan(8);
      // Toute la page, et 64 pas qui changent à chaque image. Mesuré le 23 décembre 2026 : 3,9 ms, dont 1,4 au rouleau,
      // 1,6 à la boucle (ses miniatures sont du SVG), 0,4 au modèle. Une image dure 8,3 ms à 120 par seconde. Cette
      // borne-là reste à l'heure de la machine : aucun plancher ne la suit (ce travail lourd ne ralentit pas comme une
      // image vide : 3 à 9 planchers d'une passe à l'autre). 4,78 ms sur la machine de la CI ; mais l'essai mis en tâche
      // de fond (taskpolicy -b, les cœurs économes), 5,9 à 12,3 ms : là, elle ne juge que la machine.
      expect(glisse).toBeLessThan(8);
    });
  });
});

describe('avec le vrai moteur, le morceau des maquettes', () => {
  afterEach(toutFermer);

  /** Un geste sur le rouleau de la mélodie : des points en (pas, note), l'outil déjà choisi. */
  const geste = (g: Grille, points: readonly (readonly [number, number])[]): Promise<unknown> =>
    g.app.page(`(async () => {
      const e = document.querySelector('${SURFACE}');
      const r = e.getBoundingClientRect();
      const souris = (type, [k, note]) => e.dispatchEvent(new PointerEvent(type, { clientX: r.x + ((k + 0.5) * r.width) / 64,
        clientY: r.y + ((89 - note + 0.5) * r.height) / 24, bubbles: true, cancelable: true }));
      const l = ${s(points)};
      souris('pointerdown', l[0]);
      for (const p of l.slice(1)) { souris('pointermove', p); await new Promise((ok) => setTimeout(ok, 20)); }
      souris('pointerup', l.at(-1));
    })()`);
  /** Le niveau moyen de la mélodie sur un tour entier de la boucle. */
  const niveau = async (g: Grille): Promise<number> => {
    await g.oublier();
    await g.releves(240);
    const cretes = await g.app.page<number[]>(`window.releves.map((r) => r.c[${MELODIE}])`);
    return 10 * Math.log10(cretes.reduce((somme, db) => somme + 10 ** (db / 10), 0) / cretes.length);
  };

  it('verrouiller : cela s’entend et s’annule', async () => {
    const g = await ouvrirLaGrille('rouleau-verrou');
    await g.mode('complet');
    await g.choisir(MELODIE);
    expect((await g.ou()).lieu).toBe('composer-complet');
    await g.lire();
    await g.sonne(MELODIE);

    // Un verrou sur toutes les notes : la coupure tout en bas étouffe la piste.
    const entiere = await niveau(g);
    await g.touche('a', { metaKey: true }, SURFACE);
    await g.touche('Home', {}, '.verrou [data-reglage="filtre1.coupure"] [tabindex]');
    const etouffee = await niveau(g);
    await g.annuler();
    const rendue = await niveau(g);
    console.log(
      `la mélodie : ${entiere.toFixed(1)} dB, la coupure verrouillée à 20 Hz ${etouffee.toFixed(1)}, annulé ${rendue.toFixed(1)}`,
    );
    expect(etouffee).toBeLessThan(entiere - 6);
    expect(Math.abs(rendue - entiere)).toBeLessThan(2);

    await g.sansReproche();
  });

  it('effacer, écrire : cela s’entend et s’annule', async () => {
    const g = await ouvrirLaGrille('rouleau-notes');
    await g.mode('complet');
    await g.choisir(MELODIE);
    await g.lire();
    await g.sonne(MELODIE);
    // Tout effacer : elle se tait. Une note écrite d'un trait : elle revient. ⌘Z défait l'un, puis l'autre.
    await g.touche('a', { metaKey: true }, SURFACE);
    await g.touche('Backspace', {}, SURFACE);
    await g.tait(MELODIE, 40);
    await g.toucher(T.outil.ecrire);
    await geste(g, [
      [0, 78],
      [8, 78],
      [15, 78],
    ]);
    await g.sonne(MELODIE);
    await g.annuler();
    await g.tait(MELODIE, 40);
    await g.annuler();
    await g.sonne(MELODIE);
    await g.photo('fini');
    await g.sansReproche();
  });

  it('un morceau passe du simple au complet et revient sans rien perdre ; ce qu’on y règle reste', async () => {
    const g = await ouvrirLaGrille('rouleau-modes');
    await g.choisir(MELODIE);
    const pistes = async (nom: string): Promise<unknown> => {
      const { projet } = await g.enregistrer(nom);
      return projet.pistes.map((p) => [p.motif, p.pas, p.futs]);
    };
    const depart = await pistes('simple');
    // Ouvert en complet, chaque piste montrée : rien n'est changé.
    await g.mode('complet');
    for (const t of [0, 1, 2, BATTERIE, MELODIE]) {
      await g.choisir(t);
      await g.attendre('le rouleau', `document.querySelector('${SURFACE}') !== null`);
    }
    expect(await pistes('complet')).toEqual(depart);

    // Un élan, un décalage et un verrou, sur la première note.
    await geste(g, [[0, 78]]);
    await g.touche('ArrowRight', {}, '.panneau [data-reglage="pas.elan"] [tabindex]');
    await g.touche('ArrowRight', {}, '.panneau [data-reglage="pas.decalage"] [tabindex]');
    await g.touche('ArrowRight', {}, '.verrou [data-reglage="tranche.envoi_echo"] [tabindex]');
    const regle = await pistes('regle');
    expect(regle).not.toEqual(depart);
    await g.mode('simple');
    expect((await g.ou()).lieu).toBe('composer');
    const { projet } = await g.enregistrer('revenu');
    const pas = projet.pistes[MELODIE]?.pas[0];
    expect(pas?.reglages['pas.elan']).toBeGreaterThan(0);
    expect(pas?.reglages['pas.decalage']).toBeGreaterThan(0);
    expect(Object.keys(pas?.verrous ?? {})).toEqual(['tranche.envoi_echo']);
    expect(projet.pistes.map((p) => [p.motif, p.pas, p.futs])).toEqual(regle);
    await g.sansReproche();
  });
});
