# unitaires : les essais sans fenêtre (`npm test`). `contrats.test.ts` : les vecteurs relus et réécrits à l'identique ; `teintes.test.ts` : les teintes sont celles des maquettes ; `comparer.test.ts` : l'outil de comparaison et les neuf photos ; `moteur.test.ts` : le moteur lancé, relancé, muet, arrêté (avec `essais/app/faux-moteur.ts`) ; `fichiers.test.ts` : les projets, les récents, la carte de la DS et l'import ; `capture.test.ts` : une phrase jouée de travers retrouvée dans les pas, les claviers MIDI, leurs boutons ; `pont.test.ts` : la validation et le regroupement ; `magasin.test.ts` : le magasin et la télémétrie ; `fils.test.ts` : ce que l'app retient de `fils_du_son`. `horloge.ts` : une horloge que l'essai fait avancer ; `dossier.ts` : un dossier à soi sous `mac/build/`. `mode.test.ts` : ce qu'une app publiée écoute du dehors ; `fuzz.test.ts` : de vrais fichiers abîmés au hasard (`abimer.ts`) et donnés au modèle, un passage court et semé ici, dix minutes par `ATELIER_FUZZ=600 npx vitest run essais/unitaires/fuzz.test.ts --testTimeout=0` (S44). `apercu.test.ts` : les écrans de la DS par le vrai `atelier-apercu`, contre sa capture (S28).

Depuis la vague 1, s'y ajoutent ceux de la coque et des composants (`composants.test.ts`, `courbes.test.ts`, `fichiers.test.ts`, `gestes.test.ts`, `magasin.test.ts`, `moteur.test.ts`, `pont.test.ts`, `saisie.test.ts`, `touches.test.ts`) ; ceux du modèle sont à côté de son code, dans `src/modele/`.

