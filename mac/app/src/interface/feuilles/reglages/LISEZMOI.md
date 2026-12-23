# reglages : les réglages de l'app, dans la nouvelle fenêtre (S82)

Quatre pages : Son, Claviers, Raccourcis, À propos. Ouverte par le menu de macOS (« Réglages… » ⌘, « À propos ») et par Contrôleurs › Réglages › « Un autre appareil MIDI » ; `lieux.ouvrirPardessus('reglages', { page: 'claviers' })`. La fermer rend la feuille qui était dessous (le départ, les contrôleurs). Aucune planche ne la montre : elle suit `grille/Exporter` et `grille/Manettes`.

| Fichier           | Quoi                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| `Feuille.svelte`  | l'en-tête, les pages Raccourcis et À propos                                                              |
| `Son.svelte`      | la sortie, la fréquence, le bloc ; « En ce moment » : la carte, le calcul, les voix, les décrochages     |
| `Claviers.svelte` | l'horloge (INT ou EXT, l'envoyer, vers où), ce que joue chaque clavier, les boutons des macros           |
| `Liste.svelte`    | un choix parmi des noms qu'on ne connaît pas d'avance (une carte, un port), aux flèches comme `Segments` |

- **Ce qu'elle choisit est celui de l'ancienne** (`ecrans/reglages/`) : `sortie.svelte.ts` garde la carte et la redit au moteur, `ecriture.ts` et `claviers.ts` écrivent et décident. Les deux interfaces montrent donc toujours la même chose.
- **INT | EXT est ici** : l'ancienne barre l'avait, la nouvelle ne l'a pas. C'est un réglage du morceau (`morceau.horloge`) : il s'enregistre et s'annule.
- Les raccourcis montrés sont ceux du menu de cette interface (`commandesDe('nouvelle')`, `textes/menus.ts`).

Essais : `essais/app/grille-reglages.test.ts` (le vrai moteur, puis un faux qui a trois claviers), à 1180 × 760 aussi.
