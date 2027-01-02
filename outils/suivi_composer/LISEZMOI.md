# La page de suivi de `mac/PLAN-COMPOSER.md`

Une ligne par fiche : son modèle, son effort, ce qu'elle attend, où elle en est, l'ordre qui la lance. La page est un artifact privé de l'utilisateur ; chaque session y écrit son propre document (`fiches/s804`), le pilote y note ce qu'il réunit. Comment écrire dedans : le plan, « Pour chaque session », point 6.

- **Le plan fait foi.** `python3 outils/suivi_composer/fabriquer.py` refait `fiches.js` d'après lui, et refuse un plan où deux fiches du même moment écrivent au même endroit, où une fiche en attend une qui n'existe pas, où un choix de l'utilisateur est oublié ou fait deux fois. `--voir` en montre le tableau.
- **Une fiche changée** : corriger le plan, refaire `fiches.js`, mettre l'artifact à jour. L'état des fiches, lui, est dans sa base et ne bouge pas.
