# Le Pupitre : les règles des écrans

Le Pupitre est un contrôleur que l'utilisateur fabrique lui-même pour son app Mac, TakoTakt Atelier (un synthé et séquenceur : pistes, scènes, batterie). Un écran OLED blanc sur noir, quatre molettes sans fin et cliquables dessous, un bouton Shift à gauche, un voyant à droite, rien d'autre. Il joue en live, dans le noir, de la tekno.

Le 26 décembre 2026, il a vu trois écrans et a dit : « C'est parfait, je garde les trois ! Continue avec tous les écrans ». Trente et un sont faits (`PLAN.md`), puis soixante-neuf de plus (`PLAN-2.md`), et il veut maintenant la pieuvre partout (`PLAN-3.md`). **Regarde d'abord `images/_tous.png`, qui les montre tous** : c'est la référence. Puis `images/mobile.png`, `images/iris.png`, `images/parapluie.png` de près (et leurs `-molette.png`), puis leur code (`mobile.js`, `iris.js`, `parapluie.js`), puis la planche qui l'a inspiré : `../references/planche-style.png`.

## Ce qu'il aime, ce qu'il refuse

- « Vraiment minimaliste et pro », « vraiment beau et soigné », « soit inventif ».
- **Ni moteur, ni courroie. Pas de batterie vue du dessus.** Rien de mécanique et lourd : des objets simples et poétiques, qu'on reconnaît d'un coup d'œil.
- Un grand chiffre a sa propre place, **jamais par-dessus un dessin**. Aucun texte non plus.
- Du trait fin : ni remplissage, ni volume, ni dégradé, ni ombre. Beaucoup de noir.
- Ne regarde pas les anciens écrans du dossier `build/pupitre/` (`ecrans/`, `reprise-26-12/`) : il a demandé de repartir de zéro.
- Ne recopie aucune image de l'OP-1 : proche du style, avec nos dessins.

## Un écran

- **Une idée par écran** : un objet, un instrument ou une figure, qui montre ce qu'on règle et bouge avec le son. Les quatre réglages se voient **sur le dessin** : tourner chaque molette doit y changer quelque chose de net, d'un bout à l'autre de sa course.
- **À la place de la couleur, l'aplomb** : chaque réglage est juste au-dessus de sa molette, à x = 16, 48, 80, 112 (à quelques points près), à la hauteur qu'on veut. De gauche à droite : molette 1, 2, 3, 4. C'est la seule règle, la même partout ; aucune légende ne l'explique.
- **Sa propre composition.** Le mobile descend en escalier, l'iris est au centre et ses valeurs le suivent en U, le parapluie abrite une rangée. Pas trois fois la même grille : ni « le dessin en haut, quatre colonnes en bas » par défaut, ni quatre coins.
- **Quand on tourne une molette** (`actif`) : son libellé et sa valeur passent au blanc, sa part du dessin aussi, le reste s'assombrit (`grisMot`, `grisNombre`). Rien ne saute de place.
- **D'un coup d'œil** : on doit comprendre à un mètre, en une demi-seconde. Un détail qui ne se voit pas à taille réelle est de trop.
- **Il bouge avec la musique** : un battement, une note, un coup, un niveau. Un mouvement par idée, pas dix. Une boucle (`FICHE.boucle`, en pas) qui se referme sans à-coup.
- Au plus bas de tout, l'écran doit être aussi beau qu'au milieu, et dire « rien » (le mobile : quatre cercles).

## Les textes

- En anglais, en capitales, avec les mots de l'app (le tableau de `PLAN.md`). Notes en lettres, C3 = MIDI 60. Le point pour les décimales.
- `petit` : petites capitales de 5 points, pour les libellés (7 au repos) et les mots encadrés (`cadre`). `fin` : grandes lettres et chiffres d'un point de trait ; r = 2 (9 de haut), 3 (13), 4 (17), 5 (21). Pas de `%` en `fin` : ni unité si elle va de soi.
- Un ou deux mots encadrés au plus. Pas de phrase.
- Tes textes les plus longs doivent tenir : essaie les vrais noms, pas seulement ceux de la démonstration. `node noms.mjs` les essaie tous. Un nom vient de l'app avec ses minuscules et ses accents : `petit` et `fin` les mettent en capitales ; `court(nom, 9)`, `bref(nom, points)` et `auPlusGrand(T, x, y, nom, points)` le font tenir.

## Le trait

- 128 × 64 points, 16 gris (0 à 15). Une coordonnée entière est le milieu d'un point : `T.trait([[3, 5], [10, 5]])` allume juste huit points. **Pose les horizontales et les verticales sur des entiers**, les sommets d'une figure aussi ; un cercle, sur un centre et un rayon entiers.
- Deux traits à moins de 2 points l'un de l'autre se mélangent : écarte-les, ou arrête l'un des deux avant (les baleines du parapluie).
- Blanc (15) pour ce qui compte, 5 à 8 pour ce qui aide, 3 au moins pour qu'un trait se voie. Un gris de 1 ou 2 fait sale.
- `T.cacher(forme)` vide ce qui est derrière avant qu'on en trace le bord : c'est ainsi qu'un objet passe devant un autre.

## Son installation : ce qui est possible

