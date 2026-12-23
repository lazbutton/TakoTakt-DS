// L'écran Batterie dans une vraie page, devant un faux moteur, manié par de vrais événements : poser un pas,
// peindre, régler une vélocité et une chance, changer de modèle, passer un son de la DS en couches, frapper un
// pad, le clavier, et la petite fenêtre. Ce que chaque geste écrit : unitaires/batterie-fut.test.ts ; l'écart
// avec Batterie.png : cadre.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { BATTERIE_TEXTES } from '../../src/interface/textes/batterie';
import { TEXTES_COMPOSANTS } from '../../src/interface/textes/composants';

const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `batterie-${process.pid}`);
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

const s = JSON.stringify;
async function ouvrir(largeur = 1440, hauteur = 900): Promise<void> {
  expect(await g.ouvrir('cadre-Batterie', largeur, hauteur)).toBe(false); // la fenêtre reste cachée
  await g.executer(POSEE);
}
const lire = <T>(code: string): Promise<T> => g.executer<T>(code);
/** Laisse la page se remettre à jour, et le magasin envoyer. */
const souffler = (): Promise<void> => lire('new Promise((ok) => setTimeout(ok, 80))');

const [COMMANDE, MAJ] = [4, 8];
async function touche(key: string, modifiers = 0): Promise<void> {
  const codes: Record<string, number> = { Enter: 13, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Delete: 46 };
  const commun = { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, modifiers };
  const windowsVirtualKeyCode = codes[key] ?? key.toUpperCase().charCodeAt(0);
  await g.commande('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...commun, windowsVirtualKeyCode });
  await g.commande('Input.dispatchKeyEvent', { type: 'keyUp', ...commun, windowsVirtualKeyCode });
  await souffler();
}
const annuler = (): Promise<void> => touche('z', COMMANDE);

const pas = (f: number, k: number): string => `[data-f="${f}"][data-k="${k}"]`;
const cliquer = async (selecteur: string): Promise<void> => {
  await g.cliquer(...(await g.milieu(selecteur)));
  await souffler();
};
/** Une frappe : allumée, vélocité, chance, roulement ; les valeurs absentes sont celles par défaut. */
const frappe = (f: number, k: number): Promise<(number | null)[]> =>
  lire(`(() => { const r = batterie.atelier.projet.pistes[4].futs[${f}].frappes[${k}].reglages;
    return ['actif', 'velocite', 'chance', 'roulement'].map((c) => r['frappe.' + c] ?? null); })()`);
const allume = async (f: number, k: number): Promise<boolean> => (await frappe(f, k))[0] === 1;
const reglageDuFut = (f: number, id: string): Promise<number | null> =>
  lire(`batterie.atelier.projet.pistes[4].futs[${f}].reglages[${s(id)}] ?? null`);
/** La batterie, réglages triés : annuler les rend égaux, pas toujours dans le même ordre. */
const batterieEcrite = (): Promise<string> =>
  lire(`JSON.stringify(batterie.atelier.projet.pistes[4].futs.map((x) =>
    [x.reglages, ...x.frappes.map((p) => p.reglages)].map((v) => Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))))`);
const oublier = (): Promise<void> => lire('void batterie.pont.lots.splice(0)');
const envoyes = (): Promise<{ type: string; fut?: number }[]> => lire('batterie.pont.lots.flatMap((l) => l.lot)');
const titre = (): Promise<string> =>
  lire(`document.querySelector('[role="radiogroup"][aria-label^="Modèle"]').getAttribute('aria-label')`);

/** Fait un geste, dit ce qu'il a changé, et vérifie qu'un seul ⌘Z le défait. */
async function etAnnuler(faire: () => Promise<void>, verifier: () => Promise<void>): Promise<void> {
  const avant = await batterieEcrite();
  await faire();
  await souffler();
  expect(await batterieEcrite()).not.toBe(avant);
  await verifier();
  await annuler();
  expect(await batterieEcrite()).toBe(avant);
}

describe('les pas', () => {
  beforeAll(() => ouvrir());

  it('un clic pose un pas, un autre l’ôte', async () => {
    expect(await allume(1, 1)).toBe(false);
    await etAnnuler(
      () => cliquer(pas(1, 1)),
      async () => expect(await allume(1, 1)).toBe(true),
    );
    expect(await allume(0, 4)).toBe(true);
    await etAnnuler(
      () => cliquer(pas(0, 4)),
      async () => expect(await allume(0, 4)).toBe(false),
    );
  });

  it('glisser de côté peint la rangée d’un seul geste', async () => {
    const points = await Promise.all([1, 2, 3].map((k) => g.milieu(pas(5, k))));
    await etAnnuler(
      () => g.glisser(points),
      async () => {
        for (const k of [1, 2, 3]) expect(await allume(5, k)).toBe(true);
      },
    );
  });

  it('glisser vers le bas baisse la vélocité', async () => {
    const [x, y] = await g.milieu(pas(0, 0));
    await etAnnuler(
      () =>
        g.glisser([
          [x, y],
          [x, y + 10],
          [x, y + 30],
        ]),
      async () => expect(await frappe(0, 0)).toEqual([1, 100 - 45, null, null]),
    );
  });

  it('le clic droit règle la chance et le roulement', async () => {
    const [x, y] = await g.milieu(pas(1, 4));
    const droit = async (rang: number): Promise<void> => {
      for (const type of ['mousePressed', 'mouseReleased'])
        await g.commande('Input.dispatchMouseEvent', { type, x, y, button: 'right', clickCount: 1 });
      await souffler();
      await cliquer(`[role="listbox"] [role="option"]:nth-child(${rang + 1})`);
    };
    await etAnnuler(
      () => droit(2),
      async () => expect((await frappe(1, 4))[2]).toBe(50),
    );
    await etAnnuler(
      () => droit(6),
      async () => expect((await frappe(1, 4))[3]).toBe(3),
    );
  });

  it('au clavier : les flèches, Entrée, moins, Suppr', async () => {
    await cliquer(pas(5, 8));
    await annuler(); // le clic a posé le pas ; on garde le focus sur sa case
    await lire(`document.querySelector(${s(pas(5, 8))}).focus()`);
    await touche('ArrowRight');
    await touche('ArrowDown');
    expect(await lire(`document.activeElement.getAttribute('aria-label')`)).toContain('Perc, pas 10');
    await etAnnuler(
      () => touche('Enter'),
      async () => expect(await allume(6, 9)).toBe(true),
    );
    await touche('Enter');
    await etAnnuler(
      () => touche('-'),
      async () => expect((await frappe(6, 9))[1]).toBe(92),
    );
    await etAnnuler(
      () => touche('ArrowUp', MAJ),
      async () => expect((await frappe(6, 9))[1]).toBe(101),
    );
    await etAnnuler(
      () => touche('Delete'),
      async () => expect(await allume(6, 9)).toBe(false),
    );
  });
});

describe('les modèles', () => {
  beforeEach(() => ouvrir());
  const choisir = (nom: string): Promise<void> =>
    lire(
      `[...document.querySelectorAll('[role="radio"]')].find((b) => b.textContent.trim() === ${s(nom)}).click()`,
    ).then(souffler);

  it('choisir un modèle pose son son, et l’envoie ; un seul ⌘Z', async () => {
    await oublier();
    await etAnnuler(
      () => choisir('Tonnerre'),
      async () => {
        expect(await reglageDuFut(0, 'fut.modele')).toBe(4);
        expect((await envoyes()).some((m) => m.type.startsWith('reglage'))).toBe(true);
      },
    );
  });

  it('tourner une couche d’un son de la DS tel quel le passe en couches', async () => {
    await cliquer(`button[aria-label^="Caisse, "]`);
    expect(await titre()).toBe(BATTERIE_TEXTES.modeles('Caisse'));
    expect(await reglageDuFut(1, 'fut.couches')).toBe(null);
    expect(await lire(`document.querySelector('[data-reglage="fut.ds_accord"]') !== null`)).toBe(true);
    await lire(`document.querySelector('[data-reglage="fut_claque.niveau"] [tabindex]').focus()`);
    await etAnnuler(
      () => touche('ArrowUp'),
      async () => {
        expect(await reglageDuFut(1, 'fut.couches')).toBe(1);
        expect(await reglageDuFut(1, 'fut_claque.niveau')).not.toBe(null);
      },
    );
  });

  it('« Couches » et « Tel quel » passent d’un son à l’autre', async () => {
    await cliquer(`button[aria-label^="Caisse, "]`);
    await choisir(BATTERIE_TEXTES.sortes.noms[1]);
    expect(await reglageDuFut(1, 'fut.couches')).toBe(1);
    await choisir(BATTERIE_TEXTES.sortes.noms[0]);
    // La valeur par défaut ne s'écrit pas.
    expect(await reglageDuFut(1, 'fut.couches')).toBe(null);
    expect(await lire(`document.querySelector('[data-reglage="fut.ds_accord"]') !== null`)).toBe(true);
  });
});

describe('la couleur d’un son de la DS tel quel', () => {
  beforeEach(async () => {
    await ouvrir();
    await cliquer(`button[aria-label^="Caisse, "]`);
  });
  const TIMBRE = ['saturation', 'ecrase', 'graves', 'aigus'];
  const module = 'section[aria-label="Couleur"]';
  const voyant = `button[aria-label="${TEXTES_COMPOSANTS.module.allumer('Couleur')}"]`;
  const grises = (): Promise<string[]> =>
    lire(`[...document.querySelectorAll('${module} .plaque.sansEffet')]
      .map((e) => e.closest('[data-reglage]').dataset.reglage.replace('fut_couleur.', ''))`);
  const allumee = (): Promise<string | null> =>
    lire(`document.querySelector('${voyant}').getAttribute('aria-pressed')`);
  const prendre = (c: string): Promise<void> =>
    lire(`document.querySelector('[data-reglage="fut_couleur.${c}"] [tabindex]').focus()`);
  const poser = async (id: string, v: number): Promise<void> => {
    await lire(`batterie.atelier.regler({ tranche: 4, rang: 1, id: ${s(id)} }, ${v})`);
    await souffler();
  };

  it('seuls le pano et les envois s’entendent, la bulle le dit ; le voyant la donne, et la reprend', async () => {
    expect((await grises()).sort()).toEqual([...TIMBRE, 'volume'].sort());
    expect(await allumee()).toBe('false');
    expect(await lire(`document.querySelector('[data-reglage="fut_couleur.volume"] .plaque').title`)).toBe(
      BATTERIE_TEXTES.muette.telQuel,
    );
    await g.photographier(join(DOSSIER, 'tel-quel.png'));
    await etAnnuler(
      () => cliquer(voyant),
      async () => {
        expect(await reglageDuFut(1, 'fut.ds_couleur')).toBe(1);
        expect(await grises()).toEqual([]);
        expect(await allumee()).toBe('true');
      },
    );
    await cliquer(voyant);
    await cliquer(voyant);
    expect(await reglageDuFut(1, 'fut.ds_couleur')).toBe(null);
  });

  it('tourner une cellule grise la fait entendre, en une annulation', async () => {
    await prendre('graves');
    await etAnnuler(
      () => touche('ArrowUp'),
      async () => {
        expect(await reglageDuFut(1, 'fut.ds_couleur')).toBe(1);
        expect(await reglageDuFut(1, 'fut_couleur.graves')).toBeGreaterThan(0);
        expect(await grises()).toEqual([]);
      },
    );
  });

  it('un kit mis à niveau : le volume vaut, le reste est gris', async () => {
    await poser('fut.ds_couleur', 1);
    await poser('fut_couleur.actif', 0);
    expect((await grises()).sort()).toEqual([...TIMBRE].sort());
    expect(await allumee()).toBe('false');
    expect(await lire(`document.querySelector('[data-reglage="fut_couleur.graves"] .plaque').title`)).toBe(
      BATTERIE_TEXTES.muette.eteinte,
    );
  });

  it('en couches, toute la couleur s’entend', async () => {
    await poser('fut.couches', 1);
    expect(await grises()).toEqual([]);
  });
});

describe('le jeu d’un fût', () => {
  beforeEach(() => ouvrir());

  it('le voyant d’une rangée coupe le fût', async () => {
    const voyant = `button[aria-label="${BATTERIE_TEXTES.grille.couper('Charley')}"]`;
    await etAnnuler(
      () => cliquer(voyant),
      async () => expect(await reglageDuFut(2, 'fut_jeu.muet')).toBe(1),
    );
  });

  it('la seconde page de la Couleur : les scènes qui jouent le fût', async () => {
    await cliquer(`button[aria-label="${BATTERIE_TEXTES.pages('Couleur')}"]`);
    expect(await lire(`document.querySelector('[data-reglage="fut.groupe"]') !== null`)).toBe(true);
    const dans = (): Promise<number> => lire(`batterie.atelier.valeur({ tranche: 255, rang: 1, id: 'scene.fut1' })`);
    expect(await dans()).toBe(1);
    await cliquer(`button[aria-label="${BATTERIE_TEXTES.jeu.joueDans('Kick', BATTERIE_TEXTES.jeu.scene(2))}"]`);
    expect(await dans()).toBe(0);
    await annuler();
    expect(await dans()).toBe(1);
  });
});

describe('les pads', () => {
  beforeEach(() => ouvrir());

  it('frapper un pad l’envoie et montre son fût', async () => {
    await oublier();
    await cliquer('.pads button:nth-child(3)');
    expect(await envoyes()).toContainEqual(expect.objectContaining({ type: 'frappe', fut: 2 }));
    expect(await titre()).toBe(BATTERIE_TEXTES.modeles('Charley'));
  });

  it('le nom d’un fût le choisit, et le fait entendre à l’arrêt', async () => {
    await lire(`batterie.pont.dire([{ type: 'position', lecture: 0, mesure: 0, temps: 0, pas: 0, pas_morceau: 0,
      accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }])`);
    await souffler();
    await oublier();
    await cliquer(`button[aria-label^="Clap, "]`);
    expect(await envoyes()).toContainEqual(expect.objectContaining({ type: 'frappe', fut: 4 }));
    expect(await titre()).toBe(BATTERIE_TEXTES.modeles('Clap'));
  });

  it('du côté DS, trois pads sonnent ; du côté Atelier, les huit', async () => {
    const grises = (): Promise<number> => lire(`document.querySelectorAll('.pads button:disabled').length`);
    const passer = async (cote: 0 | 1): Promise<void> => {
      await lire(`batterie.atelier.regler({ tranche: 4, rang: 0, id: 'piste.cote' }, ${cote}, 99)`);
      await souffler();
    };
    await passer(0);
    expect(await grises()).toBe(5);
    await passer(1);
    expect(await grises()).toBe(0);
    await oublier();
    await cliquer('.pads button:nth-child(6)');
    expect(await envoyes()).toContainEqual(expect.objectContaining({ type: 'frappe', fut: 5 }));
  });
});

describe('une petite fenêtre', () => {
  it.each([
    [1180, 760],
    [1440, 760],
  ])('%i × %i : rien ne sort ni ne se recouvre', async (largeur, hauteur) => {
    await ouvrir(largeur, hauteur);
    const sorties = await lire<string[]>(`(() => {
      const ecran = document.querySelector('[role="region"][aria-label="Batterie"]').getBoundingClientRect();
      const hors = (e) => { const r = e.getBoundingClientRect();
        return r.width < 1 || r.height < 1 || r.right > ecran.right + 0.5 || r.bottom > ecran.bottom + 0.5 || r.left < ecran.left - 0.5; };
      const sorties = [...document.querySelectorAll('[data-reglage], [data-k], [role="radiogroup"][aria-label^="Modèle"] [role="radio"]')]
        .filter(hors).map((e) => e.dataset.reglage ?? e.getAttribute('aria-label') ?? e.textContent.trim());
      for (const m of document.querySelectorAll('section[aria-label]')) {
        const bas = m.getBoundingClientRect().bottom;
        for (const c of m.querySelectorAll('[data-reglage]'))
          if (c.getBoundingClientRect().bottom > bas + 0.5) sorties.push('dans ' + m.getAttribute('aria-label') + ' : ' + c.dataset.reglage);
      }
      return sorties;
    })()`);
    expect(sorties).toEqual([]);
    expect(await lire('document.documentElement.scrollWidth')).toBeLessThanOrEqual(largeur);
  });
});
