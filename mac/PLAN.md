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
- Fait le 22 décembre 2026 : **S16, S20, S23, S24 et S25**. Les sept effets de mouvement (19 effets sur 25), et les écrans Son, Batterie, Effets et Mixage : il ne manque que la Sonothèque et les Réglages. DS | ATELIER passe une piste d'un côté à l'autre.
- Fait le 22 décembre 2026 : **S14, S17, S19, S27, S28 et S40**. Les sons de la DS se traduisent pour le moteur Atelier (37 des 57 sons d'usine tiennent les quatre visées contre la console ; les 20 autres ont leur raison, et S35 les reprend). Les 25 effets sont là. Le mixage : les deux côtés alignés, le général et son limiteur, l'intensité, les spectres, l'export du projet entier par le moteur Atelier. Les claviers MIDI, l'horloge reçue et envoyée, la capture de ce qu'on joue. Les réglages et les menus de macOS. Importer montre les vrais écrans de la DS. Le registre compte 510 réglages, le protocole 47 messages.
- **Les jalons B et C sont atteints, à l'écoute près** : il reste à brancher aux écrans ce que le moteur dit de plus (S29), et à rapprocher de la DS les 20 sons qui s'en écartent (S35).

## Les jalons

| Jalon | Ce que tu peux faire | Après |
|---|---|---|
| **A · Elle joue** | L'app se lance, lit la carte de la R4, importe un projet et le joue avec le son exact de la DS. Enregistrer, exporter un WAV. | S00 à S05 |
| **B · Le son Atelier** | Le nouveau moteur joue les sons de la DS, plus propres. Le bouton DS / Atelier compare. L'écran Son règle tout. | S06 à S08, S10 à S14, S20, S35 |
| **C · Effets et mixage** | Les 25 effets, les retours, le général, l'export fin. Les écrans Pas, Modulation, Batterie, Effets, Mixage. | S15 à S19, S21 à S25, S29 |
| **D · Les sons** | La sonothèque : 200 sons, la carte, Varier, Croiser. | S26, S30 à S34 |
| **E · Prête à sortir** | Claviers MIDI, charge tenue, app essayée de bout en bout, DMG, dépôt prêt à s'ouvrir. | S27, S28, S40 à S45 |

Le jalon A arrive vite parce qu'il reprend le code de la DS tel quel. Il reste utile ensuite : c'est le côté DS du bouton DS / Atelier, et la référence de tous les essais.

## Combien ça coûte

La première fiche a coûté bien moins que le barème de l'app TakoTakt ne le laissait prévoir : à ce rythme, les 41 fiches tiennent dans **une semaine de quota**. C'est une estimation, que chaque vague corrige : le pilote relève la jauge avant et après.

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

Faits : le séquenceur branché au moteur (S08), les oscillateurs (S10), les filtres (S11), les modulations (S12), la batterie (S13), les sons de la DS traduits pour ce moteur (S14), les écrans Son (S20), Pas (S21), Modulation (S22) et Batterie (S23). Le détail et les mesures : `mac/PLAN-FAIT.md`. Reste ce que la comparaison de S14 a trouvé de différent entre les deux moteurs.

### S35 · Tels quels, la suite : ce qui manque au moteur : Fable 5.2, `high`, L
- Après : S14, S19.
- S14 a comparé à la console les 57 sons d'usine et 200 sons au hasard : 37 sons d'usine tiennent les quatre visées, 20 s'en écartent pour une raison connue (la table de `mac/moteur/essais/tels_quels/LISEZMOI.md`, et « Ce qu'il manque au moteur »). Ceux qui s'entendront : Reese, Accordéon, Stab quinte (une saturation sous un unisson), la Caisse (un bruit saturé). Cette fiche donne au moteur ce qui lui manque pour les rejoindre, sans rien retirer à ce qu'il fait de plus.
- Dans les oscillateurs : un sous-oscillateur et un bruit par unité d'unisson, comme la DS ; un bruit borné à 16 kHz pour les sons de la DS.
- Dans les filtres : la DS sature chaque voix d'unisson à part, l'Atelier leur somme devant un seul filtre. Un filtre par unité pour le type DS, si la mesure le paie ; son coût se dit.
- Dans la voix : la glisse de la DS est exponentielle, celle de l'Atelier droite (un choix de plus, ou la loi de la DS pour ses sons). Dans la grille : la coupure d'un filtre de type DS se borne après l'enveloppe, pas avant.
- Dans le mixage : un passe-haut à 5 Hz sur le général, comme la sortie de la console ; sans lui un son dissymétrique garde du continu pendant la note.
- Dans la batterie : `fut_couleur.volume`, la saturation et les aigus valent aussi pour un son de la DS rejoué tel quel (`batterie/coup.cpp`), ce que l'import ne peut donc pas écrire : à trancher, puis l'import écrit les couches (`couches_de_la_ds`). L'essai `tels_quels_les_couches_changeraient_le_son_tel_quel` dira quand c'est fait.
- L'écho : l'import le pose (les réglages de `effets/espace/depuis_ds.h`, les mêmes que ceux de S14), et S17 l'a mesuré contre le cœur de la console à 0,15 dB près par répétition. Reste à comparer un projet entier joué des deux côtés, son écho compris.
- Un verrou fait sauter un réglage continu sans glisser (`noyau/table.h`). Le fader y va maintenant en 2 ms (S19), les effets de mouvement s'en gardent (S16) ; le `melange` d'un emplacement (`effets/chaine.cpp`) et les effets de couleur et de dynamique n'ont pas été mesurés ainsi : mesurer, puis corriger où cela claque.
- Des Grains gelés, très courts et rares, peuvent se taire plus de huit secondes entre deux grains qui tombent sur du son : la chaîne les croirait éteints (`Effet::silence_s()`, à redéfinir pour eux ; vu par S17, pas mesuré).
- Les seize sons au hasard que S14 n'explique pas. L'exemple du champ `atelier` dans `mac/contrats/PROJET.md` montre `"piste.cote": 1`, que l'import n'écrit pas.
- Fichiers : `mac/moteur/src/voix/` (oscillateurs, filtres, `synthe.*`), `noyau/grille.*` et `noyau/table.*`, `mixage/` pour le passe-haut, `batterie/coup.*`, `effets/chaine.*`, `outils/importer_son.*`, `mac/moteur/essais/tels_quels/`, le registre s'il faut un réglage de plus.
- Fini quand : le tableau de S14 refait (`--banc tels_quels_tableau`) ; chaque son d'usine tient les quatre visées, ou son écart restant est dit avec sa raison et ce qu'il coûterait ; plus aucun son au hasard inexpliqué ; aucune empreinte de rendu ne change pour un son qui ne se sert pas de ce qui est ajouté ; le coût de chaque ajout est noté pour S41.

