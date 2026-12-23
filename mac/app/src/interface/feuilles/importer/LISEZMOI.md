# Reprendre un morceau de la DS (S68)

La planche `grille/Importer`. S'ouvre depuis le départ, ou par le menu « Importer de la DS… » (`fenetre/actions.ts`). Un `.sds` double-cliqué dans le Finder y mène aussi, seul dans sa liste, côté « Un dossier » (`etat/recus.ts`). Ouverte depuis le départ, Échap et « Fermer » y reviennent.

## Ce qui sert de l'ancien écran

`etat/import.svelte.ts` (la carte, les lectures, l'écoute), `sons.svelte.ts` (tels quels ou poussés) et `pousses.ts`, dans ce dossier. Recopié de `sons.svelte.ts` : reprendre un projet (les sons poussés, puis l'ouverture), parce que le morceau entier se fait entre les deux. Laissés de côté : les coches et « tout choisir » (on reprend celui qu'on regarde), l'aperçu de la console et ses fils : la planche ne les montre pas.

## Le morceau entier

La DS écrit dans son fichier les coupures de la scène en cours. À la reprise d'un morceau qui a **plusieurs scènes**, `toutEntendre` (`arrivees.ts`) remet `tranche.muet` et `fut_jeu.muet` à 0, en une opération, avant l'ouverture (elle ne s'annule donc pas : le projet s'ouvre ainsi). Avec une scène ou aucune, les coupures sont gardées.

« Écouter », avant la reprise, fait entendre le fichier comme la DS le jouerait, coupures comprises.

## Les fichiers

`Feuille.svelte`, `Projets.svelte` (la liste), `Arrivees.svelte` (le projet regardé), `arrivees.ts` (sans écran), `vue.ts`. Textes : `textes/depart.ts`.

Clavier : ↑ ↓ choisissent, Entrée reprend, Espace écoute, Échap ferme.
