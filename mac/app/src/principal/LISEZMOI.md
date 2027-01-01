# principal : le processus principal d'Electron

Il ouvre la fenêtre, tient le moteur, lit et écrit les fichiers. La fenêtre n'est pas à croire : elle demande par le pont (`../pont/`), et tout est vérifié ici.

| Fichier                        | Quoi                                                                                                                                                                  |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `principal.ts`                 | l'app : la fenêtre (barre cachée, 1440 × 900 la première fois), l'ordre de départ et d'arrêt, la page rechargée si elle plante (3 fois au plus)                       |
| `fenetre.ts`, `place.ts`       | la fenêtre retrouvée (taille, place, plein écran) et le grossissement ; `place.ts` : les lois, sans Electron                                                          |
| `mini.ts`                      | la mini-fenêtre du Pupitre : la seule que la page puisse ouvrir ; un panneau, sa place gardée                                                                         |
| `moteur.ts`                    | le moteur : lancé, surveillé, relancé, arrêté                                                                                                                         |
| `canaux.ts`                    | ce que la fenêtre peut demander, chaque argument vérifié                                                                                                              |
| `fichiers.ts`                  | lire, écrire d'un coup, les récents ; sans Electron                                                                                                                   |
| `ds.ts`                        | la carte de la DS et les dossiers de `.sds`, `atelier-moteur --importer` ; sans Electron                                                                              |
| `morceaux.ts`, `dossier.ts`    | les morceaux et leur dossier (S650) : les lire, les écrire sans écraser ce qu'un autre appareil y a mis, la version d'avant ; `dossier.ts` : ce qu'il demande à macOS |
| `recus.ts`                     | le fichier que macOS donne à l'app (un double-clic dans le Finder) : gardé, jugé ; sans Electron                                                                      |
| `sons.ts`                      | les sons à soi : les dossiers qu'on choisit, lus sur place et jamais écrits ; la page n'a que des chemins relatifs ; sans Electron                                    |
| `micro.ts`                     | la permission d'écouter une entrée son (`Pont.micro`) ; à l'essai, toujours accordée : le moteur n'ouvre alors aucune entrée                                          |
| `vers-ds.ts`                   | envoyer un morceau à la DS (S652) : l'écrire par `atelier-moteur --vers-ds`, puis le poser sur sa carte, ou l'envoyer par le Wi-Fi ; sans Electron                    |
| `wifi.ts`, `colis.ts`          | les morceaux qu'une DS envoie par le Wi-Fi : le rangement, puis le protocole, dans les deux sens ; sans Electron                                                      |
| `consoles.ts`, `prise.ts`      | les DS du réseau qui attendent un morceau, et le leur envoyer ; la prise UDP 5009, que se partagent les deux sens ; sans Electron                                     |
| `aquarium.ts`, `fil.ts`        | l'écran de l'iPad : la page servie sur le Wi-Fi, l'annonce, la prise WebSocket ; sans Electron                                                                        |
| `apercu.ts`                    | les écrans de la DS pour un `.sds`, par `atelier-apercu` ; sans Electron                                                                                              |
| `cuire.ts`                     | MAKE (`lab.cuire`) : un WAV dans une carte d'un instant, `atelier-lab`, puis `atelier-moteur --importer` sur son `.son` ; sans Electron                               |
| `document.ts`                  | le projet ouvert vu de l'app : le point dans le bouton rouge, la question avant de fermer ; sans Electron                                                             |
| `dialogues.ts`                 | les boîtes de dialogue de macOS                                                                                                                                       |
| `menus.ts`, `menus.gabarit.ts` | le menu de macOS : le gabarit (sans Electron, les essais appellent ses « click »), puis sa pose ; chaque commande part à la fenêtre par `menu:commande`.              |
| `securite.ts`                  | pour la page : aucune connexion, permission, navigation ni téléchargement                                                                                             |
| `telemetrie.ts`                | ce qui se remplace dans la télémétrie, avant d'aller à la fenêtre                                                                                                     |
| `mode.ts`, `essai.ts`          | le mode d'essai                                                                                                                                                       |

## Le moteur

