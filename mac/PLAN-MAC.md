# Plan : TakoTakt sur Mac, la nouvelle fenêtre

L'interface à la pieuvre pour l'app Mac, à la souris : écrire, finir un son, mélanger, jouer, et passer un morceau de la DS à l'iPhone et au Mac. 25 fiches (S600 à S661), quatre vagues et une fin, cinq versions à installer.

## Où on en est (29 décembre 2026)

### Vague 3 et la fin

- **Le plan est fini** le 29 décembre à 20 h 30 : ses vingt-cinq fiches sont écrites et réunies. **Installée** le même soir à 20 h 52 (b1f50213), sur ton « Oui, installe-la », tes onze morceaux copiés avant et essayés dans l'app empaquetée, toutes les pages ouvertes : rien ne s'y écrit. Ta DS n'a pas encore la ROM qui reçoit. Rien n'est poussé.
- **La grande passe** (S661), sur la réunion avec l'iPhone : le moteur, 865 essais et 36 des contrats ; 3 069 essais de l'app sans fenêtre ; 149 fichiers devant la vraie app, 1 230 essais ; les trois jeux, 78 programmes. Quinze morceaux à l'octet près comme avant la vague 2. Quatorze essais ont raté en route, tous expliqués et repassés :
  - deux défauts de l'app : les spectres de l'ancienne fenêtre, qu'un correctif du pilote avait éteints (ab21d589) ; l'iPad debout, qui dépassait de 4 points parce que la nouvelle fenêtre change l'ordre des feuilles de style (eea71e8c) ;
  - une course, dite à la session de l'iPhone, qui la corrige : une case touchée moins de 60 ms après une scène ne part pas ;
  - le reste était dans les essais : une liste, un compte, une attente, une place dans un fichier.
- **Le moteur sous les sanitaires**, passé le même soir à 22 h : 849 essais pour la mémoire, 849 pour le temps réel, 0 échec.
- **La base des deux apps** est la réunion du Mac et de l'iPhone (99f847b5). Elle est sur l'iPhone depuis le 29 décembre à 23 h (57e4ffbb), et dans l'app du Mac depuis 23 h 09 (5f68c643, sur ton « Oui, installe-la ») : ce qu'on vient de demander au moteur est retenu jusqu'à sa réponse (`etat/demande.ts`), pour les touchers trop rapprochés, et « lire » tapé juste après avoir ouvert un morceau ne se perd plus (bb5828e2).
- **À savoir** : un export imprimé se compare à un écart, pas à l'octet : le décodeur AAC d'Apple rend deux sons possibles, à −90 dB l'un de l'autre.
- **À trancher par toi** : les lignes « manque » d'`app/src/interface/bureau/RESTE.md`, et trois options des anciennes pages Contrôleurs (la force des lumières, le clavier qui joue toujours la mélodie, les notes ramenées dans la gamme), qui agissent encore mais ne se changent que dans l'ancienne fenêtre.
- **La vague 3 est lancée** le 29 décembre vers 15 h 30, sur ton « C'est parfait ! continue et fini », et la fin (S660, S661) la suit sans autre arrêt. LIVE (S630, S631) par la session de la grille ; les trois colonnes puis les contrôleurs (S653, S632) par celle du panneau, dans cet ordre parce que S632 attend S630 ; la DS qui reçoit (S652) par celle du moteur.
- **S630 est faite** et réunie (f82ede54) : LIVE, les scènes par les bras, et le départ à 8 mesures, que le moteur ne savait pas. Ce que l'écran annonce part à la mesure dite, mesuré. L'iPhone d'aujourd'hui garde ce départ et part à la fin du cycle ; la DS le reçoit à 4. Quinze morceaux à l'octet près comme avant.
- **S653 est faite** et réunie (11f2b6aa, 7f28ac71, a689c171) : DS, PHONE, MAC, et l'écran vers la DS, qui dit bras par bras ce qui se perd avant de partir. Le nom du bouton sur la DS est provisoire (`BOUTON_DE_LA_DS`, `textes/bureau-ds.ts`).
- **S652 est faite** et réunie (f9b1e20d, 2d82b7b9, f62e86be, b134b192) : la DS reçoit un morceau, par sa carte branchée au Mac ou par le Wi-Fi (IMPORT, sur la DS). Le Mac ne remplace jamais rien ; coupée trente-deux fois au milieu, la carte est comme avant. La vraie ROM, dans melonDS, un paquet sur cinq perdu : 530 Ko au bit près en 12 à 15 s, depuis le vrai écran du Mac. Une ROM d'avant envoie toujours à cette app, et cette ROM à une app d'avant. Relue par le pilote : deux sons renommés en chaîne se confondaient, corrigé (fc9cbfad). Pas essayé : une vraie DS et sa carte.
- **S631 est faite** et réunie (48217d08) : le pavé, les bras qu'il touche, les huit effets qu'on tient, les douze vues. Un effet tenu se lâche dans tous les cas essayés ; la relance du moteur est prévue, pas essayée. Une scène lancée dans un morceau part au plus tard à la fin de celle qui joue, même réglée à 8 mesures : la règle d'avant.
- **S632 est faite** et réunie (cd3daeee) : les rôles des contrôleurs mènent la nouvelle fenêtre, avec de faux appareils ; View › Controllers ouvre une page MIDI où les ports sont des numéros qui s'allument. Aucune machine n'est nommée.
- **S660 est faite** et réunie (61dc2c3c, 56984316, 2cad1766, 387247c6, d5bcdc5e) : les réglages en six onglets et l'import de la DS dans la nouvelle fenêtre, qui n'ouvre plus aucune feuille de l'ancienne ; le relevé de l'ancienne, ligne par ligne, dans `app/src/interface/bureau/RESTE.md`, une vingtaine de manques comblés et vingt-sept lignes à trancher par toi ; plus de soixante écrans essayés à six tailles (un mot coupé, une cible sous 24 points, une image de plus de 4 ms : refusés).
- **La version finale de l'iPhone est réunie** (597aa2de, dans aa4561c9). Son app lit les versions 7 et 8 depuis le 29 décembre à 20 h 13 (`LUE_PAR_L_IPHONE` est à 8). Changer le son d'un bras à plugin sur l'iPhone retire le plugin du morceau : son écran le dit, défaire le remet.
- **La passe des trois jeux est faite** : `essais` 21 programmes, `pieuvre/essais` 20, `labo/essais` 37, 0 échec ; les trois ROM sans avertissement ; l'app de l'iPad se lie. `iphone` et `deux_jeux`, au temps réel, ne décrochent que sur une machine chargée.

