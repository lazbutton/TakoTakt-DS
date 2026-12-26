# aide : la ligne d'aide de la barre (S216)

Dans la barre, entre la tonalité et « Expert » : ce qu'est ce qu'on survole, ou ce qui a le focus au clavier, puis ses gestes. « Step · click: add or remove · drag: paint or erase · ⌥ drag: velocity… ». Vide quand il n'y a rien à dire. Aucune zone n'y participe : la ligne les lit telles qu'elles sont.

| Fichier                          | Quoi                                                                                                       |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `Aide.svelte`                    | la ligne, et ses écouteurs sur la fenêtre ; `../trouver.ts` la trouve seule, la barre la pose              |
| `sortes.ts`                      | d'un élément de la page à sa sorte : `reconnaitre(e, lignes)`, une table de sélecteurs, la première gagne  |
| `decrire.ts`                     | d'une sorte à sa ligne : le nom de l'élément (`aria-label`, sinon son premier texte), sa bulle, ses gestes |
| `../../textes/simple-aide.ts`    | `GESTES` : les gestes de chaque sorte, à la souris et au clavier                                           |
| `essais/app/simple-aide.test.ts` | tout ce qui se touche a sa ligne ; chaque geste de la table est joué ; ce qu'elle coûte                    |

## Ajouter

- **Rien**, si l'élément a un `aria-label` juste et aucun geste caché : un bouton se dit par son nom, et par sa bulle (`title`) si elle dit autre chose ; un réglage du registre (`data-reglage`) a déjà les siens.
- **Un élément qui a des gestes à lui, dans une autre fiche** : `data-aide="<clé>"`, et sa ligne dans l'export `AIDE` de son `textes/simple-<fiche>.ts` (`../LISEZMOI.md`, « Se faire décrire par l'aide »). C'est l'élément le plus proche de la souris qui parle : un bouton dans un bloc qui porte `data-aide` garde sa ligne à lui, sauf dans les blocs qu'`ENTIERS` (`sortes.ts`) nomme : un curseur dont les gestes ne sont pas ceux de sa sorte. Une clé que personne n'a écrite ne cache rien : l'élément se dit par sa sorte.
- **Une sorte de plus ici** : son sélecteur dans `sortes.ts` (avant les règles générales du bas), ses gestes dans `GESTES`, et de quoi les jouer dans l'essai. « Toute la table a été jouée » refuse un geste que rien ne joue.
- **Un geste qui change** dans une zone se reporte dans `GESTES` : l'essai qui le joue échoue sinon.

## Les règles

- **Le plus utile d'abord** : une place étroite coupe la fin. Entre 96 et 340 pixels, la ligne passe à une seconde rangée dans la même hauteur (32), puis se coupe ; à 1250 de large et en dessous la barre ne la pose pas.
- **La souris, sinon le focus.** Un focus venu du clavier passe devant la souris qui n'a pas bougé ; la souris passe devant lui dès qu'elle change d'élément. Le clavier a ses propres gestes (`clavier`), pas ceux de la souris.
- **Un geste en cours garde sa ligne**, où qu'aille la souris.
- **Elle ne coûte rien quand la souris ne bouge pas** : ni `pointermove`, ni boucle d'image ; `pointerover` ne vient qu'au changement d'élément. D'un pad à l'autre la cible reste la grille, et rien ne s'écrit. Rien dans `decrire.ts` ne demande une mise en page (`innerText`, une place) : on n'y lit que des attributs et des textes.
- **Un nom qui change tout seul** (« Play », « Stop ») se suit par un `MutationObserver` posé sur le seul élément qu'on dit.
- Elle n'est pas lue par un lecteur d'écran (`aria-hidden`) : il dit déjà le nom de ce qui a le focus.
