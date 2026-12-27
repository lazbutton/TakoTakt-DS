# sons : la feuille des sons

La feuille des sons, **la seule hors Expert** (« au plus simple », S221), d'après `grille/Sons` : les rayons à gauche, la recherche, les caractères et les tuiles au milieu, le son tenu à droite. Elle s'ouvre par `lieux.ouvrir('sons')` : le nom du son en tête de la grille, le nom du son dans le panneau et dans le son en grand, « New track ». La feuille en grand (`feuilles/sons-complet/`) n'est qu'à Expert, par « The map » dans son en-tête.

| Fichier           | Quoi                                                                            |
| ----------------- | ------------------------------------------------------------------------------- |
| `Feuille.svelte`  | la feuille : l'en-tête, les trois colonnes, les touches, le tri et « Show »     |
| `Familles.svelte` | les rayons et leurs comptes                                                     |
| `Tuiles.svelte`   | les sons en quatre colonnes ; en tri, l'étoile des gardés et la croix des jetés |
| `Fiche.svelte`    | le son tenu : sa forme, ses huit macros, DS ou Poussé, les boutons              |
| `Forme.svelte`    | une forme en barres                                                             |
| `choix.svelte.ts` | `ChoixDeSon` : ce qui est tenu, écouté, choisi ou rendu                         |
| `trier.svelte.ts` | `Triage` : trier à l'oreille, d'un son au suivant                               |
| `choix.ts`        | les listes, les comptes, la marche des flèches (pur)                            |
| `formes.ts`       | les barres d'une forme et d'une variation (pur)                                 |
| `vue.ts`          | la vue « Sons » de la galerie                                                   |

Ses textes : `textes/sons-feuille.ts` et `textes/simple-sons.ts` (les siens et les lignes d'aide `AIDE`, clés `sons-…`). Ses essais : `essais/unitaires/grille-sons.test.ts`, `essais/app/grille-sons.test.ts` et `essais/app/simple-sons.test.ts` (les entrées, Expert, le tri, les tailles) ; `essais/app/compo-sons.test.ts` (le son choisi ou refusé est celui que le moteur tient, une fois la feuille fermée).

## Ce qu'elle fait

- **La liste** est celle de la piste (`sonotheque.pourLaPiste`) : la famille de sa sorte d'abord, les gardés en tête de chaque famille, les jetés cachés. « Show » : tous, ou les gardés seuls. Elle s'ouvre sur « Tous les sons ».
- **Écouter n'écrit rien.** Cliquer une tuile pose le son par `atelier.essayer` : on l'entend dans la boucle, ni le projet ni son historique ne changent. Annuler, la croix, Échap et un clic sur le voile rendent le son d'avant ; la détruire aussi (`sonotheque.rendre()`).
- **Choisir** (le bouton, Entrée ou un double clic) charge le son en une seule annulation et ferme.
- **Une ligne par son** : la version poussée d'un son de la DS n'a pas sa tuile, elle se choisit dans la fiche (DS | Poussé). Les comptes des familles la comptent : 265 sons en 208 lignes ; ceux du tri comptent des lignes.
- **Les kits ne vont qu'aux pistes qui sont des kits**, les instruments qu'aux autres : les rayons qui ne vont pas à la piste sont éteints.
- **Les variations ne sont pas ici** : c'est « Vary », au panneau du son. La grande feuille les montre toujours.
- **« Mes sons »** sont ceux de la Sonothèque (`localStorage`, clé `mes-sons`), comptés aussi dans « Tous les sons » et dans leur famille. On ne les garde ni ne les retire ici.
- Ouverte sur un son qui a deux versions, elle tient celle que joue la piste : la préférence de version de l'app (`localStorage`, pas le projet) la suit.

## Trier à l'oreille

« Sort by ear » : la liste prend l'ordre stable de `sonotheque.aTrier` (les jetés y restent, barrés), la recherche disparaît, chaque son joue dans la boucle. → le garde et passe au suivant, ← le jette et passe au suivant, ↑ ↓ passent sans décider ; une flèche tenue ne juge rien. Le compte dit les gardés, les jetés et ce qui reste, de la liste filtrée. Ce qui est jugé et où l'on en est sont à la Sonothèque (`sonotheque.tri`, gardé avec l'app) : rouvert, le tri reprend là où l'on s'était arrêté. « Done » rend la liste ; les jetés en sortent. Trier n'écrit pas le projet : fermer rend le son d'avant.

## Au clavier

La recherche garde le focus, clics compris (en tri, c'est la feuille).

- ↑ ↓ : d'une rangée ; ← → : d'un son. Chacune écoute. Avec du texte dans la recherche, ← → y déplacent d'abord le curseur.
- En tri : ← → jugent, ↑ ↓ passent.
- ↵ choisit, Échap annule.

## Contre la planche

La planche `grille/Sons` est d'avant « au plus simple » : elle relève l'écart sans plus juger (l'anglais, le tri, « Show », la fiche sans variations). `node outils/galerie.ts --grille Sons` la montre à côté de la feuille ; les tailles de fenêtre et le tri sont photographiés par `essais/app/simple-sons.test.ts`.

## Repris d'avant

Importé tel quel : `sonotheque` (écouter, charger, rendre, la version poussée, le tri, « Mes sons »), `catalogue.ts` (les filtres), `nomSansVariation` de `charger.ts`, les noms des familles et des caractères de `textes/sonotheque`. `formes.ts` sert aussi aux pads de la grande feuille.

## Pour la feuille en grand

`ChoixDeSon`, `choix.ts`, `formes.ts`, `Forme.svelte`, `Familles.svelte`, `Tuiles.svelte` et `Fiche.svelte` s'importent. `ChoixDeSon` tient tout l'état : une feuille n'a qu'à le créer (sans rien, tous les sons et le rayon du son de la piste ; `source` et `rayon` le changent), l'appeler `commencer(lieux.feuille?.pour)`, et rendre le son quand elle part.
