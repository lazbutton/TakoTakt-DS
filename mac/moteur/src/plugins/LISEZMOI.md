# plugins : les plugins d'effet VST3 du Mac

Écrit par S203 ; leur fenêtre par S222. Un plugin se pose dans un emplacement d'effet comme les autres : l'effet « plugin » (`effets/plugin.*`, la sorte 89), et ici ce qui le fait tourner. Les interfaces VST3 de Steinberg sont dans `tiers/vst3/` (sa licence et sa version y sont dites) ; tout le reste est écrit ici.

| Fichier | Quoi |
|---|---|
| `plugin.*` | un plugin qui tourne : le monter, l'allumer, son état, ses gestes, un bloc de son ; **la barrière** |
| `loge.*` | la place d'un plugin dans un emplacement : ce qui départage le fil du son et le fil principal |
| `rangement.*` | quel plugin est où, dans quel état, d'après les messages ; ce que l'export en emporte |
| `liste.*` | les plugins du Mac : où chercher, ce qu'on a trouvé, refusé, écarté ; le fichier qui le garde |
| `recherche.*` | les faire se présenter, chacun dans un programme à part |
| `temoin.*` | qui travaillait quand le moteur est tombé |
| `etat.*` | un état, en `.vstpreset` |
| `fenetre.mm`, `places.*` | la fenêtre d'un plugin ; où elles étaient |
| `cocoa.mm` | la boucle de Cocoa dans le fil principal, et la prise servie quand un plugin la retient |
| `module.*`, `hote.*`, `vst3.*` | un paquet chargé ; ce que l'hôte prête aux plugins ; les identifiants |

## Le chemin d'un plugin

1. `effet` pose l'effet « plugin » : sa loge est vide, le son passe au bit près, sans une trame de retard.
2. `plugin` dit lequel, par sa classe. Le rangement le cherche dans la liste, le charge **dans le fil principal** (VST3 l'exige), et le met dans la loge. Rien n'est reposé : le mélange, l'allumé, les fils et les verrous de l'emplacement restent.
3. `plugin_etat` lui donne son état. Sa loge est relancée aussitôt si son retard en change.
4. `plugin_dit` dit à l'app ce qu'il en est, à chaque fois que cela change.

**Un bloc** (`TRAMES`, 64) : l'effet amasse les lots d'un tour et appelle le plugin une fois par tour, toujours avec la même taille. Cela coûte 64 trames de retard, que les autres pistes attendent comme le reste. Le plugin calcule en 64 bits s'il le sait, sinon en 32. Mono seulement : la moyenne des deux côtés y entre, ce qui en sort va aux deux. Ses autres entrées (un « side-chain ») restent muettes. Il reçoit le tempo, la mesure et la place du morceau qu'on entend.

**Son retard** est celui de la loge plus le sien (`Loge::retard`), et l'emplacement le relit à chaque lot : c'est le seul effet dont il change en route. Rattrapé jusqu'à 16 368 trames (341 ms à 48 kHz) ; nos effets s'arrêtent à 4 080, et leur ligne reste courte tant qu'aucun plugin n'en demande plus.

## La barrière

Le code d'un plugin n'est pas `nonblocking` : il alloue, prend des verrous, écrit des fichiers. **Tout appel à un plugin depuis le fil du son passe par `Plugin::franchir`, et par lui seul.** Ni `-Wfunction-effects` ni RealtimeSanitizer n'y regardent ; partout ailleurs, ils regardent. De l'autre côté, elle garantit :

- le processeur rendu comme il était (un plugin peut changer la règle des nombres dénormaux) ;
- une exception qui ne passe pas ;
- le témoin qui sait qui était dedans.

Elle ne garantit pas le temps qu'il prend : un plugin trop lent fait décrocher le son, et `charge` le montre.

**Ce qu'il rend est jugé** (`noyau/garde.h`) avant de sortir de la loge : pas un nombre, un infini, un nombre démesuré, une exception, et le son d'entrée prend sa place à la trame suivante. La ronde l'éteint et le rallume ; à la troisième faute il est **écarté** jusqu'à ce qu'on le repose (`plugin_dit`, présence 3). Le garde-fou de la tranche n'a rien à faire, `son_ecarte` ne part pas.

**Les deux fils** ne se croisent pas dans un plugin : la loge a une porte que le fil du son essaie sans jamais attendre. Pour le changer, l'éteindre ou le relancer, le fil principal ferme la loge, attend que l'emplacement ait fini son fondu (5 ms), prend la porte, agit, la rend, puis rouvre. **Dans cet ordre** : rouvrir avant de rendre la porte ferait manquer au plugin les blocs de son arrivée. Donner et lire un état se font pendant qu'il joue, comme dans tous les hôtes.

## Quand un plugin fait tomber le moteur

Il est dans le même processus : s'il plante, le moteur tombe, et le son s'arrête. C'est le prix d'un plugin sans retard de plus.

- **L'app relance le moteur** aussitôt et lui redit le morceau (`app/src/principal/moteur.ts`). Rien du morceau n'est perdu : c'est l'app qui l'a.
- **Le témoin** (`plugin-en-cours`, dans le dossier de la liste) dit au nouveau moteur qui travaillait. Celui-là est écarté : `plugin_dit`, présence 3, « It crashed the sound engine ». Le même morceau s'ouvre et joue sans lui, son état gardé. Sans le témoin, le moteur retomberait à chaque relance, et l'app renoncerait à la sixième.
- **`plugins_lire`, `refaire` 1**, lui rend sa chance : c'est un geste de l'utilisateur (« Scan again »).
- **Ce que l'utilisateur perd** : une à deux secondes de son, la lecture (elle s'arrête), les fenêtres de plugins ouvertes, et le dernier quart de seconde de ce qu'il tournait dans l'une d'elles.
- **Ce que le témoin ne voit pas** : un plugin qui plante dans un fil à lui, ou qui abîme la mémoire et fait tomber autre chose plus tard. Le moteur retombe alors sans coupable, et c'est à l'utilisateur de le retirer.
- **Un plugin qui se fige en jouant** (une boucle sans fin) tiendrait le fil du son pour toujours, sans que rien ne tombe : au bout de quatre secondes, la loge le désigne et fait tomber le moteur exprès (`Loge::veiller`). La suite est la même.
- **Un plugin qui se fige** en se chargeant : l'app tue un moteur muet dix secondes. Le témoin dit seulement qu'il se chargeait, et ce n'est peut-être pas sa faute (une licence qui se demande, l'utilisateur qui quitte l'app à ce moment-là) : il a une seconde chance, et n'est écarté qu'à la suivante. L'app reçoit `plugin_dit` présence 4 juste avant chaque chargement, pour en tenir compte.
- **À l'export**, l'autre processus tombe seul : l'export échoue, la musique continue.

