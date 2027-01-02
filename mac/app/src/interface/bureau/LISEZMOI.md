# bureau : la fenêtre du Mac (S601, puis COMPOSE à S800 et après)

Sur le vrai morceau et le vrai moteur, à la souris. Une seule toile, d'un bord à l'autre, en vecteurs. **Trois lieux : COMPOSE, MIX, LIVE** (⌘1 à ⌘3). COMPOSE suit `outils/maquette_compose/` et ses planches `mac/maquettes/compose/` ; MIX, LIVE et l'ancienne page, `outils/maquettes_bureau/` et `mac/maquettes/bureau/`. **L'ancienne page**, COMPO et SOUND, est à View › Classic page (⌘1 à ⌘4 : COMPO, SOUND, MIX, LIVE), jusqu'au mot de l'utilisateur. La fenêtre s'ouvre tant qu'on n'a rien choisi ; celle d'avant elle (`../modes/`) est à View › Classic window (`quelle.svelte.ts`, le choix se garde). Un essai commence sur celle d'avant, sauf avec `ATELIER_FENETRE: 'neuve'`. Passer de l'une à l'autre n'arrête pas le son.

Rien du morceau n'est gardé ici : il se lit dans `atelier` et s'écrit par `atelier.regler` et `atelier.faire`, jamais par `magasin.envoyer`. La toile, les traits, les teintes et les gestes d'un bras sont ceux de l'iPhone (`../bras/`) : on les importe, on n'y écrit pas.

**Ce que faisait l'ancienne fenêtre et qui manque ici** : [`RESTE.md`](RESTE.md), ligne par ligne ; ce que faisaient COMPO et SOUND, et où c'est dans COMPOSE : [`compose/RESTE.md`](compose/RESTE.md). Un réglage du registre qu'aucune page ne montre fait échouer `essais/unitaires/bureau-reste.test.ts`, tant que le premier tableau ne le dit pas.

## Les fichiers

