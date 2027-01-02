# modele : le projet `.atelier`

Du TypeScript pur : ni écran, ni Electron, ni horloge. Tout s'importe de `modele/index`. La forme du fichier : `mac/contrats/PROJET.md`.

| Fichier         | Quoi                                                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `kit.ts`        | le kit d'un projet neuf, et ce que pose le choix d'un modèle sur un fût                                                 |
| `projet.ts`     | les types, le projet nu, où se range chaque réglage, lire une valeur                                                    |
| `pistes.ts`     | les pistes : leur place, leur sorte, leur nom, leur teinte, la prochaine tranche libre                                  |
| `sortes.ts`     | changer une piste de type : où elle va, ce que deviennent ses pas, ce qu'elle laisse et retrouve                        |
| `variations.ts` | les seize variations d'une piste : laquelle joue, quel pas elle lit                                                     |
| `sections.ts`   | les sections : ce qu'un bras y joue, où y écrire sans changer les autres (`chezElle`), copier, allonger, les secondes   |
| `boucle.ts`     | une boucle attrapée : ce qu'en dit le moteur, la piste qu'on en fait, si elle tient                                     |
| `etaler.ts`     | SPREAD : tant de coups sur tant de pas, en pas ordinaires                                                               |
| `motifs.ts`     | les motifs prêts : sept batteries et trois basses relevées, posées dans une variation ; ne rien y composer              |
| `retour.ts`     | le point de retour : ce qui ramène le morceau à ce qu’il était, en une opération                                        |
| `lire.ts`       | un fichier vers un projet : version, migrations, validation (`ErreurProjet`, rien d'autre)                              |
| `ecrire.ts`     | un projet vers un fichier : toujours les mêmes octets pour le même projet                                               |
| `operations.ts` | tout ce qui change un projet, et son inverse                                                                            |
| `compiler.ts`   | un projet, ou une opération, vers des messages du protocole                                                             |
| `historique.ts` | le projet ouvert : faire, annuler, rétablir, enregistré ou non                                                          |
| `continu.ts`    | le coupe-continu du général, qui suit le côté des pistes                                                                |
| `importer.ts`   | l'import de la DS vers un projet, ses cinq pistes à l'Atelier                                                           |
| `sonLab.ts`     | un son du Lab de la DS (`.son`) : le relire, l'alléger, ceux que nomme un import                                        |
| `sons.ts`       | un son de la sonothèque : son fichier, l'index, la carte, charger, garder (`contrats/SON.md`)                           |
| `varier.ts`     | huit variations d'un son, et leurs bornes, module par module (`varier.commun.ts`, `varier.niveau.ts` : le niveau prévu) |
| `croiser.ts`    | quatre sons aux coins, un point : un son                                                                                |
| `macros.ts`     | les huit macros posées d'office, et ce qu'on change à une macro                                                         |
| `filtres.ts`    | ce qui ouvre un filtre d'après son type : sa coupure, la voyelle d'un Formant, la bouche d'un AOU (`ouvertureDe`)       |
| `departs.ts`    | les départs d'un morceau neuf : quatre styles et « Empty », leurs sons, leurs deux retours équipés                      |
| `essais/`       | pour les essais seulement : tirages semés, faux moteur qui rejoue les messages, exemples                                |

## Un morceau neuf (`departs.ts`)

`projetDuDepart(EMPTY, sons)` est ce que l'app crée : chaque piste a un son d'usine et ses huit macros, l'écho est dans le premier retour et la réverbe dans le second, à 100 % de mélange et le reste à ses valeurs par défaut : un envoi n'ajoute jamais de son direct. Un style de `STYLES` a de plus le rang de l'« Idée » qui fait sa boucle, que l'interface pose (`feuilles/depart/styles.ts`). Lire les sons est à l'interface aussi (`etat/departs.ts`).

`projetNeuf(nom)` reste nu : ni son, ni effet. C'est de lui que partent les essais ; l'app ne le montre jamais.

## Les pistes (`pistes.ts`)

Un projet en a de zéro à huit : autant que le contrat a de tranches de sorte `piste` (`TRANCHES_DE_PISTE`) : la batterie (`BATTERIE`, la tranche 4), et des instruments ou des kits de plus aux autres. Jamais un nombre écrit en dur, ni `NOMBRES.pistes` pour les parcourir : les tranches ne se suivent pas (0 à 4, puis 8, 9 et 10).

```ts
p.pistes[tranche]; // la piste de cette tranche ; undefined : il n'y en a pas
p.places; // la tranche de la place 1, de la place 2…
for (const { place, tranche, piste } of lesPistes(p)); // dans l'ordre des places
(placeDeLaTranche(p, 8), trancheALaPlace(p, 6)); // une place va de 1 à 8 ; null : rien là
(sorteDe(p, t), nomDeLaPiste(p, t), teinteDeLaPiste(p, t)); // ce qu'on en montre ; null, '' et null : pas de piste
tranchePour(p, 'batterie'); // celle que prend une piste de plus ; null : plus de place pour cette sorte
aUnKit(p, t); // la batterie, ou un kit de plus ; estUnKit(t, piste) sans le projet
(motifVide(p, t), aUnSonDs(p, t), reglageDeScene(t)); // « scene.basse »
```

- **`p.pistes` est rangé par tranche, et troué** : `p.pistes[8]` est la piste de la tranche 8, et une tranche sans piste n'est pas dans la liste. `map`, `some`, `forEach`, `filter` sautent les trous ; `for … of`, `[...liste]`, `with` et `find` y voient `undefined` : prendre `lesPistes`. Pour en faire une : `parTranche`, `avecPiste`.
- **`piste.nom` et `piste.teinte` ne se montrent pas tels quels** : l'un peut être vide, l'autre venir d'un fichier et dire n'importe quoi. `nomDeLaPiste` et `teinteDeLaPiste` répondent toujours par quelque chose à montrer (`TEINTES_DE_PISTE`, des noms de `teintes.css`).

- **Un kit de plus** (S116 ; `contrats/PROJET.md`, « Un kit ») : une piste d'instrument dont `piste.sorte` vaut 1. Elle a huit `futs` et aucun `pas`, comme la batterie, et sa sorte est « batterie ». **`t === BATTERIE` ne dit donc plus « un kit »** : `aUnKit`. Un réglage a sa place sur l'un ou sur l'autre, pas sur les deux (`aSaPlace` ; `adresseValide` répond oui des deux côtés, l'adresse ne dépendant pas de la sorte) ; `reglageVise` et `cheminPas` prennent donc ce qu'est la piste. Autant de kits que de pistes : il n'y a pas d'autre borne.
- **Ce que vise un fil ou un verrou** dépend de ce qu'est la piste : `viseSurLaPiste(p, tranche, cible, 'fil')` le lit dans le projet. `reglageVise`, sans qu'on lui dise « kit », prend la batterie pour le seul.

