// Le Live de la fenêtre à deux modes (S110) : les scènes et le live. Dans la galerie, devant un faux moteur : aux
// quatre tailles, les deux zones à leur place, rien qui déborde ni qui se cache ; aucune piste comme huit, une scène
// comme huit ; une case, un geste, une annulation ; Tab ne laisse rien de tenu. Deux morceaux repris de Jouer se
// comparent à la planche grille/Jouer. Avec le vrai moteur, sur huit pistes : une scène lancée part à sa mesure et la
// suivante part seule, chaque piste se coupe d'un clic et se tait, une case change ce qui joue à la scène suivante,
// « Garder ici » écrit ce qui joue, un geste du live s'entend et se relâche.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { taille as miseEnPage, type Place } from '../../src/interface/modes/taille';
import { COMPO_LIVE as T } from '../../src/interface/textes/compo-live';
import { JOUER } from '../../src/interface/textes/jouer';
import { auMorceau, reglageDeScene, valeurDe, type Projet } from '../../src/modele';
import type { IdReglage } from '../../src/gen/registre';
import type { MessageDuMoteur } from '../../src/pont/api';
import type { MsgDeroule } from '../../src/gen/protocole';
import { MAQUETTES } from '../captures/comparer';
import { HORS_D_ATTEINTE, morceauCompo, ouvrirCompo, PORTABLE, type Compo } from './compo';
import { auMorceauDe, BASSE, BATTERIE, MUETTE, projetFait, s, SONNE, toutFermer } from './parcours';

const ACIDE = 8;
const TAILLES = [
  [1180, 760],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
] as const;
const SCENES = 'section[data-zone="scenes"]';
const LIVE = 'section[data-zone="live"]';
/** L'écart avec la planche, relevé sans juger. */
const RELEVE = join(import.meta.dirname, '..', '..', '..', 'build', 'ecarts-live.txt');
const CAS = `${SCENES} [data-case]`;

