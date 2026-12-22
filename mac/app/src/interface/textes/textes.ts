// TakoTakt Atelier : les textes de l'interface. Tous ici, nulle part ailleurs : l'anglais viendra
// sans rien rouvrir. Chaque session y ajoute les siens, sous une clé à elle.

export const TEXTES = {
  app: {
    nom: 'TakoTakt Atelier',
  },
  moteur: {
    attente: 'Le moteur démarre…',
    pret: (version: string) => `Moteur ${version}`,
    reglages: (n: number) => `${n} réglages`,
    absent: 'Le moteur ne répond pas',
  },
} as const;
