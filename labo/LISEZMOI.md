# TakoTakt Lab : le socle, mode d'emploi

Le Lab est une ROM de DS à part : un éditeur de sons, qui enregistre sur la carte des patchs et des samples que TakoTakt DS reprend. Le plan est dans `labo/PLAN.md`, les écrans dans `outils/maquettes_labo.py` (leurs photos : `labo/maquettes/`). Ce fichier dit comment le socle (fiche L00) est fait et comment y poser le reste : **il fait foi** pour les fiches qui remplissent les pages, les vues et les modules. Les en-têtes qu'il cite disent le détail.

Tout est en français (code, commentaires, commits), sauf les textes de l'écran, en anglais, tels que les planches les écrivent.

## Commandes

- `make -C labo` : `labo/takotakt-lab.nds`. `open -a melonDS labo/takotakt-lab.nds`.
- `make -C labo CHARGE=1` : `takotakt-lab-charge.nds`, l'accord d'essai tenu dès le démarrage et la charge du processeur écrite en bas de l'écran du haut, entre la chaîne et le niveau : le tout, `S` le son, `E` l'écran (en %), `D` les décrochages.
- `make -C labo/essais` : les essais sur le Mac, tous, 0 échec attendu. `make -C labo/essais interface && (cd labo/essais && ./interface)` : un seul. Les captures : `labo/essais/captures/<Planche>.png`.
- `make -C labo/essais COEUR=<un autre source/coeur>` : contre le cœur d'une branche pas encore fusionnée.

Aucun des deux Makefile n'a de liste à tenir : un fichier posé sous `labo/source/` est dans la ROM, un `<nom>.c` de `labo/essais/` qui a un `main` est un programme d'essai, un autre est lié à tous. Un fichier retiré disparaît de même.

## Où est quoi

```
labo/
  Makefile                 la ROM : tout labo/source/, ../source/coeur tel quel (-DLABO -DSAMPLES
                           -DNB_VOIX_MAX=32), ../source/ds/dessin.c et images.c ; l'ARM7 de labo/arm7/ s'il est là
  source/
    main.c                 la boucle (celle de TakoTakt DS, sans réseau)
    labo.h                 les numéros des réglages (R_…), les modules de la chaîne, son_t
    modele/                sans libnds
      son.h, son.c         le son en cours, le chemin d'écriture, les gestes, la forme, le poids, la recette
      reglages.c           la table de tous les réglages
      historique.*         les gestes, revenir à une ligne, le son de départ (X), ce qu'on perdrait
      hasard.*             le tirage (RANDOM), dans la famille du son de départ
      phrase.*             posé pour L16 (voir « Ce qui est posé pour d'autres »)
      carte_sons.c         la carte : les sons lus et écrits, les projets lus (ds/carte.h)
    moteur/                sans libnds
      moteur.h, moteur.c   labo_note_on, labo_bloc… ; les prises
      rendu_sample.*       le rendu en sample : une zone après l'autre, la boucle refermée, le niveau, le patch neutre
    ds/                    pour la DS seule
      audio.c              l'horloge, le flux du son, la charge du processeur
      carte.*              la carte : la monter (fatInitDefault) ; le reste est dans modele/carte_sons.c
    ui/
      kit.h, kit.c         les éléments, les cibles, les zones
      pages.h, pages.c     page_t, vue_t ; le rail, la barre, les touches, le stylet, la feuille
      haut.c               l'écran du haut
      clavier.*            le clavier : un nom, deux boutons (les pages qui nomment)
      pages/<page>.c       une page de l'écran du bas
      vues/<vue>.c         une vue de l'écran du haut
  essais/
    Makefile, banc.h, banc.c     le banc : la fausse DS, les invariants, les captures
    modele.c, interface.c        les essais du socle
    historique.c                 200 gestes et revenir à chacun ; X sans clic, les voix de chaque son, une prise
    hasard.c                     5 000 tirages, aucun muet ; `./hasard ecouter` : seize par famille en WAV dans captures/
    rendu.c                      le rendu en sample ; `./rendu voir` : ses chiffres ; `./rendu ecouter` : en WAV dans captures/
    carte.c                      la carte, sur build/carte/ (vidée par `faux_carte_vider`, `faux_carte.h`)
    parcours.c                   de bout en bout, au stylet puis aux touches : le parcours des planches, une prise,
                                 ce qui rate en route, SAVE FIRST
    pages/<page>.c               l'essai d'une page
    faux_<nom>.c                 le faux de labo/source/ds/<nom>.c
```

Les `#include` s'écrivent depuis `labo/source/` (`"labo.h"`, `"modele/son.h"`, `"moteur/moteur.h"`, `"ui/pages.h"`, `"ds/carte.h"`) et, pour TakoTakt DS, depuis `source/` (`"coeur/synthe.h"`, `"ds/dessin.h"`). Les essais ont en plus `"banc.h"`, `<nds.h>` et `"faux_ds.h"` (la fausse DS de `essais/`).

## Les réglages et le son en cours (`modele/son.h`)

**Un réglage a un numéro** (`labo.h`) : les 40 du synthé gardent leur `P_…`, ceux du Lab suivent (`R_REC_…`, `R_STACK_…`, `R_MOTION_…`, `R_CHORUS_…`, `R_SPACE_…`, `R_TONE_…`, `R_PLAY_…`, `R_EXPORT_…`, `R_MICRO_…`), dans l'ordre de la planche « Où va quoi ». Les cinq interrupteurs de PUSH sont des réglages (`R_STACK_ON`… ; `reglage_inter(0 à 4)`). Leur ordre ne change jamais : la recette d'un fichier les garde ainsi.

