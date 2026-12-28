# pieuvre/ : la nouvelle interface de TakoTakt DS

Une ROM à part, comme `labo/` : l'interface de la maquette sur le code de TakoTakt DS. Le plan, ses règles et où il en est : `PLAN.md`, à lire d'abord. `../CLAUDE.md` vaut ici aussi.

- **On ne change rien hors de `pieuvre/`.** Le cœur, la carte, le Wi-Fi, le son, l'ensemble se compilent en place, depuis `../source/`. Un besoin ailleurs se dit, il ne se fait pas.
- **La maquette fait foi** : `maquette/reference/<état>-haut.png` et `-bas.png`, aux vrais pixels de la DS. `maquette/LISEZMOI.md` : les règles du dessin et quel dessin pour quelle situation. `maquette/planche.mjs` (`PAGES`) dit comment on arrive à chaque état. La changer : seulement avec l'accord de l'utilisateur, puis `node reference.mjs`.
- **Les dessins** (`maquette/dessins/`, `dessins-ds/`, `dessins-neufs/`) suivent `maquette/dessins/REGLES.md`. `dessins/` : copies des siens, jamais retouchées. `dessins-ds/` : fabriqués par `adapter.mjs`.
- **L'écran est en anglais**, en capitales, sans accent ; le reste (commentaires, commits, documents) en français.
- **Un cadre dit « la croix est ici »** : un seul par écran, aucun en haut. Un trait dessous : choisi ou allumé. Ambre en tirets : ça attend la mesure. Barré : coupé. La couleur dit la piste. Marges : 4 pixels pour les traits, 6 pour les mots, sur les deux écrans.
- **Sur la DS** : pas de virgule flottante dans un dessin, pas de lettre tracée quand elle peut être une image, un dessin animé à dix images par seconde au plus et 6 ms chacune, jamais plus de 10 ms sans `dessin_pause`. Les mesures et leur raison : `PLAN.md`, « Ce que la DS peut encaisser » ; le banc : `make -C pieuvre/banc`, puis `outils/mesurer.sh pieuvre/banc/banc-crayon.nds` quand la machine est calme.
- **Le crayon** : `source/trait/` (`trait.h`, `lettres.h`, `calcul.h`, `ecrans.h`, chacun son mode d'emploi en tête). Porter un dessin : `source/dessins/LISEZMOI.md`, le modèle est `iris.c`. `tables.c` et `lettres_images.c` sont fabriqués (`node outils/tables.mjs`, `node outils/lettres.mjs`) : ne pas les modifier à la main.
- **La pieuvre** : `source/dessins/poulpe.h`, la seule façon de la dessiner (tête, bras, yeux, poses, la petite qui se cache).
- **Les moments** (MUTE, CLEAR, SAVED… et les cartons de scène) : `source/moments/moments.h`, le mode d'emploi en tête. `films.c` est cuit d'après la maquette : `node outils/cuire.mjs` les recuit tous, dit leur taille, et explique en tête comment en ajouter un.
- **Les essais** : `make -C pieuvre/essais`, 0 échec ; comparer un écran à la maquette, et ce que disent les seuils : `essais/LISEZMOI.md`. Regarder la planche, toujours.
- **Un dessin montre ce qui joue vraiment** : `musique.js` est le morceau de démonstration de la maquette, pas une source.

Essais de la maquette : `cd maquette && node essai.mjs 6000 1` et `node reference.mjs --verifier`, 0 échec.