## Les variations (`variations.ts`)

Les deux cent cinquante-six pas d'une piste en font seize, A à P, de seize pas (S510, S730, S831 ; `contrats/PROJET.md`, « Les variations »). Deux réglages comme les autres : `motif.depart` pour la piste, `variationDeScene(tranche)` (`scene.variation_basse`…) pour une scène, où 0 veut dire « celle de la piste ».

```ts
variationJouee(p, t, scene); // 0 à 15 ; scene null : celle de la piste
const tour = tourDe(piste, fut); // 64 : la boucle tourne dans ses quatre lettres ; 128 : dans ses huit. tourPour(longueur), sans la piste
pasEcrit(variation, k, tour); // le pas écrit (0 à 255) que lit la boucle à son pas k
enTour(pas, variation, tour); // une rangée, dans l'ordre où la boucle la lit
rangDeFrappe(fut, pas); // l'adresse d'une frappe ; futDuRang, pasDuRang : l'inverse. Jamais fut * NOMBRES.pas + pas
PAS_PAR_TOUR; // 128 : ce que dure une boucle au plus. Jamais NOMBRES.pas, qui compte tout ce qu'un bras garde
```

- **Ce qui dessine ou écrit un motif lit la variation qui joue** : `jeuDuKit` et `ecrireLEnergie` prennent `variation` (par défaut, celle de la piste) ; `oreille` écrit dans celle de la piste, et rend des pas écrits.
- **Une piste dupliquée** joue dans chaque scène la variation de l'original ; retirée, les scènes oublient la sienne.
- **Lancer une variation en jouant** n'est pas une opération : le message `piste_variation` (`VARIATION_DE_LA_SCENE` pour la rendre à sa scène), et `magasin.variations` pour savoir laquelle s'entend et laquelle attend. Elle l'emporte sur `motif.depart` jusqu'à la prochaine scène : une page qui change celle de la piste pendant qu'une main en tient une autre ne s'entendrait pas.
- **Une case de scène pour une seule piste** (`Case` : une lettre, `'rien'`, `null`) non plus : `atelier.lancerLaCase`, le message `piste_case`.

## Les suites d'accords (`suites.ts`, S823)

Seize suites, A à P ; chaque section dit la sienne (`scene.suite`). **Le rang d'un accord est toujours l'adresse entière**, suite × 16 + place (`rangDAccord`, `suiteDuRang`) : `inserer_accord`, `retirer_accord` et `deplacer_accord` en déduisent la suite, et ne bougent qu'elle.

- **Lire** : `suiteDeLaScene`, `accordsDeLaSuite`, `nombreDAccords`, `scenesDeLaSuite`. `placeDeSuite(p, scene, mesure)` dit quelle suite joue là et d'où tout s'y compte ; `Partition` la prend. Ce qu'on entend : `ouSuite()` (`etat/suite.svelte.ts`). Lire `p.morceau.accords[k]` depuis zéro, c'est lire la suite A.
- **Écrire** : `detacher(p, scene)` lui donne ses accords, et chaque temps garde le sien, même quand elle prenait ceux du morceau en leur milieu. Seul l'arpège peut changer : si la section commençait au milieu d'un accord, il est coupé en deux, et l'arpège repart à chaque accord ; `accordsEntendus` dit d'où vient chacun. `prendreLaSuite(p, de, vers)` les partage.
- **`faireRepartir(p)`** met `morceau.repart` à 1, seulement si aucune section déjà écrite n'en change ; `detacher` s'en sert. Un morceau d'une seule section peut toujours.
- **`vueDUnTrait`** : le morceau pour un lecteur qui ne sait que la suite A (les dessins du Pupitre). Elle se regarde, elle ne s'écrit pas.

## Une boucle attrapée (`boucle.ts`)

Ce qui vient de passer devient une piste (S511) : un kit de huit tranches, un pas par tranche, sur les variations A et B (deux mesures) ou A seule (une).

```ts
const b = await attraperCeQuiVientDePasser(2); // etat/attraper.ts ; { pourquoi, manque } : pas de boucle ; null : pas de moteur
pourquoiPasDeBoucle(p, poidsDUneBoucle(tempo), { tranche }); // 'pistes', 'poids', ou null : on peut. À demander avant
atelier.faire(attraper(atelier.projet, b, { tranche })); // sans « tranche » : une piste neuve, à la dernière place
trancheDeLaBoucle(p, { tranche }); // où elle sera ; estUneBoucle(p, t), mesuresDeLaBoucle(p, t)
```

- **Sa mesure** (`b.mesure`) : celle du morceau où elle commence. Un motif de deux mesures joue sa première aux mesures paires ; d'une impaire, ses deux moitiés s'échangent.
- **Une seule opération**, un `ensemble` nommé « attraper » : un seul « défaire ».
- **À la place d'une piste**, elle joue nue : ni ses effets, ni ses envois, ni son pano, ni la variation que disaient les scènes. La piste garde sa place, son nom, sa teinte, et ce qu'elle était l'attend dans son type (`changer_sorte`). Une variation lancée à la main, elle, tient encore : `piste_variation` à 255 la rend.
- **Rien d'autre ne se tait** : ce que la boucle porte joue encore à côté d'elle. À l'écran de le couper.
- **Son poids** se prévoit (`poidsDUneBoucle`), à la règle du moteur ; trop lourde, `appliquer` lève `SamplesTropLourds`. Ce qu'elle remplace ne compte plus, ce qu'une garde retient compte.
- **Une autre boucle au même endroit** remplace les huit samples et les frappes.

