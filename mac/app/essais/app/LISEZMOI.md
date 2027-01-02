# app : l'app entière, fenêtre cachée, sans carte son (`npm run essai:app`)

- `lancer.ts` : `lancerApp(nom, env)`. Sans rien de plus, l'app écrit son résultat et sa capture, puis se ferme. Avec `ATELIER_RESTE: '1'`, elle obéit : `app.page(code)` exécute dans la page, `app.quand(expression)` attend, `app.demander({ faire: 'dialogues', chemins })` répond d'avance aux boîtes de dialogue (un chemin, ou « enregistrer », « abandonner » ; « retenir » la laisse ouverte jusqu'à l'ordre suivant ; sans réponse, c'est « annuler »), `{ faire: 'fichier', chemin }` lui donne un fichier comme macOS, `{ faire: 'capture', chemin }` photographie. Si l'essai s'arrête, l'app se ferme.
- `faux-moteur.ts` : un vrai processus qui se lance et parle comme `atelier-moteur`, et rejoue `src/interface/etat/telemetrie-essai.json`. `ATELIER_MOTEUR: FAUX_MOTEUR` ; ses pannes (`FAUX_PANNE`) et son journal (`FAUX_JOURNAL`) : son en-tête.
- `moteur-lent.ts` : le vrai moteur, vu d'une machine lente (plus bas, « Mesurer un son »).
- `processus.ts` : la famille d'un processus, ses prises réseau.
- `socle.test.ts` : elle affiche la version du moteur et ne laisse aucun moteur derrière elle. `coque.test.ts` : le moteur tué, figé, qui tombe toujours ; l'app fermée ou tuée ; le pont et ses refus ; les fichiers ; la carte retirée.
- `atelier.test.ts` : le jalon, avec le vrai moteur : la démo importée d'un faux volume, jouée, coupée, isolée, enregistrée, rouverte, exportée (le WAV de `--rendre`, octet pour octet) ; la fermeture sur un projet non enregistré.

`sonotheque.test.ts` : les sons dans l'app construite (écouter sans écrire, charger, « Mes sons » après un redémarrage, « Poussés », Varier, Croiser, la batterie avec ses kits). Après un changement de l'interface, `node outils/construire.mjs` avant de relancer ces essais seuls (`npm run essai:app` le fait).

Une panne qui ne vient qu'une fois sur trente : `ATELIER_JOURNAL=1` garde dans le dossier de l'essai tout ce que son moteur a reçu, trame par trame (`messages.txt`), et le moteur seul le rejoue (`mac/moteur/essais/garde/LISEZMOI.md`). `ATELIER_AUTRE_MOTEUR=<chemin>` : le même essai avec un autre moteur. Le garde-fou du moteur qui joue (`son_ecarte`) fait échouer `sansReproche`.

**Juger ce que la page a dit** (la coque d'essai, `coque-essai.ts`) : par `dits()`, ou `plaintes(b)` de `bras.ts` ; jamais par `journal()`, où Chromium et macOS écrivent aussi, pour eux-mêmes, des « ERROR » qui dépendent de la machine (« XPC error for connection com.apple.backupd… » sur celles de GitHub : 65 essais rouges le 1er janvier 2027, tous verts sur le Mac). Ils vont dans `navigateur.txt`, à côté de `journal.txt`. Sur GitHub, la raison d'un échec s'écrit dès qu'il arrive (`essais/au-fil.ts`) ; pour la même chose ici : `GITHUB_ACTIONS=true`.

**Attendre un enregistrement**, dans la fenêtre d'avant : `app.enregistre()`, qui lit ce que l'app en dit à macOS (le point dans le bouton rouge), ou l'annonce (`enregistrer` de `parcours.ts`) ; jamais le fichier seul. Il est écrit un peu avant que la fenêtre ne le sache, et « Nouveau » ou « Ouvrir » demandé entre les deux n'a pas lieu : un essai figé sur GitHub le 2 janvier 2027, jamais sur le Mac. Pour le revoir ici, un `ATELIER_AUTRE_MOTEUR` qui tarde à finir : un script qui passe tout au vrai, et attend 0,4 s après `--poser`.

**Juger une durée**, avec deux gardes : `vitesse.ts` dit de combien la machine est plus lente que le Mac (un calcul de contrôle, du même travail que les dessins), et une mesure trop longue se refait aussitôt, au même endroit : un à-coup passe, un vrai ralentissement reste. Ce qui n'a lieu qu'une fois par lancement (la toute première ouverture de la banque) se refait dans une app relancée (`bureau-banque`). Ce que coûte une image se mesure par `MESURER` : la meilleure de cinq séries, jamais une moyenne. Ce que chaque essai a mesuré sur GitHub se lit au bas du journal de son travail, « Ce que les essais ont mesuré ». Après avoir touché à un tel essai, alourdir exprès l'image de 1,5 ms et vérifier qu'il échoue (`bureau-tour`). Jusqu'à l'image suivante, l'attente dépend du moment où tombe le geste : changer l'écart entre deux gestes, et juger à part ce que l'app calcule (`bureau-grille`).

Un faux volume va dans `ATELIER_VOLUMES`, sous `mac/build/`. Le journal d'un essai (ce que l'app et le moteur ont écrit) : `mac/build/essais-app/<nom>-<pid>/journal.txt`.

- `galerie.test.ts` : la galerie des composants photographiée, comparée zone par zone aux maquettes (l'écart se relève sans juger, dans `mac/build/ecarts-galerie.txt`) ; les gestes de la cellule avec de vrais événements ; 30 dessins animés : le temps de calcul par image partout ; les images sautées, qui se comptent à l'heure de l'écran, seulement sur demande et sur une machine calme (`make -C mac cadence`).
- `telemetrie.test.ts` : ce que le moteur dit de plus (scène, baisses, LFO, suiveur, ondes, spectres), devant le faux moteur puis avec le vrai ; et que rien ne se calcule quand personne ne regarde.
- `fils.test.ts` : « des fils de calcul ne sont pas prioritaires », devant un faux moteur qui a une carte (`FAUX_FILS=1`) : la barre, les réglages, une page qui plante.
- `garde.test.ts` : le garde-fou du moteur a joué (`FAUX_ECART=4`, une tranche) : l'app le dit sous la barre, et cela reste.
- `reglages-claviers.test.ts` : la page Claviers devant un faux moteur qui a trois claviers.
- `aou.test.ts` : la bouche d'un filtre AOU, un LFO « Fast », une seule passe « Once », le phrygien dominant, sur l'iPhone puis sur le Mac ; ses photos dans `mac/build/aou-photos/`.
- `claviers.test.ts` : jouer au clavier du Mac pendant la lecture, capturer, annuler, passer en EXT, avec le vrai moteur (sans port MIDI).
- `menus.test.ts` : chaque entrée du menu de macOS choisie par son action (`{ faire: 'menu', id }`), et ce que la fenêtre en fait. `reglages.test.ts` : la fenêtre des réglages, la sortie changée pendant la lecture, redite à un moteur relancé.

- `pupitre.test.ts` : la mini-fenêtre (`src/interface/pupitre/`) : ouverte du menu, elle suit le morceau, les réglages, l'annulation, se déplace, se rouvre où on l'a laissée, et part avec l'app. Ses photos sont dans le dossier de l'essai (`mini-….png`).
- `securite.test.ts` : la coque tenue (S44). Tout ce que la page tente pour sortir, devant deux témoins qui écoutent sur la machine ; chaque canal demandé de travers ; des noms qui portent du HTML et des projets inventés, sur chaque écran ; le bac à sable des processus, demandé au noyau ; et une vraie copie empaquetée d'Electron, qui n'écoute ni variable ni option (`gardee.ts` : l'app y finit au moment de créer sa fenêtre, donc rien ne se montre même si l'essai échoue). Le même fichier passe sur le vrai paquet : `essais/paquet/coque.test.ts`.

- `wifi.test.ts` : la DS envoie son morceau par le Wi-Fi (son propre code, `essais/unitaires/fausse-ds.ts`, en vrai UDP à la boucle locale) : l'onglet qui allume l'écoute, l'avancement, le morceau et son sample, la reprise, un second qui arrive pendant que ça joue, l'écoute éteinte ; et, à chaque étape, les prises que tient l'app.

- `double-clic.test.ts` : un fichier du Finder (S48), avant que l'app ne soit prête (`ATELIER_FICHIER`) ou une fois ouverte, projet modifié ou non, sous une feuille, sous une boîte de dialogue, pendant que la page se recharge ; ce qui est refusé. Jamais `open -a`, qui ouvrirait une vraie fenêtre. Le même fichier passe sur le paquet d'essai : `essais/paquet/double-clic.test.ts`.

## L'app entière (S42)

Tout ici est mené avec le vrai moteur, par `parcours.ts` : `partir(nom, { projet, carte, env })` ouvre l'app devant une carte ou un projet écrit d'avance (`projetNu`, `laDemo`, jouée par la console, `laDemoReprise`, telle que l'app l'ouvre, `projetFait`), puis `toucher`, `touche`, `regler`, `lire`, `enregistrer`, `ouvrir` ; la fenêtre se mène par `compo.ts`, et `grille.ts` pour le morceau des maquettes de la grille. `afterEach(toutFermer)` : aucune app ne reste.

**Attendre** : une patience écrite dans un essai vaut sur le Mac ; GitHub, dont la machine se fige parfois vingt secondes, lui donne le triple, jusqu'à celle d'office (`patience.ts`). La limite de temps d'un essai n'arrête qu'un essai figé : au moins trois fois ce qu'il prend là-bas.

**Entendre sans horloge** : la page range chaque niveau à sa place dans le morceau. `sonne(tranche)` et `tait(tranche)` attendent n relevés de suite ; `crete(tranche, de, a, longueur)` donne la plus haute crête entre deux pas du motif. Les crêtes d'un relevé sont les plus hautes depuis le relevé d'avant, et sur une machine chargée deux relevés sont à plus d'un pas l'un de l'autre (à 170 à la noire, jusqu'à 2,3 pas) : pour une fenêtre qui doit se taire après un son, `crete(…, depuis)` et `window.entre(…, depuis)` ne comptent que les relevés partis de ce pas ou d'après, celui où le silence commence. **Comparer deux lectures du même morceau** : par l'énergie moyenne entre deux places (`energie`, dans `compo-mixage.test.ts`), jamais par la crête. Les notes tirent leurs phases au hasard : sans rien changer, la crête bouge de plus d'un décibel d'une lecture à l'autre, l'énergie de moins d'un demi. **Ce qui dépend de l'instant où tombe un geste** se refait jusqu'à ce qu'on l'entende, avec un plafond (`parcours-jouer.test.ts`, le fil). Un fait qui ne vient pas fait échouer l'essai en le nommant (`ATELIER_PATIENCE=8000` l'abrège pendant qu'on écrit).

**Compter ce que le moteur ne dit plus** : ce qu'il a dit juste avant de lire une demande est encore en chemin quand la page a fait le geste, et `oublier()` aussitôt après en laisse passer un sur une machine chargée. Entre le geste et l'oubli, un aller-retour par le moteur : un geste dont on attend la réponse (`lire()`, qui attend « lecture »). Son message part après la demande, rien ne le traverse, et les lots du moteur arrivent entiers et dans l'ordre : sa réponse vue, plus rien d'avant ne peut venir. Sans un tel geste, `passe(magasin)` de `parcours.ts` pose la question et attend sa réponse.

**Mesurer un son** d'après ce que le moteur en dit (ses spectres, ses niveaux, la phase d'un LFO) : une machine de GitHub perd la moitié des relevés, et par moments les reçoit tous en retard. La moyenne de deux mesures telles qu'elles viennent y change d'une fois à l'autre : le même son s'y écartait de lui-même de 1,7 dB, comme un autre (le 2 janvier 2027). Donc : `passe` après le geste ; chaque pas de la mesure compté pareil et vu plusieurs fois (`timbre`, dans `etabli-pick.test.ts`) ; l'âge d'un son lu à la place du morceau que le moteur dit avec lui, jamais à l'heure où la page le reçoit (`bras-chords.test.ts`) ; attendre un nombre de relevés utiles, pas une durée. Pour revoir cela ici, sans charger ce Mac : `ATELIER_AUTRE_MOTEUR=$PWD/essais/app/moteur-lent.ts` devant l'essai, avec plusieurs `LENT_GRAINE`. Un essai qui mesure écrit ce qu'il a mesuré (`console.log`) : la marge qui lui reste se lit dans le journal de GitHub.

