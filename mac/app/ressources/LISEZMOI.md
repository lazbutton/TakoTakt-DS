# ressources : ce que le paquet ajoute à l'app

| Fichier        | Quoi                                                                                                                                                                                                                               |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `icone.icns`   | l'icône, fabriquée par `npm run icone` (`outils/icone.mjs`) à partir des trois dessins d'`icone/`. L'image de 1024 de côté : `mac/build/icone/icone-1024.png`                                                                      |
| `icone/`       | la pieuvre, d'un seul trait blanc sur un carré arrondi noir de 824 dans 1024 : `grande.svg` dès 128 points, `moyenne.svg` pour 32 et 64 (un trait plus gras, moins de vagues), `petite.svg` pour 16 (son propre dessin, sans yeux) |
| `droits.plist` | les droits de la vraie signature, voir plus bas                                                                                                                                                                                    |

## Construire le paquet

`make -C mac moteur` puis, dans `mac/app/` :

- `npm run paquet` : `mac/build/paquet/publier/`, l'app et son DMG (`TakoTakt Atelier-0.0.0-arm64.dmg`), signés « ad hoc ». C'est la seule forme à publier.
- `npm run paquet -- --essai` : `mac/build/paquet/essai/`, la même app sans DMG, avec le fichier témoin `essais-permis` dans son archive. **Jamais publiée.** Elle seule écoute les variables d'essai (`src/principal/mode.ts`).
- `npm run paquet -- --gardee` : `mac/build/paquet/gardee/`, celle à publier, sans témoin, mais qui finit au moment de créer sa fenêtre. **Jamais publiée.** C'est par elle que les essais regardent ce qu'une app publiée écoute.
- `npm run essai:paquet` : les trois, puis les essais de `essais/paquet/` (fenêtre cachée, moteur sans carte son).

Ce qu'une forme a de plus est dans `essais/paquet/formes/`, et entre dans l'archive par electron-builder : l'empreinte qu'il écrit dans l'`Info.plist` le couvre, et la signature couvre l'`Info.plist`. Un témoin posé à côté, ou ajouté à l'archive d'une copie, ne vaut rien.

Ce qu'il y a dedans : `Contents/Resources/app.asar` (l'app construite, sans ses cartes de sources) et `Contents/Resources/moteur/` (`atelier-moteur`, `atelier-apercu`, et `LICENCE-VST3.txt`, la licence MIT des interfaces de Steinberg que porte le moteur : son texte doit partir avec elles). Le nom et l'identifiant sont `productName` et `atelier.identifiant` de `package.json`, et rien d'autre (les textes de l'interface qui nomment l'app sont à part). La version visée, macOS 13.0, est dite ici (`electron-builder.cjs`) et dans `mac/moteur/CMakeLists.txt`.

Les fusibles d'Electron, tous dits dans `electron-builder.cjs`, avec leur raison : `RunAsNode`, `EnableNodeOptionsEnvironmentVariable`, `EnableNodeCliInspectArguments`, `EnableCookieEncryption` et `LoadBrowserProcessSpecificV8Snapshot` coupés ; `OnlyLoadAppFromAsar`, l'intégrité de l'archive et `GrantFileProtocolExtraPrivileges` allumés (sans ce dernier, l'interface, chargée de `file://`, reste vide). Le neuvième, `WasmTrapHandlers`, garde la valeur d'Electron. Lire : `npx electron-fuses read --app "…/TakoTakt Atelier.app"`.

`LSEnvironment`, dans l'`Info.plist`, ferme ce qu'aucun fusible ne ferme : le cache de code compilé que Node lit où dit `NODE_COMPILE_CACHE`, sans vérifier d'où il vient. macOS pose cette valeur après l'environnement de qui lance l'app (`open --env`). Lancée directement par son programme, l'app n'en est pas gardée. La clé d'`extendInfo` remplace celle d'Electron en entier : `MallocNanoZone` s'y redit.

