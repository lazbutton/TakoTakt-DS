// TakoTakt Atelier : le menu de macOS, réduit à ce que toute app a (S27 fera les vrais menus). Celui
// d'Electron est en anglais, recharge la page et mène à des sites : il ne reste pas.
import { app, Menu, type MenuItemConstructorOptions } from 'electron';

import { COQUE } from '../interface/textes/coque';

export function poserMenus(): void {
  const T = COQUE.menus;
  const trait: MenuItemConstructorOptions = { type: 'separator' };
  const fenetre: MenuItemConstructorOptions[] = [
    { role: 'minimize', label: T.placerDansLeDock },
    { role: 'zoom', label: T.reduireAgrandir },
    { role: 'togglefullscreen', label: T.pleinEcran },
  ];
  if (!app.isPackaged) fenetre.push(trait, { role: 'toggleDevTools', label: T.outils });
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: app.name,
        submenu: [
          { role: 'about', label: T.aPropos },
          trait,
          { role: 'hide', label: T.masquer },
          { role: 'hideOthers', label: T.masquerAutres },
          { role: 'unhide', label: T.toutAfficher },
          trait,
          { role: 'quit', label: T.quitter },
        ],
      },
      {
        label: T.edition,
        submenu: [
          { role: 'cut', label: T.couper },
          { role: 'copy', label: T.copier },
          { role: 'paste', label: T.coller },
          { role: 'selectAll', label: T.toutSelectionner },
        ],
      },
      { label: T.fenetre, role: 'window', submenu: fenetre },
    ]),
  );
}
