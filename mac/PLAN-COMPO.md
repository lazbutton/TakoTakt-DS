# Plan : Compo, repensé

L'interface de `mac/PLAN-INTERFACE.md` marche, mais on y écrit lentement : la boucle prend le tiers de l'écran, les pistes sont cinq et ne se manient qu'à la souris, les contrôleurs changent de mode pour couper une piste. Ce plan refait l'écran où l'on écrit, pour **tout faire vite avec l'APC mini et le MiniLab 3** :

- **l'écran rangé comme les contrôleurs** : la grille de la piste choisie au centre (les pads de l'APC), les pistes dessous (ses boutons du bas et ses faders), le son et ses huit macros à droite (le MiniLab) ;
- **jusqu'à huit pistes**, une par colonne de l'APC : on en ajoute, on en retire, on les coupe, on les écoute seules ;
- **deux modes, comme sur la DS** : Compo et Live, à la place des quatre lieux et de Simple | Complet. Le mixage se déplie de la bande des pistes, le son en grand du panneau du son ;
- **une fenêtre plus grande ne grossit rien, elle déplie** : plus de mesures, le mixage dans la bande.

Chaque fiche est une session Claude Code, comme dans les deux autres plans : son worktree part d'`atelier`, elle committe et pousse sa branche, le pilote vérifie, fusionne dans `atelier` et lance la suite. Les règles sont celles de `mac/CLAUDE.md`. Les fiches **S100 à S199** sont à ce plan.

Les maquettes : la page « Compo, repensé » de la toile « TakoTakt Atelier — la nouvelle interface » (`outils/maquettes_compo.py`). Leurs 17 photos de référence : `mac/maquettes/compo/` (`make -C mac maquettes-compo`). Le morceau qu'elles montrent, ce que montre chaque planche et la mise en page à chaque taille de fenêtre : `mac/maquettes/compo/donnees.json`. Les mesures et les teintes exactes : le générateur, et `outils/maquettes_grille_base.py`.

## Où on en est (24 décembre 2026)

- Fait : les maquettes (17 planches), leurs photos de référence, ce plan.
- Fait le 24 décembre 2026 : **S100, S103, et le contrat de S102**. La fenêtre à deux modes s'ouvre par Présentation › « Changer de fenêtre », à côté de celle d'aujourd'hui : sa barre tient sa planche au pixel près, ses zones sont à leur place aux six tailles, vides encore. Les nouveaux rôles de l'APC mini et du MiniLab 3 sont écrits et essayés ligne par ligne, sans écran. Le contrat compte huit pistes (les tranches 8, 9 et 10 en plus) ; le moteur ne joue pas encore les trois nouvelles.
- Fait le 24 décembre 2026 : **S102**. Le moteur joue et exporte huit pistes : les trois de plus ont tout ce qu'ont les quatre premiers instruments. Un projet de cinq pistes rend les mêmes octets qu'avant. En un seul fil, cinq pistes pleines prennent 50,7 % d'un cœur et huit 76,4 % ; avec ses cinq fils, le tour le plus long reste calculé à 30,7 % de sa durée, à huit pistes comme à cinq (un calcul, pas un essai sur une carte). Le protocole compte 64 messages. L'app ne montre encore que cinq pistes.
- Fait le 24 décembre 2026 : **S104 et S106**. La fenêtre à deux modes sait écrire. La grille : une, deux ou quatre mesures en pads, le rouleau quand elles n'y tiennent pas, deux octaves et la force des pas quand la fenêtre est grande, un fût coupé d'un clic sur son nom, les gestes de Composer ; ses sept vues tiennent leur planche à 0,08 % près. Le panneau du son : le son, ses huit macros, le pas tenu, le motif ; ses vues à 0,76 % près (2,66 % là où les repères du MiniLab manquent encore). **Une visée à moitié tenue** : à 2560 × 1440 et 1 664 pads, la lecture coûte 1,2 à 1,4 ms par image, mais une note posée à chaque image 3,2 à 3,6 ms, pour 2 visés.
- Fait le 24 décembre 2026 : **S101**. Un projet a de zéro à huit pistes : en ajouter une (sa sorte, son premier son, sa place), la retirer, la dupliquer, la déplacer, la nommer, la teinter, vider son motif, chacun annulable d'un coup. La version 2 du fichier, et la migration de la 1. Avec le moteur de S102, une piste ajoutée sonne sans changer les octets des autres, et retirée elle ne laisse rien à celle qui prend sa tranche. La fenêtre d'aujourd'hui ouvre un projet de huit pistes et en montre cinq ; la nouvelle attend sa bande des pistes (S105).
- Fait le 24 décembre 2026 : **S105, S108 et S109**. La fenêtre à deux modes montre jusqu'à huit pistes : huit places et le général (choisir, couper, écouter seule, « Tout rendre », les faders et leurs cinq banques, la scène de la boucle), le menu d'une place (nommer, teinter, dupliquer, déplacer, vider, retirer), glisser une place, « Nouvelle piste ». Ses vues tiennent leur planche à 0,66 % près (1,04 % pour le menu et 1,39 % pour la feuille, dont la tolérance dit sa raison). Avec le vrai moteur, ajouter, dupliquer, retirer, couper et écouter seule s'entendent, sur les pistes de plus comme sur les autres, et l'app lit leurs niveaux et ce qu'elles jouent. « Sculpter » déplie le son en grand à la place de la grille et du panneau : le fil du son et les pages du lieu d'aujourd'hui, sans retouche ; rien n'y défile à 2560 × 1440, la page du fût défile à 1440 × 900, presque toutes à 1180 × 760. La bande d'accords déplie les accords à la place de la grille : la palette, la couleur et la progression, à 0,00 % de la planche du lieu d'aujourd'hui dans les grandes fenêtres, rangées autrement à 1440 × 900. **Un défaut connu** : dans le son en grand, à 1920 × 1080 et à 1180 × 760, les poignées « Maintien » et « Relâche » de la page Mouvement ne se saisissent pas (S113).
- **La CI de GitHub ne juge plus** : sa passe complète dépasse sa limite de 90 minutes. Sur `0afdb21` (S100, S102, S103, S104, S106) : le moteur tel quel puis sous ses deux sanitaires en 66 minutes, tout vert (633, 619 et 619 essais, les huit pistes comprises), la vérification et les essais unitaires verts, puis les essais de l'app coupés par la limite alors que 15 fichiers sur 55 avaient fini. Quatre y étaient rouges, sur une machine deux fois plus lente que celle-ci : trois de la fenêtre d'aujourd'hui (`grille-duo`, `grille-rouleau`, `grille-mixer`), que l'autre pilote reprend avec le découpage de la passe, et la borne de lecture de `compo-grille`, en millisecondes : elle se juge maintenant par rapport au prix d'une image sur la même machine, et garde ses 2 ms quand la machine va à son pas.
- **Rien n'a été écouté, aucun appareil n'a été branché.**

## Ce qui reste, ce qui change

- **Reste** : le moteur (le son, les effets, le mixage, le live, le déroulé), les contrats, l'état (`etat/atelier.svelte.ts`, le magasin), les éléments de `composants/grille/`, les feuilles (les sons, exporter, le départ, la reprise d'un morceau de la DS, les réglages), et toute la logique des lieux : les gestes et les idées de Composer, les accords, les scènes et le live de Jouer, les pages de Sculpter, les tranches de Mixer. Un projet d'avant s'ouvre tel quel.
- **Change** : la fenêtre (deux modes, trois zones, sa taille), le nombre de pistes, les rôles des deux contrôleurs.
- **S'ajoute au moteur** : trois pistes d'instrument.
- **Part à la fin, sur ton mot** (S115) : la fenêtre d'aujourd'hui (`fenetre/`, la boucle, le dock, les lieux en tant que lieux, Simple | Complet) et les anciens rôles des contrôleurs. D'ici là, les deux fenêtres vivent côte à côte, et celle d'aujourd'hui s'ouvre par défaut.

## Les jalons

