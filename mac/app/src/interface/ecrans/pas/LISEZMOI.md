# ecrans/pas : les notes et les verrous, sans écran

| Fichier                     | Quoi                                                                                                        |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `edition.svelte.ts`         | `edition` : ce qui est choisi, la fenêtre, et tout ce qui change des pas. C'est par elle que passe un geste |
| `partition.ts`              | ce que joue une piste, pas par pas : les notes du séquenceur, refaites (vérifiées contre le code de la DS)  |
| `motifs.ts`, `geometrie.ts` | des pas à d'autres pas ; de l'écran aux notes                                                               |
| `verrous.ts`                | ce qu'un pas peut verrouiller                                                                               |

## Un pas, une note

Un motif a 64 pas au plus, et un pas n'a qu'une note. Poser une note sur un pas qui joue déjà la remplace.

Ce qu'on choisit de sa hauteur dépend du motif (le tableau de `contrats/PROJET.md`) : la note même quand la piste ne suit pas les accords (Mélodie) ; le degré le plus proche de l'endroit touché quand elle est « Joué » et les suit (Basse) ; rien quand l'accord décide (Accords, Arpège) : le pas s'allume, et sa note se lit sans se régler. Au hasard, toutes les notes possibles sont là, en pâle.

Le motif tourne : un pas se repère par `k`, son numéro depuis le début du morceau, et c'est le pas `k % longueur` qu'on change. Le pas choisi a un cadre blanc, ses autres tours un cadre gris. La fenêtre se ramène dans la période où tout recommence (la progression et le motif de chaque instrument, huit pistes comprises) ; si elle dépasse quatre mesures, des flèches tournent les pages.

## À savoir

- `partition.ts` refait `notes_du_pas` du séquenceur : l'un change, l'autre aussi. `essais/unitaires/pas-notes.json` vient du code de la DS (`seq_notes_du_pas`).
- Un geste se calcule toujours depuis les pas d'avant lui (`avantLe(geste)`) : une note traînée par-dessus une autre ne l'efface que si on l'y lâche, et tout le geste s'annule d'un ⌘Z.
- Un pas sans note peut verrouiller : son réglage tient jusqu'au prochain pas qui fait quelque chose (`moteur/src/sequence/LISEZMOI.md`). Côté DS, rien ne se verrouille.