### Vague 2

- **La vague 2 est écrite** et réunie, lancée le 29 décembre à midi, sur ton « c'est parfait continue » : SOUND (S620, S621) par la session du panneau de droite, MIX puis les plugins à l'écran (S623, S622) par celle de la grille, PRINT puis l'écriture vers la DS (S642, S643) par celle du moteur. Finie et repassée tout entière le même jour à 15 h 20 ; **installée** à 15 h 39 sur ton « C'est parfait ! continue et fini », tes neuf morceaux copiés avant ; dans l'app empaquetée, les ouvrir, les lire et les regarder dans SOUND et MIX n'écrit rien. À 0 échec : les types ; 1 055 essais sans fenêtre (le modèle, la nouvelle fenêtre, l'iPhone, les plugins, PRINT, l'écriture vers la DS) ; 199 devant la vraie app, vingt-deux fichiers ; du moteur, ceux des effets, des plugins, de PRINT, des variations et de l'écriture vers la DS. Quinze morceaux se rendent à l'octet près comme avant la vague. Pas passées : les suites entières (S661).
- **S620 est faite** et réunie (3ae873d0) : SOUND, la chaîne d'un bras et ses vingt-cinq effets ; dans COMPO, ALL SETTINGS et les effets du bras. OSC 1 et OSC 2 ont chacun leur page (huit vrais réglages), ENV en a une de plus, MOD. Un défaut du moteur corrigé au passage : ranger un effet en jouant claquait, et de deux déplacements rapprochés le second se perdait.
- **S621 est faite** et réunie (00f0610c) : MOVED BY, MOVE A SETTING, le ruban pas à pas, HOLD TO COMPARE et ACCEPT, le spectre avant et après les effets. Comparer n'écrit rien et ne s'entend pas ; relier puis défaire rend les mêmes messages, à l'octet. Les gestes au hasard des essais se répétaient au bout de 10 466 tirages : c'est un vrai hasard depuis.
- **S623 est faite** et réunie (71a370f2) : MIX et l'export. Un morceau mélangé avant s'y ouvre sans qu'un octet change, ni au fichier, ni au son. LOW CUT, PUMP, l'égaliseur et GLUE se posent quand on les touche, et s'ôtent rendus au repos. À réunir un jour : les effets en ligne de MIX (toute tranche) et ceux de COMPO (le bras choisi).
- **S622 est faite** et réunie (84365ed7, 01eead1e, 02cebedf) : les plugins dans la chaîne, effets et synthés, leurs huit boutons, leur fenêtre, PRINT, et ce que devient le bras sur le téléphone et la DS. REC écrit ce qu'on tourne dans la fenêtre d'un plugin (ta règle, « Oui, écris-le ») : un bouton hors des huit y entre d'abord ; sans place, les pas ne changent pas. Essayée avec les seuls plugins du dépôt.
- **S642 est faite** et réunie (9ad9a27b) : PRINT. Une boucle en AAC 256 par variation que jouent les scènes (ton choix), effets compris, sans le fader ni les envois : 42 Ko par seconde, environ dix-huit boucles de huit secondes par morceau. Un lecteur de boucles dans le moteur, plutôt qu'un kit de huit tranches. Un kit ne s'imprime pas ; une variation lancée qui n'est pas imprimée joue les voix du bras, sans le plugin. Le format passe en version 8 pour les seuls morceaux qui en portent.
- **S643 est faite** et réunie (bd40604e) : `atelier-moteur --vers-ds` et `versDs`, la règle dans `contrats/VERS-DS.md`. Un morceau repris de la DS y revient à l'octet près ; un autre prend les sons de la DS les plus proches, ses niveaux gardés. L'envoi : S652 et S653.
- **Un synthé en plugin ou un bras imprimé rendait le morceau illisible sur l'iPhone** (versions 7 et 8 du format), jusqu'à sa version du 29 décembre au soir ; le Mac le disait au moment où cela arrive (9b2ba99b : « NOT ON IPHONE YET », et NOT YET à la ligne PHONE). Le jour où il les lit, un seul nombre à changer : `LUE_PAR_L_IPHONE`, dans `modele/ecrire.ts`.

