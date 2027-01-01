# Plan : ce qui reste, en dix-sept sessions Claude

Écrit le 31 décembre 2026 d'après les 27 posts de l'utilisateur (`takotakt.json`), repris le 1er janvier 2027 sur `main` (18eb5f32). Il porte maintenant tout ce qui reste : ce que disent les posts, et ce qui manque encore face à la Digitakt II. Chaque session se lit seule : « Les règles », puis la sienne.

## Les étapes

| Étape | Sessions | Ce que tu y gagnes | Prévu |
|---|---|---|---|
| **1 · Le Mac au niveau de l'iPhone** | 1, 2 | Garder un pas, le point de retour, SPREAD ; tes fichiers, CHOP et KEYS | 10 $ |
| **2 · Ce que disent tes posts** | 3 à 9 | Dix sortes d'accords et LINK ; notes courtes, retard par fût, cycles impairs, écho à deux côtés ; dix motifs ; les couches du kick ; la compression multibande | 58 $ |
| **3 · Tout ensemble** | 10, 11 | Une molette pour tous les bras à la fois ; les finitions du Mac | 22 $ |
| **4 · Enregistrer** | 12 à 14 | Le micro et l'entrée son dans l'app, au tempo ; reprendre huit mesures | 42 $ |
| **5 · Tes machines** | 15, 16 | Un bras joue un synthé en MIDI ; le son d'une machine passe dans les effets | 24 $ |
| **La passe** | 17 | Tout essayer, une fois, après la dernière session que tu lances | 20 $ |

176 $ en tout ; 110 en s'arrêtant après l'étape 3, passe comprise. S'arrêter à la fin d'une étape laisse l'app entière. Les étapes 4 et 5 étaient mises de côté depuis le 30 décembre : lancer leur première session, c'est dire oui.

## Où on en est

| # | Quoi | Modèle · effort | Prévu | Après | À côté de | État, coût réel, commit |
|---|---|---|---|---|---|---|
| 1 | Garder un pas, le point de retour, SPREAD, sur le Mac | Sonnet 5.6 · `high` | 3 $ | | 3 | fait le 1er janvier · 4,0 $ · `7f84000b`, `9a589158`, `c7d3f4ed` |
| 2 | Tes fichiers, CHOP et KEYS, sur le Mac | Sonnet 5.6 · `high` | 7 $ | | 3 ou 5 | fait le 1er janvier (points 1 à 4) · 6,2 $ · `670b2b27`, `e99c5e98`, `6fcdf4a5`, `b4badc50` |
| 3 | La DS : dix sortes d'accords, LINK | Sonnet 5.6 · `high` | 4 $ | | 1 ou 2 | fait le 1er janvier · 2,7 $ · `826ca8d1` à `87a1fd96` |
| 4 | Les mêmes accords et LINK, iPhone et Mac | Sonnet 5.6 · `high` | 4 $ | 3 | | fait le 1er janvier · 3,5 $ · `41760431` à `06dd1eab` |
| 5 | Le moteur : note courte, retard par fût, cycles impairs, écho à deux côtés | **Opus 5.6** · `xhigh` | 12 $ | | 2 | fait le 1er janvier · 7,8 $ · `2c022a76`, `00adee9e`, `d1b258b7`, `555b15c3` |
| 6 | Les écrans de la 5, Rumble, une longueur au pas près | **Opus 5.6** · `high` | 12 $ | 5 | | fait le 1er janvier, en deux sessions · 15,1 $ · `970a80d9` à `b17dbf15` |
| 7 | Les motifs prêts : sept batteries, trois basses | Sonnet 5.6 · `high` | 4 $ | 6 | 9 | fait le 1er janvier · 3,3 $ · `fc4b8e23`, `adb277a5`, `c9abd005` |
| 8 | Le kick : ses couches à l'écran, accordé au morceau | **Opus 5.6** · `high` | 10 $ | 6 | | fait le 1er janvier · 11 $ · `30eb036f`, `86df7fa2`, `b3924b40`, `17bd151c` |
| 9 | La compression multibande | **Opus 5.6** · `xhigh` | 12 $ | | 7 ou 10 | à faire |
| 10 | Régler tous les bras d'un geste | **Opus 5.6** · `high` | 10 $ | | 9 | fait le 1er janvier · 5,8 $ · `be5b2d56`, `dbcb1c47`, `d3db2f14` |
| 11 | Les finitions du Mac | **Opus 5.6** · `high` | 12 $ | 2 | 12 | à faire |
| 12 | L'entrée son | **Fable 5.2** · `high` | 22 $ | | 11 | à faire |
| 13 | Reprendre huit mesures ; enregistrer, sur l'iPhone | **Opus 5.6** · `high` | 10 $ | 12 | | à faire |
| 14 | Enregistrer, sur le Mac | **Opus 5.6** · `high` | 10 $ | 2, 13 | | à faire |
| 15 | Un bras joue une machine | **Opus 5.6** · `xhigh` | 12 $ | | | à faire |
| 16 | Une machine dans les effets | **Opus 5.6** · `xhigh` | 12 $ | 12 | | à faire |
| 17 | La passe finale | **Opus 5.6** · `high` | 20 $ | la dernière | | à faire |

L'ordre est une proposition ; seule la colonne « Après » oblige. Pour enregistrer d'abord, par exemple : 12, puis 13.

## Comment lancer (l'utilisateur)

