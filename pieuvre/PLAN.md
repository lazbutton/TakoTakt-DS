# Plan : TakoTakt avec la pieuvre, sur la DS

Une nouvelle ROM : TakoTakt DS tel qu'il est, avec l'interface de la maquette. Elle prend le nom `takotakt.nds` sur ta carte ; celle d'aujourd'hui reste à côté, sous un autre nom.

Ta demande, le 27 décembre 2026 : « je veux que tu fasses un plan avec toutes les sessions pour créer une copie de l'app existante et appliquer les maquettes et mettre cette nouvelle app au nom de takotakt sur ma ds, attention il y a des modifications de la page son en cours il faudra que tu les intègres ».

**La maquette fait foi** : l'artefact « TakoTakt DS · maquette », tes mots « Parfait » compris. 19 fiches en cinq vagues, trois livraisons installables.

## Où on en est (28 décembre 2026, 16 h 50)

- **Les vagues 2 et 3 sont faites, vérifiées et fusionnées** (« continue les fiches », le 28 décembre, avant l'essai de la livraison 1 sur ta DS) : toutes les pages du jeu sont au trait, l'ancien dessin ne sert plus à aucune. 0 échec partout, onze graines de gestes au hasard comprises.
- **P30, le miroir et le groupe, est faite et fusionnée.** L'interface d'aujourd'hui et la nouvelle se suivent dans les deux sens (DS et iPhone), par un essai qui fait tourner les deux programmes l'un contre l'autre (`essais/duel`, dix secondes) ; un chef et un membre jouent ensemble, par la box et sans box, un projet envoyé et ouvert. Il n'y a plus rien de l'ancien dessin dans la ROM : 11,7 Ko rendus. **Pas vérifié : deux vraies consoles, un vrai iPhone.** L'essai compile les deux interfaces sur le cœur d'aujourd'hui : **les appareils installés (version 1264) ont le miroir en version 3 et ne se lisent pas avec celui-ci (version 4)**. La publication d'après doit tout mettre à jour ensemble : les ROM, l'iPhone, la 3DS, la box, l'Atelier.
- **P31, la charge et la mémoire, est faite et fusionnée** : le tour de toutes les pages passe de 84 à **77 ou 78 % au pire**, sans décrochage ; aucune page laissée ouverte ne dépasse 76 ; tout tenu dans Tenir, 74. Chiffres et raisons plus bas. **Pas mesuré : une vraie DS, le Wi-Fi avec du trafic, un sample qui joue.**
- **Dans `main`, en local**, depuis le 28 décembre (« Oui, fusionne ») ; rien n'est poussé. Ce qui se corrige ensuite sur l'interface de la DS part de `main`, dans `pieuvre/`.
- **P32 est faite : `takotakt.nds` est sur ta carte** depuis le 28 décembre à 16 h 46 (« Oui, prépare-la », puis « Elle est branchée »), avec le Lab du même code ; les anciennes, version 1264, à côté (`takotakt-avant.nds`, `takotakt-lab-avant.nds`). Relues après remontage, les 61 autres fichiers identiques. La sauvegarde : `TakoTakt-DS-archives/carte-2026-12-28-16h4554/`. `outils/carte.sh revenir` défait tout.
- **La carte porte les deux ROM de `main`** (`316c9c58`) depuis le 28 décembre à 17 h 17, avec la pieuvre pour icône (« Oui, mets-la ») : `takotakt.nds` `3e43ffe8…`, `takotakt-lab.nds` `97f28427…`. Le Lab des deux premières poses avait un fichier de sa version d'essai (une ligne de journal en plus, sans effet) : les variantes du Lab partageaient leurs objets communs ; corrigé dans `labo/Makefile`, et `carte.sh` compile de zéro.
- **Essayée d'abord sur une copie de ta carte** : tes trente morceaux (versions 4 à 9) ouverts, joués, enregistrés, et huit démarrages entre elle et le Lab.
- **Trouvé avec tes trente morceaux, déjà là dans ta ROM d'avant, corrigé** (« Oui, corrige-le », le 28 décembre) : ouvrir la liste des morceaux pendant que ça joue décrochait une fois, et la première sauvegarde aussi, parce qu'elle fait relire la liste. `stockage_lister` rend maintenant la main au son après chaque fichier, et sur la DS la liste ne se relit plus à chaque visite, seulement quand elle change. Même parcours, 38 morceaux ouverts, 30 enregistrés, avec les deux interfaces : 68 décrochages, puis un seul (ouvrir un morceau qui charge un gros sample). C'est le seul changement de ce chantier dans `source/`. Posé sur ta carte le même jour à 17 h 04 (« Carte branchée », commit `1efb7da8`).
- **La charge avec tes morceaux** : le plus lourd prend 64 % pour le son (57 pour la démo) ; en changeant de page sans arrêt, 83 au pire (au-dessus de la visée, 80), sans décrochage.
- **La ROM a tourné sur ta vraie DS** : tu y as enregistré « Poulpe » à 17 h 03, et le fichier est sain (version 10 : l'ancienne ROM ne l'ouvre plus ; sa version d'avant est dans `carte-2026-12-28-16h4554/`).
- **Le trait et les petits mots se lisent sur ta vraie DS** (« Oui, tout se lit », le 28 décembre) : la question que posait la livraison 1. Pas encore dit : les teintes de deux pistes voisines, le toucher, si le son a craqué, à quoi monte le CPU.
- **La passe** : les 86 états, comparés tout seuls pour 60 % de ce qui y est allumé ; les 49 planches les moins couvertes regardées à côté de la ROM (`essais/passe.sh`), les moments par leur essai. Rien à reprendre ; les écarts sont ceux déjà dits, et la liste des morceaux, qui ne dit ni tempo ni ton (le jeu ne les connaît pas avant d'ouvrir).
- **À décider plus tard, avec la publication** : laquelle des deux ROM `outils/publier_roms.sh` publie (aujourd'hui celle de la racine), et la mise à jour d'ensemble (iPhone, 3DS, box, Atelier).
- Les sessions des fiches sont toutes archivées.
- **Trouvé à la réunion** (une graine de gestes au hasard) : en tournant CUTOFF, RESO, DRIVE, NOISE ou le volume d'un fût, l'écran du haut restait un cran en arrière une fois sur cinq, à l'arrêt. Corrigé ; `./commun valeurs` passe 76 réglages par toutes leurs valeurs.
- **Un choix de P21, à voir** : les enveloppes et les LFO dessinent la vraie forme du son (une montée droite, une chute en courbe, la vraie vitesse), pas les pentes en S de la maquette. Les écrans du haut d'ENV, de LFO et du phare s'écartent donc un peu de leurs planches ; tout le reste y est.
- **Acceptés** (« Les quatre choix me vont », le 28 décembre à 12 h 28) : la flûte écrit l'octave d'un accord quand ce n'est pas la 3 (OCT 4) ; ce qui attend dans Live est en ambre en haut aussi, avec un compte à rebours ; sur Réseaux, CONSOLE SETTINGS et OFF sont en bas (en haut dans le jeu d'aujourd'hui) ; sur Groupe, MIRROR est toujours là (le jeu ne le montre que par la box).
- **La vague 0 est faite**, sur ton « Oui, lance-la ». Tout est sur la branche locale `pieuvre`, partie de `main` (`00a0a159`) ; rien n'est poussé.
- **La vague 1 est autorisée** (« Oui, enchaîne », le 28 décembre) : chaque fiche part dès que ce qu'elle attend est prêt, et tout s'arrête à la livraison 1. La page Son se fusionne dans `main`, en local, dès qu'elle est finie (« Fusionne la page Son dans main dès qu'elle est finie »). Pousser reste à toi.
- **P00 est faite** : la maquette, ses images de référence et ce plan sont dans le dépôt.
- **P01, le crayon, est faite** et fusionnée dans `pieuvre` : l'écran du bas type sort au pixel près, l'iris sans pixel faux, les temps sont meilleurs que ceux de l'essai (tableau plus bas). Elle a tourné en Opus 5.6 et non en Fable : l'app ne l'a pas permis depuis cette session.
- **La pieuvre elle-même** (`poulpe.c`), dont presque tous les dessins se servent, est faite et fusionnée. Deux sessions l'ont écrite en même temps (P01, à ta demande, et P04) ; même image, celle de P04 est un tiers plus rapide : c'est elle qui est gardée (« Oui, garde-la »).
- **P04, les moments cuits, est faite** : les vingt et un, 69 Ko en tout, 5,8 ms au pire (tableau plus bas). Deux ne sont pas cuits : la bouteille et le yo-yo dépendent d'une valeur.
- **P02 est faite et acceptée** (« Oui, elles me vont », le 28 décembre à minuit) : la nouvelle page Son et tout ce qui manquait (le clavier, les projets, les sons de la carte, le groupe, le miroir). 86 états, contre 53 : la maquette couvre toutes les pages du jeu.
- **La page Son du jeu est finie et dans `main`** (`32fdde1c`, en local), la suite entière de la DS et du Lab repassée : 0 échec. Ses sous-pages, ses cases grises et ses noms sont ceux de la maquette. `main` est repris dans `pieuvre`.
- **P03, la copie, est faite** : `takotakt-pieuvre.nds` (`make -C pieuvre`). L'interface est découpée, une page par fichier ; ce qui est sur toutes les pages est au trait et comparé à la maquette (la ligne d'état, la bande, le pied, le rail, les onglets, les cases, les boutons, l'accueil), les moments passent après les gestes, l'écran est en anglais. Les pages elles-mêmes ont encore leur ancien dessin, aux nouvelles teintes, sauf l'onglet FILTER, où l'iris vit déjà : le modèle des fiches d'après. Dans melonDS, elle fait le tour de toutes les pages en jouant, ouvre un projet, passe au Lab et en revient : aucun décrochage. Elle coûte moins que celle d'aujourd'hui sur toutes les pages mesurées (tableau plus bas).
- **P05, la page Pas, est faite** : les cinq pistes, en haut et en bas, comparées à la maquette ; les cinq dessins montrent ce qui joue. **La livraison 1 est prête** : `make -C pieuvre` donne `takotakt-pieuvre.nds` ; quoi regarder, et ce qu'il faut savoir de tes morceaux, est dans `ESSAYER.md`. Rien n'est vu sur une vraie DS.
- **La mémoire a de la marge**, contrairement à ce que ce plan disait : les samples d'un projet ont 2 048 000 octets au plus, il en reste 840 000 au-delà pour le Wi-Fi et le reste, et le passage au Lab rend d'abord la place des samples. La limite devient : **2 800 000 octets libres au moins** (`MESURE=2`, ligne « Memoire » ; 2 889 512 après P05), soit 90 Ko pour la suite.

## La page Son en cours : comment elle entre

Relevé dans son code le 27 décembre au soir ; finie et dans `main` depuis le 28 à 1 h.

- **Le moteur** : un son passe de 40 réglages à plus de soixante (troisième enveloppe, tenue et courbe, second LFO, LFO au tempo, lo-fi, sortes de sub et de saturation…). Le projet passe en **version 10**, les anciens sons gardent leur son.
- **L'écran** : cinq onglets comme avant, mais trois ont des **sous-pages**, en colonne à gauche des huit cases :

| Onglet | Sous-pages | À l'écran du haut |
|---|---|---|
| OSC | une seule ; la sixième case change avec le son (WIDTH, FM ou SUB) | la balance |
| FILTER | une seule ; deux types de plus (24 dB, coupe-bande) | l'iris |
| ENV | AMP, FILTER, PITCH (ou SYNC, ou FM) | les montagnes, les deux autres enveloppes en pointillé |
| LFO | LFO 1, LFO 2 | le bateau, l'autre onde en pointillé |
| MORE | TONE, VOICE | le spirographe |

- Une case que le son n'entend pas est **grise** ; un point sous une sous-page dit que le son s'en sert.

**Ce que le plan en fait :**

1. Le moteur n'est pas recopié : la nouvelle ROM compile le même. Il arrive donc tout seul.
2. **La copie de l'interface (P03) part après elle**, une fois son travail fini et dans `main` : la nouvelle page Son est alors dans la copie dès le départ, rien n'est à reporter à la main.
3. Tout ce qui n'en dépend pas (P00, P01, P02) part sans l'attendre.
4. La maquette montre l'ancienne page Son : P02 dessine la nouvelle, et tu la valides avant qu'elle soit codée.

Si cette session traîne plus d'une journée, la copie part de `main` tel quel et P20 reprend la page Son d'après la différence de `ui.c`.

## Ce que la DS peut encaisser

Mesuré dans melonDS. « L'essai » : la petite ROM du 27 décembre (`maquette/banc-trait/`), six pages de la maquette tracées en C. « Le crayon » : celui de P01, le 28 décembre (`make -C pieuvre/banc`, puis `outils/mesurer.sh pieuvre/banc/banc-crayon.nds`), dont l'image est celle de la maquette (les lettres d'un dessin tombent au pixel le plus proche : jusqu'à un demi-pixel à côté).

| Quoi | L'essai | Le crayon |
|---|---|---|
| Les dessins des six pages, sans leurs lettres, les mêmes traits | 2,3 à 14,8 ms | 2,2 à 13,9 ms |
| Les écrans du bas des six pages, sans leurs lettres | 4,0 à 6,8 ms | 2,9 à 4,9 ms |
| **L'iris de la page Son, entier, ses lettres comprises** | 8,1 ms, sans lettres, avec les traits de la ligne d'état et du pied | **4,3 ms** |
| L'iris qui vit, tous ses réglages qui tournent | | 6,1 ms en moyenne, 7,1 au pire |
| L'iris au plus chargé (les quatre valeurs à 100) | | 8,4 ms |
| **Un écran du bas entier (Son, Filtre), ses lettres comprises** | 20,4 ms | **8,2 ms** |
| La pieuvre cachée (`mini_pieuvre`) ; debout, r = 11 ; la nageuse | | 1,2 ms (0,6 quand elle guette) ; 2,8 ; 1,8 |
| Une case de réglage redessinée, son cadre compris | | 1,1 ms |
| Cent lettres en images | 3,0 ms | 2,4 ms (libellés), 2,8 (noms), 4,6 (valeurs) |
| Trois grands chiffres tracés (le tempo) | | 1,9 ms |
| Envoyer un écran, à un octet par pixel | 1,7 ms | 1,4 ms ; un dessin, 0,9 ; une rangée de cases, 0,3 |
| Un sinus en virgule flottante / dans une table | 25 µs / 1,4 µs | / 0,9 µs |

**Les moments cuits** (P04, le 28 décembre, dans melonDS ; les mots et la place vidée compris, un nom long) : 60,6 Ko de films pour les dix-neuf cuits, 8 Ko de code (de quoi rejouer, la bouteille, le yo-yo), sur les 120 permis ; la pieuvre, 7,9 Ko de code. Une image par pas : neuf par seconde à 140.

| Moment | Images | Taille | En moyenne, ms | Au pire, ms |
|---|---|---|---|---|
| `annonce-coffre` (SAVED) | 12 | 2,7 Ko | 3,8 | 4,6 |
| `annonce-carillon` (la tonalité) | 17 | 3,6 Ko | 5,4 | 5,7 |
| `annonce-balai` (CLEAR) | 14 | 4,9 Ko | 4,9 | 5,3 |
| `annonce-etire` (DOUBLE) | 16 | 1,7 Ko | 3,6 | 3,8 |
| `annonce-copie` (COPY) | 12 | 3,6 Ko | 5,1 | 5,3 |
| `annonce-oups` (OOPS) | 12 | 1,3 Ko | 3,8 | 4,0 |
| `annonce-oeuf` (NEW SONG) | 12 | 2,2 Ko | 3,6 | 4,9 |
| `annonce-casque` (LISTEN) | 17 | 4,4 Ko | 5,0 | 5,1 |
| `annonce-loupe` (MISSING) | 33 | 2,1 Ko | 4,4 | 5,0 |
| `pieuvre-enregistre` (REC) | 16 | 6,5 Ko | 5,3 | 5,5 |
| `pieuvre-attend` (LOADING) | 8 | 2,4 Ko | 4,1 | 4,1 |
| `pieuvre-chut` (MUTE) | 10 | 2,0 Ko | 3,7 | 5,5 |
| `pieuvre-tape` (TAP) | 8 | 1,0 Ko | 4,6 | 4,8 |
| `bocal` (KEPT) | 8 | 1,6 Ko | 3,0 | 3,0 |
| `carton-intro` | 16 | 3,5 Ko | 2,6 | 3,3 |
| `carton-verse` | 16 | 3,6 Ko | 3,2 | 4,4 |
| `carton-break` | 16 | 6,8 Ko | 3,9 | 5,3 |
| `carton-drop` | 16 | 5,9 Ko | 5,1 | 5,7 |
| `carton-outro` | 16 | 1,0 Ko | 2,9 | 3,0 |
| `bouteille` (EXPORT, porté en C) | — | 2,7 Ko | 4,8 | 5,8 |
| `yoyo` (UNDO, REDO, porté en C) | — | 0,9 Ko | 3,2 | 3,3 |

**Les cinq dessins de la page Pas** (P05, le 28 décembre, dans melonDS, leurs lettres comprises) : à l'ordinaire (la démo), et la page pleine (seize pas allumés, sur les trois fûts pour la vague ; soixante-quatre pour l'escargot). Au-delà de 6 ms, ils rendent la main au son au milieu.

| Dessin | La démo | Plein | La première image | Code |
|---|---|---|---|---|
| `tulipes` | 4,0 ms | 5,8 | 7,5 à 11,1 | 2,4 Ko |
| `oiseaux` | 6,1 | 7,9 | 10,3 à 13,5 | 3,7 Ko |
| `grenouille` | 5,3 | 5,4 | 7,6 à 8,4 | 3,5 Ko |
| `vague` | 4,2 | 7,2 | 6,1 à 10,5 | 1,5 Ko |
| `escargot` | 4,2 | 10,4 | 4,4 à 10,5 | 2,2 Ko |

Sans les tampons (`trait/tampon.h`), les mêmes : 4,4 à 11,7 ms à l'ordinaire, 33 pour une vague pleine. Un petit rond coûte 290 µs au crayon (470 avant P31) : c'est le prix des coins. Sa table et ses images prennent 5,8 Ko.

**Les dessins de la vague 2** (le 28 décembre, au banc dans melonDS, lettres comprises, en ms : à l'ordinaire ; au plus chargé) : flûte 5,3 ; 6,4. Poteau 4,1 ; 4,2. Métronome 4,2 ; 4,5. Coucou 4,9 ; 5,2. Galet 5,0 ; 6,4. Nœud 6,2 ; 8,9. Cheffe 8,9 ; 8,9. Ficelle 3,8 ; 3,9. Coquillages 5,6 ; 6,7. Canetons 3,0 ; 4,2. Disques 5,2 ; 6,6. Crayons 4,0 à 5,2. Plume 5,7 ; 7,4. Grande roue 4,9 ; 7,4. Au-delà de 6, ils rendent la main au son en route.

**Les dessins de la vague 3 et de P15** (de même) : balance 4,7. Patineur 3,5 à 5,1 ; 8,8. Spirographe 3,2 ; 7,3. Colline 2,4 ; 3,5. Ampoule 4,0 ; 4,6. Montagnes 5,6 ; 7,8. Bateau 4,8 ; 8,6. Phare 5,4 ; 7,3. Ciel 4,1 ; 5,9. Cactus 5,8. Piano 5,3 ; 6,9. Goutte 5,1 à 6,0 ; 7,5. Ciseaux 4,1 à 5,1. Ruban 2,8 à 4,7 ; 7,8. Kaléidoscope 5,8 ; 7,1.

**La ROM entière** (P03, le 28 décembre, `MESURE=2` : la démo, douze voix, dans melonDS ; le son prend 57 % des deux côtés) :

| Page ouverte | Aujourd'hui : l'écran, en tout, au pire | La nouvelle | Ce qui y reste de l'ancien dessin |
|---|---|---|---|
| Réglages › Lecture | 13,7 %, 76, 78 | **7,2 %, 70, 72** | l'écran du haut |
| Compo › Pas | 20,7 %, 82, 85 | **10,6 %, 73, 75** | les deux écrans |
| … une fois refaite (P05) : Accords ; Basse | | **11,6 %, 73, 76 ; 12,4 %, 74, 78** | rien |
| … Arpège ; Mélodie ; Batterie ; la piste entière | | 12,2 ; 12,8 ; 12,8 ; 12,0 : **74 à 75, 78 au pire** | rien |
| Compo › Accords | 13,7 %, 75, 79 | **10,7 %, 76 au pire** ; la tonalité, 75 | rien (P10) |
| Réglages : Lecture, Pistes ; MIDI ; Projet ; Écran ; Groupe ; Réseaux | 13,7 % pour Lecture, 78 au pire | au pire **75, 75 ; 70 ; 75 ; 74 ; 72 ; 71** | rien (P11, P12, P13) |
| Son › FILTER | 12,0 %, 74, 77 | **12,1 %, 74, 77** | presque rien : l'iris vit |
| … la même, sans que rien ne vive en haut | | **6,6 %, 69, 72** | |
| Live › Jouer | 22,8 %, 84, 87 | **11,0 %, 76 au pire** ; Scènes, 74 | rien (P14) |
| Toutes, l'une après l'autre (`PAGE=9`) | | **11,6 %, 71, 80** | |

- **Dix minutes de promenade** (`pieuvre/outils/promenade.sh`, P05) : toutes les pages, en jouant, quatre morceaux ouverts et enregistrés tour à tour : 79 % au pire. Trois décrochages, chacun à la première écriture d'un morceau pendant qu'il joue ; la ROM d'aujourd'hui, au même scénario, fait les trois mêmes (c'est la carte, un code commun).
- **Un dessin qui vit prend 5 % au plus** (P05) : au-dessus de 5 ms, il fait moins de dix images par seconde (les oiseaux, sept). La charge fait des pointes de cinq ou six centièmes que sa moyenne ne dit pas.
- **Un dessin qui vit prend 5,5 %** (l'iris, dix images par seconde) : il tient dans ce que coûtait l'ancien écran du haut. Un seul instrument à quatorze voix, l'iris ouvert (`MESURE=1 PAGE=2`) : 73 % en tout, 74 au pire.
- **Sa cadence suit la charge** (`ui/cadence.h`) : dix images par seconde au plus ; dès que le reste dépasse la visée moins ce qu'il coûte, il en fait moins, jusqu'à une par seconde, et une seule aussi pendant les trois secondes qui suivent un décrochage. Son horloge ne passe pas 150 à la noire. La démo ne l'a jamais fait ralentir ; le calcul est essayé sur le Mac, pas encore vu à l'œuvre dans une ROM surchargée.
- **Après P31** (démo, 12 voix, melonDS ; page par page dans la note de la fiche) : le tour de toutes les pages, **77 au pire en dix minutes** (78 dans les cinq minutes du pilote), 71 en moyenne, 0 décrochage ; Rëd Blue, 74 ; avec le Wi-Fi de melonDS connecté, sans trafic, 79 : **il ne reste alors qu'un point**. Page ouverte : le piano 76, les autres 69 à 75. 2 848 976 octets libres (55 Ko de moins Wi-Fi allumé) ; le fichier, 777 Ko.
- **D'où vient le gain** : une page qui arrive ne se dessine plus qu'une fois (elle se dessinait deux fois), le rail, les onglets, l'état et le pied ne se refont plus avec elle ; le crayon va 18 % plus vite, au pixel près ; ce qui se refaisait pour rien ne se refait plus.
- **Un choix de P31, à sentir sur la DS** : le dessin d'une page qui arrive est complet tout de suite, puis attend jusqu'à 0,4 seconde avant de bouger. Ce qu'on touche répond comme avant. Il s'ôte d'un nombre (`AMORTI_MAX`, `ui/cadence.h`), pour un point de charge.
- **Pas tenu** : la cheffe reste à 6,5 ms ; au plus chargé, le patineur (7,5), l'escargot de 64 pas (9,3) et le nœud (8,9) passent 7. Ils font moins d'images par seconde, sans charger plus.
- **La mémoire rapide du code est pleine** (120 octets libres) : le jour où le son grandit dans `main`, `CLAUDE.md` dit quoi ôter.
- **Après P30** : 2 855 088 octets libres, 55 Ko au-dessus de la limite ; le fichier, 771 Ko. La charge ne bouge pas.
- **Après la vague 3** : 2 842 320 octets libres, 42 Ko au-dessus de la limite ; le fichier, 784 Ko. Page par page, au pire : OSC 72, FILTER 77, ENV 77, LFO 77, MORE 76, la batterie 77, la vue des sons et le piano 79, Tenir 73 (82, tout tenu), Mixage 76. **Le tour de toutes les pages : 84**, sans décrochage : c'est à P31.
- **La mémoire, après P10 à P14** : 2 862 752 octets libres, 27 Ko de moins qu'aujourd'hui, 62 Ko au-dessus de la limite. L'ancien écran de connexion en a rendu 5. Le fichier : 763 Ko.
- **La mémoire, après P05** : 2 889 512 octets libres contre 2 887 784, soit 1,7 Ko de plus qu'aujourd'hui. Les cinq dessins et les tampons ont pris 24 Ko ; les dessins et les moments compilés au plus court, une feuille de brouillon commune et deux des anciennes polices (la grasse, celle des titres) en ont rendu 14. Mémoire rapide du code : inchangée. Le fichier : 737 Ko.
- **La mémoire, après P03** : 2 900 312 octets libres contre 2 887 784, soit 12 Ko de plus qu'aujourd'hui, tous les moments et toutes les lettres compris. L'interface est compilée au plus court (63 Ko de moins). Il reste une trentaine de Ko d'anciennes polices, et l'ancien dessin des pages, à rendre à mesure qu'elles se refont. Mémoire rapide du code : 31 392 octets, inchangée. Le fichier : 736 Ko contre 665 (la place des écrans n'y est pas).

- **La mémoire rapide du code** : sept petites boucles du crayon y sont depuis P31 (les lettres, les colonnes d'un trait, les ronds, les tampons), 1,2 Ko.
- **La place** : les deux écrans, 96 Ko au lieu de 192. Les lettres, 36 Ko pour huit tailles (la police et les icônes d'aujourd'hui : 50). Le code du crayon et ses tables, 25 Ko ; sa mémoire de travail, 12 Ko. L'iris : 1,7 Ko de code, 0,8 de mémoire.
- **Pas mesuré sur une vraie DS.** melonDS ne compte pas les ratés du cache : un trait debout, qui change de ligne de cache à chaque rangée, y sera sans doute plus lent qu'ici.

Ce que ça impose à toutes les fiches :

- **Les lettres sont des images**, fabriquées par un outil d'après celles des dessins. Seuls les très grands nombres se tracent.
- **Pas de virgule flottante dans un dessin** : des entiers et une table de sinus.
- **Un dessin s'anime à dix images par seconde au plus, pour 6 ms chacune au plus** : environ 6 % du processeur. La lecture prend déjà jusqu'à 76 % avec la démo, et la visée reste moins de 80 % en tout.
- **Jamais plus de 10 ms sans rendre la main au son** (`dessin_pause`) : au-delà de 39 ms, il décroche.
- **Un octet par pixel** au lieu de deux : 5 bits de clarté, 3 de teinte. Cela rend 96 Ko, l'envoi est deux fois plus court, et changer d'accent ne redessine rien.
- **2 800 000 octets libres au moins**, tout compris : tes samples en ont 2 048 000, le Wi-Fi et l'ensemble le reste. Les dessins cuits ont 120 Ko.

## Ce que ce plan tranche

À corriger si l'un te gêne :

- **On ne copie que l'interface**, dans `pieuvre/`. Le son, les projets, le Wi-Fi, l'ensemble et la carte restent un seul code, compilé par les deux ROM. Tes projets s'ouvrent donc dans l'une comme dans l'autre.
- **Sur ta carte** : la nouvelle est `takotakt.nds`, celle d'aujourd'hui devient `takotakt-avant.nds`. Le Lab ouvre la nouvelle. Pendant les travaux elle s'appelle `takotakt-pieuvre.nds` : rien de ce que tu utilises ne bouge avant la fin.
- **L'écran est en anglais**, comme la maquette. Les noms des sons d'usine sont traduits à l'affichage seulement ; tes noms à toi ne changent pas, sans leurs accents.
- **Rien ne change dans les gestes** : mêmes pages, mêmes places, mêmes touches.
- **L'iPhone, la 3DS et l'iPad gardent l'interface d'aujourd'hui.** Conséquence à connaître : il y a deux interfaces à tenir. Une fois la nouvelle en place, ce qui se demande « pour la DS » va dans `pieuvre/`, et n'arrive pas tout seul sur l'iPhone.
- **Ce qui n'existe pas sur la DS n'est pas copié** : la mise à jour de l'app, les rendus en WAV.

## Les livraisons

| Livraison | Ce que tu installes | Après |
|---|---|---|
| **1 · La preuve** | `takotakt-pieuvre.nds` : la page Pas des cinq pistes, la ligne d'état, les onglets. Les autres pages ont encore leur ancien dessin. **C'est toi qui juges sur la vraie DS** : lisible, les traits éteints se voient, les teintes, le son ne décroche pas. | vague 1 |
| **2 · Compo et Live** | Tout, sauf la page Son. | vague 2 |
| **3 · takotakt** | Tout, la nouvelle page Son comprise, au nom de `takotakt.nds`. | vague 4 |

La vague 2 devait attendre ton avis sur la livraison 1 ; tu l'as lancée avant (« continue les fiches », le 28 décembre). Si le trait ne va pas sur ton écran, cela se corrige toujours au même endroit, le crayon.

## Les vagues

| Vague | Fiche | Modèle | Effort | Taille | Après |
|---|---|---|---|---|---|
| **0** | P00 · La maquette entre dans le dépôt | cette session | | S | ton départ |
| | P01 · Le crayon | Fable 5.2 | `high` | L | P00 |
| | P02 · Les maquettes qui manquent | cette session | | L | P00 ; **ton avis** |
| **1** | P03 · La copie | Fable 5.2 | `high` | L | P01, **la page Son dans `main`** |
| | P04 · Les moments cuits | Opus 5.6 | `high` | M | P01 |
| | P05 · Pas | Opus 5.6 | `high` | L | P03 |
| **2** | P10 · Accords | Sonnet 5.6 | `high` | M | P05 (ton « continue les fiches ») |
| | P11 · Réglages : Lecture, Pistes | Sonnet 5.6 | `high` | M | idem |
| | P12 · Réglages : MIDI, Réseaux, Groupe | Opus 5.6 | `high` | L | idem, P02 |
| | P13 · Réglages : Projet, Écran ; le clavier | Sonnet 5.6 | `high` | L | idem, P02 |
| | P14 · Live : Jouer, Scènes | Opus 5.6 | `high` | M | idem, P04 |
| | P15 · Live : Tenir, Mixage | Sonnet 5.6 | `high` | M | idem |
| **3** | P20 · Son : la page, OSC, FILTER, MORE | Opus 5.6 | `high` | L | P02 validée, vague 2 |
| | P21 · Son : ENV, LFO | Opus 5.6 | `high` | M | P20 posée |
| | P22 · Son : la vue des sons, le piano | Sonnet 5.6 | `high` | L | P20 posée |
| | P23 · Son : la batterie, les samples, le grain | Opus 5.6 | `high` | L | P20 posée |
| **4** | P30 · Le miroir et le groupe | Opus 5.6 | `xhigh` | M | vague 3 |
| | P31 · La charge et la mémoire | Opus 5.6 | `xhigh` | M | vague 3 |
| | P32 · La passe, et ta carte | Opus 5.6 | `high` | L | P30, P31 ; **ta carte branchée** |

19 fiches : deux faites ici, deux en Fable, dix en Opus dont deux `xhigh`, cinq en Sonnet. Jamais `max` ; une fiche qui échoue repart un cran au-dessus. Cette session pilote : elle vérifie, fusionne, compile et te montre.

**Le temps** : pas de mesure pour ce plan-ci. Pour comparer, les neuf types du Lab (24 fiches) ont pris cinq heures un quart, la machine presque à eux. Ici, trois moments t'attendent : l'avis sur les maquettes, la preuve sur ta DS, la carte à la fin.

## Les règles

Celles de `CLAUDE.md` valent partout (deux fils, plus de verrou commun, une fiche n'essaie que ce qu'elle touche, la suite entière une fois par le pilote). De plus :

- **La branche `pieuvre`** part de `main`. Une session committe sur sa branche et ne pousse pas ; le pilote fusionne dans `pieuvre`, en local. Pousser, publier, fusionner dans `main` : sur ton mot. Le dépôt est public.
- **`source/`, `labo/`, `ios/`, `3ds/`, `ipad/` ne bougent pas.** Si une fiche a besoin d'un changement hors de `pieuvre/`, elle s'arrête et le dit. `takotakt.nds` d'aujourd'hui doit sortir identique au bit près, avant et après.
- **La maquette se compare toute seule.** P00 garde l'image de chaque état, aux vrais pixels. L'essai rend le même état avec le code de la DS et compte les pixels qui s'écartent : la fiche fixe son seuil avec P01, et regarde les deux images côte à côte.
- **Les règles du dessin** (dans le `LISEZMOI.md` de la maquette) : un cadre dit « la croix est ici », un seul par écran ; un trait dessous dit choisi ou allumé ; ambre en tirets, ça attend ; la couleur dit la piste ; les marges des deux écrans sont les mêmes. L'essai compte les cadres et les pixels dans la marge.
- **Un dessin montre ce qui joue vraiment.** Dans la maquette, plusieurs bougent sur un morceau de démonstration (`musique.js`) : en C, ils prennent les notes, les niveaux et la position du séquenceur.
- **La vue du miroir ne change pas** (`VUE_…`, les champs, les boutons) : l'iPhone doit pouvoir suivre une DS qui a la nouvelle interface, et l'inverse.
- **Une fiche ne touche que ses fichiers.** P03 pose vide celui de chaque page et de chaque dessin ; une fiche remplit les siens.

## Les fiches

### Vague 0 : le crayon et les images

**P00 · La maquette entre dans le dépôt** — cette session
- `build/` est hors de git : un ménage l'emporterait. La maquette, ses dessins, ses outils et le banc du trait vont dans `pieuvre/maquette/`, une image de référence par état dans `pieuvre/maquette/reference/`.
- Ouvre la branche `pieuvre`, y met ce plan et `pieuvre/CLAUDE.md` (les règles d'ici).
- Fini quand : les essais de la maquette passent depuis leur nouvelle place.

**P01 · Le crayon** — `pieuvre/source/trait/`, `pieuvre/outils/lettres.mjs`, `pieuvre/essais/trait.c`
- Le trait lissé en entiers, parti du banc : tirets, points, ronds, cadres, ce qui cache ce qui est derrière, la découpe. Ses jointures propres.
- Les lettres en images, à toutes les tailles de la maquette ; les écrans à un octet par pixel ; les teintes, dont celles des quatre accents.
- La table de sinus, les arcs et les courbes en entiers, et un premier dessin complet en C, l'iris, qui sert de modèle aux autres fiches.
- En plus, sur ta demande : la pieuvre (`poulpe.js` : la tête, les bras, les yeux) en C, une seule fois. P05 et les fiches d'après l'attendent.
- Fini quand : l'iris et les lettres sont ceux de la maquette, et `make BANC=1` redonne les temps du tableau ou mieux.

**P02 · Les maquettes qui manquent** — cette session, **ton avis avant de coder**
- **La nouvelle page Son** : les sept sous-pages, les cases grises, la sixième case d'OSC, les trois enveloppes, les deux LFO.
- La vue des sons quand on range (favoris, étiquettes, tri, recherche, renommer, supprimer, carte absente, vide ou pleine) ; un son du Lab et son onde ; les fûts en samples ; le grain ; la place d'un pas.
- Le clavier, pour nommer et pour la clé d'un réseau ; la liste des projets ; l'envoi au Mac ; tous les états du groupe ; l'écran d'un miroir ; le nuage dans Live.
- Les dessins sont les tiens quand ils existent ; un neuf seulement s'il en manque un, et je te le dis.

### Vague 1 : la preuve

**P03 · La copie** — `pieuvre/Makefile`, `pieuvre/source/ui/`, `pieuvre/essais/`
- Attend que la page Son soit finie et dans `main`.
- Copie `ui.c` et ses six fragments, et les découpe : un fichier par page, pour que les fiches d'après travaillent ensemble sans se gêner. D'abord sans rien changer : la copie découpée passe l'essai d'interface d'aujourd'hui.
- Puis branche le crayon, et refait ce qui est sur toutes les pages : la ligne d'état, la bande, le pied, le rail, les onglets, une case de réglage, l'accueil.
- En attendant leur fiche, les autres pages gardent leur ancien dessin, ramené aux nouvelles teintes : la ROM marche en entier à chaque étape.
- Compile le reste de `source/` en place : le son, la carte, le Wi-Fi, les samples, le passage au Lab.
- Fini quand : la ROM démarre dans melonDS, ouvre un projet, joue, et passe au Lab et en revient.

**P04 · Les moments cuits** — `pieuvre/outils/cuire.mjs`, `pieuvre/source/moments/`
- Les vingt et un dessins qui passent une seconde ou deux ne dépendent presque que du temps : l'outil en cuit les images en traits, la ROM les rejoue et écrit le nom par-dessus.
- MUTE, CLEAR, COPY, DOUBLE, REC, NEW SONG, KEPT, UNDO, TAP, SAVED, LOADING, EXPORT, OOPS, la tonalité, le casque, la charge, et les cinq cartons de scène.
- Fini quand : les vingt et un tiennent dans 120 Ko et chaque image coûte moins de 6 ms.

**P05 · Pas** — les tulipes, les oiseaux, la grenouille, la vague, l'escargot
- Les cinq pistes, le pas et la piste, les pages, la lecture.
- **Livraison 1** : `takotakt-pieuvre.nds`, sa charge mesurée avec la démo, prête pour ta carte.

### Vague 2 : Compo et Live

**P10 · Accords** — la flûte, le poteau. La grille, les degrés, la tonalité, apprendre les accords, ajouter et retirer.

**P11 · Réglages : Lecture, Pistes** — le métronome, le coucou, le galet, la pieuvre qui dirige. Le casque séparé, les voix, le processeur.

**P12 · Réglages : MIDI, Réseaux, Groupe** — la ficelle, les coquillages, les canetons. Les vrais états du Wi-Fi, de la session du Mac, de la veille et du groupe : la maquette les joue, ici ils viennent du réseau.

**P13 · Réglages : Projet, Écran ; le clavier** — les disques, les crayons, la plume. Ouvrir, copier, renommer, supprimer, envoyer au Mac, passer au Lab.

**P14 · Live : Jouer, Scènes** — la grande roue. Les coupures qui attendent, la scène qui part et son carton, revenir, garder, le cycle, le tempo.

**P15 · Live : Tenir, Mixage** — le ruban, le kaléidoscope. Le filtre au stylet, la coupure, le roulement, l'écho, le nuage ; les niveaux et les envois.

**Livraison 2** : le pilote fusionne, passe tous les essais une fois, mesure.

### Vague 3 : la page Son

**P20 · Son : la page, OSC, FILTER, MORE** — la balance, le patineur, l'iris, le spirographe, la colline, l'ampoule
- Pose d'abord la page (les onglets, les sous-pages, les cases et leurs gris) : les trois autres fiches s'y accrochent.
- Reprend les règles de la session de la page Son telles qu'elles sont dans son code : ce qui est gris, ce que la sixième case devient, les noms qui changent avec le son.

**P21 · Son : ENV, LFO** — les montagnes, le bateau, le phare. Les trois enveloppes avec leur tenue et leur courbe, les deux LFO, libres ou au tempo.

**P22 · Son : la vue des sons, le piano** — le ciel, le cactus, la pieuvre au clavier. Les familles, la carte, écouter puis prendre, ranger.

**P23 · Son : la batterie, les samples, le grain** — la goutte, les ciseaux, la loupe. Les modèles de fûts, leurs samples, l'onde et la boucle d'un son du Lab, le nuage, la place d'un pas.

### Vague 4 : `takotakt`

**P30 · Le miroir et le groupe** — une DS nouvelle et un iPhone d'aujourd'hui, dans les deux sens, par les essais à plusieurs consoles. Les pages d'un miroir, dont les touches ne font rien.

**P31 · La charge et la mémoire** — la démo et le plus lourd de tes morceaux, page par page : moins de 80 %, aucun décrochage. Le nouveau moteur du son compte aussi. La place des samples, le passage au Lab et retour. Ce qui dépasse se corrige ici.

**P32 · La passe, et ta carte**
- Chaque état contre sa maquette, chaque geste d'aujourd'hui essayé dans la nouvelle.
- Le mode d'emploi, `CLAUDE.md`, `PROJETS.md`.
- La ROM prend son nom. Essai sur une **copie** de ta carte, puis, carte branchée : l'ancienne renommée `takotakt-avant.nds`, la nouvelle copiée, les sommes relues après remontage, tout le reste vérifié identique.
- **Livraison 3.**

## Quelle page est dans quelle fiche

| Page d'aujourd'hui | Fiche |
|---|---|
| Accueil, ligne d'état, rail, onglets | P03 |
| Pas (cinq pistes, batterie) | P05 |
| Accords, tonalité, degrés | P10 |
| Son : les cinq onglets | P20, P21 |
| Son : la vue des sons, le piano, la carte | P22 |
| Son : fûts, samples, grain ; la place d'un pas | P23 |
| Réglages : Lecture, Pistes | P11 |
| Réglages : MIDI, Wi-Fi, Ensemble | P12 |
| Réglages : Projet, Écran ; le clavier | P13 |
| Live : Jouer, Scènes | P14 |
| Live : Gestes, Mixage, le nuage | P15 |
| Le miroir | P30 |

## Ce que toi seul peux vérifier

- La lisibilité et les teintes sur l'écran de ta DS (livraison 1).
- Le toucher, et si les dessins qui bougent aident ou gênent quand tu joues.
- Le son de la nouvelle page Son : c'est à régler avec la session qui la fait.
