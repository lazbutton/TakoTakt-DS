// Ce que montre la fenêtre des réglages.
export const ONGLETS = ['son', 'claviers', 'plugins', 'ipad', 'raccourcis', 'apropos'] as const;
export type OngletReglages = (typeof ONGLETS)[number];

export const vue = $state<{ onglet: OngletReglages }>({ onglet: 'son' });
