# Contrôleurs : la feuille « manettes » (S72, S112)

Ce que la barre ouvre par ses pastilles (`lieux.ouvrir('manettes', { page: 'apc' })` pour aller droit à une page : `duo`, `apc`, `minilab`, `bcr`, `reglages`).

| Fichier                                           | Ce qu'il fait                                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `Feuille.svelte`                                  | la carte des planches (1408 × 818), ses onglets en haut à droite, sans en-tête                   |
| `compo/Duo`, `Apc`, `MiniLab.svelte`              | les trois pages : `compo/CompoDuo`, `CompoApc`, `CompoMinilab`                                   |
| `compo/Reglages.svelte`                           | les réglages                                                                                     |
| `compo/vivant.ts`, `compo/lampes.ts`              | les lumières des rôles (`modele/manettes/compo/`), leurs teintes relues, les faders, les touches |
| `compo/Tete`, `Chip`, `Groupe.svelte`, `geste.ts` | le titre et la piste choisie ; une touche dite ; une colonne de gestes                           |
| `Bcr.svelte`                                      | la page de la BCR32                                                                              |
| `DessinApc`, `DessinMinilab`, `DessinBcr.svelte`  | les appareils vus de dessus ; `mesures.ts` leurs mesures (`outils/maquettes_grille_manettes.py`) |
| `lampes.ts`                                       | les lumières relues de leurs octets, que `compo/lampes.ts` reprend                               |
| `message.ts`, `Dernier.svelte`                    | le dernier message reçu d'un appareil, en clair                                                  |
| `Marque`, `Cadre`, `Legende`, `Titre`, `Bascule`  | les numéros, les traits, les légendes, les titres, l'interrupteur                                |

La carte se réduit d'un bloc dans une petite fenêtre et ne grandit pas dans une grande : elle reste à sa taille, au milieu.

**Ce qu'une page dit d'un geste est ce que fait le rôle** (`modele/manettes/compo/`), pas ce que la planche écrit quand les deux s'écartent. Les textes : `textes/compo-manettes-pages.ts` ; la légende des repères et les noms des effets viennent de `textes/manettes-pages.ts`.

## Ce que les dessins montrent

- Branché et utilisé, un appareil montre **ses lumières telles qu'elles sont parties** (`manettes.montrees`). Sinon (débranché, inutilisé, ou dans la galerie), celles qu'il prendrait, calculées par les mêmes règles (`modele/manettes/`, et `compo/` pour la fenêtre à deux modes, où elles diffèrent en Compo et en Live).
- Une touche jouée s'enfonce, sur quelque piste que joue le clavier : `atelier.jeu.notes` n'a que celles de la piste montrée, `manettes.touches` a les autres (S82). Pas à la batterie : le moteur ne dit d'elle que ses fûts.
- Le dernier message n'est montré que sous un appareil présent. Les touches du clavier n'y passent pas : elles jouent dans le moteur.
- La BCR32 n'a aucun profil : sa page le dit, ses molettes du haut montrent seules les macros de la piste (`bcr.ts` : huit pistes, la colonne est la place), le reste est le schéma.

## Les réglages

La page Réglages n'écrit que par `manettes.regler`, `utiliser` et `montrerLesReperes`, qui les gardent. « Un autre appareil MIDI » ouvre Réglages › Claviers par-dessus ; le fermer rend la page.

## Essais

- `essais/unitaires/compo-manettes-pages.test.ts` (les lumières des rôles relues), `essais/app/compo-manettes-pages.test.ts` (chaque page par `{ page }` à trois tailles, puis dans l'app devant deux faux appareils), `VUES_COMPO` contre les planches (`compo-vues.test.ts`, `-t Controleurs`).
