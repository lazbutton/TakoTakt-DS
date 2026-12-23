# La page du fût (S79)

La page `fut` de Sculpter (planche `grille/SculpterFut`) : le fût choisi en grand. Le lieu la trouve seul (`../../LISEZMOI.md`) ; le kit en bandeau est celui du lieu.

## Ce qu'elle montre

- **L'en-tête** : le nom du fût, « Tel quel » ou « Couches » (les quatre modèles de la DS seulement), « En plus », la légende (cachée sous 1 300 px) et les huit modèles. Un modèle choisi le transport arrêté s'entend.
- **La frappe** : le corps, la claque, le bruit et la chute de la note, de 0 à 300 ms, avec deux poignées (la chute, sa vitesse).
- **Quatre rangées** (corps, claque, bruit, couleur) : les huit cellules de la planche devant. « En plus » montre le reste de ce que réglait l'ancien écran Batterie : les formes d'onde et de filtre, le second son, le bruit métallique, Étouffe, la note, Couper et les scènes. Le voyant d'une rangée allume et coupe sa couche.

Un fût frappé à la main devient le fût qu'on règle.

## Un fût de la DS joué tel quel

La rangée du corps montre les quatre réglages de la console. Les cellules des couches sont grisées, avec leur raison : les tourner passe le fût en couches, d'une seule annulation. La couleur garde les textes de l'ancien écran.

## Un contournement à retirer

`../../Reglage.svelte` tombe sur un fil posé sur un fût après le premier : il cherche « fut_corps.accord@1 » au registre. La page lui donne alors la valeur, ce qui lui fait sauter la bande de modulation. Une fois le lieu corrigé, `porteUnFil` de `Page.svelte` se retire.

## Les fichiers

- `Page.svelte` : le fût choisi, les rangées, les voyants.
- `lignes.ts` : quelles cellules sur quelle face, et ce qui ne s'applique pas. Sans Svelte.
- `Frappe.svelte`, `dessin.ts` : l'en-tête et le dessin, aux mesures de la planche.
- `Jeu.svelte` : les scènes.
- `vue.ts` : la vue de la galerie et ses trois écarts justifiés.

## Importé, recopié

- **Importé** d'`ecrans/batterie/` : `fut.ts` (tel quel, les couches, la couleur, les modèles), `dessins.ts` (l'enveloppe, les formes) et `choix.ts`.
- **Recopié** : la bande des scènes (`Jeu.svelte`), aux mesures de la planche.
- La frise des pas, la chance et le roulement de l'ancien écran sont dans Composer.

## Les essais

`essais/unitaires/grille-sculpter-fut.test.ts` (chaque réglage du registre a sa place, la frappe suit les réglages) et `essais/app/grille-sculpter-fut.test.ts` (chaque cellule change le projet, s'entend au rendu hors ligne et s'annule ; les huit fûts, leurs modèles, les poignées, les voyants, les scènes, le tel quel).
