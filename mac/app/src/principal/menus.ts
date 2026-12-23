// TakoTakt Atelier : le menu de macOS. Son gabarit est dans menus.gabarit.ts ; ici, il est posé. Celui
// d'Electron est en anglais, recharge la page et mène à des sites : il ne reste pas.
import { app, Menu } from 'electron';

import type { CommandeMenu } from '../interface/textes/menus';
import type { InterfaceMontree } from '../pont/api';
import { gabaritDesMenus } from './menus.gabarit';
import { enDeveloppement } from './mode';

/** Pose le menu de l'interface montrée ; la page dit laquelle, et le redit quand elle en change. */
export function poserMenus(laquelle: InterfaceMontree, faire: (commande: CommandeMenu) => void): void {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate(
      gabaritDesMenus({ nom: app.name, developpement: enDeveloppement(), interface: laquelle, faire }),
    ),
  );
}

/** Choisit une entrée comme d'un clic : un essai ne peut pas ouvrir le menu d'une fenêtre cachée. */
export function cliquerMenu(id: string): void {
  const entree = Menu.getApplicationMenu()?.getMenuItemById(id);
  if (!entree) throw new Error(`pas d'entrée ${id} au menu`);
  entree.click();
}
