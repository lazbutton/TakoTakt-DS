# TakoTakt : l'essentiel, pour un agent à petit budget

OpenCode lit ce fichier à la place de `CLAUDE.md`, qui reste la règle complète (52 Ko) : n'en lire que le passage utile, par `grep -n` puis une plage de lignes. Même chose pour `mac/` et `pieuvre/`, qui ont chacun leur `AGENTS.md`.

**Le dépôt** : une ROM Nintendo DS et ce qui en est né. `source/coeur/` (synthé, accords, séquenceur : compilé partout), `source/ds/` (la carte, le Wi-Fi, l'horloge de la DS), `pieuvre/` (l'interface : la DS, l'app iPhone, l'iPad mini, la 3DS), `labo/` (l'éditeur de sons), `pupitre/` (le contrôleur MIDI maison et ses dessins), `mac/` (l'Atelier, Mac et iPhone), `ios/`, `ipad/`, `3ds/`, `box/`.

**Langue** : tout en français (code, commentaires, commits, documents), sauf `README.md` et les mots à l'écran, en anglais. L'utilisateur veut des réponses courtes, sans jargon.

**La machine** : deux fils au plus (`make -j2`, `FILS=2`, `--maxWorkers=2`) ; jamais de mode watch ; une seule app à la fois ; fermer ce qu'on a lancé, par son numéro, jamais `pkill`. Pas de paquet ni d'IPA sans demande. N'essayer que ce qu'on a touché.

**Git** : committer sur sa branche, en français, en disant pourquoi. Jamais de `push`, de fusion dans `main`, de publication ni d'installation sans le mot de l'utilisateur. Le dépôt est public : aucun secret, aucun nom, aucun chemin de la machine ; ne pas toucher à `user.email`.

**Les formats** : un rang ou un identifiant écrit dans un projet ne change jamais de sens ; on ajoute à la fin. Un changement dans `source/coeur/` se compile aussi dans `make`, `make -C pieuvre`, `make -C labo` et l'Atelier.

**Commandes** : `make` ; `make -C pieuvre` ; `make -C essais essais && (cd essais && ./essais)` (4 s) ; `make -C labo`.

**Fini** veut dire : compilé sans avertissement, essayé, l'échec dit avec sa sortie, ce qui n'est pas vérifié dit aussi (l'écoute, le toucher).
