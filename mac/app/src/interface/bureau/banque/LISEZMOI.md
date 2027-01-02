# banque : la banque de sons (S613, S809)

Le nom du son, à droite, ouvre la banque (`banque.ouvrir`) : les sons du bras choisi, par famille, ou ce qu'on tape. Un kit y montre les siens, une case par fût. Dans COMPOSE, c'est une bande entre la grille et le son (`../compose/banque/`) ; ailleurs, la feuille `banque`, à la place du lieu. C'est la même banque : `banque.ouverte` vaut pour les deux, `banque.enBande` pour la première.

| Fichier                 | Quoi                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------ |
| `etat.svelte.ts`        | `banque` : ce qu'on regarde, ce qu'on essaie, VARY et BLEND, prendre, rendre, garder |
| `liste.ts`              | chercher, ranger en colonnes, défiler, ce qu'une touche écrit ; sans écran           |
| `sons.ts`               | la tête (ce qu'on tape, BACK, DONE), les familles, les huit mots, la liste           |
| `lignes.ts`             | une ligne : l'étoile, le nom, ses deux mots, la forme de son volume, sa durée        |
| `gardes.svelte.ts`      | `gardes` : les étoiles (FAVORITES) et les derniers pris (RECENT)                     |
| `mesurer.ts`            | la forme et la durée d'un son à soi, lues sur sa note ; sans écran                   |
| `mesures.svelte.ts`     | `mesures` : celles de l'index, celles des siens, et de quoi les demander au moteur   |
| `touches.ts`            | les touches de la banque ouverte, en feuille comme en bande                          |
| `kits.ts`               | une ligne par kit, une case par fût                                                  |
| `fichiers.ts`           | FILES : les fichiers à soi, leurs sous-dossiers, CHOP et KEYS                        |
| `enregistrer.svelte.ts` | REC SAMPLE : ce qu'on fait d'une prise avec les gestes de la banque                  |
| `enregistrer.ts`        | son écran : les choix, ce qui entre, le rond ; puis le ruban                         |

La feuille est `../feuilles/banque/`, le panneau du son qu'on essaie `../panneaux/banque/`. Pour un kit, le panneau reste celui de COMPO : les réglages du fût choisi.

## Une ligne par son

- **Ce qu'elle dit** est dans l'index : `description` (deux mots), `forme` (44 colonnes de 50 ms, une note tenue une seconde), `mesures.duree`.
- **Un son à soi** n'y est pas : il se mesure quand on le garde, et la première fois qu'on l'écoute s'il est d'avant. Le moteur rend sa note dans un processus à part, comme une impression (PRINT), pendant que la musique continue ; `mesurer.ts` la lit avec les lois de l'index (`moteur/src/outils/mesurer_son.cpp`, à reporter si elles changent). Le moteur n'a qu'un rendu à la fois : un export ou un PRINT demandé dans cette seconde-là est refusé, et une mesure demandée pendant l'un d'eux se redemandera.
- **Huit mots** (`MOTS`) : un son les a tous. Ils restent d'une famille à l'autre et quand on tape ; celui qu'aucun son de la liste n'a est éteint.
- **FAVORITES et RECENT** sont à l'app (`stockage()`), pas au morceau, et n'ont rien à voir avec le tri à l'oreille : ‹ › ne change pas. RECENT note ce qu'on prend dans la banque, pas ce qu'on écoute. Un son à soi effacé emporte son étoile et ses mesures. Les kits n'ont ni étoile ni ligne.
- **Échap** efface ce qu'on tape, puis les mots, puis rend le son d'avant.

## La bande de COMPOSE

`../compose/banque/piece.ts` la range, `tirer.svelte.ts` donne un son tiré à un bras.

- **Plus basse que la feuille** : ses familles sont derrière un mot, qui les montre à la place de la liste ; les deux mots d'un son passent sous son nom.
- **VARY, BLEND et KEEP** (`lesGestesDuSon` de `../panneaux/banque/`) prennent la place des effets, sous les huit molettes. **Tourner une molette pendant qu'on essaie un son le prend**, du même « défaire » (`aPrendre`, lu par `../panneaux/son/huit.ts`).
- **L'ouvrir rend l'idée** qui attendait dans la grille. Écrire une note pendant qu'on essaie un son le rend : l'app n'essaie qu'une chose à la fois.
- **Les lettres cherchent**, et ce qu'on joue en bas ne les entend pas ; ← et → restent à la page. D'un kit, elles jouent les fûts.
- **FILES et REC SAMPLE** demandent toute la place : la bande devient la feuille.
- **Un son tiré sur un bras** (console ou carte) : `compose.tire`. Le lâcher trouve le bras lui-même, sauf si la pièce l'a déjà pris.

## FILES, les fichiers à soi

La dernière famille d'un bras ; sur un kit, le mot FILES à côté de KITS, et le fichier va au fût choisi. La loi est celle de la banque : un clic fait entendre, DONE, Entrée ou un double clic prennent, BACK rend, les lettres cherchent. SAMPLES, LOOPS et LAB ont chacun leur dossier, que CHOOSE FOLDER choisit ou change ; ses sous-dossiers font une rangée de mots. Sous la liste, CHOP (le fichier se coupe à ses coups) et KEYS (un clic coche, TAKE fait un instrument de ceux qu'on a pris). À droite, la forme du son (`../panneaux/fichiers/`).

