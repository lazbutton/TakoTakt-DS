# maquettes_etabli : la maquette de l'établi

L'interface que `mac/PLAN-IPHONE.md` construit pour TakoTakt Atelier (Mac, iPad, iPhone), en maquette : une page muette, sur un faux morceau, où tout se touche. Elle fait foi pour l'écran ; ses planches sont dans `mac/maquettes/etabli/`. Une fiche la lit, aucune ne la modifie. Là où le plan et elle se contredisent, le plan a raison.

Demandée le 27 décembre 2026 : « je veux quand même avoir des onglets pour naviguer dans le sound design, fais une maquette sans son, pour vraiment avoir un vrai atelier intuitif et facile à utiliser » ; puis « tout le fond doit être aussi noir que les animations », « j'aimais bien sans bord », et « toutes les maquettes détaillées nécessaires pour que l'app soit réellement fonctionnelle, utilisable, agréable et ludique ». Le 28 : « l'app iPhone se fera uniquement à l'horizontal ».

## S'en servir

Aucun paquet : Node 22 au moins, et le Chrome du Mac pour les essais et les planches.

- `node outils/maquettes_etabli/construire.mjs` écrit la page dans `build/maquettes-etabli/` (à servir par un serveur de fichiers, puis à ouvrir).
- `node outils/maquettes_etabli/essai.mjs gestes` (puis `futs`, `sections`, `parcours`, `horizontal`, `doigt`, `tailles`, `tailles2`) : les gestes simulés dans un Chrome sans fenêtre, 212 essais, 0 échec attendu ; deux séries à la fois au plus. `horizontal` est l'iPhone de l'app. `essai.mjs photos <dossier> <largeur> <hauteur> <finesse> "<nom>=<expression>"…` : des images à la taille qu'on veut.
- `node outils/maquettes_etabli/planches.mjs` refait `mac/maquettes/etabli/` ; avec un dossier, il y écrit sans toucher au dépôt ; avec un début de nom, seulement ces planches.

**Les dessins ne sont pas recopiés ici.** La page prend ceux de l'app (`mac/app/src/interface/pupitre/ecrans/`), tels quels : `construire.mjs` y remet seulement le morceau de la maquette à la place du vrai (`'../morceau'` redevient `'./musique.js'`, l'inverse de `mac/app/outils/pupitre.mjs`) et ouvre deux noms du ciel de PICK. Un dessin retouché dans l'app l'est donc ici à la construction suivante.

## Les règles de l'écran

- **Tout est noir, du même noir que les écrans, et rien n'a de bord.** Ce qui tient l'ensemble : la place laissée entre les écrans, leur nom au-dessus, la lumière (ce qu'on n'a pas choisi est plus sombre) et un seul cadre, blanc, autour de ce qu'on a choisi. Les petits se choisissent, les grands se règlent.
- **À gauche, qui** (les pistes, elle à l'instrument de chacune ; huit au plus). **En haut, où** (SONG, COMPOSE, SOUND, MIX, LIVE). **Au milieu, on règle. En bas, on joue** (les touches ou les fûts ; les scènes en LIVE et en SONG ; les pistes qu'on coupe en MIX).
- **SOUND a un onglet par étape, dans l'ordre où le son les traverse** : PICK, SOURCE, TONE, SHAPE, MOTION, EFFECTS ; pour la batterie KIT, HIT, SAMPLE, FEEL, EFFECTS. L'image d'un onglet est son écran en petit ; un point : on y a touché.
- **Au-dessus d'un écran, son nom, ou ceux des écrans qui se partagent sa place** : celui qu'on voit est blanc, on en touche un autre pour l'amener (OSC 1 2 3, FILTER 1 2, TABLE et TUNE, CHORDS · CHORD · LENGTH · ARP · THIS NOTE, MASTER · ECHO · REVERB, EFFECTS · TRACKS…).
- **À droite du nom, des mots dans un cadre : ce qu'on fait de cet écran** sans toucher à ses molettes (NEW, OPEN, EXPORT ; TAP, CLICK ; LOOP, COPY, REMOVE ; CLEAR). Un mot allumé : la chose est en marche.
- **Un cadre pointillé, c'est l'app qui propose.** VARY propose une autre version du son ; dès qu'il a changé, COMPARE (tenu) rend celui d'avant et KEEP le garde. Dans la grille, des notes en pointillé, puis KEEP et BACK.
- **Elle annonce ce qu'on vient de faire** : un de ses dessins passe une seconde ou deux sur le premier grand écran de la page (sur l'étagère, s'il y en a une), puis l'écran revient. Jamais un texte d'aide. Une annonce ne couvre pas l'écran qu'on est en train de régler.
- **Le nom du morceau, en haut à gauche, ouvre le plan** : toutes les pages, section par section, chacune avec son écran en petit, tel qu'il est. On en touche une, on y est. Les vignettes prennent la plus grande taille qui tient sans défiler.
- **Deux flèches à côté de la lecture : défaire, refaire** (⌘Z et ⇧⌘Z au clavier). Un seul fil pour le morceau et pour les sons : le geste le plus récent s'en va le premier. Celle qui défait s'éteint quand il n'y a rien à défaire ; celle qui refait ne paraît que s'il y a à refaire, et s'en va dès qu'on change autre chose.
- **`+`, après les pistes, ouvre la feuille des pistes** : huit instruments à prendre, et pour la piste choisie DUPLICATE, REMOVE (puis BACK tant qu'on ne l'a pas fermée).
- **Rien ne défile**, et au doigt aucune cible sous 44 points.
- Les écrans de réglage sont les dessins du Pupitre, tels quels.

