# sequence : le séquenceur Atelier

Il joue un morceau dans le fil du son et rend des événements datés à l'échantillon (`noyau/evenement.h`). Pour un projet de la DS, il joue ce que joue `source/coeur/sequenceur.c`. Il ne connaît ni les voix, ni le protocole, ni l'interface.

- `morceau.*` : `Morceau`, ce qui se joue. Les noms et les unités du registre (`contrats/reglages/morceau.json`, `pas.json`). `regler(tranche, rang, id, valeur)` et `verrouiller(…)` prennent les champs des messages `reglage` et `verrou`, et rendent faux pour ce qui n'est pas au séquenceur. Taille fixe (~310 Ko) : il se construit hors du fil du son, jamais sur la pile.
- `sequenceur.*` : `Sequenceur`. `charger`, `lire`, `lire_deroule`, `arreter`, `lancer_scene`, `regler`…, puis `avancer(n, file)` à chaque bloc et `place()` pour la position. Tout est `[[clang::nonblocking]]`, et s'appelle du fil du son seulement, entre deux blocs.
- `futs.h` : ce qu'un kit joue de plus ou de moins que son motif, Energy et les quatre fills (S301).
- `commandes.*` : `Commandes`, ce qu'un autre fil lui demande. Sans attente ; un envoi se prend en entier ou pas du tout ; un morceau entier passe par la même file (`charger`), et celui d'avant revient par `rendu()`, à libérer hors du fil du son.
- `conducteur.*` : `Conducteur`, le séquenceur à sa place dans le moteur (`Meneur` de `noyau/atelier.h`) : il fait les commandes au début d'un tour, joue 64 trames, dit le tempo et la place. Une file pleine n'y perd rien, le reste attend dans le fil des ordres. Chaque morceau a un rang, que portent ses places et ses événements.
- `direct.*` : `Direct`, ce qui arrive du dehors pendant qu'il joue (les claviers, l'horloge reçue), et ce qui en repart (l'horloge envoyée, la place des notes jouées). Le conducteur lui confie chaque tour, qu'il coupe là où quelque chose tombe.
- `dehors.*` : `Dehors`, les bras qui jouent une machine : leurs notes et leurs molettes en messages MIDI, datés comme l'horloge envoyée, et ce qui y sonne encore (`../lien/LISEZMOI.md`, « Un bras qui joue une machine »). `Direct` le lui demande à la fin de chaque tour ; une note qui part garde sa place dans la file et ne va à personne.
- `suiveur.*` : `Suiveur`, le tempo et la place d'une horloge reçue, d'après ses impulsions.
- `depuis_ds.*` : le morceau d'un `projet_t`, par les mêmes réglages que l'import de l'app (`contrats/PROJET.md`).

## Les voies et les cibles

Une **voie** est une rangée de pas : les quatre premiers instruments (0 à 3), les huit fûts de la batterie (4 à 11), les trois instruments de plus (12 à 14, S102), puis les huit fûts du kit que peut être chacune des sept autres pistes (15 à 70, S116). `piste_de(voie)` rend sa tranche, `voie_de(tranche)` et `voie_du_fut(tranche, fut)` l'inverse, `est_un_fut(voie)` et `fut_de(voie)` disent ce qu'elle est : « voie < BATTERIE » ne suffit plus, « voie − BATTERIE » non plus. Le hasard d'un pas (chances, humain, arpège) vient du numéro de sa voie : les nouvelles sont à la fin, et ce que tiraient les autres n'a pas bougé (`pistes_de_plus_ne_changent_rien_aux_cinq_premieres`). Les motifs se rangent par tranche. Une **cible** (ce qui se coupe) est celle de `noyau/bloc.h` ; les masques ont seize bits, tous pris : les fûts d'un kit de plus n'en sont pas.

**Un kit de plus** (S116). Une piste a deux rangées, ses pas et ses frappes ; `piste.sorte` dit laquelle vit (`Morceau::vit`), l'autre garde tout et se tait. Le séquenceur ne parcourt que les vivantes : quinze sans kit de plus, comme avant.

- **Il joue ce que joue la batterie** à qui l'on dit la même chose : quarante morceaux au hasard, verrous, scènes, écoute seule et déroulé compris, événement par événement (`kits_un_de_plus_joue_ce_que_joue_la_batterie`). Ses chances, elles, sont à lui.
- **Changer de sorte en lisant** : à l'échantillon où l'ordre est pris, les notes et les verrous de la rangée qui se tait finissent, ce qu'elle avait encore à jouer ne part plus ; l'autre prend la suite à son prochain pas.
- **Une scène** dit s'il joue, par la cible de sa piste, et rien de ses fûts : `fut_jeu.muet` et `fut_jeu.solo` les tiennent seuls (`futs_muets`, `futs_seuls`), dans la boucle comme dans le déroulé.
- **Un verrou** prend un numéro de pas : son rang, ou `numero_de_la_frappe(tranche, rang)` pour une frappe. Le pas d'un instrument ne verrouille pas un fût, ni une frappe un oscillateur (`Morceau::a_lui`).

Une piste de plus joue ce que joue une des quatre premières à qui l'on dit la même chose : quarante morceaux au hasard, malmenés en jouant, événement par événement (`essais/sequence/pistes.cpp`).

## Ce qu'il joue

- **Le temps** se compte en impulsions, 24 par noire. Un instant se calcule depuis le dernier changement de tempo : rien ne dérive, et la taille des blocs ne change rien.
- **Le swing** : le pas impair tombe à « swing » % de sa paire. Celui du morceau vaut pour les doubles croches de toutes les pistes (une piste à la croche reste droite, les triples suivent) ; celui d'un motif, au-dessus de 50 %, le remplace pour les paires de ses propres pas. Les triolets restent droits.
- **La durée** : la fin tombe sur l'impulsion la plus proche du pas, plus sa durée, comme sur la DS. Le décalage déplace la note entière.
- **La part** (`pas.part`, « Gate ») : ce que la note tient de son dernier pas. Trois pas à 75 % : 2,75. Sous 100, la durée se compte du vrai départ et ne s'arrondit pas à l'impulsion ; à 100, rien ne change. D'un roulement dans un seul pas, c'est la part du dernier coup. Une note dont la suivante glisse tient jusqu'à elle, quelle que soit sa part. La DS n'en a pas : elle tient des pas entiers (`app/src/modele/versDs.ts`).
- **Le roulement** partage le pas en frappes égales ; la dernière tient jusqu'à la fin de la note. **L'élan** : à +20 %, chaque frappe vaut 20 % de moins que la suivante, et la dernière est entière ; à −20 %, la première est entière et on descend.
- **Humain** à 100 % : ±20 ms et ±30 de vélocité, au plus.
- **Suit : Non** : la note du pas tient lieu d'accord. Un arpège monte alors ses octaves.
- **Un pas qui glisse** : la note d'avant tient jusqu'à lui et finit juste après son départ, au même échantillon. L'instrument en Mono ou en Legato y voit deux notes liées. La nouvelle note le dit aussi (`Evenement::glisse`) : en Poly, elle part liée. La même note se prolonge, sans nouveau départ.
- **Un verrou** se dit juste avant la note, et tient jusqu'au prochain pas de la piste qui fait quelque chose (une note, ou d'autres verrous) : la fin d'un son garde son réglage. Un pas sans note peut verrouiller. Un fût garde ainsi les verrous de son propre son ; ce que tous les fûts partagent (les effets, la tranche), il ne le garde que le temps de son pas. Une chance qui ne sort pas, une piste coupée : pas de verrou.
- **Le hasard** ne dépend que de la graine (`semer`), de la voie et du pas : couper une piste ou partir d'ailleurs ne change pas les tirages des autres.
- **Les coupures** (`tranche.muet`, `fut_jeu.muet`) et la scène partagent un même état, comme sur la DS : une scène qui part les remplace, une coupure posée ensuite change la scène. L'écoute seule (`tranche.solo`, et `fut_jeu.solo` pour un fût, S86) l'emporte sur les deux : un fût isolé joue seul, avec les pistes isolées comme lui, même dans une scène qui ne joue ni lui ni la batterie, dans la boucle comme dans le déroulé. Une piste coupée ne lance plus rien ; ce qui sonne finit.
- **À l'arrêt** : chaque note finit, chaque verrou est rendu, puis `Arret`. `Scene` se dit au départ de la lecture, et chaque fois qu'une scène commence.
- **La carte change de fréquence** (`preparer`) : la lecture continue, chaque chose à sa place et à son instant.
- **Un pas qui part en avance** (décalage négatif) se décide à cet instant. Tout le reste se décide à sa place : un pas changé juste avant s'entend.

