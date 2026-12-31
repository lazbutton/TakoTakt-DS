# Plan : ce que les 27 posts apprennent à TakoTakt

Huit sessions OpenCode, **44 $ au plus sur 52**, 8 $ de réserve. Écrit le 31 décembre 2026 d'après `takotakt.json` (la collection Instagram de l'utilisateur) comparé au code. Chaque session se lit seule : « Les règles », puis la sienne.

| Session | Quoi | Modèle | Plafond | Cumul |
|---|---|---|---|---|
| 1 | La DS : dix sortes d'accords, LINK | Sonnet 5.6 `high` | 4 $ | 4 $ |
| 2 | Les mêmes accords et LINK, iPhone et Mac | Sonnet 5.6 `high` | 4 $ | 8 $ |
| 3 | Le moteur : note courte, retard par fût, 5/16, écho à deux côtés | **Opus 5.6** `high` | 8 $ | 16 $ |
| 4 | Les écrans de la session 3, Rumble, longueurs impaires | Sonnet 5.6 `high` | 5 $ | 21 $ |
| 5 | Les motifs prêts : sept batteries, trois basses | Sonnet 5.6 `high` | 4 $ | 25 $ |
| 6 | Le kick : ses couches à l'écran, accordé au morceau | Sonnet 5.6 `high` | 5 $ | 30 $ |
| 7 | La compression multibande | **Opus 5.6** `high` | 9 $ | 39 $ |
| 8 | La passe finale | Sonnet 5.6 `high` | 5 $ | **44 $** |

**Si l'argent manque**, on coupe par la fin : la 7, puis la 6. Les 5 $ de la 8 sont gardés dès le début : aucune session ne part si elle peut faire descendre le solde sous 5 $. Après chaque session l'app et la ROM restent entières.

## Où on en est

| Session | État | Coût réel | Commit |
|---|---|---|---|
| 1 à 8 | à faire | | |

## Comment lancer (l'utilisateur)

1. Attendre que la session OpenCode « Fusion des instruments, 19 essais, publication » ait fini et committé : le plan part de sa branche, `claude/reprise-fusion-publication`.
2. Regarder le solde de la clé : cette session-là en prend aussi. Moins de 52 $ : on coupe par la fin.
3. Ouvrir dans OpenCode le dossier de ce plan, pour les huit sessions (la même branche, l'une après l'autre).
4. Une conversation neuve par session, puis `/fiche 1` ; `/fiche-opus 3` et `/fiche-opus 7` pour les deux d'Opus.
5. Le coût affiché passe une fois et demie le plafond : arrêter, et demander où ça en est.

Ne pas choisir un modèle « Opus slot » ou « Sonnet slot » : ce sont ceux de FreeLLMAPI, pas Claude.

## Les règles

**D'où part l'argent**, mesuré sur les quatre dernières sessions OpenCode de l'utilisateur : la réponse écrite n'en fait que 10 à 24 %. Le reste est du contexte relu à chaque appel (220 000 à 260 000 jetons en moyenne) ou repayé après une attente. Une session a perdu 5,79 $ sur 11,52 parce que dix attentes de plus de cinq minutes ont vidé le cache.

1. **Aucune attente de plus de quatre minutes** : un essai long part en arrière-plan, sa sortie dans un fichier, et on le relit par `tail` en continuant autre chose.
2. **Contexte sous 150 000 jetons.** Au-delà : committer, écrire deux lignes ici, s'arrêter. Une conversation neuve reprend.
3. **Ouvrir ce que la session nomme**, aux lignes dites, par morceaux. Jamais un `CLAUDE.md` ni un `LISEZMOI.md` en entier.
4. **Les sorties dans un fichier**, `tail -20` ensuite. Jamais un journal de compilation à l'écran.
5. **N'essayer que ce qu'on a touché.** La suite entière est à la session 8.
6. Pas de sous-agent, pas de recherche web, pas de MCP.
7. `git commit` sur la branche à la fin de chaque point ; jamais de `push`, de fusion dans `main`, d'installation ni de publication : c'est l'utilisateur.

Les numéros de ligne sont ceux de `main` au 31 décembre (48311a36) : un décalage de quelques lignes est normal, chercher alors le nom.