Le programme principal a son UUID à lui (`outils/uuid.ts`), posé juste avant la signature. Celui d'Electron est le même dans toutes les apps faites avec la même version : l'Atelier avait celui de l'app Claude. macOS s'en sert pour tenir l'accès de chaque app au réseau local, et deux apps qui le partagent s'y mélangent (note technique TN3179 d'Apple). L'Atelier demande cet accès pour la DS et pour l'iPad. Lire : `dwarfdump --uuid`.

## L'installer sur ce Mac

Sur la demande de l'utilisateur seulement, et l'app fermée (`ps` le dit ; on ne la quitte pas à sa place).

1. Si `package-lock.json` n'a pas changé depuis l'installation des dépendances, `touch mac/app/node_modules/.installe` : les dates d'un worktree neuf font relancer `npm ci`, qui laisse Electron vide. Puis `make -C mac paquet FILS=2`.
2. `ditto` de l'app vers Applications sous un nom provisoire, `codesign --verify --deep --strict` ; l'ancienne à la corbeille (`/usr/bin/trash`) sous un nom qui dit sa date ; la nouvelle prend sa place.
3. Regarder quelle app macOS ouvrirait. Ce doit être celle d'Applications :

```
osascript -l JavaScript -e 'ObjC.import("AppKit"); $.NSWorkspace.sharedWorkspace.URLForApplicationWithBundleIdentifier("com.takotakt.atelier").path.js'
```

Sinon, c'est une forme d'essai lancée par une session, qui passe devant : `lsregister -u <son chemin>` la fait oublier sans rien effacer (`essais/paquet/formes.ts` dit où est ce programme).

## Ouvrir l'app téléchargée (signée « ad hoc »)

macOS refuse au premier lancement une app sans notarisation (`spctl --assess` dit « rejected »). Ce n'est pas vérifié à l'écran ; la marche à suivre attendue :

1. Ouvrir le DMG, glisser « TakoTakt Atelier » dans Applications.
2. Double-cliquer l'app : macOS dit qu'il ne peut pas vérifier le développeur. Cliquer « Terminé » (pas « Placer dans la corbeille »).
3. Réglages Système › Confidentialité et sécurité, en bas : « TakoTakt Atelier a été bloqué » → « Ouvrir quand même », puis le mot de passe.
4. Double-cliquer de nouveau, « Ouvrir ».

Sans les réglages, en ligne de commande, sur la copie installée :

```
xattr -dr com.apple.quarantine "/Applications/TakoTakt Atelier.app"
```

### Essayer sur un compte sans outils de développement

1. Construire le DMG (`npm run paquet`) et le copier sur une clé ou par AirDrop (il portera la quarantaine, comme un téléchargement).
2. Sur un autre compte du Mac (Réglages Système › Utilisateurs et groupes), sans Homebrew ni Xcode : suivre les quatre points ci-dessus.
3. Vérifier : la fenêtre s'ouvre, la pastille du moteur est verte ; « Importer de la DS » montre la carte (macOS demande l'accès aux volumes amovibles avec notre phrase), les deux écrans de la DS apparaissent ; la démo joue et s'entend ; un son de la sonothèque se charge ; enregistrer puis exporter marche.
4. Le double-clic (S48), qu'aucun essai ne fait pour de vrai : double-cliquer un `.atelier`, app fermée puis app ouverte ; clic droit sur un `.sds` › Ouvrir avec ; glisser l'un et l'autre sur l'icône du Dock. Une fois avec un projet modifié (la question vient d'abord), une fois l'app réduite dans le Dock.

## La vraie signature et la notarisation

À la première sortie, avec un compte Apple Developer. **Aucune session ne les lance.**

1. Une fois : le certificat « Developer ID Application » dans le trousseau, et un profil de notarisation :

```
xcrun notarytool store-credentials takotakt --apple-id VOTRE_ADRESSE --team-id VOTRE_EQUIPE --password MOT_DE_PASSE_D_APP
```

2. Construire et signer, `ATELIER_SIGNATURE` nommant le certificat. `outils/paquet.mjs` ajoute alors le temps d'exécution durci, l'horodatage et `droits.plist` :

```
ATELIER_SIGNATURE="Developer ID Application: VOTRE NOM (VOTRE_EQUIPE)" npm run paquet
```

3. Signer le DMG, le faire notariser, y agrafer le reçu :

```
cd ../build/paquet/publier
codesign --sign "Developer ID Application: VOTRE NOM (VOTRE_EQUIPE)" --timestamp "TakoTakt Atelier-0.0.0-arm64.dmg"
xcrun notarytool submit "TakoTakt Atelier-0.0.0-arm64.dmg" --keychain-profile takotakt --wait
xcrun stapler staple "TakoTakt Atelier-0.0.0-arm64.dmg"
spctl --assess --type open --context context:primary-signature -vv "TakoTakt Atelier-0.0.0-arm64.dmg"
```

Si la notarisation échoue : `xcrun notarytool log <identifiant> --keychain-profile takotakt`.

### Les droits

`droits.plist` (donné à l'app et à ses aides d'Electron ; qui en a : `outils/droits.ts`) :

| Droit                                   | Pourquoi                                                                                                                   |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `com.apple.security.cs.allow-jit`       | V8, le JavaScript d'Electron, compile à l'exécution : sans lui, sous le temps d'exécution durci, l'app plante au lancement |
| `com.apple.security.device.audio-input` | Enregistrer un micro ou une machine : sans lui, sous le temps d'exécution durci, macOS refuse l'entrée sans même demander  |

`droits-moteur.plist` donne ce second droit, lui seul, à `atelier-moteur` : c'est lui qui écoute. `atelier-apercu` n'en a aucun. La phrase que macOS montre est dans `NSMicrophoneUsageDescription` (`electron-builder.cjs`). Pas éprouvé : ni la permission ni ces droits, qui ne se jugent que dans l'app installée ; signée « ad hoc », elle redemandera sans doute à chaque version.

Rien d'autre : la sortie du son, Core MIDI et la carte de la DS n'en demandent pas (l'accès aux volumes amovibles se demande à l'utilisateur, voir `Info.plist`) ; pas de `disable-library-validation`, tout est signé par la même équipe. Éprouvé sous le temps d'exécution durci, « ad hoc » (`essais/paquet/ecoute.test.ts`) : avec ce droit l'app s'ouvre et le moteur, qui n'en a aucun, répond ; sans lui, elle ne s'ouvre pas. Pas éprouvé sous une vraie identité, où la vérification des bibliothèques compte aussi : un lancement après la signature le dira.
