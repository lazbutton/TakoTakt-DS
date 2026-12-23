# Le départ (S68)

La planche `grille/Depart` : ce qu'on voit sans projet. Elle prend toute la fenêtre, sous la barre réduite.

## Quand il s'ouvre

- **Au lancement de l'app**, si la nouvelle interface est celle qui s'ouvre (`ouvrir.ts`, appelé par le `script module` de `Feuille.svelte`, que `fenetre/trouver.ts` charge avec la page). Pas quand on change d'interface par le menu, ni sur une page rechargée après un plantage.
- **Du menu du projet** : `ouvrirLeDepart()` demande d'abord quoi faire d'un projet modifié. **Personne ne l'appelle encore** : il faut une entrée dans les actions de `fenetre/Barre.svelte` et son texte.

Il se ferme dès qu'un autre projet arrive (⌘N, ⌘O, le menu, un clic) et par Échap, qui revient au projet ouvert.

## Ce qu'on y fait

- « Nouveau morceau », « Reprendre un morceau de la DS » (`feuilles/importer/`), « Ouvrir un fichier ».
- Les six derniers morceaux : un clic ouvre, le triangle ouvre et lance la lecture (`atelier.essayer` ne sait pas faire entendre un autre projet). Au clavier : ↑ ↓, Entrée, Espace.
- En bas, les contrôleurs branchés.

## Les fichiers

`Feuille.svelte` (la disposition), `Choix.svelte` (une grande entrée), `Vignette.svelte`, `recents.ts` (sans écran), `ouvrir.ts`, `vue.ts`. Textes : `textes/depart.ts`.

## Ce qui n'y est pas, et pourquoi

- **La date d'un récent** : le pont ne la donne pas (`Recent` n'a que le chemin, le nom, « présent »). L'écran la montre dès que `modifie` y sera (`principal/fichiers.ts` et `pont/api.ts`) ; d'ici là la colonne reste vide dans l'app.
- **Lire sans toucher aux récents** : le pont n'a que `rouvrir`, qui remonte en tête ce qu'il lit. On lit donc du plus ancien au plus récent, un à un, ce qui rend l'ordre (`aLire`). Une app quittée au milieu de la lecture le laisse mélangé. Un canal « lire » le réglerait.
- **La miniature** n'est pas celle de la planche : ses seize pads sont tirés de la musique du morceau (`vignetteDe`).
- « un .atelier » au lieu de « un .atelier ou un .sds » : la boîte d'ouverture n'accepte que `.atelier`. « le kit de départ » au lieu de « le kit Néon » : le projet neuf de l'app n'a pas ce kit.
- **Un projet modifié « abandonné » par `ouvrirLeDepart`** redemandera à l'action suivante : `atelier` ne retient pas l'abandon.