### Les effets, le mixage, les écrans qui vont avec

Les 25 effets sont faits (la couleur S15, le mouvement S16, l'espace S17, la dynamique S18), comme le mixage, les mesures et l'export (S19) et les écrans Effets (S24) et Mixage (S25). Reste à brancher aux écrans ce que le moteur dit de plus.

### S29 · Ce que le moteur dit aux écrans : Opus 5.6, `high`, L
- Lancée en Opus plutôt qu'en Sonnet : aucune maquette ne la cadre, elle traverse les six écrans, l'état de l'app et le générateur des contrats.
- Après : S19, S27, S40 (fusionnées : elle est prête).
- Brancher aux écrans ce que S19 envoie de plus : la baisse des effets de dynamique (Effets, où sa place est réservée ; Mixage, pour le limiteur du général), les pistes qu'une scène laisse jouer (Mixage, Pas, les en-têtes de piste), la phase des LFO, le niveau du suiveur et la place d'une source sur la jauge qu'elle mène (Modulation, Son), le spectre derrière la courbe de l'Égaliseur. Le fil de l'écran Son par les vraies sondes.
- La liste des claviers MIDI dans Réglages, par les messages de S40 (S27 a laissé sa place).
- Dans l'état de l'app : `atelier.exporter(quoi)` (l'écran Mixage passe aujourd'hui tout droit par `window.atelier.fichiers.exporter`) ; `atelier.noterEcran(cle, valeur)`, à côté de `piste` et `onglet`, pour garder avec le projet les pages, les voies et les pistes derrière de l'écran Pas, la vue de la grille, la seconde face des modules de l'écran Son.
- Dans le cadre : le nom de la boîte du son suit le modèle choisi à la batterie ; le kit de départ d'un projet neuf dans `projetNeuf` (`mac/app/src/modele/projet.ts`), tel que « Tes décisions » le dit.
- Au registre (`mac/contrats/generer.py`) : la `note` d'un réglage dans le TypeScript fabriqué, pour qu'un écran dise ce qu'un réglage ne fait pas encore ; un texte pour le haut d'une course, comme `texte_min` pour le bas (« Non » : coupe-haut à 20 kHz, `bits.frequence` à 48 kHz), et `texte_min` aux coupe-bas et à `saturation.graves`, qui ne l'ont pas.
- La tolérance « DS | Atelier, Varier, Garder » de `essais/app/cadre.test.ts` vaut 0,14 depuis que le bouton était grisé : la redescendre à ce que chaque vue mesure.
- À savoir, de S24 : annuler un échange entre deux emplacements éloignés recrée les effets dans le moteur (leurs queues s'arrêtent). De S20 : les lois des ondes, des filtres et des enveloppes sont recopiées en TypeScript dans `ecrans/son/`.
- À savoir, de S19 (`mac/moteur/src/lien/LISEZMOI.md`, la note partagée `S19-mixage-export.md`) : `jouent` (1900 : `pistes` u8[5], `futs` u8[8] ; ce qu'on entend, là où `tranche.muet` est ce que dit le projet), `baisses` (1901 : une valeur en dB par emplacement des huit tranches, et `limiteur` pour le général), `modulations` (1902 : pour la piste d'`ecoute.sondes`, la phase et la valeur des quatre LFO, le niveau du suiveur). `sondes` (six étages de 128 points, le premier toujours vide) et `spectres` (64 bandes) sont remplis, sur demande : `ecoute.sondes` et `ecoute.spectres`, à rendre (255 et 0) en quittant l'écran. `cleDeTelemetrie` (`principal/telemetrie.ts`) ne regroupe pas encore ces trois messages. « Exporter les pistes » rend les pistes avant le général : à dire à l'écran.
- À savoir, de S40 (la note `S40-claviers-horloge.md`) : tout est dans `atelier.claviers` (`ports.entrees`, `ports.sorties`, `regler(entree, { active, vers, horloge })`, `choisirSortie(id)`, `apprendre(macro)`, `delier(macro)`, `liens`) ; `ports` vaut `null` tant que le moteur n'a pas répondu, et la liste est vide dans les essais (la montrer par `FauxPont.dire([{ type: 'midi_ports', … }])`). L'envoi de l'horloge demande deux choses : `morceau.envoi_horloge` (au projet, sans bouton aujourd'hui) et une sortie choisie. `apprendre` n'a pas de bouton : le nom d'une macro du dock serait sa place.
- À savoir, de S27 (la note `S27-reglages-menus.md`) : la place de la liste est la page « Claviers » de `ecrans/reglages/Ecran.svelte` ; le modèle d'un choix gardé et redit à un moteur neuf est `ecrans/reglages/sortie.svelte.ts` ; ne rien envoyer à un moteur neuf avant `projet_debut` (`coque.test.ts` l'exige). `COQUE.menus` de `textes/coque.ts` ne sert plus : à retirer.
- Fichiers : `mac/app/src/interface/etat/`, `cadre/`, ce qu'il faut des écrans, `mac/app/src/modele/projet.ts` pour le kit, `mac/contrats/generer.py` et les fichiers du registre pour les textes de bout de course.
- Fini quand : chaque télémétrie a un essai avec le faux moteur et un avec le vrai ; un projet rouvert retrouve ses pages et ses voies ; chaque écran est regardé contre sa maquette.