### Vague 1

- **La vague 1 est finie**, réunie et repassée le 29 décembre à 11 h 40, et elle s'arrête là pour ton avis. À 0 échec : les types ; 565 essais du modèle ; 290 sans moteur des deux écrans et de la coque ; 34 du dossier commun, dont mille écritures par deux apps ; du moteur, ceux des variations, des plugins et du synthé ; devant la vraie app, 152 : la nouvelle fenêtre, l'ancienne, les plugins, le double-clic et l'écran de l'iPhone. Pas passées : les suites entières (S661). **Installée** le 29 décembre à 11 h 57, sur ton « Oui, installe-la », tes morceaux copiés avant. Dans l'app empaquetée, ouvrir et écouter chacun d'eux n'écrit rien ; seul un changement s'enregistre.
- **S611 est faite** et réunie (ef480099) : la grille d'un kit, Energy, les fills, un fichier de son lâché sur un fût. Le moteur rend, octet pour octet, ce que la grille montre. ENERGY et les fills restent visibles sous la grille, au lieu d'être derrière PATTERN.
- **S612 et S613 sont faites** et réunies (c8f8a7d9, 4ca8d11a) : la suite d'accords, le motif, le morceau, IDEA, et la banque des 281 sons, qui s'ouvre en 10 ms. Rien d'une idée n'est au morceau avant KEEP. Dans SOUND (S620), il faudra de quoi changer de fût : la grille du kit n'y sera pas.
- **S614 est faite** et réunie (5e85f96f) : LOOP, la bande où l'on joue, REC. Trente et une notes jouées à côté du pas sont écrites au bon pas ; une prise fait un seul « défaire ». `bureau/rec/prise.svelte.ts` et `bras/rec/rec.svelte.ts` sont presque le même code : une correction de l'un se reporte dans l'autre, jusqu'à ce qu'une seule suffise.
- **S650 et S651 sont faites** (605e5dc3, fd1f5ca2) : le dossier « TakoTakt » d'iCloud Drive, sur le Mac et sur l'iPhone. La règle commune est `contrats/DOSSIER.md` : on ne remplace que ce qu'on connaît, et une divergence fait un seul morceau de plus. **Dans la nouvelle fenêtre, un morceau s'enregistre seul**, où qu'il soit ; la version d'avant se garde. Côté iPhone, elle est dans l'app sur ton oui (71eb581f), avec une correction de plus : reprise ici le jour même.
- **S641 est faite** (b0f499a5) : un bras peut porter un synthé en plugin. Au moteur seulement ; l'écran est S622.

### Vague 0

- **La vague 0 est faite** (S600, S601, S602, S610, S640 ; quatre sessions, une heure et demie), réunie dans la branche du plan. Installée dans Applications le 29 décembre, sur ton « Oui, installe-la ». Ton avis : « La taille est bonne ».
- **La nouvelle fenêtre s'ouvre d'office** depuis le 29 décembre, sur ton « Ca n'ouvre pas la nouvelle ». L'ancienne : View › Classic window.
- **Tout grossit avec l'écran** (« Plus grand d'office ») : à 2560 × 1440, la fenêtre a les proportions d'un portable, un tiers plus grande qu'avant. La maquette s'arrêtait plus tôt et laissait du noir.
- **Une image** coûte 1,4 ms de calcul à 2560 × 1440 ; une note posée se voit en 13 ms d'ordinaire, 19,7 au pire.

### À savoir

- **Pas vérifié** : l'écoute, un vrai plugin, un vrai iCloud et un vrai conflit, un vrai contrôleur, une vraie DS, l'app embarquée d'iOS, les suites entières (S661).
- **Écarts décidés en route** : SPACE au lieu de REVERB (il mène parfois l'écho) ; CUTOFF et DECAY de 0 à 100 dans COMPO, comme sur l'iPhone ; six degrés à la basse, ceux du moteur ; GLIDE parmi les réglages du pas .
- **Restent dans la seule ancienne fenêtre**, comme sur l'iPhone : le grain du bruit et du sub, la phase des oscillateurs, l'ordre des deux filtres. À regarder à S660.
- **Un défaut de l'ancienne fenêtre**, laissé tel quel : elle montre l'énergie de la variation écrite, pas de celle qu'on a lancée à la main.
- **À reprendre** : `bras-rec.test.ts` échoue par moments quand la machine est chargée, déjà avec le moteur d'avant.
- **La vague 2 de l'iPhone est prise** (0f8cba3a, le 29 décembre) : une boucle est un type de bras, une case de scène se lance seule (S630 s'en servira). `estEcrite` y est corrigée, dans `bras/pas/ecrite.ts` : une seule définition pour les deux écrans, à la prochaine fiche qui touche à la grille.
- **La branche du plan** réunit `main` et les vagues 0 à 2 de l'iPhone. Elle reste sur ce Mac : aucune session ne pousse.

