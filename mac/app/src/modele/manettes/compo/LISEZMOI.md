# compo : ce que font l'APC mini et le MiniLab 3 dans la fenêtre à deux modes

Du TypeScript pur : ni écran, ni moteur, ni horloge, ni projet. Tout s'importe de `modele/manettes/compo/index`. Les rôles sont ceux des planches `compo/CompoDuo`, `CompoApc`, `CompoMinilab`, `CompoReperes` et `CompoGrandMelodie` (S103 de `mac/PLAN-COMPO.md`) ; S111 les branche à l'app. Devant un kit, ceux de `batterie/DrumsDuo` (S330 de `mac/PLAN-BATTERIE.md`). Les faits sur les appareils : `mac/contrats/MANETTES.md`.

**L'APC écrit et mène les pistes, le MiniLab joue et règle le son.** Chacun garde son rôle, seul ou non. Un bouton de droite tenu, une piste pressée : rien ne change de mode. Deux décisions de l'utilisateur ne se défont pas : aucun fût sur les pads du MiniLab, aucune tranche de piste sur ses faders. Un essai garde chacune.

| Fichier            | Quoi                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------- |
| `types.ts`         | l'image, les réglages, les actions, l'état                                                                      |
| `vues.ts`          | ce que montre chaque appareil : les places, le rôle des boutons du bas, la case d'un pad, ce que règle un fader |
| `roles.ts`         | brancher, débrancher, recevoir                                                                                  |
| `roles-apc.ts`     | l'APC : à droite, en bas, les faders, les pads                                                                  |
| `roles-minilab.ts` | le MiniLab : le son, le live, Shift et un pad                                                                   |
| `pas.ts`           | les deux mains : une touche ou une molette sur les pas que l'APC tient                                          |
| `lumieres.ts`      | les lumières des deux appareils, et l'écran du MiniLab                                                          |
| `teintes.ts`       | les huit teintes d'une piste, et la leur dans la palette de l'APC                                               |
| `etat.ts`          | l'état au repos, et ce qui le change                                                                            |
| `essais/`          | un fichier par planche, un essai par ligne ; `maquettes.ts` : une petite app qui fait tout ça                   |

De `../`, il prend les messages des appareils (`apc.ts`, `minilab.ts`), `palette.ts`, `prises.ts`, `gamme.ts`, `profils.ts`, `teintes.ts` et les types de `types.ts` ; rien de `roles.ts` ni de `vues.ts`.

## S'en servir

```ts
let etat = ETAT_NEUF;
const faire = (s: Suite): void => {
  etat = s.etat;
  for (const a of s.actions) executer(a); // l'app change
};

faire(brancher(etat, 'apc')); // un port arrive (reconnaitre)
const ev = depuisOctets(port, octets, heure); // null : rien pour une manette
if (ev !== null) faire(recevoir(etat, image(), reglages, ev)); // l'image, refaite à chaque événement
faire(debrancher(etat, 'apc')); // il s'en va : ce qu'il tenait se rend

const apres = lumieres(etat, image(), reglages).apc; // trente fois par seconde au plus
envoyer(ecartDesLumieres(avant, apres)); // seulement ce qui a changé ; avant undefined : tout
```

Ce qui change par rapport aux rôles d'avant :

- **Plus de `suivre`** : les pads suivent toujours l'écran, et une seule piste est choisie pour tous. `Reglages` n'a donc plus `padsSuivent` ni `lies` ; l'objet d'avant convient tel quel.
- **Une place va de 1 à 8**, partout où un champ s'appelle `place` ou `choisie`. `places[0]` est la place 1. Les pas, les pages, les rangées, les scènes, les fûts se comptent de 0.
- **L'image ne contient pas le projet** : seulement ce qui se voit. Une piste y est une place, une tranche, et ses quelques réglages.
- **Ce que seule l'APC montre est dans l'état** (la vue Notes, son octave, le rôle gardé en bas) et s'oublie quand on la débranche. L'écran le lit : `roleDuBas(etat, mode)`, `vueDesPads(etat, image)`, `cadreDesPads(etat, image)` (les coins blancs), `etat.apc.tenus` (le pas tenu), `etat.apc.shift`.
- **Un seul geste pour plusieurs pas** : les actions d'une touche ou d'une molette sur plusieurs pas portent déjà le même `geste`.