- Son secret part par son entrée standard, qui reste ouverte : si l'app meurt, le système la ferme, et le moteur s'arrête seul.
- **À l'arrêt** (`arreter`) : les adieux aux contrôleurs (`manettes.ts`) et l'au revoir en une écriture, puis l'entrée fermée, mais seulement une fois cette écriture sortie de l'app. Une prise ne prend que quelques kilo-octets d'avance : devant un moteur qui a du retard à lire, les adieux attendent dans l'app, et l'entrée fermée trop tôt lui apprenait le départ avant eux (les pads restaient allumés). Tué au bout de deux secondes s'il traîne. L'essai, devant le vrai moteur arrêté le temps que l'app écrive tout : `essais/unitaires/moteur.test.ts`.
- **Tombé**, il est relancé : 5 fois, après 0, 250 ms, 1, 2 et 4 s ; puis l'app renonce (« absent ») jusqu'à `relancer`. Le compte repart de zéro quand il a répondu à 20 pings (10 s). Un programme qui manque : l'app renonce aussitôt.
- **Muet** : un ping toutes les 500 ms ; 4 sans aucun signe de vie, il est dit muet ; 20 (10 s), il est tué et relancé. N'importe quel message est un signe de vie. **Le moteur doit donc répondre aux pings, ou parler, pendant un long travail** (un export hors ligne envoie `export_avance`).
- Chaque moteur lancé a un numéro (`lancement`). Un lot écrit pour un moteur d'avant est jeté.
- La télémétrie va à la fenêtre par lots, 60 par seconde au plus : la dernière position, les derniers niveaux, les dernières baisses, ondes et modulations ; tout ce qui est un fait (une note jouée, une erreur) passe en entier.

**Un plugin peut l'occuper longtemps** (S223) : `plugin_dit` présence 4 et `plugin_fenetre` état 2 disent qu'il va en charger un, ou ouvrir sa fenêtre. Le silence permis passe alors de 20 pings à 240 (deux minutes au lieu de dix secondes), jusqu'au message qui dit ce qu'il en est, ou jusqu'à 600 pings répondus.

## La fenêtre (S113)

- **Retrouvée** : sa taille, sa place, son plein écran et son grossissement sont dans `fenetre.json`, avec les données de l'app, écrit chaque fois que l'un change et en fermant. Au lancement, `placer` la remet tout entière dans l'écran qui en montrait le plus ; cet écran débranché, au milieu du principal, réduite s'il est plus petit. Un fichier abîmé : elle s'ouvre comme la première fois.
- **Grossie** : ⌘ +, ⌘ − et ⌘ 0 (menu Présentation) changent le facteur de zoom de la page (`setZoomFactor`), par crans de 100 à 200 % (`CRANS`). La page mesure alors une fenêtre plus petite, et sa mise en page suit. Un cran qui la ferait passer sous 1180 × 760 (`PLUS_PETITE`) est refusé : seul un refus arrive à la page, qui le dit (`modes/commandes.ts`). Une fenêtre qu'on rapetisse fait redescendre le cran ; il revient avec elle. Les trois feux suivent le milieu de la barre.
- **Dans un essai**, elle s'ouvre toujours à 1440 × 900 et à l'origine, quoi que le dossier de données ait gardé. `ATELIER_ECRANS=[[x,y,l,h],…]` dit les écrans de l'essai, et la fait se retrouver. Une fenêtre cachée ne va jamais pour de vrai en plein écran, qui la montrerait : l'ordre `plein-ecran` le joue.

## Les fichiers

- Un chemin n'est lu ou écrit que si l'app l'a donné à la fenêtre : une boîte de dialogue, une liste de la carte, les récents.
- Un projet s'écrit par `morceaux.ts` (plus bas). Les récents : `recents.json` dans les données de l'app, 12 au plus ; chacun dit la date de son fichier (`modifie`). `rouvrir` en remonte un en tête ; `regarder` le lit sans rien changer, et ne le rend pas bon à écrire. Le premier est celui que l'app rouvre au lancement (S210) ; après un import de plusieurs projets, c'est celui qui s'est ouvert.
- L'app ne sait rien de ce qu'il y a dans un `.atelier` : elle en passe le texte, `modele/` le lit.
- Exporter : `fichiers.exporter` demande où par une boîte, ou prend un chemin que `fichiers.destination` a donné (la feuille Exporter) : `TakoTakt` de Musique ou le dossier choisi en dernier, sous un nom libre ; un fichier confirmé dans la boîte s'écrase une fois. `deroule` : `exporter_deroule` au lieu d'`exporter`. En mode d'essai, `TakoTakt` est dans les données de l'essai.
- Les pistes, une par fichier, avec leurs noms (`noms`) : le moteur les écrit dans un dossier caché du dossier choisi (`.export-…`), puis `ranger` (`fichiers.ts`) les renomme à la fin, avant que la page ne l'apprenne (`Moteur.retoucher`). Raté, ce dossier et, s'il est vide, celui qu'on avait fait sont retirés.
- Rien ne lève : un échec est `{ ok: false, raison, detail }`. Les mots de chaque raison : `COQUE.fichiers` de `interface/textes/coque.ts`.