| Jalon | Ce que tu peux faire | Après |
|---|---|---|
| **1 · Écrire** | Ouvrir la fenêtre à deux modes, écrire dans la grille, choisir, couper, écouter seule, régler le son. Cinq pistes. | S100, S104 à S106 |
| **2 · Huit pistes** | Ajouter une piste, la retirer, la dupliquer, la déplacer ; les entendre. | S101, S102 |
| **3 · Le duo** | L'APC et le MiniLab branchés à la nouvelle fenêtre, avec leurs nouveaux rôles. | S103, S111, S112 |
| **4 · Tout déplier** | Le mixage, le son en grand, les accords, le Live, les grandes fenêtres. | S107 à S110 |
| **5 · La bascule** | La fenêtre à deux modes est l'app. | S113, S114, puis S115 sur ton mot |
| **Plus tard** | Une deuxième batterie. | S116, sur ton mot |

## Le bon modèle, le bon effort

Le barème de `mac/PLAN.md`, tel quel :

| Travail | Modèle | Effort | Fiches |
|---|---|---|---|
| Ce dont toutes les autres dépendent | Fable 5.2 | `high` | S100 |
| Le moteur et le format, là où un cas oublié s'entend ou perd un morceau | Opus 5.6 | `xhigh` | S101, S102, S116 |
| Ce qu'il faut inventer : les gestes, les rôles, ce qu'aucune maquette ne cadre | Opus 5.6 | `high` | S103, S104, S105, S111, S113, S114 |
| Suivre une maquette avec une logique qui existe déjà | Sonnet 5.6 | `high` | S106 à S110, S112 |
| La mécanique | Sonnet 5.6 | `medium` | S115 |

17 fiches : une en Fable, neuf en Opus, sept en Sonnet. Jamais `max` ; une fiche qui échoue repart un cran au-dessus.

## Les noms convenus

Ce que les fiches attendent les unes des autres. S100 les pose, et son mode d'emploi fera foi : `src/interface/modes/LISEZMOI.md`. Les autres n'ont **aucun fichier commun à modifier**.

```
mac/app/src/interface/
  modes/                              la fenêtre à deux modes (S100) : la barre, les zones, les tiroirs, la taille
  modes/taille.ts                     la mise en page d'une fenêtre de w × h : un seul calcul pour tous
  modes/zones/<nom>/Zone.svelte       une zone, trouvée seule : grille, pistes, son (Compo) ; scenes, live (Live)
  modes/tiroirs/<nom>/Tiroir.svelte   ce qui se déplie par-dessus : mixage, son, accords
  feuilles/<nom>/Feuille.svelte       comme aujourd'hui ; de plus : piste (une piste de plus)
  <dossier>/vue.ts                    ce qu'il compare à sa planche de mac/maquettes/compo/
  etat/modes.svelte.ts (S100)         le mode, le tiroir ouvert, la taille
  textes/<fiche>.ts                   les textes d'une fiche
mac/app/src/modele/manettes/compo/    les nouveaux rôles des contrôleurs, sans écran (S103)
mac/app/essais/app/compo-<nom>.test.ts   les essais d'une fiche
```