## Ce que l'app donne : `Image`

| Champ                             | Quoi                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mode`                            | `compo` ou `live`                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `places`                          | huit, de gauche à droite ; `null` : libre. Pour chaque piste : `tranche`, `sorte`, `nom`, `son` (celui qu'on essaie compris), `teinte`, `coupee`, `seule`, `vide` (aucun pas ne joue), `volume`, `pano`, `echo`, `reverbe` (dans leur unité)                                                                                                                                                                                                                                 |
| `choisie`                         | la place de la piste choisie ; `null` : aucune piste                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `grille`                          | celle de la piste choisie : `rangees` de l'écran, `premiere` (celle que tient le bas des pads), `longueur` du motif, `notes`, `verrous` par rang de pas                                                                                                                                                                                                                                                                                                                      |
| `macros`                          | les huit de la piste choisie                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `kit`                             | la piste choisie si elle est un kit, sinon `null` : sa `place`, sa `tranche`, son `volume`, le fût `choisi`, l'`onglet` du panneau (`fut`, `kit`), combien de `kits` d'usine, `enScenes` (la batterie de la tranche 4), et ses huit `futs`, le Kick en premier : `nom`, `son`, `coupe`, `seul`, `longueur` (jamais 0), `huit` molettes, `menes` (ce que règle son fader dans chaque banque), `kit` d'usine d'où vient son son, `racine` (la touche qui le joue à sa hauteur) |
| `scenesDesFuts`                   | en Live, les scènes par fût ouvertes à l'écran : le `kit`, et pour chaque scène si chaque fût y joue ; `null` : fermées                                                                                                                                                                                                                                                                                                                                                      |
| `choisis`                         | les pas choisis ensemble ; **à vider quand la piste change**                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `page`, `banque`                  | les huit pas des pads ; ce que règlent les faders                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `general`                         | le volume du général                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `nouvelle`                        | la piste de plus qu'on demande : `place`, telle que demandée, et `sorte` montrée                                                                                                                                                                                                                                                                                                                                                                                             |
| `tonalite`                        | `tonaliteDe(projet)` de `../gamme`                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `lit`, `scene`, `demandee`        | la lecture ; la scène qui joue, celle qu'on a demandée et qui attend                                                                                                                                                                                                                                                                                                                                                                                                         |
| `scenes`                          | une liste par scène du morceau : la piste de chaque place y joue-t-elle ?                                                                                                                                                                                                                                                                                                                                                                                                    |
| `aGarder`, `aAnnuler`, `aRefaire` | y a-t-il de quoi ?                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `doses`                           | les quatre effets dosés                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

`rangees` vaut 8 (Batterie, le Kick en haut ; Mélodie ; Arpège), 6 (Basse), 4 (Accords, une note par voix), 15 pour une mélodie sur deux octaves. Au-delà de 8, `premiere` dit l'octave que tiennent les pads : 0 ou 7.

## Ce que l'app fait : `Action`

`P` : `place` et `tranche` de la piste visée. `G` : `geste`, un même numéro vaut une seule annulation.

| `faire`                                 | Champs                                       | Dans l'app                                                                                            |
| --------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `regler`                                | `adresse`, `valeur`, G                       | `atelier.regler`, tel quel : un fader, une macro, le tempo                                            |
| `choisir`                               | P                                            | la piste choisie                                                                                      |
| `couper`, `isoler`                      | P, `coupee` ou `seule` (à atteindre), G      | `couper`, `isoler` de `modes/zones/pistes/gestes.ts`, qui basculent : comparer d'abord                |
| `couper_fut`, `isoler_fut`, `vider_fut` | P, `fut`, G                                  | `fut_jeu.muet`, `fut_jeu.solo`, les frappes d'un fût                                                  |
| `choisir_fut`, `regler_le_kit`          | P, `fut`                                     | `futs.choisir` ; l'onglet « Kit »                                                                     |
| `prendre_fut`                           | P, `fut`, `kit`, G                           | ce fût prend le son qu'il a dans ce kit d'usine                                                       |
| `scenes_des_futs`, `scene_fut`          | `ouvertes` ; `scene`, P, `fut`, `joue`, G    | `futs.scenes` ; `scene.fut1` à `fut8`                                                                 |
| `rouler`, `energie`                     | `tranche`, `fut`, `pas` (0 : lâché) ; `dose` | `live.rouler`, `live.energie`                                                                         |
| `son_fut`, `garder_fut`                 | P, `fut`, `sens`                             | écouter le son d'à côté de ce fût, puis le garder                                                     |
| `vider`, `retirer_piste`                | P, G                                         | les opérations de S101                                                                                |
| `demander`                              | `place`, ou `null`                           | ouvrir la feuille « Nouvelle piste » pour cette place ; `null` : la refermer                          |
| `sorte`                                 | `sorte`                                      | la sorte montrée ; jamais une seconde batterie                                                        |
| `creer`                                 | `place`, `sorte`, G                          | la créer avec son premier son, la choisir, refermer la feuille                                        |
| `poser`, `retirer`                      | P, `pas`, `rangee`, G                        | un clic sur cette case ; retirer ôte tout ce que porte le pas, verrous compris, même sans note        |
| `poser_note`                            | les mêmes, `note`, `velocite`                | le pas prend cette note, comme la capture ; Batterie : `note` est le fût ; Accords, Arpège : la force |
| `verrouiller`                           | P, `rang`, `cible`, `valeur`, G              | l'opération `verrouiller` ; `rang` : fût × 64 + pas pour un kit                                       |
| `choisir_pas`                           | P, `pas` (une liste de cases)                | les pas choisis sont ceux-là, et eux seuls ; vide : aucun                                             |
| `doubler`                               | P, G                                         | le motif recopié à sa suite ; la `page` qui suit montre la copie                                      |
| `page`, `banque`                        | `page` ; `banque`                            | ce que montrent les pads ; ce que règlent les faders                                                  |
| `octave`                                | P, `sens`                                    | sur quinze rangées, l'autre octave (`premiere`) ; sinon la grille monte ou descend ; sans objet, rien |
| `aller`                                 | `mode`                                       | Compo ou Live                                                                                         |
| `annuler`, `refaire`                    |                                              |                                                                                                       |
| `garder`, `lire`, `arreter`             |                                              | capturer ; la lecture                                                                                 |
| `lancer`                                | `scene`                                      | la lancer                                                                                             |
| `scene`                                 | `scene`, P, `joue`, G                        | cette piste joue, ou non, dans cette scène                                                            |
| `tenir`, `doser`                        | `effet`, `dose`                              | `live.doser` ; `tenir` à 0 : lâché                                                                    |
| `note`, `fut`                           | `tranche`, `note` ou `fut`, `velocite`       | `atelier.jeu` ; une note de `velocite` 0 se relâche, un fût se frappe                                 |
| `son`, `garder_son`                     | P, `sens`                                    | écouter le son d'à côté sans l'écrire, puis le garder                                                 |
| `envoyer`, `rallumer`                   | `appareil`, `octets`                         | tout de suite, dans l'ordre ; oublier ce qui a été envoyé                                             |

## Les règles

- **Un pad allumé se retire, un pad éteint se pose.** Un pas se pose à l'appui, se retire au lever, et seulement s'il n'a servi à rien d'autre et que les pads le montrent encore.
- **Un bouton de droite tenu** (CLIP STOP, SOLO, MUTE, SELECT) change ce que font les boutons du bas et les pads, le temps qu'on le tient. Le dernier pressé décide. Lâché sans avoir servi, CLIP STOP annule, SELECT oublie les pas choisis ; dès qu'une piste ou un pad a été pressé, même pour rien, le lâcher ne fait plus rien.
- **Avec Shift, un bouton de droite fait pareil**, sauf CLIP STOP (refaire), SOLO et MUTE (garder le rôle en bas). En Live, où ces boutons lancent les scènes, c'est par Shift qu'on les retrouve.
- **SELECT tenu, les pas choisis sont sous la main** : une touche, une molette les change tous. Lâché, ils restent choisis à l'écran et la molette revient aux macros : jouer ne réécrit jamais des pas oubliés. Un autre SELECT commence un autre choix.
- **Un fader ne règle rien avant d'être passé sur la valeur**, ni après qu'elle a changé sans lui, ni quand une autre piste vient à sa place. **Une molette ne donne que son écart.**
- **Rien ne lève**, et les lumières ne dépendent que de l'état et de l'image, toujours dans le même ordre : 80 pour l'APC, 22 pour le MiniLab.

Les boutons du bas (rouges) : la piste choisie ; la place demandée clignote ; MUTE ou SOLO tenu ou gardé, le M ou le S de chaque place ; CLIP STOP tenu, celles qui ont un motif, et une piste vide clignote (l'appui la retirerait) ; Shift tenu, ce que règlent les faders. Ceux de droite (verts) : celui qu'on tient, un rôle gardé clignote, REC ARM quand il y a de quoi garder, SELECT quand des pas sont choisis, DRUM ou NOTE, STOP ALL en lecture ; en Live, la scène.

## Devant un kit

Rien de ce qui suit ne vaut pour une autre piste : `Image.kit` y est `null`.

- **Les pads sont les huit lignes**, chacune à sa longueur : après la fin d'un fût plus court, ses premiers pas se redisent, plus pâles, et le pad mène à celui qu'il redit. Toucher un pad choisit son fût.
- **DRUM, pressé aux pas, entre dans le kit et en sort** (`etat.apc.dansLeKit`, la tranche ; il clignote). Le bas et les huit faders sont alors aux fûts, le neuvième au kit : `kitEnMain(etat, image)`. En Live, c'est l'écran qui le dit (`scenesDesFuts`), et Shift + DRUM l'ouvre ou le ferme.
- **NOTE** : une rangée par fût, quatre forces puis quatre roulements tenus. **Shift + NOTE** : une rangée par kit d'usine. Un second pad de la même rangée change le pas du roulement ; levé, le premier reprend.
- **Les molettes** (`moletteDe`) sont celles du fût, ou les macros quand le panneau est à « Kit » ; toucher la piste en bas y mène. Une frappe tenue, elles verrouillent toujours les huit de son fût.
- **Ce que l'app prend au clavier** (`surfaceDuMinilab`) : la bande, tant que la piste est un kit ; toutes les touches, tant qu'une frappe est tenue, parce que le moteur ne dit d'elles que leur fût. La note est un verrou de `fut_huit.accord`, compté depuis `racine`.
- **La bande va droit où le doigt se pose**, et ne vaut 0 qu'à cinq crans du milieu.

## Ajouter

- **Un numéro à corriger** : dans `../apc.ts` ou `../minilab.ts`. Les lumières prennent les leurs dans l'adieu de chaque appareil : rien n'est recopié ici.
- **Une teinte qui déplaît à l'œil** : `FORCEES` de `teintes.ts`.
- **Une ligne d'une planche** : son essai d'abord, à son nom. `essais/profils.test.ts` lit les planches dans leur générateur, et réclame l'essai d'une ligne de plus.
