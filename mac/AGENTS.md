# L'Atelier (Mac et iPhone) : l'essentiel, pour un agent à petit budget

La règle complète est `mac/CLAUDE.md` (100 Ko) : n'en lire qu'un passage, par `grep -n`. Chaque dossier a son `LISEZMOI.md` : n'ouvrir que celui du dossier touché, et seulement la partie utile.

**Trois morceaux** : `contrats/` (les réglages et le protocole, en JSON ; le C++ et le TypeScript en sont fabriqués), `moteur/` (C++20), `app/` (TypeScript et Svelte). Les deux écrans vivants : `app/src/interface/bras/` (iPhone) et `bureau/` (Mac), qui se prêtent beaucoup. `modes/` et `etabli/` sont l'ancienne fenêtre et l'iPad : n'y faire que ce qui les garde justes.

**Un réglage** : `prefixe.id`, sa valeur dans son unité. En ajouter un : un `n` libre à la fin de son module, puis `make -C mac figer`, et committer `contrats/figes/`. Un choix s'ajoute à la fin. Rien ne se retire. La version du `.atelier` ne monte pas pour cela.

**Commandes**, depuis `mac/` :
- `make contrats` ; `FILS=2 make moteur app` (la première fois, quelques minutes et `npm ci` : en arrière-plan) ;
- le moteur : `build/moteur/atelier-essais <début de nom>` ; jamais tous (six minutes) ;
- l'app, depuis `app/` : `npx vitest run <noms> --maxWorkers=2` ; un essai à fenêtre : `ATELIER_ESSAIS=app npx vitest run essais/app/<nom>`, un fichier à la fois ; `npm run verifier` (types et forme), une fois à la fin ;
- toujours la sortie dans un fichier, puis `tail`.

**Le moteur** : le fil du son n'alloue pas, n'attend pas, n'écrit nulle part ; ce qui y tourne porte `[[clang::nonblocking]]`. Tout en `double`, tout réglage continu glisse, le hasard est semé. Avertissement = erreur. Chaque `.cpp` inclut lui-même ses en-têtes standard. Un essai : un fichier sous `moteur/essais/` avec `ESSAI(nom) { VERIFIER(…); }`, il s'inscrit seul.

**L'app** : TypeScript strict, pas de `any` ; les mots de l'écran dans `app/src/interface/textes/`, en anglais ; ce qui change le morceau est une `Operation` (`atelier.faire`), un geste entier ne fait qu'une annulation. Les dessins de la pieuvre (`interface/pupitre/ecrans/`) sont ceux de l'utilisateur : ne pas les redessiner. Jamais un volume ni un réglage caché au survol. Jamais les contrôleurs (APC, MiniLab) dessinés ni nommés à l'écran.

**Un essai ne s'affaiblit pas** pour passer. Une visée manquée se dit, avec l'écart.
