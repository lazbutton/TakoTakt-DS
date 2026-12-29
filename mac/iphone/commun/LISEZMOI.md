# iphone/commun : les essais du dossier partagé (S651)

Le dossier « TakoTakt » d'iCloud Drive, que le Mac, l'iPhone et l'iPad partagent. **La règle est dans `mac/contrats/DOSSIER.md`** ; ce dossier-ci n'a que ses essais côté Swift et dans le simulateur, à part de ceux de l'app (`iphone.sh`, `essais/`).

## Où est le code

- `Atelier/Fichiers/Commun.swift` : le signet, `NSFileCoordinator`, ce qu'iCloud met de côté. Sans UIKit. `Aiguillage.swift` lui passe les demandes `commun.*`, sur leur propre file : un fichier qui descend ne retient pas l'enregistrement d'un autre morceau. `Feuilles.swift` ouvre le sélecteur de dossier.
- `app/src/pont-coque/coque.ts`, « DossierCommun » : ce que chaque demande promet. `pont-coque/fichiers.ts` : la loi. `pont/partage.ts` : le nom du second, le même que sur le Mac.
- L'écran : SONG › NEW, le bouton SHARED FOLDER (`app/src/interface/etabli/sections/song/`).

## Les essais

- `essayer.sh --essais` : `Commun.swift` sur le Mac, sans app, sur un dossier ordinaire (`essais.swift`). Quatre fils écrivent le même morceau à la fois et rien ne se perd ; un fichier retenu répond « attend » à temps, et rien ne s'écrit après coup ; un dossier déplacé est suivi, effacé il se dit perdu, revenu il sert de nouveau.
- `essayer.sh --simulateur` : l'app dans le simulateur, un dossier jetable du Mac à la place d'iCloud Drive (`parcours.js`). `mac.mjs` y écrit à la place du Mac ; là où `app/src/principal/morceaux.ts` existe, c'est l'app du Mac elle-même qui lit et qui écrit (`mac-app.mjs`). Un morceau du Mac s'ouvre, se change et revient ; changé par le Mac pendant que l'app était derrière, il se relit au retour ; changé des deux côtés, les deux restent ; au second lancement, l'app retrouve le dossier toute seule.
- La loi, sans app : `app/essais/unitaires/pont-coque-commun.test.ts`. L'écran : `app/essais/app/etabli-song.test.ts`.

## À savoir

- **Pas de droit iCloud** : l'utilisateur donne le dossier dans Fichiers, l'app en garde un signet dans ses réglages. Une app réinstallée ne l'a plus : il se choisit de nouveau. Un dossier déplacé ou renommé est suivi.
- **Chaque geste a sa coordination.** À notre nom (`filePresenter`), deux de nos écritures ne s'attendraient plus l'une l'autre : l'essai en perdait quinze sur cent.
- **Une écriture a trois secondes**, une lecture soixante (un morceau descend) ; la page laisse 3,5 s à tout le geste (`PATIENCE_POSER`), puis met le morceau dans le dossier de l'app et le dit. Chaque écriture tient sa propre tâche de fond, le temps que le morceau ait sa place, ici ou là.
- **Derrière, l'app ne surveille plus le dossier** (`Commun.guetter`) : figée, elle ferait attendre iCloud, qui demande à qui le surveille avant d'y toucher. Revenue devant, elle relit et surveille de nouveau.
- Un drapeau de lancement, `--commun <dossier>`, donne le dossier sans passer par le sélecteur : compilé dans le simulateur seulement.

## Pas vérifié

À faire l'iPhone en main, avec un Mac du même compte iCloud : le sélecteur de Fichiers et le signet d'un vrai dossier d'iCloud Drive ; le temps qu'un morceau met à passer de l'un à l'autre ; un morceau pas encore descendu, avec et sans réseau ; un vrai conflit d'iCloud ; la corbeille ; ce qu'iOS laisse de temps à une app qui passe derrière pendant une écriture.
