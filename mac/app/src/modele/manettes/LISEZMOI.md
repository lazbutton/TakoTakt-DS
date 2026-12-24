# manettes : ce que font l'APC mini mk2 et le MiniLab 3

Du TypeScript pur : ni écran, ni moteur, ni Electron, ni horloge. Tout s'importe de `modele/manettes/index`. Les faits sur les appareils, leurs sources et ce qui reste à vérifier à la main : `mac/contrats/MANETTES.md`. Les rôles sont ceux des planches `grille/Duo`, `Apc`, `Minilab`, `ComposerDuo`, `JouerDuo` et `Manettes`.

Les rôles de la fenêtre à deux modes (huit places, Compo et Live) sont dans `compo/`, avec leur `LISEZMOI.md` ; ceux d'ici servent la fenêtre d'aujourd'hui, et partent avec elle (S115).

**L'APC écrit, le MiniLab joue, et chacun garde son rôle, seul ou non.** Deux décisions de l'utilisateur ne se défont pas : aucun fût sur les pads du MiniLab, aucune tranche de piste sur ses faders. Un essai garde chacune.

| Fichier      | Quoi                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------ |
| `types.ts`   | les événements, l'image, les réglages, les actions, l'état                                       |
| `profils.ts` | `reconnaitre` : à quel appareil est un port ; `depuisOctets`, `SURFACE` : le lien avec le moteur |
| `apc.ts`     | l'APC : quel message est quel bouton, ses lumières                                               |
| `minilab.ts` | le MiniLab : pareil, et son écran                                                                |
| `roles.ts`   | ce que fait chaque commande ; brancher, débrancher, suivre                                       |
| `vues.ts`    | ce que montre chaque appareil : les rôles et les lumières lisent la même vue                     |
| `prises.ts`  | un fader qui se reprend au passage, une molette qui ne fait rien sauter                          |
| `gamme.ts`   | les sept gammes, la note d'un pad, ramener une note                                              |
| `palette.ts` | les 128 teintes de l'APC, la plus proche d'une autre                                             |
| `teintes.ts` | les teintes de l'app que prennent les pads                                                       |
| `essais/`    | un fichier par planche, un essai par ligne ; `maquettes.ts` : une petite app qui fait tout ça    |

## S'en servir

```ts
let etat = ETAT_NEUF;
const faire = ({ etat: e, actions }: Suite): void => {
  etat = e;
  for (const a of actions) executer(a); // l'app change
  etat = suivre(etat, image(), reglages); // et l'état l'apprend
};

const port = reconnaitre(nom); // { appareil: 'apc', port: 'notes' } ou null
faire(brancher(etat, 'apc')); // un port arrive
const ev = depuisOctets(port, octets, heure); // null : rien pour une manette
if (ev !== null) faire(recevoir(etat, image(), reglages, ev));
faire(debrancher(etat, 'apc')); // il s'en va : ce qu'il tenait se rend

const apres = lumieres(etat, image(), reglages).apc; // trente fois par seconde au plus
envoyer(ecartDesLumieres(avant, apres)); // seulement ce qui a changé ; avant undefined : tout
```

`PetiteApp` (`essais/maquettes.ts`) est cette boucle en entier, avec ce que fait chaque action.

