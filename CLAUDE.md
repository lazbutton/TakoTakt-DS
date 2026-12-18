# TakoTakt DS : consignes pour les sessions Claude

ROM Nintendo DS (BlocksDS) : synthé, éditeur d'accords et séquenceur, relié au Mac en MIDI réseau (RTP-MIDI) par le Wi-Fi. Ce qu'elle fait, comment la jouer et ce qui a été vérifié : `LISEZMOI.md`. Elle va avec l'app Mac TakoTakt (`../TakoTakt`), qui peut suivre son clic d'horloge sur une entrée de la carte son.

## Langue

Tout en français : interface, commentaires, messages de commit, LISEZMOI. Notes en lettres (MIDI 60 = C3, `texte_note`), nombres à la française. À l'écran, des libellés courts : peu de phrases. Seule exception : `README.md`, en anglais, pour les développeurs du projet open source.

## Commandes

- `make` : `takotakt.nds`. `open -a melonDS takotakt.nds` pour l'essayer.
- `make -C essais` : les essais sur le Mac, sans la DS. `essais/essais` (le cœur : synthé, accords, séquenceur, horloge, MIDI réseau contre un faux Mac, projets, robustesse) puis `essais/interface` (l'interface entière sur une fausse DS, parcours écrits et gestes au hasard ; écrans dans `essais/captures/`, ceux d'un échec dans `ECHEC-…png`). Les deux doivent finir à 0 échec.
- `make RADIO=1` : `takotakt-radio.nds`, ROM d'essai où la veille du Wi-Fi éteint aussi la radio.
- `make BANC=1` : `takotakt-banc.nds`, le coût d'une voix de chaque sorte. `make MESURE=1` (`takotakt-mesure1.nds`, un seul instrument) ou `MESURE=2` (`takotakt-mesure2.nds`, la démo telle quelle) : la démo lancée au démarrage, page Réglages ouverte, pour lire la charge du processeur.
- Outils : BlocksDS dans `/opt/wonderful/thirdparty/blocksds/core`, compilateur dans `/opt/wonderful/toolchain/gcc-arm-none-eabi/bin` (`arm-none-eabi-objdump` pour lire le code produit).
- Mettre sur la R4 : la commande de `LISEZMOI.md` (« Mettre sur la R4 »). C'est l'utilisateur qui la lance, carte branchée.

## Carte du code

