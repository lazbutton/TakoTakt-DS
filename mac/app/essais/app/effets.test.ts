// L'écran Effets avec de vrais événements, fenêtre cachée, dans la scène d'Effets.png (galerie) : poser,
// remplacer, déplacer, retirer et couper un effet, chacun avec son annulation ; les 25 effets du registre ;
// et la plus petite fenêtre.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { MODULES } from '../../src/gen/registre';
import { EFFETS as T } from '../../src/interface/textes/effets';

const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `effets-${process.pid}`);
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

async function ouvrir(largeur = 1440, hauteur = 900): Promise<void> {
  // Une page neuve à chaque essai : la galerie ne recharge pas quand la vue ne change pas.
  await g.ouvrir('planche', largeur, hauteur);
  expect(await g.ouvrir('cadre-Effets', largeur, hauteur)).toBe(false);
  await g.executer(POSEE);
}

/** Deux images : l'écran a suivi le projet. */
const image = (): Promise<unknown> =>
  g.executer('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))');
/** Le titre du module de chaque emplacement, sans son rang ; null : vide. */
const chaine = (): Promise<(string | null)[]> =>
  g.executer(`[...document.querySelectorAll('[data-emplacement]')]
    .map((e) => e.querySelector('section')?.getAttribute('aria-label').replace(/^\\d · /, '') ?? null)`);
const attribut = (selecteur: string, nom: string): Promise<string | null> =>
  g.executer(`document.querySelector(${JSON.stringify(selecteur)})?.getAttribute('${nom}') ?? null`);
const texte = (selecteur: string): Promise<string | null> =>
  g.executer(`document.querySelector(${JSON.stringify(selecteur)})?.textContent?.trim() ?? null`);

async function cliquer(selecteur: string): Promise<void> {
  await g.cliquer(...(await g.milieu(selecteur)));
  await image();
}
async function annuler(): Promise<void> {
  await g.executer(`document.querySelector('[aria-label="Annuler"]').click()`);
  await image();
}
/** Choisit dans le menu ouvert. */
async function menu(nom: string): Promise<void> {
  await g.executer(`[...document.querySelectorAll('[role=listbox] [role=option]')]
    .find((o) => o.textContent.trim() === ${JSON.stringify(nom)}).click()`);
  await image();
}
async function touche(selecteur: string, nom: string): Promise<void> {
  await g.executer(`document.querySelector(${JSON.stringify(selecteur)}).focus()`);
  await g.touche(nom);
  await image();
}
/** Appuie sur le premier, lâche sur le second. */
async function glisser(de: string, vers: string): Promise<void> {
  const [x, y] = await g.milieu(de);
  const [u, v] = await g.milieu(vers);
  await g.glisser([
    [x, y],
    [(x + u) / 2, (y + v) / 2],
    [u, v],
  ]);
  await image();
}

const emplacement = (i: number): string => `[data-emplacement="${i}"]`;
const poignee = (i: number): string => `[data-poignee="${i}"]`;
const poser = (nom: string): string => `[aria-label="${T.poser(nom)}"]`;
const retirer = (nom: string): string => `[aria-label="${T.retirer(nom)}"]`;
const voyant = (i: number): string => `${emplacement(i)} .tete button[aria-pressed]`;

const DEPART = ['Saturation', 'Égaliseur', 'Chorus', 'Grains', 'Écho', 'Réverbe', 'Largeur', null];

