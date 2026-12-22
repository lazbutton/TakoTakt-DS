# pas : les notes, les verrous, le motif et les scènes

D'après `mac/maquettes/Pas.png` (`page_pas`, `ecran_pas`, `ecran_un_pas`, `ecran_motif`, `scenes` de `outils/maquettes_mac.py`). Pour les quatre pistes d'instrument ; la batterie n'y a que ses scènes et son motif, ses frappes sont à l'onglet Son (S23).

| Fichier                                   | Quoi                                                                                                        |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `Ecran.svelte`                            | la mise en page, les hauteurs selon la fenêtre, les raccourcis ⌘A, ⌘C, ⌘X, ⌘V, ⌘D et Suppr                  |
| `Rouleau.svelte`, `Derriere.svelte`       | les notes sous leurs accords, les voies, la souris et le clavier ; les pistes qu'on voit derrière           |
| `UnPas.svelte`                            | le pas choisi : ses frappes, ses réglages, ses verrous                                                      |
| `MotifDePiste.svelte`                     | le motif, seize pas à la fois                                                                               |
| `Scenes.svelte`, `Mesures.svelte`         | les scènes en pads                                                                                          |
| `MenuCibles.svelte`, `verrous.ts`         | ce qu'un pas peut verrouiller                                                                               |
| `edition.svelte.ts`                       | `edition` : ce qui est choisi, la fenêtre, et tout ce qui change des pas. C'est par elle que passe un geste |
| `partition.ts`                            | ce que joue une piste, pas par pas : les notes du séquenceur, refaites (vérifiées contre le code de la DS)  |
| `motifs.ts`, `geometrie.ts`, `dessins.ts` | des pas à d'autres pas ; de l'écran aux notes ; les dessins                                                 |

## Un pas, une note

Un motif a 64 pas au plus, et un pas n'a qu'une note. Poser une note sur un pas qui joue déjà la remplace.

Ce qu'on choisit de sa hauteur dépend du motif (le tableau de `contrats/PROJET.md`) : la note même quand la piste ne suit pas les accords (Mélodie) ; le degré le plus proche de l'endroit touché quand elle est « Joué » et les suit (Basse) ; rien quand l'accord décide (Accords, Arpège) : le pas s'allume, et sa note se lit sans se régler. Au hasard, toutes les notes possibles sont là, en pâle.

Le motif tourne : un pas se repère par `k`, son numéro depuis le début du morceau, et c'est le pas `k % longueur` qu'on change. Le pas choisi a un cadre blanc, ses autres tours un cadre gris. La fenêtre se ramène dans la période où tout recommence (la progression et les quatre motifs) ; si elle dépasse quatre mesures, des flèches tournent les pages.

## Les gestes

- **Souris** : un clic dans le vide pose ; sur une note, choisit ; un double clic l'efface. Traîner une note la déplace, son bout l'étire, avec Option la recopie. Traîner dans le vide choisit ce que le rectangle touche ; Maj ajoute ou retire. Plusieurs choisies, un clic dans le vide les laisse sans rien poser. À l'arrêt, la note touchée s'entend.
- **Voies** : un trait peint la vélocité (des pas qui jouent) ou un verrou (de tout pas) ; Option relâche. Sur un pas parmi plusieurs choisis, tous bougent d'autant. Le nom d'une voie change ce qu'elle montre.
- **Clavier** (le rouleau a le focus) : ← → un autre pas, Maj l'ajoute ; Option ← → déplace ; ↑ ↓ transpose, Maj d'une octave ; + et − la durée ; Entrée allume ou éteint ; Échap ne garde qu'un pas.
- **⌘D** redit les choisis juste après eux ; tout le motif choisi, il double. Coller s'arrête à la fin du motif.
- **Molette** : monter, descendre ; de côté, tourner les pages ; pincer, 4, 2 ou 1 mesures. Un double clic sur le petit clavier recentre.
- **Cellules du pas** : elles règlent tous les choisis ; celui qu'on voit prend la valeur, les autres bougent d'autant (un choix, tel quel).
- **Scènes** : le pad lance (il n'écrit rien) ; les voyants changent les pistes qu'elle joue, le nombre ses mesures ; clic droit ou chevron pour le reste.

Un geste se calcule toujours depuis les pas d'avant lui (`avantLe(geste)`) : une note traînée par-dessus une autre ne l'efface que si on l'y lâche, et tout le geste s'annule d'un ⌘Z.

## Les verrous

Une cellule citron grise n'est pas verrouillée : elle montre la valeur de la piste. La tourner la verrouille ; Suppr ou Option-clic la libère. « Verrouiller » ouvre la liste : libérer, les plus utiles, puis tout, module par module. Un pas sans note peut verrouiller : son réglage tient jusqu'au prochain pas qui fait quelque chose (`moteur/src/sequence/LISEZMOI.md`). Côté DS, rien ne se verrouille : la valeur des voies est grise, une bulle le dit.

## À savoir

- Le swing, le décalage, l'humain et la chance ne se voient pas dans le rouleau : une note est à la place de son pas.
- Un swing de motif à 50 % suit celui du morceau : la cellule le montre en gris.
- La cellule « Octaves » devient « Égrenage » pour des accords, « Octave » pour ce qui est joué.
- « Glisse » se dit « Liée » quand le son n'a pas de temps de glissé (`melange.glisse`) : les notes sont liées, la hauteur saute.
- La fenêtre (ses mesures, sa page), les voies et les pistes derrière s'enregistrent avec le projet, piste par piste (`pas.0` à `pas.3` de son état d'écran) ; le pas choisi et le cadrage restent quand on change d'onglet, pas dans le fichier.
- Une piste que la scène ne fait pas jouer a son voyant éteint au titre du module.
- Fenêtre basse : la troisième voie s'efface, le motif puis l'écran du pas se tassent.
- `partition.ts` refait `notes_du_pas` du séquenceur : l'un change, l'autre aussi. `essais/unitaires/pas-notes.json` vient du code de la DS (`seq_notes_du_pas`).

## Mesures

Contre `Pas.png` : moins de 0,1 % dans le rouleau, les voies et les scènes ; 0,15 à 0,31 % dans le pas et le motif (les raisons : `essais/app/cadre.test.ts`). 640 notes à l'écran : 0,9 ms de calcul par image en lecture, 1 ms quand tout le motif se traîne (M4 ; `essais/app/pas.test.ts`).