## Chercher

`plugins_lire`, ou le premier plugin inconnu d'un morceau, parcourt `~/Library/Audio/Plug-Ins/VST3` puis `/Library/Audio/Plug-Ins/VST3`, sous-dossiers compris.

- **Le moteur n'en charge aucun.** Un paquet qui porte un `moduleinfo.json` se lit ; un autre se présente dans `atelier-moteur --sonder-plugin <x.vst3>`, trois à la fois, trente secondes chacun. Ce qui plante ou se fige est noté, et ne fait rien tomber.
- **La liste est gardée** (`~/Library/Caches/TakoTakt Atelier/plugins.json`) : à la recherche suivante, seul ce qui est neuf ou a changé de date est regardé. Elle s'écrit à chaque paquet : une recherche interrompue reprend où elle en était.
- Un paquet fait pour les puces Intel seulement est refusé sans être lancé, un synthé n'est pas un effet.
- `atelier-moteur --plugins [dossier…]` cherche et écrit la liste, sans l'app. **Il fait se présenter les plugins du Mac** : c'est l'outil de l'utilisateur, aucun essai ni aucune session ne le lance sans un dossier à lui.

**Aucun essai ne voit les plugins du Mac**, par construction : avec `--sans-son`, le moteur ne cherche nulle part, sauf dans les dossiers que dit `ATELIER_PLUGINS` (séparés par « : »), et garde sa liste dans celui que dit `ATELIER_PLUGINS_GARDE`. L'app publiée ne donne jamais `--sans-son`, et ces deux variables n'y font donc rien. Un moteur que lance l'app hérite de l'environnement de l'app : les poser avant `lancerApp` suffit.

## L'état

Les octets d'un `.vstpreset` : la classe du plugin, l'état de son calcul, celui de sa fenêtre. 3 Mo au plus (la prise lâche une app qui a plus de 4 Mo à lire). Celui d'un autre plugin, ou illisible, se refuse (`erreur` 8), et le plugin garde le sien. Celui d'un plugin qui manque se garde à l'octet, et se rend tel quel.

**L'export** prend l'état du moment, pas le dernier que l'app a dit. Un plugin qu'on n'entend pas (il manque, il est écarté) n'y est pas ; un plugin qu'on entend et que l'autre processus ne peut pas charger fait échouer l'export, avec sa raison : jamais un fichier sans lui.

