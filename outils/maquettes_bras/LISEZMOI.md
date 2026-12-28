# maquettes_bras : TakoTakt sur iPhone, debout, huit bras

La maquette jouable de l'interface que construit `mac/PLAN-IPHONE-DEBOUT.md`. Elle fait foi pour l'écran et les gestes ; là où le plan et elle se contredisent, le plan a raison (« Ce qui s'écarte de la maquette »). Une fiche la lit, aucune ne la modifie. Ses planches : `mac/maquettes/bras/`, une par état, à 393 × 852 points.

Aucun paquet : Node 22 au moins, et le Chrome du Mac pour les essais et les planches.

- `node outils/maquettes_bras/construire.mjs` écrit la page dans `build/maquettes-bras/`, à servir par un serveur de fichiers. Au clavier : espace, ⌘Z.
- `node outils/maquettes_bras/essai.mjs gestes` : le toucher, deux doigts, tenir, glisser, l'heure du son. `… hasard <largeur> <hauteur> <graine> <port>` : 4 000 gestes au hasard. `node outils/maquettes_bras/essai-son.mjs` : le son, sans navigateur. 0 échec attendu.
- `node outils/maquettes_bras/planches.mjs [état…]` refait les planches.

| Fichier | Quoi |
|---|---|
| `app.js` | l'écran : où va chaque chose (`besoins`, `composer`), chaque page, le dessin du haut (`lequel`), ce que fait un doigt dessus (`surLeDessin`) |
| `jeu.js` | les doigts et le temps |
| `morceau.js` | un morceau à elle : bras, types, variations, accords, scènes, défaire, IDEA |
| `reglages.js` | les réglages du synthé de la DS et leurs dessins ; les vingt-cinq effets |
| `moteur-tako.js` | huit bras, scènes, verrous, boucle attrapée, gestes tenus |
| `ecran.js` | une page de la DS, tracée en vecteurs sur une toile |
| `etats.js`, `liste.mjs` | comment on arrive à chaque planche |

Pas à elle : les dessins du Pupitre (pris dans l'app à la construction), `emprunts/` (la maquette de la DS à la pieuvre, absente de cette branche), `synthe.js`, `sons.js` et `effets-du-site.js` (le site du Pupitre). Son synthé est celui de la DS, son morceau est une démonstration : ni l'un ni l'autre ne fait foi.

**Les unités** : le téléphone fait 256 de large, comme l'écran de la DS ; 1 unité vaut 1,535 point sur 393. 44 points font 28,7 unités.
