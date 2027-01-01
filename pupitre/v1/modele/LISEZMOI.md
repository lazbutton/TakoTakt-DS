# Le modèle 3D du Pupitre V1

Les sources de la page 3D « Le Pupitre V1 — le montage dans sa boîte » (3D Builds) : cinq encodeurs à poussoir, l'écran, l'ESP32-S3-DevKitC-1, dans la boîte du Godox X3.

- `projet/` : les fichiers de la page, tels quels. Les pièces en Partdown, `main.asm.txt` qui les assemble, trois onglets : « Build it » (les vingt étapes), « Try it », « Voir dedans » (les 23 fils et la nappe).
- `outils/` : ce qui écrit les onglets.
  - `node build_it.mjs ../.. ../projet` : les étapes, mot pour mot celles de `../etapes.mjs`, les broches de `../cotes.mjs`. À relancer quand l'un des deux change.
  - `node try_it.mjs ../projet` : la scène. L'écran y reprend les traits des dessins du Pupitre (`../../ecrans-trait`, `../dessins`), par `plume.mjs`.
  - `python3 verifier.py ../projet ../fils` : chaque fil arrive-t-il sur la bonne broche ? (après `refaire.sh`)
- `fils/` : le trajet des fils, calculé. `./refaire.sh COMMANDE PROJET` relève la place libre, pose les fils, ouvre le couvercle, écrit l'onglet et ses tables. COMMANDE : la commande de 3D Builds. À refaire si une forme change. `./fils bouts.txt tendu` dit la longueur qu'il faut à chaque fil.
- `rendus/` : fermée, ouverte, l'envers du couvercle, le dos.

Mesuré sur le modèle : la molette Tako est à 4,1 mm du circuit de l'écran et à 2 mm de la paroi du bac (à ses pattes de fixation) ; il faut 141 mm au fil le plus long, pour 172 mm libres sur un cordon de 20 cm.

À reprendre un jour : l'écran y est posé 2,25 mm trop en avant (`rise` d'`ecran.part.txt`). Sur la vraie pièce, la vitre est au milieu du circuit et c'est le cadre qui est décalé (`../cotes.mjs`, relevé le 29 décembre 2026). Les fils sont à refaire avec.
