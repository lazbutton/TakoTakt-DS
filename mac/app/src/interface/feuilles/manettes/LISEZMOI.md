# Contrôleurs : la feuille « manettes » (S72, S112)

Ce que la barre ouvre par ses pastilles (`lieux.ouvrir('manettes', { page: 'apc' })` pour aller droit à une page : `duo`, `apc`, `minilab`, `bcr`, `reglages`). Une seule feuille pour les deux fenêtres, jusqu'à la bascule : `Feuille.svelte` voit dans laquelle elle est posée, et montre ses pages.

| Fichier                                           | Ce qu'il fait                                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `Feuille.svelte`                                  | l'aiguillage ; la fenêtre d'aujourd'hui : l'en-tête, les onglets, la page à 1352 × 718           |
| `Duo`, `Apc`, `MiniLab`, `Bcr`, `Reglages.svelte` | les cinq pages d'aujourd'hui, les planches `grille/Duo`, `Apc`, `Minilab`, `Bcr`, `Manettes`     |
| `compo/`                                          | les pages de la fenêtre à deux modes (ci-dessous)                                                |
| `DessinApc`, `DessinMinilab`, `DessinBcr.svelte`  | les appareils vus de dessus ; `mesures.ts` leurs mesures (`outils/maquettes_grille_manettes.py`) |
| `vivant.ts`, `lampes.ts`                          | ce que les dessins d'aujourd'hui montrent ; les lumières relues de leurs octets                  |
| `message.ts`, `Dernier.svelte`                    | le dernier message reçu d'un appareil, en clair                                                  |
| `Marque`, `Cadre`, `Legende`, `Titre`, `Bascule`  | les numéros, les traits, les légendes, les titres, l'interrupteur                                |

## La fenêtre à deux modes : `compo/`

| Fichier                                     | Ce qu'il fait                                                                                          |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `FeuilleDeCompo.svelte`                     | la carte des planches (1408 × 818), ses onglets en haut à droite, sans en-tête                         |
| `Duo`, `Apc`, `MiniLab.svelte`              | les trois pages refaites : `compo/CompoDuo`, `CompoApc`, `CompoMinilab`                                |
| `Reglages.svelte`                           | les réglages, sans « Les pads suivent l'écran » ni « Liés », qui n'ont plus de sens dans cette fenêtre |
| `vivant.ts`, `lampes.ts`                    | les lumières des rôles (`modele/manettes/compo/`), leurs teintes relues, les faders, les touches       |
| `Tete`, `Chip`, `Groupe.svelte`, `geste.ts` | le titre et la piste choisie ; une touche dite ; une colonne de gestes                                 |

La carte se réduit d'un bloc dans une petite fenêtre et ne grandit pas dans une grande : elle reste à sa taille, au milieu. La page BCR32 est celle d'aujourd'hui.

**Ce qu'une page dit d'un geste est ce que fait le rôle** (`modele/manettes/compo/`), pas ce que la planche écrit quand les deux s'écartent. Les textes : `textes/compo-manettes-pages.ts` ; la légende des repères et les noms des effets viennent encore de `textes/manettes-pages.ts`.

**À la bascule (S115)** partent d'ici `Duo`, `Apc`, `MiniLab`, `Reglages.svelte`, `vivant.ts`, `VUES` de `vue.ts` et la branche d'aujourd'hui de `Feuille.svelte` (avec, dans `lampes.ts`, les teintes par colonne de `lireApc`) ; `compo/` peut alors remonter d'un cran. Restent : `Bcr`, `DessinBcr`, `Dernier`, `message.ts`, `DessinApc`, `DessinMinilab`, `mesures.ts`, `Marque`, `Cadre`, `Legende`, `Titre`, `Bascule`, et `lireApc` et `lireMinilab`, que `compo/lampes.ts` reprend. `essais/unitaires/compo-manettes.test.ts` importe `vivant.ts` : il lui faudra `compo/vivant.ts`.

## Ce que les dessins montrent

- Branché et utilisé, un appareil montre **ses lumières telles qu'elles sont parties** (`manettes.montrees`). Sinon (débranché, inutilisé, ou dans la galerie), celles qu'il prendrait, calculées par les mêmes règles (`modele/manettes/`, et `compo/` pour la fenêtre à deux modes, où elles diffèrent en Compo et en Live).
- Une touche jouée s'enfonce, sur quelque piste que joue le clavier : `atelier.jeu.notes` n'a que celles de la piste montrée, `manettes.touches` a les autres (S82). Pas à la batterie : le moteur ne dit d'elle que ses fûts.
- Le dernier message n'est montré que sous un appareil présent. Les touches du clavier n'y passent pas : elles jouent dans le moteur.
- La BCR32 n'a aucun profil : sa page le dit, ses molettes du haut montrent seules les macros de la piste (`bcr.ts` : huit pistes, la colonne est la place), le reste est le schéma.

## Les réglages

La page Réglages n'écrit que par `manettes.regler`, `utiliser` et `montrerLesReperes`, qui les gardent. « Un autre appareil MIDI » ouvre Réglages › Claviers par-dessus ; le fermer rend la page.

## Essais

- Aujourd'hui : `essais/unitaires/grille-manettes-pages.test.ts` (les lumières relues, les messages dits), `essais/app/grille-manettes-pages.test.ts` (les pages à trois tailles, puis dans l'app devant un faux moteur), `VUES` contre les planches (`grille-vues.test.ts`).
- Deux modes : `essais/unitaires/compo-manettes-pages.test.ts` (les lumières des rôles relues), `essais/app/compo-manettes-pages.test.ts` (chaque page par `{ page }` à trois tailles, puis dans l'app devant deux faux appareils), `VUES_COMPO` contre les planches (`compo-vues.test.ts`, `-t Controleurs`).
