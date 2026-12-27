// TakoTakt Atelier : les textes de l'interface. Tous ici, nulle part ailleurs : l'anglais viendra
// sans rien rouvrir. Chaque session y ajoute les siens, sous une clé à elle.

export const TEXTES = {
  app: {
    nom: 'TakoTakt Atelier',
  },
  moteur: {
    attente: 'Starting the engine…',
    pret: (version: string) => `Engine ${version}`,
    reglages: (n: number) => `${n} parameters`,
    absent: 'The engine is not responding',
  },
} as const;
