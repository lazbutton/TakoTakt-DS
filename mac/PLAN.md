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
- Fait le 22 décembre 2026 : **S08, S10, S11, S13, S15, S18, S21 et S22**. Ce qu'on change dans l'Atelier s'entend : le séquenceur Atelier mène le moteur et la console, tempo au dixième. Le moteur a ses vrais oscillateurs (huit tables d'ondes), ses filtres (dix types, dont celui de la DS), sa batterie (huit fûts, les sons de la DS à l'échantillon près, 32 modèles neufs), douze effets (la couleur et la dynamique). L'app a ses écrans Pas et Modulation. Le registre compte 509 réglages. **Rien de tout cela n'a encore été écouté.**

## Les jalons

| Jalon | Ce que tu peux faire | Après |
|---|---|---|
| **A · Elle joue** | L'app se lance, lit la carte de la R4, importe un projet et le joue avec le son exact de la DS. Enregistrer, exporter un WAV. | S00 à S05 |
| **B · Le son Atelier** | Le nouveau moteur joue les sons de la DS, plus propres. Le bouton DS / Atelier compare. L'écran Son règle tout. | S06 à S08, S10 à S14, S20 |
| **C · Effets et mixage** | Les 25 effets, les retours, le général, l'export fin. Les écrans Pas, Modulation, Batterie, Effets, Mixage. | S15 à S19, S21 à S25, S29 |
| **D · Les sons** | La sonothèque : 200 sons, la carte, Varier, Croiser. | S26, S30 à S34 |
| **E · Prête à sortir** | Claviers MIDI, charge tenue, app essayée de bout en bout, DMG, dépôt prêt à s'ouvrir. | S27, S28, S40 à S45 |

Le jalon A arrive vite parce qu'il reprend le code de la DS tel quel. Il reste utile ensuite : c'est le côté DS du bouton DS / Atelier, et la référence de tous les essais.

## Combien ça coûte

La première fiche a coûté bien moins que le barème de l'app TakoTakt ne le laissait prévoir : à ce rythme, les 40 fiches tiennent dans **une semaine de quota**. C'est une estimation, que chaque vague corrige : le pilote relève la jauge avant et après.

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

Faits : le séquenceur branché au moteur (S08), les oscillateurs (S10), les filtres (S11), les modulations (S12), la batterie (S13), les écrans Pas (S21) et Modulation (S22). Le détail et les mesures : `mac/PLAN-FAIT.md`. Restent les sons de la DS dans ce moteur, et deux écrans. `voix/synthe.*` et les `LISEZMOI.md` de `voix/` et de `noyau/` sont communs : ce qu'il faut y changer se dit dans le message de fin.

### S14 · Tels quels : les sons de la DS dans le moteur Atelier : Fable 5.2, `xhigh`, L
- Après : S10, S11, S12. **Donne le jalon B, avec S20.**
- `importer_son` : des 40 réglages d'un son de la DS (`P_…`) à ceux de l'Atelier, pour que le son reste le même, sans le repliement ni le souffle du calcul en entiers : oscillateurs et modes, filtre de type DS, enveloppes et LFO de la DS, unisson, glissé, et l'écho de la DS sur le retour Écho.
- La comparaison, pour les 57 sons d'usine et 200 sons tirés au hasard, sur 3 notes et 2 vélocités : hauteur, niveau, enveloppe du volume, harmoniques jusqu'à 12 kHz. La console DS d'un côté, l'Atelier de l'autre. Un tableau des écarts (`mac/build/tels-quels.html`), et les deux WAV de chaque son.
- Le champ `atelier` de l'import prend la forme d'un `.atelier` partiel, posé par-dessus le reste (`mac/contrats/PROJET.md`).
- À savoir, de S12 : `voix/modulation/ds.h` donne les réglages d'ici pour l'enveloppe et le LFO d'un son de la DS (`ds::enveloppe(a, d, s, r)`, `ds::lfo(forme, vitesse)`), mesurés contre le cœur : 0,30 dB d'écart au plus au-dessus de −40 dB, le LFO à 0,0065 près sur 2 de course. Le triangle de la DS part d'en haut (phase 90°), sa scie descend (`Descente`) ; son trémolo est un fil « Haut » du LFO vers `ampli.volume`, décalage −100 ; le hasard de son LFO ne tire pas les mêmes valeurs.
- La démo n'a aucun préréglage exact (`prereglages` : quatre `null`), donc l'app appelle ses pistes « Son de la DS ». L'import dit aussi le préréglage le plus proche de chaque son et son écart (un champ de plus dans `mac/contrats/IMPORT.md`, sans en changer aucun) : S30 en fait « d'après Reese ».
- À savoir, de S10 (`voix/oscillateurs/LISEZMOI.md` : la table « DS → Atelier », réglage par réglage) : mêmes rangs d'onde et de mode ; `P_LARGEUR` devient la torsion Largeur ; `P_FM` devient `melange.fm` = 63,66 × (p / 127)² ; `P_MIX`, deux niveaux ; l'unisson sur les deux oscillateurs à la fois ; `osc1.phase` Recalée, `osc2.phase` Libre sauf en FM. `melange.fm` et `osc.quantite` ont une `etendue_mod` de 100 : un fil s'y ajoute dans leur unité, ce qui rend exacts l'enveloppe de la FM et le LFO de largeur de la DS. Écarts attendus : le sous-oscillateur (un seul, pas un par voix d'unisson), l'unisson devant un seul filtre, la phase des voix d'unisson en Sync.
- À savoir, de S11 (`voix/filtres/depuis_ds.h`, et « Pour S14 » de la note partagée `S11-filtres.md`) : `ds_vers_type`, `ds_vers_coupure`, `ds_vers_reso`, `ds_vers_env`, `ds_vers_suivi`, `ds_vers_velocite`, `ds_vers_saturation` et `ds_vers_lfo_filtre` refont le calcul en entiers de la console ; `filtre1.type` = 7 + `P_FILTRE`, `filtre1.actif` 1, `filtre1.melange` 100, `filtre2.actif` 0. La saturation de la DS écrête à la pleine échelle de ses oscillateurs : ils doivent arriver au filtre de −1 à 1. `P_VELOCITE` sert deux fois, à la coupure et au volume. La sortie de la DS passe par un passe-haut à 5 Hz, qui n'est pas dans le filtre. Sous 40 de `P_COUPURE`, attends 0,5 dB d'écart. `essais/voix/filtres/ds.cpp` mesure le filtre de la DS seul.
- À savoir, de S13 (`batterie/modeles.h`) : `couches_de_la_ds(fut, modele, {accord, declin, timbre, volume})` donne les réglages des couches d'un son de la DS ; les écrire en laissant `fut.couches` à 0 rejoue la DS telle quelle, et un seul bouton passe aux couches. Restent à traduire : `batterie.volume` (au carré), `batterie.envoi` et l'écho du kit.
- À savoir, de S08 : tant que S19 n'a pas aligné les deux côtés, la DS sonne après l'Atelier (de 13 à 34 ms selon le bloc de la carte) : compare une piste seule, hors ligne, pas le mélange des deux. Une note liée ne rappelle `attaquer` sur aucun module (`lot.note` dit la note). `essais/lien/regie.h` fait tourner le moteur entier dans un essai.
- L'Écho de l'Atelier (S17) s'écrit en même temps que cette fiche : pose l'écho de la DS sur le retour Écho d'après le registre (`mac/contrats/reglages/effets/echo.json`), compare les sons sans leur écho, et dis dans ton message de fin ce qui reste à vérifier une fois S17 fusionnée.
- Fichiers : `mac/moteur/src/outils/importer_son.*`, `mac/moteur/essais/tels_quels.*`.
- Fini quand (visées, son par son) : hauteur à ±2 cents, niveau à ±0,5 dB, enveloppe à ±1 dB, harmoniques à ±1,5 dB. Les sons qui s'en écartent sont listés, avec la raison. C'est ton oreille qui tranche.

### S20 · L'écran Son : Sonnet 5.6, `high`, L
- Après : S05, et S10 à S12 pour leur registre : l'écran montre les réglages tels qu'ils sont devenus.
- D'après `Main.png` : le fil (l'onde à chaque étage), les trois oscillateurs, le mélange, les filtres (la courbe et ses points), les enveloppes (leurs points), les LFO ; la barre du son (précédent, suivant, DS / Atelier, Varier grisé jusqu'à S31, Garder).
- Chaque cellule est un réglage du registre : elle l'écrit dans le projet, qui l'envoie au moteur.
- À savoir, de S12 : la loi des enveloppes à dessiner est dans `mac/moteur/src/voix/enveloppes/LISEZMOI.md` ; `composants/courbes.ts` ne connaît ni `courbe`, ni `courbe_attaque`, ni la boucle (à 0 partout, il dessine déjà la bonne forme). `courbe_attaque`, ajouté au registre, n'a pas de cellule : à poser sur le segment de l'attaque. `lfo.stereo` est sans effet pour l'instant.
- À savoir, de S05 : la barre du son est posée, grisée (`cadre/EntetePiste.svelte`) : y brancher précédent, suivant, et DS / Atelier sur `piste.cote` (`grises` de `Choix`). Passer une piste d'un côté à l'autre ne coupe rien : le moteur relâche ses notes.
- À savoir, de S10 : `osc.table` a huit choix ; `melange.fm` (sa jauge est au carré : `versNorme` suffit) n'a de sens qu'en mode FM et n'a pas de cellule dans la maquette ; `osc.quantite` sert à toute torsion, `osc.position` et `osc.table` à l'onde Table seule ; `melange.bruit_sorte`, `bruit_frequence`, `sub_octave` et `sub_onde` n'ont pas de cellule ; en FM, l'oscillateur 1 est un sinus quelle que soit son onde (sauf Table).
- À savoir, de S11 : `filtre1.type` a dix choix ; le Formant ne lit pas la coupure, sa cellule devient la voyelle, comme sur la maquette ; `melange` est en série la part du son filtré, en parallèle le niveau du filtre ; les réponses à dessiner sont dans le tableau « Les types » de `mac/moteur/src/voix/filtres/LISEZMOI.md` et les lois dans `lois.h` (du C++ : la courbe de l'écran les refait en TypeScript) ; le Peigne ne descend pas sous 23,4 Hz.
- À savoir, de S21 et S22 (leurs notes partagées) : `ecrans/modulation/Lfo.svelte`, `Dessin.svelte` et `lois.ts` dessinent déjà un LFO : importe-les de là, sans les déplacer. Le cadre ôte le focus à tout `<button>` cliqué : un pad qui doit garder les flèches ou la molette est un `div role="button"` avec `tabindex`. `.tete` de `Module` couvre toute la ligne du titre : ce qu'on pose à droite passe par `outils`. ESLint refuse `Set` et `Map` dans un `.svelte.ts`. Une vue ajoutée à `VUES_DU_CADRE` est comparée d'office par `cadre.test.ts` : ses tolérances vont dans `PERMIS`, avec leur raison.
- À savoir, de S08 : le bouton DS / Atelier se tourne en jouant, sans note perdue ni tenue. Un projet importé de la DS a ses cinq pistes du côté DS.
- Fichiers : `mac/app/src/interface/ecrans/son/`, `cadre/EntetePiste.svelte`.
- Fini quand : la capture se compare à `Main.png` avec le faux moteur, et se regarde ; chaque cellule change le projet et s'annule ; l'essai de l'app règle une coupure et retrouve le message parti.

### S23 · L'écran Batterie : Sonnet 5.6, `high`, M
- Après : S05, S13.
- D'après `Batterie.png` : l'onde du fût, ses quatre couches, les huit fûts et leurs pas, les modèles, les pads.
- À savoir, de S13 (`mac/moteur/src/batterie/LISEZMOI.md`, la note partagée `S13-batterie.md`) : `mac/moteur/src/batterie/modeles.json` dit ce que pose chaque modèle, fût par fût (quatre de la DS, quatre de l'Atelier), et `groupes` le groupe de chaque fût d'un kit neuf. Choisir un modèle de la DS puis tourner une cellule de couche : passer `fut.couches` à 1, sinon rien ne s'entend. La maquette montre, pour chaque couche, les réglages n 2 à 9, et le registre donne par défaut les huit premiers : pose `facade` dans `mac/contrats/reglages/batterie.json`. Les niveaux et le volume vont au carré ; les lois de la chute, de la courbe et du déclin sont dans le `LISEZMOI.md`. L'onde exacte d'un fût n'a pas de message : dessine-la d'après ses réglages. Un projet neuf met tous les fûts à « DS 1 » : choisis un kit de départ, et dis-le.
- À savoir, de S21 : l'onglet Pas de la batterie montre déjà ses scènes, son motif et un bouton vers Son (`ecrans/pas/Scenes.svelte`, `MotifDePiste.svelte`) ; `ecrans/pas/motifs.ts` travaille sur des `Pas[]`, une rangée de frappes s'y prête. Les fûts d'une scène (`scene.fut1` à `scene.fut8`) n'ont pas encore d'écran : ils sont à toi. De S22 : un pad qui doit garder le clavier après un clic est un `div role="button"` avec `tabindex`.
- Fichiers : `mac/app/src/interface/ecrans/batterie/` ; `mac/contrats/reglages/batterie.json` pour `facade` seulement.
- Fini quand : la capture se compare à `Batterie.png` et se regarde ; poser un pas, changer de modèle et frapper un pad ont leurs essais.

### Les effets, le mixage, les écrans qui vont avec

La couleur (S15) et la dynamique (S18) sont faites. Pour les fiches d'effets, « fini » veut dire, pour chaque effet : à 0 % de mélange la sortie est l'entrée (sous −120 dB) ; changer un réglage ne clique pas ; pas de nombres dénormaux ; le retard annoncé est le vrai ; le coût est noté ; `mac/build/ecoute/effets/` en écrit un avant et un après.

À savoir, de S06 : `mac/moteur/src/effets/LISEZMOI.md`, l'interface `Effet` de `noyau/modules.h`, l'exemple `effets/exemple/gain.cpp`. Un effet s'inscrit sous sa sorte (`reg::code_module::…`) et rend le son traité seul : le mélange, la coupure, le retard du son d'entrée et la pose sans clic sont faits par l'emplacement. Un effet qui crée des harmoniques monte et redescend lui-même (`Surech`). `banc::mesurer_effet` fait les cinq vérifications communes ; `sans_clic()` dit si un réglage clique (les choix et les bascules n'y sont pas : leur fondu se mesure à part).

À savoir, de S15 et S18 (« Ce que les familles faites laissent à reprendre » de ce même `LISEZMOI.md`) : les filtres sans retard, le relais d'un choix sans clic, la saturation dans une boucle et les filtres de `Surech` partagés de `effets/couleur/` s'incluent tels quels, sans les modifier ; `EffetNu`, `clics()`, `repliement_exact()` et `reponse_db()` de `essais/effets/couleur/outils_couleur.h` aussi. Un filtre qui s'éteint tout seul finit en dénormaux après dix secondes de silence : le purger à la fin de chaque lot. `lot.hauteur` donne aux effets la note de la piste (nul avant la première note, et hors des pistes d'instrument).

### S16 · Les effets : le mouvement : Opus 5.6, `high`, M
- Après : S06.
- Chorus, Flanger, Phaser, Trémolo, Vibrato, Rotatif, Hachoir. Les vitesses se synchronisent au tempo.
- À savoir : une vitesse synchronisée se cale sur `lot.ctx->noires` pendant la lecture, pas sur un compteur à elle (`effets/LISEZMOI.md`) ; le sinus rapide de `voix/modulation/courbe.h` sert déjà à l'Anneau.
- Fichiers : `mac/moteur/src/effets/mouvement/`, leurs réglages.
- Fini quand, en plus : les lignes à retard modulées ne font ni clic ni souffle (bruit sous −100 dB) ; une vitesse synchronisée ne dérive pas en 10 minutes.

### S17 · Les effets : l'espace : Fable 5.2, `high`, L
- Après : S06.
- Écho (temps en pas ou en millisecondes, croisé, dérive, filtres dans la boucle, effacement sous le signal), Réverbe (les lieux : salle, nef, plaque, ressort ; durée, taille, avance, amorti, ondulation), Grains, Gel, Résonateur, Largeur.
- À savoir : le Résonateur peut suivre la note de la piste par `lot.hauteur`. L'écho de la DS (`source/coeur/rendu.itcm.arm.c` : un retard, sa réinjection) doit pouvoir se refaire avec l'Écho : donne dans ton `LISEZMOI.md` les réglages qui le refont, et mesure-le contre le cœur (la console est dans les essais : `essais/ds/`). S14, qui s'écrit en même temps, les pose sur le retour Écho d'après le registre.
- Fichiers : `mac/moteur/src/effets/espace/`, leurs réglages.
- Fini quand, en plus : le temps de l'écho est juste à l'échantillon ; la durée de la réverbe est celle demandée à ±5 %, bande par bande ; sa queue décroît sans palier ni battement mesurable ; un son mono reste compatible mono après Largeur.

### S19 · Le mixage, les mesures, l'export : Opus 5.6, `xhigh`, L
- Après : S15, S18. **Donne le jalon C, avec les écrans.**
- Les tranches (volume, pano, largeur, muet, écoute seule), les envois vers les deux retours, le général (égaliseur, colle, limiteur, plafond), la compensation des retards.
- Les mesures : crête, RMS, intensité en LUFS (la norme ITU-R BS.1770, écrite par nous), le spectre par tranche (Accelerate), les sondes du fil (l'onde à chaque étage de la piste choisie). La télémétrie part 30 fois par seconde, et se jette plutôt que d'attendre.
- L'export : hors ligne, seize fois la fréquence là où ça sature ; le morceau ou les pistes séparées ; 24 bits (avec bruit de dispersion) ou 32 bits flottants ; de 44,1 à 96 kHz.
- À savoir, de S06 (`mac/moteur/src/mixage/LISEZMOI.md`, et « Ce qui reste à faire ici » de `noyau/LISEZMOI.md`) : les retards à compenser sont donnés par `Tranche::retard()` et `Atelier::retard()` ; entre les deux côtés aussi (la console DS calcule d'avance, le moteur Atelier a 33 trames de retard à 48 kHz). La queue d'une chaîne d'effets dure 30 s fixes : la remplacer par ce que chaque effet annonce. Les sondes : une méthode de plus aux interfaces, avec un corps par défaut. L'export (`--rendre`, `exporter`) ne rend encore que la console DS : `Atelier::rendre`, sans équipe. Dans `niveaux`, la tranche 7 est le général de l'Atelier, par où passe aussi le son de la console.
- À savoir, de S08 (`mac/moteur/src/lien/LISEZMOI.md`, la note partagée `S08-brancher.md`) : l'écart entre les deux côtés est fixe à la trame près : `FilConsole::retard() − Atelier::retard()`, plus les effets (à 48 kHz : 13,5 ms au bloc de 64, 16,1 à 128, 21,5 à 256, 32,1 à 512). Le plus simple : retarder les événements du côté Atelier de ce nombre quand une piste au moins est du côté DS (dans `Atelier::tour`, entre le meneur et `recevoir`) ; `Moteur::entendre_la_place` est alors à revoir. **L'export ne rend encore que la console seule, avec son propre séquenceur : un pas changé dans l'Atelier n'est pas dans le WAV.** Un `Conducteur` et un `Atelier` sans équipe suffisent ; la console menée se rend hors ligne avec `ds::Partition` (`essais/ds/menee.cpp`). `essais/lien/regie.h` : le moteur entier dans un essai.
- À savoir, de S15 (`effets/couleur/LISEZMOI.md`) : pour l'export à seize fois, `CheminForme` (`couleur/formeur.*`) prend sa qualité dans la recette : un drapeau « hors ligne » de plus dans `Contexte`, lu dans `preparer()`. Les retards des effets de couleur sont fixes (de 52 à 67 trames à 48 kHz). L'égaliseur du général : `concevoir()` et `FiltreBande` de `couleur/bandes.h`, à 176 kHz au moins.
- À savoir, de S18 (« Les poser sur le général » de `effets/dynamique/LISEZMOI.md`) : `effets::dynamique::Compression` et `Limitation` se posent sur le général sans être réécrits. Le limiteur va après le fader du général ; à 3 ms d'anticipation et sans caractère, il retarde de 208 trames ; il vise 0,15 dB sous le plafond. Un Limiteur posé sur une piste la retarde de 610 trames : à compenser. `CreteEntre` lit la vraie crête à 0,03 dB près ; l'intensité demande sa propre mesure.
- À savoir, de S13 : pour un fichier par fût à l'export, un bus par fût dans `SortieInstrument` (`double* futs[FUTS][2]`) ; une sortie directe d'un fût, qui saute les effets de sa piste, est décrite dans « Ce qui reste » de `noyau/LISEZMOI.md` : à faire si l'export la demande, sinon à laisser.
- Ce que les écrans attendent encore du moteur, à envoyer par des messages nouveaux (de 1900 à 1999) : les pistes qu'une scène laisse jouer (`Sequenceur::jouent` : l'app montre `tranche.muet`, qu'une scène peut contredire) ; la baisse de chaque effet de dynamique (`reduction_db()` des deux cœurs : une méthode de plus à `Effet`, avec un corps par défaut) ; la phase des LFO et le niveau du suiveur de la piste choisie. Dis leurs noms et leurs champs dans ton message de fin : S29 les branche aux écrans.
- Fichiers : `mac/moteur/src/mixage/`, ce qu'il faut de `noyau/`, d'`outils/` et de `lien/`.
- Fini quand : l'intensité des signaux d'essai de la norme, refaits par le code, est juste à ±0,1 LU ; la somme des pistes séparées vaut le morceau (sous −100 dB, limiteur coupé) ; deux exports de la démo donnent le même fichier.

### S24 · L'écran Effets : Sonnet 5.6, `high`, M
- Après : S05.
- D'après `Effets.png` : les huit emplacements reliés par le fil, chaque effet en module, la bibliothèque par familles ; glisser un effet dans un emplacement, le déplacer, le retirer, le couper.
- À savoir, de S15 (`mac/moteur/src/effets/couleur/LISEZMOI.md`) : les courbes à dessiner sont dans son tableau (l'Égaliseur) et dans `courbes.cpp` (Saturation, Distorsion, Pli : quatre formules courtes). Au bout de leur course, `coupe_bas` à 20 Hz, `coupe_haut` à 20 kHz, `saturation.graves` à 20 Hz et `bits.frequence` à 48 kHz veulent dire « rien » : l'écran l'écrit (`texte_min` du registre). Filtre : en Formant, `coupure` choisit la voyelle ; en Peigne, c'est sa note. `anneau.suivi` suit la note de la piste.
- À savoir, de S18 (`effets/dynamique/LISEZMOI.md`, la note partagée `S18-effets-dynamique.md`) : la courbe du Compresseur est `reduction_tenue()` de `compression.h` ; la remontée de la Pompe et la fermeture de la Porte ont leur formule dans la note. Les temps du Compresseur et la relâche du Limiteur : 63 % du chemin en dB ; ceux de la Porte et de la Pompe : tout le chemin. L'anticipation du Limiteur s'arrête à 1 ms, même affichée à 0. La Pompe ne suit pas une piste jouée par la console DS. Rien ne montre encore la baisse d'un effet : laisse sa place, S19 l'enverra et S29 la branchera.
- Les effets de mouvement et d'espace (S16, S17) s'écrivent en même temps : ils s'affichent d'après le registre, comme les autres. De S22 : un pad qui doit garder le clavier après un clic est un `div role="button"` avec `tabindex`. Une vue ajoutée à `VUES_DU_CADRE` est comparée d'office par `cadre.test.ts` : ses tolérances vont dans `PERMIS`.
- Fichiers : `mac/app/src/interface/ecrans/effets/`.
- Fini quand : la capture se compare à `Effets.png` et se regarde ; ajouter, déplacer et retirer un effet ont leurs essais et s'annulent ; les 25 effets s'affichent d'après le registre, sans code propre à chacun.

### S25 · L'écran Mixage : Sonnet 5.6, `high`, M
- Après : S05.
- D'après `Mixage.png` : le morceau en une vue, les huit tranches (spectre, effets, envois, pano, largeur, volume, niveaux, muet, écoute seule), les retours, le général, Exporter les pistes.
- À savoir, de S08 : `position` dit la scène, pas les pistes qu'elle laisse jouer : l'écran montre `tranche.muet`, qu'une scène peut contredire ; S19 enverra ce que jouent les scènes, et la baisse du limiteur du général, S29 les branchera. De S19, qui s'écrit en même temps : le spectre, l'intensité et la vraie crête arrivent par `spectres` et `niveaux`, déjà au protocole ; le faux moteur les rejoue.
- De S21 et S22 : une vue ajoutée à `VUES_DU_CADRE` est comparée d'office par `cadre.test.ts`, ses tolérances vont dans `PERMIS` ; un pad qui doit garder le clavier après un clic est un `div role="button"` avec `tabindex`.
- Fichiers : `mac/app/src/interface/ecrans/mixage/`.
- Fini quand : la capture se compare à `Mixage.png` et se regarde ; un fader bouge le projet et s'annule ; les niveaux suivent la télémétrie du faux moteur.

### S29 · Ce que le moteur dit aux écrans : Sonnet 5.6, `high`, M
- Après : S19, S20, S24, S25.
- Brancher aux écrans ce que S19 envoie de plus : la baisse des effets de dynamique (Effets, Mixage), les pistes qu'une scène laisse jouer (Mixage, Pas, les en-têtes de piste), la phase des LFO et le niveau du suiveur (Modulation, Son). Le fil de l'écran Son par les vraies sondes.
- Garder l'écran avec le projet : `atelier.noterEcran(cle, valeur)`, à côté de `piste` et `onglet` (les pages, les voies et les pistes derrière de l'écran Pas ; la vue de la grille).
- La `note` d'un réglage du registre dans le TypeScript fabriqué (`mac/contrats/generer.py`), pour qu'un écran dise ce qu'un réglage ne fait pas encore.
- Fichiers : `mac/app/src/interface/etat/`, ce qu'il faut des écrans, `mac/contrats/generer.py` pour la note.
- Fini quand : chaque télémétrie a un essai avec le faux moteur et un avec le vrai ; un projet rouvert retrouve ses pages et ses voies.

### Les sons

### S30 · La sonothèque : le format, les sons de la DS, Poussés : Opus 5.6, `high`, L
- Après : S14.
- Un son : un JSON dans `mac/sons/` (ses réglages par identifiant, son nom, sa famille, ses caractères, son auteur, ses huit macros). Les 57 sons de la DS importés, dans leurs familles.
- « Poussés » : des règles par famille (unisson, largeur, second filtre, effets) qui donnent une version plus riche et encore reconnaissable.
- Les mesures de chaque son (brillance, durée, attaque, niveau) dans `mac/sons/index.json` : elles placent les sons sur la carte.
- Un son importé qui n'est aucun préréglage exact prend le nom du plus proche, que dit l'import depuis S14 : « d'après Reese », au lieu de « Son de la DS » (`etat/vues.ts`).
- À savoir, de S10 : une table d'ondes se désigne par son rang, qui ne change jamais ; une torsion à 0 % ne coûte rien ; la composante continue n'est retirée que pour la Largeur (une Synchro ou un Miroir en laissent une). De S15, pour « Poussés » : une Saturation Bande de 6 à 12 dB et un Exciteur de 20 à 30 % enrichissent sans changer la hauteur ; le gain des saturations n'est pas compensé (régler `sortie` à la mesure) ; l'Exciteur ne dépend pas du volume du son ; la qualité ×4 par défaut, ×8 seulement où il s'entend.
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
- À savoir, de S13, pour S34 : les 32 modèles de fûts de l'Atelier ont été réglés à la mesure (crête, durée, centre du spectre), jamais écoutés. Ils se changent dans `mac/moteur/src/batterie/modeles.cpp`, puis `modeles.json` se refait (la commande est dans le `LISEZMOI.md` de la batterie).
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
- À savoir, de S08 : l'horloge externe entre dans `Conducteur::tour`, avant `avancer` ; `morceau.horloge` n'est lu par personne. De S13 : la batterie ne relit pas `fut_jeu.muet` (le séquenceur l'applique) : une frappe à la main sur un fût coupé sonne si elle ne passe pas par lui. De S22 : la molette, le toucher et les macros sont déjà des sources de la grille.
- À savoir, de S21, pour la capture : `Partition.pourJouer(k, note)` de `ecrans/pas/partition.ts` dit quoi écrire au pas `k` pour jouer cette note (la note pour la Mélodie, le degré le plus proche pour la Basse, rien pour les Accords et l'Arpège : le pas s'allume), et `versCela(tranche, avant, apres)` en fait une seule opération. Un pas n'a qu'une note : d'un accord joué à la main, la capture garde la plus haute (une décision de « Tes décisions »).
- Fichiers : `mac/moteur/src/materiel/midi.*`, ce qu'il faut de `sequence/` et de `lien/` ; côté app, `cadre/Barre.svelte` et ce qu'il faut d'`etat/` pour la capture. Un message nouveau : de 4000 à 4099.
- Fini quand : une suite de messages datés est jouée à l'échantillon près ; l'horloge reçue tient le tempo à 0,1 BPM près sur 5 minutes ; une phrase jouée pendant la lecture se retrouve dans les pas, au pas près ; aucun essai n'ouvre un vrai port.

### S41 · La charge et le temps réel : Fable 5.2, `high`, L
- Après : S14, S19.
- Mesurer d'abord, puis tenir : le profil de la démo poussée avec huit effets par piste ; vectoriser là où la mesure le dit (NEON, Accelerate) ; le vol de voix ; les réveils des fils ; des blocs de 64 à 1 024 trames.
- À savoir, de S06 : `make -C mac banc` donne la charge du projet de charge (avec les voix d'exemple : 21 % d'un cœur à 48 kHz en un fil ; 30 % tous fils comptés et 7 % du temps à l'horloge avec un fil par piste). La vraie carte n'a jamais été ouverte par un essai : le groupe de travail audio et la priorité des fils de piste n'ont tourné que par la sortie muette. Un fil qui n'arrive pas à entrer dans le groupe continue hors du groupe sans le dire : le faire savoir à l'app.
- À savoir, des fiches du son (leurs `LISEZMOI.md` donnent chaque coût) : une voix d'une scie 0,19 % d'un cœur, de 21 tables 6,9 % ; un filtre 0,38 % par voix, 1,2 % quand sa saturation travaille ; huit fûts de l'Atelier 9 % ; un effet de couleur de 0,4 à 2,2 % ; la grille pleine 22 %. Les huit tables d'ondes sont fabriquées au lancement (17 Mo, 88 ms). Concevoir un `Surech` prend 5 à 10 ms : les effets de couleur gardent les leurs (`effets/couleur/surech_partage.*`), à remonter dans `noyau/surech.cpp` pour qu'un projet plein d'effets s'ouvre plus vite. Les essais du moteur prennent quatre minutes, dont une vingtaine de secondes pour les filtres. `banc_cout_compte_le_calcul` (un rapport de deux temps de calcul) échoue parfois quand la machine est chargée.
- Fichiers : là où la mesure mène, dans `mac/moteur/src/`.
- Fini quand : le projet de charge tient sous la moitié du temps disponible à 128 trames, sur la machine des mesures de `mac/TECHNOS.md` ; aucune empreinte de rendu ne change ; dix minutes sur une sortie muette (BlackHole, s'il est installé) sans un seul décrochage.

### S42 · L'app entière à l'essai : Opus 5.6, `high`, L
- Après : tous les écrans, S19.
- Les parcours complets, fenêtre cachée, avec le vrai moteur : importer, régler, jouer, enregistrer, exporter. Chaque écran contre sa maquette. La robustesse : le moteur tué en lecture, la carte retirée, un fichier abîmé, un projet énorme. Une heure de morceau rendue sans que la mémoire monte.
- Ce qu'aucun essai de l'app ne fait encore sur le vrai moteur : muet et écoute seule ensemble (l'écoute seule l'emporte, des deux côtés), le passage d'une piste de la DS à l'Atelier pendant la lecture.
- À faire avec le vrai moteur, d'après S21 et S22 : poser une note et un verrou pendant la lecture et les entendre ; lancer une scène ; annuler en jouant ; enregistrer, rouvrir, retrouver les verrous ; poser un fil pendant la lecture, le retirer pendant une tenue sans clic ; dessiner un LFO, enregistrer, rouvrir ; suivre le kick. De S08 : au-delà de 8 192 verrous par morceau, le moteur en perd un sans le dire à l'app.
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
- La construction de l'app prévient qu'un morceau de code dépasse 500 Ko (`outils/construire.mjs`) : sans effet dans Electron, à faire taire ou à découper.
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
- Après S08 : `brancher/`, trois WAV. Dans l'app : poser une note, retirer un pas, changer le tempo pendant la lecture.
- Après S10, S11, S13 : les oscillateurs, les filtres, chaque fût (`oscillateurs/`, `filtres/`, `batterie/` : chaque son de la DS, deux frappes telles quelles puis deux en couches ; les 32 modèles neufs, réglés à la mesure seule).
- Après S14 : les 57 sons, DS puis Atelier. C'est l'écoute la plus importante.
- Après S15 à S18 : chaque effet, avant et après (`effets/` : la couleur et la dynamique y sont, ramenées au même volume quand la crête le permet).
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
| Le LFO stéréo (`lfo.stereo`) | Avant S29 | Sans effet aujourd'hui : une source de modulation ne porte qu'une valeur, la même des deux côtés. Le faire demande un second bus et une fiche de plus ; sinon il est marqué « retiré », et la maquette perd une cellule |
| Le swing des notes égrenées | Quand tu veux | Sous certains swings, dont celui de la démo (51 %), les notes égrenées d'un pas impair partent trop tard après la première (2,88 impulsions au lieu de 2), sur la DS comme dans l'Atelier. Gardé tel quel des deux côtés : le corriger change un peu le jeu des projets existants |
| Capturer un accord joué à la main (S40) | Avant S40 | Un pas ne porte qu'une note : la capture garde la plus haute. En garder plusieurs demande un autre format de pas, donc une fiche de plus |
| Le kit de départ d'un projet neuf | Après S23 | Tous les fûts sont à « DS 1 » ; S23 en propose un |

## Conseils

**Pour que le son soit le meilleur possible**
- Mesurer avant d'écouter. Chaque module a son essai chiffré au banc. Ensuite seulement, ton oreille.
- Écouter à chaque jalon, pas à la fin. Un défaut d'oscillateur trouvé après les 200 sons coûte les 200 sons.
- Garder la DS comme étalon. Aucune fiche ne modifie son code : c'est ce qui permet de dire « pareil » avec un chiffre. Un défaut de la DS que la comparaison trouve se corrige à part, dans sa propre session, avec les essais de la DS (l'égrenage, le 22 décembre 2026).
- Ne jamais affaiblir un essai pour qu'il passe. Une visée manquée s'écrit, avec sa raison.
- Se méfier d'une mesure qui ne peut pas échouer. Celle des clics du banc passait toujours : deux sessions l'ont vu en écrivant la leur (corrigée le 22 décembre 2026). Un essai nouveau se vérifie une fois en cassant ce qu'il garde.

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
- À la fusion des écrans (S20, S23, S24, S25) : chacun ajoute au même endroit dans `VUES_DU_CADRE` (`mac/app/outils/galerie.ts`), `galerie/EnVrai.svelte`, `galerie/Galerie.svelte` et `PERMIS` de `essais/app/cadre.test.ts`. Garder tous les ajouts ; dans `EnVrai.svelte`, le type de `maquette` prend chaque nom.
- Après la fusion de S14 et S17 : vérifier l'écho de la DS refait par l'Écho de l'Atelier (S14 pose ses réglages d'après le registre, sans l'effet).
- Après la fusion de S19 : lancer S29 quand les écrans y sont aussi ; ses messages nouveaux (de 1900 à 1999) sont à reporter dans la fiche S29.
- `make -C mac cadence` après chaque vague d'écrans, quand rien d'autre ne tourne.
- Les essais du moteur prennent quatre minutes tels quels : si une fiche en ajoute beaucoup, lui demander `--court` pour ses mesures longues, ou un `BANC`.

- [x] S00
- [x] S01 · [x] S02 · [x] S03 · [x] S04
- [x] S05 · [x] S06 · [x] S07
- [x] S08 · [x] S10 · [x] S11 · [x] S12
- [ ] S14 · [x] S13 · [x] S15 · [ ] S20
- [ ] S16 · [ ] S17 · [x] S21 · [x] S22
- [x] S18 · [ ] S30 · [ ] S23 · [ ] S24
- [ ] S19 · [ ] S31 · [ ] S25 · [ ] S26
- [ ] S32 · [ ] S33 · [ ] S34 · [ ] S27
- [ ] S28 · [ ] S40 · [ ] S41 · [ ] S29
- [ ] S42
- [ ] S44 · [ ] S43
- [ ] S45