## Les fûts d'un kit (S301)

Cinq choses de plus, neutres par défaut : un morceau qui ne s'en sert pas ne passe jamais par `futs.h` (`changes_`), et joue les mêmes événements qu'avant.

- **Une longueur par fût** (`fut_jeu.longueur`, 0 : celle du motif). Elle ne se lit que par `Morceau::longueur_de(voie)`, jamais par `motifs[…].longueur`.
- **Un retard par fût** (`fut_jeu.decalage`, « Late », ±50 ms). Il s'ajoute au décalage de chacune de ses frappes, celles d'un fill comprises, verrous et roulement avec ; les deux ensemble ne passent pas ±125 ms. Un fût qu'on roule à la main reste sur la grille.
- **Energy**, de −50 à 50 : la piste (`motif.energie`), et pour la batterie de la tranche 4 la scène (`scene.energie`) et la main (le geste `energie`), additionnées, bornées ensemble, au point près. Sous 0, les frappes se taisent de la moins lourde à la plus lourde. Leur poids se compare à celles des fûts **que la scène fait jouer** (`futs_de_la_scene`) : comptés tous les huit, une intro de charley et de perc, les plus légers, se tairait en entier à une énergie négative. Un fût coupé à la main compte toujours : le couper ne change rien aux autres. Le rang de chacune (`Rangs::compter`) se compte une fois quand un pas, une longueur, la division ou ces fûts changent, jamais quand l'énergie bouge ; il vaut à toute énergie. Celui de la mesure à venir est prêt avant elle (`rangs_apres_`), quand une autre scène y joue d'autres fûts. Au-dessus, les tables `FANTOMES` et `ROULEMENTS`. Les places se comptent dans la boucle du fût, d'une mesure à l'autre. Une frappe qui se tait est un pas vide, verrous compris.
- **Fill** : tenu (le geste `relance`, sa dose dit lequel des quatre), du pas suivant à ce qu'on lâche ; ou seul (`motif.relance`), la seconde moitié de chaque quatrième, huitième ou seizième mesure de la scène, à tour de rôle d'après la mesure du morceau. Le premier fait taire les autres fûts, les trois suivants ne remplacent que ceux qu'ils nomment. Une frappe d'un fill n'a pas les verrous du pas dont elle prend la place ; le tom du premier s'accorde par un verrou à elle (`fut_huit.accord`, à partir de celui du fût).
- **Rouler un fût** (`rouler_un_fut`, le message `fut_rouler`) : 1/16, 1/24, 1/32, 1/64, sur la grille du morceau, swing de la piste compris, à force égale. Son motif se tait, et il s'entend même coupé (`forcent`). Break et Roulement l'emportent. À l'arrêt, une frappe.