**Une borne de calcul par image** se compte en étalons (un calcul toujours le même, mesuré avant chaque geste), et la page s'occupe un dixième de seconde avant chaque mesure (`OCCUPER`, dans `compo-grille.test.ts`, le calcul par image). Sans cela, macOS pose une page cachée sur un cœur économe et l'en change sans prévenir : la même lecture prend 0,6 ou 2,2 ms, et l'essai est tiré au sort. Pour comparer deux versions, les mesurer à tour de rôle, page chaude : une note posée coûte un quart de plus pendant ses cent premières images. Pour une image des bras ou de la fenêtre du Mac, c'est `MESURER` (`vitesse.ts`) : cinq séries, chacune ramenée à la vitesse du Mac, et la meilleure. Jamais la moyenne de cent images : un à-coup de la machine lui a fait dire 27 ms d'un dessin qui en prend 3.

**Un niveau se relève au milieu d'une note commencée après le geste** (`auMilieuDUneNote`, dans `compo-sons.test.ts`), jamais à la première valeur qui change : quand un son en remplace un autre sous une note tenue, il passe un instant plus fort que chacun des deux. Vitest, lancé par un agent, ne montre la sortie d'un essai que s'il échoue : `--reporter=default` pour lire les chiffres d'un essai qui passe.