**Ce qui vaut partout**
- Un réglage neuf : dans le JSON de son module (`mac/contrats/reglages/`), au premier `n` libre, à la fin ; un choix neuf, à la fin de ses choix. Puis `make -C mac figer`. **Ni l'un ni l'autre ne change la version du `.atelier`** (`contrats/PROJET.md`, « Une version de plus »).
- Au repos, rien ne bouge : un morceau d'avant rend les mêmes octets. C'est l'essai de chaque point du moteur.
- Un réglage de plus décale les tirages des essais au hasard (`sortes.test.ts`, `kits-de-plus.test.ts`, `croiser.test.ts`) : regarder ce que le tirage a fait avant d'y toucher.
- `bureau-reste.test.ts` et `bras-sound.test.ts` réclament que chaque réglage soit à l'écran, ou dans `MANQUE` / `LAISSES` avec sa raison.
- L'écran parle anglais, en capitales ; ses mots sont dans `mac/app/src/interface/textes/`.

---

## Session 1 · La DS : dix sortes d'accords et LINK

**Départ** : les fichiers du plan sont déjà committés sur cette branche ; `git merge claude/reprise-fusion-publication`, qui porte les 159 instruments et les sons de batterie de la carte de l'utilisateur. Sans elle, la ROM les perdrait. Pas finie, ou pas committée : s'arrêter et le dire.

**1. Le cœur est écrit et essayé** : `git apply PLAN-POSTS-accords.patch` (`source/coeur/accords.c`, `accords.h`). Il ajoute au bout de `QUALITES` : m11, 13, 13sus, 7b9, 7#9, 7alt, maj7#11, mMaj9, 69, m69 ; et `accord_lier(avant, a)`, qui choisit renversement, octave et « + Basse » pour que les voix du haut bougent le moins possible. Déjà vérifié avec les sons de la carte : la ROM se compile (232 octets de code pour les dix sortes, ITCM inchangée), `essais/essais` à 0 échec, les 21 sortes d'avant et les degrés inchangés, aucun accord reconnu autrement au clavier.
Pas de « / » dans un nom : la page s'en sert pour la basse (`C/E`), d'où « 69 ».

**2. Les noms courts**
- `pieuvre/source/ui/page_accords.h:37`, `COURTES` : ajouter, dans l'ordre, `"MI11", "13", "13SU", "7B9", "7#9", "7ALT", "MA#11", "-MA9", "69", "MI69"`. La case fait 24 pixels utiles : raccourcir ce qui déborde. `SUITE` (dans `dessiner_degre`) n'a rien à recevoir : un degré ne donne jamais ces sortes.
- `source/ds/ui.c:2330`, `qualite_courte` (iPad et 3DS) : raccourcir `maj7#11`, `mMaj9`, `13sus`.
- TYPE va tout seul jusqu'au bout (`champs.h:91` lit `NB_QUALITES`).

**3. LINK**
- `B_LIER` dans `source/ds/ui_ids.h:119`, à la fin de l'énumération.
- L'action, dans `pieuvre/source/ui/gestes.h:475` et `source/ds/ui.c:8155` (à côté de `B_APPRENDRE`, sous `du_chef("Accords")` comme ses voisins) : relier l'accord choisi à celui d'avant (le premier : au dernier), le faire entendre (`seq_ecouter_accord`), puis choisir le suivant. Appuyer plusieurs fois parcourt donc la suite.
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
**Documents** : la page Accords de `pieuvre/LISEZMOI.md` ; dans `LISEZMOI.md`, chercher « mMaj7 ». Une ligne dans `REPRENDRE.md` : ce plan est en cours.
**Fini quand** : tout à 0 échec, et `pieuvre/takotakt.nds` prête pour la carte. L'utilisateur la pose avec `pieuvre/outils/carte.sh`.

## Session 2 · Les mêmes accords sur iPhone et Mac

**1. Le registre** : `mac/contrats/reglages/morceau.json:30`, les dix noms à la fin de `accord.qualite`, **dans l'ordre du cœur**. `make -C mac figer`. Le moteur n'a rien à apprendre : il compile `accords.c`.

**2. Les copies de la liste** (toutes, sinon un accord est muet ou absent)