La loi d'Energy et de Fill est écrite deux fois, ici et dans l'app (`app/src/modele/futs/jeu.ts`) : `essais/sequence/futs.cpp` et `essais/unitaires/futs-jeu.test.ts` la jugent sur `contrats/vecteurs/futs/jeu.json`, à chaque énergie. Une heure d'une boucle de 12 pas contre 64 : un échantillon d'écart au pire.

## Les variations (S510)

Les deux cent cinquante-six pas d'une piste, ou de chaque fût d'un kit, font seize variations de seize pas, A à P. **Rien ne les sépare** : la variation qui joue dit seulement où la boucle commence à lire (`pas_ecrit`). La longueur reste celle du motif, et celle de chaque fût la sienne ; une boucle de soixante-quatre pas au plus tourne dans les quatre lettres où elle commence (trente-deux pas depuis D : D, puis A ; depuis H : H, puis E), une plus longue dans les huit, A à H ou I à P (`tour_de`) ; aucune ne passe `PAS_PAR_TOUR`. Les frappes 64 à 127 d'un fût viennent après les 512 d'avant, et ainsi de suite (`rang_de_la_frappe`). **Un pas écrit va jusqu'à 255** : son numéro plus un, ou une valeur à part, ne tient plus dans un octet.

- **Laquelle joue**, du plus fort au plus faible : celle qu'une main a lancée (`lancer_variation`, le message `piste_variation`) ; ce que dit la scène (`scene.variation_*`) ; ce que dit la piste (`motif.depart`). Les deux derniers se lisent à mesure : changés en jouant, ils valent pour les pas pas encore décidés.
- **Une variation lancée part comme une scène** : au premier temps d'une mesure, selon `morceau.depart` ; dans le déroulé, au plus tard à la fin de la scène qui joue. Redemandée, elle s'annule. `DE_LA_SCENE` rend la piste à sa scène.
- **Une scène qui part les remplace toutes**, comme elle remplace les coupures dans la boucle. Demandée après une variation, elle l'annule ; une variation demandée après une scène part avec elle et l'emporte. Le déroulé part sans aucune, et la boucle retrouve les siennes à l'arrêt.
- **La boucle ne repart pas** : elle continue où elle en est, dans d'autres pas. Partir d'ailleurs ne change donc rien, ni au hasard d'un pas.
- **Un pas est de la mesure où il est écrit** (`variation_a`) : avancé, il lit déjà la variation qui part ; retenu après le premier temps, encore celle d'avant (`avant_`).
- **Energy** compte les frappes que lit la variation : le rang de chacune se recompte quand elle change, et celui de la mesure à venir est prêt avant elle, dans tout kit. Une frappe se repère par sa place dans la boucle.

