# L'interface de la DS : l'essentiel, pour un agent à petit budget

La règle complète est `pieuvre/CLAUDE.md`. Elle compile `../source/` en place ; ce qui est à elle est dans `source/ui/` (un seul programme : `ui.c` inclut tous les `.h`), `source/dessins/`, `source/trait/` (le crayon).

- **L'écran est en anglais**, en capitales, sans accent. Un mot neuf passe par la table de `source/ui/textes.c`.
- **Un cadre dit « la croix est ici »** : un seul par écran. Marges : 4 pixels pour les traits, 6 pour les mots. Aucune cible sous 24 × 22 pixels.
- **L'interface plaît telle quelle à l'utilisateur** : ajouter au plus discret, ne rien déplacer sans raison.
- Dessiner un élément : `ajouter`, une signature en nombres, `zone`, `place_neuve`, puis les outils. Une zone ne se demande qu'une fois par passage, toujours dans le même ordre.
- Pas de virgule flottante dans un dessin. La mémoire rapide du code (ITCM) est presque pleine.
- Il n'y a plus qu'une interface : un champ, un bouton ou un geste ajouté ici (son numéro dans `../source/ds/ui_ids.h`) arrive aussi sur l'iPhone, l'iPad mini et la 3DS.
- Une primitive ajoutée au crayon prend sa ligne `FIN(…)`, sinon l'app iPhone ne la montre pas.

**Vérifier**, dans `essais/`, un à la fois : `make commun && ./commun <page>` (accords, projet, son…), puis `./interface`, puis `./interface_32` (dans cet ordre : le second relit des images du premier), `./duel`. Regarder la planche dans `captures/`. Lire le code de sortie, pas seulement « 0 échecs ».

**La carte** (`outils/carte.sh poser`) écrit sur la R4 de l'utilisateur : lui seul la lance, ou sur sa demande.
