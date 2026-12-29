# pieuvre/ : la nouvelle interface de TakoTakt DS

Une ROM à part, comme `labo/` : l'interface de la maquette sur le code de TakoTakt DS. Le plan, ses règles et où il en est : `PLAN.md`, à lire d'abord. `../CLAUDE.md` vaut ici aussi.

- **On ne change rien hors de `pieuvre/`.** Le cœur, la carte, le Wi-Fi, le son, l'ensemble se compilent en place, depuis `../source/`. Un besoin ailleurs se dit, il ne se fait pas.
- **La maquette fait foi** : `maquette/reference/<état>-haut.png` et `-bas.png`, aux vrais pixels de la DS. `maquette/LISEZMOI.md` : les règles du dessin et quel dessin pour quelle situation. `maquette/planche.mjs` (`PAGES`) dit comment on arrive à chaque état. La changer : seulement avec l'accord de l'utilisateur, puis `node reference.mjs`.
- **Les dessins** (`maquette/dessins/`, `dessins-ds/`, `dessins-neufs/`) suivent `maquette/dessins/REGLES.md`. `dessins/` : copies des siens, jamais retouchées. `dessins-ds/` : fabriqués par `adapter.mjs`.
- **L'écran est en anglais**, en capitales, sans accent ; le reste (commentaires, commits, documents) en français.
- **Un cadre dit « la croix est ici »** : un seul par écran, aucun en haut. Un trait dessous : choisi ou allumé. Ambre en tirets : ça attend la mesure. Barré : coupé. La couleur dit la piste. Marges : 4 pixels pour les traits, 6 pour les mots, sur les deux écrans.
- **Sur la DS** : pas de virgule flottante dans un dessin, pas de lettre tracée quand elle peut être une image, un dessin animé à dix images par seconde au plus et 6 ms chacune, jamais plus de 10 ms sans `dessin_pause`. Les mesures et leur raison : `PLAN.md`, « Ce que la DS peut encaisser » ; le banc : `make -C pieuvre/banc`, puis `outils/mesurer.sh pieuvre/banc/banc-crayon.nds` quand la machine est calme.
- **Le crayon** : `source/trait/` (`trait.h`, `lettres.h`, `calcul.h`, `ecrans.h`, chacun son mode d'emploi en tête). Porter un dessin : `source/dessins/LISEZMOI.md`, le modèle est `iris.c`. `tables.c` et `lettres_images.c` sont fabriqués (`node outils/tables.mjs`, `node outils/lettres.mjs`) : ne pas les modifier à la main.
- **Les tampons** (`source/trait/tampon.h`) : une petite forme qui revient se trace une fois et se repose. Sans eux, un dessin plein de petits ronds coûte quatre fois trop.
- **La pieuvre** : `source/dessins/poulpe.h`, la seule façon de la dessiner (tête, bras, yeux, poses, la petite qui se cache).
- **Les moments** (MUTE, CLEAR, SAVED… et les cartons de scène) : `source/moments/moments.h`, le mode d'emploi en tête. `films.c` est cuit d'après la maquette : `node outils/cuire.mjs` les recuit tous, dit leur taille, et explique en tête comment en ajouter un.
- **Les essais** : `make -C pieuvre/essais`, 0 échec ; comparer un écran à la maquette, et ce que disent les seuils : `essais/LISEZMOI.md`. Regarder la planche, toujours.
- **Un dessin montre ce qui joue vraiment** : `musique.js` est le morceau de démonstration de la maquette, pas une source.
- **La ROM** : `make -C pieuvre` (`pieuvre/takotakt.nds`, du même nom que celle de la racine ; les variantes de mesure s'appellent `takotakt-pieuvre-…`) ; `MESURE=2`, `MESURE=2 PAGE=…` (sa charge, page par page ; `PAGE=9` : elle se promène seule sur toutes, puis ouvre un projet de la carte donnée ; `PAGE=10` à `19` : la page Pas, piste par piste ; `20` à `72` : les autres pages, `44` : Tenir, tout tenu ; la liste est en tête du `Makefile`), `SAUTS=1` ; `outils/promenade.sh 10 <carte>` : dix minutes de promenade, décrochages comptés, ce que coûte l'arrivée de chaque page et d'où vient chaque pointe ; `outils/profil.sh <page>` : où passe le temps, fonction par fonction ; `outils/sauts.sh` : huit démarrages entre cette ROM et le Lab. Elle compile `../source` en place, sauf `ui.c` et `dessin.c`. L'interface, les dessins et les moments sont en `-Os`. **La mémoire** : 2 800 000 octets libres au moins (`MESURE=2`, ligne « Memoire » ; 2 889 512 après P05) : elle se lit à chaque fiche.
- **L'app iPhone** compile `source/` telle quelle, sauf `trait/ecrans.c`, avec `CRAYON_FIN` : chaque tracé du crayon s'y fait aussi à la définition du téléphone (`source/trait/fin.h`, `../ios/TakoTaktDS/crayon.c`). Une primitive ajoutée au crayon, ou un dessin qui écrirait des pixels lui-même (`brin` de `ciseaux.c`), a sa ligne `FIN(…)`, sinon l'iPhone ne le montre pas : `./interface_fin` le dit (« l'image fine n'a pas ce que montre la DS »). Sans `CRAYON_FIN`, rien ne change : la ROM est la même à l'octet près. Un bouton, un champ, un dessin nouveau arrivent donc aussi sur l'iPhone, et partent avec sa prochaine version.
- **L'icône** (`icon.gif`) : le logo, la pieuvre, fabriquée par `outils/icone.py` d'après celle de l'app Mac ; ne pas la retoucher à la main. La ROM de la racine garde le T en pads : dans le menu de la DS, c'est ce qui les distingue.
- **Pour l'utilisateur** : `LISEZMOI.md` (le mode d'emploi : un mot, un signe ou un dessin changé s'y reporte), `ESSAYER.md` (quoi regarder sur la DS).
- **La carte** : `outils/carte.sh` (`sauver`, `essayer`, `poser`, `revenir`). `poser` et `revenir` écrivent sur la carte de l'utilisateur : seulement quand il le demande, carte branchée. L'essayer après un changement : sur une image disque FAT32 (`hdiutil create -fs "MS-DOS FAT32"`), jamais d'abord sur la vraie.
- **La passe** : `essais/passe.sh` met chaque planche de la maquette à côté de l'écran de la ROM ; `./commun` finit par la part de la maquette qu'il a comparée tout seul.

## La carte du code (`source/ui/`)

Un seul programme en plusieurs fichiers : `ui.c` les inclut tous, tout y est `static` et se voit de partout ; le compilateur dit ce qui ne sert plus. Ce qui est appelé plus haut que sa place se déclare dans `declarations.h`.

| Commun (à ne toucher que pour un outil qui manque à tous) | |
|---|---|
| `base.h` | l'état (`U`), les éléments, ce qui est choisi, les messages, écouter, ce que fournissent les lots |
| `champs.h` | les réglages : lire, écrire, bornes, nom, valeur ; `champ_dit`, `champ_valeur` : ce que l'écran en écrit |
| `elements.h` | la case de réglage, le bouton, l'interrupteur, le segment, le titre ; l'équivalent JavaScript en tête |
| `onglets.h` | les deux modes, la barre d'onglets, les coupures, le rail des pistes, les sections |
| `haut.h` | l'écran du haut : ligne d'état, `haut_du` / `haut_dessin`, les bandes, le pied ; mode d'emploi en tête |
| `passages.h` | les moments après un geste : `passer(BALAI, …)` |
| `musique.h`, `cadence.h` | ce qui joue vraiment (`MUSIQUE`), où en est une piste (`place_de`) ; combien d'images par seconde un dessin peut prendre |
| `textes.h` | tous les textes de l'écran, français du code vers anglais ; mode d'emploi en tête |
| `sons.h`, `live.h`, `connexion.h` | les sons d'une piste, le set de Live, où en est le réseau : sans dessin |
| `gestes.h`, `miroir.h`, `ui.c` | la croix, les touches, le stylet ; la vue du miroir ; la tâche. **Aucun geste ne change** |
| `../outils/outils.h` | le trait de l'interface : mots, soulignés, signes, jauges, pictos ; l'équivalent JavaScript en tête |

| Fiche | Ses fichiers |
|---|---|
| P05 (faite) | `page_pas.h` ; ses dessins prennent leur motif par `dessins/pas.h` |
| P10 (faite) | `page_accords.h` : `haut_accords` |
| P11 (faite) | `page_lecture.h` : `haut_lecture`, `haut_pistes` |
| P12 (faite) | `page_midi.h` : `haut_midi`, `haut_wifi`, `haut_cle` (le clavier qui écrit la clé d'un réseau) ; `page_groupe.h` : `haut_groupe` |
| P13 (faite) | `page_projet.h` : `haut_projet`, `haut_ecran` ; `page_clavier.h` : `haut_clavier` |
| P14 (faite) | `page_jouer.h` : `haut_live` (Jouer, Scènes et Mixage) |
| P15 (faite) | `page_tenir.h` : `haut_gestes` ; l'écran du bas de Mixage ; `lot_nuage.h` |
| P20 (faite) | `page_son.h` : la page, OSC, FILTER, MORE, l'aiguillage de son écran du haut (`HAUTS_SON`) |
| P21 (faite) | `page_son_env.h` |
| P22 (faite) | `page_sons.h`, `lot_sons.h` |
| P23 (faite) | `page_futs.h`, `page_sample.h`, `lot_futs.h`, `lot_grain.h`, `lot_sequence.h` |
| P30 (faite) | `miroir.h`, `lot_rendus.h` (l'écran des rendus d'un iPhone chef : la logique de `source/ds/ui_rendus.h`, un changement de l'un se reporte dans l'autre) ; `essais/duel*` |
| P31 (faite) | les étages de `dessin.[ch]`, l'amortissement de `cadence.[ch]`, `promenade.h`, `profil.h` ; le crayon |

Chacune a aussi ses dessins, posés vides dans `source/dessins/` (`dessins.h` dit lesquels).

## Plusieurs fiches à la fois

Chacune a sa branche ; le pilote les fusionne l'une après l'autre. Pour que cela se passe sans dégâts :

- **Une fiche a ses fichiers** : ses pages (le tableau ci-dessus), ses dessins, `essais/commun_<page>.h`, `essais/planche_<page>.c`, `essais/references-<page>.mjs`, `banc/source/<page>.c`. `<page>` : `accords` (P10), `lecture` (P11), `midi` (P12), `projet` (P13), `jouer` (P14), `tenir` (P15), `son` (P20), `env` (P21), `sons` (P22), `futs` (P23). Les `Makefile` les prennent tout seuls.
- **`ui.c`, `haut.h`, `elements.h`, `onglets.h`, `outils.c`, `base.h`, `gestes.h`, `source/trait/`** : partagés. Un manque ou une faute se corrige au plus court, dans un commit à part dont le message le dit ; jamais de rangement ni de reformatage. `textes.c` et `dessins.h` : ses lignes seulement, à leur place.
- **Ne pas y ôter ce qui ne sert plus** (une ancienne police, un outil d'avant) : une autre fiche peut s'en servir encore. Le dire dans sa note ; le pilote l'ôte une fois tout fusionné.
- **`PLAN.md` et ce fichier** : au pilote. Les chiffres, les pièges, les écarts vont dans la note de la fiche.
- **Un essai à la fois, le sien** : `./commun <page>`, `./planche_<page>` pendant le travail ; `./commun`, `./interface` et `./interface_32` une fois, à la fin, puis `./interface_32 1500 <graine>` avec trois ou quatre graines (une seule ne trouve pas tout ; lire le code de sortie, pas seulement « 0 échecs »).
- **La mémoire** : 8 Ko de plus au plus par fiche, l'ancien dessin de ses pages ôté.

## Refaire une page

1. **Porter ses dessins** (`source/dessins/LISEZMOI.md`), avec leur essai à eux.
2. **L'écran du haut** : remplacer le corps de `haut_…` par un `etat_t`, `haut_du`, `haut_dessin`, puis la bande. `haut_filtre` (page_son.h) est l'exemple entier ; `haut_notes` (page_pas.h), celui d'un dessin qui a un motif (`plus`). Ce qui coûte à relever passe après `haut_attend`. Dans `ui.c`, `bande()` dit la bande que garde la page pendant un moment.
3. **L'écran du bas** : `ajouter`, une signature en nombres, `zone`, `place_neuve`, puis les outils. Rien de `dessin.h` (`d_…`, `tx…`, `C_…`, `POLICE_…`), ni `sous`, ni `support_…` : ce sont ceux d'avant. Les places et les cibles sont celles de la maquette, à deux pixels près celles du jeu.
4. **Les textes** par la table. Un dessin qui lit un âge à l'arrêt se fige sur une vieille image si rien ne le redemande : le figer (`roue_t.arret`) ou le tenir pour vivant (`haut_du` le fait tant qu'une note de sa piste a moins de seize pas). L'essai d'interface finit par la liste de ce qu'on a demandé et qui n'y est pas.
5. **Vérifier** : `./commun` (ses états contre `maquette/reference/`, dans `commun_<page>.h`), `./interface` et `./interface_32` (0 échec, les gestes au hasard compris), les planches regardées ; `MESURE=2 PAGE=…` avant et après ; la ligne « Memoire ».
6. **Ôter ce qui ne sert plus** : l'ancien dessin de la page. Dans `haut.h` et `elements.h`, ce que plus personne n'appelle (le compilateur le dit) : au pilote.

À savoir :
- `make` (3.81) compare les dates à la seconde : un fichier remis en état dans la seconde n'est pas recompilé. `touch`, puis recommencer.
- Un cadre dépasse d'un pixel au-dessus d'une case (`y - 1`) : rien d'autre ne se dessine sur cette rangée.
- Une zone ne se demande qu'une fois par passage : deux fois, et tout l'écran se refait sans fin (25 % du processeur, sans rien à voir).
- **Un écran a trois étages** (`etage`, `dessin.h`) : en bas le rail, la page, la barre ; en haut l'état, le dessin, le pied. Seul celui dont le contenu change se vide, une fois. Une page demande toujours les mêmes zones, dans le même ordre : une de plus ou de moins, et son étage se refait. `zone()` rend faux pendant tout un passage quand la page change : ne rien ranger qui suppose qu'on a dessiné. Vingt-quatre zones au plus pour chacun des quatre petits étages.
- **La mémoire rapide du code (ITCM) n'a plus que 120 octets libres** ici : sept petites boucles du crayon y sont. Si le son grandit dans `main`, la ROM ne se lie plus (« region itcm overflowed ») : ôter `EN_MEMOIRE_RAPIDE` (`trait/tables.h`) à l'une d'elles, l'image ne change pas.
- Un changement du crayon se vérifie au pixel : `EMPREINTES=<fichier> ./planche_…`, avant et après (`essais/LISEZMOI.md`).
- Les petites capitales n'ont pas de « m » : un accord mineur s'écrit en lettres fines (`FIN_9`, `FIN_18`), sinon Cm devient CM.
- `interface_32` compare avec des écrans de miroir que `interface` écrit : les passer dans cet ordre, sinon il échoue sur de vieilles images.
- `./duel` : l'interface d'aujourd'hui contre la nouvelle, dans les deux sens. Tout changement de la vue du miroir, d'un geste ou d'une page passe par lui.
- L'essai compare chaque image à un écran redessiné d'un coup : un dessin y suit l'état sans attendre (`cadence_libre`). Un dessin qui se souviendrait de quelque chose s'y verrait.
- Sur la carte, le Lab ouvre `takotakt.nds` au retour : la nouvelle porte ce nom, l'ancienne (`takotakt-avant.nds`) passe au Lab et revient dans la nouvelle.

Essais de la maquette : `cd maquette && node essai.mjs 6000 1` et `node reference.mjs --verifier`, 0 échec.