`essais/sequence/variations.cpp` : quarante morceaux au hasard, 544 changements par la piste, une scène, une main ou les deux, contre le même morceau où l'on a recopié les variations l'une derrière l'autre à la main : 62 251 événements, les mêmes, à l'échantillon (hasard, swing, décalages, glissés, égrenage, verrous et longueurs de fûts compris).

## Les conditions d'un pas (S721)

`pas.condition`, `frappe.condition` : quand ce pas joue. Son tour est le nombre de fois que sa boucle est passée par lui depuis le départ de la scène (`scene_autour`, `condition_tenue`), avec la longueur de la piste, ou celle du fût. **Last** : son dernier passage avant la fin de la scène ; dans la boucle, dès qu'une scène attend. Un pas dont ce n'est pas le tour est un pas vide, verrous compris ; sa chance se tire ensuite, et le tirage reste celui du pas compté depuis le début du morceau. **Fill** : le fill tenu vaut pour toutes les pistes ; celui qui vient seul, pour son kit, et celui de la batterie pour les instruments. Un kit où une frappe allumée est « Fill » (dans ses 64 pas, jouée ou non) n'a plus les quatre fills tout faits.

`essais/sequence/conditions.cpp` : quarante morceaux au hasard contre leurs tours écrits à la main, événement par événement ; les fills, Last lancé à la main, un pas retenu après le changement de scène.

## Le métronome (S721)

