# pistes : la bande des pistes

La troisième zone de la fenêtre à deux modes (S105 de `mac/PLAN-COMPO.md`), la même en Compo et en Live : huit places, comme les huit boutons du bas et les huit faders de l'APC mini, puis le général. D'après `pistes2`, `place`, `place_vide`, `place_general` et `menu_piste` d'`outils/maquettes_compo.py` ; ses planches : `compo/Compo`, `CompoCouper`, `CompoMenu`, `CompoReperes`, et `CompoAjouter` pour la feuille `feuilles/piste/`.

| Fichier                       | Quoi                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `Zone.svelte`                 | la carte, les places ou les tranches, le général ; glisser une place ; les flèches                          |
| `Tete.svelte`, `Scene.svelte` | combien de pistes, ce qui se tait et « Tout rendre », « Les faders », la scène de la boucle, « Mixage »     |
| `Place.svelte`                | une piste : son numéro, son nom, son son, son motif et la lecture, M et S, son fader et son niveau          |
| `PlaceLibre.svelte`           | une place libre : elle ouvre « Nouvelle piste »                                                             |
| `General.svelte`              | le général : son fader, ses deux voies, sa crête                                                            |
| `Niveau.svelte`               | le niveau d'une tranche, à part : c'est tout ce qui se redessine à chaque image                             |
| `Menu.svelte`, `Bec.svelte`   | le menu d'une place ; le bec d'une bulle                                                                    |
| `Points.svelte`               | le bouton « ··· » (S214), aussi celui des scènes                                                            |
| `geometrie.ts`                | la taille d'une place, où elle tombe, où se pose une bulle, où va une piste qu'on glisse (pur)              |
| `gestes.ts`                   | ce qu'on fait d'une piste, **sans l'écran** : les contrôleurs s'en servent aussi                            |
| `bande.svelte.ts`             | `bande` : la banque des faders, ceux qu'un contrôleur tient, le menu ouvert, la piste de plus qu'on demande |
| `vue.ts`, `pistes.test.ts`    | ses vues ; ses essais sans écran                                                                            |

Ses textes : `textes/compo-pistes.ts`, et `textes/simple-bande.ts` pour ce que S214 a ajouté. Ses essais à l'écran et au moteur : `essais/app/compo-pistes.test.ts` et `simple-bande.test.ts`.

## Ce qu'elle fait