**Deux dessins se comparent par `comparer`** (`essais/captures/comparer.ts`), qui compte les points changés à l'œil, jamais par leurs octets (`toDataURL`) : d'une fois à l'autre, la carte graphique de GitHub lisse un même bord un peu autrement. Et l'on attend le dessin voulu, sans juger le premier qui se pose (`changes`, dans `futs-sample.test.ts`).

- `parcours-jouer.test.ts` : en jouant (muet et écoute seule ensemble, DS et Atelier, une note et un verrou, une scène, annuler, un fil sous une note tenue, une phrase capturée, EXT, le menu).
- `parcours-ecrans.test.ts` : chaque page, et ce qui s'en entend ; les claquements, cherchés au-dessus d'un sinus dans les spectres du moteur.
- `sonotheque-moteur.test.ts` : les 265 sons, un par un ; l'écoute dans la boucle ; charger, garder, rouvrir ; les kits.
- `robustesse.test.ts` : le moteur tué, la carte retirée, des fichiers abîmés, un projet plein à ras bord.
- `duree.test.ts` : la mémoire de l'export (`ATELIER_HEURE=1` : une heure de morceau). `deux-cotes.test.ts` : la démo entière, la console DS contre l'Atelier.
- `simple-reprise.test.ts` (S217) : la reprise à l'Atelier, « DS original » en jouant et à l'export, un morceau d'avant qui ne change pas.

