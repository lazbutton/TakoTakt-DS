# reglages : la fenêtre des réglages de l'app

Celle de l'ancienne interface. La nouvelle a la sienne, `../../feuilles/reglages/` (S82), qui se sert de `sortie.svelte.ts`, `ecriture.ts`, `claviers.ts` et `ouvert.svelte.ts` ; `commandes.ts` est commun.

Une fenêtre `<dialog>` par-dessus l'écran, ouverte par le menu de macOS (« Réglages… » ⌘, ou « À propos »), fermée par Échap ou « Fermer ». Ce n'est pas une page du cadre : l'écran de dessous reste tel quel. Pages : Son, Claviers, Raccourcis, À propos.

| Fichier            | Quoi                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| `commandes.ts`     | ce que demande le menu (`executer`), l'ouverture de la fenêtre ; branché par `cadre/ecrans.ts` |
| `Ecran.svelte`     | les quatre pages                                                                               |
| `Claviers.svelte`  | la page Claviers ; `claviers.ts` : ce qu'elle décide sans écran                                |
| `sortie.svelte.ts` | la sortie choisie, gardée (`localStorage`, clé `atelier.sortie`) et redite au moteur           |
| `ecriture.ts`      | ce qui se calcule sans écran : relire le choix, écrire les nombres, lire `mac/TIERS.md`        |
| `ouvert.svelte.ts` | la page montrée                                                                                |

## La sortie

`sorties_lire`, puis `sortie` (id vide : celle du système ; 0 : au choix de la carte). Le moteur ne s'en souvient pas : le choix lui est redit à chaque moteur neuf, et quand la carte choisie réapparaît dans la liste. Refusée (`erreur` « sortie »), le choix d'avant revient.

Sous la carte en cours, une ligne rouge quand des fils de calcul ne sont pas prioritaires (`magasin.fils`, `../../etat/LISEZMOI.md`) : combien, et qu'un bloc plus grand l'évite souvent.

## Ailleurs

- Les textes : `textes/reglages.ts`, `textes/charge.ts` ; les commandes et leurs raccourcis : `textes/menus.ts` (le menu et la page Raccourcis lisent la même table).
- Les raccourcis tapés dans la page sont ceux de `cadre/Cadre.svelte` : il les arrête (`preventDefault`), le menu ne les refait pas. Les autres (⌘, ⌘1 à ⌘6, ⇧⌘I) passent par le menu.
- Les licences viennent de `mac/TIERS.md`, lu à la construction (`?raw`), et la version de `app/package.json`.

## Les claviers

Tout vient d'`atelier.claviers` (`../../etat/LISEZMOI.md`). Un clavier : ce qu'il joue (la piste choisie, par canal comme la DS, ou une piste), si son horloge peut mener, si on l'écoute. L'horloge envoyée demande deux choses, et la page dit laquelle manque : que le morceau l'envoie (`morceau.envoi_horloge`, au projet, annulable) et un port (à l'app). Les boutons des macros s'apprennent et s'oublient ici, ou d'un clic droit sur une macro du dock.

Deux claviers du même nom se distinguent par un numéro. Essayé devant le faux moteur, qui a trois claviers (`FAUX_MIDI=1`) : `essais/app/reglages-claviers.test.ts`. Jamais avec un vrai.