La nouvelle interface (S60) : `grille-regles.test.ts` (ses teintes contre `K` de `maquettes_grille_base.py`, aucune couleur en dur, ses icônes, aucun texte hors de `textes/`, dans `composants/grille/`, `fenetre/`, `lieux/` et `feuilles/`), `grille-socle.test.ts` (où l'on est, la gamme, la boucle, le morceau des maquettes, chaque vue déclarée). `morceau.ts` : le morceau des maquettes, ses sons lus sur le disque.

Ses fiches, sans écran :

- `composer.test.ts` (S65) : la grille de chaque piste, aucune note cachée, chaque geste et son annulation, les idées.
- `grille-accords.test.ts` (S66) : l'harmonie des huit modes sur les douze toniques contre des tables écrites à la main ; la boucle dit les mêmes degrés.
- `grille-sons.test.ts` (S67) : les comptes et les listes des sons, la marche des flèches, les formes.
- `depart.test.ts` (S68) : les derniers morceaux, ce qui arrive de chaque piste de la DS.
- `simple-depart.test.ts` (S210) : les quatre styles et « Empty » (un vrai son par piste, une mesure de batterie, les retours équipés), ce que l'app ouvre en se lançant, un style lu avant que le moteur soit là.
- `jouer-deroule.test.ts` (S69) : le morceau ou la boucle, une scène lancée, ce que tient le live, un fût isolé.
- `rouleau.test.ts` (S74) : les rangées du rouleau, ses gestes, les huit fûts, les idées.
- `grille-sculpter.test.ts` (S76) : les noms de ce qui bouge, le clavier, le spectre derrière un filtre, le fil au repos.
- `grille-retouches.test.ts` (S85) : la boucle comparée à la grille sur 200 motifs au hasard, ses traits, sa loupe ; « #iv » ; une note écoutée qui ne se garde pas ; une piste coupée qui se dit ; « abandonner » retenu.
- `rechargement.test.ts` (S87) : ce que le processus principal rend au moteur quand la page plante.
- `recus.test.ts` (S48) : un fichier donné par macOS : ce qui est refusé, à un octet près ; un seul attend ; la question avant la lecture, devant un faux pont.

La fenêtre à deux modes (S100, `mac/PLAN-COMPO.md`), sans écran :

- `compo-socle.test.ts` (S100) : la mise en page, l'état, le morceau des planches, chaque vue déclarée, les règles que tient `modes/`.
- `compo-grille.test.ts` (S104) : ce que dit la grille, et chaque geste à l'octet près.
- `compo-manettes.test.ts` (S111) : des octets entrent, l'app change, des octets sortent ; un essai par action des rôles.
- `compo-manettes-pages.test.ts` (S112) : les lumières que relisent les dessins des pages Contrôleurs.
- `compo-kits.test.ts` (S119) : un deuxième kit, famille par famille, sur trois morceaux ; ce qui reste à la batterie de la tranche 4 ; un morceau à un seul kit qui ne change pas.
- `compo-scenes.test.ts` : « Garder ici », ce qui s'écrit dans la scène et ce qui ne s'écrit pas.
- `compo-raccords.test.ts` (S118) : ce que les fiches ont laissé hors de leur dossier, et ces deux modes d'emploi.
- `compose-suites.test.ts` (S823) : les accords par section, lus et écrits ; le fichier en version 10 ; REC et CAPTURE dans une section à part, devant les messages du moteur ; ce qu'une DS en perd.
- `compose-suites-moteur.test.ts` (S823) : le vrai moteur joue un morceau à quatre suites comme on le lit, au même octet. Il lui faut les sections de S802 ; `ATELIER_AUTRE_MOTEUR` en désigne un autre que celui du dossier.
- `compose-rec.test.ts` (S828) : REC, CAPTURE et les pads dans les sections, sur le vrai état et devant les messages du moteur ; mille prises et pads au hasard, où seule la section jouée change.
- `compose-motifs.test.ts` (S831) : les lettres quatre par quatre, et quand I à P se montrent.
- `compose-motifs-moteur.test.ts` (S831) : le vrai moteur joue seize sections, chacune son motif sur huit bras ; rouvert, au même octet ; I à P comme A à H ; un motif changé ne change que sa section. Il lit `src/modele/essais/seize_motifs.ts`.
- `compose-iphone.test.ts` (S830) : les accords par section sur l'iPhone et l'iPad ; on écrit ceux de la section qu'on entend, un geste finit où il a commencé, un morceau d'avant ne change pas d'un octet.
- `compo-morceau.ts`, `compo-raccords-morceau.ts` : le morceau des planches (six pistes), et le même à huit.
- `duo.ts`, `duo-compo.ts`, `duo-ports.ts` : les gestes des deux contrôleurs, en octets, et leurs ports.

COMPOSE (S800 à S832, `mac/PLAN-COMPOSER.md`), sans écran :

- `compose-place.test.ts` (S800) : où va chaque pièce, aux six tailles, d'un à huit bras.
- `compose-sections.test.ts` (S801) : ce que joue une section, et y toucher sans changer les autres.
- `compose-mouvement.test.ts` (S803) : les cinq mouvements, point par point contre le code de la maquette.
- `compose-grille.test.ts` (S804) : les accords sous la phrase, le filigrane, les forces, le zoom. `compose-fleches.test.ts` : ce qu'une flèche traverse revient.
- `compose-batterie.test.ts` (S805) : les noms des fûts, les temps, les forces.
- `compose-barre.test.ts` (S806) : la barre aux six tailles, et ce qui cède quand la place manque.
- `compose-valeurs.test.ts` (S807) : unités, bornes, repos et équivalent musical de tout le registre.
- `compose-voir.test.ts` (S808) : la courbe du filtre contre la réponse du moteur, les enveloppes, les LFO.
- `compose-banque.test.ts` (S809) : les huit mots, les étoiles, les derniers pris.
- `compose-mix-live.test.ts` (S810) : les noms, les crêtes, le point rouge, la scène qui vient.
- `compose-morceaux.test.ts` (S811) : chercher et trier, le poids annoncé contre les fichiers écrits.
- `compose-mesures.test.ts` (S812) : ce qu'on demande au moteur de mesurer, et quand.
- `compose-carte.test.ts` et `compose-carte-entendu.test.ts` (S820) : la carte, et ce qu'on entend après chacun de ses gestes.
- `compose-bras.test.ts` (S821) : la console et la pieuvre.
- `compose-accords.test.ts` (S822) : la règle d'accords et chacun de ses gestes.
- `compose-suites.test.ts` (S823) : les accords par section, lus et écrits ; le fichier en version 10 ; REC et CAPTURE dans une section à part, devant les messages du moteur ; ce qu'une DS en perd.
- `compose-suites-moteur.test.ts` (S823) : le vrai moteur joue un morceau à quatre suites comme on le lit, au même octet. Il lui faut les sections de S802 ; `ATELIER_AUTRE_MOTEUR` en désigne un autre que celui du dossier.
- `compose-ecrire.test.ts` (S824) : la grille n'écrit que dans la section montrée. `compose-ou-proposer.test.ts` : la mesure où tombent IDEA et SPREAD.
- `compose-son.test.ts` (S825) : tout le son à la place des notes.
- `compose-aide.test.ts` (S826) : chaque réglage et chaque cible a sa phrase. Une cible neuve le fait échouer tant qu'elle n'en a pas.
- `compose-ligne.test.ts`, `compose-oreille.test.ts` et `compose-oreille-moteur.test.ts` (S827) : la ligne sous la grille, le dé et ARRANGE ; le dernier mesure le niveau avec le vrai moteur.
- `compose-rec.test.ts` (S828) : REC, CAPTURE et les pads dans les sections, sur le vrai état et devant les messages du moteur ; mille prises et pads au hasard, où seule la section jouée change.
- `compose-tour.test.ts` (S829) : les lois du tour en six gestes.
- `compose-iphone.test.ts` (S830) : les accords par section sur l'iPhone et l'iPad ; on écrit ceux de la section qu'on entend, un geste finit où il a commencé, un morceau d'avant ne change pas d'un octet.
- `compose-bascule.test.ts` (S832) : les trois lieux, l'ancienne page, un morceau gardé dans l'une qui s'ouvre dans l'autre.

Le pont d'une coque (S402, `src/pont-coque/`) : `pont-coque-fil.test.ts` (le fil d'une coque native, le base64), `pont-coque-moteur.test.ts` (le bonjour, les pings, chaque état quand le tuyau se ferme et se rouvre), `pont-coque-pont.test.ts` (le même `Pont` qu'Electron, ce qui part vérifié, les lots et le message pressé, ce qu'un téléphone n'a pas ; le magasin par-dessus), `pont-coque-fichiers.test.ts` (S411 : la bibliothèque dans le dossier, ouvrir par le sélecteur, renommer, « Ouvrir avec », un `.sds` sans carte, l'export). `pont-coque-faux.ts` : `FausseCoque`, une coque en mémoire avec un faux moteur au bout de son tuyau.