- **Une place** : un clic la choisit (`lieux.choisirPiste`) ; un clic droit ouvre son menu ; la glisser la déplace, Échap y renonce. Toute la place se touche, sauf « ··· », M, S et le fader (en tranches, sauf ce qui s'y règle).
- **« ··· »** (S214), sur la piste choisie, ouvre le même menu que le clic droit, qui reste : au bout de la ligne du son, jamais de celle du nom, qu'il couperait dans une place serrée ; là, la valeur du fader, qui prend cette ligne, l'efface le temps qu'on la lise. Dans la bande en tranches, au même endroit (en une colonne, à droite du pano). Le tiroir du mixage n'a pas de menu de piste, donc pas de bouton. Il déborde de sa ligne sans la pousser : rien ne se déplace quand on choisit une autre piste.
- **Au clavier** : ← et → vont d'une place à l'autre, Option les mène avec la piste, Maj + F10 ouvre le menu.
- **M et S** passent par `couper` et `isoler` de `modes/tiroirs/mixage/pieces/gestes.ts`, qui appelle ceux de `modes/zones/scenes/matrice/gestes.ts` pour les cinq pistes qu'ils ont. **Ne pas appeler `couper` ni `isoler` de Jouer pour une piste de plus** : ils comptent en colonnes, et la colonne 8 est un fût de la batterie. Un kit, la batterie ou un autre, est seul aussi par un de ses fûts : son casque et « Tout rendre » les lèvent (`isolerLaPiste`).
- **Ce qu'on entend** : `bande.entendues` : `atelier.entendues` en lecture, les coupures seules à l'arrêt, où le moteur parlerait encore de la dernière scène.
- **« Tout rendre »** se montre dès qu'une piste est coupée ou seule, ou un retour écouté seul. Il rend aussi un fût écouté seul ; un fût coupé reste coupé : il se lit et se rend dans sa rangée.
- **« Les faders » sont des volumes** (S214) : hors Expert, leur choix ne se montre pas. Un contrôleur peut pourtant changer `bande.banque` (Shift et un bouton du bas de l'APC) : tant qu'elle n'est pas aux volumes, la tête de la bande (celle du tiroir aussi) dit laquelle, avec « Back to volumes ». En Expert, le choix revient : `bande.banque` est `live.banque`, celle de Jouer et de l'APC, gardée avec le projet. Il n'y en a pas d'autre. En « Macros », le fader de la place 3 est la troisième macro de la piste choisie, à sa teinte et sous son nom, sans niveau ; une place libre n'en montre pas (les huit sont dans le panneau du son).
- **Le repère de l'APC** dit ce que font les boutons du bas quand ce n'est pas « choisir » (couper, écouter seule, vider ou retirer ; « gardé » si Shift l'y a gardé) : `lieux.manettes.bas`. En Live ils coupent d'eux-mêmes, et il le dit.
- **La scène** est celle sur laquelle tourne la boucle : elle n'est pas au projet, rien ne s'annule. À l'arrêt elle change tout de suite, en lecture elle attend sa mesure. Elle se lit dans `magasin.position`, pas dans `lecture`, qui ne se redit que quand le pas change.
- **Le menu** est un popover : il garde le nom tapé quand on clique ailleurs ; teinter et déplacer le laissent ouvert, au-dessus de la place où est maintenant la piste.
- **De zéro à huit pistes** : une place libre par piste qui manque, chacune cliquable. Les places se suivent : demandée à la 8 quand cinq sont prises, une piste ira à la 6, et la feuille le dit.
- **Dans une petite fenêtre** (`serree`, un motif de moins de 82 de large, donc sous 1350 environ), M, S et la valeur ne tiennent pas côte à côte : le nom passe au-dessus du fader, et la valeur se lit à la place du son tant qu'on est sur le fader.

## Ce qu'elle coûte

Une note posée dans la grille change le projet, donc tout ce qui en dérive. Deux choses gardent la bande légère : chaque place relit ce qu'elle montre d'un coup, par `pose` (`../grille/pose.svelte.ts`), et n'est réveillée que s'il dit autre chose ; le motif en petit est fait de trois traits au plus par mesure (`traitsDuMotif`) au lieu d'un rectangle par note, comme `Miniature`. À 2560 × 1440, plus de 1 280 pads, une note par image (l'essai de cadence de `compo-grille`) : 2,3 à 2,4 fois le prix fixe d'une image sans la bande, 2,5 à 2,6 avec elle ; 2,7 avec `Miniature`, et l'essai, qui en permet 3, échouait sur une machine chargée. Depuis S113, une place est un bloc à part (`contain: layout`), que le navigateur garde dessiné, et son motif a son propre `pose` : une note posée ne relit rien d'autre d'elle. Les mesures d'aujourd'hui : `../grille/LISEZMOI.md`, « Le calcul par image ». Ce qui s'ajoute à une place se met dans son `pose`.

## En tranches

Quand `modes.taille.bande` vaut `'tranches'` (1920 × 1080 et au-delà, et les fenêtres étroites mais hautes), la zone montre les tranches du mixage (`../../tiroirs/mixage/`, son `LISEZMOI.md`) au lieu des places : `Piste`, puis `Sorties`. Tout le reste est à la zone et ne change pas : le menu, « Nouvelle piste », le glissé, les flèches, les repères de l'APC, `bande`. La marge du bas y est de 14 au lieu de 12, ôtée à la hauteur des tranches par la zone (`SOUS_LES_TRANCHES`) ; `disposer` y donne la largeur d'une tranche (`t.tranche`), sur laquelle se posent le menu, la feuille et le glissé.

## Pour S110 : en Live

La zone est la même. Ce qu'elle fait déjà quand `modes.mode` vaut `'live'` : un clic sur une place la coupe au lieu de la choisir (son étiquette le dit), les flèches vont d'une place à l'autre sans choisir, la scène ne se montre pas dans la tête (elles sont au-dessus). Le reste ne change pas : M, S, les faders, le menu, le glissé, les places libres. Une piste coupée par la scène s'éteint, et sa bulle le dit.

## Pour S111 : les contrôleurs

| L'action de S103               | Ici                                                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `banque`                       | `bande.banque = …` ; l'image la lit au même endroit                                                   |
| `demander` (une place, `null`) | `bande.demander(place)` ; l'image : `bande.nouvelle` (`{ place, sorte }`, la place telle que pressée) |
| `sorte`                        | `bande.montrer(sorte)`                                                                                |
| `creer`                        | `await creer(place, sorte, geste)` : la tranche, ou `null` ; choisit la piste et referme la feuille   |
| `vider`, `retirer_piste`       | `vider(tranche, geste)`, `retirer(tranche, geste)`                                                    |
| `doubler`                      | `doubler(tranche, geste)` : faux si le motif doublé ne tient pas en 64 pas                            |
| `couper`, `isoler`             | `couper(tranche)`, `isoler(tranche)` **basculent** : comparer d'abord à `estCoupee`, `estSeule`       |
| un fader tenu                  | `bande.tenus = [0, 3]` : comptés de 0, 8 pour le général ; la poignée se cerne de blanc               |

La reprise au passage est aux rôles (`modele/manettes/prises.ts`) : l'écran ne montre que qui tient quoi. Les coins blancs suivent `lieux.manettes.apc` et `reperes`. `couper` et `isoler` ne prennent pas de numéro de geste.

## Les écarts mesurés (24 décembre 2026)

| Vue (planche)                             | Zone                              | Pixels différents |
| ----------------------------------------- | --------------------------------- | ----------------- |
| `Pistes` (`compo/Compo`)                  | la bande entière, 1408 × 170      | 0,07 %            |
| `PistesCouper` (`compo/CompoCouper`)      | la bande entière                  | 0,05 %            |
| `PistesMenu` (`compo/CompoMenu`)          | le menu, 252 × 290                | 1,11 %            |
|                                           | les places, derrière lui          | 0,09 %            |
| `PistesReperes` (`compo/CompoReperes`)    | la bande et ses coins             | 0,65 %            |
| `PisteDePlus` (`compo/CompoAjouter`)      | « Nouvelle piste », 654 × 182     | 1,39 %            |
| `PisteDePlusPlace` (`compo/CompoAjouter`) | la place demandée, et la suivante | 0,00 %            |

Les 0,08 % sont ceux de la boucle (quatre notes à D, l'arpège sur les silences : `modes/LISEZMOI.md`). Le menu : « Déplacer à droite » est grisé pour la dernière piste, que la planche laisse vive ; le cadre du nom n'est blanc que dans une fenêtre qui a le focus. La feuille : voir la sienne.
