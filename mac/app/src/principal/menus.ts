// TakoTakt Atelier : le menu de macOS. Son gabarit est dans menus.gabarit.ts ; ici, il est posé. Celui
// d'Electron est en anglais, recharge la page et mène à des sites : il ne reste pas.
import { app, Menu } from 'electron';

import type { CommandeMenu, FenetreMontree } from '../interface/textes/menus';
import { gabaritDesMenus } from './menus.gabarit';
import { enDeveloppement } from './mode';

/** Pose le menu ; « faire » reçoit la commande de l'entrée choisie. « montree » : la fenêtre que montre la page. */
export function poserMenus(faire: (commande: CommandeMenu) => void, montree?: FenetreMontree): void {
  const o = { nom: app.name, developpement: enDeveloppement(), faire, ...(montree === undefined ? {} : { montree }) };
  Menu.setApplicationMenu(Menu.buildFromTemplate(gabaritDesMenus(o)));
}

/** Choisit une entrée comme d'un clic : un essai ne peut pas ouvrir le menu d'une fenêtre cachée. */
export function cliquerMenu(id: string): void {
  const entree = Menu.getApplicationMenu()?.getMenuItemById(id);
  if (!entree) throw new Error(`no ${id} entry in the menu`);
  entree.click();
}
