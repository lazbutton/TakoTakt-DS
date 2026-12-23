# Contrôleurs : la feuille « manettes » (S72)

Ce que la barre ouvre par ses trois pastilles (`lieux.ouvrir('manettes', { page: 'apc' })` pour aller droit à une page : `duo`, `apc`, `minilab`, `bcr`, `reglages`). Cinq pages, les planches `grille/Duo`, `Apc`, `Minilab`, `Bcr` et `Manettes`.

| Fichier                                           | Ce qu'il fait                                                                                      |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `Feuille.svelte`                                  | l'en-tête, les onglets, « Terminé » ; la page, dessinée à 1352 × 718 et réduite si la place manque |
| `Duo`, `Apc`, `MiniLab`, `Bcr`, `Reglages.svelte` | les cinq pages                                                                                     |
| `DessinApc`, `DessinMinilab`, `DessinBcr.svelte`  | les appareils vus de dessus ; `mesures.ts` leurs mesures (`outils/maquettes_grille_manettes.py`)   |
| `vivant.ts`, `lampes.ts`                          | ce que les dessins montrent ; les lumières relues de leurs octets                                  |
| `message.ts`, `Dernier.svelte`                    | le dernier message reçu d'un appareil, en clair                                                    |
| `Marque`, `Cadre`, `Legende`, `Titre`, `Bascule`  | les numéros, les traits, les légendes, les titres, l'interrupteur                                  |

## Ce que les dessins montrent

- Branché et utilisé, un appareil montre **ses lumières telles qu'elles sont parties** (`manettes.montrees`). Sinon (débranché, inutilisé, ou dans la galerie), celles qu'il prendrait, calculées par les mêmes règles (`modele/manettes/`).
- Une touche jouée s'enfonce (`touchesTenues`), sur quelque piste que joue le clavier : `atelier.jeu.notes` n'a que celles de la piste montrée, `manettes.touches` a les autres (S82). Pas à la batterie : le moteur ne dit d'elle que ses fûts.
- Le dernier message n'est montré que sous un appareil présent. Les touches du clavier n'y passent pas : elles jouent dans le moteur.
- La BCR32 n'a aucun profil : sa page le dit, ses molettes du haut montrent seules les macros de la piste, le reste est le schéma.

## Les réglages

La page Réglages n'écrit que par `manettes.regler`, `utiliser` et `montrerLesReperes`, qui les gardent. « Un autre appareil MIDI » ouvre Réglages › Claviers par-dessus ; le fermer rend la page.

## Essais

`essais/unitaires/grille-manettes-pages.test.ts` (les lumières relues, les messages dits), `essais/app/grille-manettes-pages.test.ts` (les pages à trois tailles, puis dans l'app devant un faux moteur), et `vue.ts` contre les planches (`grille-vues.test.ts`).