**Un fichier vient de n'importe où** : ce qu'il nomme (une sorte d'effet, une source, une famille) ne s'emploie comme clé d'un objet qu'après `Object.hasOwn`, sinon « constructor » y trouve toujours quelque chose. `essais/unitaires/fuzz.test.ts` abîme de vrais fichiers et le vérifie. Un fichier de plus de 8 Mo n'est pas lu.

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

## Les numéros des scènes (`Historique.scenes`)

Le numéro de la scène de chaque place. Il la suit quand elle se déplace, une scène neuve en prend un qui n'a jamais servi, et défaire ou refaire rend ceux d'alors. Qui doit retrouver une section plus tard (une note gardée pour CAPTURE) retient son numéro, jamais son rang. Il ne s'écrit pas au fichier.

## Les opérations

| `op`                                                  | Ce qu'elle fait                                                                                       |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `regler`                                              | un réglage prend une valeur, ramenée dans ses bornes (le tempo au dixième) ; `null` : par défaut      |
| `verrouiller`                                         | un pas ou une frappe verrouille une cible ; `null` : il la relâche                                    |
| `poser_pas`                                           | remplace des pas (ou des frappes) qui se suivent                                                      |
| `poser_effet`                                         | pose un effet, ou vide l'emplacement ; les fils et les verrous de l'ancien partent avec lui           |
| `garder_etat`                                         | l'état que dit avoir le plugin d'un emplacement ; rien ne part au moteur                              |
| `tenir_bouton`                                        | une place du plugin prend un bouton, à sa valeur, ou n'en tient plus ; ce qui la menait s'en va       |
| `garder_bouton`                                       | la valeur d'un bouton tenu, tourné chez le plugin ; rien ne part au moteur                            |
| `deplacer_effet`                                      | les effets entre les deux places glissent d'un cran ; fils et verrous suivent                         |
| `poser_fil`                                           | pose ou retire un fil (`placeDeFil` donne une place libre)                                            |
| `dessiner`                                            | le dessin d'un LFO                                                                                    |
| `poser_son`                                           | remplace le son d'une piste, et les réglages des fûts pour un kit ; ni les pas, ni les effets         |
| `inserer_accord`, `retirer_accord`, `deplacer_accord` | la progression, et son nombre d'accords                                                               |
| `inserer_scene`, `retirer_scene`, `deplacer_scene`    | le set, et son nombre de scènes                                                                       |
| `retenir`                                             | ce qu'une scène retient d'une piste (S730) : une cible de verrou, sa valeur ; null : elle la relâche  |
| `nommer`                                              | le projet, une piste (vide : le nom de sa sorte), un son, une macro, une scène                        |
| `ajouter_piste`                                       | une piste d'une `sorte`, avec son premier `son`, à une `place`, un `nom`, une `teinte` (facultatifs)  |
| `retirer_piste`                                       | sa tranche redevient nue ; les scènes, les suiveurs et les Pompes l'oublient                          |
| `dupliquer_piste`                                     | tout ce qu'elle a, à une autre tranche ; un autre nom, une autre teinte ; à une `place`, ou à la fin  |
| `deplacer_piste`, `teinter_piste`                     | sa `place` (de 1 à 8) ; sa `teinte`. Rien ne part au moteur                                           |
| `changer_sorte`                                       | un autre type, avec les mêmes pas ; le son qu'elle y avait, ou `son` (« Changer de type »)            |
| `vider_motif`                                         | plus un pas ni un verrou ; la longueur et le sens du motif restent                                    |
| `ensemble`                                            | plusieurs opérations en une (un point qu'on tire sur deux réglages, Varier)                           |
| `remettre`                                            | remet des nœuds tels qu'ils étaient : l'inverse des autres, sauf d'un effet déplacé, qui se redéplace |

- **Les places se suivent** : pas de trou entre deux pistes. Demander une place libre, même la huitième, donne la première libre ; une piste retirée fait avancer les suivantes.
- **Une piste de trop**, une place hors de 1 à 8, une teinte inconnue : une `ErreurOperation`. `tranchePour` et `lesPistes` disent d'avance ce qui ira.
- **Une deuxième batterie** est un kit de plus, à la première tranche d'instrument libre (à la 4, si elle l'est) ; la dupliquer aussi. La copie joue dans les scènes où joue la batterie, mais ce qu'elles disent des fûts (`scene.fut1`…) reste à celle-ci. Ce qui écoutait la batterie entière dans la copie écoute la copie ; ce qui en écoutait un fût l'écoute encore : aucune source ne nomme les fûts d'un autre kit.
- **La sorte d'une piste ne se règle pas** : `regler` refuse `piste.sorte`. `changer_sorte` la change avec ses pas et son son. Si une seule opération fait les deux à la même tranche (un `ensemble`, une annulation), `compiler` dit la nouvelle sorte d'abord, seule : ce qui y sonnait finit alors sans claquer, avant que ses réglages ne changent.
- **Une piste ajoutée ou dupliquée est à l'Atelier**, même dans un projet de la DS : la console ne joue que les pistes du `.sds`. `aUnSonDs` dit si le bouton DS / Atelier a un sens pour une piste.
- **Un morceau repris arrive à l'Atelier** (S217) : `importerProjet` laisse `piste.cote` à sa valeur par défaut. Un morceau repris avant dit 0 dans son fichier, et y reste. `aLaConsole(p)` est le même morceau joué par la console (les côtés et le coupe-continu, rien d'autre) : d'un import, à l'octet près celui d'avant S217. L'app ne l'écrit jamais, elle ne le donne qu'au moteur (« DS original », `etat/original.svelte.ts`). Un essai qui veut la console part de là : `laDemo()` de `essais/app/parcours.ts` ; `laDemoReprise()` est la démo telle que l'app l'ouvre.
- **Ce qui écoutait une piste retirée** (le `suiveur.source` d'une autre, la `pompe.source` d'une chaîne, retours et général compris) revient à sa source par défaut, le Kick : sinon il suivrait le silence, puis la piste qui prendra cette tranche. Une piste qui s'écoutait elle-même : sa copie s'écoute elle-même. `trancheEcoutee(source)` et `sourceDeLaPiste(tranche)` passent de l'un à l'autre : les choix de ces réglages ne sont pas des tranches.

## Changer de type (`sortes.ts`)

`{ op: 'changer_sorte', tranche, sorte, son? }` (S512) : la piste garde sa place à l'écran, son nom, sa teinte, son mixage, et le rythme de ses pas. Une seule annulation.