## Les sons à soi et les prises

- `sons.ts` liste les dossiers que l'utilisateur a choisis pour SAMPLES, LOOPS et LAB. Ils se lisent, rien n'y est écrit ni ôté ; un essai garde leurs octets.
- **Une prise** (`sons.ranger`) va dans `TakoTakt/Samples` de Musique, le seul dossier de sons où l'app écrit ; en mode d'essai, dans les données de l'essai. Un nom libre, jamais par-dessus un fichier ; entière ou pas du tout (écrite à côté, puis posée par un lien) ; un lien mis à la place de ce dossier fait refuser. `sons.retirer` en met une à la corbeille, et refuse tout autre fichier.
- La page la connaît par `Samples/.takotakt/Take.wav` (`DOSSIER_DES_PRISES`) : un nom caché, qu'aucun sous-dossier de l'utilisateur ne peut porter dans la liste. Si le dossier choisi contient celui-là, chaque prise n'y paraît qu'une fois.

## Les morceaux et leur dossier (S650)

Un dossier « TakoTakt » dans iCloud Drive, que tous les appareils voient (`~/Library/Mobile Documents/com~apple~CloudDocs/`, sans droit à demander à Apple) ; sans iCloud Drive, ou si macOS le refuse à l'app, dans Documents, et la feuille des morceaux le dit. Il se fait quand la feuille s'ouvre ou qu'un morceau neuf s'écrit, jamais avant. Un morceau qui vit ailleurs y reste, et s'y enregistre de la même façon. **Tout projet se lit et s'écrit par `morceaux.ts`**, dans les deux fenêtres. La forme du dossier et la règle des deux versions, les mêmes que pour l'iPhone : `mac/contrats/DOSSIER.md`.