1. Dans Claude, une session neuve dans **le dossier de cette branche** (`.claude/worktrees/loving-swirles-489b9d`), sans nouveau worktree.
2. Choisir le modèle et l'effort du tableau **avant** d'écrire.
3. Coller, avec le bon numéro : `Fais la session 1 de PLAN-POSTS.md, puis arrête-toi.`
4. Elle finie, une session neuve pour la suivante. À la fin d'une étape, lui répondre « installe » pour l'avoir en main. **Jamais pendant qu'une autre session écrit dans ce dossier** : l'app prendrait son travail à moitié fait (c'est arrivé le 1er janvier).

**Deux à la fois, au plus**, et seulement une paire de la colonne « À côté de ». La seconde va dans un worktree neuf, qui part de `main` : `Fusionne d'abord la branche claude/loving-swirles-489b9d, puis fais la session 3 de PLAN-POSTS.md à côté de la 1, et arrête-toi.` **Sans cette fusion, elle lirait l'ancien plan de `main`, dont les numéros disent autre chose.** Celle qui vient après, dans le dossier du plan, commence par fusionner sa branche. Leurs essais à fenêtre, chacune son tour.

**Ne pas archiver la session d'où vient ce dossier** (« Takotakt, fonctionnalités à ajouter ») tant que le plan tourne : le dossier partirait avec elle.

**Avant de commencer, sans rien dépenser** : écouter ce qui est installé depuis le 1er janvier (les grains, CHOP, le son par scène, un sample d'une minute), et lancer le banc sur l'iPhone (appui long sur l'icône, « Bench », « Sound engine only », ligne « Grains » : moins de 80 %). Un défaut trouvé maintenant coûte moins cher qu'après dix sessions.

## Ce que je propose, sauf un mot de toi

1. **SPREAD se range dans PATTERN**, sur le Mac : la ligne des lettres est pleine.
2. **Tes dossiers de samples se lisent là où ils sont**, sur le Mac : rien n'y est copié, écrit ni effacé. Ce que tu enregistres va dans `Musique/TakoTakt/Samples`.
3. **La molette pour tous** déplace chaque bras depuis sa valeur à lui : les écarts restent.
4. **Une prise garde son niveau** : rien ne le corrige d'office.

## Les modèles et les efforts

Montés d'un cran le 1er janvier 2027, sur un mot de l'utilisateur : la qualité d'abord.

- **Opus 5.6, `high`** : tout ce qui se touche (6, 8, 10, 11, 13, 14), et la passe (17). Un geste mal choisi coûte plus à reprendre qu'à bien poser ; la passe d'avant, en Sonnet, s'était arrêtée à 19 échecs.
- **Opus 5.6, `xhigh`** : le moteur et le MIDI (5, 9, 15, 16). Un défaut du fil du son s'entend, et ne se voit pas toujours dans un essai. Les fiches du moteur du plan d'avant (S721, S730, S751) ont été faites ainsi.
- **Fable 5.2, `high`** : la 12 seulement, la plus risquée (deux horloges, le fil du son, deux systèmes). C'est le modèle le plus capable, et `high` est l'effort qu'Anthropic lui conseille. S'il n'est pas dans la liste de l'app : Opus 5.6, `xhigh`.
- **Sonnet 5.6, `high`** : la 4 et la 7, des listes et des motifs à recopier, que des essais comptent ; les 1 à 3, lancées ainsi.
- **Deux échecs au même endroit** : monter d'un cran, dans une session neuve. **Ne pas changer de modèle en route** : tout le contexte se repaie.
- **Pas `max`** : beaucoup plus de jetons, rarement mieux. **Pas Haiku** : jamais essayé ici.

**Pour dépenser moins** sans toucher au son ni aux gestes neufs : la 11 et la 17 en Sonnet 5.6, `high`. 16 $ de moins.

**« Prévu »** : au prix de l'API, hors taxes, d'après ce qu'ont coûté les sessions du même genre (S720 à S790, puis les 1 et 3 de ce plan). À jetons égaux, Opus coûte deux fois Sonnet, et Fable 1,6 fois Opus (mesuré sur la 1 et la 3). Par million de jetons, lus et écrits : Sonnet 2 et 10 $, Opus 4 et 20, Fable 8 et 40. Avec un abonnement, c'est la limite d'usage qui baisse d'autant.

## Les règles

1. **Lire cette partie et sa session**, rien d'autre du plan. Ouvrir les fichiers qu'elle nomme, aux lignes dites. `CLAUDE.md` et `mac/CLAUDE.md` se chargent seuls : ne pas les relire.
2. **N'essayer que ce qu'on a touché.** Deux fils (`FILS=2`, `-j2`, `--maxWorkers=2`) ; un seul essai à fenêtre à la fois, sous `caffeinate -dimu`. La suite entière est à la session 17.
3. **La sortie d'un essai va dans un fichier**, on en lit la fin. Plus de deux minutes : en arrière-plan.
4. **Contexte : pas de nouveau point au-delà de 400 000 jetons**, mais finir celui qu'on tient et ses vérifications (essais, captures), jusqu'à 550 000. Une session en tient déjà 125 000 en s'ouvrant, et `mac/CLAUDE.md`, 100 Ko, en ajoute environ 30 000 au premier fichier lu sous `mac/` : lire les gros fichiers par plages. Ensuite : committer, écrire sous la fiche ce qui reste, s'arrêter ; une session neuve reprend, et rouvrir coûte environ 2 $. Ne pas réveiller une session après une heure de pause : tout son contexte se repaie.
5. Pas de sous-agent, pas de recherche web.
6. **Un commit par point**, en français, sur la branche. Jamais de `push`, de fusion dans `main`, d'installation ni de publication sans un mot de l'utilisateur dans la session.
7. **À la fin** : sa ligne du tableau (fait, coût réel, commit) et, sous sa fiche, « Ce que laisse la session N », cinq lignes au plus, ce qui n'est pas vérifié compris (l'écoute, le toucher). Une session lancée à côté d'une autre ne touche pas au tableau : la suivante le fait en fusionnant.
8. **À une fois et demie le prix prévu**, s'arrêter et le dire.

Les numéros de ligne ont été relus le 1er janvier 2027 (18eb5f32) : un décalage de quelques lignes est normal, chercher alors le nom. La première session du dossier compile tout et installe les dépendances de l'app.

**Ce qui vaut partout**
- Un réglage neuf : dans le JSON de son module (`mac/contrats/reglages/`), au premier `n` libre, à la fin ; un choix neuf, à la fin de ses choix. Puis `make -C mac figer`. **Ni l'un ni l'autre ne change la version du `.atelier`** (`contrats/PROJET.md`, « Une version de plus »).
- Un message neuf : à partir du code 57230 (de 57200 à 57221, ils sont pris).
- Au repos, rien ne bouge : un morceau d'avant rend les mêmes octets. C'est l'essai de chaque point du moteur.
- Un réglage de plus décale les tirages des essais au hasard (`sortes.test.ts`, `kits-de-plus.test.ts`, `croiser.test.ts`) : regarder ce que le tirage a fait avant d'y toucher.
- `bureau-reste.test.ts` et `bras-sound.test.ts` réclament que chaque réglage soit à l'écran, ou dans `MANQUE` / `LAISSES` avec sa raison.
- L'écran parle anglais, en capitales ; ses mots sont dans `mac/app/src/interface/textes/`. Les dessins de la pieuvre restent ceux de l'utilisateur, tels quels. Jamais un volume ni un réglage caché au survol.

Les chemins sans racine partent de `mac/app/src/interface/` (`bras/` : l'iPhone ; `bureau/` : le Mac ; `etat/`, `pupitre/`, `textes/`), de `mac/app/src/` (`modele/`, `pont/`, `principal/`) ou de `mac/` (`moteur/`, `contrats/`, `iphone/`).

---

## Session 1 · Garder un pas, revenir en arrière, SPREAD, sur le Mac (Sonnet 5.6, `high`)

L'iPhone a les trois depuis S724, leurs lois sont sans écran : il ne manque au Mac que de quoi cliquer.

**1. KEEP, garder le son d'un pas.** Une seule note prise, qui porte des réglages à elle (le petit rond, `verrou`) : le mot KEEP dans la ligne de la sélection (`desNotes`, `bureau/compo/ligne.ts:113`), ou sous la grille s'il n'y tient pas. C'est `garderLeSon` (`bras/pas/ligne.ts`, vers 150) : `sonotheque.garderDe(entendu(projet, tranche, rang), tranche)`. Pour un kit, la frappe choisie. Le son arrive dans YOURS, sous un nom à lui.

**2. Le point de retour.** Le drapeau de l'iPhone (`drapeau`, `bras/cadre.ts:89`, à sortir de là pour servir aux deux) dans la barre, à gauche de « défaire » (`bureau/barre.ts:107`). Un clic le pose ; posé, un clic y ramène le morceau, en jouant ; le bouton droit le repose. Tout est déjà dans `etat/atelier.svelte.ts` : `point`, `retour`, `poserLePoint` (396), `revenirAuPoint` (400). Les deux gestes au menu Edit aussi (`bureau/commandes.ts`, `principal/menus.gabarit.ts`).

**3. SPREAD, l'euclidien.** Dans le panneau PATTERN (`bureau/panneaux/motif/panneau.ts`) : la ligne des lettres est pleine. HITS et OVER, deux cases ; ce qu'elles proposent s'entend et se voit en pointillé comme une idée, KEEP l'écrit, BACK le rend (`ligneDIdee`, `bureau/harmonie/idee.ts:37`, et `retoucher`, `idee.svelte.ts:53`). `bras/pas/etaler.ts` prend la mesure et le fût à l'écran de l'iPhone (`ici`) : les lui passer, et s'en servir aux deux. Sur un kit, le fût choisi.

**Vérifier** : `npx vitest run bras-pas bureau-grille bureau-harmonie bureau-socle --maxWorkers=2` ; un essai neuf, à la souris devant le vrai moteur : le son gardé et le pas d'origine rendent le même son, le retour ne fait pas sauter la lecture, chaque geste n'est qu'un « défaire ». `npm run verifier`, les captures regardées, `bureau/LISEZMOI.md` à jour.
**Fini quand** : les trois se font à la souris, sans rien déplacer de ce qui est à l'écran.

**Ce que laisse la session 1**
- KEEP : un clic sur une note à réglages amène la ligne de la sélection à la place des lettres (DONE les rend) ; d'un kit, ⇧ clic ou SELECT. L'annonce coupe le nom à neuf lettres, comme sur l'iPhone.
- SPREAD : la ligne dit SPREAD KEEP BACK, sans ANOTHER ; une boucle n'en a pas.
- Les lois communes sont dans `bras/drapeau.ts`, `bras/pas/garder.ts` et `etaler.ts` : l'app iPhone change de fichiers, pas de gestes (`bras-pas` à 0 échec).
- Pas vérifié : l'écoute, la main sur l'app ; ni `bureau-tour` ni la suite entière. Rien d'installé ni de poussé.
- Coût recompté d'après son journal : 4,0 $ (et non 5). Le contexte en fait 84 % : 1,4 $ à le relire, 1,9 à l'écrire dans le cache.

## Session 2 · Tes fichiers, CHOP et KEYS, sur le Mac (Sonnet 5.6, `high`)

**1. Le pont.** La page demande les sons à soi par `window.atelier.sons` (`pont/api.ts:509`), que le Mac n'a pas. L'écrire dans `principal/sons.ts`, sur le modèle de `pont-coque/sons.ts` ; ses canaux dans `CANAUX` (`pont/api.ts:564`), `pont/pont.ts`, `principal/canaux.ts`.
- **Des dossiers que l'utilisateur choisit**, un pour SAMPLES, un pour LOOPS et, s'il veut, un pour LAB (le `takotakt/sons` d'une carte), retenus dans `userData` comme `mini.json` (`principal/mini.ts:16`). Lus sur place, un niveau de sous-dossiers. **Rien n'y est jamais écrit, copié ni effacé** : `retirer` refuse, `importer` ouvre le choix du dossier.
- La page ne reçoit qu'un chemin relatif, écrit comme sur l'iPhone (`Samples/Kicks/…`, `Loops/…`) : `son.origine` le garde, et un morceau y reconnaît ses fichiers d'un appareil à l'autre. Jamais le vrai. Le programme principal refuse ce qu'il n'a pas listé (un lien qui sort du dossier, un fichier de plus de 32 Mo).
- Un `.son` se relit par `relireParLeMoteur` (`principal/ds.ts:129`), comme le fait déjà `principal/cuire.ts`. Pas d'OPEN LAB : il répond « refuse », et MAKE fait ses matières (S752).

**2. FILES dans la banque** (`bureau/banque/`, son `LISEZMOI.md`) : une famille de plus pour un bras, un rayon sous un fût pour un kit. **La loi de la banque, pas celle de l'iPhone** : un clic fait entendre, DONE, Entrée ou un double clic prennent, BACK rend. On y cherche en tapant. `bras/fichiers/fichiers.svelte.ts` ne tient à l'écran de l'iPhone que par `bras.feuille` et `bras.ouvrir` (214 et 253) : les recevoir de l'appelant.

**3. CHOP et KEYS**, les deux mots sous la liste, avec `facon` comme sur l'iPhone. Rien à recalculer : `bras/fichiers/decoupe.ts` et `touches.ts`.

**4. Recouper à la souris.** SPLIT, JOIN, EVEN, HITS, SHUFFLE dans SOUND, à côté de SLICE et CUT : `sePeut` et `faireLeGeste` (`bras/sound/decoupe.svelte.ts:111` et 118) font tout.

**5.** S'il reste du contexte : un fichier lâché depuis le Finder sur un bras de la colonne le prend en SAMPLE (un fût l'accepte déjà, `modes/zones/futs/samples.svelte.ts`).

**Vérifier** : `bras-fichiers`, `bras-decoupe`, `bureau-banque`, `bureau-sound`, sans puis avec fenêtre ; un essai neuf de `principal/sons.ts` (ce qu'il refuse, et le dossier au même octet après). Un dossier d'essai par une variable, comme `ATELIER_DOSSIER` (`principal/dossier.ts`).
**Fini quand** : un break d'un dossier se coupe, se joue, se recoupe, et le morceau s'ouvre sur l'iPhone au même octet.
**Puis l'installation**, sur un mot de l'utilisateur (`REPRENDRE.md`, « Installer »).

**Ce que laisse la session 2**
- Points 1 à 4 faits : FILES dans la banque (bras et fûts, sous-dossiers, la forme à droite), CHOP et KEYS, SPLIT JOIN EVEN HITS SHUFFLE dans SOUND › OSC 1. SPLIT est éteint à seize tranches, JOIN sur la première.
- Le point 5, un fichier lâché depuis le Finder sur un bras, est passé à la session 11.
- `bureau-fichiers` (un dossier fabriqué, 500 fichiers, le dossier au même octet après) ; le morceau relu et réécrit est au même octet et d'une version que l'iPhone lit : pas ouvert sur l'iPhone lui-même. Ces écrans ne sont pas dans `bureau-tour`.
- Pas vérifié : l'écoute, la main sur l'app, la vraie boîte de choix de dossier, un vrai dossier à lui. Rien d'installé, de poussé ni de fusionné.

---

## Session 3 · La DS : dix sortes d'accords et LINK (Sonnet 5.6, `high`)

**La place, d'abord.** La ROM de la DS doit garder 2 800 000 octets libres. Mesuré le 1er janvier 2027 : 2 801 968 aujourd'hui, **2 801 808 avec les dix accords**, à 0 décrochage. Il reste donc 1 808 octets pour les noms courts et LINK. Mesurer après chaque point : `make -C pieuvre MESURE=2`, puis `outils/mesurer.sh pieuvre/takotakt-pieuvre-mesure2.nds 40` (une minute), la ligne « Memoire ». LINK ne tient pas : garder les accords, livrer sans lui sur la DS, et le dire.

**1. Le cœur est écrit et essayé** : `git apply PLAN-POSTS-accords.patch` (`source/coeur/accords.c`, `accords.h`). Il ajoute au bout de `QUALITES` : m11, 13, 13sus, 7b9, 7#9, 7alt, maj7#11, mMaj9, 69, m69 ; et `accord_lier(avant, a)`, qui choisit renversement, octave et « + Basse » pour que les voix du haut bougent le moins possible. Il s'applique toujours (1er janvier 2027). Déjà vérifié : ITCM inchangée, `essais/essais` à 0 échec, les 21 sortes d'avant et les degrés inchangés, aucun accord reconnu autrement au clavier.
Pas de « / » dans un nom : la page s'en sert pour la basse (`C/E`), d'où « 69 ».

**2. Les noms courts**
- `pieuvre/source/ui/page_accords.h:37`, `COURTES` : ajouter, dans l'ordre, `"MI11", "13", "13SU", "7B9", "7#9", "7ALT", "MA#11", "-MA9", "69", "MI69"`. La case fait 24 pixels utiles : raccourcir ce qui déborde. `SUITE` (dans `dessiner_degre`) n'a rien à recevoir : un degré ne donne jamais ces sortes.
- `source/ds/ui.c:2330`, `qualite_courte` (iPad et 3DS) : raccourcir `maj7#11`, `mMaj9`, `13sus`.
- TYPE va tout seul jusqu'au bout (`champs.h:91` lit `NB_QUALITES`).

**3. LINK**
- `B_LIER` dans `source/ds/ui_ids.h:119`, à la fin de l'énumération.
- L'action, dans `pieuvre/source/ui/gestes.h:475` et `source/ds/ui.c:8156` (à côté de `B_APPRENDRE`, sous `du_chef("Accords")` comme ses voisins) : relier l'accord choisi à celui d'avant (le premier : au dernier), le faire entendre (`seq_ecouter_accord`), puis choisir le suivant. Appuyer plusieurs fois parcourt donc la suite.
- Le bouton : `page_accords.h:172-181`, à x = 150, y = 2, 24 × 22, le mot « LINK » en `MOT_7`. Le compte d'accords (« 8 CHORDS », x = 98) se serre à gauche, ou ne garde que le nombre. Même place dans `source/ds/ui.c:2440-2450`.
- Rien d'autre ne bouge sur la page : l'utilisateur tient à l'interface actuelle de la DS.
- `pieuvre/essais/commun_accords.h` compare le haut de la page (« accords-titre », « accords-ton-titre ») à la maquette, qui n'a pas ce bouton : ôter ses 24 pixels de la comparaison, sans toucher à la maquette ni aux seuils. Son commentaire dit « 21 sortes » : 31.

**4. L'essai**, dans `essais/essais.c` près de la ligne 2160 (qui parcourt déjà toutes les sortes) : `accord_lier` ne change ni fondamentale, ni sorte, ni durée ; la fondamentale reste dessous ; et cette suite, partie de Cm9 (« + Basse », octave 3) :

| Accord | renv | octave | notes |
|---|---|---|---|
| Fm9 | 2 | 2 | 53 60 63 65 67 68 |
| A#13 | 3 | 1 | 46 56 58 62 65 67 |
| D#maj9 | 2 | 2 | 51 58 62 63 65 67 |
| G#maj7#11 | 3 | 1 | 44 55 56 60 62 63 |
| Dm7b5 | 1 | 2 | 50 53 56 60 62 |
| G7b9 | 3 | 1 | 43 53 55 56 59 62 |

**Vérifier** : `make -C essais essais && (cd essais && ./essais)` (4 s) ; `make -C pieuvre` ; dans `pieuvre/essais` : `commun accords`, puis `interface`, `interface_32` et `duel`, un à la fois ; `make`, `make -C labo` (ils compilent le même cœur). Regarder la capture de la page.
**Documents** : la page Accords de `pieuvre/LISEZMOI.md` ; dans `LISEZMOI.md`, chercher « mMaj7 ».
**Fini quand** : tout à 0 échec, et `pieuvre/takotakt.nds` prête pour la carte. L'utilisateur la pose avec `pieuvre/outils/carte.sh`.

### Ce que laisse la session 3

- Les dix accords et LINK sont dans la ROM : 2 801 104 octets libres (1 104 de marge), 0 décrochage. Rien écouté, rien touché sur la DS.
- Le compte d'accords de la page n'est plus qu'un nombre (« 8 CHORDS » allait sous LINK) ; LINK va de x = 146 à 173. Sur l'iPad et la 3DS le bouton dit « Lier ».
- Noms longs : « M#11 » dans la grille ; « MA#11 », « -MA9 » et « -MA7 » dans la case TYPE de la DS.
- Une ROM ou une app d'avant lit une sorte neuve comme un accord « 5 » (la session 4 met à jour l'iPhone et le Mac).
- Vu en passant, pas touché : la vieille interface nomme mal les intervalles des grands accords (« b5 » pour #11), `INTERVALLES` de `source/ds/ui.c`.

## Session 4 · Les mêmes accords sur iPhone et Mac (Sonnet 5.6, `high`)

**1. Le registre** : `mac/contrats/reglages/morceau.json:30`, les dix noms à la fin de `accord.qualite`, **dans l'ordre du cœur**. `make -C mac figer`. Le moteur n'a rien à apprendre : il compile `accords.c`.

**2. Les copies de la liste** (toutes, sinon un accord est muet ou absent)

| Fichier (sous `mac/app/src/interface/`) | Quoi |
|---|---|
| `etat/accords.ts:11`, `INTERVALLES` | dix lignes de plus, celles de `QUALITES` |
| `bras/chords/loi.ts:49`, `COULEURS` | 7TH : `7b9`, `7#9`, `7alt` ; 9TH : `mMaj9`, `69`, `m69`, `m11`, `13`, `maj7#11` ; SUS : `13sus` |
| `modes/tiroirs/accords/palette/harmonie.ts:33-62` | `PAR_NOTES`, `HORS_GAMME`, et une quatrième rangée à `TOUTES_LES_QUALITES`. Pas `EMPILEES` |
| `pupitre/pages.ts:447`, `QUALITES` | le dessin de la flûte n'en sait que douze : `11, 11, 8, 2, 2, 2, 3, 11, 9, 9` |
| `bureau/panneaux/accord/panneau.ts:57-59` et `parmiTous` | 31 sortes dans la même hauteur : huit par rangée, rangées de 20 au lieu de 25 |
| `etabli/ecrans/arc.ts:123` | le plus long nom est maintenant `F#maj7#11` |

**3. LINK** : `bras/chords/lier.ts`, la loi d'`accord_lier` avec `notesDe` (`etat/accords.ts:43`), sans écran. Attention : `accord.octave` vaut 0 dans l'app là où la DS dit 3. L'essai reprend le tableau de la session 3. Le bouton : `lesActes` de `bras/pages/chords/page.ts:213` (iPhone) et de `bureau/panneaux/accord/panneau.ts` (Mac). Même geste que sur la DS, une seule annulation. Le mot dans `textes/bras-chords.ts` et `textes/bureau-harmonie.ts`.

**4. Les essais qui comptent « vingt et une »** : `bras-grille.test.ts:223`, `noms-accords.json` (écrit par le cœur : le refaire comme le dit `accords.test.ts`), `composer.test.ts:475`, `grille-retouches.test.ts:72`, `oreille-tirages.test.ts:66`, tous dans `essais/unitaires/` ; et `essais/app/bureau-harmonie.test.ts:96`, à fenêtre, qui les écoute une à une.

**Vérifier**, depuis `mac/` : `FILS=2 make moteur app`, puis dans `app/` : `npx vitest run accords bras-grille bras-socle composer grille-retouches grille-accords oreille bureau-harmonie --maxWorkers=2` ; `npm run verifier` ; les deux captures regardées ; un morceau aller et retour avec la DS (`vers-ds-moteur`).
**Fini quand** : un morceau avec les 31 sortes passe de la DS au Mac et en revient, les mêmes notes.

### Ce que laisse la session 4

- Les 31 sortes et LINK sont sur l'iPhone et le Mac, pas installés. Une copie de la liste n'était pas dans la fiche : `modele/oreille/gamme.ts`.
- LINK : 40 000 paires comparées au C, sans écart. En lecture il n'est pas joué à part. Rien écouté, rien touché au doigt.
- Une app pas mise à jour ne connaît pas les dix sortes neuves (le `.atelier` n'a pas changé de version).
- La suite entière n'a pas tourné (session 17).

## Session 5 · Le moteur (Opus 5.6, `xhigh`)

Aucun écran : la session 6 les fait. Quatre points indépendants, un commit chacun.

**1. Une note plus courte qu'un pas.** `pas.part`, « Gate », continu en %, 5 à 100, 100 par défaut (`pas.json`, module `pas`). C'est la part de son dernier pas que tient la note : 1 pas à 40 % dure 0,4 ; 3 pas à 75 %, 2,75.
- `moteur/src/sequence/morceau.h:113` (`Pas`), `morceau.cpp:180` (`regler`).
- `sequenceur.cpp:699-700` : `p.duree * d` devient `(p.duree - 1 + p.part / 100) * d`. À 100, le même nombre exactement.
- Une note qui glisse vers la suivante tient jusqu'à elle, quelle que soit sa part (`pas_fin`, 722-729 et 1051 : inchangés). Un roulement : la part vaut pour son dernier coup.
- `app/src/modele/versDs.ts:280` : la DS n'en a pas, une perte de plus, dite comme `duree` (`textes/bureau-ds.ts`).

**2. Le retard d'un fût.** `fut_jeu.decalage`, « Late », ms, −50 à 50, 0 (`pas.json`, module `fut_jeu`, `n` 3). Rangé comme `fut_jeu.longueur` (`morceau.h:174` `boucles`, `morceau.cpp:126`). Ajouté dans `depart_du_pas` (`sequenceur.cpp:486`), la somme bornée à ±`DECALAGE_MS` : `prevoir` (494) compte sur cette borne. Perte vers la DS : `decalage`.

**3. Des cycles impairs.** « 16 bars », « 5/16 », « 7/16 » à la fin de `division`, dans **huit** JSON : `lfo.json` et `effets/` tremolo, filtre, flanger, hachoir, vibrato, chorus, phaser. Pas dans `pas.json`. En noires : `64, 1.25, 1.75`, au bout des trois `CYCLES` : `voix/lfo/lfo.cpp:33`, `effets/mouvement/horloge.h:17`, `effets/couleur/filtre.cpp:41`. Et `app/src/interface/pupitre/effets.ts:19`, et les voisins de `lfo.division` dans `modele/varier.ts:122`. Un cycle de 5/16 ne retombe pas sur la mesure : vérifier qu'un départ « Bar » repart bien à la mesure et que « Free » dérive.

**4. L'écho à deux côtés.** `effets/echo.json` : `droite` (`n` 10), « Right », choix `Same, x1/4, x1/3, x1/2, x2/3, x3/4, x4/3, x3/2, x2`, le temps du côté droit par rapport au gauche (6 pas et ×1/4 : 6 contre 1,5, celui d'un post) ; `ecart` (`n` 11), « Offset », −5 à 5 %, 0, sur le côté droit seul. `effets/espace/echo.cpp` : un `Glisseur` par côté ; le droit vise `temps × rapport × (1 + écart)`, borné à 4 s. La queue (`queues.h`) prend le plus long. À `Same` et 0 : au bit près comme avant, `croise` compris. `façade` inchangée. Ajouter « echo » à ce que la DS perd si l'un des deux n'est pas neutre (`versDs.ts:620`).

**Vérifier** : `FILS=2 make -C mac moteur`, puis `mac/build/moteur/atelier-essais sequence`, `atelier-essais espace`, `atelier-essais effets`, en arrière-plan si c'est long. Un essai neuf par point, sur le modèle de `moteur/essais/sequence/conditions.cpp` : l'instant de fin mesuré ; les frappes en retard à l'échantillon ; les cycles ; les deux temps de l'écho par une impulsion. Les vôtres une fois sous RealtimeSanitizer (`make -C mac moteur-temps-reel`). `demo.sds` rendu avant et après : les mêmes octets.
**Fini quand** : les quatre points sont dans le moteur, `make -C mac contrats` et `npm run verifier` passent, les réglages neufs notés dans `MANQUE` / `LAISSES` en attendant la session 6.

### Ce que laisse la session 5

- **À montrer** : `pas.part` « Gate », 5 à 100 %, 100 ; `fut_jeu.decalage` « Late », −50 à 50 ms, 0 ; `division` 16, 17, 18 : « 16 bars », « 5/16 », « 7/16 » ; `echo.droite` « Right », neuf choix ; `echo.ecart` « Offset », −5 à 5 %, une décimale. Le Mac montre déjà les deux de l'écho, sauf l'ancienne fenêtre (`effets-facade.test.ts`, `SANS_CASE`). Les deux premiers sont dans `MANQUE` (`bureau-reste.test.ts`) : les en sortir ; `AILLEURS` y écarte `pas.part` exprès.
- **Décidé en route** : sous 100 %, la note se compte de son vrai départ, sans s'arrondir à l'impulsion. D'un roulement dans un seul pas, la part est celle du dernier coup. Un côté droit de plus de 4 s se divise par deux, comme le gauche. VARY sort d'un cycle impair, n'y mène jamais. REC écrit une frappe moins le retard de son fût (`bras/rec/lois.ts`).
- **Pertes vers la DS** : `part` (« NO SHORT GATES », sauf si le compte tombe juste à la noire ou à la croche), `decalage` pour un fût, `echo` pour le morceau (« ONE ECHO TIME FOR BOTH SIDES »).
- **Mesuré** : huit morceaux, dont la démo et un témoin fait pour (kit, LFO et effets calés, quatre échos), rendent les mêmes octets après chaque point. À écouter : `mac/build/ecoute/s5-*.wav`, avant et après ; personne ne les a écoutés.
- **Pas vérifié** : l'écoute, les deux apps à l'écran, l'iPhone (`moteur-ios` pas recompilé), les essais à fenêtre. (Le rouge d'`etabli-chords` laissé par la session 4 est corrigé depuis.)

## Session 6 · Les écrans (Opus 5.6, `high`)

**1. LENGTH descend sous un pas**, sans case de plus. `modele/tenue.ts` : tenue = `duree − 1 + part / 100` ; en écrivant, `duree` est l'entier au-dessus. Crans : 0.1 à 0.9 par dixième, puis 1, 2, 3… Une valeur entre deux (2,75) se montre telle quelle et reste tant qu'on ne tourne pas.
- iPhone : `bras/pas/panneau.ts:99`. Mac : `bureau/compo/reglages.ts:79` et `allonger` (`bureau/compo/loi.ts:284`) ; sur plusieurs notes choisies, chacune depuis la sienne.
- Le trait de la note se raccourcit : `bras/grille/loi.ts:147`, `bras/pas/pas.ts:92`, `bureau/compo/loi.ts:171`.

**2. Un fût, à lui.** iPhone : le groupe DRUM (`fut`) prend une seconde page, LOOPS (`fut_jeu.longueur`), LATE (`fut_jeu.decalage`), CHOKE (`fut.groupe`). `bras/sound/groupes.ts` : `pages: 2` dans `D_UN_KIT`, 3 dans `D_UN_FUT_A_SOI`, et **la page des coupes d'un fichier passe de 1 à 2** : dans `casesDe` et dans `surUnRuban`. Mac : `fut_jeu.decalage` dans `duFut` (`bureau/sound/etapes.ts:169`) et dans l'expression `sien` juste au-dessus.

**3. Rumble entier.** Mac : `duKit` (`etapes.ts:148`), `coupure`, `duree`, `creux` après `quantite`. iPhone, où il n'y a rien : une seconde page au groupe ALL (`tout`), les quatre.

**4. Une longueur au pas près sur le Mac.** `bureau/compo/ligne.ts:82` ne propose que des mesures. Tirer sur ces chiffres règle `motif.longueur` pas à pas (1 à 128), et le nombre exact se lit quand il n'est pas une mesure entière. L'iPhone le fait déjà (`bras/pas/ligne.ts:220`). La grille éteint les pas au-delà.

**5. RATE d'un LFO a toutes ses divisions.** `bras/sound/mouvement.ts:217` n'en offre que neuf (les droites) : triolets, pointées, 5/16, 7/16 et 16 bars sont hors d'atteinte sur les deux apps. Les offrir toutes, rangées de la plus lente à la plus rapide, le rang écrit restant celui du registre. L'établi (`lfo.ts:27`) garde ses neuf.

**6.** L'écho : le Mac montre `droite` et `ecart` tout seul (`bureau/sound/effets.ts:76`). L'iPhone n'a que quatre molettes par effet : il les joue sans les régler. Le dire dans `bureau/RESTE.md`.

**Vérifier** : `npx vitest run bras-pas bras-sound bras-sound-fut bras-grille bureau-reste bureau-sound bureau-grille --maxWorkers=2` ; puis les essais à fenêtre du même nom dans `essais/app/`, un fichier à la fois ; `npm run verifier` ; les captures. `bureau/RESTE.md`, `bras/sound/LISEZMOI.md` à jour.
**Fini quand** : 7 pas contre 11 se règlent sur les deux apps, pour une piste et pour un fût.

### Ce que laisse la session 6

- **Fait**, les six points, sur les deux apps : LENGTH sous un pas (`modele/tenue.ts`) ; LOOPS, LATE, CHOKE et les quatre de RUMBLE (`bras/sound/kit.ts`) ; RATE et ses dix-neuf divisions (`DIVISIONS` de `bras/sound/mouvement.ts`). Au Mac, tirer sur 1, 2, 4, 8 règle la longueur au pas près (`longueur` d'`actes.ts`), qui se lit sous eux. `RESTE.md` à jour, l'écho compris. Sept contre onze se règlent partout, pour une piste et pour un fût.
- **Vu aux captures et corrigé** : « 2.75 » et « 1/8 T » touchaient leur cadre (`nombreDansSaCase`) ; le dessin des oiseaux écrivait « 2.8586 », et sa molette LENGTH commençait à 1 (une ligne de RETOUCHES, `outils/pupitre.mjs`, le dessin inchangé).
- **Passé, 0 échec** : `vitest related` sur les fichiers changés (2 177 essais), les quatre qui lisent les sources, `npm run verifier` ; avec fenêtre, `bras-pas`, `bras-sound`, `bras-grille`, `bras-tailles`, `bureau-reste`, `bureau-sound`, `bureau-grille`, `bureau-regler`, `bureau-tour`, `bureau-banque`, `bureau-fichiers`. Le filet de KITS, coupé dans la banque des kits et dans FILES depuis la session 2, est corrigé ; le tour passe maintenant par les deux.
- **À savoir** : tirer ne change que la longueur, alors que cliquer 2, 4 ou 8 redit la phrase dans une mesure vide ; l'iPhone fait de même. Le bateau ne dessine que neuf vitesses : les autres prennent la plus proche, sous leur nom. Les pas au-delà s'éteignent, sans trait de fin.
- **Pas vérifié** : l'écoute, le toucher sur un vrai iPhone.

## Session 7 · Les motifs prêts (Sonnet 5.6, `high`)

Les données sont prêtes et contrôlées : `PLAN-POSTS-motifs.json`, sept batteries et trois basses relevées sur les posts. **Ne rien y composer** ; seules les forces sont de nous.

**1.** `modele/motifs.ts` : le JSON recopié en TypeScript, et `poserLeMotif(projet, tranche, variation, rang): Operation`. Il remplit une variation (16 pas) et vide ce qu'elle avait. `ecart` × un pas → `decalage` en ms **au tempo du morceau**, borné à ±125. `quand` → `condition`. Les fûts sont dans l'ordre du registre : kick, snare, hat, open, clap, tom, perc, ride. Le tempo du motif se montre, il ne s'écrit pas.
**2.** Les basses, pour un bras qui joue ses propres notes (`Partition(…).hauteur === 'note'`) : `demi_tons` depuis la tonique, à l'octave de la phrase, sinon une octave grave ; `duree: 0.4` par `modele/tenue.ts` ; `glisse`. Sur un autre bras, elles ne sont pas proposées.
**3. L'écran, par IDEA**, sans feuille de plus. Sur un kit ou un tel bras, la barre d'une idée montre son nom entre deux flèches : `‹ ROLLING TECHNO ›`, KEEP, BACK. Avant le premier et après le dernier : l'idée tirée au sort d'aujourd'hui (« IDEA »). iPhone : `bras/idee.ts` et `laProposition` (`bras/pas/ligne.ts:262`). Mac : `bureau/harmonie/idee.svelte.ts` et `ligneDIdee` (`idee.ts`). Rien n'est écrit avant KEEP : passer par `enAttente.entendre`, comme IDEA.

Les suites d'accords du fichier ne vont pas dans le dépôt, qui est public : ce sont les morceaux de leurs auteurs. L'utilisateur les écrit chez lui, avec TYPE et LINK.

**Vérifier** : un essai pose chaque motif et relit le JSON, au tempo 94 puis 174 ; `bras-pas`, `bras-grille`, `bureau-harmonie`, `bureau-grille`, sans puis avec fenêtre.
**Fini quand** : les dix s'entendent et se gardent sur les deux apps, d'un seul « défaire ».

### Ce que laisse la session 7

- **Fait** : les dix motifs (`modele/motifs.ts`), posés tels quels ; sur l'iPhone et le Mac, IDEA donne ‹ nom › avec son tempo, KEEP, BACK (toucher « IDEA » en tire une autre). Les suites d'accords ne sont pas dans le dépôt.
- **À savoir** : une basse prend l'octave des notes de la piste (sur la mélodie de la démo, B5). Un motif ne change ni le tempo, ni STEP, ni la longueur : une piste ou un fût plus court n'en joue qu'un bout.
- **Passé, 0 échec** : `vitest related` (2 181), les quatre qui lisent les sources, `verifier` ; avec fenêtre, `bras-grille`, `bras-pas`, `bureau-harmonie`, `bureau-grille`, `bureau-garder`.
- **Corrigé à la relecture** : les glissés d'ACID partaient un pas trop tôt. Le post vient d'une imitation de TB-303, où la note marquée tient jusqu'à la suivante et glisse vers elle ; notre moteur glisse vers la note marquée. Les données n'ont pas bougé, `poserLaBasse` traduit.
- **Pas vérifié** : l'écoute, le toucher sur un vrai iPhone.

## Session 8 · Le kick (Opus 5.6, `high`)

**1. Ses couches à l'écran.** Corps, claque, bruit, couleur : une cinquantaine de réglages que le moteur a et que les deux apps neuves ne montrent presque pas (`bureau/RESTE.md`, « Les couches d'un fût »). Quatre pages de plus au fût : BODY, SNAP, NOISE, COLOR.
- iPhone : `bras/sound/groupes.ts`, après la page LOOPS / LATE, huit cases chacune. BODY : `accord, chute, vitesse, declin, courbe, fm, onde, niveau`. SNAP : `sorte, hauteur, duree, durete, retard, coupe_bas, velocite, niveau`. NOISE : `sorte, filtre, coupure, reso, declin, attaque, eclats, niveau`. COLOR : `genre, saturation, ecrase, graves, aigus, velocite`.
- Mac : `pagesDe` et `groupeDe` (`bureau/sound/etapes.ts:73` et `case 'fut'`) ; toutes leurs cases, les huit d'abord.
- **Un son de la DS joué tel quel n'a pas de couches** : avant le premier geste, `passerEnCouches` (`ecrans/batterie/fut.ts:88`), et pour la couleur `donnerLaCouleur` (105), dans la même annulation. `bras/sound/kit.ts:56` est le modèle, son retour (`rendre`) compris.
- Le dessin : celui du fût (`pageDUnFut(tranche, fut, -1)`). Aucun dessin neuf : l'utilisateur veut les siens tels quels.

**2. TUNE TO KEY.** Un mot sur la page BODY : `fut_corps.accord` va à la tonique du morceau, à l'octave entre 32 et 65 Hz ; `fut_huit.accord` revient à 0 ; si la claque s'entend, `fut_claque.hauteur` va à la note de la gamme la plus proche. À côté des hertz, la lettre de la note (« 43.7 F »), sans octave. Éteint pour un fût qui joue un fichier : on ne sait pas sa note.

**Vérifier** : `bras-sound`, `bras-sound-fut`, `bureau-sound`, `bureau-reste` (`fut_(corps|claque|bruit|couleur)` sort de `MANQUE`), `futs-modele` ; un essai devant le moteur : après TUNE TO KEY en fa, la hauteur mesurée du kick est à moins de dix centièmes de demi-ton de 43,65 Hz.
**Fini quand** : on part d'un kick de la DS, on le règle couche par couche, et « défaire » le rend tel quel.

**3. RUMBLE a le dessin d'un autre.** Quand on règle ses quatre, le grand dessin reste celui du kick (TUNE, TONE, DRIVE, NOISE). Lui donner un des dessins qui existent déjà, avec ses quatre mots ; s'il n'y en a pas qui convienne, le dire, sans en inventer.

La queue séparée du post (un sub qui entre à 60 ms) demande un étage de plus dans `coup.cpp` : après ce plan.

### Ce que laisse la session 8

- **Fait**, les trois points, sur les deux apps : BODY, SNAP, NOISE, COLOR (`bras/sound/couches.ts`), TUNE TO KEY et la note à côté des hertz ; RUMBLE a le dessin de la réverbe (la nef), avec ses quatre mots. Au Mac, HIT a des pages ; un fichier y a la sienne, FILE, sinon il faisait un quatrième rang.
- **Décidé en route** : 32 à 65 Hz ne vaut que pour un kick ; un autre fût va à l'octave la plus proche, sinon une caisse claire tombait de deux octaves. Un réglage qui ne changerait rien est éteint. TUNE TO KEY est sous les cases sur l'iPhone, au bout du dernier rang sur le Mac. DUCK ne se voit qu'à son nombre : la nef n'a rien qui se creuse.
- **Mesuré devant le moteur** : cinq kicks de la DS en fa, de 43,62 à 43,73 Hz, à moins de quatre centièmes de demi-ton de 43,65 ; les 43 réglages des couches changent le son rendu. À écouter : `mac/build/ecoute/s8-kick-*-avant.wav` et `-en-fa.wav`.
- **Passé, 0 échec** : `vitest related` sur les fichiers changés (361 essais), ceux de la fiche, les quatre qui lisent les sources, `npm run verifier` ; avec fenêtre, `bras-sound`, `bras-tailles`, `bras-fichiers`, `bureau-sound`, `bureau-reste`, `bureau-tour`, `bureau-fichiers`. Les essais d'avant qui cherchaient les coupes d'un fichier les cherchent à leur nouvelle page.
- **À savoir, pas vérifié** : en couches, un kick de la DS est refait, pas rejoué : son timbre change un peu. Sur l'iPhone, six touchers font le tour des pages d'un fût. Ni l'écoute, ni le toucher sur un vrai iPhone.

## Session 9 · La compression multibande (Opus 5.6, `xhigh`)

Un vingt-sixième effet, `multibande`, « Multi », famille `Dynamics`, code 90 (libre). Quatre posts s'en servent (OTT, Multiband Dynamics).

**1. Le contrat**, `contrats/reglages/effets/multibande.json`. Les huit premiers font sa façade : `quantite` Depth 0–100 % (50) ; `graves`, `medium`, `aigus` ±12 dB (0) ; `temps` Time 25–400 %, exp (100) ; `coupe1` 60–400 Hz (120) ; `coupe2` 1000–6000 Hz (2500) ; `melange`. Puis `montee` Upward 0–100 % (100) et `sortie` ±24 dB.

**2. Le son**, `moteur/src/effets/dynamique/multibande.cpp`, sur le modèle de `compresseur.cpp` ; un `Niveau` (`niveau.h`) par bande.
- Trois bandes qui se complètent : les graves par un passe-bas, les aigus par ce qui reste après l'autre, le milieu par différence. **Leur somme est le son d'entrée, exactement** : pas de creux quand MIX mélange, et Depth à 0 avec les gains à 0 ne change rien.
- Chaque bande est baissée au-dessus d'un seuil et remontée au-dessous d'un autre (`montee`), jamais de plus de 24 dB, et jamais sous −60 dB : un silence reste un silence. Départ, lu sur un post : milieu −29 / −24 dB, 1:6,5, 13 ms et 430 ms ; graves −26 / −24 dB, 1:5,7. `temps` multiplie les durées, `quantite` dose le tout.
- Aucun retard, aucune allocation, `vider()`, `reduction_db()` pour l'écran.

**3. Où un effet se déclare** : `pupitre/effets.ts` (`EFFETS_DESSINES` : l'écran `arbres` de l'égaliseur, ses mots devenant LOW, MID, HIGH, DEPTH par des `noms` dans son état, comme `prise` ; pas de dessin neuf), `pupitre/pages.ts` (`LAMPIONS`, 9), `textes/bras-sound.ts` (`EFFETS_COURTS`), `etabli/pieces/chaine/loi.ts` (`RANGES`, `DOSES`), `bureau/sound/effets.ts` (`FAMILLES`, comp), `modes/…/effets/dessins.ts` et `MiniEffet.svelte`, `modele/varier.ts`, `modele/macros.ts` (`DOSES`), `modele/varier.niveau.ts`, `moteur/src/embarque/morceaux.cpp` si le banc les veut tous.
**4. Ceux qui comptent 25** : `contrats.test.ts:76`, `bras-sound.test.ts:569`, `grille-sculpter-mouvement.test.ts:82`, `effets-facade.test.ts`.

**Vérifier** : `moteur/essais/effets/dynamique/multibande.cpp` : la somme des bandes contre l'entrée (visée −120 dB) ; un son faible remonte, un fort baisse, bande par bande ; le silence reste muet ; 44,1, 48 et 96 kHz ; toutes tailles de lots ; son coût au banc (visée : sous 0,5 % d'un cœur). Une fois sous RealtimeSanitizer. Un WAV dans `build/ecoute/`.
**Fini quand** : on le pose sur les deux apps, et l'utilisateur a de quoi l'écouter avant et après.
**Puis l'installation**, la ROM de la session 3 comprise, sur un mot de l'utilisateur.

## Session 10 · Régler tous les bras d'un geste (Opus 5.6, `high`)

Le « Control All » de la Digitakt II : on tourne un bouton, toutes les pistes suivent. Nos 294 sons portent les mêmes huit molettes, dans le même ordre (`modele/huit.ts`) : c'est elles qu'on tourne.

**1. Où.** Un cinquième mot à côté de FILTER, ECHO, CRUSH, SPACE : KNOBS. Il remplace le pavé par les huit molettes ; les bras visés sont ceux de la rangée du dessous (`surface.vises` ; aucun : tous). iPhone : `bras/pages/touch/page.ts` (cinq mots au lieu de quatre, aucune cible sous 44 points). Mac : `effets` et `pave` (`bureau/live/jouer.ts:42` et 50).
**2. Quoi.** `macro.valeur`, rangs 0 à 7. DRIVE, NOISE, DECAY, WIDTH et SPACE ont le même rang sur un instrument et sur un kit. CUTOFF mène TONE sur un kit ; RESO et VIBRATO ne touchent pas aux kits.
**3. Comment.** Chaque bras part **de sa valeur à lui**. Au bout de la course, les écarts ne s'écrasent pas : revenir en arrière du même geste les retrouve (compter depuis les valeurs du début du geste). On l'entend tant qu'on tient ; lâché, cela s'écrit d'un seul « défaire » (`bras/sousledoigt.svelte.ts` ; au Mac, `g.numero`). BACK rend ce que tous avaient en ouvrant KNOBS.
**4. Les cas.** Un bras du côté DS ne se vise pas (`seVise`). Un son sans ses macros les reçoit d'abord (`poserLesMacros`, `modele/macros.ts:624`), dans la même annulation. Un bras dont la scène en cours retient cette molette : c'est la scène qu'on change (`ecrireEnScene`, `bras/scenes/son.svelte.ts:78`), sinon rien ne s'entendrait.

**Vérifier** : `bras-live`, `bureau-live`, `bureau-live-tenus`, sans puis avec fenêtre ; un essai neuf : huit bras, un tour jusqu'au bout et retour, les huit écarts intacts, un « défaire » rend tout.
**Fini quand** : on étouffe tout le morceau d'un geste et on le rend d'un autre, sur les deux apps.

### Ce que laisse la session 10

- **Fait** : KNOBS sur les deux apps ; `bras/live/knobs.ts` (la loi), `knobs.svelte.ts` (les doigts), `molettes.ts` (les huit cases, communes). Au Mac en plus, la molette de la souris, et le double clic qui en rend une à tous. Le moteur n'a pas bougé.
- **Décidé en route** : une molette dit de combien elle a bougé (−54), un trait par bras sur sa jauge dit où il en est. Les écarts tiennent d'un geste à l'autre, pas seulement dans le même : sans cela, étouffer puis rendre aurait mis tous les bras à égalité. Un « défaire » les oublie. Une molette réassignée (un autre nom) ne suit pas.
- **Mesuré** sur la démo à huit bras : CUTOFF à fond vers le bas, 4,6 dB de moins en tout (le grave du kick reste : TONE ne le coupe pas), et 0,4 dB d'écart une fois rendu. L'essai de `bras-live` au hasard écrit désormais au morceau par KNOBS : il vérifie que seules des molettes y sont écrites, puis défait tout.
- **Reste** : deux doigts à la fois, dont l'un pose ses macros à un bras qui n'en a pas, peuvent laisser un « défaire » de trop.
- **Pas vérifié** : le toucher sur un vrai iPhone, l'écoute, un bras à plug-in, REC pendant qu'on tourne. Captures : `mac/build/bras-photos/knobs-*.png`, `mac/build/bureau-photos/live-knobs-*.png`.

## Session 11 · Les finitions du Mac (Opus 5.6, `high`)

Ce que `bureau/RESTE.md` marque « je le ferais », du plus utile au moins utile. Un commit chacun ; s'arrêter où l'on veut. Sa ligne quitte le tableau de `RESTE.md` avec chaque point fait.

1. **Taper une valeur** : Entrée sur le réglage encadré ouvre un champ (`bureau.nommer`, `bureau/etat.svelte.ts:117`), avec son unité et ses bornes du registre ; Échap n'écrit rien. Les deux clics gardent leur sens.
2. **Les effets de l'écho, de la réverbe et de ALL** : en ajouter un, ouvrir ses réglages. MIX ne sait que les allumer et les doser (`bureau/mix/chaine.ts`) ; SOUND sait montrer une chaîne (`bureau/sound/effets.ts`).
3. **CAPTURE** : reprendre ce qu'on vient de jouer sans avoir allumé REC. La loi est dans `etat/capture.ts`, l'établi s'en sert (`etabli/sections/compose/notes/phrase.ts`). Un mot à côté de REC, seulement quand il y a quelque chose à reprendre.
4. **L'énergie d'une scène et un fill tenu, en LIVE** : `scene.energie`, `live.energie` et `live.relancer` (`etat/live.svelte.ts:243` et 258). Une ligne sous les scènes, quand il y a un kit.
5. **Tout rendre** d'un clic quand des bras sont coupés : le bouton droit sur un M.
6. **Choisir le sample d'un fût** autrement qu'en le glissant : la session 2 l'a fait ; vérifier, ôter la ligne.
7. **Un fichier lâché depuis le Finder sur un bras** de la colonne : il le prend en SAMPLE. Un fût l'accepte déjà (`modes/zones/futs/samples.svelte.ts`).
8. **La flèche du nom** dépasse de son cadre quand le nom est long (« ROUND · BRIGHT · 80 », panneau d'un fût : `bureau/panneaux/son/panneau.ts:71`).
9. **« MAJ7#11 »** s'écrit trop petit dans la liste des 31 accords (`bureau/panneaux/accord/panneau.ts`) : « MA#11 », comme sur la DS et sur l'arc de l'établi.
10. **Où finit une piste plus courte que la mesure** : à 7 pas, les notes d'après restent dessinées comme les autres (`mac/build/bureau-photos/longueur-7.png`). Un trait de fin dans la grille, et elles s'éteignent ; de même dans STEPS sur l'iPhone.
11. **« HAT DUCK »** : quand on règle RUMBLE, le ruban sous le dessin nomme le fût choisi, alors que le réglage vaut pour tout le kit.
12. **KNOBS, à deux doigts** : si l'un des bras visés n'a pas encore ses molettes, il peut rester un « défaire » de trop (`bras/live/knobs.svelte.ts`).

**Vérifier** : `bureau-reste`, puis l'essai du lieu touché (`bureau-regler`, `bureau-mix`, `bureau-rec`, `bureau-live`), sans puis avec fenêtre.
**Fini quand** : `RESTE.md` ne dit plus que ce que l'utilisateur a choisi de laisser.
**Puis l'installation**, sur un mot de l'utilisateur.

## Session 12 · L'entrée son (S740) (Fable 5.2, `high`)

Aucun écran : la 13 et la 14 les font. Le moteur apprend à écouter.

**1. L'iPhone : pas par l'unité qui sort le son**, contrairement à ce que disait `mac/PLAN-PAS-ET-PRISES.md`. Sur un vrai iPhone, un moteur qui a ouvert l'entrée ne repart plus une fois revenu à « jouer » seul, l'app restait muette, et le simulateur ne le montre pas (`CLAUDE.md`, « Les deux jeux de l'app iPhone »). Un moteur à part pour le micro, fait à l'ouverture, jeté à la fermeture : le modèle est `iphone/Atelier/Lab/LabSon.swift` (139 à 175). La phrase de permission est déjà dans `Info.plist`.
**2. Le Mac** : un second rappel, sur l'entrée choisie ; celui de la sortie continue de dire qu'il n'en veut pas (`sans_entrees`, `moteur/src/materiel/sortie_coreaudio.cpp:101`). `NSMicrophoneUsageDescription` dans `app/electron-builder.cjs` (`extendInfo`) et `com.apple.security.device.audio-input` dans `app/ressources/droits.plist`. La permission se juge dans l'app installée, pas par `make lancer` ; signée « ad hoc », elle redemandera sans doute le micro à chaque version.
**3. Deux horloges.** L'entrée et la sortie ne comptent pas ensemble : la place d'une prise se calcule par l'heure de la machine de chaque tampon, moins les deux retards. Une prise de quatre mesures tombe sur la grille.
**4. Le départ** : au doigt, au premier son, ou à la mesure ; 1, 2, 4 ou 8 mesures, une minute au plus. Le niveau d'entrée part vers l'écran ; **rien ne normalise la prise d'office**, c'est un des premiers reproches faits à la Digitakt II.
**5. Le fil du son** n'attend personne et ne prend pas de mémoire : il écrit dans un anneau, un autre fil le vide, comme `moteur/src/live/filet.h`. Messages à partir de 57230.

**Ouvrir** : `moteur/src/materiel/` (`session.h`, `sortie.h`, `sortie_coreaudio.cpp`, `sortie_ios.mm`, `sortie_muette.cpp`), `moteur/src/live/filet.*`, `contrats/messages.json`, `LabSon.swift`.
**Vérifier** : une fausse entrée qui rend la sortie, retards connus : la prise revient à moins de 2 ms de sa place, à 44,1, 48 et 96 kHz ; les horloges qui dérivent ; RealtimeSanitizer ; une app qui n'enregistre pas rend les octets d'avant.
**Fini quand** : sur le Mac, ce que joue l'app, repris par l'entrée, revient à moins de 2 ms de sa place.
**À l'utilisateur, sur l'iPhone** : avec et sans casque Bluetooth. iOS peut changer la qualité ou la sortie dès que le micro s'ouvre.

## Session 13 · Reprendre huit mesures, et enregistrer sur l'iPhone (S741, S742) (Opus 5.6, `high`)

**1. CATCH va jusqu'à huit mesures** : 1, 2, 4 ou 8 (`MESURES_MAX`, `SECONDES`, `moteur/src/live/filet.h:52`), toujours en huit tranches : huit mesures font une tranche par mesure et un motif de 128 pas. L'anneau passe de 18 à 54 s, 21 Mo à 48 kHz : le mesurer au banc, et rester à quatre mesures sur l'iPhone s'il pèse trop. CATCH peut aussi ne prendre **qu'un bras**, après ses effets.
**2. REC SAMPLE**, dans FILES (`bras/feuilles/fichiers/`) : le niveau, d'où ça vient (MIC, ALL, un bras), combien de mesures. La prise arrive sur le ruban, on la taille, puis SAMPLE, DRUM, LOOP ou CHOP. Elle se range dans `Samples/`, donc aussi dans Fichiers : un appel de plus à `window.atelier.sons` (`pont/api.ts:509`, `pont-coque/sons.ts`).
**3.** Ce qu'on pose passe par `serrerLeFut` ou `serrerLeSon` avant l'opération, comme FILES (`faconner`, puis `preparer`).

**Vérifier** : `atelier-essais live` ; `bras-fichiers`, `bras-boucle`, `bureau-boucle`, sans puis avec fenêtre ; la boucle d'un bras, rejouée, redonne ce bras à la jointure près.
**Fini quand** : du micro à un bras qui joue, sans arrêter le morceau.

## Session 14 · Enregistrer sur le Mac (S743) (Opus 5.6, `high`)

Le même écran à la souris, dans FILES (session 2).
- Les dossiers de l'utilisateur ne s'écrivent pas : une prise va dans `Musique/TakoTakt/Samples`, à côté des exports (`principal/canaux.ts:111`), et FILES montre ce dossier en premier.
- L'entrée se choisit dans SETTINGS, à côté de la sortie. Une carte qui s'en va pendant une prise : la prise s'arrête et reste.
- CATCH à huit mesures et d'un seul bras, sur le Mac aussi (`bureau/boucle/attraper.svelte.ts`).

**Vérifier** : `bureau-banque`, `bureau-boucle`, `bureau-reglages`, sans puis avec fenêtre, avec la fausse entrée de la 12.
**Fini quand** : une prise faite sur l'iPhone s'ouvre sur le Mac avec son morceau, et l'inverse.
**Puis l'installation**, sur un mot de l'utilisateur.

## Session 15 · Un bras joue une machine (S760) (Opus 5.6, `xhigh`)

**1. Un bras envoie ses notes** : un port, un canal, et ses huit molettes en CC. Le port de sortie existe et ne porte que l'horloge (`midi_sortie`, code 4002 ; `Claviers::porter`, `moteur/src/lien/claviers.h:101`) : les notes partent par le même chemin, datées comme elle. Mac, et iPhone par un câble.
**2. Ce qu'attend une TD-3** : un pas qui glisse envoie deux notes liées, un accent une note forte. À vérifier sur la sienne.
**3. Aucune note ne reste tenue** : arrêt, scène qui fait taire le bras, bras coupé, port débranché, moteur relancé (il commence par tout relâcher).
**4. L'écran** : le choix du port et du canal dans le son du bras, sur les deux apps. Le bras se tait dans l'app, son dessin vit quand même. Vers la DS : une perte de plus, dite avant l'envoi.

**Ouvrir** : `moteur/src/lien/claviers.*`, `moteur_midi.cpp` ; `moteur/src/materiel/midi*.{h,cpp}` ; `moteur/src/sequence/conducteur.*` ; `contrats/messages.json`, `contrats/reglages/pas.json` (module `piste`) ; `etat/claviers.svelte.ts`.
**Vérifier** : sur un port d'essai (`midi_essai.cpp`), dix minutes de notes et d'horloge ensemble à 1 ms près ; chaque cas du point 3 ; RealtimeSanitizer.
**Fini quand** : un synthé branché joue le motif du bras, les conditions et les roulements compris.

## Session 16 · Une machine dans les effets (S761) (Opus 5.6, `xhigh`)

Un bras dont le son vient de l'entrée (session 12), avec ses effets, sa place au mixage et dans les scènes.
- Le retard, de l'entrée à la sortie, est mesuré et dit à l'écran. Le bras qui joue cette machine (session 15) envoie ses notes en avance d'autant, si le moteur peut les décider assez tôt ; sinon, le dire.
- **Au micro de l'iPhone, le haut-parleur ferait un larsen** : ce bras se tait tant que ni casque ni carte son n'est branché, et l'écran le dit.
- L'entrée coupée ou débranchée : du silence, jamais un bruit.
- L'export et PRINT ne peuvent pas rendre ce qui vient du dehors : le dire avant.

**Vérifier** : la fausse entrée de la 12, à travers une chaîne d'effets : le retard mesuré est celui qui s'affiche ; RealtimeSanitizer ; le banc.
**Fini quand** : la machine se joue dans le morceau, avec l'écho et le filtre de son bras.
**Puis l'installation**, sur un mot de l'utilisateur.

## Session 17 · La passe (Opus 5.6, `high`)

Une seule fois, après la dernière session lancée ; une seconde, plus tard, si les étapes 4 et 5 viennent après.

**Avant, l'utilisateur lance lui-même les essais longs**, dans un terminal, sans rien dépenser : trois heures environ, le Mac branché et ouvert. La session ne lit que les échecs.

```sh
cd mac && mkdir -p build && caffeinate -dimu sh -c '(FILS=2 make essais-contrats essais-moteur-tel-quel essais-app-unitaires; FILS=2 make essais-app-entiere) > build/passe.log 2>&1'
```

1. `grep -nE "✗|FAIL|échec|Error" mac/build/passe.log | head -60`. Corriger ce qui vient du plan ; dire ce qui échouait déjà avant.
2. Le moteur sous AddressSanitizer et RealtimeSanitizer (`make essais-moteur-adresse`, puis `-temps-reel`, 20 à 25 minutes chacun, en arrière-plan), si une session d'Opus y a touché.
3. La DS : `make`, `make -C pieuvre`, `make -C essais`, `make -C labo/essais` et `make -C pieuvre/essais` en arrière-plan, l'un après l'autre ; et sa mémoire libre (session 3).
4. Le poids du moteur : huit pistes pleines, une avec MULTI (`atelier-essais --banc`).
5. Les documents, à la bonne ligne et sans les relire en entier : `LISEZMOI.md`, `README.md` (en anglais) si les fonctions qu'il liste changent, `mac/LISEZMOI.md`, `PROJETS.md`, `REPRENDRE.md`, le nombre de réglages dans `mac/CLAUDE.md`.
6. La liste de ce que l'utilisateur doit écouter, dix lignes au plus.

**Fini quand** : tout est committé, et une phrase dit quoi installer et comment. Pousser, installer, publier : sur son mot.

---

## Laissé de côté, et pourquoi

- **Un accord d'un demi-temps, des suites de plus de seize accords** : le format des projets de la DS changerait.
- **Le reste de l'acid** (l'accent de 303 par pas, un filtre par oscillateur) : aucun post ne le montre ; il attend un choix de l'utilisateur, à part.
- **La gamme Pelog, le décaleur de fréquence** : un post chacun.
- **La queue du kick, un transient shaper, lire un fichier MIDI** : utiles, après.
- **128 patterns par morceau, 64 tranches par sample, dix-sept vitesses de roulement, les pistes séparées en direct** : la Digitakt II les a. Seize scènes et huit variations suffisent à un morceau, seize tranches passent sur la DS, et l'export rend chaque piste.
- **Un autre instrument selon la scène** : une scène change les réglages d'un bras, pas son instrument. Un autre bras, que les scènes font entrer, le fait déjà.
- **Sur le Mac** : dessiner un LFO point par point, DS ORIGINAL, la frise du morceau. `bureau/RESTE.md` dit pourquoi.