/** Le morceau des planches avec ses deux pistes de plus : la Basse et la Mélodie doublées (tranches 9 et 10). */
const huitPistes = (): Projet =>
  projetFait(morceauCompo(), [
    { op: 'dupliquer_piste', tranche: BASSE },
    { op: 'dupliquer_piste', tranche: 3 },
  ]);

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `compo-live-${process.pid}`);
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
  const compte = (selecteur: string): Promise<number> => lire(`document.querySelectorAll(${s(selecteur)}).length`);
  const A = 'window.compo.atelier';
  const projet = (): Promise<unknown> => lire(`${A}.projet`);
  const valeur = (id: IdReglage, rang = 0): Promise<number> =>
    lire(`${A}.valeur(${JSON.stringify(auMorceau(id, rang))})`);
  const boite = (selecteur: string): Promise<Place> =>
    lire(`((r) => ({ x: r.x, y: r.y, largeur: r.width, hauteur: r.height }))(
      document.querySelector(${s(selecteur)}).getBoundingClientRect())`);
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  const envoyes = (type: string): Promise<Record<string, unknown>[]> =>
    lire(`window.compo.pont.envoyes.filter((m) => m.type === ${s(type)})`);
  const dire = async (lot: MessageDuMoteur[]): Promise<void> => {
    await lire(`void window.compo.pont.dire(${JSON.stringify(lot)})`);
    await image();
  };

  /** La lecture du morceau passe dans la troisième scène, « Refrain », à sa troisième mesure ; le Pont suit. */
  const auRefrain = (demandee = 0): MessageDuMoteur[] => [
    {
      type: 'position',
      lecture: 1,
      mesure: 2,
      temps: 0,
      pas: 1,
      pas_morceau: 33,
      accord: 0,
      scene: 2,
      scene_suivante: 255,
      mesure_scene: 2,
      tempo: 124,
    },
    {
      type: 'deroule',
      lecture: 1,
      fini: 0,
      scene: 2,
      mesure: 2,
      mesures: 16,
      pas_scene: 48,
      suivante: 3,
      demandee,
      reste: demandee === 1 ? 1 : 14,
    },
    { type: 'jouent', pistes: [1, 1, 1, 1, 1], futs: [1, 1, 1, 1, 1, 1, 1, 1] },
    { type: 'jouent_suite', premiere: 8, pistes: [1, 1, 1] },
  ];

  async function ouvrir(taille: readonly [number, number] = PORTABLE): Promise<void> {
    // Une page neuve à chaque essai : la galerie ne recharge pas quand la vue ne change pas.
    await g.ouvrir('planche', taille[0], taille[1]);
    expect(await g.ouvrir('compo-Socle', taille[0], taille[1])).toBe(false);
    await lire(POSEE);
    await g.commande('Emulation.setFocusEmulationEnabled', { enabled: true });
    await lire('void window.compo.modes.aller("live")');
    await image();
  }
  /** Le nombre de pistes voulu, sans passer par l'écran. */
  const compterLesPistes = async (n: number): Promise<void> => {
    await lire(`(() => {
      const a = ${A};
      while (a.places.length > ${n}) a.faire({ op: 'retirer_piste', tranche: a.places.at(-1) });
      while (a.places.length < ${n}) a.faire({ op: 'ajouter_piste', sorte: a.placeDe(${BATTERIE}) === null ? 'batterie' : 'melodie', nom: 'Contrechant ' + a.places.length });
    })()`);
    await image();
  };
  const compterLesScenes = async (n: number): Promise<void> => {
    await lire(`(() => {
      const a = ${A};
      const nb = () => a.valeur(${JSON.stringify(auMorceau('morceau.nb_scenes'))});
      while (nb() > ${n}) a.faire({ op: 'retirer_scene', rang: nb() - 1 });
      while (nb() < ${n}) a.faire({ op: 'inserer_scene', rang: nb(), scene: { ...a.projet.morceau.scenes[nb() - 1], nom: 'Coda ' + nb() } });
    })()`);
    await image();
  };
  /** Ce qu'une zone montre et qui en sort, en pixels : rien ne défile, rien ne doit dépasser. */
  const dehors = (zone: string): Promise<string[]> =>
    lire(`(() => {
      const z = document.querySelector(${s(zone)}).getBoundingClientRect();
      return [...document.querySelector(${s(zone)}).querySelectorAll('button, [role=slider], [role=radio], .titre, .scene, .barre')]
        .filter((e) => e.checkVisibility({ opacityProperty: true }))
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && (r.left < z.left - 0.5 || r.top < z.top - 0.5 || r.right > z.right + 0.5 || r.bottom > z.bottom + 0.5);
        }).map((e) => e.getAttribute('aria-label') ?? e.className);
    })()`);

  describe('la place', () => {
    for (const taille of TAILLES) {
      it(`${taille[0]} × ${taille[1]} : les deux zones à leur place, huit pistes et huit scènes, rien qui dépasse`, async () => {
        await ouvrir(taille);
        await compterLesPistes(8);
        await compterLesScenes(8);
        await dire(auRefrain());
        const t = miseEnPage(taille[0], taille[1]);
        expect(await boite(SCENES)).toEqual(t.zones.scenes);
        expect(await boite(LIVE)).toEqual(t.zones.live);
        expect(await compte(CAS)).toBe(64);
        expect(await dehors(SCENES)).toEqual([]);
        expect(await dehors(LIVE)).toEqual([]);
        expect(await lire(HORS_D_ATTEINTE)).toEqual([]);
        expect(await lire('document.documentElement.scrollHeight <= innerHeight')).toBe(true);
        // Les huit places ont la même largeur, et la matrice prend ce que la zone a.
        const [premiere, derniere] = [
          await boite(`${SCENES} [data-case="0-0"]`),
          await boite(`${SCENES} [data-case="7-7"]`),
        ];
        expect(premiere.largeur).toBeGreaterThanOrEqual(56);
        expect(premiere.hauteur).toBeGreaterThanOrEqual(40);
        expect(derniere.largeur).toBe(premiere.largeur);
        const garde = await boite(`${SCENES} .garde`);
        expect(t.zones.scenes.x + t.zones.scenes.largeur - (garde.x + garde.largeur)).toBeLessThan(32);
        await g.photographier(join(DOSSIER, `huit-${taille[0]}.png`), ...taille);
        // Le morceau des planches, six pistes et six scènes.
        await ouvrir(taille);
        await dire(auRefrain());
        await g.photographier(join(DOSSIER, `planches-${taille[0]}.png`), ...taille);
      });
    }
  });

  it('la durée du morceau se lit au-dessus des scènes, à chaque taille, et suit le tempo', async () => {
    const duree = `document.querySelector('${SCENES} .duree-du-morceau').innerText`;
    for (const taille of TAILLES) {
      await ouvrir(taille);
      // Six scènes, 72 mesures à 124.
      expect(await lire(duree)).toBe(T.duree('2 min 19'));
      const [ligne, compteur, premiere] = [
        await boite(`${SCENES} .duree-du-morceau`),
        await boite(`${SCENES} .compte`),
        await boite(`${SCENES} [data-case="0-0"]`),
      ];
      expect(ligne.y).toBeGreaterThanOrEqual(compteur.y + compteur.hauteur - 2);
      expect(ligne.y + ligne.hauteur).toBeLessThanOrEqual(premiere.y);
    }
    await lire(`void ${A}.regler(${JSON.stringify(auMorceau('morceau.tempo'))}, 90)`);
    await image();
    expect(await lire(duree)).toBe(T.duree('3 min 12'));
  });

  it('les repères des contrôleurs se posent sans rien cacher', async () => {
    await ouvrir();
    await lire(
      'void (window.compo.lieux.manettes = { ...window.compo.lieux.manettes, apc: true, minilab: true, reperes: true })',
    );
    await dire(auRefrain());
    // En capitales, comme les autres repères de la fenêtre.
    const etiquette = `document.querySelector('${SCENES} .matrice .etiquette')`;
    expect(await lire(`${etiquette}.innerText`)).toBe(JOUER.manettes.pads.toLocaleUpperCase('fr'));
    // Le cadre entoure les huit places, et les déborde d'autant à gauche qu'à droite.
    const [pads, cadre] = [await boite(`${SCENES} .pads`), await boite(`${SCENES} .matrice > .repere > .repere`)];
    expect([cadre.x, cadre.x + cadre.largeur]).toEqual([pads.x - 6, pads.x + pads.largeur + 6]);
    expect(await lire(HORS_D_ATTEINTE)).toEqual([]);
    await g.photographier(join(DOSSIER, 'reperes.png'));
  });

  describe('les longs noms', () => {
    const LONGS = ['Contrechant des grands soirs', 'Nappe qui monte et ne redescend pas'];
    /** Les têtes dont un morceau sort de sa colonne, ou passe sous la voisine ou sous « Les scènes ». */
    const deborde = (): Promise<string[]> =>
      lire(`(() => {
        const tetes = [...document.querySelectorAll('${SCENES} .tete')];
        const titre = document.querySelector('${SCENES} .tetes + div').getBoundingClientRect();
        return tetes.filter((t, i) => {
          const r = t.getBoundingClientRect();
          const limite = tetes[i + 1]?.getBoundingClientRect().left ?? titre.left;
          return r.right > limite + 0.5 || [...t.querySelectorAll('*')].some((e) => {
            const d = e.getBoundingClientRect();
            return d.width > 0 && (d.left < r.left - 0.5 || d.right > r.right + 0.5);
          });
        }).map((t) => t.getAttribute('aria-label'));
      })()`);

    for (const taille of TAILLES) {
      it(`${taille[0]} × ${taille[1]} : un long nom se coupe dans sa colonne, et se dit en entier`, async () => {
        await ouvrir(taille);
        await compterLesPistes(8);
        await lire(`(() => {
          const a = ${A};
          ${JSON.stringify(LONGS)}.forEach((nom, i) => a.faire({ op: 'nommer', cible: { quoi: 'piste', tranche: a.places[6 + i] }, nom }));
        })()`);
        await dire(auRefrain());
        expect(await deborde()).toEqual([]);
        const dits = await lire<string[]>(
          `[...document.querySelectorAll('${SCENES} .tete')].map((t) => t.getAttribute('aria-label'))`,
        );
        expect(dits.slice(6)).toEqual(LONGS.map((nom) => JOUER.matrice.choisir(nom)));
        await g.photographier(join(DOSSIER, `longs-${taille[0]}.png`), taille[0], taille[1]);
      });
    }
  });

  describe('les cas du bord', () => {
    it('de zéro à huit pistes, d’une à huit scènes : des cases pour ce qui existe, et la place des autres', async () => {
      await ouvrir();
      const scenes = `${SCENES} [data-scene]`;
      const x = async (): Promise<number> => (await boite(scenes)).x;
      const ou = await x();
      for (const [pistes, n] of [
        [0, 1],
        [0, 8],
        [1, 1],
        [8, 8],
      ] as const) {
        await compterLesPistes(pistes);
        await compterLesScenes(n);
        expect([await compte(CAS), await compte(scenes)]).toEqual([pistes * n, n]);
        expect(await compte(`${SCENES} .garde button`)).toBe(n);
        // Les scènes ne bougent pas quand une piste vient ou s'en va.
        expect(await x()).toBe(ou);
        expect(await dehors(SCENES)).toEqual([]);
      }
      await compterLesPistes(0);
      expect(await lire(`document.querySelector('${SCENES}').innerText.includes(${s(T.aucunePiste)})`)).toBe(true);
      await g.photographier(join(DOSSIER, 'aucune-piste.png'));
    });

    it('une scène où rien ne joue : toutes ses cases éteintes, on la lance comme une autre', async () => {
      await ouvrir();
      await lire(`(() => {
        const a = ${A};
        for (const adresse of ${JSON.stringify([0, 1, 2, 3, BATTERIE, ACIDE].map((t) => auMorceau(reglageDeScene(t) as IdReglage, 3)))})
          a.regler(adresse, 0);
      })()`);
      await dire(auRefrain());
      const allumees = `${SCENES} [data-case^="3-"][aria-pressed="true"]`;
      expect(await compte(allumees)).toBe(0);
      await cliquer(`${SCENES} [data-scene="3"] .lancer`);
      expect((await envoyes('scene')).at(-1)).toEqual({ type: 'scene', scene: 3 });
    });
  });

  describe('les gestes', () => {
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

    it('une case bascule la piste dans la scène, sur une piste de plus comme sur les autres', async () => {
      await ouvrir();
      for (const [place, tranche] of [
        [0, 0],
        [4, BATTERIE],
        [5, ACIDE],
      ] as const) {
        const id = reglageDeScene(tranche) as IdReglage;
        const avant = await valeur(id, 1);
        await geste(
          () => cliquer(`${SCENES} [data-case="1-${place}"]`),
          async () => expect(await valeur(id, 1)).toBe(1 - avant),
        );
      }
    });

    it('« Garder ici » prend ce qui joue, pas ce qu’on entend : un retour écouté seul n’éteint rien', async () => {
      await ouvrir();
      await dire(auRefrain());
      await lire(`void ${A}.regler({ tranche: 5, rang: 0, id: 'tranche.solo' }, 1)`);
      await image();
      expect(await lire(`${A}.entendues.every((x) => !x)`)).toBe(true);
      const cases = `[...document.querySelectorAll('${SCENES} [data-case^="0-"]')].map((b) => b.getAttribute('aria-pressed'))`;
      await geste(
        () => cliquer(`${SCENES} .garde button[aria-label=${s(T.garder.ici(1, 'Intro'))}]`),
        async () => expect(await lire(cases)).toEqual(['true', 'true', 'true', 'true', 'true', 'true']),
      );
    });

    it('« lire » lit les scènes à la suite ; à l’arrêt, rien ne se garde', async () => {
      await ouvrir();
      await dire([
        {
          type: 'position',
          lecture: 0,
          mesure: 0,
          temps: 0,
          pas: 0,
          pas_morceau: 0,
          accord: 0,
          scene: 0,
          scene_suivante: 255,
          mesure_scene: 0,
          tempo: 124,
        },
      ]);
      const boutons = `[...document.querySelectorAll('${SCENES} .garde button')]`;
      expect(await lire(`${boutons}.every((b) => b.disabled)`)).toBe(true);
      await lire(`void ${A}.basculerLecture()`);
      expect((await envoyes('lire_deroule')).length).toBe(1);
      await dire(auRefrain());
      expect(await lire(`${boutons}.every((b) => !b.disabled)`)).toBe(true);
    });

    it('les scènes s’ajoutent, se nomment et se déplacent, chacune d’une annulation', async () => {
      await ouvrir();
      const noms = (): Promise<string[]> =>
        lire(`[...document.querySelectorAll('${SCENES} [data-scene] .nom')].map((n) => n.innerText)`);
      await geste(
        () => cliquer(`${SCENES} button[aria-label=${s(JOUER.scenes.ajouter)}]`),
        async () => expect((await noms()).length).toBe(7),
      );
      await geste(
        async () => {
          await lire(`void document.querySelector('${SCENES} [data-scene="1"]').dispatchEvent(
            new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`);
          await image();
          await lire(`[...document.querySelectorAll('[role=option]')]
            .find((o) => o.innerText === ${s(JOUER.scenes.actions.avancer)}).click()`);
          await image();
        },
        async () => expect((await noms()).slice(0, 2)).toEqual(['Couplet', 'Intro']),
      );
    });

    it('Tab : un pad tenu se lâche, et la bande reste la même', async () => {
      await ouvrir();
      await dire(auRefrain());
      const bande = await boite('section[data-zone="pistes"]');
      await lire(`void document.querySelector('${LIVE} [data-effet=break]').focus()`);
      await g.commande('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: 'Enter',
        code: 'Enter',
        windowsVirtualKeyCode: 13,
        text: '\r',
      });
      await image();
      const doses = async (): Promise<number> => (await envoyes('live_dose')).at(-1)?.['dose'] as number;
      expect(await doses()).toBeGreaterThan(0);
      await g.touche('Tab');
      await image();
      expect(await existe(LIVE)).toBe(false);
      expect(await doses()).toBe(0);
      expect(await boite('section[data-zone="pistes"]')).toEqual(bande);
      await g.touche('Tab');
      await image();
      expect(await existe(`${LIVE} [data-effet=break][aria-pressed=true]`)).toBe(false);
    });
  });

  // --- La planche -------------------------------------------------------------------------------------------------

  /** La part de pixels qui diffèrent entre un morceau de la capture et un morceau de même taille de la planche. */
  function ecart(capture: PNG, planche: PNG, ici: Place, la: Place): number {
    const decoupe = (image: PNG, z: Place): PNG => {
      const part = new PNG({ width: z.largeur, height: z.hauteur });
      PNG.bitblt(image, part, z.x, z.y, z.largeur, z.hauteur, 0, 0);
      return part;
    };
    const [a, b] = [decoupe(capture, ici), decoupe(planche, la)];
    return (
      pixelmatch(a.data, b.data, undefined, ici.largeur, ici.hauteur, { threshold: 0.1 }) / (ici.largeur * ici.hauteur)
    );
  }

  it('repris de Jouer : la tête de la scène en cours et les scènes au repos, face à la planche grille/Jouer', async () => {
    // Les planches ne jugent plus (mac/PLAN-SIMPLE.md) : elle est en français, l'écran en anglais. L'écart se relève,
    // avec un « ! » devant ce qui passe l'ancienne tolérance, comme dans compo-vues.
    const releve: string[] = [];
    const noter = (nom: string, part: number, permis: number): void => {
      expect(Number.isFinite(part), nom).toBe(true);
      const pc = (part * 100).toFixed(2).replace('.', ',');
      releve.push(
        `${part >= permis ? '! ' : ''}grille/Jouer, ${nom} : ${pc} % (permis ${String(permis * 100).replace('.', ',')})`,
      );
    };
    await ouvrir();
    await dire(auRefrain());
    const photo = join(DOSSIER, 'planche.png');
    await g.photographier(photo);
    const [capture, planche] = [
      PNG.sync.read(readFileSync(photo)),
      PNG.sync.read(readFileSync(join(MAQUETTES, 'grille', 'Jouer.png'))),
    ];
    // La carte est plus large ici (316 contre 264) : ne se comparent que son titre, son nom et sa mesure, calés à
    // gauche. La planche la pose à (1160, 66).
    const zone = (await boite(LIVE)) as Place;
    const tete = (x: number, y: number): Place => ({ x, y, largeur: 180, hauteur: 88 });
    noter('la tête', ecart(capture, planche, tete(zone.x, zone.y), tete(1160, 66)), 0.01);
    // Une scène est ici plus haute (la zone laisse 61 au lieu de 40) : son début, centré en hauteur, est le même. Les
    // planches posent l'Intro à (904, 140) et la Fin à (904, 380).
    for (const [rang, y] of [
      [0, 140],
      [5, 380],
    ] as const) {
      const scene = await boite(`${SCENES} [data-scene="${rang}"]`);
      const debut = (x: number, haut: number): Place => ({ x, y: haut, largeur: 120, hauteur: 24 });
      const ici = debut(Math.round(scene.x), Math.round(scene.y + (scene.hauteur - 24) / 2));
      noter(`scène ${rang + 1}`, ecart(capture, planche, ici, debut(904, y + 8)), 0.02);
    }
    writeFileSync(RELEVE, `${releve.join('\n')}\n`);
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
  /** La tranche s'entend sur les derniers relevés, ou s'y tait ; « combien » couvre au moins une mesure. */
  async function entendre(p: Compo, tranche: number, oui: boolean, combien = 90): Promise<void> {
    await p.app.page('window.toutes.length = 0');
    const haut = `Math.max(...window.toutes.slice(-${combien}).map((l) => l[${tranche}]))`;
    await p.attendre(
      `la tranche ${tranche} ${oui ? 's’entend' : 'se tait'}`,
      `window.toutes.length >= ${combien} && ${haut} ${oui ? `> ${SONNE}` : `< ${MUETTE}`}`,
    );
  }
  const TRANCHES = [0, 1, 2, 3, BATTERIE, ACIDE, 9, 10];
  const FUTS = [0, 1, 2, 3, 4, 5, 6, 7];
  /** Huit pistes au tempo 240 (une mesure fait une seconde), les scènes de deux mesures, toutes les cases allumées. */
  const morceau = (autres: Parameters<typeof projetFait>[1] = []): Projet =>
    projetFait(huitPistes(), [
      auMorceauDe('morceau.tempo', 240),
      auMorceauDe('morceau.depart', 0),
      ...[0, 1, 2, 3, 4, 5].map((k) => auMorceauDe('scene.cycle', 2, k)),
      ...[0, 1, 2, 3, 4, 5].flatMap((k) => [
        ...TRANCHES.map((t) => auMorceauDe(reglageDeScene(t) as IdReglage, 1, k)),
        ...FUTS.map((f) => auMorceauDe(`scene.fut${(f + 1) as 1}`, 1, k)),
      ]),
      ...autres,
    ]);
  async function partir(nom: string, projet: Projet): Promise<Compo> {
    const p = await ouvrirCompo(nom, PORTABLE, { projet });
    await p.app.page(TOUTES);
    await p.mode('live');
    await p.attendre('les scènes', `document.querySelector('${SCENES}') !== null`);
    return p;
  }
  const clic = (p: Compo, selecteur: string): Promise<unknown> =>
    p.app.page(`document.querySelector(${s(selecteur)}).click()`);
  const dernier = (champ: keyof MsgDeroule): string =>
    `window.recus.filter((m) => m.type === 'deroule').at(-1)?.${champ}`;
  const deroules = (p: Compo): Promise<MsgDeroule[]> => p.recus('deroule') as Promise<MsgDeroule[]>;

  it('une scène lancée part à sa mesure, la suivante part seule ; repasser en Compo ne lui fait pas renoncer', async () => {
    const p = await partir('compo-live-scenes', morceau([auMorceauDe('scene.cycle', 8, 0)]));
    await p.lire();
    await p.attendre('la première scène', `${dernier('scene')} === 0`);
    // Elle dure huit mesures ; le Refrain lancé en route part à la mesure qui suit, sans attendre leur fin.
    await p.toucher(JOUER.scenes.lancer(3, 'Refrain'));
    await p.attendre('elle attend', `${dernier('demandee')} === 1 && ${dernier('suivante')} === 2`);
    await p.attendre('le Refrain', `${dernier('scene')} === 2`);
    let tous = await deroules(p);
    const depart = tous.findIndex((d) => d.scene === 2);
    // À sa mesure : pas plus d'une mesure de la précédente, et la nouvelle part de son début, au pas près.
    expect(tous[depart - 1]?.mesure).toBe(tous.find((d) => d.demandee === 1)?.mesure);
    expect(tous[depart]?.mesure).toBe(0);
    expect(tous[depart]?.pas_scene ?? 99).toBeLessThan(2);
    // La suivante part seule, au bout de ses deux mesures.
    await p.attendre('le Pont', `${dernier('scene')} === 3`);
    tous = await deroules(p);
    const pont = tous.findIndex((d) => d.scene === 3);
    expect(tous[pont - 1]?.mesure).toBe(1);
    expect(tous[pont]?.mesure).toBe(0);
    expect(tous[pont]?.demandee).toBe(0);
    // Une scène attend : repasser en Compo ne défait pas ce qu'on a lancé, elle part à sa mesure, de son début.
    await p.toucher(JOUER.scenes.lancer(1, 'Intro'));
    await p.attendre('elle attend', `${dernier('demandee')} === 1 && ${dernier('suivante')} === 0`);
    await p.touche('Tab');
    await p.attendre('le Compo', `document.querySelector('.fenetre.modes').dataset.mode === 'compo'`);
    await p.attendre('l’Intro, lancée du Live', `${dernier('scene')} === 0 && ${dernier('demandee')} === 0`);
    tous = await deroules(p);
    const attente = tous.findLastIndex((d) => d.demandee === 1);
    const intro = tous.findIndex((d, i) => i > attente && d.scene === 0);
    expect(intro).toBeGreaterThan(attente);
    expect(tous[intro]?.mesure).toBe(0);
    expect(tous[intro]?.pas_scene ?? 99).toBeLessThan(2);
    await p.arreter();
    await p.sansReproche();
  });

  it('chacune des huit pistes se coupe d’un clic sur sa place et se tait, et s’annule', async () => {
    const p = await partir(
      'compo-live-couper',
      morceau([auMorceauDe('scene.cycle', 64, 0), auMorceauDe('morceau.tempo', 240)]),
    );
    await p.lire();
    const places = await p.app.page<number>(`document.querySelectorAll('${SCENES} [data-case^="0-"]').length`);
    expect(places).toBe(8);
    for (const [i, tranche] of TRANCHES.entries()) {
      await entendre(p, tranche, true);
      await clic(p, `section[data-zone="pistes"] [data-place="${i + 1}"] .choisir`);
      await entendre(p, tranche, false);
      // La case de la piste s'assombrit dans la scène qui joue ; le projet garde la scène.
      await p.annuler();
      await entendre(p, tranche, true);
    }
    await p.arreter();
    await p.sansReproche();
  });

  it('une case basculée change ce qui joue à la scène suivante', async () => {
    const p = await partir(
      'compo-live-case',
      morceau([auMorceauDe('scene.cycle', 4, 0), auMorceauDe('scene.cycle', 32, 1)]),
    );
    await p.lire();
    await p.attendre('la première scène', `${dernier('scene')} === 0`);
    // La colonne 5 est la sixième place : la piste de plus.
    await clic(p, `${SCENES} [data-case="1-5"]`);
    await entendre(p, ACIDE, true);
    await p.attendre('la deuxième scène', `${dernier('scene')} === 1`);
    await entendre(p, ACIDE, false);
    await entendre(p, BASSE, true);
    await p.annuler();
    await entendre(p, ACIDE, true);
    await p.arreter();
    await p.sansReproche();
  });

  it('« Garder ici » écrit dans la scène ce qui joue, les huit pistes et les fûts, d’un coup', async () => {
    const p = await partir(
      'compo-live-garder',
      morceau([auMorceauDe('scene.cycle', 64, 0), auMorceauDe('scene.fut1', 0, 0)]),
    );
    await p.lire();
    await p.attendre('la première scène', `${dernier('scene')} === 0`);
    await entendre(p, ACIDE, true);
    // La Basse, sa doublure et l'Acide coupées ; la batterie éteinte dans le Pont, que la garder rallumera.
    for (const place of [2, 6, 7]) await clic(p, `section[data-zone="pistes"] [data-place="${place}"] .choisir`);
    await clic(p, `${SCENES} [data-case="3-4"]`);
    await entendre(p, BASSE, false);
    const garde = `${SCENES} .garde button[aria-label=${s(T.garder.ici(4, 'Pont'))}]`;
    await p.attendre('de quoi garder', `!document.querySelector(${s(garde)}).disabled`);
    await clic(p, garde);
    await p.photo('garder');
    const { projet } = await p.enregistrer('garde');
    const vaut = (id: IdReglage): number => valeurDe(projet, auMorceau(id, 3));
    expect(projet.places).toEqual(TRANCHES);
    expect(TRANCHES.map((t) => vaut(reglageDeScene(t) as IdReglage))).toEqual([1, 0, 1, 1, 1, 0, 0, 1]);
    // La scène qui joue disait le kick coupé : la gardée le dit aussi, les autres fûts jouent.
    expect(FUTS.map((f) => vaut(`scene.fut${(f + 1) as 1}`))).toEqual([0, 1, 1, 1, 1, 1, 1, 1]);
    await p.annuler();
    const { projet: apres } = await p.enregistrer('rendu');
    expect(TRANCHES.map((t) => valeurDe(apres, auMorceau(reglageDeScene(t) as IdReglage, 3)))).toEqual([
      1, 1, 1, 1, 0, 1, 1, 1,
    ]);
    await p.arreter();
    await p.sansReproche();
  });

  it('un geste du live s’entend, et se relâche', async () => {
    const p = await partir('compo-live-geste', morceau([auMorceauDe('scene.cycle', 64, 0)]));
    await p.lire();
    await entendre(p, BASSE, true);
    const pad = `${LIVE} [data-effet=break]`;
    const tenir = (type: 'keydown' | 'keyup'): Promise<unknown> =>
      p.app.page(
        `document.querySelector(${s(pad)}).dispatchEvent(new KeyboardEvent(${s(type)}, { key: 'Enter', bubbles: true, cancelable: true }))`,
      );
    await tenir('keydown');
    // Break coupe le kick et la piste de la tranche 1.
    await entendre(p, BASSE, false);
    await tenir('keyup');
    await entendre(p, BASSE, true);
    await p.arreter();
    await p.sansReproche();
  });
});
