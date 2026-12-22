# reglages : la fenêtre des réglages de l'app

Une fenêtre `<dialog>` par-dessus l'écran, ouverte par le menu de macOS (« Réglages… » ⌘, ou « À propos »), fermée par Échap ou « Fermer ». Ce n'est pas une page du cadre : l'écran de dessous reste tel quel. Pages : Son, Claviers, Raccourcis, À propos.

| Fichier            | Quoi                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| `commandes.ts`     | ce que demande le menu (`executer`), l'ouverture de la fenêtre ; branché par `cadre/ecrans.ts` |
| `Ecran.svelte`     | les quatre pages                                                                               |
| `sortie.svelte.ts` | la sortie choisie, gardée (`localStorage`, clé `atelier.sortie`) et redite au moteur           |
| `ecriture.ts`      | ce qui se calcule sans écran : relire le choix, écrire les nombres, lire `mac/TIERS.md`        |
| `ouvert.svelte.ts` | la page montrée                                                                                |

## La sortie

`sorties_lire`, puis `sortie` (id vide : celle du système ; 0 : au choix de la carte). Le moteur ne s'en souvient pas : le choix lui est redit à chaque moteur neuf, et quand la carte choisie réapparaît dans la liste. Refusée (`erreur` « sortie »), le choix d'avant revient.

## Ailleurs

- Les textes : `textes/reglages.ts` ; les commandes et leurs raccourcis : `textes/menus.ts` (le menu et la page Raccourcis lisent la même table).
- Les raccourcis tapés dans la page sont ceux de `cadre/Cadre.svelte` : il les arrête (`preventDefault`), le menu ne les refait pas. Les autres (⌘, ⌘1 à ⌘6, ⇧⌘I) passent par le menu.
- Les licences viennent de `mac/TIERS.md`, lu à la construction (`?raw`), et la version de `app/package.json`.
- Claviers MIDI : la place est là, vide (S40 puis S29).
