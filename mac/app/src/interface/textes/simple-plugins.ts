// TakoTakt Atelier, « au plus simple » : les plugins d'effet du Mac (S223). À l'écran, « plugin », jamais « VST » : c'est
// une marque, qui demanderait son logo et une mention.

const s = (n: number): string => (n > 1 ? 's' : '');
/** « EchoBoy », « EchoBoy and Decapitator », « EchoBoy, Decapitator and 2 more ». */
function ensemble(noms: readonly string[]): string {
  if (noms.length <= 2) return noms.join(' and ');
  return `${noms.slice(0, 2).join(', ')} and ${noms.length - 2} more`;
}

export const SIMPLE_PLUGINS = {
  /** En tête de la liste des effets. */
  lesTiens: 'Your plugins…',
  /** Un plugin dont on ne sait pas le nom. */
  sansNom: 'Plugin',
  autres: 'Other',
  manque: (nom: string) => `Missing: ${nom}`,

  liste: {
    titre: (piste: string) => `Your plugins, for ${piste}`,
    chercher: 'Search plugins',
    cherche: (faits: number, total: number) => `Looking for plugins: ${faits} of ${total}`,
    demande: 'Looking for plugins…',
    aucun: 'No plugin found on this Mac',
    rien: 'No plugin has this name',
    combien: (n: number) => `${n} plugin${s(n)}`,
  },

  /** Ce qu'on fait d'un plugin posé. */
  ouvrir: 'Open',
  ouvrirLe: (nom: string) => `Open ${nom}`,
  /** Sous son nom, dans la rangée des effets. */
  etats: {
    la: 'Its settings are in its own window',
    ouverte: 'Its window is open',
    charge: 'Loading…',
    manque: 'Not on this Mac. The sound goes through, its settings are kept',
    refuse: (pourquoi: string) => pourquoi || 'It could not be loaded',
    ecarte: (pourquoi: string) => `${pourquoi || 'It was turned off'}. Settings › Plugins can try it again`,
  },

  annonces: {
    manquent: (noms: readonly string[]) =>
      `${ensemble(noms)} ${noms.length > 1 ? 'are' : 'is'} not on this Mac: the song plays without ${noms.length > 1 ? 'them' : 'it'}`,
    arrete: (nom: string, pourquoi: string) => `${nom} is off${pourquoi === '' ? '' : `: ${pourquoi}`}`,
    fenetre: (pourquoi: string) => pourquoi,
    tropLourd: (nom: string) => `${nom} has too many settings to fit in this song: the last changes are not kept`,
    piste: 'This song has no room left for more plugin settings',
    etat: 'A plugin refused the settings kept in the song',
  },

  /** Settings › Plugins. */
  page: {
    onglet: 'Plugins',
    titre: 'Your plugins',
    refaire: 'Scan again',
    refaireDit: 'Look at every plugin again, and try again those that were turned off',
    dossiers: 'Folders',
    refuses: 'Could not be used',
    sansMoteur: 'The sound engine is not there',
    aucunDossier: 'None',
  },

  /** La page Exporter, quand un plugin du morceau ne s'entend pas. */
  export: (noms: readonly string[]) =>
    `${ensemble(noms)} can’t be heard now: the file won’t have ${noms.length > 1 ? 'them' : 'it'}`,
} as const;

export const AIDE = {
  'plugins-liste': 'Your plugins · type: search · ↑ ↓: another one · Enter or click: add',
  'plugins-ouvrir': 'Open · click: the plugin’s own window',
  'plugins-refaire': 'Scan again · click: look at every plugin again',
} as const satisfies Record<string, string>;