```ts
peutDevenir(p, t, 'basse'); // faux : c'est la batterie, et les huit pistes sont prises
trancheEnSorte(p, t, 'basse'); // la tranche où elle sera ; null si elle ne peut pas
atelier.faire({ op: 'changer_sorte', tranche: t, sorte: 'basse', son: { id, fichier } });
```

- **Sa tranche peut changer** : la batterie a la sienne (la 4), qui ne peut pas être un instrument. Un instrument qui devient un kit la prend si elle est libre, et reste chez lui sinon ; mais si les scènes disent encore quels fûts jouait la batterie qui l'a quittée, elle attend celle-ci. Qui tient une piste par sa tranche la demande avant, ou la retrouve par sa place. Les scènes et ce qui l'écoutait la suivent.
- **D'un instrument à l'autre, les pas ne bougent pas** : le type est ce que dit le motif (`MOTIFS`), et chaque pas garde sa note et son degré, joués ou non. Un pas qui devient une mélodie sans avoir jamais dit sa note prend celle d'un contour, dans le ton du morceau ; il la rend en repartant, si on n'y a pas touché.
- **Entre un instrument et un kit**, chaque variation qui ne joue rien à l'arrivée prend le rythme de l'autre. Vers un kit, un fût par pas : le kick à la blanche, la caisse à la noire d'après, le charley à la croche, la perc ailleurs. Vers un instrument, le rythme d'un seul fût : le premier qui joue, de perc, tom, caisse, kick, clap, ride, ouvert, charley.
- **Ce qu'elle avait dans un type l'y attend** (`piste.gardes`) : son son, ses effets, ses envois, son sens, ses fûts ou ses pas, son côté DS. `son` ne sert donc qu'à un type où elle n'est jamais allée ; sans lui, un instrument garde le son d'avant, un kit prend celui du kit de départ.
- **Aller et retour rendent le même morceau, octet pour octet**, si l'on n'a rien fait entre les deux : `gardes` ne porte ni un rythme qui se referait, ni un type où l'on n'a fait que passer. Il pèse dans les 6 Mo des samples et des plugins ; le moteur n'en reçoit rien, et une copie de la piste ne l'emporte pas.
- **Un verrou, un fil, une macro qui ne vise plus rien** s'en va. Le verrou d'un effet que le nouveau son remplace revient avec l'ancien, sauf si son pas a été effacé.

## Les plugins (S223)

L'effet dont la `sorte` est `PLUGIN` porte un `plugin` : son identité, son nom, son éditeur, son état en base 64 (`contrats/PROJET.md`, « Un plugin »). Les autres n'en ont jamais.

- **`etat` vide** : posé, pas encore lu. Le poser sur un plugin qui en avait un le recharge à neuf (`seRepose`, `compiler.ts`) : le moteur ne sait pas rendre son état de départ à un plugin.
- **`garder_etat`** range ce que le plugin dit avoir. Rien ne part au moteur, c'est lui qui le dit ; l'annuler lui rend l'ancien. `Historique.completer` fait la même chose sans annulation, quand personne n'y a touché.
- **Le poids** : un état fait 3 Mo au plus (`ETAT_MAX`, la borne du moteur), et tous ceux d'un morceau, avec ses samples et ses bras imprimés, 16 Mo en base 64 (`ETATS_MAX`, S731), soit 12 Mo d'octets : le fichier reste sous les 18 Mo au-delà desquels il ne se rouvrirait pas. Une opération qui dépasse lève `EtatsTropLourds`, un état comme une piste dupliquée. Un fichier déjà trop lourd se lit et se change, tant qu'il ne grossit pas.
- **Ses boutons** (S640) : `plugin.boutons` dit ce que tient chacune de ses huit places, jusqu'à la dernière occupée (absent : aucune) ; ce que vaut une place est son réglage, `idDeLaPlace(k)` (`plugin.bouton1` à `plugin.bouton8`), qu'on règle, mène et verrouille comme un autre. `placeDuReglage(id)` fait l'inverse. La règle entière : `contrats/PROJET.md`, « Ses boutons ».
- **Un effet, pour ce dossier**, est un module de `MODULES_DES_EFFETS`, pas « un module qui a une famille » : celui des plugins n'en a pas.
- **Un synthé en plugin** (S641) joue une piste d'instrument à la place de ses voix : `piste.synthe`, un effet comme les autres au rang `SYNTHE` (8). `poser_effet` à cet emplacement le pose ou l'ôte (null) ; `garder_etat`, `tenir_bouton`, `regler`, les fils et les verrous le nomment par ce rang. `effetDe(p, tranche, rang)` et `etages(bus)` le comprennent, `bus.effets` non : un écran qui dessine la chaîne n'a rien à en savoir. Il passe la piste du côté Atelier, s'en va quand on charge un son, attend dans les `gardes` quand elle devient un kit. Version 7 du fichier, pour les seuls morceaux qui en ont un.
- `lesPlugins(p)`, `pluginDe(p, tranche, rang)`, `poidsDesEtats(p)`. « Vary » et « Cross » laissent un plugin tel quel ; aucune macro d'office ne le mène.

## Les sons (`sons.ts`)

```ts
const index = lireIndex(texte); // mac/sons/index.json : la fiche et les mesures de chaque son
const places = placesSurLaCarte(index); // par identifiant : { x, y } de 0 à 1
const son = lireFichierSon(octets); // un fichier, d'usine ou à soi ; lève une ErreurProjet
atelier.faire(chargerSon(projet, tranche, 'nappes/choeur', son)); // une opération, une annulation
ecrireFichierSon(sonDeLaPiste(projet, tranche, fiche)); // « Keep »
```

- **Charger** (`chargerSon`, dans `operations.ts`) remplace le son, les effets et les envois de la piste, et la passe du côté Atelier ; ni les pas, ni le volume, ni le pano. Un son de la famille `kits` va sur toute piste qui est un kit, et sur elle seulement : sinon une `ErreurOperation`.
- **Les familles d'une piste** (S211) : `FAMILLES_DE_LA_SORTE` dit celles où une piste cherche d'abord son son, d'après sa sorte ; `famillesPour(sorte)`, toutes celles qui lui vont, celles-là devant. Un kit ne prend que des kits.
- `sonProche` : le son d'usine d'où vient un son importé et réglé, à `ECART_D_APRES` (15 %) au plus ; à `ECART_LE_MEME` (1 %) au plus, c'est encore lui.
- Les octets sont ceux qu'écrit le moteur : `essais` relit et réécrit chaque son d'usine.

