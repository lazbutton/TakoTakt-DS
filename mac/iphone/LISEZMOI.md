# iphone : l'Atelier sur l'iPhone et l'iPad

Une app en Swift, iOS 17 au moins, sans aucune dépendance : une vue web plein écran sur la page de l'Atelier, et le moteur du Mac compilé en bibliothèque, dans le même programme. Elle ne demande aucune permission ; le réseau ne sert qu'à chercher une mise à jour, quand on le demande (« Mettre à jour »).

## La lancer sur ton iPhone

1. Dans un terminal, à la racine du dépôt : `make -C mac iphone` (le moteur pour iOS, la page, la démo : quelques minutes la première fois).
2. Ouvrir `mac/iphone/Atelier.xcodeproj` ; dans « Signing & Capabilities » de la cible Atelier, choisir ton équipe (Xcode l'écrit dans le projet : ne pas committer cette ligne).
3. Brancher l'iPhone, le choisir en haut de la fenêtre, puis ⌘R. La démo s'ouvre : debout, les huit bras (`app/src/interface/bras/`) ; couché, le spectacle, ou l'établi si l'on choisit TOOLS dans LIVE › VIEW. Toucher ▶.

Tout tient à l'écran, sans défiler. L'établi (son `LISEZMOI.md`) a cinq sections (SONG, COMPOSE, SOUND, MIX, LIVE), les pistes à gauche, la bande à jouer en bas ; les bras (le leur) n'ont encore que TRACKS et SOUND.

Xcode ne refait ni le moteur ni la page : après un changement dans `mac/moteur/` ou `mac/app/`, reprendre à 1.

## Le banc : ton iPhone tient-il un morceau plein ?

1. Lancer l'app depuis Xcode (plus haut), puis l'arrêter (⌘.) et débrancher l'iPhone.
2. Appui long sur l'icône de l'app, « Bench », puis « Start ». Il joue à voix haute pendant sept minutes : laisser l'app devant, sans rien toucher.
3. Lire le verdict à l'écran. Le même texte est dans Fichiers › Sur mon iPhone › Atelier (« Bench … .txt »), et « Share » l'envoie.

Mode économie d'énergie éteint, sinon les nombres ne valent rien : le banc le dit. Ce qu'il mesure : `mac/moteur/src/embarque/LISEZMOI.md`.

## Mettre à jour

Une app installée une fois peut se mettre à jour toute seule, sans câble ni Xcode, comme TakoTakt DS sur l'iPhone : **appui long sur son icône, « Update »**, « Check », puis « Install ». Sa version s'y lit (« Working copy » pour une app construite par Xcode ou `iphone.sh`). Rien ne se cherche tout seul et rien ne se demande au lancement : la seule connexion part quand on touche « Check » (les releases publiques du dépôt, par l'API de GitHub), et iOS demande s'il faut installer. La recherche montre la version publiée la plus haute ; pour une copie de travail, toute version publiée se propose, même plus vieille que ce qu'on a compilé. Les morceaux restent : iOS remplace l'app et garde ses documents. L'app ne s'installe que sur un appareil du profil de signature, en mode développeur.

Publier, depuis le Mac (à la demande de l'utilisateur seulement : une IPA est un paquet, et publier est public) :

```bash
EQUIPE=<équipe Apple> mac/iphone/publier.sh
```

La version est le nombre de commits de HEAD, qui doit être propre et poussé. Le moteur, la page et la démo sont refaits, l'app est compilée en Release et signée, puis l'IPA et son manifeste partent dans la release `atelier-iphone-N` (sans devenir la « dernière » release du dépôt, qui reste celle de la DS). `--essai` prépare tout dans `mac/build/iphone/publier/` sans rien publier. L'IPA laisse lire ce que dit son profil : le nom de l'équipe et les identifiants de ses appareils. L'équipe n'est écrite nulle part dans le dépôt.

Au jour où ce fichier a été écrit, `publier.sh` **n'a jamais été lancé** : ni IPA construite, ni release, ni installation d'une version par l'app.

## Sans Xcode

- `make -C mac iphone` : tout, jusqu'à `mac/build/iphone/xcode/Build/Products/Release-iphoneos/Atelier.app`, pas signée.
- `mac/iphone/iphone.sh --simulateur` : l'app dans un simulateur sans fenêtre et sans un son. Il démarre « iPhone 14 Pro » (`SIMULATEUR=` pour un autre ; un seul simulateur à la fois sur la machine), pose l'app à neuf, la lance trois fois et l'éteint. Le parcours est `essais/parcours.js` : au premier lancement, la démo s'ouvre, se lit, et la position avance avec les trames du moteur ; un morceau posé dans le dossier de l'app s'ouvre par « Ouvrir avec » ; un export y arrive, et la feuille de partage s'ouvre. Au deuxième, le morceau revient, son tempo change, l'app passe derrière (le morceau s'enregistre tout seul) puis devant, la page tombe et se relève seule sur le morceau au tempo changé ; on change de piste et de section, et l'app est tuée derrière. Au troisième, elle repart de là ; un faux appel arrête la lecture, et sa fin ne la rend pas ; derrière, une partie en LOOP tourne encore, l'écran verrouillé l'arrête (le moteur s'endort) puis la relance ; et quand iOS reprend la page derrière, la musique continue, et la page ne se relève qu'au retour. La page est l'établi : le parcours lit ce qu'elle sait dans `window.etabliOuvert`. Après chaque lancement, il liste le dossier de l'app. Ce qu'il dit : `mac/build/iphone/simulateur-1.txt`, `-2.txt` et `-3.txt` ; ce qu'on voit : les `.png` du même nom et `simulateur-export.png` (la feuille de partage), à regarder. `VITE=1` : sans refaire le moteur ni la page.
- `mac/iphone/iphone.sh --marges` : ce qui ne se voit que dans la main (S450), dans le même simulateur, par `essais/marges.js` : encoche à gauche puis à droite, rien de ce qui se touche ou se dessine n'est hors des marges sûres ; TYPE ouvre le champ du nom, la page ne reste pas décalée une fois le clavier parti. Ce qu'il dit : `mac/build/iphone/marges.txt` ; les captures `marges-*.png`, à regarder. `VITE=1` : sans refaire le moteur ni la page.
- `mac/iphone/iphone.sh --commun` : le dossier partagé avec le Mac (S651), dans le même simulateur, par `essais/commun.js` ; un dossier jetable du Mac y tient lieu d'iCloud Drive, et `essais/commun.mjs` y écrit à la place du Mac (par l'app du Mac elle-même, là où `app/src/principal/morceaux.ts` existe). Un morceau du Mac s'ouvre, se change et revient ; changé par le Mac pendant que l'app était derrière, il se relit au retour ; changé des deux côtés, les deux restent ; au second lancement, l'app retrouve le dossier toute seule. Ce qu'il dit : `mac/build/iphone/commun-1.txt` et `-2.txt` ; les captures `commun-*.png`. `VITE=1` : sans refaire le moteur ni la page.
- `mac/iphone/iphone.sh --banc` : le banc dans le simulateur, trois secondes par morceau (`SECONDES=`), sans un son ; le texte et la capture dans `mac/build/iphone/banc.txt` et `banc.png`. Il prouve qu'il tourne et qu'il écrit son fichier : ses nombres sont ceux du Mac.
- `mac/iphone/iphone.sh --essais` : le tuyau, le dossier, le dossier partagé (quatre fils qui y écrivent à la fois), la loi de la vie de l'app et celle de la mise à jour (dont le manifeste qu'écrit `publier.sh`), sur le Mac, sans app (`essais/essais.swift`).
- `mac/iphone/iphone.sh --maj` : l'écran de mise à jour dans le simulateur, qui cherche tout de suite dans les releases publiques du dépôt (une connexion à GitHub) ; ce qu'il dit : `mac/build/iphone/maj.txt`, sa capture `maj.png`. `VITE=1` : sans refaire le moteur ni la page.
- `EQUIPE=<équipe Apple> mac/iphone/iphone.sh --signer`, puis `--installer`, l'iPhone branché par câble (`APPAREIL=<son identifiant>` pour passer par le Wi-Fi ou quand il y en a plusieurs). `--signer` laisse Xcode demander à Apple le profil qui manque, au nom de l'équipe. Passé par le Wi-Fi sur un iPhone 14 Pro le 28 décembre 2026.
- `mac/iphone/iphone.sh --preparer` : le moteur pour iOS, la page et la démo, sans l'app (`--preparer iphoneos` : sans le moteur du simulateur).

## Les fichiers

- `Atelier/Atelier.swift` : l'app. `Page.swift` : la vue web, et ce qui lui sert ses fichiers. `Coque.swift` : ce que la page demande, ce qu'on lui dit. `Moteur.swift` : le moteur, lancé et arrêté. `Tuyau.swift` : les octets entre les deux. `Dossier.swift` : le dossier de l'app. `Essai.swift` : le parcours, dans le simulateur seulement. `Raccourci.swift` : l'appui long sur l'icône (« Bench », « Update »).
- `Atelier/Fichiers/` : ce qui passe par le système (S411). `Aiguillage.swift` : ce que `Coque.swift` lui passe ; `Feuilles.swift` : le sélecteur de Fichiers et la feuille de partage ; `Recus.swift` : « Ouvrir avec » ; `DossierDePlus.swift` : renommer, faire un dossier, le chemin d'un export ; `Commun.swift` : le dossier partagé avec le Mac (S651), sans rien d'UIKit.
- `Atelier/Vie/` : devant, derrière, l'écran verrouillé, un casque (S452). `Vie.swift` : ce que le système fait à l'app, et l'ordre dans lequel la page et le moteur l'apprennent ; `EcranVerrouille.swift` : lire, arrêter et le nom du morceau, sur l'écran verrouillé, au centre de contrôle et aux boutons d'un casque ; `Loi.swift` : ce qui s'y décide, sans rien d'iOS, essayé sur le Mac.
- `Atelier/Banc/` : le banc de la charge (S404) et son écran. Il prend la place de la page, dont le moteur s'arrête : il n'y en a qu'un par app.
- `Atelier/Maj/` : la mise à jour (S460). `Versions.swift` : la loi (la dernière release, le manifeste, le lien), sans rien d'iOS, essayée sur le Mac ; `Maj.swift` : la recherche et l'installation ; `MajVue.swift` : l'écran, posé par-dessus la page, qui reste chargée.
- `publier.sh` : la release `atelier-iphone-N` (« Mettre à jour »).
- `Reglages.xcconfig` : l'identifiant, le nom, la version, l'iOS visé, chacun une fois. L'équipe n'y est pas.
- `Atelier.xcodeproj` : écrit à la main. Le dossier `Atelier/` y est synchronisé : un fichier ajouté se compile seul.
- `demo.mjs` : la démo de la DS en `.atelier`, faite par le code de l'app. L'app la pose dans son dossier au tout premier lancement, une seule fois.

## À savoir

- **La page ne se charge pas du disque.** Elle est faite de modules, et WebKit refuse un module de `file:`. `Page.swift` la sert sous `atelier://app/`, depuis le paquet de l'app. Cette origine tient d'un lancement à l'autre, donc `localStorage` aussi : la changer perdrait ce que la page y garde.
- **Le contrat est `app/src/pont-coque/coque.ts`** ; ce dossier-ci n'en est que l'autre bout. La vibration (`Vibration.swift`, S412) est courte, une par touche ; c'est la page qui sait si on l'a coupée.
- **Les morceaux** (S411) vivent dans Documents, que Fichiers montre (« Sur mon iPhone › Atelier »), un `.atelier` chacun. Un fichier choisi dans le sélecteur, ou donné par une autre app (Fichiers, AirDrop), y entre en copie ; touché dans le dossier de l'app, il s'ouvre sur place. Un export (`.wav`) s'y écrit, puis la feuille de partage propose de l'emporter. Un `.sds` de la DS s'importe par le moteur (`atelier_importer`), sans carte. Les sortes de fichier sont dans `Info.plist` : `.atelier` est à cette app, `.sds` et `.son` y sont seulement connus.
- **Le dossier partagé** (S651) se choisit dans SONG › NEW › SHARED FOLDER : iCloud Drive, puis « TakoTakt ». L'app en garde un signet dans ses réglages : pas de droit iCloud, rien à demander à Apple. Tout y passe par `NSFileCoordinator`, chaque geste avec le sien : à notre nom (`filePresenter`), deux de nos écritures ne s'attendraient plus, et l'essai en perdait quinze sur cent. Ses demandes ont leur file (`auCommun`) : un fichier qui descend ne retient pas l'enregistrement du morceau ouvert.
- **Un morceau s'enregistre tout seul** quand l'app passe derrière, et toutes les trente secondes : c'est la page qui l'écrit (`pont-coque/poser.ts`), et `Aiguillage.swift` lui garde cinq secondes de fond pour le faire.
- **Un seul paquet en vol.** Tant que la page n'a pas pris le précédent, la prise n'est pas lue ; elle ne retient que 64 Ko. Le retard ne grandit donc pas, et une app passée derrière ne remplit pas la mémoire : c'est le moteur qui jette sa position et ses niveaux.
- **La page tombe, le moteur aussi** : devant, elle se charge à neuf, demande un moteur neuf et rouvre le dernier morceau, tel qu'il s'est enregistré (le parcours le vérifie). Retombée dans les trente secondes, elle s'ouvre sans morceau : c'est peut-être lui. **Derrière**, iOS reprend volontiers son programme : si la musique joue, le moteur continue sans elle, et elle ne se relève qu'au retour, où la lecture s'arrête alors (le moteur est neuf).
- **Une seule fenêtre**, sur l'iPad aussi : un programme ne porte qu'un moteur.
- **Le moteur se lie comme une archive ordinaire** (`moteur/src/embarque/LISEZMOI.md`) : elle ne contient qu'un objet, donc rien ne s'en perd. Le parcours affiche le nombre de ses modules.
- **La page ne bouge pas sous le doigt** (S450) : ni rebond, ni défilement, ni zoom (`Page.swift`) ; le clavier parti, elle revient à sa place. Les gestes du système (les bords) demandent un second geste (`defersSystemGestures`) : un doigt qui joue près du bord ne quitte pas l'app du premier coup.
- **Le simulateur se tait toujours** : le moteur y met sa sortie à zéro (`ATELIER_A_ZERO`). `--avec-son`, donné à l'app, le rend.
- **Derrière, ne rien attendre de la page** (S452) : iOS fige son programme quand on ne la voit pas, même si l'app joue. Elle a cinq secondes pour lâcher ce qui est tenu et enregistrer ; ensuite, c'est le moteur qui joue, s'endort et tient la partie en LOOP, et Swift qui répond à l'écran verrouillé. Une chose de plus qui doit marcher derrière va dans le moteur ou dans `Vie/`, jamais dans la page.
- **Un appel arrête la lecture pour de bon** : rien ne la rend qu'un geste (`moteur/src/materiel/LISEZMOI.md`). Rien ne s'affiche sur l'écran verrouillé tant qu'on n'a rien lu depuis l'ouverture.

## Pas vérifié

**Le dossier partagé** (S651), à faire l'iPhone en main, avec un Mac du même compte iCloud : le sélecteur de Fichiers et le signet d'un vrai dossier d'iCloud Drive (le simulateur a pris un dossier du Mac) ; le temps qu'un morceau met à passer de l'un à l'autre ; un morceau pas encore descendu, avec et sans réseau ; un vrai conflit d'iCloud ; la corbeille.

**La vie de l'app** (S452), à faire l'iPhone en main : un vrai appel, accepté puis refusé (la musique s'arrête, et ne repart qu'en touchant ▶) ; Siri ; l'écran éteint une heure en jouant ; lire et arrêter depuis l'écran verrouillé et les boutons d'un casque, y compris une minute après l'arrêt, quand iOS a figé l'app ; un casque Bluetooth, qui se dit une fois ; ce que la musique d'une autre app devient. Le simulateur ne fige pas les programmes comme un iPhone : il ne dit rien de ce qui se passe après quelques minutes.

**La mise à jour** : jamais publiée ni installée depuis une release. L'écran et la recherche ont été vus dans le simulateur ; `itms-services`, la question d'iOS et le remplacement de l'app, jamais pour l'Atelier (TakoTakt DS s'en sert de la même façon, et l'a fait sur un iPhone 14 Pro).

**Sur un iPhone**, le 28 décembre 2026 : la signature et l'installation, la démo qui joue, et le banc (`moteur/essais/mesures/LISEZMOI.md`, « Sur un iPhone ») ont été faits sur un iPhone 14 Pro. Le toucher, l'écoute au casque, l'iPad : pas dits.

**Les feuilles du système** (le sélecteur de fichiers, la feuille de partage, AirDrop, S411) : rien ne sait toucher ces feuilles dans un simulateur sans fenêtre ; le parcours y prouve seulement que la feuille de partage s'ouvre, et joue « Ouvrir avec » par la même porte que le système (`Recus.recevoir`), pas par lui. iOS 17 : cette machine n'a que le simulateur d'iOS 26.5.
