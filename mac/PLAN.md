# Plan : de rien à TakoTakt Atelier

Chaque fiche ci-dessous est une session Claude Code. Elle part de la branche `atelier` dans son propre worktree, travaille sur sa branche, committe et la pousse. Le pilote (la session qui lance les autres) vérifie son travail, le fusionne dans `atelier`, pousse, puis lance ce qui en dépend. `main` ne bouge pas : c'est toi qui y fusionnes `atelier`, quand tu veux. Ce qui est fait passe dans `mac/PLAN-FAIT.md`.

Les technos et leurs raisons : `mac/TECHNOS.md`. Les maquettes : la toile « TakoTakt Atelier — maquettes de la version Mac » (`outils/maquettes_mac.py`). Les règles que suit toute session : `mac/CLAUDE.md`.

## Où on en est (22 décembre 2026)

- Fait : les maquettes (huit écrans et la planche de style), le choix des technos, mesuré sur un prototype jetable.
- Décidé le 22 décembre 2026 : construire toute l'app, les sessions lancées à mesure, en committant et en poussant.
- Fait le 22 décembre 2026 : **S00**, le socle et les contrats (495 réglages, 36 messages, deux squelettes qui se lancent).
- Fait le 22 décembre 2026 : **S01 à S04**, la vague 1. Le moteur joue, importe et exporte les projets de la DS avec leur son exact ; la coque de l'app surveille le moteur et lit la carte ; 41 composants suivent les maquettes ; le projet `.atelier` s'ouvre, s'annule et se traduit en messages. Le détail : `mac/PLAN-FAIT.md`.
- Fait le 22 décembre 2026 : **S05 à S07**, la vague 2, et **le jalon A**. L'app importe un projet de la DS, le joue avec son son exact, coupe, isole, enregistre, rouvre et exporte. Le moteur Atelier a son ossature, ses interfaces figées et son banc de mesure. Le séquenceur Atelier joue ce que joue la DS, note par note ; la comparaison a trouvé deux défauts du séquenceur de la DS, corrigés dans `source/coeur/sequenceur.c`.
- Fait le 22 décembre 2026 : **S12**, les enveloppes, les LFO et la grille des modulations. Depuis, les sessions vont jusqu'à huit à la fois (voir « Conseils »).

## Les jalons

| Jalon | Ce que tu peux faire | Après |
|---|---|---|
| **A · Elle joue** | L'app se lance, lit la carte de la R4, importe un projet et le joue avec le son exact de la DS. Enregistrer, exporter un WAV. | S00 à S05 |
| **B · Le son Atelier** | Le nouveau moteur joue les sons de la DS, plus propres. Le bouton DS / Atelier compare. L'écran Son règle tout. | S06 à S08, S10 à S14, S20 |
| **C · Effets et mixage** | Les 25 effets, les retours, le général, l'export fin. Les écrans Pas, Modulation, Batterie, Effets, Mixage. | S15 à S19, S21 à S25 |
| **D · Les sons** | La sonothèque : 200 sons, la carte, Varier, Croiser. | S26, S30 à S34 |
| **E · Prête à sortir** | Claviers MIDI, charge tenue, app essayée de bout en bout, DMG, dépôt prêt à s'ouvrir. | S27, S28, S40 à S45 |

Le jalon A arrive vite parce qu'il reprend le code de la DS tel quel. Il reste utile ensuite : c'est le côté DS du bouton DS / Atelier, et la référence de tous les essais.

## Combien ça coûte

La première fiche a coûté bien moins que le barème de l'app TakoTakt ne le laissait prévoir : à ce rythme, les 39 fiches tiennent dans **une semaine de quota**. C'est une estimation, que chaque vague corrige : le pilote relève la jauge avant et après.

**C'est la jauge qui fixe le rythme.** Le pilote ne lance une fiche que si la jauge de la semaine laisse sa taille plus 10 %. Sinon il s'arrête et le dit.

### Le bon modèle, le bon effort

