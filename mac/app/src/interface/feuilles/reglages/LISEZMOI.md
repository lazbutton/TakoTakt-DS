# reglages : les réglages de l'app, dans la nouvelle fenêtre (S82)

Six pages : Son, Claviers, Plugins, iPad, Raccourcis, À propos. Ouverte par le menu de macOS (« Réglages… » ⌘, « À propos ») et par Contrôleurs › Réglages › « Un autre appareil MIDI » ; `lieux.ouvrirPardessus('reglages', { page: 'claviers' })`. La fermer rend la feuille qui était dessous (le départ, les contrôleurs). Aucune planche ne la montre : elle suit `grille/Exporter` et `grille/Manettes`.

| Fichier           | Quoi                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| `Feuille.svelte`  | l'en-tête, les pages Raccourcis et À propos                                                              |
| `Son.svelte`      | la sortie, la fréquence, le bloc ; « En ce moment » : la carte, le calcul, les voix, les décrochages     |
| `Claviers.svelte` | l'horloge (INT ou EXT, l'envoyer, vers où), ce que joue chaque clavier, les boutons des macros           |
| `Plugins.svelte`  | les plugins d'effet du Mac (S223), par éditeur, les dossiers lus, ceux qui ont refusé, « Scan again »    |
| `Ipad.svelte`     | l'écran de l'iPad : l'allumer, son code QR, ses adresses, combien le regardent (View › iPad screen…, ⌘7) |
| `Liste.svelte`    | un choix parmi des noms qu'on ne connaît pas d'avance (une carte, un port), aux flèches comme `Segments` |

- **Ce qui se décide sans écran** : `sortie.svelte.ts` (la sortie choisie, gardée dans `localStorage`, clé `atelier.sortie`, et redite au moteur), `ecriture.ts` (relire le choix, écrire les nombres, lire `mac/TIERS.md`), `claviers.ts` (la page Claviers), `ouvert.svelte.ts` (la page montrée). Le menu arrive par `../../modes/commandes.ts`.
- **La sortie** : `sorties_lire`, puis `sortie` (id vide : celle du système ; 0 : au choix de la carte). Le moteur ne s'en souvient pas : le choix lui est redit à chaque moteur neuf, et quand la carte choisie réapparaît dans la liste. Refusée (`erreur` « sortie »), le choix d'avant revient. Des fils de calcul non prioritaires (`magasin.fils`) le disent en rouge sous la carte en cours.
- **Les claviers** : tout vient d'`atelier.claviers` (`../../etat/LISEZMOI.md`). Un clavier : ce qu'il joue, si son horloge peut mener, si on l'écoute. L'horloge envoyée demande que le morceau l'envoie (`morceau.envoi_horloge`, annulable) et un port (à l'app), et la page dit ce qui manque. Deux claviers du même nom se distinguent par un numéro.
- **Les plugins** : `atelier.plugins.liste`. Ouvrir la page demande la liste, ce qui fait se présenter les plugins neufs. « Scan again » regarde tout à nouveau et rend leur chance à ceux que le moteur avait écartés. Le chemin d'un dossier se montre tel quel.
- Les licences viennent de `mac/TIERS.md`, lu à la construction, et la version de `app/package.json`.
- **INT | EXT est ici** : la barre ne le montre pas. C'est un réglage du morceau (`morceau.horloge`) : il s'enregistre et s'annule.
- Les raccourcis montrés sont ceux du menu (`textes/menus.ts`, la même table).

Essais : `essais/app/grille-reglages.test.ts` (le vrai moteur, puis un faux qui a trois claviers), à 1180 × 760 aussi.
