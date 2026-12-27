# feuilles/exporter : Exporter (S70)

D'après `feuille_export` de `outils/maquettes_grille.py` ; la planche est `grille/Exporter`. La barre (⌘E, le menu, « Exporter » de Jouer) l'ouvre par `modes/actions.ts`.

| Fichier            | Quoi                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `Feuille.svelte`   | les trois choix, le format et la fréquence, où, Annuler et Exporter                       |
| `Choix.svelte`     | un des trois choix : son rond, son titre, ce qu'il fait, sa durée                         |
| `format.svelte.ts` | le format et la fréquence gardés, les formats à montrer                                   |
| `plan.ts`          | sans écran : les durées, les fichiers des pistes, ce qui part au moteur, le chemin montré |
| `vue.ts`           | la feuille contre sa planche                                                              |

Ses textes et la liste des formats : `../../textes/exporter.ts`.

## Ce qu'elle demande au moteur

| Choix                       | Message                      | Ce qui s'écrit                                      |
| --------------------------- | ---------------------------- | --------------------------------------------------- |
| Le morceau entier           | `exporter_deroule`, `quoi` 0 | les scènes dans l'ordre, puis ce qui s'éteint       |
| La boucle                   | `exporter`, `mesures` 4      | un tour de quatre mesures, avec ce qui s'éteint     |
| Les pistes, une par fichier | `exporter_deroule`, `quoi` 1 | `1 Accords.wav` … `10 Réverbe.wav`, dans un dossier |

- **La durée dite** est celle du morceau (celle de Jouer : `dureeDuMorceau`) et des quatre mesures de la boucle au tempo du projet. Ce qui s'éteint à la fin rallonge le fichier, et la feuille ne le compte pas : le morceau des maquettes dure 139,35 s (« 2 min 19 »), son WAV 143,52 s, le temps que les échos et les réverbes se taisent.
- **Les fichiers des pistes** (`fichiersDesPistes`) : une piste qu'une coupure tait, qu'aucune scène ne joue ou qui n'a pas de pas n'a pas le sien ; un retour (Écho, Réverbe) a le sien dès qu'une piste ou un fût qui sonne y envoie. Un volume tout en bas n'est pas compté : le moteur, lui, n'écrit que ce qui sonne. L'essai de l'app compare les deux.
- **Les noms** (`nomsDesFichiers`) : la place de la piste puis son nom dans le projet (« 6 Acide »), les retours à la suite (« 9 Écho »). Avec moins de cinq pistes ou plus, le numéro suit les places. Le moteur, lui, nomme d'après la tranche (« 9 Piste 6 ») : la feuille envoie les noms avec sa demande, l'app fait écrire dans un dossier caché du dossier choisi, puis renomme quand le moteur a fini, avant qu'on ne l'annonce (`principal/canaux.ts`, `fichiers.ts`). Rien de ce qui était déjà dans le dossier sous un nom du moteur n'est touché. Ce que macOS refuserait dans un nom (`/`, `:`, les caractères de contrôle, un point au début) devient une espace, et un nom ne dépasse pas 200 octets (`pont/noms.ts`). Si le moteur tombe en plein export, le dossier caché reste.
- **La boucle pendant le déroulé** : le moteur prend les coupures de la scène qui joue (le sens d'`exporter`) ; à l'arrêt, celles du projet.

Un plugin du morceau qu'on n'entend pas (il manque, il ne se charge pas, il se charge encore) n'est pas dans le fichier, et le moteur n'en fait pas une erreur : la feuille le dit au-dessus des boutons (`atelier.plugins.muets`, S223).

## Où

La ligne « Dans » montre le chemin que propose l'app : `TakoTakt` dans Musique, sous un nom libre (jamais par-dessus un fichier), ou le dossier choisi en dernier. « Changer » ouvre la boîte de macOS : la confirmation d'écrasement y est celle de macOS, et ne vaut qu'une fois. La page n'envoie que des chemins que l'app lui a donnés (`principal/canaux.ts`, `fichiers.destination` et `fichiers.exporter`). En mode d'essai, `TakoTakt` est dans les données de l'essai, jamais dans la vraie Musique.

## Les formats

`EXPORTER.formats` (textes) : WAV 24 bits, 16 bits (S63) et 32 bits flottants. Le processus principal ne prend que ceux de cette liste. La planche n'en montre que deux : le 32 bits, fait pour un autre logiciel, paraît avec les pistes, et partout où il est déjà choisi (`formatsPour`). Trois choix tout le temps décaleraient la fréquence (sa zone passerait à 35 %).

Le format et la fréquence sont à l'app, gardés d'une fois sur l'autre (`fichier`, dans `format.svelte.ts`) ; le segment de la sortie de Mixer règle le même format.

## L'écart à la planche (grille/Exporter)

| Zone                        | Pixels différents | Pourquoi                                                                                              |
| --------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------- |
| Les pistes, une par fichier | 1,02 % (2 permis) | « sept fichiers » : les retours Écho et Réverbe sonnent, le moteur les écrit ; la planche en dit cinq |
| La boucle                   | 0,15 %            |                                                                                                       |
| Les neuf autres             | 0,00 %            |                                                                                                       |

Pendant un export : le bouton dit son avancée et ne part pas deux fois, « Annuler » devient « Fermer » (il ne l'arrêterait pas), et la barre le montre aussi. Fini sans erreur, la feuille se ferme ; raté, elle reste.
