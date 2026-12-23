# ressources : ce que le paquet ajoute à l'app

| Fichier        | Quoi                                                                                                                                                                                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `icone.icns`   | l'icône, fabriquée par `npm run icone` (`outils/icone.mjs`) : le logo (seize pads, ceux du T allumés), aux teintes de `teintes.css`, sur un carré arrondi de 824 dans 1024. L'image de 1024 de côté : `mac/build/icone/icone-1024.png` |
| `droits.plist` | les droits de la vraie signature, voir plus bas                                                                                                                                                                                        |

## Construire le paquet

`make -C mac moteur` puis, dans `mac/app/` :

- `npm run paquet` : `mac/build/paquet/publier/`, l'app et son DMG (`TakoTakt Atelier-0.0.0-arm64.dmg`), signés « ad hoc ». C'est la seule forme à publier.
- `npm run paquet -- --essai` : `mac/build/paquet/essai/`, la même app sans DMG, avec le fichier témoin `essais-permis` dans ses ressources. **Jamais publiée.** C'est la seule que les essais lancent.
- `npm run essai:paquet` : les deux, puis les essais de `essais/paquet/` (fenêtre cachée, moteur sans carte son).

Ce qu'il y a dedans : `Contents/Resources/app.asar` (l'app construite, sans ses cartes de sources) et `Contents/Resources/moteur/` (`atelier-moteur`, `atelier-apercu`). Le nom et l'identifiant sont `productName` et `atelier.identifiant` de `package.json`, et rien d'autre (les textes de l'interface qui nomment l'app sont à part). La version visée, macOS 13.0, est dite ici (`electron-builder.cjs`) et dans `mac/moteur/CMakeLists.txt`.

Les fusibles d'Electron : `RunAsNode`, `EnableNodeOptionsEnvironmentVariable` et `EnableNodeCliInspectArguments` coupés, `OnlyLoadAppFromAsar` et l'intégrité de l'archive allumés. Lire : `npx electron-fuses read --app "…/TakoTakt Atelier.app"`.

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

`droits.plist` (donné à l'app et à ses aides d'Electron, pas aux deux programmes du moteur) :

| Droit                             | Pourquoi                                                                                                                   |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `com.apple.security.cs.allow-jit` | V8, le JavaScript d'Electron, compile à l'exécution : sans lui, sous le temps d'exécution durci, l'app plante au lancement |

Rien d'autre : la sortie du son, Core MIDI et la carte de la DS n'en demandent pas (l'accès aux volumes amovibles se demande à l'utilisateur, voir `Info.plist`) ; pas de `disable-library-validation`, tout est signé par la même équipe. Ce droit n'a pas été éprouvé sous une vraie identité : un lancement après la signature le dira.
