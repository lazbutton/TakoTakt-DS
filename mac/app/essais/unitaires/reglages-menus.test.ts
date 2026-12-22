// Le gabarit des menus de macOS : chaque entrée, et ce que fait son « click ». Ce que la fenêtre fait
// de la commande : essais/app/menus.test.ts.
import type { MenuItemConstructorOptions } from 'electron';
import { describe, expect, it } from 'vitest';

import { COMMANDES, type CommandeMenu } from '../../src/interface/textes/menus';
import { gabaritDesMenus } from '../../src/principal/menus.gabarit';

const recues: CommandeMenu[] = [];
const gabarit = gabaritDesMenus({ nom: 'TakoTakt Atelier', developpement: false, faire: (c) => recues.push(c) });
const entrees = gabarit.flatMap((menu) => menu.submenu as MenuItemConstructorOptions[]);

describe('les menus', () => {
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

  it('chaque commande a son entrée, et son clic la dit à la fenêtre', () => {
    const commandes = Object.keys(COMMANDES) as CommandeMenu[];
    for (const c of commandes) {
      const entree = entrees.filter((e) => e.id === c);
      expect(entree, c).toHaveLength(1);
      expect(entree[0]?.label).toBe(COMMANDES[c].nom);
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
    const dev = gabaritDesMenus({ nom: 'x', developpement: true, faire: () => undefined });
    expect(JSON.stringify(dev)).toContain('toggleDevTools');
  });
});