| Fichier (sous `mac/app/src/interface/`) | Quoi |
|---|---|
| `etat/accords.ts:11`, `INTERVALLES` | dix lignes de plus, celles de `QUALITES` |
| `bras/chords/loi.ts:49`, `COULEURS` | 7TH : `7b9`, `7#9`, `7alt` ; 9TH : `mMaj9`, `69`, `m69`, `m11`, `13`, `maj7#11` ; SUS : `13sus` |
| `modes/tiroirs/accords/palette/harmonie.ts:33-62` | `PAR_NOTES`, `HORS_GAMME`, et une quatrième rangée à `TOUTES_LES_QUALITES`. Pas `EMPILEES` |
| `pupitre/pages.ts:438`, `QUALITES` | le dessin de la flûte n'en sait que douze : `11, 11, 8, 2, 2, 2, 3, 11, 9, 9` |
| `bureau/panneaux/accord/panneau.ts:57-59` et `parmiTous` | 31 sortes dans la même hauteur : huit par rangée, rangées de 20 au lieu de 25 |
| `etabli/ecrans/arc.ts:123` | le plus long nom est maintenant `F#maj7#11` |

**3. LINK** : `bras/chords/lier.ts`, la loi d'`accord_lier` avec `notesDe` (`etat/accords.ts:43`), sans écran. Attention : `accord.octave` vaut 0 dans l'app là où la DS dit 3. L'essai reprend le tableau de la session 1. Le bouton : `lesActes` de `bras/pages/chords/page.ts:213` (iPhone) et de `bureau/panneaux/accord/panneau.ts` (Mac). Même geste que sur la DS, une seule annulation. Le mot dans `textes/bras-chords.ts` et `textes/bureau-harmonie.ts`.

**4. Les essais qui comptent « vingt et une »** : `bras-grille.test.ts:223`, `noms-accords.json` (écrit par le cœur : le refaire comme le dit `accords.test.ts`), `composer.test.ts:475`, `grille-retouches.test.ts:72`, `oreille-tirages.test.ts:66`.

**Vérifier**, depuis `mac/` : `FILS=2 make moteur app`, puis dans `app/` : `npx vitest run accords bras-grille bras-socle composer grille-retouches grille-accords oreille bureau-harmonie --maxWorkers=2` ; `npm run verifier` ; les deux captures regardées ; un morceau aller et retour avec la DS (`vers-ds-moteur`).
**Fini quand** : un morceau avec les 31 sortes passe de la DS au Mac et en revient, les mêmes notes.

## Session 3 · Le moteur (Opus)

Aucun écran : la session 4 les fait. Quatre points indépendants, un commit chacun.

**1. Une note plus courte qu'un pas.** `pas.part`, « Gate », continu en %, 5 à 100, 100 par défaut (`pas.json`, module `pas`). C'est la part de son dernier pas que tient la note : 1 pas à 40 % dure 0,4 ; 3 pas à 75 %, 2,75.
- `moteur/src/sequence/morceau.h:113` (`Pas`), `morceau.cpp:180` (`regler`).
- `sequenceur.cpp:699-700` : `p.duree * d` devient `(p.duree - 1 + p.part / 100) * d`. À 100, le même nombre exactement.
- Une note qui glisse vers la suivante tient jusqu'à elle, quelle que soit sa part (`pas_fin`, 722-729 et 1051 : inchangés). Un roulement : la part vaut pour son dernier coup.
- `app/src/modele/versDs.ts:280` : la DS n'en a pas, une perte de plus, dite comme `duree` (`textes/bureau-ds.ts`).

**2. Le retard d'un fût.** `fut_jeu.decalage`, « Late », ms, −50 à 50, 0 (`pas.json`, module `fut_jeu`, `n` 3). Rangé comme `fut_jeu.longueur` (`morceau.h:174` `boucles`, `morceau.cpp:126`). Ajouté dans `depart_du_pas` (`sequenceur.cpp:486`), la somme bornée à ±`DECALAGE_MS` : `prevoir` (494) compte sur cette borne. Perte vers la DS : `decalage`.

**3. Des cycles impairs.** « 16 bars », « 5/16 », « 7/16 » à la fin de `division`, dans **huit** JSON : `lfo.json` et `effets/` tremolo, filtre, flanger, hachoir, vibrato, chorus, phaser. Pas dans `pas.json`. En noires : `64, 1.25, 1.75`, au bout des trois `CYCLES` : `voix/lfo/lfo.cpp:33`, `effets/mouvement/horloge.h:17`, `effets/couleur/filtre.cpp:41`. Et `app/src/interface/pupitre/effets.ts:19`, et les voisins de `lfo.division` dans `modele/varier.ts:122`. Un cycle de 5/16 ne retombe pas sur la mesure : vérifier qu'un départ « Bar » repart bien à la mesure et que « Free » dérive.