describe('la chaîne', () => {
  beforeEach(() => ouvrir());

  it('la bibliothèque pose à la première place libre, puis dit que tout est pris', async () => {
    expect(await chaine()).toEqual(DEPART);
    await cliquer(poser('Phaser'));
    expect(await chaine()).toEqual([...DEPART.slice(0, 7), 'Phaser']);
    await cliquer(poser('Gel'));
    expect(await chaine()).toEqual([...DEPART.slice(0, 7), 'Phaser']);
    expect(await texte('.annonces')).toBe(T.plein);
    await annuler();
    expect(await chaine()).toEqual(DEPART);
  });

  it('un emplacement vide ouvre la liste, et on y choisit au clavier', async () => {
    await cliquer(`${emplacement(7)} button`);
    expect(await g.executer(`document.querySelectorAll('[role=option]').length`)).toBe(25);
    await g.touche('End');
    await g.touche('Enter');
    await image();
    expect((await chaine())[7]).toBe('Limiteur');
    await annuler();
    expect(await chaine()).toEqual(DEPART);
  });

  it('retirer : la croix, Suppr sur la poignée, le menu ; chacun s’annule', async () => {
    const sans = [...DEPART.slice(0, 2), null, ...DEPART.slice(3)];
    for (const geste of [
      () => cliquer(retirer('Chorus')),
      () => touche(poignee(2), 'Delete'),
      async () => {
        await cliquer(poignee(2));
        await menu(T.menu.retirer);
      },
    ]) {
      await geste();
      expect(await chaine()).toEqual(sans);
      await annuler();
      expect(await chaine()).toEqual(DEPART);
    }
  });

  it('couper : le voyant et le menu ; chacun s’annule', async () => {
    expect(await attribut(voyant(2), 'aria-pressed')).toBe('true');
    await cliquer(voyant(2));
    expect(await attribut(voyant(2), 'aria-pressed')).toBe('false');
    expect(await g.executer(`document.querySelector('${emplacement(2)} .effet').classList.contains('eteint')`)).toBe(
      true,
    );
    await annuler();
    expect(await attribut(voyant(2), 'aria-pressed')).toBe('true');
    await cliquer(poignee(2));
    await menu(T.menu.couper);
    expect(await attribut(voyant(2), 'aria-pressed')).toBe('false');
    await annuler();
    expect(await attribut(voyant(2), 'aria-pressed')).toBe('true');
  });

  it('glisser sur une place prise : ceux d’entre les deux glissent', async () => {
    await glisser(poignee(0), emplacement(2));
    expect(await chaine()).toEqual(['Égaliseur', 'Chorus', 'Saturation', ...DEPART.slice(3)]);
    await annuler();
    expect(await chaine()).toEqual(DEPART);
  });

  it('glisser sur la place vide : les autres ne bougent pas, et les fils suivent', async () => {
    await glisser(poignee(2), emplacement(7));
    expect(await chaine()).toEqual(['Saturation', 'Égaliseur', null, 'Grains', 'Écho', 'Réverbe', 'Largeur', 'Chorus']);
    // La bande citron du Chorus est toujours là.
    expect(await g.executer(`document.querySelectorAll('${emplacement(7)} .bande').length`)).toBe(1);
    await annuler();
    expect(await chaine()).toEqual(DEPART);
    expect(await g.executer(`document.querySelectorAll('${emplacement(2)} .bande').length`)).toBe(1);
  });

  it('les flèches de la poignée et le menu déplacent, et le focus suit', async () => {
    const echange = ['Égaliseur', 'Saturation', ...DEPART.slice(2)];
    await touche(poignee(0), 'ArrowRight');
    expect(await chaine()).toEqual(echange);
    expect(await g.executer(`document.activeElement.getAttribute('data-poignee')`)).toBe('1');
    await annuler();
    expect(await chaine()).toEqual(DEPART);
    // En bas : quatre places plus loin.
    await touche(poignee(0), 'ArrowDown');
    expect((await chaine())[4]).toBe('Saturation');
    await annuler();
    await cliquer(poignee(1));
    await menu(T.menu.avant);
    expect(await chaine()).toEqual(echange);
    await annuler();
    expect(await chaine()).toEqual(DEPART);
  });

  it('glisser vers la bibliothèque retire ; Échap laisse tout en place', async () => {
    await glisser(poignee(4), '[data-bibliotheque]');
    expect((await chaine())[4]).toBeNull();
    await annuler();
    expect(await chaine()).toEqual(DEPART);
    const [x, y] = await g.milieu(poignee(4));
    const [u, v] = await g.milieu(emplacement(0));
    const souris = (type: string, a: number, b: number, buttons: number): Promise<unknown> =>
      g.commande('Input.dispatchMouseEvent', { type, x: a, y: b, button: 'left', buttons, clickCount: 1 });
    await souris('mousePressed', x, y, 1);
    await souris('mouseMoved', u, v, 1);
    await g.touche('Escape');
    await souris('mouseReleased', u, v, 0);
    await image();
    expect(await chaine()).toEqual(DEPART);
  });

  it('un effet de la bibliothèque lâché sur un emplacement pris le remplace, et le dit', async () => {
    await glisser(poser('Gel'), emplacement(0));
    expect((await chaine())[0]).toBe('Gel');
    expect(await texte('.annonces')).toBe(T.remplace('Saturation', 'Gel'));
    await annuler();
    expect(await chaine()).toEqual(DEPART);
  });
});

