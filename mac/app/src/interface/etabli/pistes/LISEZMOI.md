# pistes : la feuille du « + »

`Feuille.svelte` est la feuille `pistes` du socle (`etabli.ouvrir('pistes')`) : les planches `etabli/Tracks`, `Eight` et leurs iPhone. Huit instruments à prendre (les cinq sortes du modèle, plus Strings, Voice et Samples, des mélodies avec leur son), et DUPLICATE et REMOVE pour la piste choisie.

| Fichier     | Quoi                                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `loi.ts`    | les huit instruments, ce qu'on peut encore ajouter, doubler, retirer (au plus huit, au moins une), et `instrumentDe(projet, tranche)` |
| `gestes.ts` | ajouter, doubler, retirer : les opérations du modèle, la piste choisie, l'annonce                                                     |

- **Tout s'annule** par l'historique de l'app (⌘Z, les deux flèches) : la maquette avait un BACK, il n'y en a pas.
- **`instrumentDe(projet, tranche)`** dit quel instrument, donc quel dessin (`.dessin`, un `joue-…`), montre une piste : un kit est à la batterie, puis la famille de son son, puis sa sorte. La colonne des pistes du socle peut s'en servir.
- Quand les huit sont prises, les instruments sont éteints, et les toucher la referme en annonçant le plateau.
