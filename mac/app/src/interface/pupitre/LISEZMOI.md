# pupitre : la mini-fenêtre et ses dessins

Les 187 dessins du Pupitre (le contrôleur maison, une dalle de 128 × 64 points) en haute définition, dans une petite fenêtre de deux sur un, toujours devant. Elle montre ce qu'on fait ; quand on ne fait rien, elle regarde le morceau.

On l'ouvre par la pieuvre en haut à gauche, le menu View › Mini screen, ou ⌘6. On la prend n'importe où pour la déplacer, par un bord pour l'agrandir ; un clic passe à la vue suivante, deux la mettent en grand, puis en petit. À l'arrêt, la pieuvre suit la souris des yeux, où qu'elle soit dans l'app, et le clic la fait rire. Elle ne prend jamais le clavier. Sa place et sa taille se gardent (`mini.json`).

| Fichier           | Quoi                                                                                                                              |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `mini.svelte.ts`  | la fenêtre : l'ouvrir, la dessiner à chaque image, la souris, la fermer                                                           |
| `cadre.ts`        | son nom et sa taille, pour la page et pour l'app (`principal/mini.ts`)                                                            |
| `regie.svelte.ts` | ce qui passe, et quand : une page touchée, une annonce, un carton de scène, une vue, la pieuvre au repos ; et comment on enchaîne |
| `pages.ts`        | quel dessin montre quel réglage de l'app, avec ses vraies valeurs                                                                 |
| `suivi.ts`        | où elle regarde quand elle nous suit : la souris, ou le doigt sur l'iPad                                                          |
| `effets.ts`       | la même chose pour les effets : un dessin chacun, et le réglage de ses quatre molettes                                            |
| `morceau.ts`      | tire du projet ce que les dessins lisent : les notes, les coups, les scènes, en nombres et en mots                                |
| `lecture.ts`      | ce qu'ils lisent, sous les noms de la démonstration, et où en est la lecture ; ne connaît rien de l'app : l'iPad s'en sert aussi  |
| `dessin.ts`       | poser un dessin sur une toile, quelle qu'elle soit                                                                                |
| `projecteur.ts`   | sur celle de la mini-fenêtre : le dessin qui passe, le passage d'un à l'autre                                                     |
| `ecrans/`         | les dessins, apportés tels quels : **ne rien y changer à la main**                                                                |

L'iPad (`../../aquarium/`) montre la même chose, en plus grand : la régie, la lecture et les dessins sont les mêmes.

## Les dessins

Ils naissent à part, avec leurs outils (le rendu en points de la dalle, les contrôles, les planches). `node outils/pupitre.mjs <leur dossier>` les recopie ici et refait `ecrans/tous.js` ; seuls les `.d.ts` sont écrits à la main. Chacun est une fonction pure, `dessiner(toile, état, t)`, et une fiche : son titre, ses quatre molettes et leurs bornes, de quoi le dessiner sans rien savoir (`repos`). Ils pèsent un demi-méga : ils ne se chargent qu'à la première ouverture.

Le morceau de démonstration sur lequel ils ont été dessinés est `ecrans/musique.js`. `lecture.ts` porte les mêmes noms, mais dit le vrai ; ils l'importent par `morceau.ts`.

- **Le temps** : un dessin reçoit « t » en secondes à 140 et en tire son pas. On lui donne le pas du morceau remis en ces secondes-là (`secondes`), quel que soit le tempo.
- **Les rangs** : les pistes par rôle (accords, basse, arpège, mélodie, batterie), puis les autres. Un rôle sans piste prend un instrument qui reste.
- **Les notes** : celles de `Partition`, donc telles que le séquenceur les joue, dans une mesure qui glisse avec la lecture. Chaque rôle a l'étendue où il a été dessiné ; un dessin qui écrit le nom d'une note reçoit la vraie par son état.

## Lancer, arrêter, attendre

Ses yeux le disent (`lance-yeux`) : deux carrés qui deviennent deux triangles de lecture, et l'inverse ; à peine plus d'une seconde. L'utilisateur a voulu autre chose que le chat, « quelque chose de court avec les pieuvres », et des écrans d'attente où elle s'adresse à nous (27 décembre 2026). `ecrans/chat.js` reste, parce que d'autres dessins se servent de ses outils ; l'app ne le montre plus.

À l'arrêt, elle vient tout de suite : `veille-suit`, où elle suit la souris des yeux et rit quand on clique. Au bout de vingt-quatre secondes, elle passe à une autre occupation ; deux d'entre elles sont aussi pour nous, `veille-toc` (elle toque à la vitre) et `veille-buee` (elle dessine la lecture dans la buée). Un clic la ramène toujours à `veille-suit`.

## Un réglage de plus

- **Un effet de plus** : une ligne dans `EFFETS_DESSINES`, et son dessin. L'essai compare la table au registre.
- **Un module de plus** : un cas dans `pageDe`. Un réglage que rien ne montre rend `null`, et l'écran ne bouge pas.
- **Une opération de plus** (`modele/operations.ts`) : un cas dans `voirLOperation` et dans `motDe` ; le compilateur le réclame.

La régie ne demande rien à personne et personne ne l'appelle : elle lit `atelier`, `live` et `magasin`. L'opération qu'on vient de faire se lit dans `atelier.aAnnuler`, l'annulation et le rétablissement dans ce qui passe de l'un à l'autre.

Un dessin qui échoue ne passe plus (`regie.erreurs`, et le journal) ; le morceau, lui, continue. `essais/unitaires/pupitre.test.ts` les passe tous, chaque réglage à ses bornes et des morceaux au hasard, devant une toile qui refuse ce qui n'est pas un nombre.

## La fenêtre

La page l'ouvre par `window.open('about:blank', 'mini')` : elle partage son programme, donc rien ne voyage, et elle n'a pas de pont, donc rien à demander à l'app. `principal/mini.ts` ne permet que ce nom et cette adresse, une seule à la fois. C'est un panneau : il flotte au-dessus des apps en plein écran et de tous les bureaux. Elle part avec la grande, et avec la page si elle plante.

**Pas vérifié par un essai** : son allure à l'écran (les trois feux sous la souris, l'ombre, le flottement au-dessus d'une app en plein écran), parce qu'un essai ne montre jamais de fenêtre.