| Travail | Modèle | Effort |
|---|---|---|
| Ce dont tout dépend (les contrats, l'ossature du moteur) ; le cœur du son, là où il faut l'état de l'art ; la tenue du temps réel | Fable 5.2 | `high` |
| Le moteur, module par module ; le socle de l'interface ; ce qu'il faut inventer | Opus 5.6 | `high` |
| Là où tout tient à des cas faciles à oublier : le rappel du son, l'équivalence avec la DS, le limiteur, la sécurité | Opus 5.6 ou Fable 5.2 | `xhigh` |
| Suivre une maquette validée | Sonnet 5.6 | `high` |
| La mécanique : le paquet, les menus, la documentation | Sonnet 5.6 | `medium` |

Pourquoi, d'après la documentation de Claude Code :
- **Fable** est fait pour les tâches les plus dures et les plus longues, et coûte le double d'Opus par token : il va aux sept fiches qui en ont besoin. La documentation conseille de le lancer en `high` : au-dessus, le gain est inégal.
- **Opus** est le point de départ conseillé pour le code complexe. **Sonnet** convient aux tâches bien cadrées, et une maquette validée cadre bien.
- L'effort par défaut est `medium`. Ici personne ne regarde par-dessus l'épaule des sessions : `high` leur fait relire, lancer les essais et vérifier davantage.
- **Jamais `max`** : sur une tâche ordinaire il réfléchit trop, pour un résultat qui n'est pas meilleur.
- Une fiche dont la session a échoué repart un cran au-dessus : Sonnet `high`, puis Opus `high`, puis Opus `xhigh`, puis Fable `high`.

## L'architecture en bref

Deux processus. Le **moteur** (`mac/moteur/`, C++20) fait tout le son et tient le séquenceur ; il ne lit jamais de JSON et n'attend jamais l'interface. L'**app** (`mac/app/`, Electron, TypeScript, Svelte) tient le projet : c'est elle qui l'ouvre, l'enregistre, l'annule, et qui l'envoie au moteur sous forme de messages.

Trois contrats, dans `mac/contrats/`, écrits avant tout le reste :
- **le registre des réglages** : un fichier par module ; chaque réglage a un identifiant qui ne change jamais, son nom à l'écran, son unité, ses bornes. Le C++ et le TypeScript en sont fabriqués ;
- **le protocole** : les messages entre l'app et le moteur, fabriqués des deux côtés depuis un seul fichier, avec des trames d'essai communes ;
- **le projet** (`.atelier`) : un JSON versionné, que l'app relit de version en version.

Le **côté DS** : `source/coeur` compilé tel quel, sans en changer une ligne. C'est la console entière, à sa fréquence exacte (32 728,5 Hz), ramenée à celle de la carte son.

```
mac/
  contrats/     reglages/, messages.json, generer.py, vecteurs/, PROJET.md
  moteur/src/   noyau/ ds/ voix/ batterie/ effets/ mixage/ sequence/ materiel/ lien/ outils/
  moteur/essais/  les essais et le banc de mesure
  app/src/      principal/ pont/ modele/ interface/{composants,cadre,ecrans,etat,textes}/
  app/essais/   unitaires ; l'app entière, fenêtre cachée ; captures contre maquettes
  maquettes/    les photos de référence des maquettes
  sons/         les sons d'usine et les tables d'ondes
```

## Les fiches

Une ligne de titre donne le modèle, l'effort et la taille. « Après » dit ce qui doit être fusionné avant. L'ordre des vagues est celui des cases de « Lancer la suite ». Les seuils chiffrés sont des visées : une visée manquée se dit et s'explique, elle ne se contourne pas.

### Le son Atelier, les premiers écrans

S10, S11 et S12 se font en même temps (S12 est faite), chacune contre les exemples des deux autres (un sinus, un passe-bas, une enveloppe) : à la fusion, les vrais modules les remplacent dans la voix, tous ensemble. Chaque fiche mesure donc son module seul, ou règle elle-même ce dont sa mesure dépend chez les autres (le filtre grand ouvert, sans résonance ni saturation ; l'enveloppe à plat), sans compter sur les valeurs par défaut ni sur ce que font les exemples. Ses essais vont dans `mac/moteur/essais/voix/<son dossier>/`. Le `LISEZMOI.md` de `voix/` et `voix/synthe.*` sont communs : ce qu'il faut y changer se dit dans le message de fin.

### S08 · Brancher le séquenceur au moteur : Opus 5.6, `high`, M
- Après : S06, S07.
- Le projet arrive au séquenceur : les réglages du morceau, des pas, des motifs et des scènes (les messages `reglage`, `reglages`, `verrou`, `transport`, `scene`, et le projet entier entre `projet_debut` et `projet_fin`) remplissent ses structures, sans bloquer le fil du son.
- Ce qu'il joue arrive à ce qui joue : les événements de `noyau/evenement.h` vont aux instruments de l'ossature, et à la console DS pour les pistes du côté DS. La position envoyée à l'app est celle du séquenceur Atelier.
- À partir d'ici, ce qu'on change dans l'Atelier s'entend : une note posée, un pas retiré, un tempo au dixième.
- À savoir, de S06 (`noyau/LISEZMOI.md`, « Brancher le séquenceur ») : `Atelier::mener(Meneur*)`, et `Meneur::tour(ctx, file)` appelé au début de chaque tour de 64 trames, dans le fil du son. Les notes et les frappes d'une piste du côté DS ne vont pas aux instruments : elles sortent dans `Atelier::vers_la_ds()`, à donner à la console (`FilConsole::faire` prend un verrou : jamais depuis le fil du son). La table d'une tranche prend déjà `Reglage` et `ReglageRendu` ; `Arret` relâche tout ; `Scene` n'est lu par personne ; le message `verrou` répond encore `ignore`. La console calcule d'avance et le moteur Atelier a 33 trames de retard à 48 kHz : aligner les deux côtés est à S19, dis seulement l'écart que tu mesures.
- À savoir, de S07 (`sequence/LISEZMOI.md`, et la note partagée `S07-sequenceur.md`, qui donne le branchement message par message) : à chaque bloc, `commandes.appliquer(seq)`, `file.vider()`, `seq.avancer(n, file)` ; `envoyer` rend faux quand sa file est pleine ; la vélocité peut avoir une virgule, à arrondir pour la console ; la console n'a que les fûts 0 à 2 et ne verrouille rien ; une piste du `.sds` dont la sortie n'a pas le synthé se tait sur la DS, à taire aussi ; le séquenceur applique déjà le muet et l'écoute seule, et `seq.jouent()` dit l'état après les scènes.
- Le glissé d'un pas (`pas.glisse`) ne passe aujourd'hui que par le recouvrement de deux notes, qu'un instrument en Poly ne voit pas. Le contrat prend un drapeau : `Evenement::reserve` devient `glisse` (la note part liée à la précédente) ; le séquenceur le pose, et `Synthe` joue la note liée quel que soit `melange.jeu`. `noyau/evenement.h` est à toi pour cela.
- Côté app, une seule retouche : retirer l'arrondi du tempo à l'entier (`Atelier.reglerTempo`, dans `mac/app/src/interface/etat/atelier.svelte.ts`, et son essai), puisque le tempo au dixième s'entend.
- Fichiers : `mac/moteur/src/lien/`, ce qu'il faut de `noyau/`, de `ds/` et de `sequence/` ; `voix/synthe.*` pour la seule note liée (S10 à S12 travaillent dans `voix/` en même temps : n'y touche à rien d'autre). Un message nouveau : de 800 à 899.
- Fini quand : un projet envoyé par ses messages joue les mêmes notes, aux mêmes instants, que le séquenceur seul ; la démo jouée par le séquenceur Atelier sur la console DS rend le même son que la console seule (aux chances près) ; changer un pas pendant la lecture s'entend au tour suivant, sans clic ni note perdue ; une note qui glisse part liée, en Poly aussi ; RealtimeSanitizer ne signale rien.

### S10 · Les oscillateurs : Fable 5.2, `high`, L
- Après : S06.
- Les ondes classiques et les tables d'ondes (une table par octave, sans une harmonique de trop ; une position qu'on balaie) ; la torsion (pli, synchro, courbure, miroir) ; l'unisson jusqu'à 7 voix, son écart et sa largeur ; la phase, libre ou recalée ; les quatre modes de la DS entre oscillateurs (Mix, Sync, FM, Anneau) ; le sous-oscillateur ; le bruit (blanc, rose, en bande).
- Les tables d'usine sont fabriquées par le code du projet, sans aucun échantillon d'un tiers : `mac/sons/tables/`, avec le programme qui les refait.
- À savoir, de S06 : lis d'abord `mac/moteur/src/voix/LISEZMOI.md`, puis `Oscillateur` dans `noyau/modules.h`, l'exemple `voix/exemple/sinus.cpp` et `essais/mesures/LISEZMOI.md`. `Oscillateur` est toute la section d'avant les filtres (les trois oscillateurs, l'unisson, les modes, le sous-oscillateur, le bruit, leur mélange) : un seul module, inscrit au rang `VRAI`. Il écrit à la fréquence haute (huit fois à 48 kHz). Le filtre de retour ne retire que ce qui dépasse la bande à cette fréquence : ce qu'un oscillateur fabrique au-dessus de sa moitié est déjà replié, c'est à lui de ne pas le fabriquer. La hauteur, le glissé, la molette, les 32 voix et Poly / Mono / Legato sont faits (`voix/synthe.*`, que tu ne modifies pas).
- Fichiers : `mac/moteur/src/voix/oscillateurs/`, `mac/sons/tables/`, `mac/contrats/reglages/{osc,melange}.json`.
- Fini quand, au banc : le repliement d'une FM sur C6 est sous −110 dB, celui d'une scie sur C7 sous −100 dB, celui d'une synchro dure sous −80 dB ; la hauteur est juste à 0,1 cent de C0 à C8 ; un balayage de table ne clique pas ; le coût d'une voix est noté. À écouter : `mac/build/ecoute/oscillateurs/`.

