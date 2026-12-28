# iphone : l'Atelier sur l'iPhone et l'iPad

Une app en Swift, iOS 17 au moins, sans aucune dépendance : une vue web plein écran sur la page de l'Atelier, et le moteur du Mac compilé en bibliothèque, dans le même programme. Elle ne demande aucune permission.

## La lancer sur ton iPhone

1. Dans un terminal, à la racine du dépôt : `make -C mac iphone` (le moteur pour iOS, la page, la démo : quelques minutes la première fois).
2. Ouvrir `mac/iphone/Atelier.xcodeproj` ; dans « Signing & Capabilities » de la cible Atelier, choisir ton équipe (Xcode l'écrit dans le projet : ne pas committer cette ligne).
3. Brancher l'iPhone, le choisir en haut de la fenêtre, puis ⌘R. La démo s'ouvre, à l'horizontal : l'app de l'iPhone ne se tient pas debout (l'iPad, si). Toucher ▶.

La page est l'établi (`app/src/interface/etabli/`) : tout tient à l'écran, sans défiler.

Xcode ne refait ni le moteur ni la page : après un changement dans `mac/moteur/` ou `mac/app/`, reprendre à 1.

## Le banc : ton iPhone tient-il un morceau plein ?

1. Lancer l'app depuis Xcode (plus haut), puis l'arrêter (⌘.) et débrancher l'iPhone.
2. Appui long sur l'icône de l'app, « Bench », puis « Start ». Il joue à voix haute pendant sept minutes : laisser l'app devant, sans rien toucher.
3. Lire le verdict à l'écran. Le même texte est dans Fichiers › Sur mon iPhone › Atelier (« Bench … .txt »), et « Share » l'envoie.

Mode économie d'énergie éteint, sinon les nombres ne valent rien : le banc le dit. Ce qu'il mesure : `mac/moteur/src/embarque/LISEZMOI.md`.

## Sans Xcode

