# sons : la feuille des sons

La petite feuille de la nouvelle interface (fiche S67), d'après `grille/Sons` : les rayons à gauche, la recherche, les caractères et les tuiles au milieu, le son tenu à droite. Elle s'ouvre par `lieux.ouvrirSons()` (« Changer », dans le dock) et par `lieux.ouvrirSons('varier')` (le dé).

| Fichier           | Quoi                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------- |
| `Feuille.svelte`  | la feuille : l'en-tête, les trois colonnes, les touches                                     |
| `Familles.svelte` | les rayons et leurs comptes                                                                 |
| `Tuiles.svelte`   | les sons en quatre colonnes                                                                 |
| `Fiche.svelte`    | le son tenu : sa forme, ses huit macros, Varier et ses huit pads, DS ou Poussé, les boutons |
| `Forme.svelte`    | une forme en barres                                                                         |
| `choix.svelte.ts` | `ChoixDeSon` : ce qui est tenu, écouté, choisi ou rendu                                     |
| `choix.ts`        | les listes, les comptes, la marche des flèches (pur)                                        |
| `formes.ts`       | les barres d'une forme et d'une variation (pur)                                             |
| `vue.ts`          | la vue « Sons » de la galerie                                                               |

Ses textes : `textes/sons-feuille.ts`. Ses essais : `essais/unitaires/grille-sons.test.ts` et `essais/app/grille-sons.test.ts` ; dans la fenêtre à deux modes, `essais/app/compo-sons.test.ts` (le son choisi est celui que le moteur tient, une fois la feuille fermée).

## Ce qu'elle fait

- **Écouter n'écrit rien.** Cliquer une tuile ou un pad pose le son par `atelier.essayer` : on l'entend dans la boucle, ni le projet ni son historique ne changent. Annuler, la croix, Échap et un clic sur le voile rendent le son d'avant ; la détruire aussi (`sonotheque.rendre()`).
- **Choisir** (le bouton, Entrée ou un double clic) charge le son en une seule annulation et ferme.
- **Une ligne par son** : la version poussée d'un son de la DS n'a pas sa tuile, elle se choisit dans la fiche (DS | Poussé). Les comptes la comptent : 265 sons en 208 lignes.
- **Les kits ne vont qu'aux pistes qui sont des kits**, les instruments qu'aux autres : les rayons qui ne vont pas à la piste sont éteints.
- **Elle a ses propres filtres** : ni l'écran Sonothèque ni les flèches du dock n'en sont changés. Elle s'ouvre sur la famille du son de la piste.
- **« Mes sons »** sont ceux de la Sonothèque (`localStorage`, clé `mes-sons`), comptés aussi dans « Tous les sons » et dans leur famille. On ne les garde ni ne les retire ici.
- Ouverte sur un son qui a deux versions, elle tient celle que joue la piste : la préférence de version de l'app (`localStorage`, pas le projet) la suit.

## Au clavier

La recherche garde le focus, clics compris.

- ↑ ↓ : d'une rangée ; ← → : d'un son. Chacune écoute. Avec du texte dans la recherche, ← → y déplacent d'abord le curseur.
- Ouverte par le dé, les flèches parcourent les huit variations ; cliquer une tuile ou taper les rend aux sons.
- ↵ choisit, Échap annule.

## Contre la planche

`node outils/galerie.ts --grille Sons`, à 1440 × 900 :

| Zone                       | Écart  | Toléré | Pourquoi                                                              |
| -------------------------- | ------ | ------ | --------------------------------------------------------------------- |
| en-tête                    | 0,00 % |        |                                                                       |
| familles                   | 0,16 % |        |                                                                       |
| recherche et caractères    | 0,62 % |        |                                                                       |
| deux premières rangées     | 0,00 % |        |                                                                       |
| rangées suivantes          | 4,52 % | 7 %    | la planche remplit seize cases ; avec « Doux », Solos n'en a que neuf |
| fiche : le son, les macros | 0,00 % |        |                                                                       |
| fiche : les variations     | 3,21 % | 5 %    | les huit dessins sont ceux des vraies variations du son               |
| fiche : le bas             | 0,00 % |        |                                                                       |

## Repris d'avant

Importé tel quel : `sonotheque` (écouter, charger, rendre, les variations, la version poussée, « Mes sons »), `catalogue.ts` (les filtres), `variation.ts` (le dessin d'une variation, que `formes.ts` relit), `nomSansVariation` de `charger.ts`, les noms des familles et des caractères de `textes/sonotheque`.

Recopié et adapté : le calcul des variations 150 ms après un changement de son (`Varier.svelte`), le dessin d’une forme (le dock).

## Pour la feuille en grand (S81)

`ChoixDeSon`, `choix.ts`, `formes.ts`, `Forme.svelte`, `Familles.svelte`, `Tuiles.svelte` et `Fiche.svelte` s'importent. `ChoixDeSon` tient tout l'état : une feuille n'a qu'à le créer, l'appeler `commencer(lieux.feuille?.pour)`, et rendre le son quand elle part.
