// Le gabarit des menus de macOS : chaque entrée, et ce que fait son « click ». Ce que la fenêtre fait
// de la commande : essais/app/menus.test.ts.
import type { MenuItemConstructorOptions } from 'electron';
import { describe, expect, it } from 'vitest';

import { COMMANDES, commandesDe, MENUS, type CommandeMenu } from '../../src/interface/textes/menus';
import { gabaritDesMenus } from '../../src/principal/menus.gabarit';

const recues: CommandeMenu[] = [];
const INTERFACES = ['ancienne', 'nouvelle'] as const;
const monter = (laquelle: (typeof INTERFACES)[number], developpement = false) =>
  gabaritDesMenus({ nom: 'TakoTakt Atelier', developpement, interface: laquelle, faire: (c) => recues.push(c) });
const entreesDe = (gabarit: MenuItemConstructorOptions[]) =>
  gabarit.flatMap((menu) => menu.submenu as MenuItemConstructorOptions[]);

describe.each(INTERFACES)('les menus de l’interface %s', (laquelle) => {
  const gabarit = monter(laquelle);
  const entrees = entreesDe(gabarit);

  it('sont ceux d’une app du Mac, dans cet ordre', () => {
    expect(gabarit.map((m) => m.label)).toEqual([
      'TakoTakt Atelier',
      'Fichier',
      'Édition',
      'Morceau',
      'Présentation',
      'Fenêtre',
    ]);
  });

  it('chaque commande a son entrée, et son clic la dit à la fenêtre ; celles de l’autre n’y sont pas', () => {
    const commandes = commandesDe(laquelle);
    expect(entrees.flatMap((e) => (e.id === undefined ? [] : [e.id])).toSorted()).toEqual(commandes.toSorted());
    for (const c of commandes) {
      const entree = entrees.filter((e) => e.id === c);
      expect(entree, c).toHaveLength(1);
      // « Changer d'interface » dit où il mène.
      const nom =
        c !== 'interface' ? COMMANDES[c].nom : MENUS[laquelle === 'nouvelle' ? 'versLAncienne' : 'versLaNouvelle'];
      expect(entree[0]?.label).toBe(nom);
      expect(entree[0]?.accelerator ?? null).toBe(COMMANDES[c].raccourci);
      recues.length = 0;
      (entree[0]?.click as () => void)();
      expect(recues).toEqual([c]);
    }
  });

  it('chaque raccourci ne sert qu’une fois', () => {
    const raccourcis = entrees.flatMap((e) => (e.accelerator === undefined ? [] : [String(e.accelerator)]));
    expect(new Set(raccourcis).size).toBe(raccourcis.length);
  });

  it('le reste est ce que macOS fait seul ; les outils, seulement en développement', () => {
    const roles = entrees.flatMap((e) => (e.role === undefined ? [] : [e.role]));
    expect(roles).toEqual([
      'hide',
      'hideOthers',
      'unhide',
      'quit',
      'close',
      'cut',
      'copy',
      'paste',
      'selectAll',
      'togglefullscreen',
      'minimize',
      'zoom',
    ]);
    // Toute entrée est une commande, un rôle ou un trait.
    for (const e of entrees) expect(e.id ?? e.role ?? e.type).toBeDefined();
    expect(JSON.stringify(monter(laquelle, true))).toContain('toggleDevTools');
  });
});

it('à elles deux, elles ont toutes les commandes', () => {
  const toutes = new Set(INTERFACES.flatMap((i) => commandesDe(i)));
  expect(toutes.size).toBe(Object.keys(COMMANDES).length);
});
