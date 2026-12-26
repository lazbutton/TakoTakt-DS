# zones/futs/kits : les kits en huit par huit (S313)

La pièce `kits` du centre d'un kit (`futs.vue === 'kits'`), à la place des lignes et de la loupe. Le nom du kit l'ouvre et la referme, dans la tête comme dans le panneau.

- `kits.ts`, sans écran : `lignesDesKits` (les huit d'usine, d'après `sons/futs.json`, puis les miens), `vientDe` (les cases allumées), `prendreLaCase`, `caseVoisine` (les flèches).
- `Piece.svelte` : une case prend un fût (`prendreUnFut`, molettes au repos) ; un nom prend le kit entier par `sonotheque.charger`, qui garde les fûts épinglés et la colle ; une tête épingle. Une annulation chacun.
- Les ondes sont celles du moteur (`PetiteOnde`), préparées d'avance (`preparer.ts`, lancé par `futs/Zone.svelte`) : une à une, au repos, jamais devant une onde qu'on attend. Elles ne servent que si la demande est exactement la même : ce qui la fait est dans `futs/petite.ts`, pour les deux. Mesuré : 68 ms du clic aux 64 ondes dessinées, au lieu de 800.