## Ce que chaque section contient

Chaque écran correspond à de vrais réglages de l'Atelier : la table est dans l'app, `mac/app/src/interface/pupitre/pages.ts` et `effets.ts` (quel dessin montre quel réglage).

- **SONG** : SONGS (les morceaux du dossier ; NEW ouvre cinq départs, TEKNO, TECHNO, HOUSE, AMBIENT, EMPTY ; OPEN ; EXPORT : la bouteille, elle attend, c'est fait), TIME (tempo, swing, tonalité, gamme ; TAP, le tempo tapé ; CLICK), NAME (la plume : une lettre tournée renomme le morceau), CLOCK et SCREEN.
- **COMPOSE** : PARTS (le gué ; LOOP boucle la partie, COPY la recopie juste après et elle y saute, REMOVE la retire ; huit parties au plus, comme les scènes du moteur), CHORDS (l'arc) et, à la même place, CHORD (l'accord exact), LENGTH (longueur, vitesse, swing, octave du motif), ARP, THIS NOTE (chance, répétition, avance, glissé de la note qu'on tient) ; NOTES ou PATTERN (la grille ; CLEAR) ; ASK TAKO.
- **SOUND** : les six étapes d'un instrument, les cinq d'une batterie. Pas de micro (le moteur n'a pas d'entrée son) : SAMPLE › LOAD charge un sample.
- **MIX** : TRACKS 1-4 et 5-8, SPACE, ALL TRACKS, MASTER et, à la même place, les deux retours ECHO et REVERB.
- **LIVE** : EFFECTS et TRACKS (un bras par piste), SCENES et FILL, HOLD et HOLD 2, VIEW (huit vues ici, vingt-quatre dans l'app ; un toucher passe à la suivante).

## Les gestes

- Glisser une valeur de bas en haut, ou la roulette ; toucher un mot dans un cadre ; toucher un nom au-dessus d'un écran.
- **Tenir une note** (0,4 s) la choisit sans l'ôter : elle s'épaissit, et THIS NOTE vient à côté. Toucher sans tenir l'ôte.
- **Jouer sur les touches, en COMPOSE** : une seconde après la dernière note (il en faut deux), la grille propose ce qu'on vient de jouer, en pointillé ; KEEP le garde.
- **Couper une piste** : elle fait chut. **L'écouter seule** (LIVE › TRACKS, SOLO) : elle reste seule dans un rond de lumière.
- Au clavier du Mac : 1 à 8 et ↑ ↓ les pistes, ← → les étapes du son, espace, Échap.

## Ce qui est à la maquette, et pas un dessin du Pupitre

- **NOTES et PATTERN : une grille** (`ecrans/grille.js`). Le temps de gauche à droite, un trait par temps, un point par double croche ; une ligne par note de la gamme ou par fût. Une note est une pastille aussi longue qu'elle dure ; un coup, un rond d'autant plus grand qu'il est fort. Toucher une ligne vide pose, glisser à droite allonge, toucher une note l'ôte, la tirer la déplace.
- **SOUND · TUNE : un boulier** (`ecrans/boulier.js`). **CHORDS : un arc** (`ecrans/arc.js`).
- **PARTS : le gué** (`ecrans/gue.js`), repris de SONG · ARRANGE du Pupitre : une pierre par partie, plus large si elle est longue, une pile d'autant plus haute qu'elle a d'énergie ; la pieuvre traverse avec la lecture. En pointillé, la pierre que l'app propose. Dans l'app, une pierre sera une scène, et sa pile le nombre de pistes qu'elle fait jouer.
- **Ce que l'app propose** : `theorie.js`, du calcul pur, sans page (la tension d'un accord, l'accord qui irait mieux, la fin d'une phrase, une réponse, une idée, une variation, la partie d'après).

## Selon l'appareil

- **Mac** : deux grands écrans côte à côte, les touches dessous ; en COMPOSE, la grille prend toute la largeur. Sur un grand moniteur (2100 points de large et plus), une étagère à droite.
- **iPad** : couché, comme le Mac. Debout, les quatre écrans l'un sous l'autre, à la largeur qui les fait tenir avec la bande.
- **iPhone** : **à l'horizontal, et seulement ainsi** (décision du 28 décembre 2026). La hauteur y est comptée, et rien ne défile :
  - une ligne en haut (le nom du morceau, les sections, défaire et refaire, la lecture, le tempo) ; les pistes en colonne à gauche, deux colonnes au-delà de cinq pistes ;
  - puis **une seule ligne de noms, deux écrans côte à côte, la bande**. La ligne nomme tous les écrans de la section ; ceux qu'on voit sont allumés. On en touche un autre : il vient avec son voisin de rangée (les rangées sont celles de l'iPad : SONGS et TIME, puis NAME et CLOCK…). Un écran qui partage sa place avec d'autres (CHORDS, CHORD, LENGTH, ARP, THIS NOTE) ne change que cette place. Les mots d'action des deux écrans sont au bout de la ligne ;
  - en COMPOSE, la grille prend la largeur des deux écrans, les quatre demandes d'ASK TAKO en colonne à sa droite : elles viennent avec NOTES, sans nom sur la ligne ;
  - en SOUND, le nom du son, ses onglets et VARY se partagent la ligne du dessus (les deux flèches du nom s'en vont si la place manque) ; la ligne des noms est celle de l'étape, ou les familles à PICK.

  Dans `page.js` : `court()`, `visibles()`, `deux()`, et la ligne des noms, `feuillets()`. Essayée à 844 × 390, dans les marges d'un 14 Pro (734 × 372) et d'un mini (712 × 354), sur un SE (667 × 375) et un Pro Max (932 × 430). Un téléphone tenu debout garde une mise en page à lui (un écran à la fois ; `etroit()`) : elle sert à ouvrir la maquette dans un navigateur, ce n'est pas l'app, et aucune fiche ne la porte.

## Les fichiers

`page.js` (la page, les gestes, les tailles : `mesurer()`), `sonore.js` (les réglages de chaque piste, les huit instruments), `morceau.js` (le faux morceau, défaire et refaire), `theorie.js` (ce que l'app propose), `sons.js`, `outils.js` (les mots, les icônes), `ecrans/` (la grille, le boulier, le gué, l'arc), `dessins/musique.js` (le morceau que la maquette donne aux dessins ; les dessins eux-mêmes viennent de l'app), `style.css`, `index.html`.

`construire.mjs`, `chrome.mjs` (le serveur et le Chrome sans fenêtre), `essai.mjs`, `planches.mjs`.

## Les planches

`mac/maquettes/etabli/` : une image par état, nommée d'après lui, suivie de sa taille (rien pour le Mac, 1440 × 900 ; `Iphone`, 844 × 390, à deux pixels par point ; `Ipad`, 1180 × 820 ; `Debout`, 820 × 1180 ; `Grand`, 2560 × 1175). Les cinq sections à ces cinq tailles ; au Mac, les états qui comptent (PICK, la liste des sons, EFFECTS, la batterie, une note tenue, une proposition, NEW, les pistes, huit pistes, le plan) ; à l'iPhone, PICK, la batterie, les deux rangées de COMPOSE, PATTERN, les pistes, huit pistes, le plan. `donnees.json` : le morceau qu'elles montrent, et pour chacune ce qu'elle montre, l'état qui la pose, ses mesures et la place de chaque écran. Rien n'y joue : la même page redonne la même image.

## Ce qui n'y est pas

- Le son.
- Les seize autres vues du Live, les écrans de veille, les passages d'une page à l'autre, les jalons (une heure, minuit, mille mesures) : leurs dessins sont dans l'app, pas branchés ici.
- Le décompte avant de partir, PANIC, « plus de place », un morceau sans piste ; retirer ou recopier un morceau entier.
- Défaire rend les notes, les coups, les accords, les parties et les sons ; pas encore une piste retirée (BACK, tant que la feuille est ouverte, le fait) ni les réglages du morceau (tempo, tonalité, nom).
- Les réglages de l'app (la puissance, la vibration), les contrôleurs MIDI.
- THIS NOTE pour une frappe de batterie : tenir ne choisit que les notes d'un instrument.
- CHORD (la flûte de Pan) et l'arc ne se parlent pas encore : chacun règle de son côté.
- Sur le plus petit écran (320 × 568, hors des tailles du plan), PICK dépasse de 22 points.
- Sur l'iPhone, la grille des notes n'a que 17 à 19 points par ligne : à juger au doigt.
- Pas essayée au doigt sur un vrai iPad ni un vrai iPhone.