- **La marque.** Ce que rend une lecture ou une écriture porte l'empreinte du fichier (`marque`) ; la page la redonne en l'enregistrant. Si le fichier n'est plus celui-là, le nôtre va à côté, sous son nom et celui de ce Mac (« Night Bus (MacBook d'Ana) », `../pont/partage.ts`), et la page continue dans celui-là (`separe`). Effacé ou renommé ailleurs, et changé ici : il revient sous son nom. Le même changement des deux côtés n'en fait qu'un. Une divergence fait **un** morceau de plus, pas un par enregistrement : l'essai enregistre quarante fois de chaque côté et en compte deux.
- **Le dossier qui ne répond pas** (iCloud qui retient un fichier, un disque parti) : passé huit secondes, le morceau reste dans `enregistrements/` avec son billet, et l'écriture rend `attend`. Il va à sa place dès que le dossier répond, ou au lancement d'après ; rouvert avant, c'est lui qu'on relit. Une écriture dont on n'a pas su la fin se reconnaît à sa marque : ce n'est pas une divergence.
- **L'échange.** Vérifier puis remplacer en deux temps laisserait un autre écrire entre les deux. `atelier-moteur --poser` le fait d'un coup (`renamex_np`, sous la coordination de fichiers que demande iCloud), et rend ce qu'il a remplacé : un contenu qu'on ne connaît pas n'est jamais jeté (`moteur/src/outils/morceaux.h`). Sans atelier-moteur, la même chose, moins ce coup-là. 15 ms environ par écriture.
- **L'app tuée.** Le morceau s'écrit d'abord en entier dans `enregistrements/` des données, avec un billet qui dit où il va ; `reprendre`, au lancement, finit ce qui restait à faire. `essais/unitaires/morceaux.test.ts` : deux apps sur le même dossier, mille écritures ; une app tuée quarante fois.
- **La version d'avant** (`versions/` des données, sur ce Mac seul) : celle qu'on a ouverte, puis une par demi-heure de travail ; cinq par morceau, 500 Mo en tout. `revenir` échange les deux : on en revient de même.
- **Les conflits d'iCloud.** Quand deux appareils ont changé le même morceau sans réseau, iCloud en garde un et met l'autre de côté sans le montrer. `lister` les cherche (`--conflits`) et leur donne leur place, au nom de l'appareil qui les a écrits. **Pas vérifié** : un vrai conflit d'iCloud, qu'aucun essai ne sait provoquer ; ni un morceau qui n'est pas encore descendu (`la`), reconnu à ce qu'il a une taille et rien sur le disque.
- Avant macOS 14, un morceau pas encore descendu est un fichier `.Nom.atelier.icloud` : il ne se montre pas tant qu'il n'est pas là.
- **Supprimer** met à la corbeille du système, jamais plus.
- **Dans la nouvelle fenêtre, le morceau s'enregistre seul** (`interface/etat/seul.svelte.ts`) : `document.dire` porte `seul`, et l'app, en se fermant, le fait écrire sans rien demander. La question ne revient que s'il ne peut pas s'écrire, ou si la page ne répond plus depuis dix secondes. La fenêtre d'avant garde sa façon : le point, et la question.
- **Dans un essai**, rien n'est à l'utilisateur : `ATELIER_DOSSIER` tient lieu d'iCloud Drive (sans lui, les données de l'essai tiennent lieu de Documents), `ATELIER_APPAREIL` de nom, et la corbeille est `corbeille/` des données.

## Un fichier donné par macOS (S48)

Un double-clic dans le Finder, un fichier glissé sur l'icône : macOS le dit par « open-file », parfois avant que l'app ne soit prête. L'écoute se pose donc avant `whenReady`, et le chemin attend dans `recus.ts`.

- **N'importe quel programme peut en envoyer un** (`open -a`). La page n'en nomme aucun : l'app dit « un fichier attend » (`fichiers:attend`), la page le prend et n'en sait que la sorte (`prendreRecu`), demande s'il faut enregistrer le projet ouvert, puis le fait lire (`lireRecu`). Ces deux canaux n'ont pas d'argument. Rien n'est lu avant.
- **Refusés** : ce qui n'est ni `.atelier` ni `.sds` ; ce qui n'est pas un fichier ordinaire ; plus de 18 Mo (`TAILLE_MAX` de `modele/`) ou de 1 Mo pour un `.sds` ; un contenu qui ne commence pas comme sa sorte (`{`, « SYDS »). Un lien vaut ce qu'il désigne.
- Un `.atelier` accepté passe par `lireProjet`, comme un récent. Un `.sds` devient une liste d'un seul fichier, que `ds.importer` sait lire ; ses voisins ne sont pas regardés. Ni l'un ni l'autre ne permet d'écrire sur une carte.
- **Un seul attend** : le dernier venu remplace le précédent, et une autre sorte ne chasse pas un bon fichier. Pris puis laissé (« Annuler »), il est oublié. Une boîte de dialogue ouverte : la page ne reçoit rien, et l'app la prévient quand elle se ferme.
- Une app réduite dans le Dock se rouvre.

## Le projet ouvert

- La fenêtre dit où il en est (`document.dire`) à chaque changement. Modifié, et sauf s'il s'enregistre seul (plus haut), ni la croix ni ⌘Q ne ferment l'app sans demander : Enregistrer (la page le fait, et répond), Ne pas enregistrer, Annuler. La question vient d'ici, pas de la page.
- Une page qui plante emporte son projet : elle se recharge sur un projet neuf. Ce qu'elle tenait au moteur lui est rendu d'ici, notes et effets du live (`rechargement.ts`).
- Plusieurs projets importés d'un coup : `fichiers.enregistrerTous` demande un dossier et n'y remplace rien (« Démo 2 »).

## La carte de la DS

