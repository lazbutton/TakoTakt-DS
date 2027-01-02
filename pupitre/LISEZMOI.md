# Le Pupitre

Le contrôleur MIDI maison de TakoTakt : cinq molettes à poussoir et un petit écran de seize gris, autour d'un ESP32-S3. L'ordinateur dessine, le Pupitre affiche et rend les gestes. Il ouvre aussi un réseau Wi-Fi pour la DS, l'iPhone et l'iPad.

| Dossier | Quoi |
|---|---|
| `v1/` | la première version, dans une boîte en carton : le logiciel de la carte, la maquette jouable, le plan de montage, le modèle 3D du montage |
| `essai-molettes.html` | essayer les molettes de la vraie carte, branchée en USB : à ouvrir dans Chrome |
| `ecrans-trait/` | les 194 dessins au trait fin, leurs règles (`REGLES.md`), ce que règle chaque molette (`DONNEES.md`), ce que l'écran sait montrer (`FAISABLE.md`) |
| `site/` | seulement ce que la maquette prend au site du Pupitre : le synthé de la DS en WebAssembly et ses effets |

L'app a sa copie des dessins (`mac/app/src/interface/pupitre/ecrans/`), et elle est en avance : `metronome`, `nid`, `pages`, `roue` et `vague` y ont changé depuis le 29 décembre, et `tablette-accords`, `tablette-notes` et `tablette-son` y sont nés. Les rapporter ici avant de refaire la copie (`node mac/app/outils/pupitre.mjs pupitre/ecrans-trait`), qui efface ce qu'elle ne trouve pas.

Pas encore dans git : le site entier, les boîtes à imprimer, la version avec un Raspberry Pi 5, les vidéos.

## Où on en est

- **La carte** : son logiciel est écrit, essayé sur le Mac et installé. Les cinq vraies molettes marchent (1er janvier 2027) ; jamais vu avec le vrai écran.
- **L'app** : elle choisit déjà le bon dessin et ses vraies valeurs, pour sa mini-fenêtre et l'iPad. Elle n'envoie encore rien au Pupitre et n'écoute pas ses molettes. Le protocole est prêt : `v1/logiciel/PROTOCOLE.md`.
- **Les gestes** : ce que fait chaque molette est dans la maquette (`v1/page/gestes.js`), à valider.

Ce dossier a été reconstitué le 1er janvier 2027 : il vivait hors de git, dans une copie de travail qui a été recyclée. Le contrôle : la maquette identique à celle en ligne, octet pour octet (onze fichiers), le modèle 3D aussi (vingt-quatre), les six pages du plan point pour point, et les essais du logiciel aux mêmes comptes.

## Avec la DS, sans Mac

La version 1.1 a été essayée avec la vraie DS le 2 janvier 2027. La 1.2, où la DS dit son bras et ses valeurs, est sur la carte depuis le soir même, avec la ROM qui va avec sur la R4, pas encore essayée : le Pupitre sur un chargeur règle neuf réglages du son de la DS par son Wi-Fi. Comment s'en servir, ce qui est vérifié et la suite proposée : `v1/logiciel/LISEZMOI.md`, « La DS, sans Mac ».
