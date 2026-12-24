# accords : le tiroir des accords, à la place de la grille (S109)

Ce qu'ouvre la bande d'accords de la grille (`modes.ouvrirTiroir('accords')`) : la tête de l'accord choisi, la palette de la tonalité et celle de son mode parallèle, la couleur de l'accord, la progression. Il prend la place de la grille (`modes.taille.tiroirs.accords`) ; le panneau du son et la bande des pistes restent visibles et se touchent.

| Fichier          | Quoi                                                                                    |
| ---------------- | --------------------------------------------------------------------------------------- |
| `Tiroir.svelte`  | la mise en page selon la place ; l'accord qu'il montre                                  |
| `Tete.svelte`    | l'accord, ses mesures, sa durée, Écouter, ◀ ▶, la corbeille, Replier                    |
| `Palette.svelte` | les deux rangées et « Autre accord », ou « Autre accord » déplié                        |
| `choisi.ts`      | `rangALaMesure` : l'accord qui sonne au premier temps d'une mesure (la boucle comprise) |
| `vue.ts`         | la vue « Accords » : la barre et le panneau du son restent ceux de `compo/Compo`        |

Tout le reste vient de `modes/tiroirs/accords/palette/`, sans rien y changer : les gestes (`actions.ts`), l'harmonie (`harmonie.ts`), `Tuile`, `Tous`, `Couleur`, `Progression`. Les textes sont ceux de `textes/accords.ts` ; « Replier » est celui de `textes/modes.ts`.

## Ce qu'il montre sans accord choisi

Ouvert autrement que par la bande (un contrôleur, `modes.ouvrirTiroir`), ou quand une piste a été choisie depuis : l'accord qui sonne au premier temps de la mesure que montre la grille (`lieux.mesure`). Il devient `lieux.accord`, que visent les gestes. Rien ne le remet à `null` à la fermeture, comme dans la fenêtre d'aujourd'hui.

## La place

Les seuils sont ceux du tiroir lui-même (`@container`), jamais ceux de la fenêtre.

| Tiroir (fenêtre)      | La palette            | La couleur      | La progression  | En moins                                                          |
| --------------------- | --------------------- | --------------- | --------------- | ----------------------------------------------------------------- |
| 2114 et 1528 de large | 8 en une rangée       | toute la droite | sous la palette | rien ; au plus 1408 de large, centré                              |
| 1320 (1680 × 1050)    | 8 en une rangée       | toute la droite | sous la palette | rien                                                              |
| 1080 (1440 × 900)     | 4 par 4               | à droite        | sur la largeur  | « Dure »                                                          |
| 820 (1180 × 760)      | 4 par 4, tuiles de 64 | à droite        | sur la largeur  | « Dure », les textes d'Écouter et de Replier, la puce des mesures |

Sous 1000 de large, « Autre accord » déplié prend toute la largeur et la couleur s'efface le temps de choisir. La hauteur de la palette ne change pas en le dépliant : la progression ne bouge pas.

## Contre grille/Accord

Aucune planche de Compo ne montre le tiroir ouvert. Il se compare à la fenêtre d'aujourd'hui (la vue `grille-Accord` de la galerie), morceau par morceau, chacun découpé à sa place puis superposé : la tête à gauche, les durées, les boutons, la couleur et son clavier, la progression, les deux rangées. À 1440 × 900, les rangées ne se comparent pas (4 par 4 au lieu de 8). Mesuré : 0,00 % partout, aux trois tailles ; l'essai accepte moins de 1 %.

## Les essais

`essais/app/compo-accords.test.ts` : la place aux cinq tailles (avec seize accords et des neuvièmes), rien ne déborde, seule la grille se ferme à la main ; ouvrir sans accord ; Échap, Replier, Tab ; poser, colorer, déplacer, allonger, ajouter, retirer, chacun annulé, la bande de la grille qui suit ; et avec le vrai moteur, la basse qui suit l'accord posé. `ATELIER_ESSAIS=app npx vitest run essais/app/compo-accords`.

## À savoir

- La mise en page s'appuie sur les noms de `modes/tiroirs/accords/palette/` : la classe `couleur`, le `button` des tuiles, la classe `tous`. Qui les déplace les garde (l'essai le dirait).
- « Autre accord », la tuile en pointillé, est recopiée de `modes/tiroirs/accords/palette/Lieu.svelte`, où ce n'est pas un composant.
- « Écouter » et l'écoute à la pose jouent sur la tranche 0 (`modes/tiroirs/accords/palette/ecoute.ts`) : la piste des accords des projets d'aujourd'hui.