- `/Volumes/*/takotakt/projets/*.sds`, en lecture seule ; l'app refuse d'enregistrer et d'exporter où que ce soit sur ce volume. Une seule chose y écrit : un morceau envoyé à la DS (plus bas). Les fichiers `._…` que macOS pose sur une carte FAT sont passés, les liens aussi, ceux des deux dossiers compris : un disque prêté mènerait la liste ailleurs. 2 000 projets au plus.
- Les volumes ne sont lus que quand la fenêtre demande `ds.cartes()` : c'est là que macOS peut demander à l'utilisateur l'accès aux volumes amovibles. Avant, seul `/Volumes` lui-même est guetté.
- Importer : le `.sds` est lu une fois, copié dans un dossier temporaire, et c'est la copie que relit `atelier-moteur --importer`. Le vidage et le fichier rendus vont donc toujours ensemble, même si la carte part. Quatre à la fois ; 20 s de patience.
- Les sons du Lab qu'il nomme (`trouverSons`, `ds.ts`) se cherchent dans `sons/` à côté de son dossier, comme sur la carte, puis dans `sons/` dedans, puis avec lui, sans égard à la casse. Ni un lien, ni un dossier qui en est un, ne se suit ; un nom que la DS refuserait (un chemin, un point en tête) ne se cherche pas. 16 Mo au plus chacun. Celui qui manque n'empêche rien.
- L'aperçu (`ds.apercu`) : la fenêtre redonne le `.sds` qu'elle a reçu d'`importer`, `atelier-apercu` (à côté d'`atelier-moteur`, dans le même dossier) le dessine dans un dossier temporaire, et l'image revient en « data: ». Un à la fois, dans sa propre file : il n'attend pas que la carte soit relue. Sans le programme, Importer dit « No preview for this song » et le reste marche.

## Un morceau envoyé à la DS (S652, 29 décembre 2026)

`Pont.versDs`, `vers-ds.ts`. `preparer` fait écrire le morceau par le moteur (`--vers-ds`) dans un dossier de travail, `envoyer` le fait partir. La page ne dit que la demande, et l'identifiant d'une destination que l'app lui a donnée : jamais un chemin.