Ce qu'un fichier devient est à l'iPhone (`../../bras/fichiers/`) : `essayer` et `rendre` y sont pour la souris. Les dossiers qu'il a choisis sont à l'utilisateur : rien n'y est écrit. Devant eux, MY TAKES est celui de l'app, `TakoTakt/Samples` de Musique : ce qu'on a enregistré, le plus récent d'abord. Un bras qui joue un de ses fichiers rouvre la banque sur FILES. Essais : `essais/app/bureau-fichiers.test.ts` (cinq cents fichiers : 17 ms au pire entre une lettre et l'image).

### REC SAMPLE

En bas de SAMPLES et de LOOPS. L'écran prend la place de la liste ; la prise elle-même est à `../../ecrans/prise/`, que l'iPhone partage.

- **Avant** : d'où elle vient (INPUT, ALL, un bras), combien de mesures, quand elle part. D'ALL et d'un bras, c'est CATCH : ce qui vient de passer, sans rien attendre si c'est déjà passé. Le micro n'écoute que l'écran ouvert, sur INPUT, et tant qu'il n'y a pas de prise. Il se choisit dans SETTINGS, sous la sortie.
- **Après** : on tire les deux bouts du ruban, sur un temps quand la prise est comptée (⇧ : où l'on veut). SAMPLE (DRUM sur un kit), LOOP et CHOP la font entendre sur le bras sans rien écrire au morceau ; DONE, Entrée ou un double clic la prennent, d'un seul « défaire ». KEEP la range sans s'en servir, AGAIN la jette, BACK revient à la liste et la prise reste.
- **Elle se range avant qu'on l'entende** : c'est alors un fichier comme un autre, et toutes les lois de FILES valent. Retaillée, elle se range à neuf et l'ancienne va à la corbeille.
- **Son niveau est celui qui est entré** : rien ne le corrige dans le fichier, et le dessin est en décibels vrais (54 dB de haut). Ce qu'un bras en fait suit la loi de FILES : un instrument, une boucle se posent près du niveau des sons de l'app.
- **Une carte débranchée en route** arrête la prise et la garde.

Essais : `essais/unitaires/prise.test.ts`, `essais/app/bureau-prise.test.ts` (une fausse carte dans la page).

## À savoir

- **On entend avant de prendre.** Cliquer un nom le fait entendre et n'écrit rien : il est souligné en pointillé. DONE, Entrée ou un double clic l'écrivent, d'un seul « défaire ». BACK, Échap, un autre bras, un autre lieu, « défaire » rendent le son d'avant. La maquette, elle, écrivait dès le clic.
- **Un son tel quel** se prend par `../../bras/sound/prendre.ts`. Une variation, un mélange, par la sonothèque (`chargerEcoute`), qui leur laisse leur nom.
- **Tout change en sourdine** (`atelier.enSourdine`), sauf BLEND qu'on tire : le fader battrait à chaque pas. Un mélange toutes les 60 ms au plus.
- **BLEND** paraît dès qu'on essaie un autre son que celui du bras : c'est à lui qu'on le mêle.
- **Les 294 sons** font 229 lignes, les vingt et un kits compris : soixante-cinq ont une seconde version, ORIGINAL ou PUSHED, dans le panneau.
- **Régler un fût du kit qu'on essaie le prend**, du même « défaire » (`aPrendre`, lu par `../panneaux/son/huit.ts`).
- **Les lettres cherchent**, l'espace seule reste la lecture. Sur un kit, elles jouent les fûts.
- **Garder** range dans YOURS sous un nom à soi (« Mes sons », à l'app et non au morceau) ; un nom déjà pris reçoit un numéro.
- **Un son se lit d'un fichier, et le bras se baisse 30 ms avant qu'on l'entende** : d'ici là, on a pu passer à un autre bras, ou celui-ci devenir autre chose. Chaque geste garde sa `Demande` (son numéro, son bras, un kit ou non), et `tientEncore` la juge avant d'agir.

Mesuré, à deux pixels par point, de 1180 × 760 à 2560 × 1440 : ouvrir la feuille la première fois, 7 à 11 ms ; ensuite, 4,4 au pire (`mac/build/bureau-banque-*.txt`) ; ouvrir ou fermer la bande, 4,5 au pire (`compose-banque-*.txt`). Trois sons de l'app, gardés puis mesurés comme les siens : la durée à 8 ms près, la forme à 9 % au pire d'une colonne, 1,3 en moyenne.

Essais : `bureau-banque` et `compose-banque`, dans `essais/unitaires/` et `essais/app/`.