/** Promène chaque case de la façade sur sa course, au clavier, et dit les textes qui débordent. */
const PROMENER = `(async () => {
  const image = () => new Promise((ok) => requestAnimationFrame(ok));
  const trop = new Set();
  const voir = async (e) => {
    await image();
    for (const t of e.querySelectorAll('.legende, .valeur')) {
      // Un texte peut mordre sur la marge de sa case, pas sur le texte de la suivante.
      const fin = t.getBoundingClientRect().left + t.scrollWidth;
      // La suivante commence par sa marge : il en reste au moins 2 points de blanc.
      const plaque = t.closest('.plaque');
      const limite = plaque.getBoundingClientRect().right + parseFloat(getComputedStyle(plaque).paddingLeft) - 2;
      if (fin > limite) trop.add(e.closest('.effet').getAttribute('aria-label') + ' : ' + t.innerText);
    }
  };
  const touche = (s, key) => s.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  for (const s of document.querySelectorAll('.effet .cellule [role="slider"]')) {
    const cellule = s.closest('.cellule');
    const depart = s.getAttribute('aria-valuenow');
    for (const bout of ['End', 'Home']) {
      touche(s, bout);
      await voir(cellule);
    }
    // Les choix, un à un : leurs noms n'ont pas la même longueur.
    for (let i = 0; i < 32 && s.getAttribute('aria-valuenow') !== s.getAttribute('aria-valuemax'); i++) {
      touche(s, 'ArrowUp');
      await voir(cellule);
    }
    if (depart !== null) await voir(cellule);
  }
  return [...trop];
})()`;

describe('les façades', () => {
  beforeEach(() => ouvrir());

  const valeur = (id: string): Promise<string | null> =>
    attribut(`[data-reglage="${id}"] [role="slider"]`, 'aria-valuenow');

  it('la case Bande de l’Égaliseur tourne ses quatre pages, au clic et aux flèches', async () => {
    const bande = `${emplacement(1)} .page button`;
    // La scène montre la bande 3.
    expect(await valeur('egaliseur.bande3_gain')).toBe('4');
    await cliquer(bande);
    expect(await valeur('egaliseur.bande4_gain')).toBe('6');
    await touche(bande, 'ArrowRight');
    expect(await valeur('egaliseur.bande1_gain')).toBe('-3');
    await touche(bande, 'ArrowLeft');
    expect(await valeur('egaliseur.bande4_gain')).toBe('6');
  });

  it('un point de la courbe se glisse, montre sa bande, et s’annule d’un coup', async () => {
    const point = `${emplacement(1)} [aria-label="${T.point('Égaliseur', 1)}"]`;
    const [x, y] = await g.milieu(point);
    await g.glisser([
      [x, y],
      [x, y - 10],
      [x, y - 20],
    ]);
    await image();
    expect(Number(await valeur('egaliseur.bande1_gain'))).toBeGreaterThan(-3);
    await annuler();
    expect(await valeur('egaliseur.bande1_gain')).toBe('-3');
  });

  it('le temps calé se quitte par le menu de la poignée, et la case change', async () => {
    expect(await valeur('echo.temps_pas')).toBe('6');
    await cliquer(poignee(4));
    await g.executer(`[...document.querySelectorAll('[role=option]')]
      .find((o) => o.textContent.includes(': ') ).click()`);
    await image();
    expect(await valeur('echo.temps')).toBe('250');
    await annuler();
    expect(await valeur('echo.temps_pas')).toBe('6');
  });

  it('les 25 effets s’affichent d’après le registre, huit cases chacun', async () => {
    const effets = MODULES.filter((m) => m.famille !== null)
      .toSorted((a, b) => (a.instances[0]?.code ?? 0) - (b.instances[0]?.code ?? 0))
      .map((m) => m.nom);
    expect(effets).toHaveLength(25);
    for (let i = 0; i < 7; i++) await touche(poignee(i), 'Delete');
    for (let lot = 0; lot < effets.length; lot += 8) {
      const noms = effets.slice(lot, lot + 8);
      for (const nom of noms) await cliquer(poser(nom));
      expect(await chaine()).toEqual(Array.from({ length: 8 }, (_, i) => noms[i] ?? null));
      const cases = await g.executer<number[]>(
        `[...document.querySelectorAll('.effet')].map((e) => e.querySelectorAll('.cellule, .page').length)`,
      );
      expect(cases).toEqual(noms.map(() => 8));
      // Chacun a son écran.
      const dessins = await g.executer<number[]>(
        `[...document.querySelectorAll('.effet .dessin svg')].map((s) => s.childElementCount)`,
      );
      expect(dessins).toHaveLength(noms.length);
      expect(Math.min(...dessins)).toBeGreaterThan(0);
      await g.photographier(join(DOSSIER, `effets-${lot / 8 + 1}.png`));
      // Chaque case à ses deux bouts et sur chacun de ses choix : son texte tient.
      expect(await g.executer(PROMENER)).toEqual([]);
      for (let i = 0; i < noms.length; i++) await touche(poignee(i), 'Delete');
    }
  });

  it('une piste de la console DS dit que ses effets se taisent', async () => {
    expect(await texte('.ds')).toBeNull();
    await g.executer(`[...document.querySelectorAll('.choisir')]
      .find((b) => b.textContent.includes('Basse')).click()`);
    await image();
    expect(await chaine()).toEqual(Array.from({ length: 8 }, () => null));
    expect(await texte('.ds')).toBe(T.coteDs);
  });
});

