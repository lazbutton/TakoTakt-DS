# Le départ (S68, S210)

Ce qu'on voit sans morceau, et ce que montre ⌘N : « New song » en cinq cartes, reprendre un morceau de la DS, ouvrir un fichier, les six derniers. Il prend toute la fenêtre, sous la barre réduite.

## Ce que l'app ouvre en se lançant (`ouvrir.ts`)

- **Le dernier morceau**, le premier des récents, là où on l'a laissé : `auLancement`, que `entree.ts` attend avant de poser la fenêtre. On ne voit donc ni un projet vide ni un départ qui s'en va.
- **Le départ**, s'il n'y a pas de dernier morceau, s'il n'est plus à sa place ou s'il refuse de s'ouvrir ; dans ces deux cas une annonce le dit. Derrière lui, « Empty » : Échap y mène.
- Un disque qui ne répond pas est abandonné au bout de 3 s.
- Une page rechargée après un plantage n'est pas un lancement : « Empty », sans départ. Le dernier morceau ne se rouvre pas : s'il a fait tomber la page, il recommencerait.
- Un fichier du Finder arrive après (`etat/recus.ts`), et prend la place.

**Là où on l'a laissé** : la piste, le mode, les pages. Le fichier les garde quand on l'enregistre ; entre-temps l'app les note dans son `localStorage`, avec le chemin dont elles parlent (`etat/laisse.svelte.ts`). Ce qui est modifié et pas enregistré se demande en quittant, comme avant.

## Quand il s'ouvre ensuite

⌘N, « Nouveau » du menu de macOS et « Revenir au départ » du menu du morceau : `ouvrirLeDepart()` demande d'abord quoi faire d'un projet modifié. L'abandon se retient : ouvrir ou créer ensuite ne redemande pas (`atelier.laisserLaPlace`).

Il se ferme dès qu'un autre projet arrive (⌘O, un clic, un double-clic dans le Finder : `etat/recus.ts`) et par Échap, qui revient au projet ouvert.

## Les cinq cartes

- **Un style** crée le morceau et le lit : `atelier.nouveau(() => projetDuStyle(style), true)`. Le moteur n'est pas encore là ? Il jouera dès qu'il arrive. Il s'ouvre sur sa batterie, la seule piste qui joue.
- **« Empty »** : les cinq pistes, chacune avec un vrai son, sans une note. Il ne se lit pas : il n'y a rien à entendre.
- Les tempos, les sons et les boucles sont dans `src/modele/departs.ts` ; `styles.ts` pose la boucle, une « Idée » de la grille désignée par son rang. Changer un son : son identifiant dans la sonothèque. Changer une boucle : un autre rang (l'idée 0 est House, 43 Tekno, 16 Techno, 40 la lente). Une idée réécrite dans `idees.ts` change la boucle du style : l'essai sans fenêtre ne garde que son kick et sa longueur.

## Le reste

- Les six derniers morceaux : un clic ouvre, le triangle ouvre et lance la lecture (`atelier.essayer` ne sait pas faire entendre un autre projet). Au clavier : ↑ ↓, Entrée, Espace.
- En bas, les contrôleurs branchés.

## Les fichiers

`Feuille.svelte` (la disposition), `Carte.svelte` (une carte de « New song »), `Choix.svelte` (une grande entrée), `Vignette.svelte`, `styles.ts`, `recents.ts` et `ouvrir.ts` (sans écran), `vue.ts`. Textes : `textes/depart.ts`, `textes/simple-depart.ts`. Essais : `essais/unitaires/simple-depart.test.ts`, `depart.test.ts` ; `essais/app/simple-depart.test.ts`, `grille-depart.test.ts`.

Les récents se lisent par `fichiers.regarder`, tous à la fois : leur ordre ne bouge pas, et l'on ouvre l'un d'eux sans attendre les autres. La date est celle du fichier (`Recent.modifie`).

## Ce qui s'écarte de la planche `grille/Depart`

- Les cinq cartes y sont une seule entrée ; les deux autres font 76 de haut au lieu de 92, pour tenir dans la plus petite fenêtre.
- **La miniature** n'est pas celle de la planche : ses seize pads sont tirés de la musique du morceau (`vignetteDe`).
- « un .atelier » au lieu de « un .atelier ou un .sds » : la boîte d'ouverture n'accepte que `.atelier`.