| Fichier                              | Quoi                                                                                                                                                             |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page.ts`                            | **le contrat** d'un lieu, d'une feuille, d'un panneau, d'une bande, d'une zone : à lire d'abord                                                                  |
| `lieux/<nom>/lieu.ts`                | un lieu, trouvé seul : `compose`, `mix`, `live`, et `compo`, `sound` de l'ancienne page ; sans fichier, il est éteint                                            |
| `feuilles/<nom>/feuille.ts`          | ce qui s'ouvre à la place d'un lieu (`bureau.ouvrir(nom)`) : `type`, `neuf`, `panne`, `banque`, `scene`, `export`, `songs`, `ds`, `reglages`, `importer`         |
| `panneaux/<nom>/panneau.ts`          | le réglage, à droite : un lieu le nomme (`droite: () => 'son'`) ; COMPO nomme déjà `son` (S602)                                                                  |
| `bandes/<nom>/bande.ts`              | ce qu'on joue, en bas : un lieu la nomme (`bas: () => 'clavier'`)                                                                                                |
| `rec/rec.ts`                         | le rond REC de la barre (`Rec` de `page.ts`) ; sans lui, il est éteint (S614)                                                                                    |
| `etat.svelte.ts`                     | `bureau` : le lieu, la feuille, la croix (LE cadre de l'écran), un nom qu'on écrit ; `classique`, l'ancienne page ; `ecrit`, on est là où l'on écrit             |
| `place.ts`                           | où va chaque chose, en une fonction pure ; `ligneDuBras` pour un trait qui part d'un bras                                                                        |
| `souris.ts`                          | ce que fait une cible (`Actes`) : cliquer, double-cliquer, bouton droit, tirer, suivre, jouer, la molette, ⇧                                                     |
| `clavier.ts`                         | les touches de la fenêtre ; un lieu, un panneau, une bande passent avant (`touche`)                                                                              |
| `taper.ts`                           | taper la valeur du réglage encadré : ce qu’on lit, l’opération, le champ                                                                                         |
| `traits.ts`                          | dessiner : tout ce que l'iPhone a (`trait`, `mot`, `lib`, `nombre`, `choix`, `sous`, `cadre`…), et `bouton`, `mots`, `champ`, `chevronBas`. N'importer que d'ici |
| `dessin.ts`                          | `poserUnDessin` : un dessin du Pupitre, n'importe où, à n'importe quelle taille                                                                                  |
| `toile.ts`, `ecran.svelte.ts`        | la toile en rectangles ; ce qui se redessine, quand, le fondu, le survol                                                                                         |
| `barre.ts`, `barre/`                 | la barre du haut (S806) : le morceau, la tonalité, LOOP et SONG, CLICK, la section qui joue, ce qui sort, le temps, la charge                                    |
| `colonne.ts`, `gestes.ts`            | la colonne des bras (ancienne page) ; ce qu'on fait d'un bras, d'où que ce soit                                                                                  |
| `compose/`                           | COMPOSE : [son mode d'emploi](compose/LISEZMOI.md), et un par pièce                                                                                              |
| `banque/`                            | la banque de sons : [son mode d'emploi](banque/LISEZMOI.md)                                                                                                      |
| `aide/`                              | la bulle et le menu du clic droit : [son mode d'emploi](aide/LISEZMOI.md)                                                                                        |
| `mouvement.ts`, `mouvement/`         | les cinq mouvements (S803) : [leur mode d'emploi](mouvement/LISEZMOI.md)                                                                                         |
| `tour/`                              | le tour en six gestes, Help › Take the tour : [son mode d'emploi](tour/LISEZMOI.md)                                                                              |
| `<nom>/dessus.ts`                    | ce qui passe devant tout, dans tous les lieux : une bulle, un menu, le tour                                                                                      |
| `commandes.ts`                       | le menu de macOS                                                                                                                                                 |
| `Fenetre.svelte`, `quelle.svelte.ts` | le seul composant ; laquelle des deux fenêtres                                                                                                                   |

## Poser un lieu

```ts
// lieux/mix/lieu.ts : MIX s'allume dans la barre et au menu, rien d'autre à inscrire
export const lieu: Lieu = {
  besoins: () => ({ bras: false, droite: true, bas: 0 }), // la colonne, le panneau, ce qu'on joue (sa hauteur ; 0 : rien)
  droite: () => 'son',
  zones: (b, P) => [
    {
      nom: 'les faders',
      x: b.x,
      y: b.y + 100,
      l: b.l,
      h: b.h - 100,
      dessiner(X, l, h) {
        // Ici, (0, 0) est le coin de la zone.
        const a = { tranche: atelier.piste, rang: 0, id: 'tranche.volume' } as const;
        mot(X.E, 0, 0, 'VOLUME');
        X.cible(0, 20, 60, h - 20, {
          nom: 'volume',
          valeur: () => versNorme(R, atelier.valeur(a)),
          glisser: (d, v0, g) => atelier.regler(a, deNorme(R, v0 + d / 120), g.numero),
          double: (g) => atelier.regler(a, R.defaut, g.numero),
          molette: true,
        });
      },
    },
  ],
};
```

- **Les unités** sont celles de l'iPhone : un mot y a la même taille. La fenêtre en fait 960 × 618 au plus petit (1180 × 760 points), 960 × 600 à 1440 × 900, 1045 × 588 à 1920 × 1080 et à 2560 × 1440. Une unité vaut 1,23 point au plus petit, 1,5 sur un portable, 2,45 sur un écran de 2560 × 1440, et 2,6 au plus : tout grossit avec la fenêtre (l'utilisateur, « Plus grand d'office ») ; au-delà, c'est le milieu qui grandit. **24 points font 19,6 unités** dans la plus petite fenêtre : une cible en fait 20.
- **Se ranger d'après `b`**, la boîte du milieu (ou celle du panneau : 256 unités de large, une page de l'iPhone y tient telle quelle). `zones` et `besoins` ne lisent que ce qui change les places.
- **Découper.** Une zone se refait en entier dès que ce qu'elle a lu change. Tout changement du morceau refait celles qui lisent `atelier.projet` ; `X.pasEntier`, à chaque pas ; `X.pas`, `X.niveau`, `poserUnDessin`, à chaque image. Ce qui bouge à chaque image a donc sa zone, la plus petite possible, et une grille n'en lit rien : sa tête de lecture est une zone étroite à côté, ou se contente de `X.pasEntier`.
- **Deux zones ne se recouvrent pas.** Ce qui dépasse se dit (`air`), et la voisine le laisse. Ce qui traverse tout l'écran (le fil de SOUND) se trace dans `traverser`, en unités de la fenêtre : chaque zone en montre sa part.
- **Une cible** a un nom unique à l'écran. Tirer : `glisser` (le chemin, vers la droite ou vers le haut ; `g.sens` dit par où elle est partie, `g.dx` et `g.dy` chaque axe) ; ⇧ y est dix fois plus fin sans rien faire. Peindre, un pavé, un fader qui suit la souris : `suivre`. Une grille de mille cases est **une** cible à `suivre`, pas mille.
- **Un geste, un « défaire »** : passer `g.numero` (le `numero` de `suivre`) à `atelier.regler` ou `atelier.faire`. Les crans de molette qui se suivent en font un seul.
- **La molette ne fait rien** sans `molette` : on survole sans dérégler. À ne pas mettre sur ce qui défile.
- **Le survol** entoure d'un filet gris ce qui se touche ; `nue: true` l'ôte d'une grille ou d'un dessin. Un `bouton` collé à un bord (`a: 'g'` ou `'d'`) prend 7 unités de plus que son mot, pour que le filet ne passe pas dessus : sa zone les lui laisse (`air`).
- **Le bouton droit** : il ouvre le menu de la cible, et la bulle dit ce qu'est ce qu'on survole (`aide/LISEZMOI.md`). Sans `menu`, il se fait de `faire`, `double` et `droit` ; `menu: () => [{ mot, touche?, faire }]` le remplace. **Une cible neuve a sa phrase** dans `textes/compose-aide.ts`, sinon `compose-aide.test.ts` échoue. Une cible de l'iPhone qui a un `long` a sa ligne dans ce menu.
- **Tout se lâche** quoi qu'il arrive (la souris lâchée dehors, l'app passée derrière) : `lacher(true)` est appelé. Ce qu'une zone tient d'elle-même se lâche là.
- **Un nom qu'on écrit** : `bureau.nommer('scene', avant, (nom) => …)`, et `champ(X.E, x, y, bureau.saisie)` à sa place tant que `bureau.saisie?.quoi === 'scene'`.
- **Taper une valeur** (`taper.ts`) : Entrée sur le réglage encadré ouvre un champ à la place de sa valeur, son unité à côté, ses bornes dessous. Une ligne de `panneaux/reglage/` l'a d'office ; une autre cible donne `taper` tant que c'est elle qu'on a encadrée. Un choix ne se tape pas, ni un bouton de plugin.
- **Devant une grille sans la refaire** : une zone `dessus: true` va sur une seconde toile, transparente. **Un mouvement** se lit par `X.age(cle, duree)` : sa zone se refait tant qu'il vit, elle seule (`mouvement/LISEZMOI.md`).
- **La frise** du morceau, sous la barre : un lieu la demande par `frise` dans ses `besoins` (MIX et LIVE), la barre la dessine dans `P.frise`.
- **Un seul cadre** (`cadre`) : ce que dit `bureau.croix`, la même que `bras.croix`. **L'ambre** (`AMBRE`, `attend`) est à ce qui attend la mesure, et à rien d'autre.
- **Le fondu** se fait seul quand le lieu, la feuille ou le panneau change ; `page: () => 'filtre'` le demande à l'intérieur d'un lieu.
- **Un emprunt à l'iPhone** : sa `Contexte` et ses `Actes` sont acceptés tels quels ; `X.dans(x, y, (Y) => dessinerCela(Y, …))` pose ailleurs une pièce qui compte de 0.
- **Une annonce** (`annoncer(…)` de l'établi) passe sur la pieuvre de la colonne ; sans colonne, nulle part.
- **Les textes** : `../textes/bureau-<fiche>.ts`, en anglais, en capitales. Aucun contrôleur, ni dessiné ni nommé.

## À savoir

- **La barre** est centrée sur les trois feux de macOS, et le nom du morceau commence après eux. Ses vides déplacent la fenêtre (`ecran.prises`) : une cible de plus dans la zone « barre » s'en ôte d'elle-même.
- **Un fichier de son lâché du Finder sur un bras** de la colonne (`depot.svelte.ts`) : il le prend en SAMPLE, et la ligne dit ce que fera le lâcher. Un kit le donne à son fût choisi, une boucle redevient une mélodie. De plusieurs fichiers, un instrument ne prend que le premier.
- **Le point de retour** (`barre.ts`, le drapeau de `../bras/drapeau.ts`, à gauche de « défaire ») : un clic le pose, puis y ramène tout le morceau, en jouant, d'un seul « défaire » ; le bouton droit le repose. Les mêmes au menu Edit. Il n'est pas écrit dans le fichier.
- **Sans aucun bras**, il n'y a que `neuf`. Une feuille qui parle d'un bras s'inscrit dans `D_UN_BRAS` (`etat.svelte.ts`) : sinon, le dernier défait, elle se dessinerait encore, sur rien. Un bras parti reste à l'écran le temps d'une image : `bureau.choisir` l'ignore.
- **Le menu** suit ce que la page dit montrer (`menu.montrer` du pont) : ⌘1 à ⌘3 sont COMPOSE, MIX, LIVE ; dans l'ancienne page, ⌘1 à ⌘4 sont COMPO, SOUND, MIX, LIVE. Un lieu pas fait y est éteint.
- **La taille de l'interface** (⌘+) grossit la page, comme dans l'autre fenêtre : `place.ts` n'en sait rien.
- **Ce que coûte une image**, à deux pixels par point (calcul de la page, relevé dans `mac/build/bureau-image-*.txt`) : 0,9 ms en lecture et 1,4 ms pour tout redessiner à 2560 × 1440, à peu près autant aux trois autres tailles. Tout redessiner et attendre que les pixels soient peints : 11 à 13 ms à 2560 × 1440 ; cela n'arrive qu'en changeant de lieu ou de taille.
- **Passer d'une fenêtre à l'autre** n'envoie aucun message au moteur (`mac/build/bureau-passage.txt`).
- **Les contrôleurs** du menu s'ouvrent dans la fenêtre d'avant.

- **Un clic se voit tout de suite** : la fenêtre se redessine dans l'événement même (`ecran.montrer`), sans attendre l'image d'après.
- **La variation qui joue** se lit par `jouee`, `attendue` (`../bras/pas/jouee.ts`) et `enPhrase` (`../ecrans/pas/phrase.ts`), jamais depuis le premier pas.
- **Une case de réglage** de l'iPhone, `dessinerUneCase` (`../bras/sound/case.ts`), prend en dernier nos gestes : le double clic et la molette y passent (`compo/reglages.ts`).

## COMPOSE (S800 à S832)

L'app s'ouvre dessus. Tout le morceau en haut (la carte : les bras par les sections), dessous la section qu'on écrit avec ses accords, le son du bras à droite, ce qu'on joue en bas. **[`compose/LISEZMOI.md`](compose/LISEZMOI.md)** dit comment une pièce se pose ; chaque pièce a le sien (`accords`, `banque`, `carte`, `console`, `editeur`, `ligne`, `son`).

- **On écrit dans la section qu'on regarde**, pas dans la lettre qui joue : la grille, REC, les pads. Les notes y sont celles de COMPO (`compo/`), mais l'écriture passe par `ecriture.ecrire` ou `ecriture.dans`, jamais par `atelier.faire` (`compose/editeur/LISEZMOI.md`). Les accords passent par `accord.faire`, jamais par `atelier.regler('accord…')` (`compose/accords/LISEZMOI.md`).
- **Les sections sont les scènes du morceau** (`modele/sections.ts`), **les accords de chacune**, ses suites (`modele/suites.ts`). Les lettres A à H ne se montrent plus dans COMPOSE.
- **La banque** s'ouvre par le nom du son : `banque.ouvrir()`. **Tout le son à la place des notes** s'ouvre par `son.ouvrir()`, et se demande par `son.visible` (ALL SETTINGS ; Échap rend les notes).
- **La page suit la lecture** sauf pendant qu'une main est occupée : ce qui se tiendra de plus s'ajoute à `laMain.tient` (`compose/main.svelte.ts`).

## COMPO (S610), l'ancienne page

Ses zones servent aussi à COMPOSE (`compose/editeur/`, `compose/ligne/`) : les changer change les deux. `lieux/compo/lieu.ts` range les zones ; tout le reste est dans `compo/` :

| Fichier                                | Quoi                                                                                                                                                              |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `loi.ts`                               | sans écran : la phrase (`voir`, `notes`), et ce que devient le motif (`poser`, `allonger`, `pousser`, `coller`, `faireMesures`…) ; `versCela` en fait l'opération |
| `etat.svelte.ts`                       | `ecriture` : ce qu'on montre, les notes prises, la copie, les lignes qu'on voit ; `ecriture.ecrire(v, motif, numero)`                                             |
| `souris.ts`, `touches.ts`, `actes.ts`  | la souris, le clavier, ce qu'on fait des notes prises et de la phrase                                                                                             |
| `grille.ts`, `bande.ts`                | une mélodie et une basse, ligne par ligne ; les accords, l'arpège et une boucle, dont la hauteur est la force                                                     |
| `ligne.ts`, `reglages.ts`, `dessin.ts` | quatre des seize lettres et les mesures (1, 2, 4, 8) ; les réglages du pas ; le grand dessin                                                                      |
| `zones-grille.ts`, `zones-kit.ts`      | les zones d'une grille, d'un kit, dans la boîte qu'un lieu leur donne : COMPO et COMPOSE                                                                          |
| `forces.ts`                            | la bande VEL sous la grille : les forces se peignent d'un trait                                                                                                   |
| `zoom.svelte.ts`                       | grossir : ⌘ molette de côté, ⌥ molette en hauteur                                                                                                                 |
| `reperes/`                             | les accords sous la phrase, un autre bras en filigrane, où tombe chaque note, la tête de lecture sur la toile du dessus                                           |
| `futs/`                                | la grille d'un kit (S805) : les noms des fûts, les temps, la force des frappes                                                                                    |

- **Dans COMPO, on écrit dans ce qu'on entend** : la phrase part de la variation qui joue, ou de celle qui attend la mesure. Il n'y a pas de lettre « regardée » à part.
- **Quatre sortes** (`Sorte`) : `note`, `degre`, `accord`, `tranche` (une boucle : un kit dont chaque pas joue une seule de ses huit tranches). Une cinquième, `kit`, est plus bas.
- **Un geste repart du motif où il a commencé**, jamais de ce qu'il vient d'écrire : une note poussée par-dessus une autre la rend intacte si l'on revient.
- **Une mesure vide qu'on gagne redit la phrase** ; une mesure écrite se joue telle quelle ; raccourcir n'efface rien.
- **Une longueur au pas près** : tirer sur 1, 2, 4, 8 (`longueur` d'`actes.ts`, de 1 à 128 pas). Elle seule change, rien ne se redit ni ne s'efface ; un trait à la teinte du bras dit où elle finit (`finDeLaPhrase`, à chaque fût le sien), et ce qui est écrit au-delà s'éteint. Quand aucun des quatre chiffres ne la dit, elle se lit sous eux : « 7 STEPS ».
- **« Écrit »** veut dire qu'un pas joue ou porte un verrou (`estEcrite` de l'iPhone, `../bras/pas/ecrite.ts`) : un pas vide venu de la DS garde une note au repos, qui ne compte pas.
- **Où l'on colle** : au pas touché depuis la copie, sinon à la même place, dans cette lettre ou une autre. ⇧ clic dans le vide choisit un pas sans rien poser.
- **La vitesse** (`mac/build/bureau-grille-vitesse.txt`), à 2560 × 1440 sur quatre mesures en lecture : une note posée est dessinée en 3 ms, et à l'écran à l'image d'après.

### Un kit (S611)

Les mêmes lois, une ligne par fût. En plus : `kit.ts` (les noms des fûts, la grille), `jeu.svelte.ts` (ce que le moteur joue, énergie et fill compris), `energie.ts` (ENERGY, FILL EVERY, HOLD FOR A FILL, WRITE IT DOWN, sous la grille).

- **Une note se nomme par sa case** (`c`, `caseDe(fût, pas)` : fût × 256 + pas), dans toutes les sortes : une mélodie n'a que le fût 0. Ce qu'on prend, copie ou pousse est une liste de cases.
- **Seize lettres** (S733, S831) : la ligne en montre quatre, A à D, E à H et ainsi de suite ; le chevron montre les suivantes, sans rien lancer. I à P n’y viennent que si le bras s’en sert, ou quand A à H sont prises (`pagesDeLettres`, `../bras/pas/ecrite.ts`). Les pads ne montrent que soixante-quatre pas (`manettes/tour.ts`).
- **Un fût plus court que la phrase la redit** (`lue`) : la case qu'on montre et celle qu'on écrit ne sont pas toujours les mêmes ; ce qui est redit est plus pâle.
- **Les gestes** : cliquer pose ou enlève ; glisser de côté dans le vide peint ; tirer une frappe vers le bas l'adoucit ; la glisser de côté la pousse. Le fût touché devient `futs.choisi`, et le panneau du son le suit.
- **Ce que joue le kit** se lit dans `jeu`, pas dans `jeuMontre` : celui-ci ne connaît que la variation que le morceau écrit, le moteur compte l'énergie sur celle qui joue. Les essais comparent son rendu, octet pour octet, à celui d'un motif où l'on a écrit à la main ce que montre la grille.
- **Deux rangées sous la grille** : ALL DRUMS (l'énergie, les fills) règle tout le kit ; dessous, à la même place que pour tous les bras, les réglages du coup, dont le bout de la ligne dit le nom (« KICK 5 »).
- **Garder le son d'un pas** : une seule note prise qui porte des réglages à elle (son petit rond) amène la ligne de la sélection, KEEP au bout ; le son va dans YOURS (`../bras/pas/garder.ts`). Rien n'est écrit au morceau. D'un kit, la frappe se prend par ⇧ clic ou SELECT : un clic l'ôterait.
- **SPREAD** : HITS et OVER sont au bout du second rang de PATTERN (`panneaux/motif/etaler.ts`), sur la mesure où l'on écrit et, d'un kit, le fût choisi. Il attend comme une idée (`harmonie/etaler.ts`, la loi de l'iPhone) : la ligne dit SPREAD, KEEP, BACK, sans ANOTHER. Une boucle n'en a pas.
- **Une idée** (`../harmonie/idee.svelte.ts`) se dessine en pointillé, et tout ce qui s'écrit passe par `ecriture.ecrire`, qui la retouche au lieu du morceau. Doubler et changer de longueur ne font rien tant qu'elle attend.
- **Un fill ne se tient que sur la batterie** (la tranche 4) : c'est le seul kit que le moteur relance à la main.
- **Déposer un fichier** : une cible a `viser` (il est au-dessus) et `deposer` (il est lâché), voir `souris.ts`. Ici, le fût sous la souris ; plusieurs fichiers vont aux suivants.
- **La vitesse** (`mac/build/bureau-kit-vitesse.txt`), à 2560 × 1440, quatre mesures, énergie +50 : tout redessiner environ 3 ms, une image en lecture 2 ms.

### Une boucle (S614)

Un kit dont chaque pas joue une seule de ses huit tranches (`Sorte` : `tranche`). Les lois sont celles de l'iPhone (`../bras/boucle/`), qu'on n'écrit pas une seconde fois ; `boucle/` n'a que ce que la fenêtre y ajoute.

- **CATCH** (`boucle/attraper.svelte.ts`) passe par `capture` de l'iPhone : les deux dernières mesures, les autres bras se taisent, un seul « défaire ». On le demande à ADD A TRACK, à TYPE, ou à droite d'une boucle. Trop tôt, il attend (LISTENING, en ambre) ; refermer la feuille y renonce.
- **SHUFFLE** est à la place d'IDEA : une boucle ne s'invente pas.
- **PITCH et WAY** (`boucle/tranches.ts`) sont à la tranche, pas au pas. Sous la bande, ceux des pas choisis ; à droite, ceux des huit à la fois.
- **La largeur d'une tranche** vient de sa durée (`ecartDe`), pas de la longueur du motif, qui a pu changer.
- **Son panneau** est `panneaux/boucle/` : elle n'a pas de son à choisir.

### Ce qu'on joue en bas (S614)

`bandes/jouer/` : `bande.ts` dessine et joue, `touches.svelte.ts` dit ce qu'on montre (`quoiJouer`) et par quel do commencent les touches.

- **Selon le bras** : deux octaves d'un piano, les sept accords de la gamme, les huit fûts, les huit tranches. Pendant qu'on règle un accord, le piano remplace les sept.
- **Tout passe par `atelier.jeu`** : la souris, le clavier du Mac, un clavier branché. Ce qui y est tenu s'allume, d'où qu'il vienne. Un accord s'allume quand on en tient toutes les notes.
- **Le clavier du Mac joue ce qu'on voit** : la touche A est la première du piano, ou le premier accord, fût, tranche. Z et X décalent le piano d'une octave ; une note jouée hors de ce qu'on voit l'emmène.
- **La vitesse** (`mac/build/bureau-boucle-vitesse.txt`), une boucle en lecture à 2560 × 1440 : tout redessiner 2,2 ms, une image 1,3 ms.

### REC (S614)

`rec/prise.svelte.ts` tient la prise, sur les lois de l'iPhone (`../bras/rec/lois.ts`) ; `rec/rec.ts` la montre à la barre : un rond rouge vide à l'arrêt (il attend la lecture), plein quand il écrit.

- **Une prise, un seul « défaire »** (`atelier.ouvrirUnePrise`) : tout ce qui se fait de l'allumage à l'extinction en est. La lecture arrêtée la ferme et la garde. Passer à une autre app ne la ferme pas : on y joue peut-être d'un clavier branché.
- **Dans COMPOSE, REC écrit dans la section qu'on entendait au pas joué** (`rec/section.ts`) : en LOOP celle qu'on regarde, en SONG chacune à son tour. CAPTURE de même, et les pads écrivent dans la section montrée. Un bras lancé à la main dans LIVE revient à sa section quand on y écrit.
- **Les notes viennent toutes du moteur** (`note_jouee`) : la bande du bas, le clavier du Mac et un clavier branché s'écrivent pareil. L'écart entre l'appui et l'heure retenue est relevé dans `mac/build/bureau-rec.txt`.
- **AT STEP ou FREE, CLICK, COUNT IN** (S723) sont en bas à gauche de SETTINGS › CLOCK AND KEYS (`feuilles/reglages/horloge.ts`) : les mêmes réglages que sur l'iPhone (`../etat/metronome.svelte.ts`), la même loi (`../bras/rec/LISEZMOI.md`).
- **Ce qu'on tourne** s'écrit en verrous, pas après pas ; le geste fini, le son revient. Une souris dit quand elle lâche ; la molette et un bouton branché, non : 350 ms sans bouger le disent.
- **La fenêtre d'un plugin** s'écrit de même, où que l'on soit dans l'app : un bouton des huit, pas après pas ; un autre vient d'abord dans les huit, et s'écrit à partir de là. Les huit prises et menées, il ne s'écrit pas : le plugin le garde, la pieuvre dit « Eight knobs at most », une fois par prise. Ce que le plugin bouge de lui-même (un réglage tout fait) va au morceau, jamais dans les pas. Ce que valait un bouton hors des huit se lit à l'ouverture de la prise (`lireLesBoutons`), pour que le son y revienne. Un plugin sur un retour ou sur le général ne s'écrit pas : ils n'ont pas de pas. Essai : `essais/app/bureau-rec-greffons.test.ts`.
- **Dans une boucle**, la tranche qu'on joue prend la place de celle qui était à ce pas.
- **Une idée qui attend** s'en va quand on allume REC.
- **CAPTURE** (`rec/reprendre.ts`), à gauche de REC : ce qu'on a joué en lecture sans lui, sur le bras choisi. Le dernier tour de la boucle, écrit comme REC l'aurait fait, dans la variation qu'on entend. Il n'y est que s'il y a de quoi ; sa place, elle, est gardée. Une prise de REC finie, il ne reste rien à reprendre.

## LIVE (S630, S631)

`lieux/live/lieu.ts` range, `live/` fait. Les lois des scènes sont celles de l'iPhone (`../bras/scenes/`) : une ligne est une scène, une case un bras seul.

| Fichier                  | Quoi                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| `live/scenes.ts`         | la grille des scènes, les mots du dessous, STARTS NEXT ; 1 à 8 lancent la scène de la ligne |
| `live/attente.svelte.ts` | dans combien de mesures part ce qui attend                                                  |
| `live/colonnes.ts`       | sous chaque colonne, le volume, M et S de MIX (`mix/colonnes.ts`), à d'autres places        |
| `live/loi.ts`            | sans écran : le prochain départ, ce que dit une case après une autre                        |

- **KNOBS**, le cinquième mot du pavé : les huit molettes de tous les bras, celles de l'iPhone (`../bras/live/`, son `LISEZMOI.md`). Ici en plus : la molette de la souris, et le double clic, qui rend une molette à tous. Elles écrivent au morceau, à mesure, un « défaire » par geste.
- **Lancer n'écrit rien, écrire ne lance rien.** En jouant, un clic sur une case lance ce bras seul ; à l'arrêt, il écrit la lettre d'après. Le bouton droit écrit toujours. Une case passe par les lettres écrites (`estEcrite`), puis se tait ; une lettre où rien n'est écrit est plus pâle.
- **L'énergie** (`live/energie.ts`), sous les scènes, quand il y a la batterie : SCENE ENERGY, ce que la scène qu'on entend y ajoute, s'écrit au morceau ; ENERGY NOW, ce qu'y ajoute la main, reste où on la laisse et ne s'écrit pas ; HOLD FOR A FILL, le même que dans COMPO.
- **Le bouton droit sur un M**, ici et dans MIX : plus un bras coupé, plus rien d'écouté seul, d'un seul « défaire ».
- **Seize scènes** (S733) : huit lignes à la fois ; « 9–16 » en haut à gauche tourne la page, qui suit la scène qui joue. L’APC mini montre et lance les huit mêmes (`../bras/scenes/feuillet.svelte.ts`). SOUND, sous la grille, ouvre la feuille de la scène (`feuilles/scene/`) : son tempo et son son à elle ; un rond dit une scène qui en retient.
- **Deux clics sur un nom** le nomment, et reprennent ce que le premier avait lancé.
- **RENAME, COPY, UP, DOWN, REMOVE** visent la scène qu'on entend ; à l'arrêt, celle d'où l'on partira : la dernière qu'on a cliquée.
- **Le chiffre en ambre** : les mesures avant que cela parte, celle qu'on entend comprise. Le moteur le dit, sauf pour une scène lancée pendant qu'une boucle de COMPO tourne : `attente.svelte.ts` refait alors sa loi (`prochain_depart`) ; changée là-bas, elle s'y reporte.
- **8 BARS** est le quatrième choix de `morceau.depart`, au Mac et à l'iPhone. SCENE END ne se montre que quand un morceau l'a déjà. Dans un morceau, une scène lancée part au plus tard à la fin de celle qui joue.
- **La scène qui vient** est dite en grand, avec ses mesures ; celle qui joue dit sa mesure (« 3/16 ») à la place de sa longueur.
- **Lire** y lit le morceau, scène après scène ; une boucle qui tournait en venant de COMPO ou de COMPOSE continue.

À droite, ce qu'on joue (S631) : `live/jouer.ts` le dessine, `live/tenus.svelte.ts` le tient. Rien n'en va au morceau.

- **Le pavé** est celui de l'iPhone (`surface`, `../bras/live/`), sa loi et son dessin compris. IT TOUCHES : aucun bras choisi, il prend tout ce qui sort ; un bras du côté DS ne se vise pas.
- **Les huit effets** prennent toujours tout. CRUSH et BITS sont le même effet au moteur : BITS y remet tout à plat avant de se prendre.
- **Ce qu'on tient se lâche toujours** : le bouton levé, même hors de la fenêtre ; la fenêtre qui perd la main ou l'app derrière (`souris.ts`) ; un autre lieu, une feuille, un autre morceau, un moteur neuf (`vivre`). Le bouton encore appuyé ne reprend rien. On ne rend que les siens : un contrôleur garde ce qu'il tient.
- **Le dessin** : ce qu'on tient, sinon une des douze vues du téléphone couché (`couche`) ; un clic passe à la suivante. Ce qui s'annonce passe dessus.

Essais : `essais/unitaires/bureau-live.test.ts`, `essais/app/bureau-live.test.ts`, `essais/app/bureau-live-tenus.test.ts`. Une image : 1,9 ms à 2560 × 1440, 1,0 en lecture (`build/bureau-live-vitesse-*.txt`).

## Les morceaux (S650)

`feuilles/songs/` : `etat.svelte.ts` (`chansons` : la liste, celui qu'on regarde, ce qu'on en fait), `feuille.ts` (l'écran), `loi.ts` (les dates, le défilement). Le nom du morceau, dans la barre, l'ouvre ; ⌘O aussi, ⌘N sur les cinq départs (`montrerLesMorceaux`), et l'app sans dernier morceau.

- **Le morceau s'enregistre seul** (`../etat/seul.svelte.ts`) : 1,5 s après le dernier geste, 10 s au plus quand la main ne se lève pas, avant d'en ouvrir un autre, en passant derrière, en fermant. Un morceau neuf n'a de fichier qu'à son premier changement. Le geste qu'on tient reste une seule annulation ; une prise de REC s'écrit à sa fin. Rien ne le montre, sauf « NOT SAVED » après le nom quand il n'a pas pu, ou « WAITING FOR THE FOLDER » quand iCloud ne répond pas : il est alors à l'abri dans l'app, qui peut se fermer.
- **Changé sur un autre appareil** : relu sans arrêter la musique s'il n'a rien de neuf ici (l'histoire des annulations repart de là) ; sinon les deux restent, et l'on continue dans le sien. La colonne le dit d'un dessin.
- Le dossier, les conflits, la version d'avant : `../../principal/LISEZMOI.md`, « Les morceaux et leur dossier ».
- Un morceau de la liste se lit sans s'ouvrir, un à la fois ; celui qui est encore dans iCloud ne se lit pas : ce serait le faire descendre.
- **Une fiche par morceau** (S811) : tempo, tonalité, durée, ses bras à leur teinte, la forme de ses sections. Taper cherche (un nom, une tonalité, un tempo) ; Échap efface ; on trie par RECENT, NAME, TEMPO ou LENGTH.

### DS, PHONE, MAC (S653)

Trois colonnes, un rond chacune : plein, il l'a tel qu'il est ici ; vide, il en a un autre état, ou ne peut pas l'ouvrir ; un point, il ne l'a pas. `appareils.ts` les dessine.

- **PHONE** dit « peut l'ouvrir », pas « l'a ouvert » : le Mac ne sait pas ce que l'iPhone a pris du dossier (`contrats/DOSSIER.md`). Plein : dans iCloud Drive, et l'app de l'iPhone lit cette version (`lisibleSurIPhone`).
- **DS** dit ce que ce Mac lui a envoyé : `ds/registre.svelte.ts` garde la marque de chaque envoi dans le `localStorage` de l'app, pas dans le dossier partagé. Un autre Mac ne le sait pas ; un morceau repris de la DS y a un rond vide.

**Vers la DS** (`feuilles/ds/`, par SEND TO DS ou par le rond d'une ligne) : les cinq places, ce que devient chacun, ce qui s'y perd. Tout vient de `versDs` (`contrats/VERS-DS.md`) : `ds/devenir.ts` le met en mots, `ds/choisir.ts` assied les bras, aucun des deux ne connaît une règle de la DS. SOUND lit la même ligne (`sound/greffons/loi.ts`). Les choix ne s'écrivent pas au morceau.

**SEND** fait écrire le morceau par le moteur (`Pont.versDs`, S652). S'il en sort une perte que l'écran n'avait pas dite (plus bas, samples allégés, un son désaccordé : `ds/envoi.ts`), rien ne part : elle s'affiche, et il faut SEND ANYWAY. Un bras changé, tout se refait. L'envoi continue quand on quitte la feuille. STOP rend aussi la main pendant que le moteur prépare. Là où `Pont.versDs` manque, l'écran montre ce qui se perd et n'offre pas l'envoi. Le bouton de la DS est IMPORT, dans SETUP › SONG › ••• (`BOUTON_DE_LA_DS`, dans `textes/bureau-ds.ts`) : il change avec celui de `pieuvre/`. `chercher(true)` ne part qu'à l'ouverture de cette feuille : macOS demande alors l'accès au réseau.

Essais : `essais/unitaires/bureau-ds.test.ts`, `essais/app/bureau-ds.test.ts` (un faux envoi dans la page, par `versLaDs.brancher`) ; `essais/app/bureau-ds-rom.test.ts`, d'un bout à l'autre jusqu'à la carte de la vraie ROM : seulement si on la lui donne (`ATELIER_ROM`), melonDS ouvrant sa fenêtre.

## Les contrôleurs (S632)

Ce que fait chaque bouton est décidé dans `modele/manettes/compo/`, le même pour les deux fenêtres. `../etat/manettes/ecran.ts` dit ce que les rôles demandent à la fenêtre qu'on voit ; `manettes/ecran.svelte.ts` est la réponse de celle-ci, donnée par `Fenetre.svelte` tant qu'elle est là.

- **L'écran ne les montre pas.** Le panneau de droite suit la molette qu'on tourne (`manettes/suivre.ts`), dans COMPO et SOUND ; ni le lieu, ni le bras, ni une feuille ne changent. Aucune machine n'est nommée, réglages et annonces compris : un essai lit tous les `textes/bureau-*.ts`.
- **Les pads tiennent la phrase qu'on entend** : leur premier pas est celui de la variation qui joue. `manettes/tour.ts` leur donne le morceau tourné, et rend ce qu'ils y écrivent. Vider un bras ne vide que cette phrase ; la page d'après la dernière la double, comme 2 et 4 BARS.
- **Une idée qui attend** se voit sur les pads, et ce qu'ils y écrivent la retouche.
- **LIVE** : un pad fait ce que fait un clic sur sa case. En jouant, il lance ce bras seul ; à l'arrêt, il écrit la lettre d'après. Un bouton de scène lance aussi la lecture.
- **Un bras de plus** : la feuille ADD A TRACK s'ouvre, le type choisi y est souligné (`manettes/neuf.svelte.ts`).
- **Un kit** : les molettes sont toujours celles du fût que montre le panneau.
- **CLOCK AND KEYS** (dans les réglages ; View › Controllers y mène) : des entrées et des sorties en numéros, une lueur quand on y touche, ce que joue chaque clavier, l'horloge, les molettes apprises. Le moteur ne dit pas de quel clavier vient une note : avec deux claviers branchés, seul un bouton les distingue.

Essais : `essais/unitaires/bureau-manettes.test.ts`, `essais/app/bureau-manettes.test.ts` (deux faux appareils, le vrai moteur ; `BUREAU_GRAINE` pour ses messages au hasard).

## Les réglages et l'import (S660)

Plus rien n'ouvre une feuille de la fenêtre d'avant : `Feuilles.svelte` est parti.

**Les réglages** (`feuilles/reglages/`, SETTINGS ou ⌘,) ont six onglets, un fichier chacun : SOUND, CLOCK AND KEYS, PLUG-INS, SCREENS, SHORTCUTS, ABOUT. `reglages.montrer(onglet)` les ouvre, et DONE ou Échap rend la feuille d'où l'on vient. Ce qu'un onglet demande au moteur est dans `reglages.suivre()`, seulement tant qu'on le voit : chercher les plugins, la liste des sorties, écouter les entrées.

- Ce qu'ils règlent est ce que réglait la fenêtre d'avant, par le même code : `../feuilles/reglages/sortie.svelte.ts` et `ecriture.ts`, `../etat/claviers.svelte.ts`, `../etat/aquarium.svelte.ts`, `../pupitre/mini.svelte.ts`.
- LATENCY est la durée d'un bloc : le moteur ne dit pas ce que la carte ajoute.
- La police n'a ni virgule, ni « @ », ni les signes de macOS : on écrit « · », « CMD SHIFT S ».
- Un code à lire ou une image se pose par `enPixels` (`pixels.ts`), au pixel près.

**L'import de la DS** (`feuilles/importer/`, FROM THE DS ou ⇧⌘I) : la carte, un dossier, le Wi-Fi ; la liste ; ce qui arrive du morceau choisi, et ses deux écrans, tels que la console les montre. Entrée prend, l'espace écoute. L'état est `imports` (`../etat/import.svelte.ts`) ; `imports.ecran`, posé par `Fenetre.svelte`, dit où montrer ce que la DS envoie et un `.sds` ouvert du Finder. Les lois sont celles de `../feuilles/importer/` (`arrivees.ts`, `pousses.ts`, `sons.svelte.ts`) : à déplacer ici quand la fenêtre d'avant partira.

Essais : `essais/unitaires/bureau-reglages.test.ts`, `essais/app/bureau-reglages.test.ts`, `essais/app/bureau-import.test.ts`.

## MIX et EXPORT (S623)

`lieux/mix/lieu.ts` range les zones ; tout le reste est dans `mix/`, et le panneau de droite dans `panneaux/mix/`.

| Fichier          | Quoi                                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| `chaine.ts`      | sans écran : les effets que MIX pose (LOW CUT, PUMP, l'égaliseur, GLUE, PUSH), les reconnaître, les ôter |
| `reglages.ts`    | un `Groupe` par sorte de tranche : un bras, un retour, ce qui sort                                       |
| `colonnes.ts`    | les onze colonnes : PAN, ECHO, REVERB, le fader, M et S ; `uneLigne`, un réglage en un trait             |
| `sortie.ts`      | elle en chandelier, le spectre (`spectre`, pour qui veut une courbe), l'intensité, le limiteur           |
| `etat.svelte.ts` | `mix.choisie` : la tranche qu'on règle ; choisir un bras, d'où que ce soit, y ramène                     |

- **Regarder n'écrit rien.** Un effet de MIX vient quand on touche son réglage, et s'en va quand on le rend au repos : le morceau redevient celui d'avant, octet pour octet. Il porte `pose_par: mix_…`, que le moteur ne reçoit pas ; un effet sans cette clé est à l'utilisateur, et MIX n'y touche jamais.
- **PUSH est un gain avant le limiteur** (la sortie d'un égaliseur posé après la colle). Le fader de ALL vient après la chaîne.
- **Ce qui sort suit un ordre** : l'égaliseur, la colle, la poussée, dans quelque ordre qu'on les touche.
- **PUMP suit le kick** de la batterie, sinon le premier kit. Une basse que le kit pousse déjà (« Ducks bass ») montre cette pompe-là.
- **M et S** sont aussi sur les retours, et M sur ALL : un morceau de la fenêtre d'avant peut les avoir coupés.
- **Les effets en ligne** (`effets/enLigne.ts`) vont à toute tranche, un retour et ce qui sort compris. MIX tait les siens, qui ont déjà leur réglage au-dessus.
- **EXPORT** (`feuilles/export/`) demande la même chose que la feuille d'avant (`../feuilles/exporter/plan.ts`), au même endroit, au même format gardé. Avant de partir, il annonce le poids, le temps et l'intensité ; ce qui s'estime dit « ABOUT » (`feuilles/export/loi.ts`) ; après, l'intensité est mesurée sur le fichier.
- **Des repères en dB** le long des faders, et **un point rouge** sur ALL quand ce qui sort a saturé ; un clic l'éteint.
- **La vitesse** (`mac/build/bureau-mix-vitesse.txt`), à 2560 × 1440 : tout redessiner 1,6 ms, une image en lecture 0,8 ms. Ce que GLUE, PUSH, PUMP et LOW CUT font au son : `mac/build/bureau-mix.txt`.

**Arriver, partir** : un lieu peut avoir `arriver()`, appelé quand il se montre ; ce qu'il rend est appelé quand on le quitte. MIX y demande les spectres (`atelier.regards.ajouter`) : le moteur ne les calcule que pendant qu'on les regarde.

## Dans un essai

**Le tour** (S660, `essais/app/bureau-tour.test.ts`) passe par chaque lieu, chaque page, chaque effet, chaque feuille, aux six tailles, dans la fenêtre puis dans l'ancienne page, avec le pire morceau qu'on puisse avoir : aucun mot coupé, posé sur un autre ou collé à lui, aucun cadre de survol sur un mot, aucune cible sous 24 points, une image sous 4 ms (relevé : `mac/build/bureau-tour.txt`). Un écran neuf s'ajoute à ses `etats`. `PHOTOS=1440` photographie cette largeur-là. Le détecteur, `essais/app/bureau-mots.ts`, lit les mots que la toile vient d'écrire.

`essais/unitaires/bureau-<nom>.test.ts` pour les lois ; `essais/app/bureau-<nom>.test.ts` devant le vrai moteur, après `node outils/construire.mjs` : `ouvrirLeBureau(nom, TAILLES.portable)` d'`essais/app/bureau.ts`, avec une vraie souris ; `{ lieu: 'compose' }` (sans rien dire, il s'ouvre sur COMPOSE ; qui veut COMPO commence par `bureau.aller('compo')`). Sur un réglage, un clic au milieu tombe sur son nombre : pour le choisir, `SUR_LE_MOT`. Dans la page, `window.bureauOuvert` a tout (`atelier`, `bureau`, `ecran`, `poserUnLieu`…) ; `ecran.releve` dit combien de fois chaque zone s'est dessinée, et ce que cela a coûté. `b.plaintes()` relève les erreurs dans la page même : le journal de l'app ne les entend pas. `BUREAU_GRAINE=<n>` change le hasard ; `hasard(graine, combien, 'grille')` (`bureau-hasard.ts`) tire des gestes, un sur deux dans la zone qu'on nomme ; `morceauxDeLaDs` (`bureau-morceaux.ts`) donne trente morceaux de la DS.
