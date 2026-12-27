# manettes : ce que font l'APC mini mk2 et le MiniLab 3

Du TypeScript pur : ni écran, ni moteur, ni Electron, ni horloge. Tout s'importe de `modele/manettes/index`. Les faits sur les appareils, leurs sources et ce qui reste à vérifier à la main : `mac/contrats/MANETTES.md`. Les rôles sont ceux des planches `grille/Duo`, `Apc`, `Minilab`, `ComposerDuo`, `JouerDuo` et `Manettes`.

Les rôles (huit places, Compo et Live) sont dans `compo/`, avec leur `LISEZMOI.md` ; ici, ce qu'ils partagent : les profils des appareils, les événements, les teintes, les colonnes.

**L'APC écrit, le MiniLab joue, et chacun garde son rôle, seul ou non.** Deux décisions de l'utilisateur ne se défont pas : aucun fût sur les pads du MiniLab, aucune tranche de piste sur ses faders. Un essai garde chacune.

| Fichier      | Quoi                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------ |
| `types.ts`   | les événements, l'image, les réglages, les actions, l'état                                       |
| `profils.ts` | `reconnaitre` : à quel appareil est un port ; `depuisOctets`, `SURFACE` : le lien avec le moteur |
| `apc.ts`     | l'APC : quel message est quel bouton, ses lumières                                               |
| `minilab.ts` | le MiniLab : pareil, et son écran                                                                |
| `prises.ts`  | un fader qui se reprend au passage, une molette qui ne fait rien sauter                          |
| `gamme.ts`   | les sept gammes, la note d'un pad, ramener une note                                              |
| `palette.ts` | les 128 teintes de l'APC, la plus proche d'une autre                                             |
| `teintes.ts` | les teintes de l'app que prennent les pads                                                       |
| `essais/`    | les profils des deux appareils ; les rôles s'essaient dans `compo/essais/`                       |

## S'en servir

La boucle (brancher, recevoir, débrancher, les lumières) et ce que l'app fait de chaque action : `compo/LISEZMOI.md`. Avec le moteur : `SURFACE[appareil]` donne `canaux` et `controles` de `midi_surface` ; `depuisOctets` lit le `message` de `surface_midi` (son `heure` est en secondes, ici en ms).
