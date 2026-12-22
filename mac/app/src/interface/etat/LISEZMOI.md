# etat : le magasin de l'interface et sa liaison au moteur

- `magasin.svelte.ts` : `magasin`, que `entree.ts` branche sur `window.atelier`. Des `$state` à lire (`moteur`, `position`, `niveaux`, `voix`, `charge`, `sondes`, `spectres`, `sorties`, `exportAvance`, `exportFini`, `erreur`), `envoyer(...messages)`, `relancer()`.
- `envois.ts` : ce qui se remplace dans un envoi (`reglage`, `molette`, `ecoute`).
- `faux.ts` : `FauxPont`, un faux `window.atelier` pour essayer un écran sans Electron ni moteur : `new Magasin().brancher(pont)`, `pont.demarrer()`, `pont.avancer()` (un pas de télémétrie), `pont.lots` (ce que l'interface a envoyé).
- `telemetrie-essai.json` : cette télémétrie, écrite d'avance : l'arrêt, puis deux mesures à 124. `essais/app/faux-moteur.ts` rejoue la même.

## Les règles

- **`projetEntier`** : celui qui tient le projet y pose de quoi le redonner en entier (`projet_debut` … `projet_fin`). Le magasin l'appelle à chaque moteur neuf ; rien d'autre à faire quand le moteur est relancé. La lecture, elle, ne reprend pas seule.
- `envoyer` rend faux quand il n'y a pas de moteur. Les messages sont alors perdus, et c'est sans suite : l'opération est dans le projet, qui repartira en entier.
- Les envois partent au repos à la fin de la tâche en cours, puis tous les soixantièmes de seconde au plus : une note jouée pendant qu'on tourne un bouton attend au plus 17 ms.
- La télémétrie redevient `null` dès que le moteur tombe. Un export coupé par une panne du moteur ne reçoit jamais son `export_fini` : `exportAvance` redevient `null`.
- `document.documentElement.dataset.moteur` porte l'état du moteur une fois affiché (`App.svelte`) : les essais de l'app entière l'attendent. Un cadre nouveau garde cette ligne.