## Sa fenêtre (S222)

Un plugin se règle dans sa propre fenêtre. C'est le moteur qui l'ouvre, puisque c'est lui qui tient le plugin : une fenêtre de macOS à part, « EchoBoy — Bass », où le plugin dessine ce qu'il veut.

- **`plugin_ouvrir`** l'ouvre, ou la fait repasser devant ; **`plugin_fermer`** la ferme. `plugin_fenetre` dit à l'app ce qu'il en est, quelle qu'en soit la cause.
- **Elle se ferme** avec son emplacement (un autre effet, un autre plugin, plus rien), avec le morceau, avec le moteur, donc avec l'app. `effet_deplacer` l'emmène. Le plugin la possède (`Plugin::fenetre_`) : il ne peut pas partir avant elle, même si on l'oubliait.
- **Sa place** se retient par emplacement tant que le moteur vit, puis par plugin d'une fois sur l'autre (`fenetres.txt`, à côté de la liste). Sur un écran débranché depuis, elle revient au milieu de celui qui reste. Rien n'en va au morceau.
- **Ce qu'on y tourne** arrive au plugin au bloc suivant, et `plugin_change` dit à l'app de relire son état : quatre fois par seconde au plus tant que cela bouge, puis une fois quand c'est fini. Un état que l'app vient de donner n'est pas un geste : ce que le plugin en dit dans la demi-seconde n'est que son écho (`Plugin::il_dit_avoir_change`), sinon une annulation s'annulerait elle-même. Et un geste d'avant l'annulation passe avant elle (`Loge::porter_les_gestes`) : à l'arrêt, il attendait encore, et la défaisait.
- **Le moteur n'a ni icône dans le Dock ni menu** (`cocoa::preparer`, avant de charger le premier plugin). Les raccourcis d'un texte (⌘C, ⌘V, ⌘X, ⌘A) et ⌘W sont donc à la fenêtre.
- **Avec `--sans-son`, elle existe et ne se voit pas** : le plugin s'y attache, rien n'est mis à l'écran. C'est ce que font tous les essais.

**La boucle de Cocoa** (`cocoa.*`) ne tourne que si une fenêtre la demande (`cocoa::demandee` : une des nôtres, ou une que le plugin a ouverte lui-même). Sinon le moteur attend l'app sur sa prise, comme avant. Le fil du son ne connaît ni l'une ni l'autre : ouvrir une fenêtre ne ferme pas la loge.

**Le fil principal retenu.** Un bouton qu'on tient, un menu ouvert, une licence qui se demande : le plugin fait alors tourner une boucle à lui, et ne rend la main qu'à la fin. L'app tuerait un moteur muet dix secondes. La prise est donc servie de l'intérieur de cette boucle (`Serveur::entretemps`) :

| Où l'on est | Ce qui se fait | Ce qui attend |
|---|---|---|
| Le plugin traite un événement de sa fenêtre | tout : lire, régler, jouer, la télémétrie, les contrôleurs | ce qui l'ôterait ou le referait (`Moteur::touche_aux_plugins`), et ce qui le suit, dans l'ordre |
| Le moteur est au milieu d'un ordre à un plugin (`cocoa::Pendant` : le charger, ouvrir sa fenêtre) | la réponse aux pings | tout le reste, dans l'ordre |

L'app qui part pendant ce temps : le moteur finit dès que la main revient. Si l'app a planté et que rien ne la rend, il s'en va au bout de trois secondes.

**Ce que cela ne règle pas** : un plugin qui calcule plus de dix secondes sans faire tourner aucune boucle (en se chargeant, en s'ouvrant) reste un moteur muet, et l'app le tue. Elle est prévenue avant : `plugin_dit` présence 4, `plugin_fenetre` état 2.

**Si la fenêtre fait tomber le moteur** (en s'ouvrant, ou sous un clic), le témoin sait qui c'était et le plugin est écarté, comme en jouant. Un plantage venu d'une minuterie du plugin, lui, n'a pas de coupable : le moteur suivant recharge le plugin, sans rouvrir sa fenêtre.

**La signature.** « Ad hoc », comme aujourd'hui, un plugin se charge et sa fenêtre s'ouvre. La vraie (`--options runtime`) refuserait toute bibliothèque d'un autre éditeur, sans le droit `com.apple.security.cs.disable-library-validation` sur `atelier-moteur` (`app/outils/droits.ts`) ; la fenêtre ne demande rien de plus.

## Essayer

`essais/plugins/` (son `LISEZMOI.md`). Le plugin d'essai se compile avec le moteur, dans `build/moteur/plugins/`.
