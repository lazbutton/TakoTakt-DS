# modele : le projet `.atelier`

Du TypeScript pur : ni écran, ni Electron, ni horloge. Tout s'importe de `modele/index`. La forme du fichier : `mac/contrats/PROJET.md`.

| Fichier         | Quoi                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------- |
| `kit.ts`        | le kit d'un projet neuf, et ce que pose le choix d'un modèle sur un fût                       |
| `projet.ts`     | les types, le projet neuf, où se range chaque réglage, lire une valeur                        |
| `lire.ts`       | un fichier vers un projet : version, migrations, validation (`ErreurProjet`, rien d'autre)    |
| `ecrire.ts`     | un projet vers un fichier : toujours les mêmes octets pour le même projet                     |
| `operations.ts` | tout ce qui change un projet, et son inverse                                                  |
| `compiler.ts`   | un projet, ou une opération, vers des messages du protocole                                   |
| `historique.ts` | le projet ouvert : faire, annuler, rétablir, enregistré ou non                                |
| `importer.ts`   | l'import de la DS vers un projet                                                              |
| `sons.ts`       | un son de la sonothèque : son fichier, l'index, la carte, charger, garder (`contrats/SON.md`) |
| `essais/`       | pour les essais seulement : tirages semés, faux moteur qui rejoue les messages, exemples      |

## S'en servir

```ts
const h = new Historique(lireProjet(octets)); // projetNeuf(nom), importerProjet(vidage, sds) : new Historique(p, false)
envoyer(h.tout()); // à l'ouverture, et chaque fois que le moteur est relancé
envoyer(h.faire({ op: 'regler', adresse: { tranche: 0, rang: 0, id: 'filtre1.coupure' }, valeur: 900 }, 'geste 12'));
h.finirGeste(); // le doigt se lève
envoyer(h.annuler());
valeurDe(h.projet, { tranche: 0, rang: 0, id: 'filtre1.coupure' });
ecrireProjet(h.projet); // puis h.marquerEnregistre()
```

- **Un projet ne se modifie jamais sur place.** Une opération en rend un nouveau, qui partage ce qui n'a pas changé : `===` dit si une piste, un pas, un effet est le même. Garde-le dans un `$state.raw` : un `$state` l'envelopperait et casserait ces comparaisons.
- **Lire une valeur** : `valeurDe`, ou `valeurParmi` quand on tient déjà les réglages. Jamais `reglages[id]` seul : un réglage par défaut n'y est pas, et une valeur hors de ses bornes y est telle quelle.
- **Un geste** : le même nom pour toutes ses opérations, un nom par appui. Il fait une annulation.
- **Une opération qui n'a pas de sens** (un fil absent, l'effet d'un autre emplacement) lève une `ErreurOperation` : c'est une faute de l'appelant, le projet n'a pas bougé.
- **Les textes** : `ErreurProjet` porte un `code` et l'endroit (`ou`) ; `aAnnuler` et `aRetablir` rendent l'opération. L'interface en fait ses phrases, dans `textes/`.

## Les opérations

| `op`                                                  | Ce qu'elle fait                                                                                       |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `regler`                                              | un réglage prend une valeur, ramenée dans ses bornes (le tempo au dixième) ; `null` : par défaut      |
| `verrouiller`                                         | un pas ou une frappe verrouille une cible ; `null` : il la relâche                                    |
| `poser_pas`                                           | remplace des pas (ou des frappes) qui se suivent                                                      |
| `poser_effet`                                         | pose un effet, ou vide l'emplacement ; les fils et les verrous de l'ancien partent avec lui           |
| `deplacer_effet`                                      | les effets entre les deux places glissent d'un cran ; fils et verrous suivent                         |
| `poser_fil`                                           | pose ou retire un fil (`placeDeFil` donne une place libre)                                            |
| `dessiner`                                            | le dessin d'un LFO                                                                                    |
| `poser_son`                                           | remplace le son d'une piste, et les réglages des fûts pour la batterie ; ni les pas, ni les effets    |
| `inserer_accord`, `retirer_accord`, `deplacer_accord` | la progression, et son nombre d'accords                                                               |
| `inserer_scene`, `retirer_scene`, `deplacer_scene`    | le set, et son nombre de scènes                                                                       |
| `nommer`                                              | le projet, un son, une macro, une scène                                                               |
| `ensemble`                                            | plusieurs opérations en une (un point qu'on tire sur deux réglages, Varier)                           |
| `remettre`                                            | remet des nœuds tels qu'ils étaient : l'inverse des autres, sauf d'un effet déplacé, qui se redéplace |

## Les sons (`sons.ts`)

```ts
const index = lireIndex(texte); // mac/sons/index.json : la fiche et les mesures de chaque son
const places = placesSurLaCarte(index); // par identifiant : { x, y } de 0 à 1
const son = lireFichierSon(octets); // un fichier, d'usine ou à soi ; lève une ErreurProjet
atelier.faire(chargerSon(projet, tranche, 'nappes/choeur', son)); // une opération, une annulation
ecrireFichierSon(sonDeLaPiste(projet, tranche, fiche)); // « Garder »
```

- **Charger** remplace le son, les effets et les envois de la piste, et la passe du côté Atelier ; ni les pas, ni le volume, ni le pano. Un kit ne va qu'à la batterie, un instrument qu'aux autres : sinon une `ErreurOperation`.
- `sonProche` : le son d'usine d'où vient un son importé et réglé, à `ECART_D_APRES` (15 %) au plus ; à `ECART_LE_MEME` (1 %) au plus, c'est encore lui.
- Les octets sont ceux qu'écrit le moteur : `essais` relit et réécrit chaque son d'usine.

## Compiler

Une seule règle : `compiler` et `compilerEcart` disent ce qui sépare deux projets. Un projet entier part de `PROJET_NU`, ce qu'est le moteur après `projet_debut` ; une opération part du projet d'avant. Une opération nouvelle n'a donc rien à écrire dans `compiler.ts`.

## Ajouter

- **Un réglage** : rien ici, s'il va dans un module qui existe. Une portée nouvelle : `lieuDe` et `cheminReglages`.
- **Une version du format** : voir la fin de `PROJET.md`.