**4. L'écho à deux côtés.** `effets/echo.json` : `droite` (`n` 10), « Right », choix `Same, x1/4, x1/3, x1/2, x2/3, x3/4, x4/3, x3/2, x2`, le temps du côté droit par rapport au gauche (6 pas et ×1/4 : 6 contre 1,5, celui d'un post) ; `ecart` (`n` 11), « Offset », −5 à 5 %, 0, sur le côté droit seul. `effets/espace/echo.cpp` : un `Glisseur` par côté ; le droit vise `temps × rapport × (1 + écart)`, borné à 4 s. La queue (`queues.h`) prend le plus long. À `Same` et 0 : au bit près comme avant, `croise` compris. `façade` inchangée. Ajouter « echo » à ce que la DS perd si l'un des deux n'est pas neutre (`versDs.ts:620`).

**Vérifier** : `FILS=2 make -C mac moteur`, puis `mac/build/moteur/atelier-essais sequence`, `atelier-essais espace`, `atelier-essais effets`, en arrière-plan si c'est long. Un essai neuf par point, sur le modèle de `moteur/essais/sequence/conditions.cpp` : l'instant de fin mesuré ; les frappes en retard à l'échantillon ; les cycles ; les deux temps de l'écho par une impulsion. Les vôtres une fois sous RealtimeSanitizer (`make -C mac moteur-temps-reel`). `demo.sds` rendu avant et après : les mêmes octets.
**Fini quand** : les quatre points sont dans le moteur, `make -C mac contrats` et `npm run verifier` passent, les réglages neufs notés dans `MANQUE` / `LAISSES` en attendant la session 4.

## Session 4 · Les écrans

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

## Session 5 · Les motifs prêts

Les données sont prêtes et contrôlées : `PLAN-POSTS-motifs.json`, sept batteries et trois basses relevées sur les posts. **Ne rien y composer** ; seules les forces sont de nous.

**1.** `modele/motifs.ts` : le JSON recopié en TypeScript, et `poserLeMotif(projet, tranche, variation, rang): Operation`. Il remplit une variation (16 pas) et vide ce qu'elle avait. `ecart` × un pas → `decalage` en ms **au tempo du morceau**, borné à ±125. `quand` → `condition`. Les fûts sont dans l'ordre du registre : kick, snare, hat, open, clap, tom, perc, ride. Le tempo du motif se montre, il ne s'écrit pas.
**2.** Les basses, pour un bras qui joue ses propres notes (`Partition(…).hauteur === 'note'`) : `demi_tons` depuis la tonique, à l'octave de la phrase, sinon une octave grave ; `duree: 0.4` par `modele/tenue.ts` ; `glisse`. Sur un autre bras, elles ne sont pas proposées.
**3. L'écran, par IDEA**, sans feuille de plus. Sur un kit ou un tel bras, la barre d'une idée montre son nom entre deux flèches : `‹ ROLLING TECHNO ›`, KEEP, BACK. Avant le premier et après le dernier : l'idée tirée au sort d'aujourd'hui (« IDEA »). iPhone : `bras/idee.ts` et `laProposition` (`bras/pas/ligne.ts:262`). Mac : `bureau/harmonie/idee.svelte.ts` et `ligneDIdee` (`idee.ts`). Rien n'est écrit avant KEEP : passer par `enAttente.entendre`, comme IDEA.

Les suites d'accords du fichier ne vont pas dans le dépôt, qui est public : ce sont les morceaux de leurs auteurs. L'utilisateur les écrit chez lui, avec TYPE et LINK.

**Vérifier** : un essai pose chaque motif et relit le JSON, au tempo 94 puis 174 ; `bras-pas`, `bras-grille`, `bureau-harmonie`, `bureau-grille`, sans puis avec fenêtre.
**Fini quand** : les dix s'entendent et se gardent sur les deux apps, d'un seul « défaire ».

## Session 6 · Le kick