- `source/coeur/` : sans libnds, compilé aussi sur le Mac pour les essais. `synthe.c` (patchs, préréglages, voix, unisson, un seul instrument, garde-fou), `rendu.itcm.arm.c` (le calcul du son, en ARM et en ITCM : modes Mix / Sync / FM / Anneau, filtre en SMULWB, écho, sortie), `sequenceur.c` (pas, swing à la trame, horloge interne et externe datée, file MIDI horodatée, clic ; le set de Live : scènes, solo, roulement), `accords.c`, `rtpmidi.c` (session Apple, synchro CK, horodatage), `ensemble.c` (plusieurs DS, sans box ou par la box : trames du chef et des membres, écart d'horloge échange par échange, accords partagés), `projet.c` (démo et son set, validation, relecture des versions 1 à 6), `batterie.arm.c` (les sons de kick, caisse et charley, quatre au choix chacun, calculés d'avance en entiers, en ARM ; le rendu les rejoue sans voix).
- `source/ds/` : `ui.c` (les deux écrans, les deux modes : Compo et Live), `dessin.c`, `images.c` (fabriqué par `outils/images.swift`, ne pas modifier à la main), `reseau.c` (Wi-Fi, veille, l'ensemble : sans-fil local ou UDP 5008), `horloge_audio.c` (TIMER1 + TIMER2, flux maxmod, mesure de charge, appel du garde-fou), `stockage.c`, `banc.c`.
- `essais/` : `essais.c`, `interface.c`, `faux_ds.c` et `hote/` (une fausse libnds).
- `outils/icone.py` refait `icon.gif` (le logo, transparence par l'index 15).
- `outils/maquettes.py` fait les maquettes de la toile Design « Maquettes TakoTakt DS » (`build/maquettes/`, avec un aperçu contre `essais/captures/`) : la page « Interface actuelle », dont la géométrie est recopiée de `ui.c` (une interface changée s'y reporte à la main), la page « Proposition » (`outils/maquettes_proposition.py`, l'interface d'avant les deux modes) et la page « Compo et Live » (`outils/maquettes_modes.py`), deux modes que la gâchette R échange : Live et les écrans de Compo sont dans la ROM (la page Son de la batterie, Réseaux et le clavier compris). Voir `LISEZMOI.md`, « Maquettes ».

## Ce qu'il faut savoir

- **Processeur** : c'est la contrainte. Une voix coûte ~3,5 % (deux scies) à 5,4 % ; l'écho 9 %. 8 voix avec 4 sons, 12 avec un seul instrument (`NB_VOIX`, `NB_VOIX_SOLO` de `commun.h`). Tout ajout au calcul du son se mesure avec `make BANC=1` avant et après, et la démo avec `make MESURE=1` (visée : moins de 80 % au total, aucun décrochage). melonDS doit être **au premier plan** pendant une mesure : caché, macOS le ralentit et le banc semble figé.
- **Rendu** : boucles spécialisées par sorte (pas de test par échantillon), multiplications 32 × 16 par `mulw` (SMULWB en assembleur : le compilateur ne la trouve pas seul). Le `make` 3.81 de macOS compilerait les `.arm.c` en Thumb : le `Makefile` force `-marm`.
- **Les réglages d'un patch** (`P_…` de `synthe.h`) ne changent jamais d'ordre : un projet les garde dans cet ordre. Un réglage ajouté va à la fin, avec une nouvelle version de projet (`PROJET_VERSION`) et la relecture de l'ancienne dans `projet_relire` (voir `depuis_v2` et `depuis_v5`), plus un essai.
- **Interface** : le dessin est incrémental (zones et signatures) ; l'essai d'interface compare chaque image à un dessin complet. L'écran du bas s'arrête à `BARRE_Y` (162), la barre d'onglets en dessous. En Compo, aucune cible sous 24 × 22 pixels, sous-pages comprises : le rail de 22 (`RAIL_H`, aussi la ligne de Retour, Annuler, Valider), les pas (`GRILLE_Y`), la ligne des segments et des pages (`LIGNE_Y`), un seul panneau de réglages (`PANNEAU_Y`, `R_HAUT`) ; la batterie, un fût à la fois (pages Pas et Son). L'essai d'interface le vérifie page par page (`essai_cibles`) : une page ajoutée s'y ajoute.
- **Couleurs et panneaux** : les teintes viennent de la palette `PAL` (`dessin.h`, choisie dans Réglages › Écran, gardée dans `config_t.accent`) : pas de couleur en dur. Un élément redessiné seul efface son rectangle par `sous()`, qui remet dessous la part du panneau en cours (`support_debut`) ; sa signature est faite de nombres, ses textes (sprintf, flottants) ne s'écrivent que pour redessiner.
- **Horloges** : dswifi prend TIMER3 de l'ARM9 ; l'horloge de la DS est sur TIMER1 + TIMER2. Le son est calculé dans la boucle principale (flux maxmod manuel), jamais dans une interruption. Il sort à 32 728,5 Hz (le bus divisé par 1024), pas à `FREQ_ECH` : tout ce qui compte le temps se calcule avec `HORLOGE_BUS` et `TOPS_PAR_TRAME` (`TRAMES_MS`, `commun.h`) ; `FREQ_ECH` ne sert qu'au calcul du son.
- **Avance du séquenceur** : session ouverte, horloge interne et MIDI en sortie, le séquenceur décide 62 ms avant le son (`AVANCE_MIDI`, `moteur_rendre`) ; ce qu'il fait au synthé passe par la file des décisions (`decider`), ce que montre l'écran aussi (`pas_courant`, `vu_…`). Un message envoyé hors du séquenceur après ses décisions (arrêt, fins de notes) est daté après elles (`apres_les_decisions`).
- **Live** : une scène part par le séquenceur (`seq_scene`), au premier temps d'une mesure, en donnant aux coupures ce qu'elle joue (`scene_t.jouent`) ; l'écran la montre quand on l'entend (`D_SCENE`). Le solo, le roulement et la fin du set sont au séquenceur ; le filtre en XY et l'écho tenus s'écrivent au synthé seul (`appliquer_gestes`), jamais au projet.
- **Ensemble** (plusieurs DS) : le chef décide en avance (`AVANCE_MIDI`) et donne ses repères (une impulsion, l'heure où il l'entend) ; un membre les garde (`seq_suivre`, 16 au plus) et ramène son impulsion vers la place que donne le dernier repère qui la précède (`suivre_bloc`). Un membre ne décide jamais en avance. Sans box, la radio ne fait pas de Wi-Fi : pas de session avec le Mac ; par la box (`ens_t.par_box`), la session continue et une réponse dit la trame qu'elle sert et le temps où le membre l'a gardée. melonDS ne finit pas l'association sans box entre deux fenêtres (l'exemple de BlocksDS non plus) : l'échange réel se vérifie sur deux consoles (par la box : une console et Delta aussi).
- **Drapeaux de compilation** : `MESURE`, `BANC`, `RADIO` ; aucune macro du code ne doit porter ces noms.
- **MIDI réseau** : macOS ferme une session sans synchro (CK) pendant 60 s ; il délivre chaque message à l'heure qu'il porte. Les notes de la DS partent datées à la trame près ; l'horloge reçue est jouée à l'heure du Mac plus une marge, apprise à l'arrêt et fixe en lecture (sauf hésitations répétées).
- **Pas vérifié sans la console** : l'écoute, le toucher, la carte de la R4, la charge réelle du processeur. Le dire quand une modification en dépend.

## Façon de travailler

- Avant de dire « fini » : `make` sans avertissement, `make -C essais` à 0 échec, un essai ajouté pour toute nouvelle logique, les captures regardées pour toute interface, `LISEZMOI.md` à jour, et `README.md` si ce qu'il dit a changé (fonctions, commandes, carte du code, règles).
- Le dépôt git n'a pas encore de commit : ne committer que si l'utilisateur le demande.