### Les sons

### S30 · La sonothèque : le format, les sons de la DS, Poussés : Opus 5.6, `high`, L
- Après : S14.
- Un son : un JSON dans `mac/sons/` (ses réglages par identifiant, son nom, sa famille, ses caractères, son auteur, ses huit macros). Les 57 sons de la DS importés, dans leurs familles.
- « Poussés » : des règles par famille (unisson, largeur, second filtre, effets) qui donnent une version plus riche et encore reconnaissable.
- Les mesures de chaque son (brillance, durée, attaque, niveau) dans `mac/sons/index.json` : elles placent les sons sur la carte.
- Un son importé qui n'est aucun préréglage exact prend le nom du plus proche, que dit l'import depuis S14 : « d'après Reese », au lieu de « Son de la DS » (`etat/vues.ts`).
- À savoir, de S10 : une table d'ondes se désigne par son rang, qui ne change jamais ; une torsion à 0 % ne coûte rien ; la composante continue n'est retirée que pour la Largeur (une Synchro ou un Miroir en laissent une). De S15, pour « Poussés » : une Saturation Bande de 6 à 12 dB et un Exciteur de 20 à 30 % enrichissent sans changer la hauteur ; le gain des saturations n'est pas compensé (régler `sortie` à la mesure) ; l'Exciteur ne dépend pas du volume du son ; la qualité ×4 par défaut, ×8 seulement où il s'entend.
- À savoir, de S16, pour « Poussés » : un Chorus par défaut (3 voix, 35 %) élargit une piste mono sans la creuser en mono ; Phaser et Flanger se règlent à 50 % de mélange, le Vibrato à 100 % ; le Vibrato retarde la piste de son « retard » (le baisser à 1 ms quand la profondeur le permet). Le LFO de la DS sur la hauteur ou le volume se refait par les LFO d'une voix, pas par ces effets.
- À savoir, de S14 (`mac/moteur/essais/tels_quels/LISEZMOI.md`, la note `S14-tels-quels.md`) : `importer_son(patch, volume)` traduit un son ; l'import dit `proches[t] = { nom, ecart }` (la démo : Flûte 0,85, Reese 12,87, Chœur 4,04, Caisse 3,01 : à toi de dire jusqu'où « d'après » a un sens). Trois réglages que l'import pose et qu'un son poussé doit garder, ou ôter exprès : `osc.fin` à −2,09 centièmes (la console joue de tant sous le diapason), un `palier` de 0,98 ms aux deux enveloppes, le volume du projet dans `tranche.volume`. Les sons d'où partir sans mauvaise surprise sont les 37 du tableau ; Reese, Accordéon et Stab quinte ne sont pas la DS dans l'Atelier : les pousser franchement. `tels_quels::comparer(patch, jeu)` mesure un son contre sa traduction.
- S35 rapproche le moteur de la DS pendant cette fiche : les sons de la DS de `mac/sons/` se refont par une commande, jamais à la main, pour être refaits après elle.
- À savoir, de S17 (`mac/moteur/src/effets/espace/LISEZMOI.md`) : un Résonateur qui suit la note sort de 11 à 24 dB plus fort qu'il n'entre ; le caractère des six lieux de la Réverbe, la nappe du Gel et le sifflement du ressort sont réglés par principe, pas à l'oreille. De S19 : le limiteur du général ne touche à rien sous son plafond ; au-dessus on l'entend (`intensite` et `baisses.limiteur` le disent) : régler les sons assez bas. `atelier-moteur --rendre - x.wav --messages` rend tout projet dit par ses messages.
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
- À savoir, de S19, pour les trois : une saturation ne replie plus dans ce qu'on entend, mais un son aigu et très saturé (C6 et plus) gagne à passer à la qualité ×8. De S17 : les effets d'espace n'ont jamais été écoutés.
- Une cinquantaine de sons chacune, pour arriver à 200 avec ceux de la DS. Chaque son a ses huit macros nommées et ses caractères. Ils se servent de ce que la DS n'a pas : tables d'ondes, second filtre, grille, effets.
- Fichiers : `mac/sons/<famille>/`.
- Fini quand : les essais de S30 passent sur chaque son ; les sons d'une famille ne se ressemblent pas (leurs mesures s'étalent sur la carte) ; `mac/build/ecoute/sons/` écrit chacun sur la même phrase. **C'est toi qui gardes ou jettes** : une IA mesure un son, elle ne l'entend pas.