- **Une place, une tranche.** La *place* d'une piste va de 1 à 8 : c'est ce que comptent l'écran et l'APC, et on la change en déplaçant la piste. Sa *tranche* est son adresse dans le moteur, qui ne change jamais tant qu'elle vit : 0 à 3 puis 8, 9, 10 pour un instrument, 4 pour la batterie. `atelier.piste` reste la tranche de la piste choisie. L'ordre des places, la place d'une tranche et l'inverse : de S101.
- **La sorte d'une piste** : Batterie, Basse, Accords, Arpège ou Mélodie. Pour un instrument, c'est son motif qui la dit (`motif.sens`, `motif.suit`), comme aujourd'hui : `sorteDe`, de S101. Dans ce plan, **une seule batterie** (la tranche 4).
- **Le nom et la teinte d'une piste** sont au projet. `--piste` suit la teinte de la piste choisie. Une teinte de plus : `--ambre` (`#F5A45A`).
- **La taille** : `taille(w, h)` rend ce qu'écrit `donnees.json` sous `tailles` (les mesures montrées, le pad, la grille, le panneau du son, la forme et la hauteur de la bande). Aucune zone ne refait ce calcul ; elle se dessine dans la place qu'elle reçoit.
- **`lieux` reste** pour ce que les feuilles et les contrôleurs lisent déjà : la feuille ouverte, le pas tenu, la mesure regardée, l'accord choisi. `modes` s'ajoute.
- **On importe de la fenêtre d'aujourd'hui, on n'y change rien** : `fenetre/`, `lieux/` et leurs essais restent verts jusqu'à S115. Ce qu'une zone reprend d'un lieu (une loi, un geste, un composant) s'importe de son dossier.
- **Dans un essai** : `ouvrirCompo(nom, taille?)` et `morceauCompo()`, le morceau des planches (S100, `essais/app/compo.ts`).
- **Comparer** : une planche se nomme `compo/Compo`. Les captures se font à 1440 × 900, à 1920 × 1080 pour `compo/CompoMoyen`, à 2560 × 1440 pour `compo/CompoGrand`, `CompoGrandMelodie` et `CompoGrandQuatre`. Une zone tient sous 1 % de pixels différents, ou sa tolérance porte sa raison. Toujours regarder l'image.
- **Les codes des messages** : cent fois le numéro de la fiche (S102 : 10200 à 10299).
- **Depuis S100** (`modes/LISEZMOI.md` fait foi) : les zones se nomment `grille`, `son`, `pistes` en Compo et `scenes`, `live`, `pistes` en Live ; `pistes` est la même dans les deux modes et lit `modes.mode`. Les tiroirs : `mixage`, `son`, `accords`, par `modes.ouvrirTiroir(nom)` ; le mixage par `modes.deplierLeMixage()` et `modes.replierLeMixage()`, qui font le tiroir dans une petite fenêtre et les tranches de la bande dans une grande. Tout ce qu'une zone lit de la taille est dans `modes.taille` (`mesures`, `rouleau`, `pad`, `grille`, `voieDeLaForce`, `panneauDuSon`, `bande`, `place`, `tranche`, `zones.<nom>`, `tiroirs.<nom>`…). Un `vue.ts` exporte `VUES_COMPO`. Dans un essai : `ouvrirCompo(nom, taille?, depart?)`, `morceauCompo()`, et les tailles `PORTABLE`, `MOYEN`, `GRAND` (`essais/app/compo.ts`). La teinte `--ambre` est dans `modes/teintes.css`. Les éléments neufs de `composants/grille` : `Numero`, `BoutonMS`, `Miniature`, `FaderDePlace`, `NiveauDePlace`. Ne pas lire `lieux.lieu` ni `lieux.mode`.
- **Depuis S102** : `NOMBRES.pistes` vaut 8, mais les pistes sont les tranches de sorte `piste` (0 à 4, puis 8, 9, 10), jamais les huit premières ; `NOMBRES.pistes_ds` (5) : celles d'un projet de la DS. Un instrument de plus reçoit les mêmes messages que les quatre premiers ; `piste.cote` n'y fait rien. Ce que le moteur dit des tranches 8 à 10 arrive par cinq messages que l'app ne lit pas encore : `niveaux_suite` (10200), `voix_suite`, `jouent_suite`, `baisses_suite`, `spectres_suite` (10204), chacun avec `premiere`, la tranche de son premier élément. `suiveur.source` et `pompe.source` ont trois choix de plus (13 à 15) : le nom montré vient du projet, pas du choix.
- **Depuis S101** (`src/modele/LISEZMOI.md`, « Les pistes » et « Les opérations » ; `etat/LISEZMOI.md`) : `p.pistes[tranche]` est une liste trouée, à parcourir par `lesPistes(p)` (`{ place, tranche, piste }`, dans l'ordre des places) ; `p.places` donne la tranche de chaque place, de 1 à 8 sans trou ; `TRANCHES_DE_PISTE`, jamais `NOMBRES.pistes`, pour parcourir. `placeDeLaTranche`, `trancheALaPlace`, `trancheLibre(p, sorte)`, `sorteDe` (`'accords'`, `'basse'`, `'arpege'`, `'melodie'`, `'batterie'`), `nomDeLaPiste`, `teinteDeLaPiste`, `TEINTES_DE_PISTE`, `motifVide`, `reglageDeScene(t)`. Les opérations : `ajouter_piste`, `retirer_piste`, `dupliquer_piste`, `deplacer_piste`, `teinter_piste`, `vider_motif`, et `nommer` avec `cible: { quoi: 'piste', tranche }`. Dans l'état : `atelier.places`, `placeDe(tranche)`, `trancheDe(place)`, `nomDe(tranche)`, `teinteDe(tranche)`. Une piste ajoutée ne se choisit pas seule : `trancheLibre`, `atelier.faire`, puis `atelier.choisirPiste`. Un projet peut n'avoir aucune piste, et `atelier.piste` viser une tranche vide : une zone rend alors du vide, ou montre la place libre.
- **Depuis S104** : la grille est `modes/zones/grille/` (son `LISEZMOI.md`). Son état, `ecriture` (`zones/grille/ecriture.svelte.ts`) : `choisis` et `choisirCeux(rangs)` (un rang : fût × 64 + pas), `page` et `allerALaPage(p)`, `octaves`, `premiereRangee` et `changerOctave(sens)`, `regarder(mesure)`, `doubler`, `vider`, `ajouterUneMesure(m)`. Une rangée s'y compte du haut (`lieux.pasTenu.rangee`), du bas chez S103. Dans une boucle de centaines d'éléments, ne rien lire qui dérive du projet, même inchangé : passer par `pose` (`pose.svelte.ts`). L'essai `compo-socle` n'attend plus son mot que des zones sans `Zone.svelte` et des tiroirs sans `Tiroir.svelte` : poser l'un ou l'autre ne demande plus d'y toucher ; dans un tiroir, ce qu'une liste ou une page a seulement fait défiler n'y compte pas comme hors d'atteinte (`A_PORTEE`).
- **Depuis S106** : le panneau du son est `modes/zones/son/` (son `LISEZMOI.md`) ; sa largeur vient de `modes.taille.panneauDuSon`.
- **Depuis S105** : la bande est `modes/zones/pistes/` (son `LISEZMOI.md`), son état `bande` (`bande.svelte.ts`), ses gestes sans écran `gestes.ts` : `creer(place, sorte, geste)` (une promesse : la tranche, ou `null`), `vider`, `retirer`, `doubler` (faux si cela dépasse 64 pas), `dupliquer`, `deplacer`, `nommer`, `teinter`, `toutRendre`, chacun avec un numéro de geste ; `couper` et `isoler` basculent (comparer d'abord à `estCoupee`, `estSeule`). Couper et écouter seule, pour les huit pistes, passent par eux, jamais par `lieux/jouer/gestes.ts`, qui compte en colonnes : la colonne 8 y est un fût. `bande.banque` est `live.banque`, un seul état pour les faders de l'écran et ceux de l'APC ; `bande.demander(place | null)`, `bande.nouvelle` (`{ place, sorte }`), `bande.montrer(sorte)`, `bande.tenus`. « Nouvelle piste » : `feuilles/piste/`, ouverte pour une place donnée. Ce que le moteur dit des tranches 8 à 10 (`niveaux_suite`, `voix_suite`, `jouent_suite`) est rangé par tranche dans `atelier.niveaux.tranches`, `atelier.entendues` et `parLaScene` ; leurs voix dans `magasin.voixSuite`. Le morceau des planches a ses six pistes, leurs noms et leurs teintes.
- **Depuis S108** : le son en grand est `modes/tiroirs/son/` (son `LISEZMOI.md`). Ses pages sont celles de `lieux/sculpter/` : une page changée là se voit dans les deux fenêtres ; la hauteur sous laquelle une page défile est dans `hauteurs.ts`. Ce qui est montré se lit ainsi : `modes.tiroir === 'son'`, la piste `atelier.piste`, la page dans l'état `sculpter` de `lieux/sculpter/etat.svelte.ts`.
- **Depuis S109** : les accords sont `modes/tiroirs/accords/` (son `LISEZMOI.md`). `lieux.accord` reste posé après la fermeture : c'est `modes.tiroir` qui dit si le tiroir est ouvert. Ouvert sans accord choisi, il prend celui qui sonne à la mesure que montre la grille.
- **Depuis S103** : les rôles des contrôleurs de la nouvelle fenêtre sont dans `src/modele/manettes/compo/` (son `LISEZMOI.md` : l'image champ par champ, chaque action). Une ligne de plus sur une planche réclame son essai. Une action `couper`, `isoler`, `couper_fut` ou `scene` donne la valeur à atteindre, pas une bascule.

## Les fiches

### La première vague

### S100 · Le socle : la fenêtre à deux modes : Fable 5.2, `high`, L
- Après : rien.
- **La fenêtre** (`modes/`) : la barre de `compo/Compo` (le projet et son menu, annuler et refaire, COMPO | LIVE, lire, garder ●, la position, le tempo, la tonalité, les deux contrôleurs, Exporter) ; sous elle, les zones du mode : la grille et le son côte à côte, les pistes dessous (Compo) ; les scènes et le live, les mêmes pistes dessous (Live). Les tiroirs se déplient par-dessus (`compo/CompoMixage`), les feuilles s'ouvrent comme aujourd'hui, les annonces et les touches du Mac aussi. Tab passe de Compo à Live. Une zone ou un tiroir qui manque a sa place vide.
- **La taille** (`modes/taille.ts`) : la règle de `regler()` d'`outils/maquettes_compo.py`, recopiée. La grille gagne des mesures tant qu'un pad garde 34 de large (64 au plus) ; si la fenêtre laisse 410 de haut au mixage sans aplatir les pads, la bande porte les tranches, sinon des places ; le panneau du son fait 316, 348 ou 392. Elle suit la fenêtre qu'on tire, sans saut d'une image.
- **L'état** (`etat/modes.svelte.ts`) : le mode, le tiroir ouvert, la taille, les mesures montrées (« Voir »). Le mode se garde avec le projet.
- **Le choix de la fenêtre** : `App.svelte` montre celle d'aujourd'hui ou la nouvelle ; celle d'aujourd'hui par défaut. Le menu Présentation en change, un essai aussi.
- **Comparer** : `comparer.ts` connaît le jeu `compo/` et ses trois tailles de capture ; une vue par fichier (`vue.ts`), trouvée seule ; la fenêtre devant un faux moteur avec le morceau des planches, fait de `mac/maquettes/compo/donnees.json` (ses cinq premières pistes : la sixième arrive avec S101).
- **Les éléments qui manquent** à `composants/grille/`, que plusieurs zones se partagent : le numéro d'une piste, les boutons M et S, le motif en petit d'une piste (la loi existe : `miniatureDe`, `fenetre/boucle.ts`), le fader d'une place et son niveau. La teinte `--ambre`.
- À savoir : c'est S60 qui a fait la fenêtre d'aujourd'hui de la même façon ; sa note et `fenetre/LISEZMOI.md` disent ce qui a marché (trouver les dossiers seuls, la galerie, `ouvrirLaGrille`). Tu es propriétaire des fichiers communs de l'app pour cette vague. `outils/photographier.mjs` et `make -C mac maquettes-compo` existent.
- Fichiers : `src/interface/modes/`, `etat/modes.svelte.ts`, `composants/grille/` (les éléments neufs), `App.svelte`, `galerie/` et `outils/galerie.ts`, `essais/captures/comparer.ts`, les fichiers du menu, `textes/modes.ts`, `essais/app/compo.ts` et `compo-socle.test.ts`.
- Fini quand : la fenêtre s'ouvre par le menu et dans un essai ; aux six tailles de `donnees.json`, chaque zone vide a exactement la place écrite, et rien ne sort de la fenêtre ; la barre tient sa zone de `compo/Compo` ; Compo et Live s'échangent ; les feuilles d'aujourd'hui s'y ouvrent ; avec le vrai moteur, lire, arrêter, le tempo et la tonalité s'entendent et s'annulent ; la fenêtre d'aujourd'hui et ses essais n'ont pas bougé ; `modes/LISEZMOI.md` dit comment poser une zone, un tiroir, une vue, un essai ; `make -C mac essais-app` à 0 échec.

### S102 · Le contrat et le moteur à huit pistes : Opus 5.6, `xhigh`, L
- Après : rien. S101 travaille en même temps que toi, et prendra ton premier commit.
- Aujourd'hui : cinq pistes (les tranches 0 à 4), dont quatre instruments qui se partagent 32 voix, et la batterie ; les retours sont aux tranches 5 et 6, le général à la 7. Il en faut huit : **trois instruments de plus, aux tranches 8, 9 et 10**. Aucune adresse existante ne change.
- **Ton premier commit, à pousser dès qu'il est vert** : le contrat seul. `adresses.json` (trois tranches de sorte `piste` à la fin ; les portées `piste`, `son`, `pas`, `macro`, `fil`, `effet`, `tranche` les prennent ; `nombres.pistes` à 8), `scene.piste6` à `scene.piste8` à la fin du module des scènes, `make -C mac figer`, `contrats/PROJET.md` ; et ce qu'il faut pour que le moteur et l'app compilent et passent leurs essais sans rien jouer de plus : un réglage ou un événement pour une tranche qu'il ne sait pas encore jouer est ignoré, jamais une erreur ni un débordement. Dis-le au pilote, qui le fusionne aussitôt.
- **Puis le moteur** : les trois tranches jouent comme les quatre premières (l'instrument, la table, les fils, la chaîne d'effets, le fader, les envois, couper, écouter seule), prennent leurs voix dans les mêmes 32, se calculent dans l'équipe (dire combien de fils, et pourquoi), sont entendues par la pompe et le suiveur, s'exportent piste par piste. Le séquenceur leur donne un motif chacune et les scènes disent si elles jouent. Elles sont toujours du côté Atelier : la console DS ne connaît que les cinq premières.
- **Ce que le moteur dit à l'app** (les niveaux, les spectres, les sondes, « jouent », les baisses) ne porte que huit tranches : un message existant ne change pas, il en faut de nouveaux (10200 à 10299), et l'app ne les lit pas encore.
- À savoir : `PISTES` de `noyau/bloc.h` et de `sequence/morceau.h`, `TRANCHES` ; l'équipe de `noyau/equipe.h` (quatre fils et le fil du son) ; `voix/synthe.h` ; `mixage/` aligne tout (« Tout tombe ensemble ») ; un masque de tranches tient sur 16 bits. L'égalité avec la DS (`essais/sequence/equivalence.cpp`) et les empreintes ne bougent pas. Les messages nouveaux s'ajoutent à `essais/fuzz/messages.cpp`.
- Fichiers : `mac/contrats/` (à la fin des fichiers communs), `moteur/src/noyau/`, `sequence/`, `voix/`, `mixage/`, `lien/`, `outils/rendre_projet.cpp`, leurs essais et leurs `LISEZMOI.md` ; côté app, seulement ce que le premier commit casse.
- Fini quand : un projet de huit pistes se joue et s'exporte, chaque piste dans son fichier ; un projet de cinq pistes rend le même fichier qu'avant, au bit près, et aucune empreinte ne change ; la charge de huit pistes pleines est mesurée au banc, à côté de celle de cinq ; les 32 voix se partagent sans qu'une piste affame les autres (dire la règle) ; couper, écouter seule et une scène valent pour les huit ; RealtimeSanitizer muet ; `make -C mac essais-moteur` à 0 échec, et `npm test` après le premier commit.

### S103 · Les manettes : les nouveaux rôles : Opus 5.6, `high`, L
- Après : rien. Du TypeScript pur (`src/modele/manettes/compo/`), que S111 branche : ses entrées et ses sorties sont des fonctions, comme celles de S64.
- **Les rôles**, ceux des planches `compo/CompoDuo`, `CompoApc`, `CompoMinilab`, `CompoReperes` et `CompoGrandMelodie`, ligne par ligne :
  - **L'APC, en Compo.** Les pads : huit pas de la piste choisie sur ses huit rangées (une mélodie sur deux octaves : les huit rangées que dit l'octave). En bas : les huit places ; un bouton choisit sa piste, celui d'une place libre demande une piste de plus. À droite, ce qui est imprimé, sans Shift : CLIP STOP efface (seul : annuler ; tenu avec une piste : vider son motif, et la retirer s'il est déjà vide ; tenu avec un pad : retirer la note et ses verrous), SOLO et MUTE tenus avec une ou plusieurs pistes, MUTE tenu avec un pad de la batterie pour couper son fût, REC ARM garde ce qu'on vient de jouer, SELECT tenu avec des pads les choisit sans rien poser, DRUM et NOTE donnent les deux vues des pads, STOP ALL lit et arrête. Shift : VOLUME, PAN, SEND, DEVICE disent ce que règlent les faders ; ◄ ► changent de page (au bout du motif, ► le double) ; ▲ ▼ changent d'octave ; Shift + MUTE ou SOLO garde le rôle sous les boutons du bas jusqu'à SELECT ; Shift + CLIP STOP refait. Les neuf faders : les huit places, puis le général.
  - **L'APC, en Live.** Les pads : une rangée par scène, une colonne par place ; à droite, lancer la scène ; en bas, couper d'un doigt. Le reste comme en Compo.
  - **Le MiniLab** garde ses rôles (`grille/Minilab`) : le clavier joue la piste choisie, les huit molettes ses macros, la molette centrale écoute le son suivant et l'appui le garde (avec Shift : la piste d'à côté), les quatre faders et les pads A le live, les pads B les scènes, Shift et un pad : Compo ou Live, stop, lecture, ●, tap. De plus : quand une piste de plus est demandée, la molette choisit sa sorte, l'appui la crée, et la molette écoute alors ses sons.
  - **Ensemble** : un pas tenu et une touche (la note et sa force), un pas tenu et une molette (un verrou), comme aujourd'hui.