- **Sur une carte**, c'est le moteur qui écrit (`--poser-carte`, `moteur/src/outils/carte.*`), et l'app ne fait que le lancer. Node n'a ni le renommage qui refuse d'écraser, ni l'écriture forcée jusqu'à la carte ; et les règles des noms et des sons sont celles du jeu, en C.
- **Rien n'est remplacé.** Un morceau dont le nom est pris en prend un libre, comme sur la DS (`projet_fichier_choisir` : `moon_2`). Un son du Lab déjà là sous son nom se compare par ce que la DS en joue (`fson_empreinte` : la forme et les zones, pas l'étiquette ni la recette du Lab) : le même sert tel quel ; un autre garde sa place, celui-ci prend un nom libre, et le morceau envoyé le nomme ainsi.
- **Une carte retirée, pleine ou protégée est comme avant.** Chaque fichier s'écrit à côté, sous un nom que la DS ne lit pas (`.takotakt-….tmp`), va jusqu'à la carte (`F_FULLFSYNC`), puis prend le sien d'un coup ; les sons d'abord, le morceau en dernier ; un échec retire tout ce qu'on y a mis. Arrachée en pleine écriture, elle peut garder ce fichier à côté, et des sons entiers que rien ne nomme : le prochain envoi balaie le premier.
- **Par le Wi-Fi** (`consoles.ts`), la DS vient prendre, comme l'Atelier dans l'autre sens. L'app ne cherche personne : une DS ne paraît dans la liste que tant que son utilisateur lui a demandé d'attendre (Réglages › Projet › ⋯ › Du Mac ; IMPORT dans la nouvelle interface), et rien ne part que vers celle qui a été choisie, à l'adresse et sous le jeton qu'elle a dits. Elle demande chaque octet, vérifie, range, et dit comment cela s'est passé et sous quel nom. Un son que sa carte a déjà ne repart pas (`empreintes` de la réponse du moteur).
- **Une seule prise** (`prise.ts`) pour ce qu'une DS envoie et ce qu'on lui envoie : ouverte tant que l'un des deux le demande, chacun n'entend que ce qui le regarde. Les lettres nouvelles du protocole gardent sa version : une ROM d'avant envoie toujours à cette app, et la nouvelle ROM à une app d'avant.
- Trente secondes sans que rien n'avance : le moteur est arrêté, puis tué cinq secondes après, et la page lit « partie ». L'app qu'on ferme pendant un envoi attend qu'il se soit défait.
- Les essais : `moteur/essais/outils/carte.cpp` (trente-deux coupures), `essais/unitaires/vers-ds-carte.test.ts` (le vrai moteur, une fausse carte), `vers-ds-wifi.test.ts` (contre le code de la DS, `atelier-ds-qui-attend`, un paquet perdu sur cinq), `essais/app/vers-ds.test.ts` (l'app entière). La vraie ROM, dans melonDS : `make MESURE=6` à la racine, puis `node outils/envoyer.ts <x.sds> [pertes] [couper]` ; par l'écran, `essais/app/bureau-ds-rom.test.ts`. Vérifié à la main sur un vrai volume FAT32, une image disque : pleine, en lecture seule, retirée, relue après remontage. **Pas vérifié** : la vraie carte de la R4, une vraie DS sur le Wi-Fi.

## Un morceau envoyé par la DS (26 décembre 2026)

Réglages › Projet › Mac, sur la DS : le morceau et ses samples arrivent par le Wi-Fi. `colis.ts` : le protocole, sans prise ni fichier (l'autre bout, et les paquets à l'octet près : `source/coeur/colis.c`). `wifi.ts` : la prise UDP, le port 5009, le rangement.

- **Avec l'écran de l'iPad, tout ce qui touche au réseau dans l'app.** Rien ne s'écoute tant que l'utilisateur n'est pas venu à l'onglet « Wi-Fi » d'Importer ; la page s'en souvient (`etat/import.svelte.ts`), et « Turn off » l'éteint. L'app ne répond qu'à qui lui écrit d'un réseau privé (`estPrivee`), jamais d'elle-même, sauf un octet perdu exprès (port 9, à tout le réseau) quand elle commence à écouter : macOS ne demande l'accès au réseau local qu'à la première chose qu'on y fait, et la question vient ainsi sous les yeux de l'utilisateur.
- **L'Atelier prend, la DS sert.** Une offre nomme les fichiers et leurs tailles ; `Colis.demander` demande trente-deux morceaux de 1 Ko, redemande ce qui manque au bout de 150 ms (ou dès que le dernier est là), et écarte les morceaux quand la radio en perd. Un envoi à la fois : une autre DS offre toujours, elle aura son tour. 8 s sans un paquet : la DS est partie.
- **Rien de ce qui arrive n'est cru** : douze fichiers au plus, des noms que la DS accepterait (`NOM_DE_SON` : ni chemin, ni point en tête), 1 Mo pour le projet, 16 pour un son, 64 en tout ; un morceau hors de son fichier, ou d'une autre taille que la sienne, ne compte pas. Le `.sds` est relu par `atelier-moteur --importer` avant d'être gardé ; illisible (une DS plus récente que l'app), il ne l'est pas, et la DS le dit.
- **Rangé comme sur une carte**, un dossier par morceau, dans `from-ds/` des données de l'app : `<morceau>/projets/<morceau>.sds` et `<morceau>/sons/`. `ds.importer` le relit donc comme un autre. Renvoyé, il prend la place de celui du même nom, d'un coup. Les cinquante derniers.
- macOS qui refuse l'accès ne se voit qu'à une erreur d'envoi (`EHOSTUNREACH`) : l'onglet le dit, et l'app réessaie toutes les 2 s jusqu'à ce que ce soit permis. **Pas vérifié** : cette demande et ce refus, qu'aucun essai ne peut provoquer ; le pare-feu de macOS, s'il est allumé.
- Les essais : `essais/unitaires/wifi.test.ts` (contre le code de la DS, `atelier-fausse-ds`, jusqu'à un paquet perdu sur quatre), `recus.test.ts` (ce que la page en fait), `essais/app/wifi.test.ts` (l'app entière). Dans un essai, l'app n'écoute qu'à la boucle locale, à un port libre ou à celui d'`ATELIER_WIFI`. Avec la vraie ROM, dans melonDS : `make MESURE=5` à la racine, puis `node outils/recevoir.ts <dossier d'une carte>`.