### S26 · L'écran Sonothèque : Sonnet 5.6, `high`, L
- Après : S05, S30.
- D'après `Sonotheque.png` : les familles, l'origine (DS, Atelier, Mes sons), les caractères, la recherche, la liste avec ses ondes, la carte des sons, le détail, Varier, Croiser ; écouter un son dans la boucle sans le charger.
- À savoir, de S20 : dans la barre du son (`cadre/EntetePiste.svelte`), précédent et suivant sont encore grisés, faute de sonothèque : ils sont à toi. De S21 à S25 : une vue ajoutée à `VUES_DU_CADRE` est comparée d'office par `cadre.test.ts`, ses tolérances vont dans `PERMIS` ; un pad qui doit garder le clavier après un clic est un `div role="button"` avec `tabindex`.
- Fichiers : `mac/app/src/interface/ecrans/sonotheque/` ; `cadre/EntetePiste.svelte` pour précédent et suivant.
- Fini quand : la capture se compare à `Sonotheque.png` et se regarde ; chercher, filtrer, écouter et charger ont leurs essais ; la liste de 200 sons défile sans à-coup.

### Prête à sortir

### S41 · La charge et le temps réel : Fable 5.2, `high`, L
- Après : S14, S19, S35 (elle retouche les mêmes fichiers des voix).
- Mesurer d'abord, puis tenir : le profil de la démo poussée avec huit effets par piste ; vectoriser là où la mesure le dit (NEON, Accelerate) ; le vol de voix ; les réveils des fils ; des blocs de 64 à 1 024 trames.
- À savoir, de S06 : `make -C mac banc` donne la charge du projet de charge (avec les voix d'exemple : 21 % d'un cœur à 48 kHz en un fil ; 30 % tous fils comptés et 7 % du temps à l'horloge avec un fil par piste). La vraie carte n'a jamais été ouverte par un essai : le groupe de travail audio et la priorité des fils de piste n'ont tourné que par la sortie muette. Un fil qui n'arrive pas à entrer dans le groupe continue hors du groupe sans le dire : le faire savoir à l'app.
- À savoir, des fiches du son (leurs `LISEZMOI.md` donnent chaque coût) : une voix d'une scie 0,19 % d'un cœur, de 21 tables 6,9 % ; un filtre 0,38 % par voix, 1,2 % quand sa saturation travaille ; huit fûts de l'Atelier 9 % ; un effet de couleur de 0,4 à 2,2 % ; la grille pleine 22 %. Les huit tables d'ondes sont fabriquées au lancement (17 Mo, 88 ms). Concevoir un `Surech` prend 5 à 10 ms : les effets de couleur gardent les leurs (`effets/couleur/surech_partage.*`), à remonter dans `noyau/surech.cpp` pour qu'un projet plein d'effets s'ouvre plus vite. Les essais du moteur prennent quatre minutes, dont une vingtaine de secondes pour les filtres. `banc_cout_compte_le_calcul` (un rapport de deux temps de calcul) échoue parfois quand la machine est chargée.
- À savoir, de S19 (`mac/moteur/src/mixage/LISEZMOI.md`) : les filtres de `noyau/surech.*` sont plus raides (une saturation ne replie plus dans ce qu'on entend) : 0,12 point d'un cœur de plus par piste et par effet qui sature, et du retard (à 48 kHz : 58 trames pour les voix, 117 pour une Saturation, 660 pour un Limiteur ; le double à 44,1). Le projet de charge en un fil : de 24,3 à 26,4 % d'un cœur à 48 kHz ; le bout du général, 1,1 % de plus. Une note du clavier met de 5,5 à 6,9 ms dans le moteur, dont 4,3 pour le limiteur du général. L'export tourne dans un seul fil : l'équipe rendrait le même son, plus vite. Tout cela est à remesurer au calme.
- À savoir, de S40 : une note de clavier sonne un bloc et 1 ms après son heure, plus le moteur et la carte (à 128 trames et 48 kHz : 3,7 ms avant le moteur) : c'est le prix d'un écart toujours égal. De S14 : le tableau des sons prend 17 minutes à trois processus.
- Fichiers : là où la mesure mène, dans `mac/moteur/src/`.
- Fini quand : le projet de charge tient sous la moitié du temps disponible à 128 trames, sur la machine des mesures de `mac/TECHNOS.md` ; aucune empreinte de rendu ne change ; dix minutes sur une sortie muette (BlackHole, s'il est installé) sans un seul décrochage.

### S42 · L'app entière à l'essai : Opus 5.6, `high`, L
- Après : tous les écrans, S19.
- Les parcours complets, fenêtre cachée, avec le vrai moteur : importer, régler, jouer, enregistrer, exporter. Chaque écran contre sa maquette. La robustesse : le moteur tué en lecture, la carte retirée, un fichier abîmé, un projet énorme. Une heure de morceau rendue sans que la mémoire monte.
- Ce qu'aucun essai de l'app ne fait encore sur le vrai moteur : muet et écoute seule ensemble (l'écoute seule l'emporte, des deux côtés), le passage d'une piste de la DS à l'Atelier pendant la lecture.
- À faire avec le vrai moteur, d'après S21 et S22 : poser une note et un verrou pendant la lecture et les entendre ; lancer une scène ; annuler en jouant ; enregistrer, rouvrir, retrouver les verrous ; poser un fil pendant la lecture, le retirer pendant une tenue sans clic ; dessiner un LFO, enregistrer, rouvrir ; suivre le kick. De S08 : au-delà de 8 192 verrous par morceau, le moteur en perd un sans le dire à l'app.
- Aucun des écrans n'a été essayé avec le vrai moteur ni vu dans une fenêtre visible : Son (une coupure réglée s'entend, DS | ATELIER en jouant), Batterie (un modèle changé, une couche tournée, un pad du côté Atelier), Effets (poser, déplacer, retirer en jouant, sans clic), Mixage (les spectres, l'intensité, la vraie crête, l'export d'un WAV par piste). À 1180 × 760, les dessins des modules d'effets ne font que 55 px de haut : à regarder.
- À savoir, de S19 : `Regie` (`essais/lien/regie.h`) a le vrai général, tout y sort 208 trames plus tard ; l'établi (`banc::Etabli`) ne l'a pas. De S40 : `Regie` a une heure simulée et des ports MIDI écrits d'avance ; à faire avec le vrai moteur : une phrase capturée puis entendue au tour suivant, EXT coupé en pleine lecture. De S27 : une entrée de menu s'essaie par `app.demander({ faire: 'menu', id })`. De S28 : l'aperçu d'Importer, pour la démo, un autre projet et un fichier abîmé.
- Fichiers : `mac/app/essais/`.
- Fini quand : tout est vert trois fois de suite ; ce qui s'écarte encore des maquettes est listé.

### S44 · La sécurité : Opus 5.6, `xhigh`, M
- Après : S42.
- La coque Electron relue (CSP, pont, navigation bloquée, aucun réseau). Les fichiers hostiles (`.sds`, `.atelier`, sons) passés au fuzz dix minutes chacun, avec le LLVM de Homebrew. La prise du moteur : ses droits, son secret.
- Décider si le mode d'essai reste dans l'app publiée : il laisse exécuter du code dans la page.
- Au lancement par `make -C mac lancer`, Electron écrit une ligne `sandbox_extension_issue_file failed … Electron Helper.app/Contents/Resources … Operation not permitted`. L'app marche (la fenêtre, le son, le moteur) : dire d'où vient cette ligne, si le bac à sable des processus d'Electron est bien en place malgré elle, et si elle reste dans l'app empaquetée.
- À savoir, de S28 : `window.atelier.ds.apercu(sds)` prend les octets du projet, pas un chemin, et lance `atelier-apercu` sur un fichier d'un dossier temporaire de l'app, retiré aussitôt. De S40 : rien n'ouvre le MIDI avant que l'app le demande (`midi_lire`) ; `midi_coremidi.cpp` n'a jamais ouvert un vrai port.
- Fichiers : ce que la revue trouve.
- Fini quand : aucun plantage au fuzz ; chaque trouvaille est corrigée avec son essai, ou listée.

### S43 · Le paquet : Sonnet 5.6, `medium`, M
- Après : S42.
- `electron-builder` : un DMG pour puce Apple, le moteur dans les ressources, l'icône, les types de fichier `.atelier` et `.sds`, une signature « ad hoc ». La signature et la notarisation avec tes identifiants sont documentées, et jamais lancées par une session.
- Le texte que macOS montre pour demander l'accès aux volumes amovibles (la carte de la R4).
- La construction de l'app prévient qu'un morceau de code dépasse 500 Ko (`outils/construire.mjs`) : sans effet dans Electron, à faire taire ou à découper.
- À savoir, de S28 : un programme de plus à embarquer et à signer, `atelier-apercu` (460 Ko), dans le même dossier qu'`atelier-moteur`. S'il manque, rien ne plante : Importer écrit « Pas d'aperçu ». À vérifier dans le paquet. De S27 : « Ouvrir un récent » n'est pas au menu de macOS (les récents sont dans le menu du projet).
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
| Le kit de départ d'un projet neuf | Avant S29 | S23 propose : Kick « Rond », Caisse « Claire », Charley « 808 » (les sons de la DS, tels quels), Ouvert « Long », Clap « Salle », Tom « Peau », Perc « Bois », Ride « Cloche » ; Charley et Ouvert dans le même groupe d'étouffement. Sans autre avis, S29 l'écrit ; aujourd'hui tous les fûts sont à « DS 1 » |
| Le limiteur du général, allumé par défaut | Quand tu veux | Il retarde tout de 4,3 ms (sur 5,5 à 6,9 ms dans le moteur pour une note du clavier). `general.limiteur` le coupe ; S41 mesurera ce qu'on peut y gagner |
| Un projet importé reste du côté DS | Quand tu veux | Choix de S14 : l'import traduit les sons mais ne passe aucune piste du côté Atelier ; DS \| ATELIER le fait, piste par piste. Une ligne suffit pour l'inverser |
| En EXT sans horloge reçue, « lire » joue au tempo du morceau | Quand tu veux | Choix de S40 ; sur la DS, la touche ne fait alors rien |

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
- À la fusion d'un écran (S26) : il ajoute au même endroit que les autres dans `VUES_DU_CADRE` (`mac/app/outils/galerie.ts`), `galerie/EnVrai.svelte`, `galerie/Galerie.svelte` et `PERMIS` de `essais/app/cadre.test.ts`. Garder tous les ajouts ; dans `EnVrai.svelte`, le type de `maquette` prend chaque nom.
- S35 avant S41 : les deux retouchent les voix. S30 refait les sons de la DS par une commande : la relancer après S35.
- `make -C mac cadence` après chaque vague d'écrans, quand rien d'autre ne tourne.
- Les essais du moteur prennent quatre minutes tels quels : si une fiche en ajoute beaucoup, lui demander `--court` pour ses mesures longues, ou un `BANC`.

- [x] S00
- [x] S01 · [x] S02 · [x] S03 · [x] S04
- [x] S05 · [x] S06 · [x] S07
- [x] S08 · [x] S10 · [x] S11 · [x] S12
- [x] S14 · [x] S13 · [x] S15 · [x] S20
- [x] S16 · [x] S17 · [x] S21 · [x] S22
- [x] S18 · [x] S23 · [x] S24 · [x] S19
- [x] S25 · [x] S27 · [x] S28 · [x] S40
- [ ] S29 · [ ] S30 · [ ] S35
- [ ] S26 · [ ] S31 · [ ] S41
- [ ] S32 · [ ] S33 · [ ] S34
- [ ] S42
- [ ] S44 · [ ] S43
- [ ] S45