## Ce que tu as demandé

Le 28 décembre 2026, dans l'ordre :

1. Une nouvelle interface Mac née des maquettes de l'iPhone, « pour que je puisse me partager les projets entre ds, iphone et mac », avec « mes vsts en plus », « un controle un peu plus poussé pour finir les sons », à la souris « et un petit peu avec mes machines ».
2. « Je n'aime pas du tout la page avec l'apc et le mini lab, je ne veux pas du tout voir les machines ».
3. La comparaison avec l'app d'aujourd'hui, puis « Complete la et fais bien en sorte que tout soit comprehensible et fluide a utiliser ».

**La maquette fait foi** : la page jouable « TakoTakt sur Mac » (artefact privé), ses sources (`outils/maquettes_bureau/`, posées par S600) et ses planches (`mac/maquettes/bureau/`). Là où ce plan et elle se contredisent, ce plan a raison : c'est dit dans « Ce qui s'écarte de la maquette ».

## Ce qui existe déjà

Relevé dans le code le 28 décembre 2026.

| Dans la maquette | Dans le moteur et l'app | Il reste |
|---|---|---|
| Huit bras, en ajouter, copier, ôter, changer de type | Oui (`modele/pistes.ts`, S512) | L'écran |
| La grille, copier et coller, le détail d'un pas | Oui | L'écran |
| Les accords, le motif, la batterie, les kits, un fichier sur un fût | Oui (21 sortes d'accord, Energy, Fill, samples) | L'écran |
| IDEA, KEEP, BACK | Oui (`modele/oreille/`) | L'écran |
| Quatre variations, une par scène et par bras | Oui (S510) | L'écran |
| LOOP, et les gestes qui visent des bras | Oui (S511, S513) | L'écran |
| REC | Oui, ses lois (S523) | L'écran |
| Trois oscillateurs, deux filtres, enveloppes, quatre LFO, vingt-cinq effets | Oui | L'écran |
| MOVED BY, un réglage pas après pas | Oui (les fils, les verrous) | L'écran |
| HOLD TO COMPARE | À moitié : l'app sait essayer un son sans l'écrire | **S621** |
| Le spectre d'un bras avant ses effets | Non : le moteur ne dit que ce qui en sort | **S640** |
| Le mixage, le général, l'export | Oui | L'écran |
| Un effet VST, dans sa fenêtre | Oui | L'écran |
| Un réglage de VST à l'écran, pas à pas, mené par un LFO | Non : tout est dans son état | **S640** |
| Un synthé VST à la place du nôtre | Non : l'hôte ne prend que des effets | **S641** |
| PRINT : un bras rendu en son | Non, mais l'export sait rendre les pistes une à une | **S642** |
| Le même morceau sur l'iPhone et le Mac | Le même fichier, oui. Le passage se fait à la main | **S650, S651** |
| De la DS au Mac | Oui, par la carte ou le Wi-Fi | L'écran |
| Du Mac à la DS | Non, rien | **S643, S652** |
| La sauvegarde seule | Non : l'app demande en fermant | **S650** |

## Ce qui s'écarte de la maquette

- **Une variation fait une mesure.** Les quatre se partagent les 64 pas du bras, comme sur l'iPhone. Une phrase de deux mesures en prend deux.
- **Sept bras au choix et une batterie** quand les huit sont pris : c'est la place du moteur, déjà dite pour l'iPhone.
- **Un bras imprimé** est une boucle par variation que jouent les scènes, lue par le moteur et recalée sur la mesure.
- **Le Mac envoie à la DS un morceau allégé**, et l'écran dit quoi avant d'envoyer : cinq bras au plus (un d'accords, une basse, un arpège, une mélodie, une batterie à trois fûts), une seule variation par bras, ni plugin ni effet de l'Atelier. Un bras de trop se choisit ou s'imprime.
- **« Plug-in », jamais « VST »** à l'écran : c'est une marque de Steinberg.
- **Les noms des sons** seront ceux de l'app (281, kits compris), pas les 62 de la maquette.

## Comment ça tient

- **La même app** (`com.takotakt.atelier`), le même moteur, le même fichier `.atelier`. Seule la fenêtre change.
- **`interface/bureau/`** : une seule toile, en vecteurs, comme l'iPhone. Elle lit le morceau et l'écrit par `atelier.regler` et `atelier.faire`. Rien du morceau n'est gardé ici.
- **Elle emprunte à l'iPhone** (`interface/bras/`) la toile, les traits, les teintes, la chaîne du son, les lois de la grille, des accords, des idées et de REC. **Elle ne les modifie pas** : un besoin se dit au pilote, qui voit avec celui de l'iPhone.
- **Les dessins viennent du Pupitre**, tels quels. Rien dans `interface/pupitre/ecrans/` ne se change.
- **L'ancienne fenêtre reste** pendant tout le plan, au menu View. On passe de l'une à l'autre sans arrêter le son.
- **Un réglage de plugin est un réglage comme un autre.** Huit places au registre, de 0 à 1 ; le morceau garde quel bouton du plugin chacune tient. Les LFO, les pas et les molettes savent alors les mener sans rien apprendre.

## Les règles de l'écran

- Noir, sans bord. Un seul cadre : le réglage choisi. Un trait dessous : choisi ou allumé.
- **Ambre et tirets : ça attend la mesure.** En pointillé : proposé, pas encore écrit.
- Une teinte par bras, sur un trait fin. Les dessins restent blancs.
- **La barre en haut, les bras à gauche, le réglage à droite, toujours aux mêmes places.** Le milieu seul change.
- **Aucune machine à l'écran**, ni dessinée ni nommée.
- **Le même mot partout pour la même chose** (WIDTH, REVERB, PUMP…). Pas de phrase, pas d'aide. En anglais, en capitales.
- Tout se fait à la souris seule ; le clavier va plus vite, il ne cache rien. Tirer règle, double-cliquer remet, Échap referme.
- Une cible fait au moins 24 points, sauf les cases d'une grille.

## Les vagues

| Vague | Fiches | Ce que tu installes |
|---|---|---|
| **0 · La fenêtre** | S600, S601, S602, S610, S640 | Tes vrais morceaux dans la nouvelle fenêtre : les bras, la grille, le son à droite. **Arrêt : tu dis si c'est clair et si ça répond.** |
| **1 · Écrire** | S611 à S614, S641, S650, S651 | COMPO entier. Un morceau commencé sur l'iPhone, repris sur le Mac, et retour |
| **2 · Finir** | S620 à S623, S642, S643 | SOUND et MIX, tes synthés en plugin, PRINT |
| **3 · Jouer, partager** | S630 à S632, S652, S653 | LIVE, tes contrôleurs, et l'envoi à la DS |
| **La fin** | S660, S661 | La nouvelle fenêtre s'ouvre d'office |

Trois sessions à la fois au plus, chacune ses fichiers :

| File | Vague 0 | Vague 1 | Vague 2 | Vague 3 |
|---|---|---|---|---|
| **Écrire** | S600, S601, puis S610 | S611, puis S614 | S620, puis S621 | S630, puis S631 |
| **Régler** | S602 (après S601) | S612, puis S613 | S622, puis S623 | S632, puis S653 |
| **Moteur et partage** | S640 | S641, puis S650, S651 | S642, puis S643 | S652 |

La file du moteur ne dépend pas de l'écran : elle part la première, sans attendre le socle. Dans la vague 2, S621 et S622 attendent ce que S640 et S641 ont posé avant.

## Les fiches

### S600 · La base : Sonnet 5.6, `high`, S
- Après : rien. La branche du plan est déjà réunie par le pilote (un seul conflit, `PROJETS.md`).
- La maquette dans le dépôt : `outils/maquettes_bureau/`, ses planches dans `mac/maquettes/bureau/`. **Sans la liste des plugins de la machine** : des noms inventés à la place, le dépôt est public. `PROJETS.md` nomme ce plan.
- Fini quand : les essais de la maquette passent depuis le dépôt, et les types de l'app après la réunion.

### S601 · Le socle : Opus 5.6, `high`, L
- Après : rien ; la maquette se lit déjà. **Committe d'abord la toile et la souris** : tout le reste les attend.
- `interface/bureau/` : la place de chaque chose, de 1180 × 760 à 2560 × 1440 ; la souris (cliquer, tirer, double-cliquer, bouton droit, molette, ⇧) ; le clavier ; le fondu entre deux pages.
- La barre du haut : le nom du morceau, COMPO SOUND MIX LIVE, défaire, refaire, REC, le tempo, la position, la lecture. Un lieu qui n'est pas fait est éteint.
- La colonne des bras : la pieuvre, une ligne par bras, ajouter, nommer, changer de type, copier, ôter, couper, seul.
- View › « New window » et « Classic window », le choix gardé.
- Fini quand : trente morceaux repris de la DS s'ouvrent ; passer d'une fenêtre à l'autre ne coupe pas le son ; 20 000 gestes au hasard, sans erreur ; une image sous 4 ms à 2560 × 1440.

### S602 · Le panneau de droite : Opus 5.6, `high`, M
- Après : S601.
- Le dessin du réglage qu'on tient, et ses réglages dessous : le même objet dans COMPO, SOUND et MIX. On tire sur le dessin ou sur la ligne.
- Dans COMPO, les huit molettes du son ; celles d'un fût sur un kit.
- Fini quand : chaque réglage montré est vrai dans le moteur (un essai les passe tous) ; un geste fait un seul « défaire ».

### S610 · La grille : Opus 5.6, `high`, L
- Après : S601, et la vague 1 de l'iPhone réunie par son pilote (ses lois de la grille).
- **COMPO** pour une mélodie et une basse : cliquer pose, tirer allonge, recliquer ôte ; prendre plusieurs notes, les copier, les doubler, les pousser aux flèches. 1, 2 ou 4 mesures, A B C D, PASTE d'une lettre à l'autre.
- La bande de pas des accords, de l'arpège et de la boucle. Les réglages du pas (VEL, LENGTH, CHANCE, ROLL, NUDGE…), pour toutes les notes choisies à la fois.
- La grille montre **la variation qui joue** : la fenêtre d'aujourd'hui montre toujours A. Par `enPhrase` et `enMesure` (`ecrans/pas/phrase.ts`), et les lois de `bras/grille/loi.ts`.
- Fini quand : tout geste de la planche se fait à la souris seule et se défait en une fois ; une note posée se voit en moins de 20 ms.

### S611 · La batterie : Opus 5.6, `high`, M
- Après : S610.
- Vu sur ton écran : sans sa grille, DRUMS s'ouvre sur du vide, et le nom du kit se coupe (« ROUN »).
- La grille d'un kit : poser, rouler, tirer vers le bas pour adoucir. ENERGY, FILL EVERY, HOLD FOR A FILL, WRITE IT DOWN. Un fichier de son lâché sur un fût.
- Fini quand : Energy et Fill montrent ce que le moteur joue, au pas près.

### S612 · Les accords, le motif, le morceau : Opus 5.6, `high`, M
- Après : S602, S610.
- La suite d'accords (seize au plus), IN KEY et ANY CHORD, BEATS, INVERT, SPREAD, OCTAVE. Le motif d'un bras. Le tempo, le swing, la gamme.
- **IDEA** : ANOTHER, KEEP, BACK, en pointillé tant qu'on n'a pas gardé.
- Fini quand : rien n'est écrit au morceau avant KEEP ; les 21 sortes d'accord sonnent comme leur nom, mesurées en notes.

### S613 · La banque de sons : Sonnet 5.6, `high`, M
- Après : S602.
- Les 281 sons par famille, taper cherche, on entend avant de prendre. VARY, BLEND WITH, KEEP IN YOUR SOUNDS ; les kits, entiers ou fût par fût.
- Fini quand : la liste s'ouvre en moins de 50 ms, et refermer sans choisir rend le son d'avant.

### S614 · REC et LOOP : Opus 5.6, `high`, M
- Après : S611, S612.
- REC sur les lois de l'iPhone (`bras/rec/lois.ts` et `atelier.ouvrirUnePrise` ; `rec.svelte.ts` tient aux doigts du téléphone, il ne se reprend pas) : les notes au pas le plus proche, les réglages pas après pas, une prise, un seul « défaire ». Jouer à la souris dans la bande du bas, ou au clavier MIDI.
- LOOP : CATCH, les tranches, SHUFFLE.
- Fini quand : une prise de quatre mesures se rejoue comme on l'a faite, au pas près.

### S620 · La chaîne : Opus 5.6, `high`, L
- Après : la vague 1.
- **SOUND** : OSC, FILTER, ENV, LFO, puis huit effets qu'on tire pour les ranger. Leurs pages, sur `bras/sound/`. Choisir un effet : EQ, COMP, DIRT, SPACE, ECHO, MOVE.
- De quoi changer de fût pour un kit : la grille de COMPO n'est pas là. Et dans COMPO, sous les huit réglages : ALL SETTINGS, qui mène ici, et les effets du bras, comme dans la maquette.
- Fini quand : ranger un effet en jouant ne claque pas, et ce qui le visait le suit.

### S621 · Ce qui fait bouger, et comparer : Opus 5.6, `high`, L
- Après : S620, S640.
- **MOVED BY** : un clic relie (les LFO, ENV, KICK, VEL), tirer dose. MOVE A SETTING : on clique le réglage à mener. Le ruban STEP BY STEP.
- **HOLD TO COMPARE** : le son d'avant, tant qu'on tient ; ACCEPT fait du son présent le nouvel « avant ». Le spectre, avant et après les effets.
- Fini quand : comparer n'écrit rien au morceau et ne claque pas ; relier puis défaire rend les mêmes octets.

### S622 · Tes plugins à l'écran : Opus 5.6, `high`, M
- Après : S620, S640, S641.
- La liste PLUG-INS, un synthé à la place du nôtre, OPEN WINDOW, les huit réglages à l'écran. **On tourne un bouton dans sa fenêtre, il vient dans les huit.**
- MAC, PHONE, DS : ce que devient ce bras ailleurs. PRINT FOR THE OTHERS.
- Fini quand : tout marche avec le plugin d'essai du dépôt. Les tiens : à toi, à l'installation.

### S623 · MIX et l'export : Sonnet 5.6, `high`, L
- Après : S602.
- Une colonne par bras (PAN, ECHO, REVERB, le fader, M, S), les deux retours, ALL avec son spectre, LOUDNESS, GLUE, PUSH, CEILING. LOW CUT, PUMP et GLUE sont de vrais effets posés d'office, comme ceux d'un kit.
- EXPORT : le morceau, la boucle, les pistes.
- Fini quand : un morceau mélangé dans l'ancienne fenêtre s'ouvre au même son, sans rien y écrire.

### S630 · Les scènes : Opus 5.6, `high`, M
- Après : S610.
- **LIVE** : une ligne par scène, une colonne par bras, A à D dans la case. Lancer une ligne, ou un bras seul. BARS, nommer, copier, monter, descendre, KEEP, départ à la mesure, à 4 ou à 8.
- Le départ à 8 mesures n'existe pas dans le moteur (la mesure, 4 mesures, la fin du cycle) : à y ajouter ici, la file du moteur ayant fini avec lui.
- Fini quand : ce que l'écran dit en attente part à la mesure annoncée.

### S631 · Jouer le son : Opus 5.6, `high`, M
- Après : S630.
- Le pavé FILTER, ECHO, CRUSH, SPACE ; IT TOUCHES, les bras visés ; les huit effets qu'on tient ; les douze vues.
- Fini quand : un effet tenu se lâche toujours, même si la souris sort de la fenêtre ou si l'app passe derrière.

### S632 · Tes contrôleurs, sans les montrer : Opus 5.6, `high`, M
- Après : S614, S630.
- Les rôles d'aujourd'hui (`modele/manettes/compo/`), reliés à la nouvelle fenêtre. L'APC écrit et mène les pistes, le MiniLab joue et règle le son. Aucun fût sur les pads du MiniLab, aucune piste sur ses faders. Le panneau de droite suit ce qu'on tourne ; rien d'autre ne change à l'écran.
- Fini quand : les parcours d'aujourd'hui passent avec deux faux appareils, et l'écran ne nomme aucune machine.

### S640 · Les boutons d'un plugin : Opus 5.6, `xhigh`, M
- Après : rien.
- Huit réglages de plus au module `plugin`, et le morceau garde le bouton que chacun tient (une clé de plus : le format ne change pas de version). La liste des boutons d'un plugin, leur nom, leur valeur en clair, celui qu'on touche dans sa fenêtre.
- De plus : le spectre d'un bras avant ses effets, pour S621.
- Fini quand : un LFO, un pas et une molette mènent un bouton du plugin d'essai, sans marche audible ; sans plugin, les mêmes octets qu'avant ; tout passe par la barrière (`Plugin::franchir`).

### S641 · Un synthé en plugin : Opus 5.6, `xhigh`, L
- Après : S640.
- L'hôte prend aussi les instruments. Un bras en porte un à la place de ses voix : les notes du morceau, du clavier et de l'arpège y vont, son retard se rattrape comme celui d'un effet. S'il plante ou se fige, la musique repart sans lui, comme aujourd'hui.
- Le format passe en version 7, pour les seuls morceaux qui en ont un.
- Fini quand : une note tombe à la trame prévue dans le plugin d'essai ; aucune note ne reste quand on arrête, change de scène ou l'ôte ; l'export rend ce qu'on entend.

### S642 · PRINT : Opus 5.6, `xhigh`, L
- Après : S641.
- Un bras rendu hors ligne, coupé à la mesure, rangé dans le morceau à côté du bras vivant. Le Mac joue le vivant ; qui n'a pas le plugin joue l'imprimé (`modele/compiler.ts`, donc l'iPhone aussi). Un bras changé depuis le dit.
- **Son poids, à mesurer en premier** : quatre mesures à 120 font 2 Mo, et un morceau en porte 6. Essayer la compression du système, présente sur le Mac et l'iPhone, sans rien ajouter. L'écran dit le poids avant d'imprimer.
- Fini quand : imprimé et vivant se confondent à la jointure des mesures près ; refuser un morceau trop lourd ne perd rien.

### S643 · Écrire un morceau de la DS : Opus 5.6, `xhigh`, L
- Après : S600. File du moteur.
- L'import à l'envers : du morceau au `.sds` d'aujourd'hui (version 10), écrit en C et vérifié par le code du jeu (`projet_valider`). Un bras imprimé devient un son du Lab. Et la liste de ce qui se perd, pour l'écran.
- Fini quand : tes trente morceaux font l'aller et retour, et ce que la DS sait en revient à l'octet près ; elle ouvre les autres dans melonDS.

### S650 · Les morceaux et leur dossier : Opus 5.6, `high`, L
- Après : S601.
- **Un dossier « TakoTakt » dans iCloud Drive**, que tous tes appareils voient. L'app y range les morceaux et les enregistre seule ; la version d'avant se garde. Un vieux morceau ailleurs reste où il est.
- La feuille des morceaux : NEW et ses cinq départs, ouvrir, nommer, copier, supprimer (à la corbeille), reprendre de la DS.
- **Changé des deux côtés, on garde les deux**, le second sous son nom et celui de l'appareil. Jamais de mélange, jamais de question.
- Fini quand : une app tuée en pleine écriture ne perd rien ; deux apps sur le même dossier, mille écritures au hasard, aucun morceau perdu.

### S651 · Le même dossier sur l'iPhone : Opus 5.6, `high`, M
- Après : S650, et l'accord du pilote de l'iPhone : c'est son app (`mac/iphone/`, `pont-coque/`).
- **Sur une branche à part, coupée de celle de l'iPhone** : la sienne est publique, celle de ce plan ne l'est pas. Accord de son pilote donné le 29 décembre ; elle entre chez lui sur ton mot. L'écran, dans l'établi (SONG) ; debout, ce sera S540.
- Sans dossier choisi, rien ne change sur l'iPhone, et ses morceaux y restent toujours.
- On choisit le dossier une fois, dans Fichiers ; l'app s'en souvient. Pas de droit iCloud à demander à Apple. Un morceau pas encore descendu le dit et arrive.
- Fini quand : dans le simulateur, un morceau écrit par le Mac s'ouvre, se change et revient. Le vrai trajet : sur ton iPhone.

### S652 · La DS reçoit : Opus 5.6, `xhigh`, L
- Après : S643. **Elle touche au jeu** (`source/coeur/colis.c`, `source/ds/vers_atelier.c`, les prises, `pieuvre/`) : les règles du `CLAUDE.md` de la racine et de `pieuvre/` passent avant celles de `mac/`.
- D'abord la carte : le Mac y copie le morceau quand elle est branchée. Puis le Wi-Fi, le protocole d'aujourd'hui dans l'autre sens : la DS s'arrête de jouer, reçoit, vérifie, range à côté de ses morceaux, sans rien remplacer. Le Mac n'écrit qu'à la console que tu as choisie, sur ton réseau.
- Fini quand : la vraie ROM reçoit dans melonDS, un paquet sur cinq perdu ; coupé au milieu, la carte est comme avant. Sur ta DS : toi.

### S653 · La feuille aux trois colonnes : Sonnet 5.6, `high`, M
- Après : S650, S652.
- DS, PHONE, MAC : où est chaque morceau, lequel est le plus neuf. Envoyer : le pigeon. Vers la DS, ce qui change avant de partir (AS IT IS, NO PLUG-IN, NO EFFECTS, LEFT OUT, PRINTED), et les cinq bras à choisir.
- Fini quand : rien ne part vers la DS sans que l'écran ait dit ce qui se perd.

### S660 · Le tour : Sonnet 5.6, `high`, M
- Après : tout.
- Les réglages de l'app (SOUND, CLOCK AND KEYS, PLUG-INS), la mini-fenêtre, l'iPad, les menus : rien de ce que faisait l'ancienne fenêtre ne manque sans qu'on l'ait décidé. Un tableau le dit, ligne par ligne.
- Les mots, les cibles et la vitesse, aux six tailles.
- Fini quand : le détecteur de mots de la maquette ne trouve rien, et une image reste sous 4 ms partout.

### S661 · La passe : Sonnet 5.6, `high`, M
- Après : S660. La nouvelle fenêtre s'ouvre d'office, l'ancienne reste au menu. Les documents, `PROJETS.md` ; la suite entière, une fois.
- Fini quand : 0 échec, et le paquet prêt à faire, sans le faire.

## Le modèle et l'effort

Le barème de `PLAN.md`. Dix-neuf fiches en Opus, dont cinq en `xhigh` (le moteur, le format, la DS), et six en Sonnet. Une fiche qui échoue repart un cran au-dessus.

## Les essais et la machine

Ceux de `mac/CLAUDE.md`, « La machine », avec trois différences :

- Plus de verrou commun (ton mot du 28 décembre). Deux fils au plus, une app à la fois par session, tout refermer.
- Quatre tailles : 1180 × 760, 1440 × 900, 1920 × 1080, 2560 × 1440. Un seul essai de l'app par écran, court, devant le vrai moteur. La passe entière : S661.
- Les gestes au hasard de la maquette passent sur chaque page neuve.

**Aucun essai ne charge un plugin de ta machine.** Une fiche ne dit jamais « ça sonne » : elle dit ce qu'elle a mesuré. Sur la R4, l'iPhone et tes plugins, c'est toi.

Un message neuf prend un code de cent fois sa fiche (S640 : 64000 à 64099). Le format n'en laisse pas au-dessus de 65535.

## Ce que je te propose de trancher

1. **Le dossier commun est dans iCloud Drive.** Il marche partout, même loin du Mac, et sans rien demander à Apple. L'autre voie, le Wi-Fi direct, demanderait que les deux apps soient ouvertes ensemble.
2. **L'ancienne fenêtre reste au menu** après la fin, jusqu'à ton mot. Elle seule a la page Expert d'un fût, ses 49 réglages, et les pages des contrôleurs.
3. **La branche reste sur ce Mac.** Elle contient ton `main`, qui a 155 commits pas encore sur GitHub : la pousser les publierait. L'essai automatique de GitHub ne la verra donc pas avant ton mot.
4. **Le partage avec l'iPhone dès la vague 1, l'envoi à la DS en vague 3.** Le second demande une nouvelle ROM sur ta carte.

Sans un mot de toi là-dessus, je pars avec ces quatre choix.

## Ce qui peut coincer

- **Ton adhésion Apple** finit le 31 décembre 2026, vu sur ton compte le 27. Le Mac n'en a pas besoin ; S651, sur l'iPhone, oui.
- **Tes synthés en plugin.** Certains demandent une licence en s'ouvrant, d'autres plantent dans un hôte neuf. Le plugin d'essai ne le dira pas : ce sera ton installation de la vague 2.
- **Le poids d'un bras imprimé** (S642). Si la compression ne suffit pas, un morceau n'en portera que deux ou trois.
- **La synchro d'iCloud** ne s'essaie pas ici : deux dossiers sur ce Mac en tiennent lieu, pas deux appareils.
- **Deux plans sur la même app.** L'iPhone continue (sa vague 2) pendant que le Mac avance. Chacun son dossier ; `modele/`, les contrats et `mac/iphone/` passent par les deux pilotes.
- **Le son d'un morceau parti sur la DS** ne sera pas celui du Mac. Le plan garantit ce qui est écrit, pas la ressemblance.

## Hors du plan

Le micro et les entrées son, les plugins au format Audio Unit, un vrai montage audio, l'iPad (il garde l'établi), les pages des contrôleurs.