**La table** (`REGLAGES[]`, `reglages.c`) donne à chacun son nom de case (« CUTOFF »), son titre pour l'écran du haut (« AMP ATTACK »), ses bornes, son départ (celui d'INIT), sa jauge (`JAUGE_PLEINE`, `JAUGE_MILIEU` autour de `centre`, `JAUGE_CRANS`), la loi de son texte et son aide (trois lignes de 24 caractères). `reglage_texte` rend la valeur et l'unité à part (« 552 », « Hz »), `reglage_texte_case` les deux comme dans une case (« 552 Hz », « +8 c »). Les 40 du synthé reprennent les lois de `synthe_texte_valeur`, écrites à l'anglaise ; elles lisent les tables que `synthe_init` calcule : `labo_init()` passe avant tout. Le moins s'écrit « – » (U+2013, que les polices ont).

Les unités de ce qui n'est pas de 0 à 100 : les temps de REC en centièmes de seconde, XFADE et PRE en ms, DETUNE en centièmes, LOW, MID et HIGH en dB signés, les notes en MIDI (60 = C3), TEMPO en BPM ; DECAY, MID AT et la vitesse du CHORUS de 0 à 100 avec une loi (`loi_decay_ms`, `loi_milieu_hz`, `loi_chorus_chz`) ; les choix à nombres par `loi_tours`, `loi_zones`, `loi_tete_ms`, `loi_boucle_ms`, `loi_micro_s`. Les choix sont dans l'ordre des en-têtes des moteurs (`mouvement.h`, `effets.h`).

**Lire** : `son()` (le son en cours), `son_valeur(id)`, `son_lire(s, id)`. **Écrire** : `son_regler(id, valeur)`, et rien d'autre. Il borne (`son_min`, `son_max` : certaines bornes se resserrent d'après le son, la fin d'une prise, LOW sous HIGH), prévient le moteur, marque le son « EDITED » et note le changement pour l'historique. Rend vrai si la valeur a changé.

**Un geste** est tout ce qui change entre `son_geste_debut()` et `son_geste_fin()` : il fait une seule ligne de l'historique (`historique_geste`, appelée à la fin, avec jusqu'à 8 réglages et leurs valeurs d'avant et d'après ; rien si tout est revenu à sa valeur). Le socle ouvre et ferme les gestes lui-même : du stylet posé au stylet levé, et de A appuyé à A lâché. **Une page n'appelle donc que `son_regler`.** Hors d'un geste, `son_regler` en fait un à lui seul. `son_avant(id)` : la valeur d'avant le geste en cours.

`son_sans_objet(s, id)` dit les réglages qui n'ont pas d'objet pour ce son (le tiret de la case) : la largeur sans carré, FM hors du mode FM, MIX sur une prise, l'écart sans unisson, le point de boucle sans boucle. Une règle de plus s'y ajoute, pas dans une page.

**La forme et le poids se calculent** : `son_forme(s)` (un patch tant que la source est faite d'oscillateurs et qu'aucun module de PUSH n'est allumé), `son_poids(s)` en octets (un patch : 64 ; un sample rendu : zones × (tête + boucle) × fréquence × voies × 2 ; une prise brute : ce qui reste entre START et END), `son_texte_poids` (« 654 K », « 1 309 K »).

**Changer de son** : préparer un `son_t` à part (`son_init`, `son_usine(s, prereglage)`, `son_ecrire` qui borne sans prévenir personne, `son_borner`), puis `son_charger(&s, "Cordes loaded")` : le moteur le reçoit, l'historique repart, « EDITED » s'éteint. `son_remettre(&s)` le remplace sans toucher à l'historique (c'est lui qui revient en arrière). `son_nommer`, `son_marquer(false)` une fois enregistré. Une prise gardée : `prise_garder(&prise, &s)` (`modele/prise_cuite.h` : elle garde les échantillons et écrit la source et les réglages de REC proposés), puis `son_charger` ; relue de la carte : `prise_place`, `prise_posee`, la recette, `son_charger`. Une source « prise » dont les échantillons ne sont pas là joue les oscillateurs.

### L'historique, X, le tirage (`modele/historique.h`, `modele/hasard.h`)

**L'historique** garde des sons entiers : revenir à une ligne (`historique_revenir`) rend le son d'avant ce geste, à l'octet, sauf le nom et les réglages du micro, qui n'en sont pas (un réglage du micro ne fait ni ligne, ni « EDITED »). Les 64 derniers gestes, et le départ toujours ; un geste après un retour coupe la suite. Il est celui d'**un** son : `son_charger` le fait repartir. Une prise ne change donc jamais au milieu d'un historique, et tous ses moments, X compris, jouent la même : ce qui se cuit d'elle est recuit d'après les réglages d'alors. D'où la règle pour qui touche aux échantillons gardés (`prise_garder`, `prise_place`) : `sound_perdre` d'abord, `son_charger` aussitôt après, rien entre les deux.

**« EDITED »** compare le son en cours à celui qui a été chargé, ou enregistré depuis : après un enregistrement, `son_marquer(false)`, et l'historique continue (revenir avant l'enregistrement rallume « EDITED »).

**La question avant de perdre** : `sound_perdre("LOADING CORDES", suite)` avant tout `son_charger` que demande l'utilisateur (un son d'usine, un fichier, un tirage, KEEP). Rien à perdre : `suite` est appelée tout de suite. DROP l'appelle ; SAVE FIRST ouvre l'enregistrement et la garde en attente : une fois le son enregistré (et rendu d'abord s'il le faut), le bouton plein de SAVED, CONTINUE à la place de NEW SOUND, la reprend, puis ramène à la page qui la demandait ; sortir d'EXPORT l'abandonne (`sound_attente`, `sound_reprendre`, `sound_abandonner`). `suite` peut donc être appelée d'une autre page que la sienne : elle l'ouvre si elle y tient ; **B referme la feuille sans rien perdre** (la feuille dit « non » pour B comme pour son bouton : une feuille dont le « non » détruit quelque chose regarde `keysDown() & KEY_B`). PLAY changé seul ne pose pas la question. Une feuille qui écrit autre chose en haut entoure ses `haut_dire` et `haut_vue` de `haut_garder()` et, dans sa réponse, `haut_rendre()`.