**Recharger la page** : `location.reload()` est refusé (`will-navigate`, `principal/securite.ts`) ; c'est le débogueur qui recharge, par `demander({ faire: 'commande', nom: 'Page.reload', parametres: {} })`. L'ancienne page répond « prête » un instant de plus : y poser une marque (`window.avant = true`) et attendre qu'elle soit partie (`robustesse.test.ts`).

**`it.fails`** : un défaut connu, avec sa raison en commentaire. Il passe tant que le défaut est là ; corrigé, il échoue : en faire un `it`. Pour voir pourquoi il échoue, l'écrire `it` un instant : sinon rien ne dit que c'est pour la bonne raison.

## La fenêtre (S60)

- `grille.ts` : `ouvrirLaGrille(nom)` ouvre l'app devant le vrai moteur avec le morceau des maquettes ; elle rend les gestes de `compo.ts` et de plus `lieu`, `choisir`, `changerDeSon`. `{ faux: true }` : devant le faux moteur.
- `grille-vues.test.ts` : chaque vue déclarée (un `vue.ts` par dossier) contre sa planche de `mac/maquettes/grille/`, zone par zone ; le relevé dans `mac/build/ecarts-grille.txt`. `-t <nom>` pour une seule.
- `grille-sons.test.ts` (S67) : la feuille des sons ; écouter n'écrit rien, choisir ne fait qu'une annulation.
- `grille-depart.test.ts` (S68) : de la fausse carte au morceau ouvert dans Composer, un projet modifié qui demande, les derniers morceaux.
- `grille-apercu.test.ts` (S89) : les écrans de la DS dans la feuille Importer, avec le vrai `atelier-apercu` : pixel pour pixel ceux de l'image rendue, d'un projet à l'autre, pendant le calcul, quand l'image manque, pour un fichier abîmé ; la plus petite fenêtre ; le clavier de la feuille.
- `grille-sculpter.test.ts` (S76) : L'essentiel, réglage par réglage, rendu par le vrai moteur ; le fil du son, une source glissée sur un réglage.
- `grille-retouches.test.ts` (S85) : la tête de lecture (des mises en page comptées, pas des millisecondes), les traits et la loupe de la boucle, une piste coupée qui se dit, le départ depuis le menu du projet.
- `faux-ports.ts` : `ouvrirLeDuo(nom)`, un parcours de plus (`jouer`, `brancher`, `faux.lampes()`, `faux.arrives()`). Le moteur y est un script qui ajoute `--faux-midi` au vrai : l'app n'en sait rien, et une app publiée n'écoute pas `ATELIER_MOTEUR`. Ce que montre un appareil est toujours un peu en retard sur l'écran (trente envois de lumières par seconde au plus, puis le moteur) : un relevé de `lampes()` ne se garde pas pour y comparer la page, les deux se relisent à chaque tour de `jusqua`, qui attend aussi une promesse (`dessinDAccord` de `compo-manettes-pages.test.ts`).
- `grille-reglages.test.ts` (S82) : la feuille Réglages, avec le vrai moteur, puis devant un faux qui a trois claviers.
- De vraies touches, Tab comprise : `{ faire: 'commande', nom: 'Input.dispatchKeyEvent', … }` ; une autre taille de fenêtre : `{ faire: 'taille', largeur, hauteur }`.
- **Les parcours de l'app entière** (S82) :
  - `grille.ts` leur donne `auDepart(nom)` (l'app telle qu'elle s'ouvre sans projet), `partout(g, faire)` (chaque lieu, chaque page, simple puis complet) et `HORS_D_ATTEINTE` (ce qu'on ne pourrait pas toucher). `securite.test.ts` s'en sert pour les noms qui portent du HTML et les projets inventés.