- **Ce que l'app donne** : les huit places (une piste ou rien : sa tranche, sa sorte, sa teinte, coupée, seule), la piste choisie, le mode, le rôle des boutons du bas et s'il est gardé, la vue des pads, la page, l'octave, la grille de la piste, les fûts coupés, la banque des faders, la piste demandée et sa sorte, la lecture, la scène, de quoi garder, de quoi annuler. Écris-le toi-même (`types.ts`) : S101 et S111 s'y plieront.
- À savoir : `modele/manettes/LISEZMOI.md` (les règles : un fader se reprend au passage, une molette ne donne que son écart, rien ne lève, les lumières ne dépendent que de l'état) ; les faits des appareils sont dans `mac/contrats/MANETTES.md` et ne changent pas : `apc.ts`, `minilab.ts`, `palette.ts`, `prises.ts` et `gamme.ts` s'importent tels quels. Deux décisions de l'utilisateur gardent leur essai : aucun fût sur les pads du MiniLab, aucune tranche de piste sur ses faders. Les anciens rôles (`roles.ts`, `vues.ts`) et leurs essais ne bougent pas : ils partent à S115.
- Fichiers : `src/modele/manettes/compo/` (ses types, ses rôles, ses vues, ses essais, son `LISEZMOI.md`), une ligne dans `mac/contrats/MANETTES.md` pour ce qui reste à vérifier à la main.
- Fini quand : chaque ligne des cinq planches a son essai, nommé d'après elle ; chaque bouton des deux appareils est couvert dans les deux modes ; les lumières ne dépendent que de l'état ; aucun message, même absurde, ne lève ; `npm test` à 0 échec.

### S101 · Le modèle à huit pistes : Opus 5.6, `xhigh`, L
- Après : rien. **Le nombre de pistes vient du contrat** (les tranches de sorte `piste` d'`adresses.json`) : cinq tant que le premier commit de S102 n'est pas dans `atelier`, huit ensuite. Écris et essaie avec ce nombre, quel qu'il soit ; avant de finir, fusionne `origin/atelier` dans ta branche et repasse tout avec huit.
- `src/modele/` : un projet a de zéro à huit pistes. Chacune a sa tranche (un instrument : 0 à 3, 8, 9, 10 ; la batterie : 4), sa place, son nom, sa teinte ; sa sorte se lit de son motif (`sorteDe`). **La version 2 du fichier**, et la migration de la 1 : cinq pistes, dans l'ordre et sous les noms d'aujourd'hui. Un morceau repris de la DS en a cinq.
- **Les opérations**, chacune annulable d'un coup, et ce qu'elles envoient au moteur : une piste de plus (sa sorte, son premier son, sa place ; la première tranche libre de sa sorte), la retirer (sa tranche revient à ce qu'est le moteur après `projet_debut`, les scènes l'oublient), la dupliquer (tout : le son, le motif, les effets, la tranche), la déplacer (l'ordre seul : rien ne part au moteur), la nommer, la teinter, vider son motif. Une seule batterie : en demander une deuxième est une `ErreurOperation`.
- **Les scènes** disent si chaque piste joue (`scene.piste6` à `scene.piste8` pour les trois nouvelles, dès qu'elles sont au registre).
- **Dans l'état** (`etat/atelier.svelte.ts`, le moins possible) : les places dans l'ordre, la place d'une tranche et l'inverse, la piste choisie qui reste juste quand on retire ou déplace. Ce qui lisait `TRANCHES` pour nommer ou teinter une piste lit le projet.
- À savoir, de S102 : le moteur n'a pas de message « piste retirée » : la retirer, c'est redire ses valeurs par défaut, vider ses emplacements, retirer ses fils ; une piste retirée qu'une Pompe ou un suiveur écoutait reste leur source, muette : à remettre aussi. `piste.cote` ne fait rien sur les trois nouvelles.
- À savoir : `modele/LISEZMOI.md` (un projet ne se modifie jamais sur place, le même projet donne les mêmes octets, `compiler` dit ce qui sépare deux projets) ; `contrats/PROJET.md` (« Une version de plus ») ; `continu.ts` suit le côté des pistes ; `sons.ts` : un kit ne va qu'à la batterie. La fenêtre d'aujourd'hui montre cinq pistes : elle doit ouvrir un projet de huit sans rien perdre ni rien casser, même si elle n'en montre que cinq.
- Fichiers : `src/modele/` et ses essais, `contrats/PROJET.md`, `contrats/vecteurs/projets/` (des fichiers de la version 2), ce qu'il faut d'`etat/atelier.svelte.ts`, `essais/unitaires/fuzz.test.ts`.
- Fini quand : chaque opération s'annule et se rétablit au message près ; un fichier de la version 1 s'ouvre, se réécrit en version 2 et rejoue pareil ; autant de pistes que le contrat en permet, ajoutées puis retirées, rendent le projet de départ, octet pour octet ; le fuzz des fichiers passe ; avec le moteur de S102 (dès qu'il est fusionné), une piste ajoutée s'entend ; `npm test` et les essais `grille-*` à 0 échec.

### Les zones (après S100)

### S104 · La grille : Opus 5.6, `high`, L
- Après : S100.
- `modes/zones/grille/` : l'en-tête (la piste, son son, Idées, Doubler, vider), l'accord sous lequel on écrit, la grille, les numéros, les mesures du motif (voir une mesure, en ajouter une, « Voir 1 · 2 · 4 »), « La gamme | Toutes ». Les rangées selon la sorte, les gestes (poser, peindre, allonger, la force, choisir plusieurs pas), Idées et Doubler : ceux de `lieux/composer/` (`grille.ts`, `gestes.ts`, `idees.ts`), importés.
- **Ce que la taille ajoute** : deux ou quatre mesures côte à côte ; les quatre mesures en rouleau quand elles ne tiennent pas en pads (`compo/CompoQuatre` ; la logique du rouleau est dans `lieux/composer-complet/`) ; deux octaves d'une mélodie quand la grille est haute ; la force des pas sous la grille dans une grande fenêtre. Un fût coupé a sa rangée éteinte, et un clic sur son nom le coupe.
- À savoir, de S100 : `modes.voir` et `modes.voirMesures(n)` ; `modes.taille.rouleau` dit quand les mesures demandées passent en rouleau : sous 20 de large pour un pad (`PAD_QUI_SE_TOUCHE`, choisi sans planche : les planches n'ont que 23 en pads et 7 en rouleau), à confirmer ici. Le morceau des planches n'a pas encore sa sixième piste.
- Planches : `compo/Compo`, `CompoMelodie`, `CompoQuatre`, `CompoMoyen`, `CompoGrand`, `CompoGrandMelodie`, `CompoGrandQuatre` (leur zone de la grille).
- Fini quand : ces sept vues tiennent leur zone ; chaque geste est essayé avec de vrais événements, et son annulation ; ce qu'on pose s'entend avec le vrai moteur ; 1 280 pads à l'écran (deux mesures, quinze rangées, et la voie) : moins de 2 ms de calcul par image ; `make -C mac essais-app` à 0 échec.

### S105 · La bande des pistes : Opus 5.6, `high`, L
- Après : S100, S101.
- `modes/zones/pistes/`, en places (`compo/Compo`) : pour chacune le numéro, le nom, le son, le motif en petit et la lecture, M et S, le fader et son niveau ; la place libre ; le général. En tête : « Les faders » (Volumes, Panos, Écho, Réverbe, Macros), « Tout rendre » dès qu'une piste est coupée ou seule, la scène de la boucle, « Mixage » (ouvre le tiroir de S107).
- **Une piste de plus** (`feuilles/piste/`, `compo/CompoAjouter`) : les cinq sortes, la batterie grisée s'il y en a une ; la piste arrive avec un son de sa sorte, choisie, et la feuille des sons peut suivre. **Le menu d'une place** (`compo/CompoMenu`) : renommer, teinter, dupliquer, déplacer, vider, retirer. Glisser une place la déplace.
- **Le morceau des planches** reçoit sa sixième piste (`donnees.json`, `acide`), le nom et la teinte de chacune.
- À savoir, de S101 : `ajouter_piste` avec `nom: 'Acide'`, `teinte: 'ambre'` et `son` fait la sixième piste du morceau des planches en une opération (`galerie/compo/morceau.ts` n'a encore ni les noms ni les teintes) ; une deuxième batterie, plus de tranche libre ou une teinte inconnue lèvent une `ErreurOperation`, que `trancheLibre` dit d'avance ; retirée, la piste choisie laisse sa place à celle qui la prend, sinon à la dernière.
- À savoir, de S104 : choisir une piste par `lieux.choisirPiste` ; `ecriture.vider()` et `doubler()` agissent sur la piste choisie, l'opération `vider_motif` de S101 sur une autre ; un projet sans piste montre « Aucune piste à écrire ». La sixième piste posée, reprends `zones/grille/vue.ts` : `compo/CompoQuatre` vise sa tranche, sans `poserLesNotes(…, ACIDE)` ni la teinte forcée, et prend la zone entière.
- À savoir, de S100 : l'exemple de la bande est `galerie/compo/Places.svelte` (les éléments assemblés tiennent déjà `compo/Compo` à 0,00 %, 0,17 % pour les Accords, 0,76 % pour l'Arpège, l'écart connu de la boucle). De S103 : il faut que les contrôleurs puissent vider, retirer, créer (une place, une sorte) et doubler, d'un coup annulable ; la piste demandée garde la place pressée jusqu'à sa création.
- À savoir, de S102 : les niveaux, les voix et « jouent » des places 6 à 8 arrivent par `niveaux_suite`, `voix_suite` et `jouent_suite` : les lire, et les ajouter à `cleDeTelemetrie` (`principal/telemetrie.ts`), sinon ils passent un par un au lieu de se regrouper par image.
- À savoir, de la fenêtre d'aujourd'hui : couper et écouter seule passent par `couper` et `isoler` de `lieux/jouer/gestes.ts` ; `atelier.entendues` dit ce qu'on entend ; un fader se reprend au passage quand un contrôleur le tient.
- À savoir, du pilote : quand la taille dit « tranches » (`modes.taille.bande`, à 1920 × 1080 et au-delà), c'est S107 qui dessinera les tranches dans cette zone : d'ici là elle y montre ses places, et son `LISEZMOI.md` dit où S107 se branche. La zone est la même en Live (S110). « Les faders » : la banque montrée à l'écran est celle que tiendront les faders de l'APC (`banque`, chez S103), un seul état, que S111 branchera. Vider, retirer, créer et doubler s'appellent sans l'écran (un `.ts` de la zone), pour S111.
- Planches : `compo/Compo` (la bande), `CompoCouper`, `CompoAjouter`, `CompoMenu`.
- Fini quand : ces vues tiennent leur zone ; ajouter, retirer, dupliquer, déplacer, nommer, teinter s'annulent d'un coup et, avec le moteur de S102, s'entendent ; couper et écouter seule s'entendent ; huit pistes tiennent dans la plus petite fenêtre ; `make -C mac essais-app` à 0 échec.

### S106 · Le panneau du son : Sonnet 5.6, `high`, M
- Après : S100.
- `modes/zones/son/` : le son (sa forme, son nom, précédent, suivant, Changer, Varier), les huit macros en deux rangées de quatre, « Sculpter » (ouvre le tiroir de S108), puis le motif (Un pas, Swing, Humain ; Sens et Octaves pour un arpège ; Égrener pour les accords). Un pas tenu prend la place du motif (Force, Durée ou Répéter, Chance, ses verrous) ; dans une grande fenêtre, il se montre au-dessus de lui.
- Tout existe : `fenetre/Dock.svelte` (le son, les macros) et `lieux/composer/Panneau.svelte` (le pas, le motif).
- Planches : `compo/Compo`, `CompoMelodie`, `CompoReperes`, `CompoGrand` (leur zone du son).
- Fini quand : ces vues tiennent leur zone ; chaque réglage s'entend et s'annule ; la plus petite fenêtre ne coupe rien ; `make -C mac essais-app` à 0 échec.

### Ce qui se déplie

### S107 · Le mixage : le tiroir, et les tranches des grandes fenêtres : Sonnet 5.6, `high`, L
- Après : S105.
- `modes/tiroirs/mixage/` (`compo/CompoMixage`) : chaque place devient sa tranche (ses effets, ses envois, son pano, son long fader, M et S), puis les deux retours et le général. Et la même chose dans la bande quand la taille dit « tranches » (`compo/CompoMoyen`, `compo/CompoGrand` : le motif en petit, le spectre quand la hauteur le permet, les effets, les trois molettes, le fader). La logique et les composants sont ceux de `lieux/mixer/`. Le morceau des planches n'a pas les chaînes d'effets : pose-les dans ta vue (`donnees.json`, `pistes[].effets`). De S102 : les baisses et les spectres des tranches 8 à 10 arrivent par `baisses_suite` et `spectres_suite`, à lire et à ajouter à `cleDeTelemetrie`.
- À savoir, de S105 : dans la bande, les tranches prennent la place de `<div class="rangee">` dans `zones/pistes/Zone.svelte` (le commentaire « S107 » y est) ; la tête reste. D'ici là, la zone y montre ses places étirées en hauteur. Dans `geometrie.ts`, `disposer` : la largeur devient `t.tranche`, et le menu, la feuille et le glissé suivent. « Mixage » et « Replier » appellent déjà `modes.deplierLeMixage()` et `replierLeMixage()`. Couper et écouter seule : `zones/pistes/gestes.ts`. De S108 : « Sortie », dans le fil du son en grand, déplie déjà le mixage.
- Fini quand : les trois vues tiennent leur zone ; chaque fader, envoi et bascule s'entend et s'annule ; poser, déplacer, retirer un effet aussi ; `make -C mac essais-app` à 0 échec.

### S108 · Le son en grand : Sonnet 5.6, `high`, M
- Après : S106.
- `modes/tiroirs/son/` : ce qu'ouvre « Sculpter ». Le fil du son et les six pages de `lieux/sculpter/pages/`, importées, dans un tiroir qui se déplie du panneau du son et laisse la bande des pistes visible. Pas de planche neuve : les pages se comparent à leurs planches `grille/Sculpter…`, à la tolérance que demande leur nouvelle place, dite. S100 donne au tiroir le rang du haut (1408 × 636 à 1440 × 900), quand les pages étaient faites pour 1408 × 818.
- À savoir, de S106 : « Sculpter » appelle `modes.ouvrirTiroir('son')`, rien d'autre. De S101 : un projet peut n'avoir aucune piste, et `atelier.piste` viser une tranche vide ; les tranches 8 à 10 se sculptent comme les quatre premiers instruments ; `suiveur.source` et `pompe.source` ne sont pas des numéros de tranche (`trancheEcoutee(source)`, `sourceDeLaPiste(tranche)`). Les planches : `grille/Sculpter`, `SculpterSource`, `SculpterFiltres`, `SculpterMouvement`, `SculpterEffets`, `SculpterFut`.
- Fini quand : chaque page s'ouvre, se règle et s'annule dans le tiroir ; `make -C mac essais-app` à 0 échec.

### S109 · Les accords : Sonnet 5.6, `high`, S
- Après : S104.
- `modes/tiroirs/accords/` : ce qu'ouvre la bande d'accords au-dessus de la grille. La palette de la tonalité et la progression de `lieux/accords/`, importées.
- À savoir, de S104 : toucher un accord fait déjà `lieux.choisirAccord(rang)` puis `modes.ouvrirTiroir('accords')` ; le tiroir lit `lieux.accord`, que rien ne remet à `null` à la fermeture, sauf choisir une piste.
- À savoir, de S100 : la place du tiroir est celle de la grille (`modes.taille.tiroirs.accords`), choisie sans planche ; le panneau du son et la bande des pistes restent visibles et vivants. La planche du lieu d'aujourd'hui : `grille/Accord`.
- Fini quand : poser, déplacer, allonger, retirer un accord s'entend et s'annule depuis le tiroir ; `make -C mac essais-app` à 0 échec.

### S110 · Live : Sonnet 5.6, `high`, M
- Après : S105.
- `modes/zones/scenes/` et `modes/zones/live/` : la matrice (huit scènes, huit places), les scènes, « En ce moment », le panneau du live, de `lieux/jouer/`, importés ; dessous, la bande des pistes de S105, où un clic sur une place coupe. Lire y joue le morceau, scène après scène. Pas de planche neuve : la disposition est celle de `compo/CompoStructure`, les éléments ceux de `grille/Jouer`. De S101 : `lieux/jouer/colonnes.ts` (ce que garde une scène) compte encore cinq pistes ; `reglageDeScene(tranche)` donne le réglage de scène d'une piste.
- À savoir, de S105 : en Live, la bande fait déjà ceci : un clic sur une place la coupe (son étiquette le dit), les flèches ne choisissent pas, la scène de la boucle quitte la tête ; M, S, les faders, le menu, le glissé et les places libres restent ; une piste que la scène coupe s'éteint, et sa bulle le dit. « Tout rendre » laisse un fût coupé.
- Fini quand : une scène lancée part à sa mesure, la suivante part seule, les huit pistes se coupent d'un clic ; `make -C mac essais-app` à 0 échec.

### Les contrôleurs, dans l'app

### S111 · Brancher les manettes : Opus 5.6, `high`, L
- Après : S101, S103, S104, S105.
- Dans la fenêtre à deux modes, les rôles de S103 remplacent ceux d'aujourd'hui : l'image que l'app leur donne, leurs actions par `atelier` (une annulation par geste), leurs lumières. Les repères (`compo/CompoReperes`, `CompoGrandMelodie`) : les coins blancs autour des huit pas que tiennent les pads, autour des huit places, et les étiquettes du MiniLab sur le son et les macros. La piste de plus : la feuille de S105 menée par la molette.
- À savoir : `etat/manettes.svelte.ts` et `etat/manettes/` (S71), `FAUX_DUO=1`, `essais/app/faux-ports.ts` (`ouvrirLeDuo`). De S103 : `suivre` et `dUnSeulGeste` ne servent plus ; l'app vide les pas choisis quand la piste change ; l'image ne contient pas le projet. De S104 : tout est dans `ecriture` ; les coins blancs et la moitié de mesure sont déjà dessinés, il suffit de `lieux.manettes` (`apc`, `reperes`), de la page et de l'octave ; en « Toutes », l'écran a 13 ou 25 rangées et les pads tiennent toujours huit notes de la gamme : bâtir l'image avec `new GrilleDeCompo(projet, tranche, { bas: ecriture.grille.bas, octaves: ecriture.octaves })`, jamais avec les rangées de l'écran. De S101 : les choix de `suiveur.source` et de `pompe.source` ne sont pas des numéros de tranche : `trancheEcoutee(source)` et `sourceDeLaPiste(tranche)`. De S106 : dans la zone du son, les étiquettes, les cadres et la molette tenue du MiniLab restent à poser (sa vue `SonReperes` est à 2,66 %, permis 4,5 %). De S105 : `bande.banque` est `live.banque`, le seul état des faders ; `bande.demander(place | null)`, `bande.nouvelle` (`{ place, sorte }`), `bande.montrer(sorte)`, `bande.tenus` (les faders tenus, 0 à 7, 8 pour le général) ; dans `zones/pistes/gestes.ts`, `creer(place, sorte, geste)`, `vider`, `retirer`, `doubler`, `dupliquer`, `deplacer`, `nommer`, `teinter`, `toutRendre`, avec un numéro de geste ; `couper` et `isoler` basculent et n'en prennent pas : comparer d'abord à `estCoupee`, `estSeule` ; jamais `couper` de `lieux/jouer/gestes.ts` sur une tranche de plus. De S108, devant le son en grand : `modes.tiroir === 'son'`, la page dans l'état `sculpter` (`sculpter.page`, `sculpter.page.kit` pour la batterie), le fût `batterie.fut`, une source tenue `sculpter.enMain` ; le DOM porte `.sculpter[data-page]`. De S109 : `lieux.accord` reste posé après la fermeture du tiroir, et la fenêtre d'aujourd'hui ignore les pads de Composer tant qu'il n'est pas `null` (`etat/manettes.svelte.ts`) : la nouvelle regarde `modes.tiroir` ; ouvrir par `modes.ouvrirTiroir('accords')`, choisir par `lieux.choisirAccord(rang)`, agir par `lieux/accords/actions.ts`.
- Fini quand : devant deux faux appareils et le vrai moteur, chaque geste des planches fait ce qu'il dit jusqu'au son ; débrancher en plein geste ne laisse ni note tenue ni pad allumé ; les deux vues tiennent leurs zones ; `make -C mac essais-app` à 0 échec.

### S112 · Les pages Contrôleurs : Sonnet 5.6, `high`, M
- Après : S111.
- `feuilles/manettes/` : Le duo, APC mini, MiniLab 3 refaites d'après `compo/CompoDuo`, `CompoApc` et `CompoMinilab`, dans la fenêtre à deux modes ; les appareils dessinés vivent, comme aujourd'hui. Deux réglages partent de la page Réglages des contrôleurs : « Les pads suivent l'écran » et « Liés » (S103 : une seule piste est choisie partout).
- Fini quand : les trois vues tiennent leur zone ; `make -C mac essais-app` à 0 échec.

### La fin

### S113 · Les raccords, et tout grossir : Opus 5.6, `high`, M
- Après : S104 à S112.
- Ce que les fiches ont laissé hors de leur dossier, une fois ensemble : un commit chacun. De plus : ⌘ + et ⌘ − grossissent l'interface entière et la mise en page suit ; la taille de la fenêtre et son plein écran se retrouvent au lancement ; à l'export piste par piste, les fichiers des pistes 6 à 8 prennent le nom que leur donne le projet (le moteur les nomme `9 Piste 6.wav` à `11 Piste 8.wav`). De S100 : sous 1180 × 760 la mise en page ne se tasse plus, il faut donc borner le grossissement. De S104 : une note posée à chaque image coûte 3,2 à 3,6 ms à 2560 × 1440 (le prix fixe d'une image où quoi que ce soit change, même dans la barre, est de 1,4 à 1,9 ms) : à ramener sous 2 ; avec la bande des pistes de S105, elle coûte 2,5 à 2,6 fois ce prix fixe, pour 3 permis. De S106 : avec trois verrous à 1180 × 760, leur liste défile, et un nom de macro de douze lettres s'y coupe. De S101 : `feuilles/exporter/plan.ts` (les fichiers annoncés) et `periode()` d'`ecrans/pas/partition.ts` comptent encore cinq pistes. De S105 : dans `feuilles/sons`, `titre(tranche)` n'a que cinq pistes (une piste de plus y porte le titre des Accords) ; `ecrans/modulation/fils.ts` lit `voix.pistes[tranche]`, vide pour les tranches 8 à 10 : dans le son en grand, leurs fils se montrent au repos, alors que leurs voix sont dans `magasin.voixSuite` ; sous 1350 de large environ, la valeur d'un fader ne se lit que tant qu'on est dessus. De S108, dans `lieux/sculpter/` : sur Mouvement, à 1920 × 1080 et à 1180 × 760, la glissière « Courbe de l'attaque » couvre les poignées « Maintien » et « Relâche », qu'on ne peut plus saisir (`it.fails` dans `compo-son-en-grand` : le passer en `it` et ôter `POIGNEES_COUVERTES` une fois corrigé) ; la page du fût défile dès 1440 × 900 (470 de haut pour 408) ; dans `Rangee.svelte`, la note et « ⋯ n de plus » se chevauchent sous 85 de haut ; à 1180 × 760, les minima de `tiroirs/son/hauteurs.ts` sont à revoir page par page ; dans `ecrans/sonotheque/sonotheque.svelte.ts`, `FAMILLE_DE_LA_PISTE` et `NOTE_DE_LA_PISTE` n'ont que cinq entrées : « Garder » un son sans origine sur une piste de plus le rangerait dans les kits (lu dans le code, pas essayé). De S109 : `lieux/accords/ecoute.ts` joue toujours sur la tranche 0, où un projet peut ne plus avoir sa piste des accords ; au-delà de la quatrième mesure de progression, choisir un accord ne déplace pas la grille.

### S114 · L'app entière à l'essai, la bascule : Opus 5.6, `high`, L
- Après : tout ce qui précède.
- Les parcours de l'app entière (`essais/app/parcours.ts`) refaits pour la fenêtre à deux modes, avec le vrai moteur : de la carte au WAV, un geste dans chaque zone et chaque tiroir, aux trois tailles, tout au clavier. Puis la bascule : la fenêtre à deux modes s'ouvre par défaut, le menu Présentation rend l'autre. De S100 : hors d'une feuille, Tab échange Compo et Live et ne parcourt plus la fenêtre (Maj + Tab recule encore) : dire par quoi on la parcourt ; le menu garde ses entrées des quatre lieux, qui mènent à Compo, à Live, au son en grand et au mixage : à refaire. De S104 : copier, couper, coller et dupliquer des pas (⌘C, ⌘X, ⌘V, ⌘D) n'existent que dans Composer complet : sans eux dans la grille, ils se perdraient à la bascule. Un défaut de la fenêtre d'aujourd'hui, pas corrigé : `partirDe` de `lieux/composer/composer.svelte.ts` borne l'octave à l'échelon 73 quelle que soit la tonique ; en B, la grille d'une mélodie monte au-delà de la note 127. `make -C mac essais` et `make -C mac essais-paquet` à 0 échec.

### S115 · Retirer la fenêtre d'avant : Sonnet 5.6, `medium`, M
- Après : S114, et **sur ton mot seulement**, quand tu auras essayé la nouvelle.
- Retire `fenetre/`, ce que plus rien n'importe de `lieux/`, les anciens rôles des contrôleurs, leurs vues et leurs essais ; garde ce que la nouvelle fenêtre en importe, rangé à sa place. Des manettes restent `apc.ts`, `minilab.ts`, `palette.ts`, `prises.ts`, `gamme.ts`, `profils.ts`, `teintes.ts` et `types.ts`, dont `compo/` se sert ; `apc.ts` et `minilab.ts` importent encore `vues.ts`, et leurs anciennes lumières partent avec lui. De S109 : si `lieux/accords/` est déplacé, garder ses classes `couleur` et `tous` et le `button` de ses tuiles, dont la mise en page du tiroir dépend ; la tuile « Autre accord » y est recopiée de `Lieu.svelte`. De S108 : les pages et le fil de `lieux/sculpter/` sont ceux du son en grand.

### S116 · Une deuxième batterie : Opus 5.6, `xhigh`, L
- Après : S102, et **sur ton mot**.
- Un kit sur n'importe quelle piste : le moteur, le contrat, le modèle.

## À écouter, à faire à la main

Les sessions mesurent, elles n'entendent pas et ne branchent rien.

- Après S100 : `make -C mac lancer`, puis le menu Présentation. La fenêtre sur le portable, puis sur le 27 pouces en plein écran et agrandie sous la barre des menus : les trois zones, sans rien dedans encore.
- Après S102 : `make -C mac ecoute`, puis `mac/build/ecoute/huit-pistes.wav` : seize mesures à huit pistes. Et une vraie carte son à huit pistes pleines : la charge n'a été que calculée.
- Après S104 à S106 : écrire une mesure de batterie et une mélodie, à la souris ; couper, écouter seule ; ajouter une piste.
- Après S105, S108 et S109 : ajouter une sixième piste et l'écouter avec son premier son (Néon, Basse ronde, Piano élec., Pluck, Lead carré : aucun n'a été écouté à cette place) ; glisser une place, la renommer, la teinter ; « Sculpter » sur le portable puis sur le 27 pouces : ce qui défile ; toucher la bande d'accords et changer un accord sans quitter l'écran.
- Après S111, les deux appareils branchés : les mêmes gestes aux pads. Tenir MUTE et presser des pistes ; une place libre et la molette ; un pas tenu et une touche. La liste de `mac/contrats/MANETTES.md` reste à faire, elle date du premier plan.
- Sur le 27 pouces, qui n'a pas la finesse du portable : les plus petits textes (10,5 px) se lisent-ils ?

## Tes décisions

Ce que les maquettes proposent sans que tu l'aies tranché ; le plan part de la colonne de droite.

| Quoi | Avant | En attendant |
|---|---|---|
| Deux modes, Compo et Live, à la place des quatre lieux et de Simple, Complet | S114 | Les deux fenêtres côte à côte jusqu'à la bascule |
| Une seule batterie | Quand tu veux | Sept instruments et un kit ; une deuxième batterie est S116. Un kick à part se fait déjà avec un son de percussion sur une piste d'instrument |
| Kick, Caisse et Charley ne sont plus des colonnes | L'essai de S105 | Un fût se coupe dans sa rangée ; les scènes gardent ce qu'elles disent des fûts |
| Les boutons de droite de l'APC font ce qui est imprimé, sans Shift | L'essai de S111 | La page de huit pas passe sous Shift et les flèches |
| ► au bout du motif le double | L'essai de S111 | Oui : la copie sonne pareil tant qu'on n'y écrit pas |
| Sur le 27 pouces, deux mesures en grands pads plutôt que les quatre | L'essai de S104 | Deux par défaut, « Voir » donne les quatre |
| ⌘ + et ⌘ − pour tout grossir | S113 | Proposé, pas demandé |
| En Live, les boutons du bas coupent d'un doigt | L'essai de S110 | Oui |
| Isoler un fût depuis l'APC (SOLO et un pad) | Quand tu veux | Choix de S103 : non, la planche ne le dit pas. MUTE et un pad coupe un fût |
| Passer en Live depuis l'APC seule | Quand tu veux | Choix de S103 : aucun bouton ; c'est Shift et le pad 4 du MiniLab, ou Tab. En Live, l'APC seule n'annule pas non plus |
| CLIP STOP seul annule quand on le lâche | L'essai de S111 | Choix de S103 : à l'appui, on ne sait pas encore s'il va servir à effacer |
| ► au bout du motif | L'essai de S111 | Il ne double que si le résultat tient en 64 pas |
| Les quatre mesures en rouleau plutôt qu'en pads | L'essai de S104 | Choix de S100 : sous 20 pixels de large pour un pad |
| Tab échange Compo et Live | S114 | Choix de S100 : Tab ne parcourt plus la fenêtre, Maj + Tab recule encore |
| Le partage des 32 voix | L'écoute de S102 | Choix de S102 : dès qu'une des trois nouvelles pistes joue, chaque piste a quatre voix que les autres ne lui prennent pas ; sinon, la règle d'avant |
| Ce que coupe Break | L'essai de S110 | Le kick et la piste de la tranche 1 (la Basse d'un morceau de la DS) : une basse posée sur une autre piste continue de jouer |
| Une piste de plus écoutée seule | Quand tu veux | Elle fait taire la console DS, son écho compris |
| « + », sous la grille, allonge le motif | L'essai de la grille | Choix de S104 : la mesure de plus redit ce qu'on entendait déjà, le son ne change pas tant qu'on n'y écrit pas ; ✕ ôte la dernière |
| Les mesures se regardent par pages | L'essai de la grille | Choix de S104 : 1-2 puis 3-4, pas de proche en proche |
| Le rouleau s'écrit comme les pads | L'essai de la grille | Choix de S104 : ni outils ni double clic, une seule façon d'écrire |
| « La gamme, Toutes » pour la Basse | Quand tu veux | Choix de S104 : absent, elle écrit des degrés de l'accord |
| Deux chevrons d'octave, à gauche des accords | L'essai de la grille | Choix de S104 : aucune planche ne les a ; sans eux on ne quittait ses huit notes qu'à la molette |
| Le dessin du son, dans le panneau | Quand tu veux | Choix de S106 : la forme que montre la sonothèque, pas les barres des planches |
| Retirer une piste qu'une Pompe ou un suiveur écoutait | Quand tu veux | Choix de S101 : ils reviennent au Kick, leur source par défaut, dans la même annulation ; une Pompe qui suivait les accords pompera donc sur le Kick |
| Dupliquer une piste qui s'écoutait elle-même | Quand tu veux | Choix de S101 : sa copie s'écoute elle-même, pas l'original |
| Sans aucune piste ; à huit pistes | Quand tu veux | Choix de S105 : huit places libres, toutes cliquables ; plus de place libre, et « Dupliquer » grisé |
| Une piste demandée plus loin que la première place libre | L'essai de S111 | Choix de S105 : elle va à la première libre, et la feuille le dit (« ira à la place 6 ») |
| Le premier son d'une piste de plus | L'écoute | Choix de S105 : Néon, Basse ronde, Piano élec., Pluck, Lead carré ; la sorte proposée est la première que le morceau n'a pas, sinon Mélodie |
| Un clic sur une sorte crée la piste tout de suite | L'essai de la bande | Choix de S105 : toucher le nom du premier son crée la piste et ouvre les sons |
| Dupliquer choisit la copie | Quand tu veux | Choix de S105 |
| « Tout rendre » | L'essai de la bande | Choix de S105 : il rend aussi un fût ou un retour écouté seul, mais laisse un fût coupé |
| La valeur d'un fader, dans une petite fenêtre | Quand tu veux | Choix de S105 : sous 1350 de large environ, elle ne se lit que tant qu'on est dessus, à la place du son |
| « Macros », dans « Les faders » | L'essai de S111 | Choix de S105 : le fader de la place 3 est la troisième macro de la piste choisie ; une place libre n'en montre pas |
| La scène de la boucle, en tête de la bande | L'essai de S110 | Choix de S105 : elle ne se montre pas en Live |
| Le son en grand recouvre la grille et le panneau du son | L'essai du son en grand | Choix de S100 et de S108 : la bande des pistes reste ; sa tête redit le son (précédent, suivant, Varier, Croiser, Garder), et « Sortie », dans le fil, déplie le mixage |
| Une page du son en grand qui ne tient pas | L'essai du son en grand | Choix de S108 : elle défile sous une hauteur minimale, plutôt que de se couper |
| Le tiroir des accords ouvert sans accord choisi | L'essai de S111 | Choix de S109 : il prend celui qui sonne à la mesure que montre la grille |
| La teinte du tiroir des accords | Quand tu veux | Choix de S109 : rose, quelle que soit la piste |
| Les accords dans une grande fenêtre | Quand tu veux | Choix de S109 : la disposition du lieu d'aujourd'hui, 1408 de large au plus ; à 2560 × 1440 un grand vide reste dessous |
| La tonalité, depuis la barre | Quand tu veux | Elle se choisit et s'annule mais ne s'entend pas : le moteur ne la lit que pour ce que joue un contrôleur, comme aujourd'hui |

## Lancer la suite

Le pilote de ce plan : la session qui l'a écrit, ou celle à qui tu dis « Lance la suite de `mac/PLAN-COMPO.md` ». Il suit « Lancer la suite » de `mac/PLAN.md` et de `mac/PLAN-INTERFACE.md` (les essais allégés à la fusion, plusieurs pilotes sur `atelier`), avec ceci en plus :

- Le premier commit de S102 (le contrat) se fusionne dès qu'il est poussé et vert : S101 le prend dans sa branche avant de finir.
- Une maquette retouchée : `make -C mac maquettes-compo`, regarder, committer les photos ; la toile se met à jour par `outils/maquettes_compo.py --toile`.
- La consigne d'une session : « Fais la fiche Sxx de `mac/PLAN-COMPO.md` », ce qu'il faut lire d'abord (`mac/CLAUDE.md`, sa fiche, « Les noms convenus », ses planches de `mac/maquettes/compo/`, `modes/LISEZMOI.md` dès qu'il existe), ses fichiers, son « Fini quand », la règle de git, ce que doit dire son message de fin.

- [x] S100 · [x] S101 · [x] S102 · [x] S103
- [x] S104 · [x] S105 · [x] S106
- [ ] S107 · [x] S108 · [x] S109 · [ ] S110
- [ ] S111 · [ ] S112
- [ ] S113 · [ ] S114
- [ ] S115 · [ ] S116