### S11 · Les filtres : Fable 5.2, `high`, L
- Après : S06.
- Deux filtres par voix, en série ou en parallèle, sans retard dans leur boucle (ZDF) : passe-bas 12 et 24, passe-haut, passe-bande, coupe-bande, peigne, formant (les voyelles, qu'on balaie). La résonance jusqu'à l'auto-oscillation. La saturation dans la boucle, anti-repliée (ADAA). Suivi du clavier, enveloppe, vélocité.
- Le filtre de la DS (celui de `rendu.itcm.arm.c`) refait en flottants, comme un type à part, pour S14.
- À savoir, de S06 : lis d'abord `mac/moteur/src/voix/LISEZMOI.md`, puis `Filtre` dans `noyau/modules.h`, l'exemple `voix/exemple/passe_bas.cpp` et `essais/mesures/LISEZMOI.md`. `Filtre` est les deux filtres et leur routage (`filtres.routage`) : un seul module, inscrit au rang `VRAI`, qui traite sur place à la fréquence haute. L'enveloppe du filtre se lit sur le bus (`lot.bus[reg::source::env_filtre]`), la vélocité et la note dans le lot. Tu ne modifies pas `voix/synthe.*`.
- Fichiers : `mac/moteur/src/voix/filtres/`, `mac/contrats/reglages/filtre.json`.
- Fini quand, au banc : la réponse mesurée suit la théorie à ±0,1 dB jusqu'à 18 kHz ; l'auto-oscillation est juste à 2 cents de 50 Hz à 10 kHz ; une coupure balayée de 20 Hz à 20 kHz en 1 ms reste stable et sans clic ; le repliement de la saturation à fond est sous −90 dB ; le type DS suit le filtre de la DS à ±0,5 dB.

### S13 · La batterie : Opus 5.6, `high`, L
- Après : S06.
- Huit fûts, chacun en couches : le corps (un sinus qui chute : accord, chute, durée, déclin), la claque, le bruit, la couleur. Les quatre modèles de la DS par fût (les sons de `batterie.arm.c` rejoués tels quels, puis refaits en couches) et quatre modèles neufs. Le charley ouvert étouffé par le fermé. Une sortie par fût vers les effets.
- À savoir, de S06 : `mac/moteur/src/batterie/LISEZMOI.md`, l'interface `Instrument` de `noyau/modules.h`, l'exemple `batterie/exemple/futs.cpp` (huit fûts) ; un fût lit `lot.r[ports::futs(f) + ports::fut(…)]` et ne prend pas de voix. De S07 : une frappe porte le rang de son fût (0 à 7) ; la console DS n'a que les fûts 0 à 2. De S04 : `fut_jeu.muet` coupe un fût.
- Fichiers : `mac/moteur/src/batterie/`, `mac/contrats/reglages/batterie.json`.
- Fini quand : un modèle de la DS rejoué tel quel est celui de la DS, échantillon pour échantillon avant rééchantillonnage ; sa version en couches a la même hauteur (±5 cents), la même durée (±5 %) et le même niveau (±0,5 dB) ; une frappe répétée ne clique pas. À écouter : `mac/build/ecoute/batterie/`, chaque fût, DS puis Atelier.

### S14 · Tels quels : les sons de la DS dans le moteur Atelier : Fable 5.2, `xhigh`, L
- Après : S10, S11, S12. **Donne le jalon B, avec S20.**
- `importer_son` : des 40 réglages d'un son de la DS (`P_…`) à ceux de l'Atelier, pour que le son reste le même, sans le repliement ni le souffle du calcul en entiers : oscillateurs et modes, filtre de type DS, enveloppes et LFO de la DS, unisson, glissé, et l'écho de la DS sur le retour Écho.
- La comparaison, pour les 57 sons d'usine et 200 sons tirés au hasard, sur 3 notes et 2 vélocités : hauteur, niveau, enveloppe du volume, harmoniques jusqu'à 12 kHz. La console DS d'un côté, l'Atelier de l'autre. Un tableau des écarts (`mac/build/tels-quels.html`), et les deux WAV de chaque son.
- Le champ `atelier` de l'import prend la forme d'un `.atelier` partiel, posé par-dessus le reste (`mac/contrats/PROJET.md`).
- À savoir, de S12 : `voix/modulation/ds.h` donne les réglages d'ici pour l'enveloppe et le LFO d'un son de la DS (`ds::enveloppe(a, d, s, r)`, `ds::lfo(forme, vitesse)`), mesurés contre le cœur : 0,30 dB d'écart au plus au-dessus de −40 dB, le LFO à 0,0065 près sur 2 de course. Le triangle de la DS part d'en haut (phase 90°), sa scie descend (`Descente`) ; son trémolo est un fil « Haut » du LFO vers `ampli.volume`, décalage −100 ; le hasard de son LFO ne tire pas les mêmes valeurs.
- La démo n'a aucun préréglage exact (`prereglages` : quatre `null`), donc l'app appelle ses pistes « Son de la DS ». L'import dit aussi le préréglage le plus proche de chaque son et son écart (un champ de plus dans `mac/contrats/IMPORT.md`, sans en changer aucun) : S30 en fait « d'après Reese ».
- Fichiers : `mac/moteur/src/outils/importer_son.*`, `mac/moteur/essais/tels_quels.*`.
- Fini quand (visées, son par son) : hauteur à ±2 cents, niveau à ±0,5 dB, enveloppe à ±1 dB, harmoniques à ±1,5 dB. Les sons qui s'en écartent sont listés, avec la raison. C'est ton oreille qui tranche.

### S20 · L'écran Son : Sonnet 5.6, `high`, L
- Après : S05, et S10 à S12 pour leur registre : l'écran montre les réglages tels qu'ils sont devenus.
- D'après `Main.png` : le fil (l'onde à chaque étage), les trois oscillateurs, le mélange, les filtres (la courbe et ses points), les enveloppes (leurs points), les LFO ; la barre du son (précédent, suivant, DS / Atelier, Varier grisé jusqu'à S31, Garder).
- Chaque cellule est un réglage du registre : elle l'écrit dans le projet, qui l'envoie au moteur.
- À savoir, de S12 : la loi des enveloppes à dessiner est dans `mac/moteur/src/voix/enveloppes/LISEZMOI.md` ; `composants/courbes.ts` ne connaît ni `courbe`, ni `courbe_attaque`, ni la boucle (à 0 partout, il dessine déjà la bonne forme). `courbe_attaque`, ajouté au registre, n'a pas de cellule : à poser sur le segment de l'attaque. `lfo.stereo` est sans effet pour l'instant.
- À savoir, de S05 : la barre du son est posée, grisée (`cadre/EntetePiste.svelte`) : y brancher précédent, suivant, et DS / Atelier sur `piste.cote` (`grises` de `Choix`). Passer une piste d'un côté à l'autre ne coupe rien : le moteur relâche ses notes.
- Fichiers : `mac/app/src/interface/ecrans/son/`, `cadre/EntetePiste.svelte`.
- Fini quand : la capture se compare à `Main.png` avec le faux moteur, et se regarde ; chaque cellule change le projet et s'annule ; l'essai de l'app règle une coupure et retrouve le message parti.

### S21 · L'écran Pas : Opus 5.6, `high`, L
- Après : S05.
- D'après `Pas.png` : le rouleau de quatre mesures, éclairé par les accords ; les pistes fantômes ; poser, déplacer, étirer, choisir plusieurs notes, copier, coller, annuler ; les voies (vélocité, et un réglage verrouillé par pas) ; le pas choisi et ses réglages ; Verrouiller ; le motif ; les scènes en pads.
- À savoir, de S07 : le sens exact du roulement, de l'élan, du swing, de l'humain et des verrous est dans `mac/moteur/src/sequence/LISEZMOI.md`. Ce sont ses choix là où le plan ne disait rien : à relire avant de dessiner l'écran.
- Fichiers : `mac/app/src/interface/ecrans/pas/`.
- Fini quand : la capture se compare à `Pas.png` et se regarde ; chaque geste a son essai et s'annule ; 500 notes à l'écran restent fluides.

### S22 · L'écran Modulation : Sonnet 5.6, `high`, M
- Après : S05.
- D'après `Modulation.png` : la grille (une ligne par source, une colonne par réglage, un pad par fil : cliquer pose, glisser dose), le LFO dessiné à la main, le suiveur, le détail d'un fil.
- À savoir, de S12 : la loi du dessin d'un LFO est dans `mac/moteur/src/voix/lfo/LISEZMOI.md` (avant le premier point et après le dernier, il tient leur valeur ; courbure positive, au-dessus de la droite). Les bornes d'un fil dans l'unité du réglage, le cas des hauteurs et l'ordre de ce que fait un fil : `voix/modulation/LISEZMOI.md`. Les sources à deux signes : `lfo1` à `lfo4`, `note`, `hasard`. Retirer un fil pendant qu'une note sonne rend le réglage d'un coup : ramener d'abord sa quantité à zéro. Les seize colonnes de la grille visent toutes la voix.
- Fichiers : `mac/app/src/interface/ecrans/modulation/`.
- Fini quand : la capture se compare à `Modulation.png` et se regarde ; poser, doser et retirer un fil ont leurs essais.

### S23 · L'écran Batterie : Sonnet 5.6, `high`, M
- Après : S05.
- D'après `Batterie.png` : l'onde du fût, ses quatre couches, les huit fûts et leurs pas, les modèles, les pads.
- Fichiers : `mac/app/src/interface/ecrans/batterie/`.
- Fini quand : la capture se compare à `Batterie.png` et se regarde ; poser un pas, changer de modèle et frapper un pad ont leurs essais.

### Les effets, le mixage, les écrans qui vont avec

Pour les quatre fiches d'effets, « fini » veut dire, pour chaque effet : à 0 % de mélange la sortie est l'entrée (sous −120 dB) ; changer un réglage ne clique pas ; pas de nombres dénormaux ; le retard annoncé est le vrai ; le coût est noté ; `mac/build/ecoute/effets/` en écrit un avant et un après.

À savoir pour les quatre, de S06 : `mac/moteur/src/effets/LISEZMOI.md`, l'interface `Effet` de `noyau/modules.h`, l'exemple `effets/exemple/gain.cpp`. Un effet s'inscrit sous sa sorte (`reg::code_module::…`) et rend le son traité seul : le mélange, la coupure, le retard du son d'entrée et la pose sans clic sont faits par l'emplacement. Un effet qui crée des harmoniques monte et redescend lui-même (`Surech`). `banc::mesurer_effet` fait les cinq vérifications communes.

### S15 · Les effets : la couleur : Opus 5.6, `high`, L
- Après : S06.
- Saturation (lampe, bande, diode, dure ; qualité de 1 à 8 fois), Distorsion, Pli, Bits, Anneau, Filtre, Égaliseur à 4 bandes, Exciteur.
- Fichiers : `mac/moteur/src/effets/couleur/`, `mac/contrats/reglages/effets/` pour ces huit.
- Fini quand, en plus : à la qualité la plus haute, le repliement de chaque effet qui sature est sous −90 dB ; la réponse de l'égaliseur suit la théorie à ±0,1 dB.

### S16 · Les effets : le mouvement : Opus 5.6, `high`, M
- Après : S06.
- Chorus, Flanger, Phaser, Trémolo, Vibrato, Rotatif, Hachoir. Les vitesses se synchronisent au tempo.
- Fichiers : `mac/moteur/src/effets/mouvement/`, leurs réglages.
- Fini quand, en plus : les lignes à retard modulées ne font ni clic ni souffle (bruit sous −100 dB) ; une vitesse synchronisée ne dérive pas en 10 minutes.

### S17 · Les effets : l'espace : Fable 5.2, `high`, L
- Après : S06.
- Écho (temps en pas ou en millisecondes, croisé, dérive, filtres dans la boucle, effacement sous le signal), Réverbe (les lieux : salle, nef, plaque, ressort ; durée, taille, avance, amorti, ondulation), Grains, Gel, Résonateur, Largeur.
- Fichiers : `mac/moteur/src/effets/espace/`, leurs réglages.
- Fini quand, en plus : le temps de l'écho est juste à l'échantillon ; la durée de la réverbe est celle demandée à ±5 %, bande par bande ; sa queue décroît sans palier ni battement mesurable ; un son mono reste compatible mono après Largeur.

### S18 · Les effets : la dynamique : Opus 5.6, `high`, M
- Après : S06.
- Compresseur, Porte, Pompe (menée par une autre piste), Limiteur (anticipation, vraie crête).
- Fichiers : `mac/moteur/src/effets/dynamique/`, leurs réglages.
- Fini quand, en plus : la courbe du compresseur suit la théorie à ±0,2 dB ; rien ne dépasse le plafond du limiteur, mesuré en vraie crête ; les temps d'attaque et de relâche sont justes à 5 %.

### S19 · Le mixage, les mesures, l'export : Opus 5.6, `xhigh`, L
- Après : S15, S18. **Donne le jalon C, avec les écrans.**
- Les tranches (volume, pano, largeur, muet, écoute seule), les envois vers les deux retours, le général (égaliseur, colle, limiteur, plafond), la compensation des retards.
- Les mesures : crête, RMS, intensité en LUFS (la norme ITU-R BS.1770, écrite par nous), le spectre par tranche (Accelerate), les sondes du fil (l'onde à chaque étage de la piste choisie). La télémétrie part 30 fois par seconde, et se jette plutôt que d'attendre.
- L'export : hors ligne, seize fois la fréquence là où ça sature ; le morceau ou les pistes séparées ; 24 bits (avec bruit de dispersion) ou 32 bits flottants ; de 44,1 à 96 kHz.
- À savoir, de S06 (`mac/moteur/src/mixage/LISEZMOI.md`, et « Ce qui reste à faire ici » de `noyau/LISEZMOI.md`) : les retards à compenser sont donnés par `Tranche::retard()` et `Atelier::retard()` ; entre les deux côtés aussi (la console DS calcule d'avance, le moteur Atelier a 33 trames de retard à 48 kHz). La queue d'une chaîne d'effets dure 30 s fixes : la remplacer par ce que chaque effet annonce. Les sondes : une méthode de plus aux interfaces, avec un corps par défaut. L'export (`--rendre`, `exporter`) ne rend encore que la console DS : `Atelier::rendre`, sans équipe. Dans `niveaux`, la tranche 7 est le général de l'Atelier, par où passe aussi le son de la console.
- Fichiers : `mac/moteur/src/mixage/`, ce qu'il faut de `noyau/`, d'`outils/` et de `lien/`.
- Fini quand : l'intensité des signaux d'essai de la norme, refaits par le code, est juste à ±0,1 LU ; la somme des pistes séparées vaut le morceau (sous −100 dB, limiteur coupé) ; deux exports de la démo donnent le même fichier.

### S24 · L'écran Effets : Sonnet 5.6, `high`, M
- Après : S05.
- D'après `Effets.png` : les huit emplacements reliés par le fil, chaque effet en module, la bibliothèque par familles ; glisser un effet dans un emplacement, le déplacer, le retirer, le couper.
- Fichiers : `mac/app/src/interface/ecrans/effets/`.
- Fini quand : la capture se compare à `Effets.png` et se regarde ; ajouter, déplacer et retirer un effet ont leurs essais et s'annulent ; les 25 effets s'affichent d'après le registre, sans code propre à chacun.

### S25 · L'écran Mixage : Sonnet 5.6, `high`, M
- Après : S05.
- D'après `Mixage.png` : le morceau en une vue, les huit tranches (spectre, effets, envois, pano, largeur, volume, niveaux, muet, écoute seule), les retours, le général, Exporter les pistes.
- Fichiers : `mac/app/src/interface/ecrans/mixage/`.
- Fini quand : la capture se compare à `Mixage.png` et se regarde ; un fader bouge le projet et s'annule ; les niveaux suivent la télémétrie du faux moteur.

### Les sons

### S30 · La sonothèque : le format, les sons de la DS, Poussés : Opus 5.6, `high`, L
- Après : S14.
- Un son : un JSON dans `mac/sons/` (ses réglages par identifiant, son nom, sa famille, ses caractères, son auteur, ses huit macros). Les 57 sons de la DS importés, dans leurs familles.
- « Poussés » : des règles par famille (unisson, largeur, second filtre, effets) qui donnent une version plus riche et encore reconnaissable.
- Les mesures de chaque son (brillance, durée, attaque, niveau) dans `mac/sons/index.json` : elles placent les sons sur la carte.
- Un son importé qui n'est aucun préréglage exact prend le nom du plus proche, que dit l'import depuis S14 : « d'après Reese », au lieu de « Son de la DS » (`etat/vues.ts`).
- Fichiers : `mac/sons/`, `mac/moteur/src/outils/` pour les mesures, `mac/app/src/modele/sons.*`.
- Fini quand : chaque son se rend sans saturer, sans silence et sans valeur folle ; tous sont à la même intensité à ±1 LU ; un son poussé garde la hauteur, le niveau et l'enveloppe de l'original aux visées de S14. À écouter : `mac/build/ecoute/sons/`.

### S31 · Varier et Croiser : Opus 5.6, `high`, M
- Après : S30.
- Varier : huit variations d'un son, semées, dans des bornes musicales (la hauteur et le niveau ne bougent pas). Croiser : quatre sons aux coins, un point entre eux ; les réglages continus se mélangent selon leur courbe, les choix prennent ceux du coin le plus proche.
- Fichiers : `mac/app/src/modele/{varier,croiser}.*`, leurs essais.
- Fini quand : un coin de Croiser rend exactement son son ; mille points au hasard donnent tous un son valide, à ±3 LU ; une même graine redonne les mêmes variations.

### S32 · Les sons d'usine : nappes, claviers, cloches : Opus 5.6, `high`, L
### S33 · Les sons d'usine : basses, solos, voix : Opus 5.6, `high`, L
### S34 · Les sons d'usine : percussions, bruitages, textures, kits : Opus 5.6, `high`, L
- Après : S19, S30 (les trois en parallèle, chacune ses familles).
- Une cinquantaine de sons chacune, pour arriver à 200 avec ceux de la DS. Chaque son a ses huit macros nommées et ses caractères. Ils se servent de ce que la DS n'a pas : tables d'ondes, second filtre, grille, effets.
- Fichiers : `mac/sons/<famille>/`.
- Fini quand : les essais de S30 passent sur chaque son ; les sons d'une famille ne se ressemblent pas (leurs mesures s'étalent sur la carte) ; `mac/build/ecoute/sons/` écrit chacun sur la même phrase. **C'est toi qui gardes ou jettes** : une IA mesure un son, elle ne l'entend pas.

### S26 · L'écran Sonothèque : Sonnet 5.6, `high`, L
- Après : S05, S30.
- D'après `Sonotheque.png` : les familles, l'origine (DS, Atelier, Mes sons), les caractères, la recherche, la liste avec ses ondes, la carte des sons, le détail, Varier, Croiser ; écouter un son dans la boucle sans le charger.
- Fichiers : `mac/app/src/interface/ecrans/sonotheque/`.
- Fini quand : la capture se compare à `Sonotheque.png` et se regarde ; chercher, filtrer, écouter et charger ont leurs essais ; la liste de 200 sons défile sans à-coup.

### Prête à sortir

### S27 · Réglages, menus, raccourcis : Sonnet 5.6, `medium`, M
- Après : S05.
- Les réglages de l'app : la sortie son, sa fréquence, la taille du bloc, les claviers MIDI. Les menus de macOS, les raccourcis, À propos (version, licences des tiers).
- À savoir, de S05 : ⌘N, O, S, E et Z marchent déjà dans la fenêtre (`cadre/clavierMac.ts`), mais le menu de macOS n'a pas encore « Fichier » ; `reglages` n'a pas d'entrée dans le cadre (`cadre/ecrans.ts`).
- Fichiers : `mac/app/src/interface/ecrans/reglages/`, `mac/app/src/principal/menus.*`.
- Fini quand : changer de carte en cours de lecture ne plante rien ; chaque entrée de menu a son essai.

### S28 · L'aperçu de la console : Sonnet 5.6, `high`, S
- Après : S05.
- Importer montre les vrais écrans de la DS pour le projet choisi : `source/ds/ui.c` et la fausse DS des essais (`essais/faux_ds.c`, `essais/hote/`), compilés tels quels, dessinent les deux écrans en PNG.
- Fichiers : `mac/moteur/src/outils/apercu.*`, sa place dans Importer (`ecrans/importer/Console.svelte`, dont les deux écrans sont noirs en attendant).
- Fini quand : pour la démo, l'aperçu est celui de `essais/captures/pas.png`.

### S40 · Les claviers et l'horloge : Opus 5.6, `high`, M
- Après : S07, S12.
- Core MIDI : notes datées à l'échantillon, molettes, toucher ; apprendre une macro à un bouton d'un clavier ; l'horloge MIDI reçue et envoyée (INT ou EXT, comme la DS). La DS reliée au Mac en MIDI réseau joue l'Atelier et peut le mener.
- À savoir, de S12 : la molette de modulation et le toucher sont adoucis dans le moteur (99 % en 30 ms, `voix/modulation/jeu.cpp`) : les envoyer tels qu'ils arrivent. La molette de hauteur ne l'est pas (elle passe par `Tranche`, toute sa course en 5 ms) : un clavier à 128 marches de hauteur s'entendrait, à adoucir.
- Capturer ce qu'on joue : le bouton de la barre (`cadre/Barre.svelte`, grisé depuis S05) pose dans les pas de la piste ce qu'on vient de jouer pendant la lecture, au clavier du Mac ou en MIDI. Le moteur date les notes jouées à la position du séquenceur et les rend à l'app ; l'app les pose en une seule opération, qui s'annule d'un coup.
- Fichiers : `mac/moteur/src/materiel/midi.*`, ce qu'il faut de `sequence/` et de `lien/` ; côté app, `cadre/Barre.svelte` et ce qu'il faut d'`etat/` pour la capture. Un message nouveau : de 4000 à 4099.
- Fini quand : une suite de messages datés est jouée à l'échantillon près ; l'horloge reçue tient le tempo à 0,1 BPM près sur 5 minutes ; une phrase jouée pendant la lecture se retrouve dans les pas, au pas près ; aucun essai n'ouvre un vrai port.

### S41 · La charge et le temps réel : Fable 5.2, `high`, L
- Après : S14, S19.
- Mesurer d'abord, puis tenir : le profil de la démo poussée avec huit effets par piste ; vectoriser là où la mesure le dit (NEON, Accelerate) ; le vol de voix ; les réveils des fils ; des blocs de 64 à 1 024 trames.
- À savoir, de S06 : `make -C mac banc` donne la charge du projet de charge (avec les voix d'exemple : 21 % d'un cœur à 48 kHz en un fil ; 30 % tous fils comptés et 7 % du temps à l'horloge avec un fil par piste). La vraie carte n'a jamais été ouverte par un essai : le groupe de travail audio et la priorité des fils de piste n'ont tourné que par la sortie muette. Un fil qui n'arrive pas à entrer dans le groupe continue hors du groupe sans le dire : le faire savoir à l'app.
- Fichiers : là où la mesure mène, dans `mac/moteur/src/`.
- Fini quand : le projet de charge tient sous la moitié du temps disponible à 128 trames, sur la machine des mesures de `mac/TECHNOS.md` ; aucune empreinte de rendu ne change ; dix minutes sur une sortie muette (BlackHole, s'il est installé) sans un seul décrochage.

### S42 · L'app entière à l'essai : Opus 5.6, `high`, L
- Après : tous les écrans, S19.
- Les parcours complets, fenêtre cachée, avec le vrai moteur : importer, régler, jouer, enregistrer, exporter. Chaque écran contre sa maquette. La robustesse : le moteur tué en lecture, la carte retirée, un fichier abîmé, un projet énorme. Une heure de morceau rendue sans que la mémoire monte.
- Ce qu'aucun essai de l'app ne fait encore sur le vrai moteur : muet et écoute seule ensemble (l'écoute seule l'emporte, des deux côtés), le passage d'une piste de la DS à l'Atelier pendant la lecture.
- Fichiers : `mac/app/essais/`.
- Fini quand : tout est vert trois fois de suite ; ce qui s'écarte encore des maquettes est listé.

### S44 · La sécurité : Opus 5.6, `xhigh`, M
- Après : S42.
- La coque Electron relue (CSP, pont, navigation bloquée, aucun réseau). Les fichiers hostiles (`.sds`, `.atelier`, sons) passés au fuzz dix minutes chacun, avec le LLVM de Homebrew. La prise du moteur : ses droits, son secret.
- Décider si le mode d'essai reste dans l'app publiée : il laisse exécuter du code dans la page.
- Au lancement par `make -C mac lancer`, Electron écrit une ligne `sandbox_extension_issue_file failed … Electron Helper.app/Contents/Resources … Operation not permitted`. L'app marche (la fenêtre, le son, le moteur) : dire d'où vient cette ligne, si le bac à sable des processus d'Electron est bien en place malgré elle, et si elle reste dans l'app empaquetée.
- Fichiers : ce que la revue trouve.
- Fini quand : aucun plantage au fuzz ; chaque trouvaille est corrigée avec son essai, ou listée.

### S43 · Le paquet : Sonnet 5.6, `medium`, M
- Après : S42.
- `electron-builder` : un DMG pour puce Apple, le moteur dans les ressources, l'icône, les types de fichier `.atelier` et `.sds`, une signature « ad hoc ». La signature et la notarisation avec tes identifiants sont documentées, et jamais lancées par une session.
- Le texte que macOS montre pour demander l'accès aux volumes amovibles (la carte de la R4).
- Fichiers : `mac/app/electron-builder.*`, `mac/app/ressources/`.
- Fini quand : le DMG s'ouvre, l'app s'installe, se lance et joue la démo, sur un compte sans outils de développement.

### S45 · Ouvrir le projet : Sonnet 5.6, `medium`, M
- Après : S43.
- La section Atelier du `README.md` (en anglais), `mac/LISEZMOI.md` complet, `CONTRIBUTING.md`, un modèle de ticket, `mac/TIERS.md` vérifié et repris dans À propos, le journal des versions, la version 0.1.0. Le fichier de licence se prépare ; c'est toi qui choisis la licence.
- Fichiers : la documentation.
- Fini quand : quelqu'un qui clone le dépôt compile et lance l'app en suivant le `README.md`, sans rien d'autre.

## À écouter, à faire à la main

Les sessions mesurent, elles n'entendent pas. `make -C mac ecoute` écrit tout dans `mac/build/ecoute/`.

- Après S01 : la démo par la console DS, contre ta DS.
- Après S05 : l'app elle-même. `make -C mac lancer`, « Importer de la DS », Écouter, puis jouer la piste choisie au clavier du Mac (la latence au doigt, les craquements).
- Après S10, S11, S13 : les oscillateurs, les filtres, chaque fût.
- Après S14 : les 57 sons, DS puis Atelier. C'est l'écoute la plus importante.
- Après S15 à S18 : chaque effet, avant et après.
- Après S30 à S34 : les sons d'usine. Garder ou jeter.
- À la main : jouer au clavier MIDI (la latence au doigt), brancher la carte de la R4, essayer le DMG.

## Tes décisions

| Quoi | Avant | En attendant |
|---|---|---|
| La licence du projet | S45 | Aucune dépendance sous GPL, AGPL ou LGPL, pour garder le choix |
| Le nom définitif | S43 | « TakoTakt Atelier », identifiant `com.takotakt.atelier` |
| Fusionner `atelier` dans `main` | Quand tu veux | Ce push vers `main` appellera tes publications iPhone et 3DS |
| Signer et notariser | La première sortie | Signature « ad hoc » |
| Une retouche des maquettes | À tout moment | Elle se reporte par une fiche de plus |
| La correction de l'égrenage de la DS dans `main` | Quand tu veux | Elle est dans `atelier` (`61a9ee5`) : `main` l'aura à la fusion, ou avant par un `cherry-pick` de ce seul commit |
| Le LFO stéréo (`lfo.stereo`) | Avant S20 si possible | Sans effet aujourd'hui : une source de modulation ne porte qu'une valeur, la même des deux côtés. Le faire demande un second bus et une fiche de plus ; sinon il est marqué « retiré », et la maquette perd une cellule |
| Le swing des notes égrenées | Quand tu veux | Sous certains swings, dont celui de la démo (51 %), les notes égrenées d'un pas impair partent trop tard après la première (2,88 impulsions au lieu de 2), sur la DS comme dans l'Atelier. Gardé tel quel des deux côtés : le corriger change un peu le jeu des projets existants |

## Conseils

**Pour que le son soit le meilleur possible**
- Mesurer avant d'écouter. Chaque module a son essai chiffré au banc. Ensuite seulement, ton oreille.
- Écouter à chaque jalon, pas à la fin. Un défaut d'oscillateur trouvé après les 200 sons coûte les 200 sons.
- Garder la DS comme étalon. Aucune fiche ne modifie son code : c'est ce qui permet de dire « pareil » avec un chiffre. Un défaut de la DS que la comparaison trouve se corrige à part, dans sa propre session, avec les essais de la DS (l'égrenage, le 22 décembre 2026).
- Ne jamais affaiblir un essai pour qu'il passe. Une visée manquée s'écrit, avec sa raison.

**Pour que le code tienne**
- Les contrats d'abord. Une fois le registre et le protocole fixés, moteur et interface avancent sans se parler.
- Un dossier par session. Deux sessions n'écrivent jamais le même fichier : pas de conflit, des fusions simples.
- Les formats ont une version dès le premier jour, et un identifiant ne change jamais de sens. C'est la règle des `P_…` de la DS.
- Peu de dépendances, toutes notées dans `mac/TIERS.md` avec leur licence, versions figées.
- Les textes de l'interface dans un seul fichier : l'anglais viendra sans tout rouvrir.
- Rien ne bloque le fil du son. Le compilateur le vérifie (`-Wfunction-effects`), RealtimeSanitizer aussi.

**Avec Claude**
- Une fiche, une session neuve. Une session courte reste précise ; une longue relit tout à chaque message.
- Donner à chaque session de quoi se vérifier seule : c'est le « Fini quand » de sa fiche.
- Si une session se trompe en ayant tout lu et vraiment essayé, monter le modèle. Si elle a sauté un fichier ou un essai, monter l'effort. Si la fiche était floue, réécrire la fiche.
- Huit sessions à la fois au plus sur la machine des mesures (16 Go, dix cœurs dont six économes) : c'est elle qui limite, pas la jauge. Pour qu'elles ne se gênent pas : chaque session compile avec `FILS=3`, ne passe que les essais du côté qu'elle touche (`essais-moteur` ou `essais-app`), et le pilote passe tout à la fusion, plus `make -C mac cadence` quand la machine est calme.
- Faire relire par un autre modèle ce qui compte, dans une session neuve : tape `/code-review high` sur le moteur, `/security-review` sur la coque.
- Si la conversation du pilote devient lourde, en ouvrir une neuve : « Lance la suite de `mac/PLAN.md` ». L'état est dans ce fichier et dans git, pas dans la conversation.

**Pour l'ouvrir un jour**
- Un dépôt public sans licence n'est pas open source : tant que tu n'en choisis pas une, personne n'a le droit de réutiliser le code. MIT est la plus simple ; GPL v3 oblige les versions modifiées à rester libres. Pour les sons d'usine, CC0.
- Tout ce que l'app embarque doit être fait par le projet ou venir d'une source notée : les tables d'ondes et les sons sont fabriqués par le code, la police Inter est sous OFL.
- Un historique propre dès maintenant : des commits qui disent pourquoi, l'adresse anonyme, aucun secret, aucun gros fichier.
- Une compilation en une commande, et une CI qui la refait à chaque push : c'est ce qui permet à un inconnu de contribuer.
- Signer et notariser reste ton geste, avec tes identifiants.

## Lancer la suite

Le pilote, dans le dossier du projet : « Lance la suite de `mac/PLAN.md` ».

1. Il lit l'état : les cases ci-dessous, les branches `…atelier-sNN-…` poussées, les sessions en cours.
2. Pour chaque session finie et pas encore fusionnée, il vérifie : les fichiers touchés sont ceux de la fiche ; la fusion dans `atelier` passe ; `make -C mac essais` est à 0 échec sur le tout ; les captures sont regardées. Avant de fusionner, il regarde `git log origin/atelier..atelier` (une autre session a pu y fusionner à la demande de l'utilisateur) ; après avoir poussé, il relit la CI (`gh run list --branch atelier`). Puis il fusionne (« Fusion de S01 : … »), pousse `atelier`, coche la case, et note les mesures dans `PLAN-FAIT.md`. Il reporte dans `mac/CLAUDE.md` et `mac/LISEZMOI.md` ce que la session a demandé d'y mettre.
3. Si la vérification échoue, il renvoie à la session ce qui casse. Si elle échoue encore, la fiche repart un cran au-dessus.
4. Il lance les fiches prêtes (tout leur « Après » est fusionné), dans l'ordre des cases, huit à la fois au plus, si la jauge le permet. Chacune dans son worktree coupé d'`atelier`, sur une branche `atelier-sNN-…`, avec le modèle et l'effort de sa fiche, et sa fiche pour consigne.
5. Il dit ce qui est lancé, ce qui attend et pourquoi.

Dans l'app Claude, une session ne part que sur un mot de l'utilisateur : à la fin d'une vague, le pilote vérifie, fusionne, prépare la suivante et demande. Répondre « lance » suffit.

La consigne d'une session : « Fais la fiche Sxx de `mac/PLAN.md` », ce qu'il faut lire d'abord (`mac/CLAUDE.md`, sa fiche, le `LISEZMOI.md` de ses dossiers), ses fichiers, ce que les fiches fusionnées lui apprennent, son « Fini quand », la règle de git, et ce que doit dire son message de fin.

Ce qui attend le pilote :
- Après la fusion de S08 : appliquer `S12-fils-de-la-piste.patch` (dans le dossier de notes partagé ; il touche `noyau/tranche.*`, où S08 travaille). Sans lui, un fil vers un effet, un fût ou la tranche ignore son « via », ses bornes et son lissage, et un LFO n'y mène rien quand aucune voix ne sonne. Puis mettre à jour « Les modulations » de `noyau/LISEZMOI.md` et `essais/LISEZMOI.md`.
- Après la fusion de S08 : un clic d'avant S12 dans `voix/synthe.cpp`. En Mono, une note reprise à une autre vélocité fait sauter le volume (cassure à −4,5 dB, contre −74 pour une note tenue) : mener `velocite_` à sa cible en 5 ms.
- Après la fusion de S10 et S11 : relancer les essais de S12 avec les vrais oscillateurs et les vrais filtres.

- [x] S00
- [x] S01 · [x] S02 · [x] S03 · [x] S04
- [x] S05 · [x] S06 · [x] S07
- [ ] S08 · [ ] S10 · [ ] S11 · [x] S12
- [ ] S14 · [ ] S13 · [ ] S15 · [ ] S20
- [ ] S16 · [ ] S17 · [ ] S21 · [ ] S22
- [ ] S18 · [ ] S30 · [ ] S23 · [ ] S24
- [ ] S19 · [ ] S31 · [ ] S25 · [ ] S26
- [ ] S32 · [ ] S33 · [ ] S34 · [ ] S27
- [ ] S28 · [ ] S40 · [ ] S41
- [ ] S42
- [ ] S44 · [ ] S43
- [ ] S45