**1. Ses couches à l'écran.** Corps, claque, bruit, couleur : 47 réglages que le moteur a et qu'aucune des deux apps neuves ne montre (`bureau/RESTE.md`, « Les couches d'un fût »). Quatre pages de plus au fût : BODY, SNAP, NOISE, COLOR.
- iPhone : `bras/sound/groupes.ts`, après la page LOOPS / LATE, huit cases chacune. BODY : `accord, chute, vitesse, declin, courbe, fm, onde, niveau`. SNAP : `sorte, hauteur, duree, durete, retard, coupe_bas, velocite, niveau`. NOISE : `sorte, filtre, coupure, reso, declin, attaque, eclats, niveau`. COLOR : `genre, saturation, ecrase, graves, aigus, velocite`.
- Mac : `pagesDe` et `groupeDe` (`bureau/sound/etapes.ts:73` et `case 'fut'`) ; toutes leurs cases, les huit d'abord.
- **Un son de la DS joué tel quel n'a pas de couches** : avant le premier geste, `passerEnCouches` (`ecrans/batterie/fut.ts:88`), et pour la couleur `donnerLaCouleur` (105), dans la même annulation. `bras/sound/kit.ts:56` est le modèle, son retour (`rendre`) compris.
- Le dessin : celui du fût (`pageDUnFut(tranche, fut, -1)`). Aucun dessin neuf : l'utilisateur veut les siens tels quels.

**2. TUNE TO KEY.** Un mot sur la page BODY : `fut_corps.accord` va à la tonique du morceau, à l'octave entre 32 et 65 Hz ; `fut_huit.accord` revient à 0 ; si la claque s'entend, `fut_claque.hauteur` va à la note de la gamme la plus proche. À côté des hertz, la lettre de la note (« 43.7 F »), sans octave. Éteint pour un fût qui joue un fichier : on ne sait pas sa note.

**Vérifier** : `bras-sound`, `bras-sound-fut`, `bureau-sound`, `bureau-reste` (`fut_(corps|claque|bruit|couleur)` sort de `MANQUE`), `futs-modele` ; un essai devant le moteur : après TUNE TO KEY en fa, la hauteur mesurée du kick est à moins de dix centièmes de demi-ton de 43,65 Hz.
**Fini quand** : on part d'un kick de la DS, on le règle couche par couche, et « défaire » le rend tel quel.

La queue séparée du post (un sub qui entre à 60 ms) demande un étage de plus dans `coup.cpp` : après ce plan.

## Session 7 · La compression multibande (Opus)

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

## Session 8 · La passe

**Avant, l'utilisateur lance lui-même les essais longs**, dans un terminal, sans rien dépenser. La session ne lit que les échecs :

```sh
cd mac && mkdir -p build && (FILS=2 make essais-contrats essais-moteur-tel-quel essais-app-unitaires; FILS=2 make essais-app-entiere) > build/passe.log 2>&1
```

1. `grep -nE "✗|FAIL|échec|Error" mac/build/passe.log | head -60`. Corriger ce qui vient du plan ; dire ce qui échouait déjà avant (`REPRENDRE.md`).
2. La DS : `make`, `make -C pieuvre`, `make -C essais` et `make -C pieuvre/essais` en arrière-plan, la sortie dans un fichier.
3. Le poids du moteur : huit pistes pleines, une avec MULTI (`atelier-essais --banc`).
4. Documents, à la bonne ligne et sans les relire en entier : `LISEZMOI.md`, `README.md` (en anglais) si les fonctions qu'il liste changent, `mac/LISEZMOI.md`, `PROJETS.md` (ce plan dans « Où sont les plans »), `REPRENDRE.md`, le nombre de réglages dans `mac/CLAUDE.md`.
5. La liste de ce que l'utilisateur doit écouter, dix lignes au plus.

**Fini quand** : tout est committé, et une phrase dit quoi installer et comment. Pousser, installer, publier : sur son mot.

---

## Laissé de côté, et pourquoi

- **Un accord d'un demi-temps, des suites de plus de seize accords** : le format des projets de la DS changerait.
- **L'accent de 303** : le post acid n'en montre aucun.
- **La gamme Pelog, le décaleur de fréquence, un filtre par oscillateur** : un post chacun.
- **La queue du kick, un transient shaper, reprendre un bras en sample, lire un fichier MIDI** : utiles, après, s'il reste de l'argent.
- **L'entrée son et les machines** : l'utilisateur les a mises de côté (`mac/PLAN-PAS-ET-PRISES.md`, « Plus tard »).
