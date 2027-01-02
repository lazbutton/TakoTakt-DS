// La bande des pistes de la fenêtre à deux modes (S105). Dans la galerie, devant un faux moteur, avec de vrais
// événements : choisir, couper, écouter seule, tout rendre, régler chaque banque de faders, glisser une place, son
// menu, « Nouvelle piste », chacun défait d'une annulation ; les places 6 à 8 montrent ce que le moteur en dit ; rien
// n'est coupé, d'aucune piste à huit, de la plus petite fenêtre à la plus grande. Avec le vrai moteur : ajouter,
// dupliquer, retirer, couper et écouter seule s'entendent. Ses vues contre les planches : compo-vues.test.ts. Les
// gestes sans écran : src/interface/modes/zones/pistes/pistes.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { COMPO_PISTES as T } from '../../src/interface/textes/compo-pistes';
import { COMPOSER } from '../../src/interface/textes/composer';
import type { MessageDuMoteur } from '../../src/pont/api';
import { GRAND, HORS_D_ATTEINTE, morceauCompo, MOYEN, ouvrirCompo, PORTABLE, type Compo } from './compo';
import { ACCORDS, BASSE, BATTERIE, MELODIE, MUETTE, s, SONNE, toutFermer } from './parcours';
import { patient } from './patience';