- `make -C mac iphone` : tout, jusqu'à `mac/build/iphone/xcode/Build/Products/Release-iphoneos/Atelier.app`, pas signée.
- `mac/iphone/iphone.sh --simulateur` : l'app dans un simulateur sans fenêtre et sans un son. Il démarre « iPhone 14 Pro » (`SIMULATEUR=` pour un autre), pose l'app à neuf, la lance deux fois et l'éteint. Le parcours est `essais/parcours.js` : au premier lancement, la démo s'ouvre, se lit, et la position avance avec les trames du moteur ; un morceau posé dans le dossier de l'app s'ouvre par « Ouvrir avec » ; un export y arrive, et la feuille de partage s'ouvre. Au second, couché, le morceau revient, son tempo change, l'app passe derrière (le morceau s'enregistre tout seul) puis devant, et la page tombe et se relève seule, sur le morceau au tempo changé. La page est l'établi : le parcours lit ce qu'elle sait dans `window.etabliOuvert`. Après chaque lancement, il liste le dossier de l'app. Ce qu'il dit : `mac/build/iphone/simulateur-1.txt` et `-2.txt` ; ce qu'on voit : les `.png` du même nom et `simulateur-export.png` (la feuille de partage), à regarder. `VITE=1` : sans refaire le moteur ni la page.
- `mac/iphone/iphone.sh --marges` : ce qui ne se voit que dans la main (S450), dans le même simulateur, par `essais/marges.js` : encoche à gauche puis à droite, rien de ce qui se touche ou se dessine n'est hors des marges sûres ; TYPE ouvre le champ du nom, la page ne reste pas décalée une fois le clavier parti. Ce qu'il dit : `mac/build/iphone/marges.txt` ; les captures `marges-*.png`, à regarder. `VITE=1` : sans refaire le moteur ni la page.
- `mac/iphone/iphone.sh --banc` : le banc dans le simulateur, trois secondes par morceau (`SECONDES=`), sans un son ; le texte et la capture dans `mac/build/iphone/banc.txt` et `banc.png`. Il prouve qu'il tourne et qu'il écrit son fichier : ses nombres sont ceux du Mac.
- `mac/iphone/iphone.sh --essais` : le tuyau et le dossier, sur le Mac, sans app (`essais/essais.swift`).
- `EQUIPE=<équipe Apple> mac/iphone/iphone.sh --signer`, puis `--installer`, l'iPhone branché. **Écrits, jamais lancés.** `--signer` laisse Xcode demander à Apple le profil qui manque, au nom de l'équipe.

## Les fichiers

- `Atelier/Atelier.swift` : l'app. `Page.swift` : la vue web, et ce qui lui sert ses fichiers. `Coque.swift` : ce que la page demande, ce qu'on lui dit. `Moteur.swift` : le moteur, lancé et arrêté. `Tuyau.swift` : les octets entre les deux. `Dossier.swift` : le dossier de l'app. `Essai.swift` : le parcours, dans le simulateur seulement.
- `Atelier/Fichiers/` : ce qui passe par le système (S411). `Aiguillage.swift` : ce que `Coque.swift` lui passe ; `Feuilles.swift` : le sélecteur de Fichiers et la feuille de partage ; `Recus.swift` : « Ouvrir avec » ; `DossierDePlus.swift` : renommer, faire un dossier, le chemin d'un export.
- `Atelier/Banc/` : le banc de la charge (S404), son écran et l'appui long sur l'icône qui l'ouvre. Il prend la place de la page, dont le moteur s'arrête : il n'y en a qu'un par app.
- `Reglages.xcconfig` : l'identifiant, le nom, la version, l'iOS visé, chacun une fois. L'équipe n'y est pas.
- `Atelier.xcodeproj` : écrit à la main. Le dossier `Atelier/` y est synchronisé : un fichier ajouté se compile seul.
- `demo.mjs` : la démo de la DS en `.atelier`, faite par le code de l'app. L'app la pose dans son dossier au tout premier lancement, une seule fois.

## À savoir

- **La page ne se charge pas du disque.** Elle est faite de modules, et WebKit refuse un module de `file:`. `Page.swift` la sert sous `atelier://app/`, depuis le paquet de l'app. Cette origine tient d'un lancement à l'autre, donc `localStorage` aussi : la changer perdrait ce que la page y garde.
- **Le contrat est `app/src/pont-coque/coque.ts`** ; ce dossier-ci n'en est que l'autre bout. La vibration (`Vibration.swift`, S412) est courte, une par touche ; c'est la page qui sait si on l'a coupée.
- **Les morceaux** (S411) vivent dans Documents, que Fichiers montre (« Sur mon iPhone › Atelier »), un `.atelier` chacun. Un fichier choisi dans le sélecteur, ou donné par une autre app (Fichiers, AirDrop), y entre en copie ; touché dans le dossier de l'app, il s'ouvre sur place. Un export (`.wav`) s'y écrit, puis la feuille de partage propose de l'emporter. Un `.sds` de la DS s'importe par le moteur (`atelier_importer`), sans carte. Les sortes de fichier sont dans `Info.plist` : `.atelier` est à cette app, `.sds` et `.son` y sont seulement connus.
- **Un morceau s'enregistre tout seul** quand l'app passe derrière, et toutes les trente secondes : c'est la page qui l'écrit (`pont-coque/poser.ts`), et `Aiguillage.swift` lui garde cinq secondes de fond pour le faire.
- **Un seul paquet en vol.** Tant que la page n'a pas pris le précédent, la prise n'est pas lue ; elle ne retient que 64 Ko. Le retard ne grandit donc pas, et une app passée derrière ne remplit pas la mémoire : c'est le moteur qui jette sa position et ses niveaux.
- **La page tombe, le moteur aussi** : iOS reprend volontiers le programme d'une page quand l'app est derrière. Elle se charge à neuf, demande un moteur neuf et rouvre le dernier morceau, tel qu'il s'est enregistré en passant derrière (le parcours le vérifie). Retombée dans les trente secondes, elle s'ouvre sans morceau : c'est peut-être lui.
- **Une seule fenêtre**, sur l'iPad aussi : un programme ne porte qu'un moteur.
- **Le moteur se lie comme une archive ordinaire** (`moteur/src/embarque/LISEZMOI.md`) : elle ne contient qu'un objet, donc rien ne s'en perd. Le parcours affiche le nombre de ses modules.
- **La page ne bouge pas sous le doigt** (S450) : ni rebond, ni défilement, ni zoom (`Page.swift`) ; le clavier parti, elle revient à sa place. Les gestes du système (les bords) demandent un second geste (`defersSystemGestures`) : un doigt qui joue près du bord ne quitte pas l'app du premier coup.
- **Le simulateur se tait toujours** : le moteur y met sa sortie à zéro (`ATELIER_A_ZERO`). `--avec-son`, donné à l'app, le rend.
- **Pas encore là** : la veille quand l'app passe derrière sans jouer, l'écran verrouillé, un appel (S452 ; `Moteur.veiller` est prêt).

## Pas vérifié

Le son, le toucher, la signature et l'installation, la charge de la puce : il faut l'iPhone. De même le sélecteur de fichiers, la feuille de partage et AirDrop (S411) : rien ne sait toucher ces feuilles dans un simulateur sans fenêtre ; le parcours y prouve seulement que la feuille de partage s'ouvre, et joue « Ouvrir avec » par la même porte que le système (`Recus.recevoir`), pas par lui. iOS 17 : cette machine n'a que le simulateur d'iOS 26.5.
