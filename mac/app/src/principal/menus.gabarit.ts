// TakoTakt Atelier : le gabarit des menus de macOS, sans Electron (les essais le lisent sous Node et
// appellent chaque « click »). L'identifiant d'une entrée qui parle à la fenêtre est sa commande.
import type { MenuItemConstructorOptions } from 'electron';

import {
  COMMANDES,
  estClassique,
  LIEUX_CLASSIQUES_DU_MENU,
  LIEUX_DU_MENU,
  MENUS,
  type CommandeMenu,
  type FenetreMontree,
  type LieuxDuMenu,
} from '../interface/textes/menus';

export interface OptionsMenus {
  nom: string;
  /** Hors de l'app empaquetée : les outils de développement. */
  developpement: boolean;
  faire: (commande: CommandeMenu) => void;
  /** La fenêtre que montre la page (S601) ; sans rien : celle d'avant. */
  montree?: FenetreMontree;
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
  const montree = o.montree ?? { neuve: false, lieux: [] };
  const { neuve, lieux } = montree;
  const classique = estClassique(montree);
  const table: LieuxDuMenu = classique ? LIEUX_CLASSIQUES_DU_MENU : LIEUX_DU_MENU;
  /** Les lieux de la nouvelle fenêtre, dans l'ordre de sa barre ; éteint, il n'est pas encore fait. */
  const lesSiens = Object.entries(table).map(([c, { lieu, nom, raccourci }]): MenuItemConstructorOptions => ({
    ...entree(c as CommandeMenu),
    label: nom,
    accelerator: raccourci,
    enabled: lieux.includes(lieu),
  }));
  const presentation: MenuItemConstructorOptions[] = [
    ...(neuve
      ? lesSiens
      : [entree('composer'), entree('jouer'), entree('sculpter'), entree('mixer'), entree('accords')]),
    trait,
    // La page d'avant COMPOSE, d'un clic ; d'un autre, on en revient. Elle est à la nouvelle fenêtre.
    { ...entree('page-classique'), type: 'checkbox', checked: classique, enabled: neuve },
    trait,
    { ...entree('fenetre-neuve'), type: 'radio', checked: neuve },
    { ...entree('fenetre-classique'), type: 'radio', checked: !neuve },
    trait,
    entree('controleurs'),
    entree('mini'),
    entree('ipad'),
    entree('etabli'),
    trait,
    // Ce que « au plus simple » sort de l'écran y revient (S200).
    ...(neuve ? [] : [entree('expert'), trait]),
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
        { ...entree('point-poser'), enabled: neuve },
        { ...entree('point-revenir'), enabled: neuve },
        trait,
        { role: 'cut', label: MENUS.couper },
        { role: 'copy', label: MENUS.copier },
        { role: 'paste', label: MENUS.coller },
        ...(neuve ? [] : [entree('dupliquer')]),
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
    { label: MENUS.aide, role: 'help', submenu: [entree('tour')] },
  ];
}
