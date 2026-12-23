# Le départ (S68)

La planche `grille/Depart` : ce qu'on voit sans projet. Elle prend toute la fenêtre, sous la barre réduite.

## Quand il s'ouvre

- **Au lancement de l'app**, si la nouvelle interface est celle qui s'ouvre (`ouvrir.ts`, appelé par le `script module` de `Feuille.svelte`, que `fenetre/trouver.ts` charge avec la page). Pas quand on change d'interface par le menu, ni sur une page rechargée après un plantage.
- **Du menu du projet** : `ouvrirLeDepart()` demande d'abord quoi faire d'un projet modifié. L'abandon se retient : ouvrir ou créer ensuite ne redemande pas (`atelier.laisserLaPlace`).

Il se ferme dès qu'un autre projet arrive (⌘N, ⌘O, le menu, un clic, un double-clic dans le Finder : `etat/recus.ts`) et par Échap, qui revient au projet ouvert.

## Ce qu'on y fait

- « Nouveau morceau », « Reprendre un morceau de la DS » (`feuilles/importer/`), « Ouvrir un fichier ».
- Les six derniers morceaux : un clic ouvre, le triangle ouvre et lance la lecture (`atelier.essayer` ne sait pas faire entendre un autre projet). Au clavier : ↑ ↓, Entrée, Espace.
- En bas, les contrôleurs branchés.

## Les fichiers

`Feuille.svelte` (la disposition), `Choix.svelte` (une grande entrée), `Vignette.svelte`, `recents.ts` (sans écran), `ouvrir.ts`, `vue.ts`. Textes : `textes/depart.ts`.

Les récents se lisent par `fichiers.regarder`, tous à la fois : leur ordre ne bouge pas, et l'on ouvre l'un d'eux sans attendre les autres. La date est celle du fichier (`Recent.modifie`).

## Ce qui n'y est pas, et pourquoi

- **La miniature** n'est pas celle de la planche : ses seize pads sont tirés de la musique du morceau (`vignetteDe`).
- « un .atelier » au lieu de « un .atelier ou un .sds » : la boîte d'ouverture n'accepte que `.atelier`. « le kit de départ » au lieu de « le kit Néon » : le projet neuf de l'app n'a pas ce kit.
