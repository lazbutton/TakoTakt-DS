# Le dossier que les appareils partagent

« TakoTakt », dans iCloud Drive (S650, S651). Le Mac y range ses morceaux ; l'iPhone et l'iPad s'en servent si l'utilisateur le choisit dans Fichiers. Aucun n'est le maître : chacun peut être sans réseau, tué au milieu, ou ouvert sur le même morceau qu'un autre. Ce fichier dit ce que tous tiennent. Qui l'écrit en code : `app/src/principal/morceaux.ts` (le Mac), `app/src/pont-coque/fichiers.ts` et `iphone/Atelier/Fichiers/Commun.swift` (une coque), `app/src/pont/partage.ts` (le nom du second, le même pour tous).

## Sa forme

- **Un morceau, un fichier** : `Nom.atelier`, à plat, au format de `PROJET.md`. Le nom du fichier est celui du morceau. Dans une coque, la page le nomme `commun/Nom.atelier`, pour ne jamais le confondre avec celui de l'app.
- **Rien d'autre** : ni index, ni verrou, ni base, ni fichier de réglages. Ce qui n'est pas un `.atelier`, ce qui commence par un point, un sous-dossier : on ne les lit pas, on n'y touche pas.
- **Ce qu'un appareil a besoin de garder reste chez lui** : la version d'avant, ce qui est en train de s'écrire, le dernier ouvert. Un export aussi : le moteur écrit son WAV sans rien savoir d'iCloud.
- Un nom se compare sans regarder les capitales, comme le font les disques d'Apple. Une place prise : « Nom 2 ».

## La marque

Le **sha256 des octets du fichier**, en hexadécimal. Ni la date, ni la taille : iCloud change l'une, et l'autre ne dit rien.

Qui ouvre un morceau en garde la marque ; qui l'écrit dit celle de ce qu'il remplace, et reçoit la nouvelle. **On ne remplace que ce qui porte encore la marque attendue**, et vérifier puis remplacer se font d'un seul tenant, sous la coordination des fichiers du système (`NSFileCoordinator`) : iCloud attend. Le fichier est entier ou il n'a pas bougé.

| Ce qu'on trouve | Ce qu'on fait |
|---|---|
| la marque attendue | on remplace |
| une autre marque, le même contenu que le nôtre | rien : c'est fait |
| une autre marque | **les deux restent** (ci-dessous) |
| plus de fichier | le morceau revient sous son nom : effacé ailleurs, il a été changé ici |

## Changé des deux côtés

Rien ne se mélange et rien ne se demande.

- **Celui qui est à sa place garde son nom. Le second va à côté**, sous le même nom suivi de celui de son appareil : « Kelp (iPhone) » (`nomDuSecond`). L'écran le dit une fois.
- **Et il y reste.** À partir de là, l'appareil enregistre dans le second : une divergence fait **un** morceau de plus, pas un par enregistrement, même avec un enregistrement toutes les trente secondes des deux côtés.
- **Un morceau changé ailleurs et pas ici se relit**, sans arrêter la musique, dès que le dossier bouge ou que l'app revient devant. C'est ce qui rend les divergences rares.

**Ce qu'iCloud met de côté.** Deux appareils sans se voir : iCloud garde l'un sous son nom et cache l'autre (`NSFileVersion`). Qui lit la liste lui donne sa place, au nom de l'appareil qui l'a écrit, puis le dit à iCloud. Trois précautions, sans quoi une divergence ferait deux morceaux :

1. un morceau du dossier a déjà ce contenu : rien à ranger ;
2. l'app l'a écrit elle-même et l'a continué depuis : sa suite est déjà rangée ;
3. un autre appareil vient de le ranger pendant que cette app le continue : la suite prend sa place (le second dont la marque est celle qu'on allait remplacer), pas un nom de plus. Une copie que l'utilisateur a faite (« Kelp 2 ») n'est jamais un second (`estUnSecond`) : rien ne s'y range tout seul.

## Quand le dossier ne répond pas

Un fichier pas encore descendu, une écriture qu'iCloud retient, un réseau parti. **Jamais d'attente sur le fil principal**, une borne à toute écriture, et le morceau à l'abri dans l'app :

- **sur le Mac** (huit secondes), il reste entier dans les données de l'app avec son billet, et va à sa place dès que le dossier répond, ou au lancement d'après. L'app le dit et peut se fermer ;
- **dans une coque** (trois secondes et demie : iOS n'en laisse que cinq à une app qui passe derrière), il s'enregistre dans le dossier de l'app, l'écran le dit, et il continue là. Ce dossier peut aussi être perdu (déplacé hors de vue, effacé, l'app réinstallée) : l'écran le dit et propose de le choisir de nouveau, le morceau ouvert n'a pas bougé.

Ce dont on n'a pas su la fin a pu se faire : on le reconnaît à sa marque, et ce n'est pas une divergence.

## Retirer, renommer

Cela vaut pour tous les appareils : l'iPhone le dit avant de retirer (« from your Mac too? »). Retirer met à la corbeille d'iCloud, d'où le morceau se reprend ; rien ne s'efface. Rien ne se déplace d'un dossier à l'autre sans qu'on le demande.

## Ce qui n'est pas vérifié

Un vrai conflit d'iCloud, et une app tuée entre l'écriture de la suite et la liste d'après : elle ne sait plus ce qu'elle a continué, et la même divergence peut alors faire un second de plus. Rien ne s'y perd.