## L'écran de l'iPad (27 décembre 2026)

Réglages › iPad. L'app sert elle-même la page de l'iPad (`../aquarium/`, un seul fichier) sur le Wi-Fi, au port 8420, puis lui dit soixante fois par seconde où en est le morceau et ce qui passe. `aquarium.ts` : le serveur ; `fil.ts` : la prise WebSocket, écrite ici, sans dépendance.

- **Rien ne s'écoute** tant que l'utilisateur n'a pas allumé l'écran ; la page s'en souvient (`interface/etat/aquarium.svelte.ts`). Tant qu'aucun iPad ne regarde, rien ne se calcule.
- **À qui l'app répond** : à une adresse privée (`estDIci`), qui l'appelle par son adresse ou un nom en `.local` (`estNotreNom` : un site dont le nom de domaine mènerait à nous garderait le sien), et la prise seulement à une page venue d'ici (`Origin`). Deux fichiers : la page et son icône. La page n'exécute que son programme (son empreinte est dans la CSP).
- **Ce que l'app entend de l'iPad** : on l'a touché, ou un dessin a échoué (`lireReponse`). Rien n'agit sur le morceau.
- **Le retard** : une prise qui n'écoule plus ce qu'on lui envoie saute des images ; quand elle reprend, on lui redit tout (`neuf`).
- **L'annonce** : `dns-sd`, le programme de macOS, lancé par un petit shell qui le tue quand l'app disparaît, même sans prévenir. L'app de l'iPad (`mac/ipad/`) la trouve ainsi. Le port pris, l'app essaie les quatre suivants.
- **Pas vérifié** : ce que macOS demande au premier allumage (son pare-feu, l'accès au réseau local).
- Les essais : `essais/unitaires/aquarium.test.ts` (la prise, à qui l'on répond, le code QR), `essais/app/aquarium.test.ts` (l'app entière, un iPad au bout du fil), `essais/app/aquarium-page.test.ts` (les dessins, comparés à ceux de la mini-fenêtre). Dans un essai, à la boucle locale, au port d'`ATELIER_AQUARIUM` ou à un port libre, sans annonce.

## Ce que l'app écoute du dehors

**Rien, une fois publiée**, sauf le fichier que macOS lui donne, ce qu'une DS envoie et l'écran de l'iPad, si l'utilisateur les a demandés (plus haut). `mode.ts` lit l'environnement pour toute la coque (`env()`), et ne le lit que dans deux lieux : le dépôt (`electron build/app`) et un paquet d'essai, qui porte le fichier `essais-permis` dans son archive (Electron en vérifie l'empreinte) et ne se publie jamais. Sinon un autre programme lancerait l'app avec `ATELIER_MOTEUR` ou `ATELIER_RESTE` et agirait à sa place, avec l'accord que macOS lui a donné pour lire les cartes. Une variable de plus passe par `env()`, jamais par `process.env`.

- `app.isPackaged` ne suffit pas : c'est le nom du programme, qui se change. La règle demande aussi que l'app ait été donnée en argument à Electron.
- **Aucune option** : Chromium en prend des dizaines (`--remote-debugging-port`, `--gpu-launcher`…). L'app publiée finit aussitôt, code 64, sans fenêtre ni moteur ; de même si son bac à sable lui est ôté (`ELECTRON_DISABLE_SANDBOX`).
- Ce qu'Electron écoute avant la première ligne de l'app (`ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS`, `--inspect`) se ferme dans le paquet, par ses fusibles.

## La page tenue

- Elle ne joint personne : la CSP, `webRequest`, et pour WebRTC, qui leur échappe, `couperLeReseau` et la politique de `fermerLaPage`. Elle n'a aucune permission, ne va nulle part, n'ouvre rien.
- Aucun texte n'y devient du HTML : les Trusted Types d'`interface/index.html` n'en laissent faire qu'aux gabarits de Svelte. Un `{@html}` ou un `innerHTML` lève une erreur.
- `essais/app/securite.test.ts` tente chaque sortie depuis la page. Une chose de plus permise à la page y prend son essai.

## Le mode d'essai

Voir l'en-tête de `essai.ts`, et `essais/app/`. Aucune boîte de dialogue ne s'y ouvre, et le vrai `/Volumes` n'y est jamais lu.