- **L'app tient tout ce qui se voit** (la colonne, la page, le lieu, la banque des faders) : les manettes le demandent par une action, et le relisent dans l'image. Refaire l'image après chaque action : le second message d'un lot doit voir ce qu'a changé le premier.
- **`suivre` après tout changement** de l'app ou des réglages, même venu de la souris. Sans lui, un clavier qu'on détache garderait une piste d'avant.
- **`clavier(etat, image, reglages)`** dit la piste que joue le clavier, et si ses notes se ramènent dans la gamme : à redire au moteur quand cela change. Ses notes ne passent pas par ici ; elles reviennent par `note_jouee`, en `{ sorte: 'touche', piste, note, velocite }`, seulement celles d'un clavier MIDI.
- **Avec le moteur (S61)** : `SURFACE[appareil]` donne `canaux` et `controles` de `midi_surface` ; `depuisOctets` lit le `message` de `surface_midi` (son `heure` est en secondes, ici en ms) ; `clavier().ramene` va dans `midi_gamme`.
- **Tenir un pas et jouer** : la touche doit arriver ici avant le relâché du pad, sinon le pas se retire au lieu de prendre la note. Le moteur y veille (`mac/moteur/src/lien/LISEZMOI.md`, « L'ordre entre un pad et une touche ») : passer ce qu'il dit dans l'ordre où il le dit, sans rien retarder.
- **Un geste** : un même `geste` vaut une seule annulation. Il ne change pas tant que la même commande tourne ; c'est à l'app de le finir après un repos (800 ms dans `etat/claviers.svelte.ts`).
- **Ne plus utiliser un appareil** (la bascule des Réglages), ou fermer l'app : `debrancher`, puis envoyer `ADIEU[appareil]`.

## Ce que l'app donne

`Image` : le projet, le lieu, la colonne (0 à 7), la page, la banque, la grille des cinq pistes, le nom des sons, la lecture, la scène qui joue, celle qu'on a demandée, s'il y a de quoi garder, les quatre doses.

- `grilles[piste]` a **les rangées de l'écran**, comptées du bas : 8 pour la Batterie (le Kick en haut : `futDeRangee`), la Mélodie, l'Arpège ; 6 pour la Basse ; 4 pour les Accords, une note par voix. La garder tant que le projet est le même.
- `demandee` : la scène que quelqu'un a lancée et qui attend. Celle qui suivra d'elle-même n'en est pas une.
- `lieu` n'a que deux valeurs : Sculpter compte comme Composer, Mixer comme Jouer.

## Ce que l'app fait

| `faire`             | Champs                                     | Dans l'app                                                                                                                        |
| ------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `regler`            | `adresse`, `valeur`, `geste`               | `atelier.regler`, tel quel : volumes, panos, envois, macros, couper, isoler une piste, ce que joue une scène, le tempo            |
| `poser`, `retirer`  | `piste`, `pas`, `rangee`, `geste`          | le clic de Composer sur cette case ; retirer un pas déjà vide ne fait rien                                                        |
| `poser_note`        | les mêmes, `note`, `velocite`              | le pas prend cette note, comme la capture la pose (`etat/capture.ts`) ; Batterie : `note` est le fût ; Accords, Arpège : la force |
| `verrouiller`       | `piste`, `pas`, `cible`, `valeur`, `geste` | l'opération `verrouiller` ; `pas` est son rang (fût × 64 + pas)                                                                   |
| `choisir`           | `colonne`                                  | `pisteDeColonne`, `futDeColonne`                                                                                                  |
| `aller`             | `lieu`                                     | Composer ou Jouer                                                                                                                 |
| `page`              | `page`                                     | les huit pas montrés : la mesure regardée est `page / 2`                                                                          |
| `banque`            | `banque`                                   | ce que règlent les faders, à l'écran aussi                                                                                        |
| `octave`            | `piste`, `sens`                            | la grille de la piste montre une octave plus haut ou plus bas ; sans objet, rien                                                  |
| `lancer`            | `scene`                                    | la lancer                                                                                                                         |
| `lire`, `arreter`   |                                            | la lecture                                                                                                                        |
| `garder`            |                                            | `atelier.capturer()`                                                                                                              |
| `isoler_fut`        | `fut`                                      | ce que fait le casque d'un fût dans Jouer                                                                                         |
| `note`, `fut`       | `piste`, `note` ou `fut`, `velocite`       | `atelier.jeu` ; une note de `velocite` 0 se relâche                                                                               |
| `tenir`, `doser`    | `effet`, `dose` (0 à 1)                    | les effets du live ; `tenir` à 0 : lâché                                                                                          |
| `son`, `garder_son` | `piste`, `sens`                            | écouter le son d'à côté sans l'écrire, puis le garder                                                                             |
| `envoyer`           | `appareil`, `octets`                       | tout de suite, dans l'ordre                                                                                                       |
| `rallumer`          | `appareil`                                 | oublier ce qui a déjà été envoyé : tout repart                                                                                    |

## Les règles

- **Un pad allumé se retire, un pad éteint se pose.** La tenue d'une note est à la note. Un pas se pose à l'appui, se retire au lever, et seulement s'il n'a servi à rien d'autre entre-temps.
- **Un fader ne règle rien avant d'être passé sur la valeur**, ni après qu'elle a changé sans lui.
- **Une molette ne donne que son écart**, à l'échelle de ce qui reste de course.
- **Rien ne lève.** Un message inconnu, absurde, ou d'un appareil pas branché ne fait rien.
- **Les lumières ne dépendent que de l'état**, toujours dans le même ordre : 80 pour l'APC, 22 pour le MiniLab.

## Ajouter

- **Un numéro à corriger** : une constante d'`apc.ts` ou de `minilab.ts`. Sans toucher au code : `Reglages.appris`.
- **Un appareil** (la BCR32, S84) : son nom dans `NomAppareil`, son port dans `reconnaitre`, son fichier de profil, ses rôles dans `roles.ts`, un essai par ligne de sa planche.
- **Une ligne d'une planche** : son essai d'abord, à son nom.