- **L'écran** : Newhaven NHD-2.7-12864WDW3, puce SSD1322, 61,4 × 30,7 mm, des points de 0,45 mm au pas de 0,48. Pas de couleur. Un petit texte de 5 points fait 2,4 mm.
- **C'est l'app qui dessine, le Pupitre affiche.** L'utilisateur code l'app : elle connaît tout du morceau et peut envoyer ce qu'il faut. Aucun écran n'est donc limité par la carte (un ESP32-S3) ni par ce que l'app dit aujourd'hui ; en échange, **chaque écran écrit la liste de ses données** (`FICHE.donnees`) : c'est elle qu'il codera. Ne demande que ce qui existe dans un séquenceur : des réglages, des niveaux, des notes, des coups, la position, un spectre, une onde. Rien qui se devine.
- **Le débit** : 25 images par seconde sur l'USB. Une image compressée pèse 3000 octets au plus, se calcule en 2 ms au plus, et n'allume pas plus de 20 % de la lumière de la dalle (elle vieillit et chauffe quand elle est pleine). `rendre.mjs` le vérifie.
- **Les mains** : tourner, cliquer, tenir une molette enfoncée en la tournant, Shift et tourner, Shift et cliquer. Rien d'autre n'existe : ni double réglage sur une molette, ni glisser, ni toucher. Une molette sans fin n'a pas de butée : une liste avance d'un choix par cran.
- **Déjà pris**, sur tous les écrans : Shift tenu montre le plan (`metro.js`) ; Shift et tourner changent de piste, de page, de mode, de tempo ; Shift et cliquer font page d'avant, lecture, annuler, page d'après.

## Le format

Un fichier par écran, `<figure>.js`, qui exporte `FICHE` et `dessiner(T, etat, t)`. `t` est en secondes ; `pas(t)` (`musique.js`) le donne en doubles croches. Même `etat`, même `t` : même image, rien au hasard (`hasard(a, b)` rend toujours la même chose). Lis `mobile.js` : c'est le modèle.

```js
export const FICHE = {
  titre: 'LIVE · EFFECTS', figure: 'un mobile',
  molettes: [{ nom: 'FILTER', de: 0, a: 100, app: 'live_dose(0, 0 à 1)', clic: 'revient à zéro' }, …], // quatre ; { nom: '' } : sans rôle ; choix: […] : une liste, v est le rang
  donnees: [{ cle: 'scene', quoi: 'le nom de la scène qui joue', quand: 'quand elle change' }, …],
  repos: { v: [64, 45, 55, 62], scene: 'DROP', …, t: secondes(4.4) },   // l'instant de l'image fixe : le plus beau
  tourne: { actif: 1, v: [64, 72, 55, 62] },                            // la même chose, pendant qu'on tourne une molette
  boucle: 32,                                                           // l'aperçu animé, en pas : 16 par mesure
};
export function dessiner(T, { v, actif, scene }, t) { … }
```

Le morceau de démonstration (`musique.js`) est le même pour tous : 140 BPM, F# mineur, huit scènes, cinq pistes, huit fûts. Sers-t'en : `frappe`, `prochaine`, `note`, `niveau`.

## Les commandes

Depuis ce dossier. Elles sont légères (une seconde ou deux), et rien ne reste ouvert.

- `node rendre.mjs <nom> --travail <fichier.png>` : huit états sur une planche (au repos, tournée, tout au plus bas, tout au plus haut, quatre instants). C'est avec elle qu'on travaille.
- `node rendre.mjs <nom> --etat '{"v":[0,2,0,45],"actif":0}' <fichier.png> [t]` : un état, à 8 points d'image par point.
- `node rendre.mjs <nom>` : les images à montrer, dans `images/`, l'aperçu animé, et le bilan. **« rien à redire »** est exigé.

Mets tes essais et tes images de travail dans ton dossier de scratchpad, pas ici.

## Façon de travailler

- **Tes fichiers, et eux seuls** : ceux que ta consigne nomme, et leurs images dans `images/`. D'autres sessions écrivent dans ce dossier en même temps : ne modifie ni `toile.js`, `poulpe.js`, `passages.js`, `lettres.js`, `musique.js`, `rendre.mjs`, `image.mjs`, `gif.mjs`, `pages.js`, ni l'écran d'une autre. Une forme qui te manque s'écrit dans ton fichier. Si un fichier commun a un défaut, dis-le dans ton message de fin.
- Ne committe rien, ne change pas de branche, ne touche à rien hors de ce dossier (`build/` n'est pas suivi par git).
- **La machine sert à d'autres** : pas de serveur, pas de compilation, pas de navigateur, pas de sous-agent, une commande à la fois.
- **Regarde chaque image en grand**, à 8 points par point, au repos et tournée, puis à sa vraie taille, avant de la montrer. Refais-la si un détail est flou, serré, sale ou illisible. Compare-la aux trois validées : elle doit pouvoir être de la même main.
- **L'idée de ta consigne est un départ** : améliore-la, simplifie-la ; si une autre est nettement plus forte, prends-la, sans reprendre l'objet d'un autre écran (`PLAN.md`, `PLAN-2.md`), et dis pourquoi en une ligne.
- **Va vite et montre tôt.** Dès qu'un écran est bon, envoie-le avec `SendUserFile` (son image au repos, sa molette tournée, son aperçu animé), une ligne de légende, puis passe au suivant. Pas de page, pas de mode d'emploi, pas de grande passe d'essais.
- Réponds en français, en phrases courtes. **Ton message de fin** : pour chaque écran, une ligne (ce qu'il montre, ce que fait chaque molette sur le dessin), le bilan de `rendre.mjs`, et ce que tu n'as pas pu bien faire. Pas de question à l'utilisateur, sauf s'il t'écrit.
