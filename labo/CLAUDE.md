# TakoTakt Lab : consignes pour les sessions Claude

Une ROM de DS à part, dans le dépôt de TakoTakt DS : un éditeur de sons (les 40 réglages du synthé de TakoTakt DS, six modules « PUSH » que seul le Lab calcule, le sixième, GRAIN, sur l'iPhone seulement ; une prise au micro ou un WAV importé, coupée, étirée, lue par grains) qui enregistre sur la carte des patchs et des samples que TakoTakt DS reprend. Les consignes de `../CLAUDE.md` valent ici ; celles-ci s'y ajoutent. Le plan : `PLAN.md`. Le mode d'emploi du socle, **qui fait foi** pour écrire une page, une vue ou un module : `LISEZMOI.md`.

## Langue

Le code, les commentaires et les commits en français. **Les textes de l'écran en anglais**, tels que les planches les écrivent (`outils/maquettes_labo.py`, photos dans `maquettes/`). Les maquettes font foi.

## Commandes

- `make -C labo` : `labo/takotakt-lab.nds` (`open -a melonDS labo/takotakt-lab.nds`). `make -C labo CHARGE=1` : `takotakt-lab-charge.nds`, un déroulé (chaque module de PUSH, puis chaque page, celles d'une prise à la fin) et la charge du processeur à l'écran ; `outils/mesurer.sh labo/takotakt-lab-charge.nds` en lit les chiffres, aucun autre melonDS ouvert ; `CHARGE=2` ne garde que les pages d'une prise, les types et les cuissons, `CHARGE=3` que les deux derniers.
- `make -C labo/essais` : les essais sur le Mac, un programme par `<nom>.c` qui a un `main` (`modele`, `interface`, puis ceux des fiches), 0 échec attendu ; captures dans `labo/essais/captures/<Planche>.png`.
- Les deux Makefile prennent tout fichier posé sous `labo/source/` et `labo/essais/` : aucune liste à tenir.
- `python3 outils/maquettes_labo.py` : les planches, `build/maquettes-labo/apercu.html` ; `--photos` refait `labo/maquettes/`. `python3 outils/icone.py` : `labo/icon.gif`.

## Carte du code

- `source/labo.h` : les numéros des réglages (`R_…` après les `P_…` du synthé), la chaîne des modules, `son_t`.
- `source/modele/` (sans libnds) : `son.c` (le son en cours, `son_regler`, les gestes, la forme, le poids, la recette), `reglages.c` (la table : nom, bornes, départ, jauge, texte, aide), `historique.c`, `hasard.c`, `phrase.c`, `prise.c` (la capture, son traitement), `prise_cuite.c` (la prise gardée, ses tranches, les seize prises d'un son, leur sample), `importer.c` (les WAV de `takotakt/import/`), `outils_temps.c` et `outils_spectre.c` (étirer, transposer, accorder, le tempo ; nettoyer, étaler, la table d'ondes : sur une machine forte, par étapes).
- `source/moteur/` (sans libnds) : `moteur.c` (`labo_bloc` : la phrase, le mouvement, `synthe_bloc`, les effets ; les prises des autres modules), `effets.arm.c`, `mouvement.c`, `nuage.c` (GRAIN), `rendu_sample.c` (le son rendu en sample, zone par zone, hors du direct ; ce que CLOUD fait d'une prise).
- `source/ds/` (la DS seule ; son faux pour le Mac dans `essais/faux_<nom>.c`) : `audio.c` (l'horloge, le flux du son, la charge), `carte.c`, `micro.c`, `deroule.c` (la mesure de la charge).
- `source/ui/` : `kit.c` (les éléments, les cibles, les zones), `pages.c` (le rail, la barre, les touches, le stylet, la feuille), `plan.c` (la carte du son), `tako.c` (passer à TakoTakt DS), `haut.c` (l'écran du haut), `clavier.c`, `attente.c` (un mot avant ce qui fige l'écran), `pages/<page>.c`, `vues/<vue>.c`.
- `essais/` : `banc.c` (la fausse DS de `../essais/faux_ds.c`, les invariants, les captures), `modele.c`, `interface.c`, `rendu.c`, `parcours.c` (de bout en bout : les planches, une prise, ce qui rate), `pages/<page>.c`.
- Le cœur de TakoTakt DS (`../source/coeur`) est compilé tel quel, avec `-DLABO -DSAMPLES -DNB_VOIX_MAX=32` ; `dessin.c` et `images.c` de `../source/ds` aussi.

## Ce qu'il faut savoir

- **Un réglage ne s'écrit que par `son_regler`** : il borne, prévient le moteur, et l'historique l'écoute. Le socle ouvre et ferme les gestes (du stylet posé au levé, de A appuyé à lâché).
- **Les pages ne parlent pas au synthé.** Ce qu'un module ajoute au calcul se branche dans `moteur.c` (les prises), nulle part ailleurs.
- **Une page, une vue : un fichier**, qui s'inscrit lui-même (`PAGE()`, `VUE()`). Les gestes communs (la croix, A tenu + croix, A seul, le stylet sur une case, B, L et R d'un onglet à l'autre, SELECT, X, Y, START) sont au socle : une page ne les refait pas.
- **Le dessin** : par zones et signatures (`k_zone`), avec `dessin.c` tel quel. `dessiner` ne change aucun état (ce qui avance est dans `tache`) ; une zone reste courte, le son est rempli avant chacune. L'essai compare chaque image à un dessin complet.
- **Les cibles** : au moins 24 × 22 (le kit agrandit autour d'un dessin plus petit), aucune sur une autre. Un seul bouton plein par écran.
- **Les couleurs** : les huit gris du kit (`K_…`), rien d'autre ; les six polices sous leur nom du kit (`F_…`).
- **La forme d'un son se calcule** (`son_forme`) : un patch tant que la source est faite d'oscillateurs et qu'aucun module de PUSH n'est allumé ; sinon un sample.
- **Les numéros des réglages ne changent jamais d'ordre** : la recette d'un fichier `.son` les garde ainsi. Un réglage ajouté va à la fin (avant ceux du micro), avec une version de recette de plus.
- **Le son** : calculé dans la boucle principale, jamais dans une interruption ; aucune division ni appel dans une boucle chaude ; les `.arm.c` en ARM. Il sort à 32 728,5 Hz ; un sample est à 32 728 ou 16 364 Hz.
- **Les voix du direct** : une limite fixe d'après les modules allumés (`labo_voix_direct`, 15 à 9 ; la moitié pour une bande, les deux tiers pour une table), posée avant la note ; le garde-fou ne fait qu'ôter dessous. Un module qui coûte plus au calcul change sa ligne de `VOIX_PRISES` (`moteur.c`), après une mesure.
- **Le micro et PLAY ne sont pas au son** : ils ne marquent pas « EDITED » ; `son_charger` garde le micro, `son_garder_play` (avant lui) garde PLAY pour un son qui n'a pas le sien.
- **Un calcul long d'un type** (une corde, une table, la nappe de MAKE) avance par `type_avancer`, à chaque image, jamais dans un bloc du son ni d'un trait dans `cuire_<type>` ; `type_finir` avant de lire ce qui part sur la carte. `LISEZMOI.md`, « Un type qui calcule par étapes ».
- **Ce qui fige l'écran** (écrire, relire un sample, lister beaucoup de fichiers) s'annonce : `attente_demander`, trois images avant.
- **Changer de son** : `labo_son` passe par un fondu et rend leurs voix aux notes tenues (« Changer de son sous des notes tenues », `moteur.c`) ; il photographie tout l'état du synthé moins deux tampons : un état gardé ailleurs que dans `S` et ses voix s'y ajoute. L'historique garde des sons entiers et repart à chaque `son_charger` ; ce qui récrit la prise au milieu de lui passe par `historique_outil_debut` et `historique_outil_fin` ; sous X tenu, ni rendu ni enregistrement (la prise gardée peut être celle du départ) ; avant d'en appeler un, `sound_perdre` (sa `suite` peut revenir plus tard, d'EXPORT : SAVE FIRST).
- **Un rendu ne vaut que pour son son** (`rendu_de`) : le socle l'oublie dès que le son change, la carte le redemande avant d'écrire. Un réglage de plus qui change le son y entre tout seul s'il est avant ceux du micro ; un état qui change le son sans être un réglage (les échantillons de la prise : `prise_version`) s'y ajoute.
- **Le rendu en sample** : pendant qu'il tourne, le synthé et les effets sont à lui (`labo_rendu_…` de `moteur.h`) ; le direct se tait et reprend `son()` à la fin. Son essai (`essais/rendu.c`) relit le sample par le synthé et le compare à ce que le Lab a calculé : ce qui change le son du Lab (les effets, la pile, la boucle fermée) ou le lecteur s'y voit. `RENDU_NIVEAU_USINE` est la médiane des sons d'usine : un préréglage retouché ou ajouté la change, l'essai le dit.
- **La prise** : à `prise_freq()`, son adresse change à chaque prise (ne pas la garder). D'un son à plusieurs zones, une page qui n'en montre qu'une prend celle de `prise_zone`.
- **TakoTakt DS ne change pas** par le Lab : ce qui s'ajoute sous `../source/` est sous `#if SAMPLES` ou `#if LABO`.
- **L'app iPhone** compile aussi le Lab, à côté de TakoTakt DS (`../ios/TakoTaktLab/`, la cible `TakoTaktLab` ; `../CLAUDE.md`, « Les deux jeux de l'app iPhone ») : tout `source/` moins `ds/` et `main.c`. Ce que `source/ds/` fait pour la DS y a son équivalent ; une fonction ajoutée là et appelée par le modèle, le moteur ou l'interface s'y ajoute, et `make -C ../essais deux_jeux` doit se lier et passer.
- **Une machine forte** (`labo_puissance(true)`, que seule la console de l'app iPhone appelle ; `labo_init` remet la DS) : `labo_voix_direct` rend toutes les voix, le synthé passe au processeur maximum en direct comme au rendu, les tranches du rendu s'allongent, le plafond d'un sample monte (`rendu_poids_max()`, `rendu_poids_projet()` : ne plus lire `SAMPLES_MAX` ni `SAMPLES_OCTETS_MAX` dans une page), un son neuf part à RATE 32 k. Tout ce qui dépend de la machine passe par `labo_est_forte()`, jamais par un `#if` : les essais restent ceux de la DS, sauf `essais/puissance.c`.
- **Drapeaux** : `LABO`, `SAMPLES`, `LABO_CHARGE` (`make CHARGE=1`).
- **Pas vérifié sans la console** : l'écoute, le micro, le toucher, la lisibilité des gris les plus sombres, la charge réelle. Le dire quand une modification en dépend.

## Façon de travailler

- Avant de dire « fini » : `make -C labo` sans avertissement, `make -C labo/essais` à 0 échec, un essai pour toute nouvelle logique (vérifié en cassant ce qu'il garde), chaque capture regardée contre la photo de sa planche, `LISEZMOI.md` à jour si une règle du socle a changé. Ce qui touche `../source/` ou `../essais/` : `make` et `make -C essais` aussi.
- La branche `labo` ne se pousse pas et ne se fusionne dans `main` que sur le mot de l'utilisateur.
