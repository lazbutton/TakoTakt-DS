// TakoTakt Atelier : le gabarit des menus de macOS, sans Electron (les essais le lisent sous Node et
// appellent chaque « click »). L'identifiant d'une entrée qui parle à la fenêtre est sa commande.
import type { MenuItemConstructorOptions } from 'electron';

import { A_L_ANCIENNE, COMMANDES, MENUS, type CommandeMenu } from '../interface/textes/menus';
import type { InterfaceMontree } from '../pont/api';

export interface OptionsMenus {
  nom: string;
  /** Hors de l'app empaquetée : les outils de développement. */
  developpement: boolean;
  /** Celle que montre la fenêtre : Présentation n'offre que ce qu'elle a. */
  interface: InterfaceMontree;
  faire: (commande: CommandeMenu) => void;
}

export function gabaritDesMenus(o: OptionsMenus): MenuItemConstructorOptions[] {
  const entree = (commande: CommandeMenu): MenuItemConstructorOptions => {
    const { nom, raccourci } = COMMANDES[commande];
    return {
      id: commande,
      label: nom,
      ...(raccourci === null ? {} : { accelerator: raccourci }),
      click: () => o.faire(commande),
    };
  };
  const trait: MenuItemConstructorOptions = { type: 'separator' };
  const ancienne = o.interface === 'ancienne';
  const presentation: MenuItemConstructorOptions[] = [
    ...(ancienne
      ? A_L_ANCIENNE.flatMap((c) => (c === 'mixage' ? [trait, entree(c)] : [entree(c)]))
      : [
          entree('composer'),
          entree('jouer'),
          entree('sculpter'),
          entree('mixer'),
          trait,
          entree('mode'),
          entree('controleurs'),
        ]),
    trait,
    { ...entree('interface'), label: ancienne ? MENUS.versLaNouvelle : MENUS.versLAncienne },
    trait,
    { role: 'togglefullscreen', label: MENUS.pleinEcran },
  ];
  if (o.developpement) presentation.push(trait, { role: 'toggleDevTools', label: MENUS.outils });
  return [
    {
      label: o.nom,
      submenu: [
        entree('apropos'),
        trait,
        entree('reglages'),
        trait,
        { role: 'hide', label: MENUS.masquer },
        { role: 'hideOthers', label: MENUS.masquerAutres },
        { role: 'unhide', label: MENUS.toutAfficher },
        trait,
        { role: 'quit', label: MENUS.quitter },
      ],
    },
    {
      label: MENUS.fichier,
      submenu: [
        entree('nouveau'),
        entree('ouvrir'),
        trait,
        entree('enregistrer'),
        entree('enregistrer-sous'),
        trait,
        entree('importer'),
        entree('exporter'),
        trait,
        { role: 'close', label: MENUS.fermer },
      ],
    },
    {
      label: MENUS.edition,
      submenu: [
        entree('annuler'),
        entree('refaire'),
        trait,
        { role: 'cut', label: MENUS.couper },
        { role: 'copy', label: MENUS.copier },
        { role: 'paste', label: MENUS.coller },
        { role: 'selectAll', label: MENUS.toutSelectionner },
      ],
    },
    { label: MENUS.morceau, submenu: [entree('lire')] },
    { label: MENUS.affichage, submenu: presentation },
    {
      label: MENUS.fenetre,
      role: 'window',
      submenu: [
        { role: 'minimize', label: MENUS.placerDansLeDock },
        { role: 'zoom', label: MENUS.reduireAgrandir },
      ],
    },
  ];
}
