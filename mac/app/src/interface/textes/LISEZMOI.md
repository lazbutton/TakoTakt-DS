# textes : tous les textes de l'interface, nulle part ailleurs : `textes.ts` (le socle), puis un fichier par fiche. `cadre.ts` (S05). `importer-apercu.ts` (S89 : les écrans de la DS dans la feuille Importer). `charge.ts` (S47 : le son qui peut décrocher). `garde.ts` (S49 : le garde-fou du moteur a joué). `coque.ts` : l'état du moteur, les échecs des fichiers, les boîtes de dialogue et le menu (le processus principal le lit aussi : du texte seul, sans rien de Svelte).

`fenetre.ts` (S60) : la nouvelle fenêtre (la barre, la boucle, le dock, les places vides) ; `menus.ts` a une commande de plus, « Changer d'interface ». Les fiches de la nouvelle interface ont chacune le leur.

`recus.ts` (S48) : un fichier du Finder que l'app n'ouvre pas.

`modes.ts` (S100) : la fenêtre à deux modes (Compo, Live, les zones et les tiroirs dont la place est vide, les lettres M et S). Les fiches de `mac/PLAN-COMPO.md` ont chacune le leur.

**L'écran parle anglais** (S204, S205 ; le glossaire de `mac/PLAN-SIMPLE.md` : un seul mot par chose, le point pour les décimales, des libellés courts). Seules les valeurs sont en anglais : les clés, les fonctions, leurs paramètres et les commentaires restent en français. Les 27 fichiers de S204 sont nommés dans `essais/unitaires/simple-anglais-1.test.ts`, qui y refuse une lettre accentuée et un mot français du glossaire. Un essai qui cherche un libellé lit la constante, jamais le mot écrit en dur.

L'écran parle anglais (S204, S205 ; `mac/PLAN-SIMPLE.md`, son glossaire) : les valeurs, jamais les clés. `essais/unitaires/simple-anglais-s205.test.ts` refuse, dans les vingt fichiers de S205 et les messages de `principal/` et `modele/`, les lettres accentuées et les mots français du glossaire.
