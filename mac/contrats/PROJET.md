# Le projet `.atelier`

Le fichier d'un projet de TakoTakt Atelier. L'app seule le lit et l'écrit (`mac/app/src/modele/`) ; le moteur reçoit des messages.

- **Un JSON versionné**, en UTF-8. `"format": "takotakt-atelier"`, `"version": 2` ; 3 dès qu'une autre piste que la batterie est un kit ; 4 dès qu'un emplacement porte un plugin ; la suite sous « Les versions ».
- **Les réglages par identifiant** : `"filtre1.coupure": 3300`. La clé est l'identifiant du registre (`reglages/`), la valeur est dans l'unité du réglage. Jamais de code numérique dans le fichier : les codes ne servent qu'au protocole.
- **Seul ce qui s'écarte de la valeur par défaut s'écrit.** Un réglage absent vaut sa valeur par défaut du registre, une clé vide ne s'écrit pas, une liste s'arrête à sa dernière place occupée. Une valeur par défaut qui change dans le registre change donc le son des projets déjà enregistrés.
- **Ce que cette version ne connaît pas se garde** (un réglage, un effet, une source, une clé d'une version plus neuve ; un réglage retiré) : relu, réécrit tel quel, jamais envoyé au moteur.
- **Une valeur hors de ses bornes se garde aussi**, mais se lit et se joue dans ses bornes. Une valeur qui n'est pas un nombre, pour un réglage connu, fait refuser le fichier.
- **Le même projet donne les mêmes octets** : les clés du format dans l'ordre ci-dessous, les réglages par ordre alphabétique, connus ou non.
- **Ce que le moteur ne lit pas reste dans le fichier** : les noms, l'origine d'un son, l'état de l'écran.

## Sa forme

```
{
  "format": "takotakt-atelier", "version": 2,
  "nom": "Démo",
  "origine": { "ds": "demo.sds", "sds": "U1lEUw…",        // s'il vient de la DS : son fichier, et ses octets en base 64
               "echo_niveau": 40, "echo_retour": 50, "echo_temps": 6, "solo": 0, "version": 7, "volume": 100 },
  "morceau": { "reglages": { "morceau.tempo": 124 },
               "accords": [ { "accord.duree": 8, "accord.fondamentale": 11, "accord.qualite": 3 }, … ],
               "scenes": [ { "nom": "Intro", "reglages": { "scene.cycle": 4, "scene.melodie": 0 } }, … ] },
  "pistes": [                                             // dans l'ordre de leurs places ; aucune, ou jusqu'à huit
    { "adresse": 0, "nom": "Accords", "teinte": "rose",   // la tranche où elle vit, son nom, sa teinte
      "reglages": { "piste.cote": 0 },
      "ds": { "patch": [ 68 valeurs ], "prereglage": "Flûte", "canal": 0, "sortie": 1 },   // le son de la DS, tel quel
      "son": { "nom": "Flûte", "origine": "",
               "reglages": { "filtre1.coupure": 3300, "osc1.onde": 3, "suiveur.source": 6 },
               "fils": [ { "source": "lfo2", "cible": "filtre1.coupure", "reglages": { "fil.quantite": 38 } }, null, … ],
               "dessins": { "lfo2": [ [0, 1, 0], [0.19, 0, 0] ] },
               "macros": [ { "nom": "Souffle", "reglages": { "macro.valeur": 42 } }, … ] },
      "motif": { "motif.longueur": 32 },
      "pas": [ { "pas.actif": 1, "pas.note": 59, "verrous": { "filtre1.coupure": 1900, "saturation.gain@2": 6 } }, {}, … ],
      "effets": [ { "sorte": "saturation", "reglages": { "emplacement.actif": 0, "saturation.gain": 12 } }, null, … ],
      "tranche": { "tranche.envoi_echo": 31, "tranche.volume": -3.5 } },
    …
    { "adresse": 4, "nom": "Batterie", "teinte": "cyan",
      "son": { "nom": "Kit", "fils": [ … ], "macros": [ … ] },                            // un kit : pas de « pas »
      "motif": { … },
      "futs": [ { "reglages": { "fut.modele": 1, "fut_corps.accord": 52 }, "frappes": [ { "frappe.actif": 1 }, … ] }, … ],
      "effets": [ … ], "tranche": { … } }
  ],
  "retours": [ { "effets": [ { "sorte": "echo" } ], "tranche": { … } }, { … } ],          // Écho, Réverbe (tranches 5 et 6)
  "general": { "reglages": { "general.plafond": -1 }, "effets": [ … ], "tranche": { … } },   // tranche 7
  "app": { "importer.sons": 1 },                          // les réglages de portée « app »
  "ecran": { … }                                          // l'état de l'écran, libre ; ni annulé, ni envoyé
}
```

- **Une piste a une place et une tranche.** Sa place est son rang dans `pistes`, à partir de 1 : c'est ce que comptent l'écran et les contrôleurs, et la déplacer ne change que cela. Sa tranche est son `adresse` dans le protocole, qui ne change pas tant qu'elle vit : 4 pour la batterie, les autres tranches de sorte `piste` d'`adresses.json` pour un instrument. `adresse` s'écrit toujours ; deux pistes n'ont jamais la même. Une piste de plus prend la première tranche libre. Ce qui nomme une piste ailleurs (`ecran.piste`, `scene.basse`, `suiveur.source`) parle de sa tranche.
- **`nom`** et **`teinte`** : absents, la piste porte ceux de sa sorte (« Ce que joue une piste »). Une teinte est un nom de `teintes.css` : rose, bleu, vert, violet, cyan, ambre, menthe ou lilas ; une autre se garde, mais ne se montre pas.
- **Ailleurs, une place est un rang** : le troisième élément de `pas`, `fils`, `effets`, `futs`, `accords`… est au rang 2 du protocole. Une place libre est `{}`, ou `null` pour un effet et un fil. La place d'un fil ne change pas tant qu'il vit.
- **Une cible** (celle d'un fil, celle d'un verrou) est un identifiant de la même piste, suivi de `@rang` quand son rang n'est pas 0 : `saturation.gain@2` est l'effet de l'emplacement 2, `fut_corps.accord@2` le troisième fût, `macro.valeur@3` la macro 4.
- **Où va un réglage** : selon la portée de son module. Trois exceptions pour la portée `piste` : `motif.*` dans `motif`, `suiveur.*` dans le son (c'est une source de la grille, il va avec ses fils), `piste.*` dans `reglages`. `emplacement.*` va avec les réglages de l'effet.
- **`sorte`** est le nom du module de l'effet : `saturation`, `fx_filtre`. Celui d'un plugin est `plugin`, avec une clé de plus, `plugin` (« Un plugin », ci-dessous).
- **`ecran`** : `piste` et `onglet`, puis ce que chaque écran garde, sous « écran.quoi » : `pas.0` à `pas.3` (la fenêtre, les voies, les pistes derrière), `son.face.…`, `son.enveloppe`, `son.lfo`, `modulation.vue`, `batterie.fut`. Tout y est facultatif : ce qui manque ou ne se lit pas vaut le départ (`app/src/interface/etat/garder.ts`).
- **Le coupe-continu** (`general.continu`) n'est allumé ni par le moteur ni par l'import : c'est l'app (`app/src/modele/continu.ts`). Un projet neuf l'écrit à 1 dans `general.reglages` ; la première piste passée du côté Atelier l'allume, la dernière revenue du côté DS le coupe. Un fichier qui ne le dit pas se lit coupé.
- **Au plus** : autant de pistes que de tranches de sorte `piste` (`adresses.json`), kits compris ; 256 pas, 8 fûts, 8 emplacements, 256 fils, 8 macros, seize suites de 16 accords, 16 scènes, 256 points par dessin. Au-delà, le fichier est refusé.

## Ce que joue une piste

Une piste est un **instrument** ou un **kit** (« Un kit », ci-dessous) : la batterie se reconnaît à sa tranche, un kit de plus à `piste.sorte`. Pour un instrument, c'est son motif qui dit le reste, ni son nom, ni sa tranche (`sorteDe`, `app/src/modele/pistes.ts`) :

| Sorte | `motif.sens` | `motif.suit` | Elle joue |
|---|---|---|---|
| Accords | Accord | Accords | l'accord plaqué, égrené de `motif.egrenage` |
| Basse | Joué | Accords | `pas.degre`, dans l'accord |
| Arpège | Monte, Descend, Aller-ret., Hasard | Accords | l'accord arpégé sur `motif.octaves` |
| Mélodie | tout sens | Non | `pas.note` |

`motif.swing` à 50 % (sa valeur par défaut) veut dire : comme le morceau (`morceau.swing`). L'import n'écrit que celui du morceau. `fut_jeu.muet` coupe un fût, `fut_jeu.solo` l'écoute seul (il l'emporte sur les coupures et sur la scène, comme `tranche.solo` pour une piste) ; ils appartiennent au morceau, un changement de kit n'y touche pas.

## Les variations

Les deux cent cinquante-six pas d'une piste en font seize, A à P, de seize pas chacune : une mesure à la double croche (S510, S730, S831). Le fichier n'en dit rien : ce sont les `pas` d'un seul motif, ou les `frappes` de chaque fût.

- **`motif.depart`** (0 à 15) : celle d'où part la boucle. `motif.longueur` reste ce qu'elle joue : 16 pas depuis C jouent C, 32 jouent C et D. **Une boucle de 64 pas au plus tourne dans les quatre lettres où elle commence**, A à D, E à H, I à L ou M à P : 32 pas depuis D jouent D et A, comme avant qu'il y ait E ; depuis H, H et E. Si le motif ou le tour du fût en a plus de 64, elle tourne dans les huit où elle commence, A à H ou I à P. **Elle n'en a jamais plus de 128** : un bras garde seize motifs d'une mesure, huit de deux, quatre de quatre ou deux de huit. La longueur d'une boucle ne dépend donc jamais de la variation.
- **`scene.variation_accords`** à **`scene.variation_piste8`** : celle que joue chaque piste dans cette scène ; 0, par défaut, celle de la piste, puis 1 à 16 pour A à P. Pour un kit, c'est celle de ses huit fûts.
- Ce qu'une main lance pendant qu'on joue (`piste_variation`, `piste_case`) n'est pas au projet.
- A à D n'ont pas changé la version du fichier : une app d'avant S510 garde ces réglages sans les jouer. E à H demandent la 9, I à P la 10.

## Ce qu'une scène retient

Une scène a ses réglages (`scene.cycle`, qui joue, quelle variation, `scene.tempo`) et, depuis la version 9 (S730), des sons :

```
{ "nom": "Drop", "reglages": { "scene.tempo": 140 },
  "sons": { "1": { "filtre1.coupure": 900, "saturation.gain@2": 12 } } }
```

- **`sons`**, par tranche : des cibles écrites comme celles d'un verrou, et leur valeur tant que la scène joue. **Le pas l'emporte sur la scène, la scène sur le bras.** Tout ce qu'un pas verrouille y va, rien d'autre : ni l'instrument, ni le sample. Une tranche dont rien n'est retenu n'y est pas, et la clé non plus si aucune ne l'est. Une clé qui n'est pas une tranche de piste fait refuser le fichier. Au moteur : `verrou_scene`, après les pistes.
- **`scene.tempo`** : 0, celui du morceau ; sinon de 40 à 240. Il change au premier temps de la scène. Une horloge reçue l'emporte.
- Un effet déplacé, une piste doublée, retirée ou changée de tranche emmènent ce que les scènes en retiennent. Un effet ôté le perd, et le retrouve si on annule.

## Un kit

Huit fûts, chacun avec son son et ses frappes, au lieu d'un instrument et de ses pas. La batterie, à la tranche 4, en est un, toujours. **Toute autre piste** (les tranches 0 à 3, 8, 9 et 10) en est un si `piste.sorte` vaut « Kit » (S116) : autant de kits que de pistes, la batterie comprise.

Pourquoi un réglage : la portée d'un module dit où un réglage *peut* vivre, une fois pour toutes ; ce qu'est une piste, c'est le projet qui le dit. Il part, s'enregistre, revient par défaut et s'échange avec un projet comme tout autre réglage, et il n'existait pas : aucune valeur par défaut n'a changé. Un choix plutôt qu'une bascule, pour qu'une autre sorte puisse s'y ajouter, à la fin. Sur la tranche 4 il ne fait rien et ne s'écrit pas.

**Ce que porte une piste, selon ce qu'elle est :**

| | Un instrument | Un kit |
|---|---|---|
| Dans le fichier | `pas` ; pas de `futs` | `futs` (huit, chacun ses `reglages` et ses `frappes`) ; pas de `pas` |
| Son son | les portées `son` (oscillateurs, filtres, enveloppes, LFO…) et `macro` ; ses `fils`, ses `dessins` | la portée `fut` ; ses `fils`, ses `macros`, son `suiveur` ; pas de `dessins` |
| Son motif | tout `motif.*` | `motif.longueur`, `division`, `swing`, `humain` ; le sens, les accords, les octaves, la transposition ne lui disent rien |
| Ses pas | la portée `pas`, au rang du pas ; leurs verrous par `verrou` | la portée `frappe`, au rang fût × 64 + pas pour les 64 premiers, puis de même, à partir de 512, de 1024 et de 1536, pour chaque bloc de 64 suivant ; leurs verrous par `verrou_frappe` (`verrou` sur la batterie) |
| Le reste | ses effets, sa tranche, son nom, sa teinte, sa place : pareils | pareils |

- **Une adresse ne dépend jamais de ce qu'est la piste.** `fut` et `frappe` sont ouvertes à toute tranche de piste, `son` et `pas` restent fermées à la batterie. Sur la tranche 8, `pas.actif` au rang 3 et `frappe.actif` au rang 3 sont deux choses, et `verrou` y parle d'un pas quand `verrou_frappe` y parle d'une frappe : l'ordre des messages ne compte donc pas.
- **Changer de sorte.** Pour le moteur, l'instrument et le kit d'une piste sont deux rangées côte à côte : `piste.sorte` dit laquelle joue, l'autre se tait et garde tout, ses pas compris, tant que l'app ne l'a pas remis par défaut. En jouant, ce qui sonnait s'éteint sans claquer, aucune note ne reste tenue. Dans un projet, une piste ne porte qu'une des deux : l'app la change de type d'un coup (`changer_sorte`, « Une piste qui change de type » ; `regler` refuse `piste.sorte`), et l'annulation rend l'ancienne avec ses pas. Ce que l'app en dit au moteur vide alors l'une et remplit l'autre.
- **Un kit de plus est toujours à l'Atelier**, même aux tranches 0 à 3 : la console DS ne connaît que sa batterie. Son `piste.cote` ne fait rien.
- **Ce qui nomme un fût sans dire sa piste parle de la batterie**, celle de la tranche 4 : le message `frappe` (d'un autre kit : `frappe_piste`), les choix Kick à Ride de `suiveur.source` et `pompe.source`, `scene.fut1` à `scene.fut8`, le canal 10 d'une session MIDI, le Roulement du live. Un kit de plus s'écoute en entier, par le choix de sa piste.
- **Une scène** dit si un kit de plus joue, par le réglage de sa piste (`scene.accords`, `scene.piste6`…), et **rien de ses fûts** : `fut_jeu.muet` et `fut_jeu.solo` les tiennent seuls, d'une scène à l'autre. Il y faudrait cinquante-six réglages de plus par scène, pour un fût qu'on coupe d'un clic ; ils pourraient s'ajouter un jour, à la fin, à 1 par défaut.
- **Écouter un fût seul** (`fut_jeu.solo`) vaut dans tout kit, comme dans la batterie : on n'entend que lui, avec les pistes et les fûts isolés comme lui.
- **D'où vient le son d'un fût** (`son`, S304), à côté de ses `reglages` et de ses `frappes` : `{"nom": "Laser", "sorte": "kit", "de": "Néon", "x": 0.41, "y": 0.6}`. `sorte` vaut `kit`, `modele`, `mele` (un mélange de la carte, une variation) ou `mien` ; `x` et `y` : sa place sur la carte, de 0 à 1. Le moteur ne le reçoit pas. Il n'est écrit que pour un fût pris à part : sinon son nom se retrouve d'après ses réglages, et un fichier d'avant se réécrit au même octet. Ce qui ne s'y lit pas reste tel quel et ne nomme rien. La version ne change pas : une app d'avant le garde comme une clé qu'elle ne connaît pas.
- **Un effet posé par une réglette du panneau d'un kit** porte `pose_par` : `ducks_bass` (une Pompe, sur la Basse) ou `glue` (un Compresseur, sur le kit). Sans cette clé, l'effet est à l'utilisateur, et ces réglettes n'y touchent pas.

## Une piste qui change de type

Une piste devient une basse, un arpège, un kit, et garde ses pas (S512, `app/src/modele/sortes.ts`). Ce qu'elle avait dans les types qu'elle a quittés reste avec elle, pour s'y retrouver :

```
{ "adresse": 8, "nom": "Drums", "motif": { "motif.sens": 5 }, "pas": [ … ], "son": { … },
  "gardes": { "batterie": { "adresse": 4, "son": { … }, "effets": [ … ], "tranche": { "tranche.envoi_echo": 31 }, "futs": [ … ] },
              "accords": { "adresse": 8, "motif": { "motif.sens": 4 }, "son": { … }, "verrous": [ {}, { "pas.actif": 1, "verrous": { … } } ] } } }
```

- **Une garde a la forme d'une piste**, réduite à ce qui est à ce type : `adresse` (la tranche où elle était), `reglages` (`piste.cote`), `motif` (`motif.sens`, `motif.suit`), `son`, `effets`, `tranche` (ses envois), `ds`, et `futs` pour un kit. Les clés sont `accords`, `basse`, `arpege`, `melodie`, `batterie` ; une autre se garde telle quelle.
- **`pas`** : ceux de l'instrument, pendant que la piste est un kit. **`vides`** : ses variations (0 à 3) qui ne jouaient rien quand l'autre type y jouait. **`verrous`** : ceux que ses pas ont perdus avec un effet, à leur place, `pas.actif` disant s'ils jouaient. **`c3`** : les pas d'une mélodie qui jouaient C3, que rien d'autre n'écrit.
- **Le moteur n'en reçoit rien**, et la version ne change pas : une piste qui n'a jamais changé de type, ou qui en est revenue sans rien y faire, s'écrit au même octet. Une app d'avant garde `gardes` comme une clé qu'elle ne connaît pas.
- Ses samples et ses plugins comptent dans les 16 Mo du morceau (`ETATS_MAX`).

## Un plugin

Un emplacement, sur toute tranche, peut porter un plugin d'effet VST3 du Mac (S203). Le moteur le charge par son identifiant ; le morceau, lui, garde de quoi le retrouver, le nommer s'il manque, et le remettre comme il était :

```
"effets": [ { "sorte": "plugin",
              "plugin": { "id": "565354…",              // PluginTrouve.id : 32 chiffres hexadécimaux, en majuscules
                          "nom": "Nom", "editeur": "Éditeur",   // tels qu'ils se présentaient en le posant
                          "etat": "VlNUMwEAAAA…",        // plugin_etat_dit.etat, en base 64 ; absent : tel qu'on l'a posé
                          "boutons": [ { "bouton": 4026531839, "nom": "Cutoff" }, null, … ] },   // ce que tiennent ses huit places
              "reglages": { "plugin.bouton1": 0.25, "plugin.melange": 80 } }, null, … ]
```

- **Son identifiant** est celui de sa classe VST3, le même sur tous les Mac et d'une version à l'autre du plugin. C'est lui seul qui le désigne : ni son nom, ni le chemin de son paquet, qui changent (le chemin ne s'écrit d'ailleurs jamais : il dirait la machine).
- **Son état** ne se lit pas : ce sont les octets d'un fichier `.vstpreset`, le format de Steinberg, que tout autre hôte VST3 sait ouvrir. L'app les garde et les rend, à l'octet près. 3 Mo au plus chacun, et 6 Mo en base 64 pour tous ceux d'un morceau (`ETATS_MAX`, `app/src/modele/projet.ts`) : au-delà de 8 Mo, un fichier ne se rouvre pas. L'app refuse ce qui dépasserait, et garde le dernier état qui tenait.
- **Dire lequel est obligatoire** : `"sorte": "plugin"` sans un `id` valable, ou un état qui n'est pas en base 64, fait refuser le fichier, comme un `.sds` abîmé.
- **Un son** (`SON.md`) en porte un de la même façon, dans ses `effets`.
- **Un plugin qui manque** (un autre Mac, un plugin retiré) ne perd rien : l'identité et l'état restent au fichier, réécrits tels quels, et le son passe sans lui.
- **Ses réglages à lui** sont dans son état, pas au registre, sauf les huit que tiennent ses places (ci-dessous). `plugin.melange` et `emplacement.actif`, qui sont à l'emplacement, se mènent et se verrouillent comme ceux des autres effets.

### Ses boutons (S640)

Un plugin présente des boutons, chacun un nombre de 0 à 1 : parfois des milliers. **Huit au plus sont tenus par les places de l'emplacement**, et se mènent alors comme tout réglage : `plugin.bouton1` à `plugin.bouton8`, au rang de l'emplacement. Un fil, un verrou, une macro, une molette n'en savent rien de particulier.

- **`boutons`** dit lequel tient chaque place, dans l'ordre : `bouton`, le numéro que le plugin lui donne (le `ParamID` de VST3, 32 bits, le même d'un Mac à l'autre) ; `nom`, tel qu'il se présentait quand on l'a pris. La liste s'arrête à la dernière place occupée ; aucune : la clé n'y est pas, et le fichier est celui d'avant. **La version ne change pas** : une app d'avant garde la clé et les réglages sans les jouer.
- **Ce que vaut un bouton tenu** est le réglage de sa place, dans `reglages`, absent s'il vaut 0. Il l'emporte sur l'`etat`, qui en a une copie parfois plus vieille. Une place libre dont le réglage n'est pas à 0 ne fait rien.
- **L'`etat` n'en garde que la base**, ce que vaut le réglage seul : jamais où un LFO ou un pas l'avait mené.
- **Un bouton que le plugin n'a plus** (une autre version) reste au fichier, avec sa valeur et ce qui le mène ; rien n'en joue, et l'app le dit.
- Une place qui change de bouton, ou n'en tient plus, perd les fils et les verrous qui la visaient : ils menaient l'autre. Son réglage revient à 0.
- Un numéro qui n'en est pas un, ou plus de huit places, fait refuser le fichier.

### Un synthé en plugin (S641)

Une piste d'instrument peut être jouée par un plugin à la place de ses voix. Il est à côté de ses `effets`, écrit comme l'un d'eux :

```
{ "adresse": 1, "son": { … }, "effets": [ … ],
  "synthe": { "sorte": "plugin", "plugin": { "id": "565354…", "nom": "Nom", "editeur": "Éditeur", "etat": "VlNUMw…", "boutons": [ … ] },
              "reglages": { "plugin.bouton1": 0.75 } } }
```

- **Tout ce qui est dit d'un plugin vaut pour lui** : l'identité, l'état, ce qui manque, le poids, les huit boutons. Son rang est 8, à la suite des emplacements : un verrou ou un fil écrit `plugin.bouton1@8`. Il n'a ni mélange, ni allumé : ces deux-là sont à un emplacement.
- **Le `son` de la piste reste au fichier.** C'est lui qu'on entend tant que le synthé n'est pas là : il se charge, il manque, il est écarté, l'app est celle d'un iPhone ; sauf si le bras est imprimé (ci-dessous).
- **Ni la batterie, ni un kit, ni un retour, ni le général n'en ont** : `synthe` y fait refuser le fichier, comme une `sorte` qui n'est pas `plugin`. Une piste qui devient un kit le laisse dans ses `gardes`, sous la même clé, et le retrouve en revenant.
- **Poser un synthé passe la piste du côté Atelier** : la console de la DS n'en joue pas. Charger un de nos sons l'ôte.
- **La version est 7**, pour les seuls morceaux qui en portent un, joué ou gardé.

## Un bras imprimé

Une piste d'instrument peut porter ce qu'elle joue, déjà rendu (PRINT, S642), à côté d'elle-même : rien du bras vivant n'est touché. **Un appareil à qui il manque un de ses plugins allumés joue l'imprimé, tant que ses notes n'ont pas changé ; les autres jouent le vivant.** Cela se décide dans l'app (`app/src/modele/compiler.ts`), jamais dans le fichier.

```
{ "adresse": 1, "synthe": { … }, "effets": [ … ],
  "imprime": { "cle": "90f3a1…",                        // l'empreinte de ce qu'était le bras (empreinteDuBras)
               "ecrit": "ec3b59…",                      // celle de ses notes seules (ecritDuBras)
               "boucles": [ { "variation": 0,             // de 0 à 15, A à P
                              "impulsions": 384,          // ce qu'elle dure dans le morceau, 24 par noire
                              "trames": 384000, "tete": 4400, "gain": -2.1,
                              "octets": "//FQgD…" }, … ] } }     // de l'AAC à 256 kbit/s, en trames ADTS, en base 64
```

- **Une boucle par variation que jouent les scènes**, au plus seize. Elle dure le plus petit multiple commun du motif, de la suite d'accords et de ce que la piste écoute (Pompe, suiveur). Une variation où rien ne sonne n'en a pas ; une variation qu'on lance et qui n'en a pas joue ses notes, par les voix et les effets du bras.
- **Ce qui est dedans** : le son, le plugin, les effets de la piste. **Ce qui n'y est pas**, et reste vivant : son fader, sa place, sa largeur, ses envois, ses coupures, et les fils et les verrous qui les mènent.
- **Les champs d'une boucle sont ceux du message `piste_imprimee`** : `tete`, les trames à sauter au début de ce que rend le décodeur ; `gain`, ce qui lui rend son niveau, en dB. Tout décodeur AAC lit `octets`.
- **`cle` dit si elle est à jour.** Le même bras a la même empreinte sur tous les appareils : son nom, sa teinte, sa place et son mixage n'y comptent pas. Différente, le bras a changé depuis, et l'app le dit.
- **`ecrit` dit si on l'entend encore.** Elle porte le motif, les pas, le swing, et les accords si le bras les suit ; ni son son, ni ses effets, ni le tempo (les boucles suivent celui du morceau). Différente, l'appareil sans plugin joue les voix du bras : on entend ce qu'on écrit. L'impression reste au fichier, et rejoue si les notes reviennent. Absente ou vide : elle joue.
- **Changée de type**, la piste laisse son impression dans ses `gardes`, sous la même clé, et la retrouve en revenant. Elle y pèse toujours.
- **Le poids** des bras imprimés compte dans les 16 Mo des samples et des plugins (`ETATS_MAX`) : 42 Ko par seconde d'ordinaire, 53 au pire (vingt bras, mesurés le 29 décembre 2026). Trop lourde, elle est refusée avant d'entrer (`ImpressionTropLourde`), et celle d'avant reste.
- **Ni la batterie ni un kit n'en ont** : `imprime` y fait refuser le fichier. Une boucle abîmée fait refuser le fichier, comme un sample.
- **`piste.imprime`** (au registre) est posé par l'app dans ce qu'elle dit au moteur. Écrit dans un fichier, il ne fait rien.
- **`piste.entree`**, lui, est au morceau : le bras joue ce qui vient de l'entrée de l'appareil, quelle qu'elle soit. Laquelle, et si elle est permise, reste à l'appareil ; `piste.entree_cote` et `piste.entree_gain` disent ce qu'il en prend. Un bras imprimé qu'on branche joue l'entrée.
- **La version est 8**, pour les seuls morceaux qui en portent un.

## Un bras qui joue une machine

`piste.machine`, dans les `reglages` d'une piste, fait partir ses notes par le MIDI, sur `piste.canal` ; `piste.cc1` à `piste.cc8` disent le contrôle qu'envoie chaque molette. Le fichier n'en change pas de version : une app d'avant y joue les voix du bras. **Le port n'est pas au morceau** : il est à l'appareil qui l'ouvre (`app/src/interface/etat/claviers.svelte.ts`), et le même morceau s'ouvre ailleurs avec d'autres câbles.

## Un sample

Un fût, dans tout kit, peut porter un sample (S305), à côté de ses `reglages` et de ses `frappes` :

```
"futs": [ { "reglages": { "fut.couches": 1, "fut_echantillon.actif": 1 },
            "echantillon": { "nom": "clac",             // celui du fichier, sans son extension
                             "frequence": 48000, "canaux": 1,
                             "octets": "AAD/fw…" } }, … ]  // 16 bits, petit-boutistes, canaux entrelacés, en base 64
```

- **Ses octets voyagent avec le morceau**, jamais un chemin. Une minute au plus (S731 ; quatre secondes jusqu'à la version 8), un ou deux canaux, de 8 à 192 kHz : ce qui n'y est pas fait refuser le fichier, avec l'endroit et la raison.
- **`fut_echantillon.gain`** (S511), de 0 à 24 dB, par-dessus son niveau : ce qu'il faut à une boucle attrapée pour retrouver le sien. Un morceau qui n'en dit rien sonne comme avant.
- **C'est `fut_echantillon.actif` qui le fait jouer** ; sans lui, il reste au morceau et se tait. L'app l'ôte quand le fût prend un autre son.
- **Son poids** : les samples et les états des plugins d'un morceau partagent 16 Mo en base 64 (`ETATS_MAX`, S731 ; 6 jusqu'à la version 8) : au-delà de 18 Mo, un fichier ne se rouvre pas. Quatre secondes en stéréo à 48 kHz en font un, une minute serrée 2,6. Ce qui dépasserait est refusé avant d'entrer (`SamplesTropLourds`) ; ce qui allège passe toujours.
- **Un kit gardé** (`SON.md`) en porte de la même façon, dans ses `futs`.

### Un long sample

Au-delà de quatre secondes (`SERRE_AU_DELA`), l'app range un sample en AAC (S731), par le codeur du système ; un sample plus court reste au bit près.

```
"echantillon": { "nom": "pluie", "frequence": 48000, "canaux": 2,
                 "serre": { "trames": 960000, "tete": 2112 },  // ce qu'il dure, et ce que le décodeur rend de trop au début
                 "octets": "//FMgA…" }                         // des trames ADTS, AAC-LC, toujours à deux voies
```

- **Le débit** : 256 kbit/s à deux canaux, 128 à un seul (les deux voies sont alors pareilles) ; le plus haut que le système accepte en dessous, pour une fréquence basse (192 à 32 kHz).
- **Un fichier `.son`** (« Un son du Lab ») se serre de même, dans son propre format : l'octet de sa forme (36) vaut 17 et non 1, et un morceau `AAC ` remplace ses morceaux `ZON…` : le croisement, la tête, les trames (trois entiers de 32 bits, petit-boutistes), puis les trames ADTS. Sa table (`SAMP`) ne change pas. Croisement 0 : les zones se suivent, chacune suivie de 2 048 trames, sa boucle qui tourne encore ou du silence ; c'est ce qui la fait tourner sans couture. Sinon, c'est une découpe (CHOP) : un seul son, dont deux tranches voisines partagent autant de trames ; déplacer une coupe ne change que la table. La DS refuse un tel fichier : le moteur le déplie avant de le lui donner. Le code fait foi : `moteur/src/impression/serre.h`, `app/src/modele/serre.ts`.
- **Un son qui a une table d'ondes** ne se serre pas, ni ce qui vient d'un `.sds` (`origine.sons`).
- **La version est 9** dès qu'un sample est serré ou dure plus de quatre secondes, et dès que les samples, les plugins et les bras imprimés pèsent plus de 6 Mo.

### Une boucle attrapée

Rien de neuf dans le fichier (S511) : un kit dont les huit fûts portent chacun un sample, d'une noire (deux mesures) ou d'une croche (une), et une frappe à sa place, à la vélocité 127. Ses fûts sont du même `fut.groupe` : chacun arrête celui d'avant. `son.de` vaut « Loop » : c'est à cela que l'app la reconnaît (`estUneBoucle`).

## Un son du Lab

Depuis la version 8 de ses projets, une piste ou un fût de la DS peut jouer un son du Lab : un fichier `.son` (`source/coeur/fichier_son.h`), jusqu'à seize zones de samples en 16 bits, chacune avec sa boucle. Le `.sds` n'en garde que le nom ; l'app le prend sur la carte et le met dans le morceau.

```
"origine": { "sds": "…", "sons": { "ma_prise": "VFNPTg…" } },     // par le nom que leur donne le .sds, en base 64
"pistes": [ { "son": { "nom": "Ma prise",
                       "sample": { "nom": "ma_prise", "boucle": 0, "envers": 0 } } }, … ]
```

- **Le fichier est allégé** : la recette du Lab et la prise brute, que rien ne relit ici, en sont ôtées (`allegerSonLab`). Ce qui reste est intact, au bit près.
- **`sample`** : ce que la piste joue à la place de son premier oscillateur. `boucle` 1 : une note part au début de la boucle, sans la tête. `envers` 0 : à l'endroit ; 1 : à l'envers ; 2 : un sens sur deux, d'une note à l'autre. `octets` ne s'écrit que si ce ne sont pas ceux de l'origine, sous ce nom : une piste d'un autre morceau, un son gardé (`SON.md`).
- **Tout le reste du son vaut** : la hauteur, l'unisson et le niveau de l'oscillateur 1 sont ceux du sample ; l'onde, la phase, la torsion et la table ne font rien, le mode est « Mix ». Un sample stéréo sort en stéréo, l'unisson aussi.
- **Ce qu'on en garde** (S712) : les réglages `sample.*` du son (`reglages/sample.json`) : où il commence et finit, s'il tourne et d'où, son croisement, son sens, s'il suit les touches. Au repos, il se lit tel que son fichier le dit ; la DS, elle, le joue toujours ainsi.
- **Comment il se lit** (S751) : `nuage.lecture` (`reglages/nuage.json`) : 0, d'un trait ; 1, par grains ; 2, en table d'ondes, si son fichier a un morceau « TABL » (sinon, d'un trait). Les seize autres `nuage.*` disent le nuage ; `sample.debut` et `sample.fin` en sont la fenêtre, `sample.sens` le retourne. En table d'ondes, seul `nuage.place` compte : le cycle qu'on entend. La version ne change pas : une app d'avant garde ces réglages sans les comprendre, et joue le sample d'un trait.
- **Ce que la voix ne sait pas** : un nuage qui puise dans deux samples (`samples2`). La piste n'a alors pas de `sample` et reste à la console (`piste.cote` 0), qui le joue comme la DS. Un nuage que ses notes se partagent (`G_NUAGE`) en devient un par note.
- **Un fût** porte le sien comme tout sample (« Un sample ») : sa première zone, une minute au plus.
- **Celui qui manque** (le `.sds` sans la carte) : la piste joue ses oscillateurs, comme sur une DS sans le fichier. `ds.sample` garde le nom qu'elle demandait (`ds.samples` pour les trois fûts), et l'app le dit à l'import.
- **Leur poids** compte dans les 16 Mo des samples et des plugins (`ETATS_MAX`). Une prise de quatre zones en pèse un peu moins d'un.

## Les huit pistes du moteur

Le contrat en a huit (S102) : quatre instruments aux tranches 0 à 3, la batterie à la tranche 4, et trois instruments de plus aux tranches 8, 9 et 10. Tout ce qu'une tranche de 0 à 3 reçoit (le motif, les pas et leurs verrous, le son, ses fils, ses macros, les effets, la tranche), celles-là le reçoivent par les mêmes messages, au même rang.

- **Elles sont toujours du côté Atelier** : la console DS ne connaît que les cinq premières. Leur `piste.cote` ne fait rien.
- **Une scène** dit si elles jouent par `scene.piste6` (tranche 8), `scene.piste7` (9) et `scene.piste8` (10), à 1 par défaut, comme `scene.accords` et les autres.
- **Le suiveur et la Pompe** les écoutent : les choix 13, 14 et 15 de `suiveur.source` et de `pompe.source` (« Piste 6 » à « Piste 8 »), après les cinq premières pistes et les huit fûts.
- **Après `projet_debut`**, elles sont là comme les autres, à leurs valeurs par défaut : aucun pas, donc aucun son. Un projet qui ne s'en sert pas n'en dit rien.

## D'un projet à des messages

| Dans le fichier | Message |
|---|---|
| un réglage | `reglage` (tranche, rang, code, valeur), ou `reglages` pour plusieurs |
| l'effet d'un emplacement | `effet` (sorte : le code de son module), puis ses réglages au rang de l'emplacement |
| le plugin d'un emplacement | `plugin` (son identifiant), puis `plugin_etat`, juste après son `effet` |
| ce que tiennent ses places | `plugin_tenir`, toutes à la fois et avec leurs valeurs, juste après ; aucune : rien, sauf si l'une vient de lâcher le sien |
| le sample d'un fût | `fut_echantillon`, avant les réglages qui l'allument ; sans octets, il n'en a plus |
| un son du Lab de l'origine | `son_lab`, avant le `ds_projet` qui le nomme |
| le son du Lab d'une piste | `piste_son` ; sans nom, son oscillateur revient. S'il n'est pas de l'origine, un `son_lab` d'abord, sous le nom « tranche/nom » |
| un fil | `fil` (sa place dans la table, sa source, le réglage visé), puis `fil.*` au rang de sa place |
| le dessin d'un LFO | `lfo_dessin` ; sans aucun point, il n'y en a plus |
| un verrou d'un pas, ou d'une frappe de la batterie | `verrou` |
| un verrou d'une frappe d'un autre kit | `verrou_frappe` |
| le `.sds` d'origine | `ds_projet`, juste après `projet_debut` et ses sons du Lab |

Une piste ajoutée se dit depuis une tranche nue, une piste retirée ramène la sienne à ce qu'elle est après `projet_debut`, et le suiveur ou la Pompe qui l'écoutait, à sa source par défaut ; sa place, son nom et sa teinte ne se disent pas.

Un projet entier part entre `projet_debut` et `projet_fin`. Les adresses (tranche, rang) : `adresses.json`. Dans une tranche, l'ordre est : les effets (chacun suivi, si c'en est un, de son plugin et de l'état de celui-ci), les fils, les samples, tous les réglages, les dessins, les verrous.

Ce que l'app tient pour vrai du moteur, et que les messages supposent :

- Une tranche dont chaque réglage est revenu par défaut, sans effet, ni fil, ni dessin, ni verrou, est comme neuve : une piste retirée ne laisse rien à celle qui prendra sa tranche.
- `projet_debut` oublie aussi le `.sds` du projet d'avant, et les sons du Lab : un projet sans `ds_projet` n'en a pas.
- `effet` remet l'emplacement à ses valeurs par défaut, mais ne touche ni aux fils ni aux verrous qui le visent : l'app les retire elle-même.
- `scene_deplacer` déplace une scène, ses réglages et la lecture ; l'app redit ensuite ce que la place a de neuf (une scène insérée) ou perdu (une scène retirée). Ses réglages redits à un autre rang feraient changer la scène qu'on entend.
- `piste_variation` change ce que joue une piste jusqu'à la prochaine scène qui part. Elle n'est pas au projet ; l'export de la boucle rend ce qu'on entend, celui du déroulé ce que disent les scènes.
- `partie_tenue` fait repartir de son début la scène qui finit (celle qui joue, ou la dernière seulement) : c'est ce qui tient LOOP, que la page soit devant ou figée derrière. Elle n'est pas au projet, et l'export n'en sait rien.
- `effet_deplacer` déplace l'effet, ses réglages et ce qu'il fait sonner, mais ni les fils ni les verrous : l'app redit ensuite ceux qui le suivent.
- `plugin` et `plugin_etat` ne remettent aucun réglage par défaut. Un `effet` sur le même emplacement oublie le plugin, son état et ce que tenaient ses places ; `effet_deplacer` les emmène.
- `plugin_etat` ne change rien aux places : un bouton tenu garde la valeur de son réglage. `plugin_tenir` ne touche pas à une place qui tenait déjà ce bouton.
- Ce qu'on tourne chez le plugin (`plugin_tourne`) y est déjà : l'app le range au morceau sans rien renvoyer.
- `fil` sur une place prise la remplace. L'app redit alors tous les réglages du fil, si bien que le moteur peut les garder ou les remettre par défaut.
- Un fil ou un verrou peut viser un réglage que rien ne porte (un emplacement vide) : il attend, sans erreur.

## L'import de la DS

`importerProjet` prend le JSON de `atelier-moteur --importer` (`IMPORT.md`) et le `.sds`. Il rend cinq pistes, aux tranches 0 à 4 et dans cet ordre.

- **Ce qui se joue est traduit** : tempo, swing, tonalité, accords (l'octave 3 de la DS est le 0 de l'Atelier), scènes, longueurs, pas, coupures, modèle et réglages `fut.ds_*` des trois premiers fûts. L'égrenage passe des impulsions aux millisecondes, au tempo du projet. Un pas de batterie à deux ou trois frappes devient un `frappe.roulement`, l'étouffement un `fut.groupe`, et les sons Tek et Zap de la DS sont les derniers modèles de `fut.modele` (`moteur/src/batterie/LISEZMOI.md`).
- **Ce que l'Atelier ne reprend pas** de la version 9 de la DS : l'écho granulaire, et la place d'un pas dans un nuage. La console, elle, les joue.
- **Les sons restent ceux de la DS**, dans `ds`, sans interprétation : les 40 valeurs d'une piste ; `son`, `modele`, `echo`, `volume`, `envoi` de la batterie. De même, dans `origine` : l'écho, le volume général et `solo` (toutes les pistes jouent le son de la première). `canal` et `sortie` n'ont pas de réglage dans l'Atelier. Une piste dont le son n'est aucun préréglage exact garde aussi `proche` (`{ "nom": "Reese", "ecart": 12.87 }`, le `proches` de l'import) : à 15 % d'écart au plus, l'app la nomme « d'après Reese », et « Reese » à 1 % au plus. Les cinq pistes arrivent à l'Atelier (S217) : `piste.cote` ne s'écrit pas. Un morceau repris avant dit 0, et y reste.
- **Le champ `atelier` (S14)** a la forme de ce fichier, réduite à ce qu'il apporte. Il se pose par-dessus le reste, objet dans objet et liste place par place, un `null` laissant la place telle quelle : `{ "pistes": [ { "son": { "reglages": { … }, "fils": [ … ] }, "tranche": { … } }, … ], "retours": [ … ] }`. L'import n'y écrit ni `piste.cote` ni rien sur le général : ces réglages sont ce que joue l'Atelier ; « DS original » (`aLaConsole`) rend les pistes à la console, sans rien écrire. Il passe par la même validation. Tant qu'il est vide, il ne change rien.

Un projet de la DS dont on a changé les pistes : la console ne joue que celles du `.sds`, aux tranches 0 à 4. Une piste ajoutée ou dupliquée y est donc à l'Atelier, même à une de ces tranches ; la copie d'une piste de la DS ne garde de `ds` que d'où vient son son (`prereglage`, `proche`).

## Les suites d'accords

Un morceau a seize suites d'accords, A à P, de seize accords au plus (S802, S823). `morceau.accords` les tient l'une après l'autre : le rang d'un accord est son adresse entière, suite × 16 + place. A, du rang 0 au rang 15, est celle du morceau, à ses places de toujours.

- **`scene.suite`** : celle que joue la scène, de 0 (A) à 15 (P). Deux scènes qui disent la même partagent leurs accords.
- **`morceau.nb_accords`** dit combien en a A ; `morceau.nb_accords_b` à `_p`, les autres.
- **D'où elles se comptent** : A, depuis le début du morceau ; les autres, depuis leur scène.
- **`morceau.repart`** à 1 : chaque scène repart de son premier pas, motifs et accords, A comprise. À 0, les motifs se comptent depuis le début du morceau, comme avant.
- **La liste** s'arrête après son dernier accord écrit : les places libres d'entre deux suites sont des `{}`.
- **Une suite que plus aucune scène ne joue** reste au fichier, jusqu'à ce qu'une section qui se détache la reprenne.
- **L'arpège repart à chaque accord**, même quand le même se redit : un accord coupé en deux ne s'arpège pas comme un seul.
- **Une boucle imprimée** n'a que les accords d'A : un bras qui en suit d'autres, dans une scène où il joue, ne s'imprime pas et joue ses voix.

Les lois : `app/src/modele/suites.ts`.

## Les versions

- **1** : cinq pistes, toujours, à leur rang : Accords, Basse, Arpège, Mélodie, Batterie. Ni `adresse`, ni `nom`, ni `teinte` ; les dernières ne s'écrivaient pas si elles étaient vides.
- **2** (S101) : de zéro à huit pistes, dans l'ordre de leurs places, chacune avec son adresse. Un fichier de la version 1 s'ouvre avec ses cinq pistes, sous les noms et les teintes d'alors, et fait envoyer au moteur les mêmes octets.

- **3** (S116) : une piste autre que la batterie peut être un kit (`piste.sorte` dans ses `reglages`), et porte alors `futs` au lieu de `pas`. Rien d'autre ne change. **Un projet s'écrit dans la plus ancienne version qui sache le lire en entier** : sans kit de plus, il reste en version 2, à l'octet près ce qu'il était, et l'app d'avant l'ouvre encore ; avec un, elle le refuse et dit pourquoi, au lieu d'en perdre les fûts.
- **4** (S223) : un emplacement peut porter un plugin (`"sorte": "plugin"` et sa clé `plugin`). Rien d'autre ne change, et la même règle vaut : sans plugin, le projet reste dans sa version d'avant.
- **5** (S305) : un fût peut porter un sample (`echantillon`, « Un sample »). Rien d'autre ne change, et la même règle vaut : sans sample, le projet reste dans sa version d'avant.
- **6** (26 décembre 2026) : un morceau peut porter des sons du Lab (`origine.sons`, `son.sample`, « Un son du Lab »). Rien d'autre ne change, et la même règle vaut.

- **7** (S641) : une piste d'instrument peut être jouée par un synthé en plugin (`synthe`, « Un synthé en plugin »). Rien d'autre ne change, et la même règle vaut.
- **8** (S642) : une piste d'instrument peut porter son impression (`imprime`, « Un bras imprimé »). Rien d'autre ne change, et la même règle vaut.
- **9** (S730) : cent vingt-huit pas (E à H), seize scènes, un tempo et des sons par scène. Rien à traduire : aucune adresse n'a bougé. Un projet n'y passe que s'il s'en sert, dans ce que gardent ses pistes compris (`depasseLaHuitieme`, `ecrire.ts`) ; sinon il garde sa version d'avant, à l'octet près. **Aucune app installée ne la lit avant l'installation 2** (`PLAN-PAS-ET-PRISES.md`) : S731 y a ajouté les longs samples (« Un long sample ») et la limite de 16 Mo. `LUE_PAR_L_IPHONE` (`ecrire.ts`) reste à 8 jusqu'à elle. L'app de l'iPhone la lit depuis le 31 décembre 2026 (`LUE_PAR_L_IPHONE`).
- **10** (S823, S831) : une section peut avoir ses accords à elle, et les sections repartir de leur premier pas (« Les suites d'accords ») ; un bras garde deux cent cinquante-six pas, de A à P. Rien à traduire : ni la suite du morceau ni les pas d'avant ne changent d'adresse. Un projet n'y passe que s'il s'en sert (`depasseLaNeuvieme`, `ecrire.ts`) ; sinon il garde sa version d'avant, à l'octet près. L'app de l'iPhone installée ne la lit pas encore (`LUE_PAR_L_IPHONE`) : la feuille des morceaux le dit.

## Une version de plus

1. Monter `VERSION_PROJET` (`lire.ts`) et mettre dans `MIGRATIONS`, sous le numéro de l'ancienne, la fonction qui fait d'un fichier de l'ancienne un fichier de la nouvelle.
2. Ajouter à `vecteurs/projets/` des fichiers de la nouvelle (`v4_….atelier`) ; ceux des anciennes restent. Si la nouvelle écrit autrement tout projet, à chacun répond celui du même nom dans la nouvelle, et l'essai compare ce que devient l'ancien, réécrit, à celui-là. Si elle ne fait qu'ajouter ce que certains projets portent, les autres gardent leur version (`versionDe`, `ecrire.ts`), comme la 3.
3. Un fichier d'une version plus récente que l'app est refusé, et l'erreur le dit.

Un réglage, un effet ou une clé de plus ne change pas la version. Une clé qui change de sens ou de place, si.