const ACIDE = 8;
const PETITE = [1180, 760] as const;
const ZONE = 'section[data-zone="pistes"]';
const dans = (selecteur: string): string => `${ZONE} ${selecteur}`;
const place = (n: number, selecteur = ''): string => dans(`[data-place="${n}"] ${selecteur}`).trim();
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const MENU = '[data-menu-de-piste]';
const FEUILLE = '.nouvelle-piste';

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `compo-pistes-${process.pid}`);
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
  const existe = (selecteur: string): Promise<boolean> => lire(`document.querySelector(${s(selecteur)}) !== null`);
  async function attendre(quoi: string, code: string): Promise<void> {
    const vu = await lire(`new Promise((ok) => {
      const fin = Date.now() + ${patient(20_000)};
      const voir = () => ((${code}) ? ok(true) : Date.now() > fin ? ok(false) : setTimeout(voir, 10));
      voir();
    })`);
    expect(vu, `jamais vu : ${quoi}`).toBe(true);
  }
  async function ouvrir(taille: readonly [number, number] = PORTABLE): Promise<void> {
    // Une page neuve à chaque essai : la galerie ne recharge pas quand la vue ne change pas.
    await g.ouvrir('planche', taille[0], taille[1]);
    expect(await g.ouvrir('compo-Socle', taille[0], taille[1])).toBe(false);
    await g.executer(POSEE);
    // « Expert » éteint, comme au premier lancement : la galerie le garde d'un essai à l'autre.
    await g.executer('void window.compo.modes.mettreExpert(false)');
    // Une fenêtre cachée n'a pas le focus : sans cela, ni :focus ni un champ qui perd le sien.
    await g.commande('Emulation.setFocusEmulationEnabled', { enabled: true });
    await image();
  }
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  const droit = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    const commun = { x, y, button: 'right', clickCount: 1 };
    await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await g.commande('Input.dispatchMouseEvent', { type: 'mousePressed', buttons: 2, ...commun });
    await g.commande('Input.dispatchMouseEvent', { type: 'mouseReleased', buttons: 0, ...commun });
    await attendre('le menu', `document.querySelector('${MENU}') !== null`);
    await image();
  };
  /** Le menu de cette place, et l'une de ses entrées. */
  const auMenu = async (n: number, entree: string): Promise<void> => {
    if (!(await existe(MENU))) await droit(place(n));
    const rang = await lire<number>(
      `[...document.querySelectorAll('${MENU} .entree')].findIndex((b) => b.innerText.includes(${s(entree)}))`,
    );
    const filets = `document.querySelectorAll('${MENU} .entree')[${rang}]`;
    const [x, y] = await lire<[number, number]>(
      `((r) => [r.x + r.width / 2, r.y + r.height / 2])(${filets}.getBoundingClientRect())`,
    );
    await g.cliquer(x, y);
    await image();
  };
  const A = 'window.compo.atelier';
  const places = (): Promise<number[]> => lire(`[...${A}.places]`);
  const piste = (): Promise<number> => lire(`${A}.piste`);
  const projet = (): Promise<unknown> => lire(`${A}.projet`);
  const noms = (): Promise<string[]> => lire(`${A}.places.map((t) => ${A}.nomDe(t))`);
  const valeur = (tranche: number, id: string, rang = 0): Promise<number> =>
    lire(`${A}.valeur({ tranche: ${tranche}, rang: ${rang}, id: ${s(id)} })`);
  /** Un geste, ce qu'on en voit, puis une seule annulation qui rend le projet d'avant. */
  async function geste(faire: () => Promise<void>, voir: () => Promise<void>): Promise<void> {
    const avant = await projet();
    await faire();
    expect(await projet()).not.toEqual(avant);
    await voir();
    await lire(`void ${A}.annuler()`);
    await image();
    expect(await projet()).toEqual(avant);
  }
  /** Le nombre de pistes voulu : on en retire, on en ajoute, sans passer par l'écran. */
  const compter = async (n: number): Promise<void> => {
    await lire(`(() => {
      const a = ${A};
      while (a.places.length > ${n}) a.faire({ op: 'retirer_piste', tranche: a.places.at(-1) });
      while (a.places.length < ${n}) a.faire({ op: 'ajouter_piste', sorte: a.placeDe(${BATTERIE}) === null ? 'batterie' : 'melodie', nom: 'Contrechant ' + a.places.length });
      if (${n} > 0) window.compo.lieux.choisirPiste(a.places.at(-1));
    })()`);
    await image();
  };

  describe('choisir, couper, écouter seule', () => {
    it('un clic choisit la piste ; en Live il la coupe, et la bande reste la même', async () => {
      await ouvrir();
      for (const [n, tranche] of [
        [1, ACCORDS],
        [6, ACIDE],
      ] as const) {
        // prettier-ignore
        await cliquer(place(n));
        expect(await piste()).toBe(tranche);
        expect(await existe(place(n).replace(/\]$/, '].choisie'))).toBe(true);
      }
      await lire('void window.compo.modes.aller("live")');
      await image();
      await geste(
        () => cliquer(place(6)),
        async () => expect([await valeur(ACIDE, 'tranche.muet'), await piste()]).toEqual([1, ACIDE]),
      );
      // La scène de la boucle ne se redit pas sous les scènes.
      expect(await lire(`document.querySelector('${ZONE}').innerText.includes(${s(T.scene)})`)).toBe(false);
    });

    it('M et S, pour les huit places, sans toucher aux fûts ; « Tout rendre » défait tout d’un coup', async () => {
      await ouvrir();
      await compter(8);
      const futs = await lire(`${A}.projet.pistes[${BATTERIE}].futs`);
      for (const [i, tranche] of (await places()).entries()) {
        for (const [bouton, id] of [
          ['.couper', 'tranche.muet'],
          ['.seule', 'tranche.solo'],
        ] as const) {
          // prettier-ignore
          await geste(
            () => cliquer(place(i + 1, bouton)),
            async () => expect(await valeur(tranche, id)).toBe(1),
          );
        }
      }
      expect(await lire(`${A}.projet.pistes[${BATTERIE}].futs`)).toEqual(futs);
      const rendre = (): Promise<boolean> =>
        lire(`[...document.querySelectorAll('${ZONE} .tete button')].some((b) => b.innerText === ${s(T.toutRendre)})`);
      expect(await rendre()).toBe(false);
      await cliquer(place(1, '.couper'));
      await cliquer(place(2, '.seule'));
      expect(await lire(`document.querySelector('${ZONE} .dit').innerText`)).toBe(T.dit(['Basse'], ['Accords']));
      const eteintes = `[...document.querySelectorAll('${ZONE} [data-tranche] b.eteinte')].length`;
      expect(await lire(eteintes)).toBe(7);
      await geste(
        async () => {
          await cliquer(dans(`.tete button[title=${s(T.toutRendreDit)}]`));
        },
        async () => expect([await lire(eteintes), await rendre()]).toEqual([0, false]),
      );
    });

    it('au clavier : les flèches vont d’une place à l’autre, Option déplace, Maj + F10 ouvre le menu', async () => {
      await ouvrir();
      await lire(`void document.querySelector(${s(place(1, '.choisir'))}).focus()`);
      const ici = `document.activeElement.closest('[data-place]')?.dataset.place`;
      await g.touche('ArrowRight');
      await image();
      expect([await piste(), await lire(ici)]).toEqual([BASSE, '2']);
      await geste(
        async () => {
          await g.touche('ArrowRight', { option: true });
          await image();
          expect(await lire(ici)).toBe('3');
        },
        async () => expect(await places()).toEqual([0, 2, 1, 3, 4, ACIDE]),
      );
      await g.touche('F10', { maj: true });
      await image();
      expect(await existe(MENU)).toBe(true);
    });
  });

  it('le repère de l’APC dit ce que font les boutons du bas, quand ce n’est pas choisir', async () => {
    await ouvrir();
    const etiquette = (): Promise<string> => lire(`document.querySelector(${s(dans('.etiquette'))}).textContent`);
    const poser = async (role: string, garde: boolean): Promise<void> => {
      await lire(`void (window.compo.lieux.manettes = { ...window.compo.lieux.manettes,
        apc: true, reperes: true, bas: ${JSON.stringify({ role, garde })} })`);
      await image();
    };
    await poser('choisir', false);
    expect(await etiquette()).toBe(T.reperes);
    await poser('couper', false);
    expect(await etiquette()).toBe(T.reperesBas('couper', false));
    await poser('isoler', true);
    expect(await etiquette()).toBe(T.reperesBas('isoler', true));
    await poser('effacer', false);
    expect(await etiquette()).toBe(T.reperesBas('effacer', false));
  });

  describe('les faders', () => {
    it('chaque banque règle le sien, et un glissé ne fait qu’une annulation ; le général reste', async () => {
      await ouvrir();
      // Le choix de la banque n'est qu'à Expert (mac/PLAN-SIMPLE.md, S214).
      await lire('void window.compo.modes.mettreExpert(true)');
      await image();
      await cliquer(place(6));
      const regle = [
        ['volumes', BASSE, 'tranche.volume', 0],
        ['panos', BASSE, 'tranche.pano', 0],
        ['echo', BASSE, 'tranche.envoi_echo', 0],
        ['reverbe', BASSE, 'tranche.envoi_reverbe', 0],
        // La deuxième macro de la piste choisie, sous la deuxième place.
        ['macros', ACIDE, 'macro.valeur', 1],
      ] as const;
      for (const [k, [banque, tranche, id, rang]] of regle.entries()) {
        await cliquer(dans(`${nomme(T.fadersDit)} [role=radio]:nth-child(${k + 1})`));
        const fader = place(2, `[data-reglage="${id}"] [role=slider]`);
        const avant = await valeur(tranche, id, rang);
        await geste(
          async () => {
            const [x, y] = await g.milieu(fader);
            await g.glisser([[x, y], [x, y - 6], [x, y - 14], [x, y - 22]]); // prettier-ignore
            await image();
          },
          async () => expect(await valeur(tranche, id, rang), banque).toBeGreaterThan(avant),
        );
      }
      // Une macro n'a pas de niveau ; elle porte son nom.
      expect(await existe(place(2, '.niveau'))).toBe(false);
      expect(await lire(`document.querySelector(${s(place(2, '.son'))}).innerText`)).toBe('Mordant');
      await geste(
        async () => {
          await lire(`void document.querySelector('${ZONE} [data-place=general] [role=slider]').focus()`);
          await g.touche('ArrowDown');
          await image();
        },
        async () => expect(await valeur(7, 'tranche.volume')).toBeLessThan(0),
      );
    });

    it('dans une place serrée, la valeur se lit à la place du son tant qu’on est sur le fader', async () => {
      await ouvrir(PETITE);
      const son = (): Promise<string> => lire(`document.querySelector(${s(place(1, '.son'))}).innerText`);
      expect(await son()).toBe('Flûte');
      const [x, y] = await g.milieu(place(1, '[role=slider]'));
      await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await image();
      expect(await son()).toBe('−15.5');
      await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 400, y: 300 });
      await image();
      expect(await son()).toBe('Flûte');
    });
  });

  describe('la scène de la boucle, le mixage', () => {
    it('choisir une scène la demande au moteur, sans rien écrire ; « Mixage » déplie le sien', async () => {
      await ouvrir();
      const scene = nomme(T.sceneDit('Intro'));
      expect(await existe(dans(scene))).toBe(true);
      const avant = await projet();
      await cliquer(dans(scene));
      await lire(`[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.includes('Pont')).click()`);
      await new Promise((ok) => setTimeout(ok, 60));
      expect(await lire(`window.compo.pont.envoyes.findLast((m) => m.type === 'scene')`)).toEqual({
        type: 'scene',
        scene: 3,
      });
      expect(await projet()).toEqual(avant);
      // Le moteur répond : elle attend sa mesure, puis elle est là.
      const position = await lire<Record<string, unknown>>('window.compo.atelier.magasin.position');
      await lire(`window.galerie.dire([${s({ ...position, scene_suivante: 3 })}])`);
      await image();
      expect(await existe(dans(nomme(T.sceneAttendDit('Pont'))))).toBe(true);
      await lire(`window.galerie.dire([${s({ ...position, scene: 3 })}])`);
      await image();
      expect(await existe(dans(nomme(T.sceneDit('Pont'))))).toBe(true);
      const bouton = `[...document.querySelectorAll('${ZONE} .tete button')].find((b) => b.innerText === ${s(T.mixage)})`;
      await lire(`void ${bouton}.click()`);
      await image();
      expect(await lire('window.compo.modes.tiroir')).toBe('mixage');
    });

    it('dans une grande fenêtre, « Replier » rend sa hauteur à la grille, et « Mixage » la reprend', async () => {
      await ouvrir(MOYEN);
      const presser = (nom: string): Promise<void> =>
        lire(
          `void [...document.querySelectorAll('${ZONE} .tete button')].find((b) => b.innerText === ${s(nom)}).click()`,
        );
      const bande = (): Promise<string> => lire(`document.querySelector('.fenetre').dataset.bande`);
      expect(await bande()).toBe('tranches');
      await presser(T.replier);
      await image();
      expect(await bande()).toBe('places');
      await presser(T.mixage);
      await image();
      expect(await bande()).toBe('tranches');
    });
  });

  describe('glisser une place', () => {
    const PAS = 158;
    it('la déplace, en une annulation, sans la choisir ; Échap y renonce ; un petit écart reste un clic', async () => {
      await ouvrir();
      const [x, y] = await g.milieu(place(1));
      await geste(
        async () => {
          await g.glisser([[x, y], [x + 40, y], [x + PAS, y], [x + 2 * PAS + 10, y]]); // prettier-ignore
          await image();
        },
        async () => {
          expect(await places()).toEqual([1, 2, 0, 3, 4, ACIDE]);
          expect(await piste()).toBe(BATTERIE);
        },
      );
      // Au-delà de la dernière piste, sur les places libres : la dernière.
      await geste(
        async () => {
          await g.glisser([[x, y], [x + 300, y], [x + 7 * PAS, y - 30]]); // prettier-ignore
          await image();
        },
        async () => expect((await places()).at(-1)).toBe(ACCORDS),
      );
      const avant = await projet();
      const souris = (type: string, dx: number, buttons: number): Promise<unknown> =>
        g.commande('Input.dispatchMouseEvent', { type, x: x + dx, y, button: 'left', buttons, clickCount: 1 });
      await souris('mousePressed', 0, 1);
      await souris('mouseMoved', 200, 1);
      await image();
      expect(await existe(dans('.places.glisse .menee'))).toBe(true);
      await g.touche('Escape');
      await souris('mouseReleased', 200, 0);
      await image();
      expect([await existe(dans('.places.glisse')), await projet(), await piste()]).toEqual([false, avant, BATTERIE]);
      await g.glisser([[x, y], [x + 3, y]]); // prettier-ignore
      await image();
      expect([await projet(), await piste()]).toEqual([avant, ACCORDS]);
    });
  });

  describe('le menu d’une place', () => {
    it('s’ouvre au clic droit et reste ouvert ; le nom se tape, Entrée le garde, Échap y renonce', async () => {
      await ouvrir();
      await droit(place(6));
      await new Promise((ok) => setTimeout(ok, 100));
      expect(await existe(MENU)).toBe(true);
      // Le clic droit n'a rien choisi.
      expect(await piste()).toBe(BATTERIE);
      expect(await lire('document.activeElement.value')).toBe('Acide');
      await geste(
        async () => {
          await g.ecrire('Sirène');
          await g.touche('Enter');
          await image();
        },
        async () => {
          expect((await noms())[5]).toBe('Sirène');
          expect(await existe(MENU)).toBe(false);
        },
      );
      const avant = await projet();
      await droit(place(6));
      await g.ecrire('Autre');
      await g.touche('Escape');
      await image();
      expect([await projet(), await existe(MENU)]).toEqual([avant, false]);
      // Un clic ailleurs garde ce qu'on a tapé.
      await droit(place(6));
      await geste(
        async () => {
          await g.ecrire('Dehors');
          await g.cliquer(600, 735);
          await attendre('le menu fermé', `document.querySelector('${MENU}') === null`);
        },
        async () => expect((await noms())[5]).toBe('Dehors'),
      );
    });

    it('teinter, dupliquer, déplacer, vider, retirer : chacun en une annulation', async () => {
      await ouvrir();
      await droit(place(6));
      await geste(
        () => cliquer(`${MENU} [role=radio]:nth-child(8)`),
        async () => expect(await lire(`${A}.teinteDe(${ACIDE})`)).toBe('lilas'),
      );
      // Il est resté ouvert, et suit la piste qu'il déplace.
      const gauche = (): Promise<number> => lire(`document.querySelector('${MENU}').getBoundingClientRect().left`);
      const avant = await gauche();
      await geste(
        () => auMenu(6, T.menu.aGauche),
        async () => {
          expect(await places()).toEqual([0, 1, 2, 3, ACIDE, BATTERIE]);
          expect(await gauche()).toBe(avant - 158);
        },
      );
      await geste(
        () => auMenu(6, T.menu.dupliquer),
        async () => {
          expect([await places(), await piste()]).toEqual([[0, 1, 2, 3, 4, ACIDE, 9], 9]);
          expect((await noms())[6]).toBe('Acide 2');
          expect(await existe(MENU)).toBe(false);
        },
      );
      await geste(
        () => auMenu(6, T.menu.vider),
        async () => expect(await lire(`document.querySelectorAll(${s(place(6, 'g.notes path'))}).length`)).toBe(0),
      );
      await geste(
        () => auMenu(6, T.menu.retirer),
        async () => expect(await places()).toEqual([0, 1, 2, 3, 4]),
      );
    });

    it('ce qui ne se peut pas est grisé et dit pourquoi ; ⌘Z sous le menu le referme avec sa piste', async () => {
      await ouvrir();
      const entree = (nom: string): Promise<[boolean, string]> =>
        lire(
          `((b) => [b.disabled, b.title])([...document.querySelectorAll('${MENU} .entree')].find((b) => b.innerText.includes(${s(nom)})))`,
        );
      await droit(place(5));
      // La batterie se duplique comme une autre piste (S119).
      expect(await entree(T.menu.dupliquer)).toEqual([false, '']);
      expect((await entree(T.menu.aGauche))[0]).toBe(false);
      await g.touche('Escape');
      await compter(8);
      await droit(place(8));
      expect([await entree(T.menu.dupliquer), (await entree(T.menu.aDroite))[0]]).toEqual([
        [true, T.plusDePlace],
        true,
      ]);
      await lire(`void ${A}.annuler()`);
      await image();
      expect([(await places()).length, await existe(MENU)]).toEqual([7, false]);
    });
  });

  describe('« Nouvelle piste »', () => {
    const attendreLesPistes = (n: number): Promise<void> => attendre(`${n} pistes`, `${A}.places.length === ${n}`);
    const tuile = (sorte: string): string => `${FEUILLE} [data-sorte="${sorte}"]`;

    it('un clic sur une place libre l’ouvre ; un clic sur une sorte crée la piste et la choisit', async () => {
      await ouvrir();
      for (const sorte of ['batterie', 'basse', 'accords', 'arpege', 'melodie']) {
        await cliquer(place(7));
        expect(await lire(`document.querySelectorAll('${FEUILLE} [data-sorte]:disabled').length`)).toBe(0);
        await geste(
          async () => {
            await cliquer(tuile(sorte));
            await attendreLesPistes(7);
            await image();
          },
          async () => {
            expect([await piste(), await existe(FEUILLE)]).toEqual([9, false]);
            expect(await lire(`document.querySelector(${s(place(7, '.son'))}).innerText`)).not.toBe('');
          },
        );
        expect(await piste()).toBe(ACIDE);
      }
      // La tranche de la batterie, restée seule, ne prend qu'un kit : les autres sortes sont grisées et disent pourquoi.
      await lire(`(() => {
        const a = ${A};
        a.faire({ op: 'retirer_piste', tranche: ${BATTERIE} });
        while (a.places.length < 7) a.faire({ op: 'ajouter_piste', sorte: 'melodie' });
      })()`);
      await image();
      await cliquer(place(8));
      expect(
        await lire(
          `[...document.querySelectorAll('${FEUILLE} [data-sorte]:disabled')].map((b) => [b.dataset.sorte, b.title])`,
        ),
      ).toEqual(['basse', 'accords', 'arpege', 'melodie'].map((x) => [x, T.plusDInstrument]));
      await cliquer(tuile('basse'));
      expect([(await places()).length, await existe(FEUILLE)]).toEqual([7, true]);
    });

    it('au clavier : les flèches vont d’une sorte à l’autre, Entrée crée ; Échap ou un clic ailleurs renonce', async () => {
      await ouvrir();
      const montree = (): Promise<string> => lire(`document.querySelector('${FEUILLE} .montree').dataset.sorte`);
      await cliquer(place(8));
      expect([await montree(), await lire(`document.querySelector('${FEUILLE} .place').innerText`)]).toEqual([
        'melodie',
        T.nouvelle.ira(7),
      ]);
      await g.touche('ArrowRight');
      await image();
      expect(await montree()).toBe('batterie');
      const avant = await projet();
      await g.touche('Escape');
      await image();
      expect([await projet(), await existe(FEUILLE)]).toEqual([avant, false]);
      await cliquer(place(7));
      await g.cliquer(300, 300);
      await image();
      expect([await projet(), await existe(FEUILLE)]).toEqual([avant, false]);
      await cliquer(place(7));
      await g.touche('ArrowLeft');
      await image();
      expect(await montree()).toBe('arpege');
      await g.touche('Enter');
      await attendreLesPistes(7);
      // Le nom est celui de l'app ; « Arpège » est celui que le morceau avait déjà. Le nom pris, la suivante est numérotée.
      expect((await noms())[6]).toBe(T.nouvelle.sorte.arpege.nom);
      await cliquer(place(8));
      await g.touche('ArrowLeft');
      await image();
      expect(await montree()).toBe('arpege');
      await g.touche('Enter');
      await attendreLesPistes(8);
      expect((await noms())[7]).toBe(`${T.nouvelle.sorte.arpege.nom} 2`);
    });

    it('son premier son : le toucher crée la piste et ouvre les sons', async () => {
      await ouvrir();
      await cliquer(place(7));
      await cliquer(`${FEUILLE} .son`);
      await attendreLesPistes(7);
      await attendre('la feuille des sons', `document.querySelector('[data-feuille]')?.dataset.feuille === 'sons'`);
    });
  });

  describe('ce que le moteur dit des places 6 à 8', () => {
    it('leur niveau monte, et une scène qui les coupe les éteint', async () => {
      await ouvrir();
      const allume = (n: number): Promise<number> =>
        lire(`document.querySelector(${s(place(n, '.allume'))}).getBoundingClientRect().height`);
      const un = (db: number) => ({ crete_g: db, crete_d: db, rms_g: db, rms_d: db });
      const dire = async (...lot: MessageDuMoteur[]): Promise<void> => {
        await lire(`window.galerie.dire(${s(lot)})`);
        await image();
      };
      expect(await allume(6)).toBe(0);
      await dire({ type: 'niveaux_suite', premiere: 8, tranches: [un(-6), un(-200), un(-200)] });
      expect(await allume(6)).toBeGreaterThan(60);
      expect(await allume(1)).toBe(0);
      await dire(
        { type: 'jouent', pistes: [1, 1, 1, 1, 1], futs: [1, 1, 1, 1, 1, 1, 1, 1] },
        { type: 'jouent_suite', premiere: 8, pistes: [0, 1, 1] },
      );
      expect([await existe(place(6, 'b.eteinte')), await existe(place(1, 'b.eteinte')), await allume(6)]).toEqual([
        true,
        false,
        0,
      ]);
    });
  });

  describe('rien n’est coupé', () => {
    /** Ce qui sort de sa place, ou de la bande. Un nom et un son trop longs s'y coupent d'eux-mêmes, par des points. */
    const SORTIES = `(() => {
      const zone = document.querySelector('${ZONE}').getBoundingClientRect();
      const sorties = [];
      const dedans = (r, b, quoi) => {
        if (r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5) sorties.push(quoi);
      };
      for (const e of document.querySelectorAll('${ZONE} .tete > *, ${ZONE} [data-place]')) dedans(e.getBoundingClientRect(), zone, e.dataset.place ?? e.className);
      for (const p of document.querySelectorAll('${ZONE} [data-place]')) {
        const b = p.getBoundingClientRect();
        for (const e of p.querySelectorAll('b, .son, .valeur, .crete, button, svg, .fader, .niveau')) dedans(e.getBoundingClientRect(), b, p.dataset.place + ' : ' + (e.className.baseVal ?? e.className));
      }
      // Ce qui est côte à côte ne se recouvre pas : le nom et la valeur, contre le fader.
      for (const p of document.querySelectorAll('${ZONE} [data-tranche]')) {
        const f = p.querySelector(':scope > .fader')?.getBoundingClientRect();
        for (const e of p.querySelectorAll('b, .son, .valeur, .bas button')) {
          const r = e.getBoundingClientRect();
          if (f !== undefined && r.right > f.left + 0.5 && r.bottom > f.top + 0.5) sorties.push(p.dataset.place + ' sous son fader : ' + (e.innerText || e.className));
        }
      }
      return sorties;
    })()`;

    it.each([PETITE, PORTABLE, [1680, 1050], MOYEN, GRAND, [2560, 1080]] as const)(
      '%i × %i : aucune piste, une, six, huit ; tout coupé ; les macros',
      async (l, h) => {
        await ouvrir([l, h]);
        for (const n of [6, 8, 1, 0]) {
          await compter(n);
          const ici = `${n} pistes, ${l} × ${h}`;
          expect(await lire(`document.querySelectorAll('${ZONE} [data-place]').length`), ici).toBe(9);
          expect(await lire(SORTIES), ici).toEqual([]);
          expect(await lire(HORS_D_ATTEINTE), ici).toEqual([]);
          await g.photographier(join(DOSSIER, `pistes-${l}-${h}-${n}.png`), l, h);
        }
        await compter(8);
        await lire(`for (const tranche of ${A}.places) ${A}.regler({ tranche, rang: 0, id: 'tranche.muet' }, 1)`);
        // Le choix de la banque n'est qu'à Expert (mac/PLAN-SIMPLE.md, S214).
        await lire('void window.compo.modes.mettreExpert(true)');
        await image();
        await cliquer(dans(`${nomme(T.fadersDit)} [role=radio]:nth-child(5)`));
        expect(await lire(SORTIES)).toEqual([]);
        expect(await lire(HORS_D_ATTEINTE)).toEqual([]);
        await g.photographier(join(DOSSIER, `pistes-${l}-${h}-coupees.png`), l, h);
        // Les deux bulles, d'un bout à l'autre de la bande.
        for (const bout of [1, 8]) {
          await droit(place(bout));
          const r = await lire<DOMRect>(`document.querySelector('${MENU}').getBoundingClientRect().toJSON()`);
          expect(r.left >= 0 && r.right <= l && r.top >= 52 && r.bottom <= h, `le menu ${bout}`).toBe(true);
          await g.touche('Escape');
          await image();
        }
        await compter(0);
        for (const bout of [1, 8]) {
          await cliquer(place(bout));
          const r = await lire<DOMRect>(`document.querySelector('${FEUILLE}').getBoundingClientRect().toJSON()`);
          expect(r.left >= 0 && r.right <= l && r.top >= 52 && r.bottom <= h, `la feuille ${bout}`).toBe(true);
          await g.touche('Escape');
          await image();
        }
      },
    );
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  /** parcours.ts ne relève que les huit premières tranches : ici, celles d'après aussi, à leur rang. */
  const TOUTES = `(() => {
    window.toutes = [];
    let [premieres, suite] = [Array(8).fill(-200), [-200, -200, -200]];
    const crete = (t) => Math.max(t.crete_g, t.crete_d);
    window.atelier.moteur.recevoir((lot) => {
      for (const m of lot) if (m.type === 'niveaux_suite') suite = m.tranches.map(crete);
      for (const m of lot) if (m.type === 'niveaux') window.toutes.push([...(premieres = m.tranches.map(crete)), ...suite]);
    });
  })()`;
  /** Dix relevés neufs : la tranche s'y entend, ou s'y tait. */
  async function entendre(p: Compo, tranche: number, oui: boolean): Promise<void> {
    await p.app.page('window.toutes.length = 0');
    const haut = `Math.max(...window.toutes.slice(-20).map((l) => l[${tranche}]))`;
    await p.attendre(
      `la tranche ${tranche} ${oui ? 's’entend' : 'se tait'}`,
      `window.toutes.length >= 20 && ${haut} ${oui ? `> ${SONNE}` : `< ${MUETTE}`}`,
    );
  }
  async function partir(nom: string): Promise<Compo> {
    const p = await ouvrirCompo(nom, PORTABLE, { projet: morceauCompo() });
    await p.app.page(TOUTES);
    return p;
  }
  const clic = (p: Compo, selecteur: string): Promise<unknown> =>
    p.app.page(`document.querySelector(${s(selecteur)}).click()`);
  const auMenu = async (p: Compo, n: number, entree: string): Promise<void> => {
    await p.app.page(
      `document.querySelector(${s(place(n, '.choisir'))}).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`,
    );
    await p.attendre('le menu', `document.querySelector('${MENU}') !== null`);
    await p.app.page(
      `[...document.querySelectorAll('${MENU} .entree')].find((b) => b.innerText.includes(${s(entree)})).click()`,
    );
  };

  it('couper et écouter seule s’entendent, sur une piste de plus comme sur les autres', async () => {
    const p = await partir('compo-pistes-couper');
    await p.lire();
    for (const t of [BASSE, ACIDE]) await entendre(p, t, true);
    // Ce que montre sa place vient du moteur.
    await p.attendre(
      'le niveau de la place 6',
      `document.querySelector(${s(place(6, '.allume'))}).getBoundingClientRect().height > 0`,
    );
    await clic(p, place(6, '.couper'));
    await entendre(p, ACIDE, false);
    await entendre(p, BASSE, true);
    await p.annuler();
    await entendre(p, ACIDE, true);
    await clic(p, place(6, '.seule'));
    await entendre(p, BASSE, false);
    await entendre(p, ACIDE, true);
    await clic(p, dans(`.tete button[title=${s(T.toutRendreDit)}]`));
    for (const t of [BASSE, ACIDE]) await entendre(p, t, true);
    await p.photo('couper');
    await p.arreter();
    await p.sansReproche();
  });

  it('ajouter, dupliquer, retirer s’entendent, et leur annulation aussi', async () => {
    const p = await partir('compo-pistes-ajouter');
    await p.lire();
    await clic(p, place(7));
    await p.attendre('la feuille', `document.querySelector('${FEUILLE}') !== null`);
    await clic(p, `${FEUILLE} [data-sorte="basse"]`);
    await p.attendre('la septième piste', `document.querySelector(${s(place(7, '.choisir'))}) !== null`);
    // Elle arrive sans une note : « Idées » lui en donne.
    await entendre(p, 9, false);
    await p.toucher(COMPOSER.idees);
    await entendre(p, 9, true);
    await auMenu(p, 7, T.menu.dupliquer);
    await entendre(p, 10, true);
    await p.photo('huit');
    await auMenu(p, 7, T.menu.retirer);
    await entendre(p, 9, false);
    await entendre(p, 10, true);
    await p.annuler();
    await entendre(p, 9, true);
    await auMenu(p, 1, T.menu.aDroite);
    // Changée de place, une piste reste la même pour le moteur.
    await entendre(p, ACCORDS, true);
    const { projet } = await p.enregistrer('pistes');
    expect(projet.places).toEqual([1, 0, 2, MELODIE, BATTERIE, ACIDE, 9, 10]);
    await p.arreter();
    await p.sansReproche();
  });

  it('la scène de la boucle : une scène qui coupe une piste la fait taire', async () => {
    const p = await partir('compo-pistes-scene');
    // « Intro » coupe la Basse ; « Refrain » la joue.
    const choisir = async (nom: string): Promise<void> => {
      await clic(p, dans('.tete button[aria-haspopup=listbox]'));
      await p.attendre('les scènes', `document.querySelector('[role=option]') !== null`);
      await p.app.page(
        `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.includes(${s(nom)})).click()`,
      );
      await p.attendre(`« ${nom} »`, `document.querySelector(${s(dans(nomme(T.sceneDit(nom))))}) !== null`);
    };
    // À l'arrêt, tout de suite ; et la lecture part d'elle.
    await choisir('Refrain');
    await p.lire();
    await entendre(p, BASSE, true);
    await choisir('Intro');
    await entendre(p, BASSE, false);
    await p.attendre('la Basse éteinte', `document.querySelector(${s(place(2, 'b.eteinte'))}) !== null`);
    await p.arreter();
    await p.sansReproche();
  });
});