- Une fiche écrit `grille-<nom>.test.ts`. Le mode d'emploi : `src/interface/modes/CADRE.md`, « Dans un essai ».

## La fenêtre à deux modes (S100, `mac/PLAN-COMPO.md`)

- `compo.ts` : `ouvrirCompo(nom, taille?, depart?)` ouvre l'app devant le vrai moteur avec le morceau des planches de Compo (`morceauCompo()`) et lui donne sa taille (`PORTABLE`, `MOYEN`, `GRAND` ; n'importe quelle autre) ; elle rend un parcours (`parcours.ts`) et de plus `mode`, `aLaTaille`, `tiroir`, `ou`. `{ faux: true }` : devant le faux moteur. `HORS_D_ATTEINTE` : ce qu'on ne pourrait pas toucher.
- Dans les galeries, la page tient le faux pont : `window.compo.pont` (ce qu'il répond, `reponse`) et, dans « compo », `window.atelier`, que lit la feuille du départ.
- `compo-vues.test.ts` : chaque vue (`vue.ts`, `VUES_COMPO`) contre sa planche de `mac/maquettes/compo/`, à la taille de la planche (1440 × 900, 1920 × 1080 ou 2560 × 1440) ; le relevé : `mac/build/ecarts-compo.txt`.
- `compo-socle.test.ts` : dans la galerie, la place de chaque zone vide aux six tailles de `donnees.json`, la fenêtre qu'on tire (ce qui se dessine à chaque image), Compo et Live, les tiroirs, les sept feuilles ; dans l'app, la fenêtre qui s'ouvre au départ, et celle d'avant qu'on avait choisie qui ne revient pas ; avec le vrai moteur, lire, arrêter, le tempo, la tonalité, le mode gardé avec le projet, et la fenêtre de l'app à cinq tailles, dont une plus grande que l'écran (en essai, la fenêtre cachée peut le dépasser : `enableLargerThanScreen`, `principal.ts`).
- `compo-grille.test.ts` (S104) : chaque geste de la grille et son annulation, les pads et le rouleau, le calcul par image à plus de 1 280 pads ; puis ce qu'on pose s'entend.
- `compo-pistes.test.ts` (S105) : la bande des pistes, de zéro à huit, ses gestes, son menu, « Nouvelle piste », le repère de l'APC.
- `compo-son.test.ts` (S106) : le panneau du son, ses réglages, le pas tenu et ses verrous.
- `compo-sons.test.ts` : changer le son d'une piste par de vrais clics, par chacune des deux feuilles des sons, sur un instrument et sur la batterie : « Changer », un autre son écouté, « Choisir ». Dans la galerie, le faux moteur tient le son choisi et non celui d'avant (son dernier mot sur chaque réglage, contre ce que recevrait un moteur neuf), et une feuille fermée sans choisir lui rend le son de la piste ; avec le vrai, c'est le son choisi qu'on entend ensuite, et une annulation rend l'ancien.
- `compo-tout-regler.test.ts` (S114) : le volet « Tout régler » du panneau du son : tout le pas, ses verrous, tout le motif, à chaque taille ; puis un verrou qui s'entend.
- `compo-mixage.test.ts` (S107) : le tiroir du mixage et la bande en tranches des grandes fenêtres.
- `compo-son-en-grand.test.ts` (S108) : le tiroir du son, page par page, à chaque taille ; le relevé : `mac/build/ecarts-son-en-grand.txt`.
- `compo-accords.test.ts` (S109) : le tiroir des accords, à chaque taille, contre `grille/Accord`.
- `compo-live.test.ts` (S110) : les scènes et le live ; face à la planche `grille/Jouer`, l'écart se relève (`mac/build/ecarts-live.txt`).
- `compo-duo.test.ts` (S111) : les deux contrôleurs devant le vrai moteur ; `compo-duo.ts` en donne l'ouverture (`ouvrirCompoDuo`, avec `faux-ports.ts`).
- `compo-manettes-pages.test.ts` (S112) : les pages Contrôleurs, dans la galerie et dans l'app.
- `compo-grossir.test.ts` (S113) : ⌘ +, ⌘ − et ⌘ 0 par le menu, aux trois tailles, sans que rien sorte de la fenêtre ; le cran refusé ; la taille, la place, le plein écran et le cran retrouvés d'un lancement à l'autre.
- `compo-sorties.test.ts` (S117) : les volets des deux retours et du général, et la largeur d'une piste : dans la galerie aux quatre tailles, puis avec le vrai moteur, où chaque réglage s'entend et s'annule.
- `compo-macros.test.ts` (S120) : les macros d'un morceau repris de la DS, chacune entendue ; en assigner une, du panneau, du son en grand et au MiniLab.
- `compo-kits.test.ts` (S119) : un deuxième kit devant le vrai moteur : le créer, y écrire, choisir son kit, régler, jouer, garder, couper, écouter seul, exporter ; un morceau sans la batterie de la tranche 4, mené par les deux contrôleurs ; chaque page du kit à trois tailles. Sans écran : `essais/unitaires/compo-kits.test.ts`.
- `compo-pistes-ouvrir.test.ts` (S101) : de zéro à huit pistes, ouvert, parcouru partout et rendu tel quel ; ce que le moteur rend des pistes de plus, un fichier chacune.
- `compo-raccords.test.ts` (S118) : un projet de huit pistes exporté piste par piste avec le vrai moteur.
- **Les parcours de l'app entière** (S114), avec le vrai moteur :
  - `compo-parcours-entier.test.ts` : de la carte de la DS au WAV du morceau et de ses pistes, un geste dans chaque zone, chaque tiroir, chaque page du son, l'app fermée puis rouverte où l'on en était ;
  - `compo-parcours-tailles.test.ts` : le même tour, huit pistes, à 1180 × 760, 1440 × 900, 1920 × 1080 et 2560 × 1440 ; chaque geste s'entend et s'annule, tout ce qui se touche se touche ;
  - `compo-parcours-clavier.test.ts` : dans la galerie, ⌃Tab, et ⌥Tab qui s'arrête sur tout ce qui se touche avec un anneau qu'on voit ; ⌘C, ⌘X, ⌘V, ⌘D ; puis l'app du départ au WAV, sans souris ;
  - `compo-parcours-duo.test.ts` : un morceau fait aux deux contrôleurs seuls, d'un projet neuf ;
  - `compo-parcours-robuste.test.ts` : le moteur tué, une carte abîmée, huit pistes pleines à ras bord, des noms qui portent du HTML, des projets inventés.
  - `compo.ts` leur donne `auDepartDeCompo(nom)` (l'app telle qu'elle s'ouvre sans projet), `partoutEnCompo(c, faire)` (chaque piste, chaque tiroir, chaque page, Live : un endroit de plus s'y ajoute), `entendre(tranche, oui)`, `etage`, `option`, `cliquer`, `A_PORTEE` (HORS_D_ATTEINTE sans ce qui a seulement défilé) et `lireWav`.
- `simple-depart.test.ts` (S210) : chaque style sonne dès qu'on le touche, un envoi s'entend dans un morceau neuf, l'app relancée rouvre le morceau quitté, le départ aux six tailles. **Relancer l'app sur les mêmes données (`ATELIER_DONNEES`) rouvre son dernier morceau** : le départ ne s'y ouvre plus de lui-même, il faut ⌘N.
- `simple-tout-anglais.test.ts` (S230) : partout, Expert éteint puis allumé, rien de ce qui se lit ni aucune étiquette n'a de lettre accentuée ni de mot de gauche du glossaire (`mac/PLAN-SIMPLE.md`) ; l'échec nomme chaque texte et l'endroit, et la liste entière va dans `mac/build/tout-anglais-*.txt`. Les deux mots des sons d’usine ont leur cas à part.
- Le mode d'emploi : `src/interface/modes/LISEZMOI.md`, « Dans un essai ».

## La page d'une coque (S402, `mac/PLAN-IPHONE.md`)

Pour l'iPhone et l'iPad, l'interface ne passe plus par Electron : son pont est dans la page (`src/pont-coque/`), au-dessus d'une coque. Ces essais-là n'ouvrent donc pas l'app du Mac.

- `coque-essai.ts` : **la coque d'essai**. `ouvrirCoque(nom, { fichiers, taille })` lance le vrai moteur sans carte son, ouvre `mac/build/app/coque/` dans une fenêtre cachée et lui donne ce que dit `src/pont-coque/coque.ts`, par le même fil de texte que la coque en Swift. Electron n'y est qu'un navigateur, mené par le protocole de débogage de Chromium sur un tuyau : pas de preload, pas de canal, aucun port. Elle rend `page`, `attendre`, `photo`, `taille`, `commande` (de vrais doigts : `Input.dispatchTouchEvent`), `moteur()`, `vie(moment)`, `debit()`, `journal()`, `fermer()` ; `fichiers` est le dossier de l'app que voit la page, `TAILLES` les six tailles convenues (`iphone`, `couche`, `ipad`, `debout`, `mac`, `grand`). `afterEach(toutFermerLesCoques)`.
- `coque-commun.ts` (S651) : le dossier partagé de la coque d'essai. `c.commun.dossier` : un vrai dossier, où l'essai écrit comme un Mac ; la page ne le voit qu'une fois choisi (`c.commun.choisi`).
- `pont-coque.test.ts` : la fenêtre d'aujourd'hui ouverte sur la démo posée dans le dossier, et jouée ; le moteur tué, puis figé, remplacé avec son projet, et l'interface le dit ; dix secondes de télémétrie pleine sans retard qui grandit, leur débit écrit dans `mac/build/pont-coque-debit.txt` (`--reporter=default` pour le lire à l'écran). Son nom : `coque.test.ts` était pris, c'est la coque d'Electron (S02).
  S411, les morceaux : créer, enregistrer, fermer, rouvrir, renommer ; un morceau écrit par l'app du Mac rouvert et récrit aux mêmes octets ; l'app tuée en plein geste, qui retrouve ce qui avait trente secondes ; un `.sds` importé sans carte, un export qui arrive dans le dossier et se partage ; un morceau de 5 Mo, mesuré (`mac/build/pont-coque-lourd.txt`) ; et, sur l'établi cette fois (`ouvrirEtabli`), un fichier donné par le système : un `.atelier` s'ouvre, un `.sds` s'importe. Les feuilles du système ne s'ouvrent pas : `c.systeme.choisir`, `donner`, `partages()` ; `ouvrirCoque(nom, { reprendre: c })` relance l'app sur le même dossier, `c.tuer()` la tue sans prévenir.
