// TakoTakt Atelier : le gabarit des menus de macOS, sans Electron (les essais le lisent sous Node et
// appellent chaque « click »). L'identifiant d'une entrée qui parle à la fenêtre est sa commande.
import type { MenuItemConstructorOptions } from 'electron';

import { COMMANDES, MENUS, type CommandeMenu } from '../interface/textes/menus';

export interface OptionsMenus {
  nom: string;
  /** Hors de l'app empaquetée : les outils de développement. */
  developpement: boolean;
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
  const presentation: MenuItemConstructorOptions[] = [
    entree('composer'),
    entree('jouer'),
    entree('sculpter'),
    entree('mixer'),
    entree('accords'),
    // La fenêtre d'avant la prend encore, et ses essais ; celle à deux modes n'a pas de Simple | Complet.
    { ...entree('mode'), visible: false },
    trait,
    entree('controleurs'),
    trait,
    entree('grossir'),
    // Le « + » d'un clavier français ou américain est la majuscule de « = » : ⌘ = grossit aussi, sans se montrer.
    {
      type: 'normal',
      label: COMMANDES.grossir.nom,
      accelerator: 'CmdOrCtrl+=',
      visible: false,
      acceleratorWorksWhenHidden: true,
      click: () => o.faire('grossir'),
    },
    entree('reduire'),
    entree('taille-normale'),
    trait,
    entree('fenetre'),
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
        entree('dupliquer'),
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