`dire_les_pas` : un `Sorte::Pas` par double croche, au swing du morceau, pour la console DS seule (le moteur le demande dès qu'une piste est de son côté) ; éteint, rien n'est dit.

`metronome` : un `Sorte::Clic` par noire (rang 0 : un premier temps), après tout ce qui tombe au même échantillon ; éteint, rien n'est dit. Il est différé comme le reste, attend le retard des pistes, des retours et du général, et s'ajoute à la sortie après le fondu (`noyau/clics.h`) : ni les niveaux, ni attraper ne l'entendent, et l'export a son propre conducteur.

**Le décompte** ne vaut que pour `lire` et `lire_deroule` demandés à l'arrêt, sans horloge reçue. `compter` prend les blocs avant tout le monde : `debut_` ne bouge pas, si bien que rien d'autre ici ne sait qu'on compte. La mesure s'allonge de moins d'un tour, avant son premier clic, pour que le départ tombe au bord d'un tour. `Place::lecture` est vrai, `Place::decompte` dit les impulsions qui restent, et `Place::avance()` si le morceau avance : c'est elle que lisent les effets, l'horloge envoyée et l'horloge suivie. Une note jouée moins d'un pas avant le départ est du départ.

`essais/sequence/metronome.cpp` : les mêmes événements avec et sans, le décompte à l'échantillon, et ce que reçoit la carte.

### Une piste imprimée (S642)

`piste.imprime` à 1 : les pas d'une variation qui a sa boucle (`Morceau::joue_sa_boucle`) ne font plus de notes, leurs verrous restent ; une variation sans boucle joue les siennes. À la place, à chaque double croche et dès le départ de la lecture, `Sorte::Imprime` dit où en est le morceau, en impulsions depuis son début (ou celui de sa section, si elles repartent), et la variation que joue la piste (255 : elle se tait, par sa scène, une coupure ou Break). `impression/lecteur.*` en fait le son.

### Une case de scène, pour une seule piste

`lancer_case` (le message `piste_case`) : une piste joue une lettre, même si sa scène la tait ; `SILENCE`, elle se tait ; `DE_LA_SCENE`, elle revient à ce que dit sa scène, sa lettre et si elle joue. Aucune scène ne part, et rien n'en va au projet.

- **Une demande par piste**, variation ou case : la dernière. La même, redite, s'annule ; une variation et une case de la même lettre ne sont pas la même. Le moment est celui d'une variation : `morceau.depart`, au plus tard la fin de la scène dans le déroulé, tout de suite à l'arrêt.
- **Partie, elle prend la place de ce que dit la scène**, pour cette piste, jusqu'à la prochaine scène qui part. Dans la boucle, elle s'écrit dans ce qui joue (`jouent_`), comme une scène. Le déroulé, lui, relit sa scène à chaque réglage : ce que des cases y ont changé est gardé à part (`cases_`).
- **Du plus fort au plus faible** : Break et Roulement ; l'écoute seule ; la case ; la scène.
- **Une piste coupée à la main** : comme avec une scène qui part. Dans la boucle, une lettre la rétablit, et la couper de nouveau la coupe. Dans le déroulé, elle reste coupée ; rétablie pendant que la case tient, elle joue la lettre.
- **La batterie** entre avec les fûts que dit sa scène : ce que la main avait coupé y revient dans la boucle, pas dans le déroulé. Si la scène n'en fait jouer aucun, les huit entrent : sinon elle entrerait sans un son. Elle sort sans que ses fûts changent. Energy compte les mêmes.
- **La console DS** coupe d'après les scènes : une case qui change ce qui joue lui est dite par le même événement (`Sorte::Scene`, avec la scène qui joue déjà).
- **Ce qui sonne finit** comme à un changement de scène : la note va au bout de sa durée, plus aucune ne part.

Dans le même fichier : quarante morceaux au hasard, dans la boucle et dans le déroulé, avec des scènes qui partent ou non, 473 cases (132 font entrer une piste, 104 la font taire), contre les mêmes morceaux où des scènes écrites à la main disent la même chose : 41 440 événements, les mêmes, notes tenues, énergie, coupures et demandes remplacées comprises.

## Les sections (S802)

Une section est une scène du morceau. Deux choses de plus, neutres par défaut : un morceau qui ne s'en sert pas joue les mêmes événements qu'avant.

- **Chaque scène lit sa suite d'accords** (`scene.suite`, A à P ; `accord.*`, de rang suite × 16 + place ; `morceau.nb_accords`, puis `_b` à `_p`). La suite A est celle du morceau : elle se compte depuis son début, et une scène la prend où elle en est. Les autres sont à leurs scènes : elles commencent avec elles, et recommencent quand elles repartent (une partie tenue, une scène relancée). Dans la boucle, une suite tourne tant que sa scène dure : rien ne la coupe au bout du cycle.
- **`morceau.repart`** : chaque section repart de son premier pas, motifs et accords, la suite A comprise. Sans lui, un motif de trois mesures sous des sections de deux se lit 1 2, 3 1, 2 3 ; avec, 1 2, 1 2, 1 2. Les tours d'un pas à condition se comptaient déjà du départ de la scène : ils tombent alors sur ceux de la boucle. Le hasard d'un pas, lui, vient toujours de sa place dans le morceau.
- **Un pas est de la section où il est écrit** (`section_a`) : avancé, il lit déjà la suite et le motif de celle qui part ; retenu après la barre, encore ceux d'avant (`avant_scene_`, que `deplacer_scene` suit, même hors du morceau).
- **Le pas où finit une longue note peut être à une section plus lointaine que la barre qui vient** : une note qui ne tient qu'une part de son dernier pas doit savoir, en partant, si le suivant glisse. Quand les sections repartent, `section_a` les parcourt donc une à une jusqu'à lui, et ce pas se lit de là : son rang, sa lettre, sa condition, si la piste s'y tait (`plus_loin`). Sans elles, il se lit comme avant, de la section qui joue : avec des lettres ou des coupures par scène, une telle note peut alors se tromper de pas suivant, comme elle l'a toujours fait.
- **L'accord se lit quand le pas se décide** : un accord, un nombre d'accords, la suite d'une scène changés en jouant valent au pas qui vient. `Place::accord` est un rang entier ; `Place::depuis` (le message `tours`), la mesure d'où se compte sa suite.
- **Partir d'ailleurs** : `lire_deroule` au milieu d'une section joue ce qu'elle joue quand on l'atteint. `lire`, dans la boucle, fait commencer la scène à la mesure d'où l'on part, comme `reprendre` quand une autre machine mène : ses accords aussi, et ses motifs si les sections repartent.
- **`lancer_section`** (le message `section_lancer`) : à la prochaine barre, quoi que dise `morceau.depart`. Redemandée pendant qu'elle attend, elle attend toujours, là où `lancer_scene` l'annulerait ; si elle attendait plus loin, elle vient à la prochaine barre. Une variation ou une case demandée après elle part avec elle, quoi que dise `morceau.depart` ; demandée avant, elle est oubliée, comme avant une scène.
- **`lire_section`** lit le déroulé d'une section qui commence à une mesure donnée du morceau, et non à sa place : l'export d'une section qui tourne.
- **Une piste imprimée** lit sa boucle à la place de sa section quand les sections repartent. La boucle a les accords de la suite A : c'est à l'app de ne pas imprimer un bras qui en suit d'autres.

`essais/sequence/sections.cpp` : soixante morceaux au hasard, dans le déroulé et lancés un à un dans la boucle, contre les mêmes déroulés à la main en une seule suite et des motifs d'un trait, événement par événement (`--banc sections` dit combien) ; puis l'accord qui change à l'échantillon de la barre, un pas retenu, un pas en avance, une scène qui change de place entre les deux. Par les messages et à l'export : `essais/lien/sections.cpp`, et `deroule_l_export_des_sections_est_la_lecture` (les mêmes octets).

## Le déroulé

`lire` joue la boucle : une scène tourne sur son cycle jusqu'à ce qu'on en lance une autre. `lire_deroule(scene, mesure)` joue le morceau (S62) : les scènes dans l'ordre, chacune le temps de `scene.cycle`, puis il s'arrête. Rien de ce qui suit n'arrive sans lui.

**Ce qu'une scène retient** (S730) : `scene.tempo` change le tempo à la place exacte de son premier temps ; `retenir` (le message `verrou_scene`) lui donne des réglages de piste, dans la même réserve que les verrous des pas. Le séquenceur dit aux tranches la seule différence entre deux scènes ; un réglage que tient un pas ne bouge pas, et revient à la scène quand le pas le lâche. Le déroulé fini, le son et le tempo de sa dernière scène restent jusqu'à la prochaine demande. Une case lancée pour une seule piste ne prend que la lettre, pas le son. L'impression d'une piste ignore les deux. Essais : `scenes_neuves.cpp`, et `lien/scenes.cpp` par les messages.

**Une scène qui change de place** (`deplacer_scene`, S82) emmène ses réglages, et la lecture avec elle : celle qui joue garde sa mesure, celle qui la suit est ce que dit le nouvel ordre. Retirée pendant qu'elle joue, elle laisse son rang à la suivante, qui y finit le cycle ; retirée pendant qu'elle attend, plus rien n'attend. Des réglages `scene.*` redits un à un feraient jouer, à ce rang, une autre scène.

- **La place est celle du morceau** : la troisième scène commence à la somme des deux premiers cycles. En partir joue donc ce qu'elle joue quand on l'atteint : le même accord, le même endroit des motifs, le même hasard. Une scène **ne fait pas repartir la boucle** : après une scène de six mesures, la suivante prend une boucle de quatre en son milieu, comme sur la DS. Sauf si le morceau le demande (`morceau.repart`, « Les sections »).
- **La fin** tombe à l'échantillon où commencerait la mesure d'après. Chaque note finit, chaque verrou est rendu, puis `Arret`. Un pas de cette mesure-là, tiré en arrière, ne part pas ; une note égrenée qui viendrait après la fin non plus.
- **Une scène lancée à la main** part selon `morceau.depart`, au plus tard à la fin de celle qui joue, et l'ordre reprend après elle. Pendant la dernière, elle prolonge le morceau. La même, relancée, repart de son début. Redemandée, elle s'annule.
- **Ce qui est coupé le reste** (`tranche.muet`, `fut_jeu.muet`) d'une scène à l'autre : ce qui joue est ce que dit la scène, moins les coupures. Dans la boucle, une scène qui part les remplace, comme sur la DS ; ici elle part sans qu'on l'ait demandé, et la piste coupée reviendrait seule. Une case de la scène en cours, une durée, un nombre de scènes changés en jouant valent tout de suite.
- **Un verrou ne reste pas collé** : il finit là où le prochain pas de sa voie l'aurait remplacé, même si la scène ou une coupure fait taire ce pas. (Dans la boucle, il attend que la piste rejoue.)
- **À l'arrêt, la boucle retrouve sa scène et ses coupures**, celles qu'on a changées entre-temps comprises : `Scene` le redit juste après `Arret`.
- **Avec une horloge reçue**, il suit son tempo et finit de lui-même, qu'elle batte encore ou non. Un départ ou une reprise de l'autre machine lit la boucle, comme avant. **L'horloge envoyée** s'arrête avec lui : l'impulsion de la fin ne part pas, l'autre machine y jouerait la mesure d'après.
- `place().deroule` dit où il en est (la scène, sa durée, la suivante, ce qui reste avant elle) ; arrêté, où il s'est arrêté, et s'il a fini.

`essais/sequence/deroule.cpp` :

| Promesse | Mesure |
|---|---|
| Le morceau des maquettes (six scènes, 72 mesures) dure ses cycles | à l'échantillon : 6 689 033 trames à 124 BPM et 48 kHz ; de même à 87,3, 120 et 174 BPM, à 44,1 et 96 kHz |
| Chaque scène joue ce que joue la boucle sur cette scène | les mêmes notes, à une trame près (l'arrondi du départ), swing, hasard, décalages et égrenage compris |
| 60 projets de la DS au hasard, 276 scènes enchaînées, contre la DS dont on lance chaque scène pour la fin du cycle | 55 549 départs et fins, aucun écart |
| 40 morceaux au hasard, malmenés pendant qu'ils se déroulent | les mêmes événements par blocs de 1 à 4 096 ; aucune note tenue, aucun verrou posé après un arrêt |

## Le live

`doser(geste, dose)` : Break et Roulement (S63), les deux gestes du live que joue le séquenceur. `viser(geste, pistes)` (S513) : les pistes qu'ils prennent, un bit chacune ; Break ne retient que celles-là, Roulement ne roule que si la batterie en est. Break tait le kick de tous les kits, Roulement fait rouler la caisse de la batterie seule. Le mode d'emploi : `../live/LISEZMOI.md`. Ils ne sont pas au morceau : ni `charger`, ni `arreter`, ni une scène n'y touchent, et l'export n'en sait rien. Sans eux, rien de neuf ne se passe : l'égalité avec la DS est la même.

## Ce qui arrive du dehors

Tout porte l'heure du Mac ; `materiel/ancre.h` la change en trames.

- **Une note de clavier** sonne toujours le même temps après son heure : un bloc de la carte et une milliseconde. Moins, et elle dépendrait de l'endroit du bloc où elle est arrivée. 400 messages au hasard, de 64 à 1 024 trames par bloc : une trame d'écart au plus (l'arrondi des dates). Arrivée trop tard, elle joue tout de suite (`tardives()`).
- **Sa place, pour la capture**, est celle du morceau qu'on *entendait* à cette heure, le retard du moteur et de la carte compris (un casque sans fil aussi). Jouée un peu avant d'entendre le premier temps, elle est au premier temps.
- **Une frappe à la main** suit les coupures et l'écoute seule : un fût coupé se tait, au clavier MIDI comme au pad de l'app. Sur une piste qui n'est pas un kit, elle ne fait rien. (Du côté DS, un pad de l'app va droit à la console, et sonne.)
- **L'horloge reçue** (`morceau.horloge` à EXT) : une droite passe entre ses impulsions. Mesuré sur cinq minutes, à 87,3, 124 et 174 BPM :

| L'horloge | Tempo moyen | Au pire sur quatre temps | Tempo affiché | Les notes contre elle |
|---|---|---|---|---|
| exacte | juste à 0,0001 BPM | 0,002 BPM | juste | 0,16 ms |
| tremble de 1 ms (USB) | juste à 0,0001 BPM | 0,026 BPM | 0,012 BPM | 0,24 ms |
| tremble de 3 ms, hésite 150 ms (Wi-Fi) | juste à 0,0001 BPM | 0,040 BPM | 0,039 BPM | 0,47 ms |

  - L'impulsion et ce qu'on entend tombent ensemble : le séquenceur joue d'avance de tout son retard. Sauf au départ, que rien n'annonce : la première note vient en retard d'un bloc, d'une milliseconde et de la sortie (24 ms à 512 trames) ; le séquenceur presse alors d'un quart au plus, et il reste 2 ms au temps suivant.
  - De même à l'arrêt : ce qui devait s'entendre avec l'impulsion d'après est déjà parti. Un arrêt pile sur un premier temps laisse entendre sa note, aussitôt relâchée.
  - Un tempo qui saute de 120 à 131 BPM : 21 ms au pire, rattrapées en quatre temps, sans un pas perdu ni répété.
  - Départ, arrêt, reprise et place (0xFA, 0xFC, 0xFB, 0xF2) sont suivis. Une seconde sans impulsion : la lecture s'arrête.
  - En EXT, tant qu'aucune horloge n'arrive, « lire » joue au tempo du morceau (sur la DS, la touche ne fait rien). Une horloge qui arrive pendant la lecture prend le tempo, à l'impulsion la plus proche.
- **L'horloge envoyée** (`morceau.envoi_horloge`, une sortie choisie, en INT) : 24 impulsions par noire pendant la lecture, comme la DS, chacune à l'heure où on l'entend ici, et remise à Core MIDI 40 ms avant. On ne renvoie jamais celle qu'on suit.

`Sequenceur::mener` donne la durée d'une impulsion du dehors, `reprendre` part de n'importe quelle place.

## La DS, à l'identique

`essais/sequence/equivalence.cpp` : la démo et 200 projets au hasard, sur 16 mesures, scènes, coupures et écoute seule comprises. La référence est le cœur lui-même, lu par ses messages MIDI (datés à la trame ; son synthé prend les notes au début du bloc de 32). L'écart reste sous deux trames, sous trois pour les frappes d'un pas qui en a plusieurs (la DS leur donne des parts entières du pas : `Evenement::coup`, que la console menée refait au bit près, `../ds/partition.h`). Coupé ou écouté seul entre deux de ces frappes, un fût se tait dès la suivante. Pour les chances : 1 000 mesures.

Cette comparaison a trouvé deux défauts de la DS, tous deux dans des accords égrenés, corrigés depuis dans `source/coeur/sequenceur.c` (le 22 décembre 2026) :

- quand l'égrenage retardait une note plus que ne dure son pas, sa durée devenait négative dans un entier sans signe : la note tenait jusqu'à être rejouée, ou jusqu'à l'arrêt. Elle dure maintenant une impulsion, sur la DS comme ici ;
- `evts_traiter` parcourait son tableau pendant qu'une note relancée en retirait une ligne : une note due pouvait passer derrière lui, et partir une impulsion trop tard.

L'essai n'accepte plus aucun écart : les départs et les fins des 200 projets sont ceux de la DS, un par un.

Reste un comportement que les deux séquenceurs partagent, gardé pour rester égal à la DS : sous un swing qui n'est pas un nombre entier d'impulsions, les notes égrenées d'un pas impair se comptent depuis l'impulsion suivante (`suivante`, dans `jouer_notes`). À 51 % et un égrenage de 2 impulsions, la deuxième note part 2,88 impulsions après la première. Il se corrige des deux côtés ensemble, ou pas du tout.

## Les limites

`Morceau::VERROUS` (8 192 par morceau), `Sequenceur::ACTIFS_MAX` (1 024 verrous tenus à la fois), `ATTENTE_MAX` (1 024 notes à venir). Au-delà, `verrouiller` rend faux, ou `oublies()` compte. Une file d'événements pleine ne perd rien : la suite part au bloc suivant, et `retenus()` le compte.