describe('une fenêtre de n’importe quelle taille', () => {
  it.each([
    [1180, 760],
    [1440, 760],
    [1920, 1100],
  ])('%i × %i : tout ce qu’on touche est dans la fenêtre, rien ne se recouvre', async (l, h) => {
    await ouvrir(l, h);
    await g.photographier(join(DOSSIER, `effets-${l}-${h}.png`), l, h);
    const dehors = await g.executer<string[]>(`[...document.querySelectorAll('.effets button, .effets [role=slider]')]
      // La croix ne se montre qu'au survol.
      .filter((e) => e.checkVisibility() && !e.classList.contains('retirer'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
        const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e.contains(vu) || vu?.contains(e));
      })
      .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
    expect(dehors).toEqual([]);
    // Ni une case ni un module ne débordent.
    const debordent = await g.executer<
      string[]
    >(`[...document.querySelectorAll('.effet .legende, .effet .valeur, .rayon')]
      .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
      .map((e) => (e.getAttribute('aria-label') ?? e.innerText).slice(0, 40))`);
    expect(debordent).toEqual([]);
    expect(await g.executer(PROMENER)).toEqual([]);
  });

  it('dans la plus petite, chaque dessin garde une hauteur lisible sous le titre', async () => {
    await ouvrir(1180, 760);
    // De haut en bas, ce que tracent les formes du dessin : la courbe, les barres, le nuage. L'Égaliseur de la scène
    // ne va qu'à ±4 dB sur 24.
    const hauteurs = await g.executer<Record<string, number>>(`Object.fromEntries(
      [...document.querySelectorAll('.effet')].map((e) => {
        const r = [...e.querySelectorAll('.dessin svg:not(:has([data-spectre])) :is(path, rect, circle)')]
          .map((x) => x.getBoundingClientRect()).filter((x) => x.width > 0 || x.height > 0);
        return [e.dataset.sorte, Math.round(Math.max(...r.map((x) => x.bottom)) - Math.min(...r.map((x) => x.top)))];
      }))`);
    expect(Object.keys(hauteurs)).toHaveLength(7);
    for (const [sorte, h] of Object.entries(hauteurs))
      expect(h, sorte).toBeGreaterThan(sorte === 'egaliseur' ? 30 : 36);
    // Et rien n'en sort.
    expect(await g.executer(`document.querySelector('.effet .dessin').clientHeight`)).toBeGreaterThanOrEqual(80);
  });
});