- Les aides de `parcours.ts` qui ne parlent qu'à la page valent ici aussi : `OUTILS` (ce que dit le moteur, les crêtes rangées à leur place), `laDemoReprise()`.
- Les essais de l'établi s'ouvriront par elle (`ouvrirEtabli`, S410). Le mode d'emploi du pont : `src/pont-coque/LISEZMOI.md`.
- Depuis S410, la coque a deux pages : `index.html` est l'établi, celle que montre l'iPhone ; `fenetre.html`, la fenêtre du Mac, celle qu'ouvre `ouvrirCoque` sans option (`pont-coque.test.ts` s'y essaie toujours).

## L'établi (S410, `mac/PLAN-IPHONE.md`)

- `etabli.ts` : **`ouvrirEtabli(nom, taille, options)`** ouvre l'établi par la coque d'essai, devant le vrai moteur, sur la démo reprise de la DS, à l'une des cinq tailles (`TAILLES` : `iphone` 844 × 390, `ipad`, `debout`, `mac`, `grand`), sous un doigt quand la taille le veut (de vrais touchers, `pointer: coarse`). Elle rend la coque et de plus `section`, `piste`, `nom`, `ecrans`, `brique`, `glisser`, `toucher`, `valeur`, `annuler`, `refaire`, `debordements`, `cibles`. C'est l'aide de toutes les fiches de l'établi : `etabli-<nom>.test.ts`.
- `etabli-socle.test.ts` : à 844 × 390, une piste choisie, CUTOFF tourné sur l'iris d'un doigt, le son du moteur qui change (la crête de l'Arpège), ⌘Z et les deux flèches, plus une image à l'arrêt ; la ligne des noms d'un téléphone ; les cinq tailles, avec les sections d'essai puis sans elles, contre la place que disent les planches `etabli/Sound…` ; View › Pocket layout dans l'app Mac. Ses photos : `mac/build/etabli-photos/`.
- Le mode d'emploi : `src/interface/etabli/LISEZMOI.md`, « Essayer ».

## La fenêtre du Mac (S600) et COMPOSE (S800, `mac/PLAN-COMPOSER.md`)

- `bureau.ts` : `ouvrirLeBureau(nom, TAILLES.portable)` ouvre la fenêtre sur la démo ; `{ lieu: 'compose' }` choisit où. **Sur un réglage, un clic au milieu tombe sur son nombre et ouvre le champ** : pour le choisir (un clic) ou le remettre (deux), viser son mot, avec `SUR_LE_MOT` (S807). `b.plaintes()` rend les erreurs de la page.
- `morceau-des-sections.ts` : `morceauDesSections(sections, bras)`, le morceau des essais de la carte. `compose-sections.ts` : `cinqSections()`, qui jouent toutes la même chose, et `lesAutres(p, section, tranche)`, tout ce que le geste ne devait pas changer.
  Les photos de ces essais vont dans `mac/build/compose-photos/`.
- `compose-socle.test.ts` (S800) : chaque pièce à sa place aux six tailles, LOOP et SONG, ce qui bouge sans tout redessiner.
- `compose-mouvement.test.ts` (S803) : les cinq mouvements photographiés à côté de la maquette (`compose-mouvement/galerie`). `compose-fil.test.ts` : le fil du son.
- `compose-grille.test.ts` (S804) : peindre les forces, le filigrane, grossir, ce que coûte une image.
- `compose-batterie.test.ts` (S805) : la grille d'un kit.
- `compose-barre.test.ts` (S806) : la barre du haut.
- `compose-valeurs.test.ts` (S807) : aucun mot coupé, le champ d'un nombre, le point d'un LFO.
- `compose-voir.test.ts` (S808) : les dessins du filtre, des enveloppes et des LFO.
- `compose-banque.test.ts` (S809) : écouter des sons sans rien écrire.
- `compose-mix-live.test.ts` (S810) : MIX et LIVE à la plus petite taille.
- `compose-morceaux.test.ts` (S811) : cent morceaux, et un export vérifié sur le fichier.
- `compose-mesures.test.ts` (S812) : la charge par bras, l'enveloppe qui court, l'intensité d'un export.
- `compose-carte.test.ts` (S820) : la carte du morceau et ses gestes.
- `compose-bras.test.ts` (S821) : la console et la pieuvre.
- `compose-accords.test.ts` (S822) : la règle d'accords, et ce qu'en rend le moteur en notes.
- `compose-ecrire.test.ts` (S824) : écrire dans la section qu'on montre, jouée ou non.
- `compose-son.test.ts` (S825) : tout le son à la place des notes.
- `compose-aide.test.ts` (S826) : la bulle et le clic droit.
- `compose-ligne.test.ts` (S827) : IDEA, VARY, le dé, ARRANGE : rien ne s'écrit avant KEEP.
- `compose-rec.test.ts` (S828) : une prise de quatre mesures à la souris dans DROP, qui ne change que DROP ; SONG et CAPTURE, d'une section à l'autre ; un bras lancé à la main, que le moteur rend à sa section quand on y écrit.
- `compose-manettes.test.ts` (S828) : les parcours des deux faux appareils, et mille cinq cents messages au hasard, dans COMPOSE. Sur `ouvrirLeDuo(nom, projet, taille, lieu)` de `bureau-duo.ts`, que prend aussi `bureau-manettes.test.ts`.
- `compose-tour.test.ts` (S829) : le tour en six gestes, du premier lancement au menu Help.
- `compose-iphone.test.ts` (S830) : un morceau du Mac à quatre suites d'accords, joué, lu et changé section par section sur l'iPhone ; OWN CHORDS ; la feuille d'une scène ; les six tailles ; deux mille gestes au hasard par écran ; l'arc de l'iPad.
- `compose-motifs.test.ts` (S831) : seize sections, chacune son motif sur huit bras ; le moteur joue jusqu'à P, une note n'y change qu'elle, les lettres passent quatre par quatre, et le morceau se réécrit à l'octet près, sur le Mac et sur l'iPhone.
- `compose-bascule.test.ts` (S832) : l'écran entier aux six tailles sur un morceau à cinq sections ; les morceaux d'avant ouverts sans qu'un octet change ; vingt mille gestes au hasard ; ce que coûte une image, et l'écran qui se repose à l'arrêt.
- `compose-dits.test.ts` (S832) : ce que l'écran dit sans rien couvrir, sur la ligne HARMONY et en haut de LIVE.
- `compose-sections.ts` : `cinqSections()`, qui jouent toutes la même chose, et `lesAutres(p, section, tranche)`, tout ce que le geste ne devait pas changer.