## Les macros (`macros.ts`)

Un son arrive avec ses huit macros (les sons d'usine) ou sans aucune (un morceau de la DS, une piste neuve, un son gardé sans en avoir). Sans aucune, il reçoit huit macros d'office, d'après ce qu'il joue.

```ts
avecLesMacrosDOffice(p); // chaque piste sans macros a les siennes : un import, un projet neuf
avecLesMacros(p, operation); // cette opération, et ce que demandent les macros, d'une annulation (atelier.faire)
macrosDOffice(p, tranche); // la règle : toujours les huit de huit.ts, { nom, repos, fils, reglages, effets }
(poserLesMacros(p, t), remettreLaMacro(p, t, rang), viderLaMacro(p, t, rang)); // des opérations ; null : impossible
assignerLaMacro(p, t, rang, 'filtre1.reso', { aLaPlace, nom }); // à la place de ce qu'elle mène, ou en plus
```

### La règle

Les mêmes huit sur tous les sons (S212), dans l'ordre des molettes ; leurs noms : `huit.ts`. Pure et sans hasard : pour chaque place, le premier chemin qui convient. Au repos, une macro ne change rien : à 0 elle ajoute ; à 50 elle va des deux côtés ; à 100 elle retire. **Une molette dont le son n'a pas l'organe l'allume** : elle pose un effet de plus au bout de la chaîne, à 0 % de mélange (sa sortie est alors l'entrée, au bit près), et la molette le dose.

Trois endroits disent cette règle, et disent la même : ici, `poser_les_huit` de `moteur/src/outils/huit.cpp` (les sons de la DS et leurs versions poussées), et les sons écrits à la main de `mac/sons/`, que `atelier-moteur --recabler-sons` recâble (il garde le fil d'une macro qui faisait déjà ce rôle, avec sa course). Un essai compare les deux premiers sur les 57 sons de la DS, un autre lit les huit noms dans les 265 fichiers.

**Un instrument**

| Place | Molette | Ce qui se prend d'abord                                                                                                                                                             | Sinon                                                                                                                                      |
| ----- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1     | Cutoff  | la coupure du premier filtre qui en a une, ±2,5 octaves ; un passe-bas ouvert (12 kHz et plus) : elle part à fond et le ferme de six octaves                                        | un Formant ou un AOU seul : sa voyelle, sa bouche ; aucun filtre : un Bas 12 s'allume, muet, et elle le ferme                              |
| 2     | Reso    | la résonance de ce filtre ; un passe-bas ouvert descend en même temps de trois octaves, de quatre s'il filtre un sinus ; un sinus sous un filtre à 3 kHz et plus : de deux et demie | celle du filtre qui s'allume                                                                                                               |
| 3     | Drive   | la Saturation posée, sinon la Distorsion : sa dose et son gain                                                                                                                      | celle du filtre ; déjà haute (40 %), un son plein de bruit (30 %), un carré sous un filtre fermé : une Saturation de plus, après le filtre |
| 4     | Noise   | le bruit, en plus ; au-dessus de 30 %, des deux côtés                                                                                                                               | un son tout en bruit : elle part à fond, et baissée, une note prend la place du bruit                                                      |
| 5     | Vibrato | le Vibrato posé ; sinon la hauteur, un demi-ton, par un LFO dont rien ne se sert                                                                                                    | un son tout en bruit : la coupure de son filtre ; plus de LFO : un Vibrato de plus                                                         |
| 6     | Decay   | `ampli.longueur`, de ×0,25 à ×4 ; un Résonateur posé : sa durée la suit                                                                                                             |                                                                                                                                            |
| 7     | Width   | la Largeur posée (un son en mono : elle lui fabrique un côté, muet au repos)                                                                                                        | la largeur de la tranche, si le son a deux côtés ; sinon une Largeur de plus                                                               |
| 8     | Space   | la Réverbe et l'Écho posés                                                                                                                                                          | les envois vers les retours qui ont leur effet ; aucun : l'envoi vers la réverbe                                                           |

**Un kit**

| Place | Molette | Ses fûts en couches                                                       | Un kit de la DS tel quel                                                 |
| ----- | ------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 1     | Tune    | l'accord des corps, et celui des bruits de métal                          | l'Égaliseur : une bosse qui se déplace, de 36 à 400 Hz                   |
| 2     | Tone    | la coupure des bruits                                                     | l'Égaliseur : les aigus contre les graves                                |
| 3     | Drive   | la saturation de chaque fût                                               | les Bits : poussés, ils écrêtent                                         |
| 4     | Noise   | le niveau des bruits                                                      | les Bits : il en manque                                                  |
| 5     | Snap    | le niveau des claques                                                     | l'Égaliseur : la présence, à 3,5 kHz                                     |
| 6     | Decay   | le déclin des corps et des bruits, la durée des claques, de ×0,25 à ×4    | la Porte : elle part à fond, et baissée, elle coupe la queue des frappes |
| 7     | Width   | la Largeur posée ; sinon la largeur de la tranche, si le kit a deux côtés | les fûts s'écartent par leur pano, sauf le kick                          |
| 8     | Space   | comme un instrument                                                       | comme un instrument                                                      |

Un fût de la DS tel quel ne prend de sa couleur que le pano et les envois : ses six premières molettes passent donc par la chaîne de la piste, de **trois effets partagés** (un Égaliseur, des Bits, une Porte), muets tant qu'aucune n'est tournée. Tune n'accorde donc pas les fûts, il en déplace le corps ; Decay ne peut que raccourcir. Les accorder pour de bon demanderait que le moteur relise `fut.ds_accord`, `ds_declin` et `ds_timbre` après la grille des fils (`moteur/src/batterie/batterie.cpp`, `son_voulu`) et refasse le son à chaque pas de la molette.

- **Les emplacements** : la règle en prend un ou deux aux sons de la DS (la Largeur d'un son en mono ; une Saturation à ses bruits et à ses carrés), trois au plus à n'importe quel instrument, trois à un kit de la DS ; un son écrit à la main n'en prend le plus souvent aucun (36 sur 151 en ont reçu un, trois d'entre eux deux). Jamais une Réverbe de plus : un morceau neuf a ses retours, l'envoi suffit, et sans eux il attend.
- **Un effet de la règle qu'on retire** emporte ses fils : sa molette ne mène plus rien, et sa bulle le dit (« Drives nothing ») ; « Default », dans son volet, repose l'effet. Une chaîne déjà pleine : la molette prend ce qui reste, un pano ou le sous-oscillateur.
- **Le volume rattrape** ce qu'une molette ôte ou ajoute, par un fil de la même macro vers `ampli.volume`, borné au volume du son. Les sons d'usine le mesurent ; ici il se prévoit (`varier.niveau.ts`), pour Cutoff, Reso, Drive et le Noise d'un son tout en bruit : une trentaine de millisecondes par piste. Plus fort, le son garde 2 LU, et les huit ensemble ne retirent jamais plus des trois quarts du volume : ces retraits s'additionnent, deux molettes suffiraient sinon à le faire taire. `laRegle` rend la règle sans lui.
- **Rien d'éteint** : ni un filtre, un oscillateur ou un effet coupés, ni un envoi vers un retour sans effet (il ne ferait que remettre du son direct).
- **Des enveloppes, seule la longueur se mène** (`ampli.longueur`, S202) : ni l'attaque ni la relâche ne se modulent (`se_module`), assignées à la main non plus.
- **Jamais par-dessus** : une seule macro nommée ou câblée, et la règle ne pose rien.
- **Une piste de la console DS** (`piste.cote` à 0) : la console joue son propre son, où aucun fil n'a prise. Tourner ou verrouiller une macro qui mène quelque chose passe la piste à l'Atelier, dans la même annulation.
- **Un projet d'avant** s'ouvre tel quel, macros vides comprises : l'ouvrir ne le modifie pas. L'interface les pose quand on en tourne une.

## Varier (`varier.ts`)

```ts
const huit = varier(son, graine); // toujours les mêmes huit ; « Again » : une autre graine
varier(son, graine, { ampleur: 0.6, garde: 'enveloppes' }); // ampleur : 0 à 1 (0,25 sinon) ; garde : GARDES
uneVariation(son, graine); // la première des huit, seule, pour le huitième du calcul : « Vary », sur place (S211)
atelier.faire(chargerSon(projet, tranche, id, huit[2]));
```

- **Semé réglage par réglage** : d'après la graine, le rang de la variation et l'identifiant. Un réglage de plus au registre ne change pas le tirage des autres ; une autre ampleur va plus loin dans la même direction. Une variation bouge surtout un module, une autre surtout un autre.
- **Les macros** varient aussi, celles qui compensent leur niveau comprises ; pas celle qui ne fait que du volume, ni celle qui déplace la note.
- **Ne bougent jamais** : l'accord, l'octave, le mode et le premier oscillateur (les autres : ±6 centièmes à pleine ampleur, sauf s'ils sont accordés exactement sur lui) ; une enveloppe ou un fil qui mène la hauteur (un vibrato, à peine) ; le volume et les sorties ; Mono et Legato, le glissé, les phases, les bascules, les routages.
- **Les bornes** : `BORNES_DU_SON`, `BORNES_DES_EFFETS` et `BORNES_DES_FUTS`, avec leurs raisons. `ecart` est une part de la jauge, à pleine ampleur ; un son déjà hors des bornes n'y est pas ramené. Un effet nouveau varie de ±12 % sur ce qui se module, sans rien écrire ; un réglage du son nouveau ne varie pas tant qu'il n'est pas dans la table.
- **Un choix** change rarement (un son sur trois en a un à 25 %), vers un voisin qui sonne : `voisins`.

## Croiser (`croiser.ts`)

```ts
const v = croiser([hautGauche, hautDroit, basGauche, basDroit], x, y); // x de gauche à droite, y de haut en bas, 0 à 1
partsDuPoint(x, y); // ce que pèse chaque coin, dans le même ordre ; leur somme est 1
```

Dans un coin, c'est l'objet du coin lui-même. Ailleurs :

| Quoi                                         | Ce qu'il devient                                                                                                                                                                 |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| un réglage continu                           | mêlé sur sa jauge, prolongée en ligne droite sous son plancher (`placeDe`, `aLaPlace` de `varier.commun.ts`) : un temps de 0,2 ms ne revient pas à 0                             |
| un choix, un entier (accord, nombre de voix) | celui du coin le plus proche                                                                                                                                                     |
| un module éteint ou muet dans un coin        | compté à zéro, et ses réglages ne comptent pas : il monte avec ceux du coin qui l'a                                                                                              |
| les effets                                   | les chaînes réunies, chacun pour sa part (son « mélange » ; un vibrato, par sa profondeur), dans un ordre qui ne dépend pas du point ; huit au plus, ceux du plus proche d'abord |
| les fils                                     | réunis, chacun pour sa part ; ils suivent leur effet s'il change d'emplacement                                                                                                   |
| les macros, leurs noms, leurs fils           | ceux du plus proche ; du même nom ailleurs, leurs valeurs se mêlent                                                                                                              |
| le dessin d'un LFO                           | va avec sa forme : le plus proche des coins qui se servent de ce LFO                                                                                                             |
| les fûts d'un kit                            | fût à fût ; leurs dosages, qui vont au carré, se mêlent en puissance ; un fût rejoué tel quel ne dit rien de ses couches ni de sa couleur                                        |
| le nom, la famille, la note                  | du plus proche ; plus de `ds` ni de `pousse_de`                                                                                                                                  |

Quatre kits ou quatre instruments : sinon une `ErreurOperation`. Garder les mêmes objets pour les coins pendant qu'on tire le point : leur niveau prévu se retient.

## Les fûts d'un kit (`futs/`, S304)

Du TypeScript sans écran ; tout s'importe de `modele/index`. Chaque fonction rend une opération, qui s'annule d'un coup, ou `null` quand il n'y a rien à faire.

| Quoi                                                                                                                                                                                                                                                                                     | Où            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Sa boucle : `longueurDuFut`, `longueursDesFuts`, `boutDuMotif` (le plus long). Aucun autre code ne lit `motif.longueur` pour un fût ; un écran passe par `Partition.rangDuFut`, `GrilleDePiste.longueurDe` et `seJoue`, et la change par `bouclerLeFut` (`modes/zones/grille/gestes.ts`) | `longueur.ts` |
| Son niveau en dB : `niveauDuFut`, `reglerLeNiveau`                                                                                                                                                                                                                                       | `niveau.ts`   |
| La carte : `sonsDuFut(f)`, `sonALaPlace(f, x, y, miens)` (le son qu'on y entend, ses voisins, l'énergie visée), `autourDe`, `melerLesFuts`                                                                                                                                               | `carte.ts`    |
| Prendre : `prendreUnFut`, `prendreUnKit` ; d'où il vient : `sonDuFut`, `placeDuFut`, `futsDAilleurs`, `sonVoisin` ; `varierUnFut` (repartir toujours du son d'origine)                                                                                                                   | `prendre.ts`  |
| Choked by, Ducks bass, Glue : `etoufferPar`, `pousserLaBasse`, `coller`, et ce qu'ils valent (`etouffePar`, `pousseeDeLaBasse`, `colleDuKit`)                                                                                                                                            | `effets.ts`   |

- **Les 640 sons** sont dans `mac/sons/futs.json`, avec leur place. Entre deux sons, un son de la DS est joué par ses couches ; sur sa place, tel quel. La carte se refait quand il en vient d'autres, et les places bougent un peu : un son d'usine se montre où elle le met aujourd'hui, pas où le morceau l'avait noté (`placeDuFut`).
- **Quels modèles sont de la DS** : `estDeLaDs(modele)` et `modeleDuSonDs(son)` (`ds.ts`), jamais une comparaison à 4. Ses sons Tek et Zap sont au bout de la liste, après ceux de l'Atelier.
- **D'où vient un son** (`Fut.son`) n'est au fichier que si on l'a pris à part ; sinon il se retrouve d'après ses réglages. Le moteur ne le reçoit pas.
- **Les effets de Ducks bass et de Glue** se reconnaissent à la clé `pose_par` : un effet posé par l'utilisateur ne l'a pas.

## Leur niveau (`varier.niveau.ts`)

Les deux rendent un son au niveau du sien (ou entre ceux des coins). Ce niveau est **prévu**, en une quinzaine de millisecondes, par une voix réduite : mêmes lois que le moteur (les voix entières et le bruit de la DS compris), 32 kHz, mono, cinq notes. Elle ne sert qu'à comparer deux sons proches. **Une loi changée dans `moteur/src/voix/` s'y reporte** ; un essai compare la prévision aux mesures de l'index.

- La mesure vraie : `atelier-moteur --intensites` (un son par ligne à l'entrée, « LUFS crête » par ligne à la sortie, une demi-seconde de calcul par son). `monterDe(son, visée − mesure)` ramène alors le son à sa place.
- **Mesuré** par le moteur, le 23 décembre 2026, parmi les 257 instruments d'usine. Croiser, 1 000 points entre quatre sons au hasard : 0,8 LU d'écart-type, 988 à ±3 LU, le pire à 7,6 ; entre sons de la DS seuls, 120 sur 120. Varier, 1 000 variations : 0,9 LU, 979 à ±3 LU, le pire à 8,2 ; à 25 % d'ampleur, 743 sur 752. Le temps : `varier` 0,2 s (0,4 au pire), `croiser` 13 à 24 ms par point.
- **Un son qui sort de ±3 LU** : rien ne le voit sans le mesurer. Sa mesure et `monterDe` le ramènent à sa place. Ce que la prévision sait mal : la Distorsion, les Bits, le Résonateur, les Grains, l'Exciteur sur un son aigu ; deux oscillateurs presque accordés ; un formant près d'une harmonique. Les plus difficiles : Ivoire, Larsen, Tuyaux, Bavard, Chute.
- La glisse n'est pas dans la prévision, ni sa loi (« Droite », « Expo ») : elle ne change pas le niveau (0,01 LU, mesuré jusqu'à 300 ms).
- `monterDe` règle là où la sonothèque règle : la sortie de la Largeur, sinon le volume de l'ampli, puis la sortie d'une Largeur partielle s'il bute ; un kit, ses fûts, tous d'autant. Ce qui mène le volume (un trémolo, une macro qui compense) et ses bornes montent avec lui.
- Le niveau d'un kit n'est pas prévu : ses variations et ses croisements ne sont pas corrigés. Entre les huit kits d'usine : 33 croisements sur 40 à ±3 LU (le pire à 5,3, et 1,4 LU trop fort en moyenne) ; 24 variations sur 24 à 25 %, 21 sur 24 à pleine ampleur.
- `ATELIER_BANC=250 ATELIER_GRAINE=1 npx vitest run src/modele/croiser` (ou `varier`) en mesure 250 et note les pires dans `mac/build/banc-varier-croiser.txt` ; quatre graines en font mille.
- `ATELIER_ECOUTE=1 npx vitest run src/modele/varier src/modele/croiser -t écouter` en écrit quelques-uns dans `mac/build/ecoute/varier/` et `croiser/`.

## Un bras imprimé (`imprimer.ts`, S642)

Ce qu'il faut savoir d'un bras pour le rendre en son, et de ce son pour dire s'il est à jour. `impulsionsDuBras` et `variationsDuBras` : ce qu'on imprime ; `projetAImprimer` : le morceau à rendre, le fader du bras à zéro ; `empreinteDuBras`, `etatDImpression` : à jour ou non ; `pourquoiPasImprimer`, `poidsPrevu`, `placePourImprimer` : avant de le demander. L'opération `imprimer` le range ou l'ôte ; `changer_sorte` le met en garde, `dupliquer_piste` le copie s'il tient ; trop lourd, elle lève `ImpressionTropLourde` et le morceau n'a pas changé.

`compiler`, `compilerEcart` et `compilerOperation` prennent en dernier ce que joue la machine (`Machine` : `RIEN_NE_MANQUE` sans rien, `SANS_PLUGIN` pour un téléphone). `brasVu` décide : le bras vivant, ou `brasImprime`, ses boucles, et tout le reste du bras sans les plugins qui manquent : ce que jouent un clavier, ou une variation sans boucle. `ecritDuBras` est l'empreinte de ses notes : changée, l'impression se tait et le bras joue ses voix (`joueSonImpression`). Un morceau sans bras imprimé dit les mêmes messages quelle que soit la machine.

## Compiler

Une seule règle : `compiler` et `compilerEcart` disent ce qui sépare deux projets. Un projet entier part de `PROJET_NU`, ce qu'est le moteur après `projet_debut` ; une opération part du projet d'avant. Une tranche sans piste y vaut `pisteVide` : une piste ajoutée en part, une piste retirée y revient. Une opération nouvelle n'a donc rien à écrire dans `compiler.ts`.

## Le sample d'un fût (S305, S322)

`fut.echantillon` : son nom, sa fréquence, ses canaux, ses octets en base 64 (`contrats/PROJET.md`, « Un sample »). `fut_echantillon.actif` le fait jouer. `poser_fut` et `poser_son` le prennent, le gardent si leurs réglages l'allument encore, et l'ôtent sinon ; de l'écran, un fichier se pose par `prendreUnSample` (`modes/zones/futs/samples.svelte.ts`). `lesSamples`, `poidsDesSamples` ; `futAGarder` (`futs/sample.ts`) : ce que range « Keep », Tune et Decay dans les octets du sample. Les samples et les états des plugins partagent `ETATS_MAX` : ce qui les ferait dépasser lève `SamplesTropLourds`.

## Vers la DS (`versDs.ts`, S643)

L'import à l'envers. Cinq places (`PLACES_DS` : accords, basse, arpège, mélodie, batterie), un bras et une variation par place.

```ts
const choix = choixDOffice(p); // qui va où : (BrasVersDs | null)[], cinq places
placesPour(p, tranche, { variation, imprime }); // celles où ce bras peut aller, pour en choisir une autre
const { demande, bras, morceau } = versDs(p, choix); // ce qu'on donne au moteur, et tout ce qui se perd
const { version } = versDs(p, choix); // 11 : des scènes ont leurs accords, une DS d'avant ne le lira pas ; 10 sinon
```

- **`bras`** : tous ceux du morceau, `place` (null : il reste là), `sort` et `pertes`. Les sorts : `tel_quel`, `proche`, `sans_plugin`, `sans_effets`, `imprime`, `laisse`. Les pertes sont des codes (`PERTES_D_UN_BRAS`) ; leurs mots sont à l'écran.
- **`morceau`** : ce que perd le morceau entier (`tempo`, `repart`, `general`, `retours`, `nom`…). Ses accords n'y sont jamais.
- **Les accords de chaque scène** (S841) : `progressionsPourLaDs(p)` dit quelle suite va à chacune des huit progressions de la DS, et laquelle joue chaque scène ; rien d'autre ne choisit une lettre (`contrats/VERS-DS.md`). Elle remplace `suitePourLaDs`.
- **Au retour**, `importerProjet` en fait les huit premières suites, aux mêmes lettres, et met la scène où était la DS dans `ecran`, sous « compose.section » : la section qu'on montre, d'où repart LOOP. La regarder ailleurs ne change rien à ce qui part vers la DS.
- **Dans un essai** : `essais/progressions.ts` fait des morceaux dont les scènes ont leurs accords, et deux témoins disent l'accord de chaque temps, l'un comme l'Atelier, l'autre comme la DS.
- **D'office**, un bras qui a un plugin part imprimé s'il l'est (`imprimer.ts`), à la mélodie, ou à la basse quand la suite d'accords tombe juste dans sa boucle ; si les deux sont prises, il garde sa place et joue ses voix.
- **`demande`** va à `atelier-moteur --vers-ds` (`contrats/VERS-DS.md`), dont `ReponseVersDs` est la réponse. Son `timbre` dit de combien un son `proche` s'écarte : sous 1 dB, c'est le même.
- **Un effet qui dort ne compte pas** : à 0 de mélange, comme en posent les huit molettes.

## Les sons du Lab d'un morceau de la DS (`sonLab.ts`)

La forme : `contrats/PROJET.md`, « Un son du Lab ». `importerProjet(vidage, sds, fichiers)` reçoit les `.son` trouvés sur la carte, par leur nom, et les met à l'origine du morceau (`origine.sons`), allégés de ce que seul le Lab relit.

- `sampleDeLaPiste(p, tranche)` : ce qu'elle joue à la place de son premier oscillateur ; rien, d'un kit ou d'une piste sans sample. `estDeLOrigine` : ses octets sont ceux du morceau, et ne s'écrivent pas deux fois.
- `samplesDeLaDs(p, tranche)` : ceux que nommait la DS, et leur sort : `ici`, `console` (un nuage à deux samples, que la voix ne sait pas lire : `piste.cote` 0), `manque`.
- **Un autre son sur la piste l'ôte** ; « Vary » et un croisement le gardent (celui du plus proche) ; « Keep » le range avec ses octets.
- **Au moteur** : `son_lab` pour ceux de l'origine, avant le `ds_projet`, puis `piste_son`. Celui d'une piste d'un autre morceau part sous le nom « tranche/nom », que nul fichier de la carte ne peut avoir : deux morceaux ont pu nommer pareil deux sons.

## Ce que joue un kit (`futs/jeu.ts`, S301)

`jeuDuKit(p, tranche, { scene, main, fill, variation })` rend huit fûts de soixante-quatre pas : ce qu'on entend, et d'où ça vient (`genre` : `ecrit`, `ajoute`, `retire`, `fill`). Un dessin des pas d'un kit passe par lui, jamais par les seuls réglages : l'énergie et un fill changent ce qui joue sans rien écrire. `comptent` : les fûts que la scène fait jouer (`futsDeLaScene`), à qui l'énergie compare une frappe ; ce que montre l'écran vient tout fait de `jeuMontre` (`modes/zones/futs/jeu.svelte.ts`). `fill` : `fillTenu(live.fill)`, ou `fillDeLaMesure(p, tranche, mesure, depuis)` pour celui qui vient seul. `ecrireLEnergie` : l'opération de « Write it ». `longueurDuFut` : la seule façon de lire la boucle d'un fût. La même loi est dans le moteur (`moteur/src/sequence/futs.h`), jugée sur les mêmes vecteurs.

## Ajouter

- **Un réglage** : rien ici, s'il va dans un module qui existe. Une portée nouvelle : `lieuDe` et `cheminReglages`.
- **Une version du format** : voir la fin de `PROJET.md`.