**X tenu** : `historique_entendu()` est le son qu'on entend (le départ sous X, sinon `son()`) ; qui fait rejouer le direct lui donne celui-là. Un réglage changé sous X change le son en cours et s'entend au lâcher.

**Le tirage** : `son_t s = *son(); hasard_tirer(&s, &graine); son_charger(&s, "Random rolled");`, la graine gardée par la page (et semée d'une horloge). Il croise des sons d'usine de la famille du départ et les écarte un peu ; il garde le jeu, la glisse, le pano, PLAY, EXPORT et le micro, éteint PUSH et revient aux oscillateurs. Ses planchers sont en tête de `hasard.c`.

**La recette** (`son_recette_ecrire`, `son_recette_lire`) : ce que le fichier `.son` garde du Lab en plus du patch et du nom, soit la source, la longueur de la prise et les réglages de REC, PUSH, PLAY et EXPORT (pas ceux du micro, qui sont à la machine). Versionnée ; une recette abîmée est refusée sans toucher au son, une plus courte laisse le reste à son départ.

**Ajouter un réglage** : son `R_…` à la fin de `labo.h` (avant ceux du micro s'il va dans la recette : alors `RECETTE_VERSION` monte et l'ancienne se relit), sa ligne dans `REGLAGES[]`, son module dans `reglage_module` ; l'essai du modèle vérifie la ligne. C'est un fichier commun : à demander au pilote, pas à faire dans une fiche de page.

## Le moteur (`moteur/moteur.h`)

Le Lab joue la piste 0 du synthé (`PISTE_LABO`), en un seul instrument, au processeur normal. **Les pages ne parlent pas au synthé** : elles écrivent le son en cours, qui appelle `labo_son` (tout un son) ou `labo_regler` (un réglage). Pour jouer : `labo_note_on(note, vélocité)`, `labo_note_off`, `labo_relacher`, `labo_silence`. `labo_muet(true)` fait taire le Lab (le micro ouvert, le rendu) : c'est à qui ouvre le micro ou lance le rendu de l'appeler.

Faire entendre un autre son sans toucher au son en cours (X tenu, l'écoute d'EXPORT) : `labo_son(&autre)`, puis `labo_son(son())`.

**`labo_son` ne claque pas** : si quelque chose sonne, il calcule d'avance 8 ms de l'ancien son, remet le synthé où il en était et passe au nouveau par un fondu (le même sur ce que garde l'écho). Les notes tenues prennent les voix du nouveau son (la pile, l'unisson, Poly ou Mono) sans repartir de leur attaque. Un `labo_sample` donné juste après `labo_son` est dans le fondu. Le prix : 8 blocs du synthé calculés d'un coup, et 35 Ko.

`labo_bloc` calcule un bloc (`BLOC` trames stéréo, 16 bits), dans cet ordre : la phrase (`phrase_bloc`), ce qui écarte le son pour ce bloc (le mouvement), `synthe_bloc`, ce qui passe sur le bloc (les effets), puis l'écoute et le niveau pour l'écran. Pour l'écran : `labo_niveau()` (la crête depuis la dernière lecture), `labo_ecoute(&fin)` (les 1024 dernières trames sorties, en anneau), `labo_voix()`.

**Les prises.** Ce que d'autres fichiers ajoutent au calcul est branché dans `moteur.c`, et nulle part ailleurs, d'après ce que leur fichier définit ; sans lui, le socle se compile et la prise ne fait rien :

| Prise | Fiche | Reconnue à | Ce que fait le moteur |
|---|---|---|---|
| STACK | L05 | `PILE_MAX` (`synthe.h`, sous `LABO`) | `synthe_pile` à chaque réglage de STACK |
| MOTION | L05 | `moteur/mouvement.h` | `mouvement_regler` (la boucle : EXPORT › LOOP), `mouvement_bloc` avant chaque bloc |
| CHORUS, SPACE, TONE | L03 | `moteur/effets.h` | `effets_regler`, `effets_boucle`, `effets_bloc` après chaque bloc, `effets_vider` quand le Lab se tait |
| Le lecteur de sample | L01 | `SAMPLE_ZONES_MAX` (`sample.h`) | `labo_sample(sample)` ; les oscillateurs reviennent pour une source d'oscillateurs |
| La prise cuite | L20 | `labo_cuire` (un pointeur, que pose `modele/prise_cuite.c`) | appelée quand un son à prise arrive et quand un réglage de REC change : à elle d'appeler `labo_sample` |
| La phrase | L16 | `modele/phrase.c` | `phrase_bloc` avant chaque bloc |
| LEVEL Auto | L22 | | `labo_gain_auto(gain)` : le gain mesuré, sur 4096 ; le rendu l'appelle lui-même |

Le micro (L04) n'a pas de prise : la page Record appelle `labo_muet` et, dans sa `tache`, `micro_avancer()`.

**Les voix** : le direct part de `VOIX_DIRECT` voix (14, celles d'un projet à un instrument de TakoTakt DS), le garde-fou du processeur (`synthe_garde_fou`, appelé chaque demi-seconde par `ds/audio.c`) en ôte ou en rend. Le rendu les prend toutes (`synthe_limiter_voix(NB_VOIX_MAX)`).

**Le rendu** (`moteur/rendu_sample.h`, qui fait foi) : `rendu_commencer(&son)`, `rendu_avancer()` à chaque image tant que `rendu()->etat == RENDU_EN_COURS`, `rendu_annuler()`, `rendu_oublier()` ; `rendu()` dit la zone, la note, l'avancée, le temps qui reste, le poids ; `rendu_note_zone` et `rendu_derniere_zone` donnent les zones d'après LOW, HIGH et ZONES (de C1 à B4 en quatre : G1, G2, G3, G4).

- **Ce qui se rend** : un son poussé seulement. Faux pour un patch, une prise que rien ne pousse (elle sort telle quelle), un son trop lourd, ou si la mémoire manque.
- **Fini** : `rendu_sample()` et `rendu_patch()` vont ensemble. Le patch est neutre ; il garde du son le volume, le pano, l'écho, la glisse, le jeu, la relâche et la vélocité, qui ne sont donc pas dans le sample. Le volume monte si les crêtes ne tenaient pas dans 16 bits. `rendu_couture()` : la boucle s'est refermée seule, par un fondu, ou il n'y en a pas.
- **Il ne vaut que pour le son rendu** : `rendu_de(&son)` le dit (le patch, la source et sa prise, REC, PUSH, EXPORT, la vélocité ; ni le nom, ni le reste de PLAY). Dès que le son en cours n'est plus celui-là (un réglage, un retour dans l'historique, un autre son), le socle l'oublie, à l'image même (`ui_tache`) : une page n'a pas à y penser.
- **Pas toujours de boucle** : un son qui s'éteint tout seul (AMP S à 0, une prise sans boucle) donne des zones à `boucle` 0, la tête prend toute la place ; une page qui dit « loops at 4.0 s » lit `zones[0].boucle`.
- **La boucle s'écarte d'un rien de LOOP** (3 % au plus ; pour une prise, de la moitié à un peu plus), pour que la note y tombe juste ; la tête prend la différence, et le poids reste celui de `son_poids`, à l'octet.
- **Avant de rendre** : `rendu_duree_s(&son)` (« ABOUT 10 S TO RENDER » : une estimation) et `rendu_lfo(&son)` (la vitesse du LFO dans la boucle, en millièmes : à dire hors de 950 à 1050). **Pendant** : `rendu_barres()`, l'onde de la zone en 120 traits.
- **LEVEL Auto** : à la fin, le rendu donne au direct le gain qu'il a mesuré (`labo_gain_auto`) ; `rendu_oublier()` le reprend. Le socle le fait dès que le son change ; une page, si le sample ne sert plus avant.
- **Pendant un rendu, le synthé est à lui** : `labo_son`, `labo_regler`, les notes et `labo_silence` ne font rien, et le direct reprend `son()` à la fin. Il a ses propres fonctions dans `moteur.h` (`labo_rendu_…`), que rien d'autre n'appelle.
- **Par tranches** : sur la DS, une tranche dure 20 ms ; sur le Mac, 240 blocs. Les trois premières ne calculent rien (le flux se vide du dernier son).

## La carte (`ds/carte.h`)

`modele/carte_sons.c` est la même sur la DS et sur le Mac ; seul le montage diffère (`ds/carte.c`, `essais/faux_carte.c` : `build/carte/`, absente avec `faux_carte(false)`).

- **Lister, rouvrir** : `carte_lister` lit les en-têtes de `takotakt/sons/`, triés par nom ; `carte_charger(fichier, &s)` prépare un `son_t` sans toucher au son en cours (la prise gardée, elle, est remplacée). Une page qui charge par-dessus des changements passe par `sound_perdre`, puis `rendu_oublier`, puis `son_charger`.
- **Enregistrer** : `carte_ecriture(&s)` dit ce qui partirait (un patch, la prise telle quelle, le sample d'un rendu fini, ou « à rendre ») ; `carte_enregistrer` l'écrit à côté puis le renomme. Un son de ce nom est remplacé : `carte_cible` le dit avant, pour demander.
- **La recette** : après celle du modèle, la carte ajoute d'où vient le son (FROM) et, pour un sample rendu, le patch d'origine (le fichier porte le patch neutre) : un sample rouvert se recalcule comme avant.
- **Un rendu fini** ne s'écrit que s'il est celui du son (`rendu_de`) : retouché depuis, il est « à rendre », même au même poids.
- **Écrire fige l'écran**, et chercher si un nom est pris aussi (chaque fichier s'ouvre) : la page SAVE montre « Saving… » trois images avant (la ROM dessine un écran par image et l'envoie à la suivante). Le son, lui, se remplit entre deux blocs.
- **Lire des fichiers peut faire décrocher le son** : on liste à l'arrivée sur la page et après un geste qui change la liste, jamais à chaque image.
- **Les projets de TakoTakt DS** : `carte_projets`, `carte_projet`, en lecture seule.

**Le clavier** (`ui/clavier.h`) : `clavier_ouvrir(nom, &demande)` ; la page lui passe `dessiner`, `toucher` et `touches` tant que `clavier_ouvert()`. Ses boutons : CANCEL (B) et le plein (`valider`), qui n'a pas de cible tant que le nom est vide.

## L'écran du bas

```
  0 – 21     le rail : les pages du lieu (un mot chacune, la page ouverte soulignée ;
             dans PUSH, un point au-dessus d'un module allumé)
 23 – 161    la page (PAGE_Y à BARRE_Y − 1) : en général un graphe en haut
             (GRAPHE_X, GRAPHE_Y, GRAPHE_L, GRAPHE_H : 8, 28, 240 × 68) et des cases en bas
162 – 191    la barre : les cinq lieux (SOUND, SYNTH, PUSH, PLAY, EXPORT), le bouton de lecture
```

Le socle dessine le rail, les cases et la barre, et tient les gestes communs, pour que toutes les pages les aient pareils :

| Geste | Ce qu'il fait |
|---|---|
| La croix | d'une case à l'autre ; le cadre blanc suit |
| A tenu + croix | règle la case : ← → ±1, ↑ ↓ ±10 (un seul geste jusqu'à A lâché) |
| A seul | sur une case à crans : le choix suivant ; sinon l'interrupteur de la page ; sinon son bouton plein |
| Le stylet sur une case | la donne à la croix ; sans glisser sur une case à crans : le choix suivant ; en glissant : la règle (à droite ou en haut : plus) |
| B | d'une sous-page à la page du rail qui a son rang |
| L, R | le module d'avant, d'après, dans l'ordre de la chaîne (OSC … AMP, STACK … TONE) ; hors de la chaîne, R va au premier, L au dernier |
| SELECT | le lieu suivant ; un lieu retrouve sa dernière page |
| X tenu | le son de départ (`historique_ecouter_depart`), et le bandeau du haut |
| Y tenu | l'accord d'essai (`phrase_essai`) |
| START, le bouton de lecture | la phrase (`phrase_lancer`, `phrase_arreter`) |

Une page qui veut une touche pour elle la prend dans `touches` (voir plus bas) : le socle ne la voit plus.

## Le kit (`ui/kit.h`)

Les huit gris (`K_NOIR`, `K_NUIT`, `K_FOND`, `K_FILET`, `K_MARQUE`, `K_SECOND`, `K_TEXTE`, `K_BLANC`), les six polices sous leur lettre des maquettes (`F_CAP` 'c', `F_PETITE` 'p', `F_TEXTE` 't', `F_FORTE` 'f', `F_TITRE` 'ti', `F_GRANDE` 'g'). Rien d'autre : ni couleur, ni police hors de là.

**Recopier une planche** : les mesures d'`outils/maquettes_labo.py` sont en pixels de la DS et se reprennent telles quelles. `t(x, y, 'c', SECOND, "…")` devient `k_texte(x, y, F_CAP, K_SECOND, "…")` : y est **le haut des capitales**, comme là-bas (`tc` : `k_texte_centre`, `td` : `k_texte_droite`). Attention : `P.tx(x, yb, …)` compte depuis la ligne de base ; le plus souvent il est écrit `P.tx(x, y + CAP['c'], …)`, soit `k_texte(x, y, …)`. `hl` : `k_filet` ; `P.rect` : `d_rect` ; `cadre` : `d_cadre` ; un trait en tirets : `k_tirets` ; un tracé : `d_ligne` de point en point. Dans un graphe (`P.dessin(8, 28, 240, 68, …)`), les points sont comptés depuis son coin : ajouter `GRAPHE_X` et `GRAPHE_Y`.

**Les éléments**, chacun avec sa zone et sa cible :

- `k_cases(ids, n, y0, focus)` : les cases (52 × 27 tous les 60 × 29, quatre par rangée, huit au plus), le cadre de la croix, la jauge, le tiret d'une case sans objet. **Le socle les dessine et les règle pour toute page qui donne sa liste** (`page_t.cases`) : une page n'a rien à faire pour ses cases.
- `k_jauge` : une jauge seule (pleine, autour du milieu, à crans).
- `k_poignee(id, x, y, plein)` dans la zone du graphe, et `k_poignee_cible(id, x, y)` à chaque passage : un carré de 7 qu'on attrape (9 et un cadre en pointillés tant que le stylet le tient) ; plein pour celui qu'on règle.
- `k_bouton(id, x, y, l, h, texte, style)` : `BOUTON_PLEIN` (un seul par écran : ce qui engage), `BOUTON_CONTOUR`, `BOUTON_POINTILLE` (impossible ici : pas de cible).
- `k_inter(id, x, y, allumé)` : l'interrupteur d'un module de PUSH (28 × 22, à 220, 27).
- `k_ligne(id, x, y, l, h, gauche, sous, droite, marque, focus)` : une ligne de liste ; `MARQUE_PLEINE` (un sample, ou ce qui est chargé), `MARQUE_CREUSE` (un patch).
- `k_onglet(id, x, y, l, h, texte, choisi)` : un choix au-dessus de la page (les familles, les phrases, AMP | FILTER).
- La feuille (`feuille_ouvrir`, `pages.h`) : une question, trois lignes, deux boutons ; elle prend la place de la page jusqu'à la réponse (au stylet, A : oui, B : non), puis appelle `reponse(oui)`.

**Les cibles.** Tout ce qui se touche est une cible (`k_cible(genre, id, x, y, l, h)` ; les éléments du kit déclarent la leur). Elle fait au moins 24 × 22 : le kit l'agrandit autour d'un dessin plus petit (un bouton de 18 de haut), sans sortir de la page. Deux cibles ne se recouvrent pas, sauf les carrés d'un graphe (le plus proche du stylet gagne) et une `CIBLE_SURFACE` (une surface où le stylet glisse, sous ce qu'elle porte). Les genres : `CIBLE_BOUTON`, `CIBLE_INTER`, `CIBLE_LIGNE`, `CIBLE_ONGLET`, `CIBLE_POIGNEE`, `CIBLE_TOUCHE`, `CIBLE_SURFACE` ; `CIBLE_RAIL`, `CIBLE_LIEU`, `CIBLE_LECTURE` et `CIBLE_CASE` sont au socle. Les cibles se déclarent **à chaque passage de dessin**, redessiné ou non.

**Les zones.** Un élément ne se redessine que si sa signature a changé : `if (k_zone(K_CLE(n), signature)) { k_effacer(x, y, l, h); … }`. `n` est un numéro propre à la page ou à la vue (ceux des éléments du kit et du socle sont ailleurs) ; la signature se fait avec `sig(h, v)` et `sig_texte(h, t)` de `dessin.h`, de nombres seulement : un texte ne se fabrique (sprintf) que pour redessiner. Le fond est noir partout : un élément efface son rectangle puis se dessine, et ne dessine rien hors de lui. `dessin.c` garde 192 zones par écran : au-delà, celles de trop se redessinent à chaque image.

## Remplir une page

Un fichier `ui/pages/<page>.c`, posé par le socle avec sa signature (`page_t`, `pages.h`) et inscrit par `PAGE()`. Ce qu'il porte déjà et qui ne change pas : son nom, son lieu, son rang dans le rail et son mot, la source pour laquelle elle y est (`POUR_OSC` et `POUR_PRISE` : OSC et REC se partagent le premier rang de SYNTH), son module dans la chaîne, sa vue du haut, la liste de ses cases. Une sous-page (`rail` nul : Record, From a project) s'ouvre par `page_ouvrir("record")` sous le mot de la page du rail qui a son rang ; B en revient. `push_accueil` est hors du rail (`RANG_AUCUN`).

Ce que la fiche écrit, tout facultatif :

- `ouvrir()`, `fermer()` : la page arrive, s'en va.
- `tache()` : à chaque image, avant le dessin. **Tout ce qui avance est ici** (un compteur, une animation, le micro, le rendu), jamais dans `dessiner`.
- `dessiner()` : son dessin entre `PAGE_Y` et `BARRE_Y − 1` (le socle l'y découpe), par zones et par les éléments du kit. Appelée à chaque passage, et deux fois de suite par l'essai : elle ne change aucun état.
- `toucher(const stylet_t *s)` : le stylet sur une cible qui n'est pas au socle, ou dans le vide de la page. `s->phase` (`STYLET_POSE`, `STYLET_GLISSE`, `STYLET_LEVE`), `s->genre` et `s->id` (la cible prise au posé, qui le reste jusqu'au levé), `s->x`, `s->y`, `s->x0`, `s->y0`, `s->dedans`. Un bouton : `if (k_appui(s, CIBLE_BOUTON, MON_BOUTON)) …` (levé là où il s'était posé ; A seul fait le même appui sur l'interrupteur ou sur le bouton plein). Une poignée : régler à chaque `STYLET_POSE` et `STYLET_GLISSE` (envoyé à chaque image tant que le stylet est posé, qu'il ait bougé ou non) d'après `s->x`, `s->y` ; le geste est déjà ouvert, et se ferme tout seul au levé. Si la page change ou si une feuille s'ouvre pendant le contact, la page n'en reçoit plus rien.
- `touches(appuyées, tenues, lâchées)` : avant le socle ; rend le masque des touches qu'elle prend (`KEY_…`). « appuyées » compte la répétition de la croix. Une page de liste y prend la croix et A ; les autres n'en ont pas besoin.

L'exemple le plus court est une page de PUSH posée par le socle (`ui/pages/push_stack.c`) : ses cases, son interrupteur dessiné par `k_inter`, basculé dans `toucher` par `k_appui`.

Le dessin d'un graphe tient en une ou deux zones : la courbe (signature : les réglages qui la font, et `k_tenu(CIBLE_POIGNEE, id)` pour chaque carré), et ce qui bouge sans cesse à part (une tête de lecture). Les carrés se dessinent dans la zone, leurs cibles se déclarent hors du `if` :

```c
static void dessiner(void)
{
    int x = GRAPHE_X + place(son_valeur(P_COUPURE)), y = GRAPHE_Y + …;
    uint32_t g = sig(sig(sig(1, son_valeur(P_COUPURE)), son_valeur(P_RESO)), k_tenu(CIBLE_POIGNEE, 0));
    if (k_zone(K_CLE(1), g))
    {
        k_effacer(GRAPHE_X, GRAPHE_Y, GRAPHE_L, GRAPHE_H);
        …                               // la courbe
        k_poignee(0, x, y, true);
    }
    k_poignee_cible(0, x, y);
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_POIGNEE && s->id == 0 && s->phase != STYLET_LEVE)
    {
        son_regler(P_COUPURE, valeur(s->x - GRAPHE_X));
        son_regler(P_RESO, …);
    }
}
```

Ce qu'une page ne fait pas : écrire un réglage autrement que par `son_regler`, parler au synthé, dessiner hors de sa place, garder une couleur en dur, tenir un compteur dans `dessiner`, changer `pages.c`, `kit.c`, `haut.c` ou la table. Ce qui manque au socle se dit dans le dernier message de la fiche.

## L'écran du haut (`ui/haut.c`)

```
  0 – 17     le nom du son (« EDITED » s'il a changé), sa forme et son poids
 19 – 125    la vue
127 – 175    le réglage tenu, écrit en grand, ou le bandeau de X
177 – 191    la chaîne (six carrés et cinq) et le niveau
```

Il ne se touche pas, et le socle le tient presque seul. **Le réglage en grand est la case que tient la croix** : son titre, sa valeur, son unité, son aide, sa barre ; pendant que le stylet règle, « Was 552 Hz. / Lift the stylus: / it stays. ». Une page sans case, ou qui a mieux à dire, appelle `haut_dire(nom, valeur, unité, note1, note2, note3, pour_mille)` (les textes sont recopiés ; −1 : pas de barre) : cela reste jusqu'à `haut_taire()` ou à la page suivante. `haut_bandeau(ligne1, ligne2)` est le bandeau blanc de X (le socle le pose ; EXPORT s'en sert pour son écoute). La valeur passe de la police de 24 à celle de 16 au-delà de 9 caractères.

**La vue** : chaque page nomme la sienne (`page_t.vue`) ; une page qui en change en route appelle `haut_vue("zones")`. Une vue qui n'est pas encore là laisse la place vide.

## Remplir une vue

Un fichier `ui/vues/<vue>.c`, posé avec sa signature (`vue_t`) et inscrit par `VUE()`. Sa place : `VUE_X`, `VUE_Y`, `VUE_L`, `VUE_H` (8, 19, 240 × 107) ; son titre et sa précision à droite par `vue_titre("SPECTRUM", "20 HZ – 20 K")` ; son dessin dessous (`VUE_DESSIN_Y`, `VUE_DESSIN_H` : 34, 88). `ouvrir()`, `tache()` (à chaque image : ce qu'elle mesure du son, par `labo_ecoute`, `labo_niveau`, `son()`), `dessiner()` (par zones ; le socle a vidé sa place à son arrivée et l'y découpe).

Une vue redessine peu : plusieurs zones étroites (des bandes de colonnes) dont la signature est ce qu'elles montrent, plutôt qu'une grande ; ce qu'elle mesure se calcule dans `tache`, et pas plus souvent qu'il ne faut.

### Les neuf vues, et ce que les pages leur disent

Les vues lisent le son seules ; une page n'a qu'à nommer la sienne. Deux attendent quelque chose d'une page :

- **`prise`** (`ui/vues/prise.h`) : le micro ouvert, elle lit la capture. Fermé, qui tient la prise la lui donne : `vue_prise_montrer(pcm, nb, p)` (à rappeler quand les échantillons changent ; rien n'est recopié ; `NULL` : plus de prise), et `vue_prise_tete(trame)` à chaque image pour la tête de lecture. Sur la page `record` elle montre ce que garde `p` ; ailleurs, START, END, LOOP et LOOP AT du son.
- **`portrait`** (`ui/vues/portrait.h`) : elle décrit le son en cours ; une page qui montre autre chose (un fichier de la carte : « PADS · CARD », FORM, FROM, SAVED) le dit par `portrait_dire(titre, noms, valeurs)`, qui tient tant que la page est à l'écran.

Quand rien ne joue : `onde` montre en gris le son au repos, calculé d'après ses réglages, et `niveau` son enveloppe. Ce que les vues partagent (l'écoute plus longue que l'anneau du moteur, la note la plus grave, le LFO, le tracé par bandes) est dans `ui/vues/mesure.h`, avec ce que coûte chacune : c'est le seul endroit des vues qui lit l'état du synthé, sans jamais l'écrire. `labo/essais/vues.c` met chacune devant un signal connu ; `./vues cout` compte ce qu'elles redessinent.

## Le dessin et le son

Tranché : **le dessin se fait par zones et signatures, avec `dessin.c` de TakoTakt DS tel quel**, comme `ui.c`. La ROM dessine un écran par image (le haut, puis le bas : 30 images par seconde chacun). Avant chaque zone redessinée, `zone()` appelle `dessin_pause`, que `main.c` branche sur le remplissage du son (au plus toutes les 2 ms). Le son ne peut donc manquer que le temps d'**une** zone : c'est elle qui doit rester courte.

- Une zone : au plus un tiers d'écran de traits, ou quelques lignes de texte. Un graphe de 240 × 68 est une zone ; une vue de 240 × 88 pleine de traits se coupe en bandes.
- Dans un dessin long (une boucle de 240 colonnes avec un calcul par colonne), `k_souffler()` toutes les quelques dizaines de colonnes : il remplit le son.
- Aucun calcul lourd dans `dessiner` : une transformée, une mesure, se font dans `tache`, par tranches.
- Une page changée, ou d'autres éléments qu'au passage d'avant : tout l'écran se redessine (`zones_oublier`), zone par zone, le son rempli entre deux.

Ce que l'essai d'interface garde, à chaque image : chaque écran égal au pixel près à un dessin complet, la mémoire vidéo à jour. Ce qu'il ne mesure pas : le temps. La charge réelle se lit sur la console ou dans melonDS (`make -C labo CHARGE=1`).

## Les essais

`make -C labo/essais` compile chaque `<nom>.c` du dossier qui a un `main` et les passe tous. Un programme est lié à ce qui s'inscrit tout seul (les pages, les vues, les essais de pages) et à une archive d'où l'éditeur de liens ne prend que ce qui sert : le modèle, le moteur, l'interface, le cœur de TakoTakt DS, `dessin.c`, `images.c`, la fausse DS (`essais/faux_ds.c`, `png.c`) et tout `<nom>.c` du dossier sans `main` (le banc, les faux). Options : `-O1 -g`, AddressSanitizer et UBSan, `-DESSAI_HOTE -DLABO -DSAMPLES -DNB_VOIX_MAX=32`. `labo/source/ds/` n'est compilé que pour la DS : un fichier qu'on y pose a son faux, `labo/essais/faux_<nom>.c`, qui définit les mêmes fonctions. (La fausse DS de TakoTakt DS prend déjà `faux_carte`, `faux_entrees`, `faux_temps`, `faux_vram` et les `stockage_…`, `reseau_…`, `ensemble_…` : ne pas reprendre ces noms.)

**Le banc** (`banc.h`) : `VERIFIER(condition, "message", …)`, `banc_titre`, `banc_bilan` (ce que `main` rend) ; `banc_demarrer()` (tout repart : « Pad chaud », SOUND › LIBRARY) ; `banc_image`, `banc_attendre`, `banc_touche`, `banc_tenir`, `banc_stylet`, `banc_glisser`, `banc_poser`, `banc_lever` ; `banc_toucher(CIBLE_BOUTON, id)` (une cible par son genre et son id), `banc_presente` ; `banc_ouvrir("synth_filter")` ; `banc_prise(210)` (une prise de 2,1 s gardée comme source) ; `banc_capture("Synth-Filter")`. À chaque image, il vérifie : chaque écran égal à un dessin complet, la mémoire vidéo à jour, aucune cible sous 24 × 22, hors de l'écran ou sur une autre.

**Essayer une page** : `labo/essais/pages/<page>.c`, posé par le socle (la page s'ouvre, sa première planche est capturée) et inscrit par `ESSAI_PAGE()` ; `interface` les passe tous après les siens. La fiche y ajoute un essai par geste (au stylet **et** aux touches) et une capture par planche, au nom de la planche (`banc_capture("Synth-Filter-Held")`), puis regarde chaque capture contre sa photo (`labo/maquettes/<Planche>.png`) : les places, les tailles, les textes, pas les pixels. Un essai nouveau se vérifie en cassant ce qu'il garde.

Les captures du socle finissent par `-socle` (`Synth-Filter-socle.png`…) pour ne pas prendre le nom d'une planche.

## Ce qui est posé pour d'autres

Ces fichiers existent, avec ce que le socle et les pages en appellent ; la fiche les remplit ou les remplace, et y ajoute ce qu'il lui faut. Ce qui est déjà appelé garde sa signature.

| Fichier | Fiche | Ce qu'il fait d'ici là |
|---|---|---|
| `modele/phrase.*` | L16 | START tient un La, Y un accord de La mineur |
| Les interrupteurs des cinq pages de PUSH | L17 | déjà là : les modules s'allument et s'entendent dès que leur moteur est fusionné |

## Ce qui a été tranché, et qui peut se rediscuter

- **LOOP de REC a trois choix** (la planche montre trois crans, « On » au milieu) : Off, On, Ping (aller et retour, cuit : le lecteur ne sait lire que vers l'avant ; XFADE n'y fait rien).
- **LOOP et END** : une prise dont la note est trouvée part en boucle, END au bout de la boucle proposée ; sans note, LOOP part à Off, et l'allumer y mène END (l'éteindre le ramène), dans le même geste. START et END poussent LOOP AT devant eux.
- **REVERSE** : les places restent celles de la prise dessinée ; on lit de END à START, et la boucle va de LOOP AT à START.
- **LOOP AT** se cale tout seul à 10 ms près, là où la boucle se referme en phase : la case garde la valeur posée.
- **LEVEL de TONE** : Auto, « As is ». **TYPE de SPACE** : Room, Hall, Plate, Cloud (les noms de L03).
- **La note rendue d'une zone** est juste au-dessus de son milieu (de C1 à B1 : G1, comme la planche).
- **UNISON à une voix** se lit « 1 voice ». **16,7 kHz** se lit « 17 kHz » dans la case (la loi du synthé arrondit), l'aide dit « 26 Hz to 16.7 kHz ».
- **L'écho** du synthé suit TEMPO : trois doubles croches, le retour et le niveau d'un projet neuf.
- **« ≈ » devant un poids estimé** (planches) : les polices ne l'ont pas, le poids s'écrit sans.
- **Les réglages du micro** (LENGTH, START, GAIN) sont dans la table, pas dans la recette.
- **A seul** suit l'ordre de la planche « Les touches » : sur une case à crans, c'est le choix suivant, même si la page a un interrupteur (il faut alors une case à course sous la croix, ou le stylet).

- **L'historique** (L15) : toucher une ligne rend le son d'**avant** ce geste (« Before cutoff », la planche) ; le point plein marque où l'on est ; une ligne dit le réglage qui a le plus bougé, les autres à sa suite (« RESO 20 > 70, CUTOFF »). « 3 changes » compte des gestes dans HISTORY, des réglages différents dans la question. Au départ avec des gestes encore devant soi, charger ne pose pas de question : le son est celui qu'on a chargé.
- **Le rendu** (L22) : les oscillateurs de la DS, pas le calcul fin du processeur au maximum, pour que le sample soit le son qu'on a réglé ; la note se rend à la vélocité de PLAY ; la vélocité reste au patch, sinon toutes les notes d'un sample sortiraient à la même force ; le LFO part de son milieu à chaque note ; un sample mono est la moyenne des deux côtés ; à 16 kHz, les aigus que la lecture émousse sont relevés d'avance.

## Pour le pilote, à la fusion

- **L05** : tant que `synthe.h` n'a pas `pile_t`, `labo/Makefile` compile `synthe.c` sans `ARM9` (ses 32 voix ne tiendraient pas en mémoire rapide et la ROM ne se lierait pas). Dès que L05 est fusionnée, ces quatre lignes ne font plus rien : à retirer.
- **Essayé le 24 décembre** dans une copie de fusion hors du dépôt (le cœur de L01 et de L05 d'après `L05-fusion-avec-L01`, `fichier_son` de L02, les effets de L03 à 8c19cbc, L04 entier) : `make -C labo/essais` compile les cinq programmes, sans avertissement, tous à 0 échec : `modele` 15 616 vérifications, `interface` 578 060 (toutes les prises branchées, les cinq modules allumés, sous AddressSanitizer), `mouvement` 353 568, `prise` 6 668, `effets` 2 900. `make -C labo` y fait la ROM avec l'ARM7 de L04, sans avertissement : 29,9 Ko d'ITCM sur 32.
- **Pas vu dans melonDS** par la fiche L00 (l'accès à l'écran demandait une approbation) : ouvrir `labo/takotakt-lab.nds`, puis `takotakt-lab-charge.nds` pour lire la charge.
