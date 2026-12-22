# principal : le processus principal d'Electron

Il ouvre la fenêtre, tient le moteur, lit et écrit les fichiers. La fenêtre n'est pas à croire : elle demande par le pont (`../pont/`), et tout est vérifié ici.

| Fichier                        | Quoi                                                                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `principal.ts`                 | l'app : la fenêtre (barre cachée, 1440 × 900), l'ordre de départ et d'arrêt, la page rechargée si elle plante (3 fois au plus)                          |
| `moteur.ts`                    | le moteur : lancé, surveillé, relancé, arrêté                                                                                                           |
| `canaux.ts`                    | ce que la fenêtre peut demander, chaque argument vérifié                                                                                                |
| `fichiers.ts`                  | lire, écrire d'un coup, les récents ; sans Electron                                                                                                     |
| `ds.ts`                        | la carte de la DS et les dossiers de `.sds`, `atelier-moteur --importer` ; sans Electron                                                                |
| `apercu.ts`                    | les écrans de la DS pour un `.sds`, par `atelier-apercu` ; sans Electron                                                                                |
| `document.ts`                  | le projet ouvert vu de l'app : le point dans le bouton rouge, la question avant de fermer ; sans Electron                                               |
| `dialogues.ts`                 | les boîtes de dialogue de macOS                                                                                                                         |
| `menus.ts`, `menus.gabarit.ts` | le menu de macOS : le gabarit (sans Electron, les essais appellent ses « click »), puis sa pose ; chaque commande part à la fenêtre par `menu:commande` |
| `securite.ts`                  | aucune connexion, permission, navigation ni téléchargement                                                                                              |
| `telemetrie.ts`                | ce qui se remplace dans la télémétrie, avant d'aller à la fenêtre                                                                                       |
| `mode.ts`, `essai.ts`          | le mode d'essai                                                                                                                                         |

## Le moteur

- Son secret part par son entrée standard, qui reste ouverte : si l'app meurt, le système la ferme, et le moteur s'arrête seul.
- **Tombé**, il est relancé : 5 fois, après 0, 250 ms, 1, 2 et 4 s ; puis l'app renonce (« absent ») jusqu'à `relancer`. Le compte repart de zéro quand il a répondu à 20 pings (10 s). Un programme qui manque : l'app renonce aussitôt.
- **Muet** : un ping toutes les 500 ms ; 4 sans aucun signe de vie, il est dit muet ; 20 (10 s), il est tué et relancé. N'importe quel message est un signe de vie. **Le moteur doit donc répondre aux pings, ou parler, pendant un long travail** (un export hors ligne envoie `export_avance`).
- Chaque moteur lancé a un numéro (`lancement`). Un lot écrit pour un moteur d'avant est jeté.
- La télémétrie va à la fenêtre par lots, 60 par seconde au plus : la dernière position, les derniers niveaux, les dernières baisses, ondes et modulations ; tout ce qui est un fait (une note jouée, une erreur) passe en entier.

## Les fichiers

- Un chemin n'est lu ou écrit que si l'app l'a donné à la fenêtre : une boîte de dialogue, une liste de la carte, les récents.
- Un projet s'écrit à côté puis prend la place de l'ancien d'un coup. Les récents : `recents.json` dans les données de l'app, 12 au plus.
- L'app ne sait rien de ce qu'il y a dans un `.atelier` : elle en passe le texte, `modele/` le lit.
- Rien ne lève : un échec est `{ ok: false, raison, detail }`. Les mots de chaque raison : `COQUE.fichiers` de `interface/textes/coque.ts`.

## Le projet ouvert

- La fenêtre dit où il en est (`document.dire`) à chaque changement. Modifié, ni la croix ni ⌘Q ne ferment l'app sans demander : Enregistrer (la page le fait, et répond), Ne pas enregistrer, Annuler. La question vient d'ici, pas de la page.
- Une page qui plante emporte son projet : elle se recharge sur un projet neuf.
- Plusieurs projets importés d'un coup : `fichiers.enregistrerTous` demande un dossier et n'y remplace rien (« Démo 2 »).

## La carte de la DS

- `/Volumes/*/takotakt/projets/*.sds`, en lecture seule ; l'app refuse d'écrire où que ce soit sur ce volume. Les fichiers `._…` que macOS pose sur une carte FAT sont passés.
- Les volumes ne sont lus que quand la fenêtre demande `ds.cartes()` : c'est là que macOS peut demander à l'utilisateur l'accès aux volumes amovibles. Avant, seul `/Volumes` lui-même est guetté.
- Importer : le `.sds` est lu une fois, copié dans un dossier temporaire, et c'est la copie que relit `atelier-moteur --importer`. Le vidage et le fichier rendus vont donc toujours ensemble, même si la carte part. Quatre à la fois ; 20 s de patience.
- L'aperçu (`ds.apercu`) : la fenêtre redonne le `.sds` qu'elle a reçu d'`importer`, `atelier-apercu` (à côté d'`atelier-moteur`, dans le même dossier) le dessine dans un dossier temporaire, et l'image revient en « data: ». Un à la fois, dans sa propre file : il n'attend pas que la carte soit relue. Sans le programme, Importer dit « Pas d'aperçu » et le reste marche.

## Le mode d'essai

Voir l'en-tête de `essai.ts`, et `essais/app/`. Aucune boîte de dialogue ne s'y ouvre, et le vrai `/Volumes` n'y est jamais lu.
