# Ce qui est fait

Les fiches finies de `mac/PLAN.md`, dans l'ordre, avec ce qu'elles ont mesuré. Une session n'a pas à lire ce fichier : ce qu'elle doit savoir est dans `mac/CLAUDE.md` et dans le `LISEZMOI.md` de son dossier.

## S00 · Le socle et les contrats : Fable 5.2, `high` (22 décembre 2026)

- **Les contrats** (`mac/contrats/`) : le registre (495 réglages dans 52 modules, les 25 effets compris), les adresses (tranche, rang, identifiant), le protocole (36 messages), les vecteurs (177 valeurs, 41 trames, relus et réécrits à l'identique par le générateur, le C++ et le TypeScript), `generer.py` et ses 31 essais, `PROJET.md`. Ce qui est figé (`figes/`) ne peut plus changer de sens : le générateur le refuse.
- **Le moteur** : `atelier-moteur` ouvre sa prise, vérifie le secret, répond au bonjour, répond `ignore` à ce qu'il ne connaît pas, s'arrête quand son entrée standard se ferme. 16 essais, passés tels quels, puis avec AddressSanitizer et UBSan, puis avec RealtimeSanitizer.
- **L'app** : une fenêtre aux teintes des maquettes, qui lance le moteur et affiche sa version. 244 essais unitaires, 3 de l'app entière (fenêtre cachée, sans carte son), dont « l'app tuée net ne laisse aucun moteur ».
- **Les neuf photos de référence** (`mac/maquettes/`, 1,7 Mo), prises par la fenêtre cachée d'Electron, et `comparer.ts`.
- `make -C mac essais` : 0 échec, sans avertissement, en 25 secondes.
- Vérifié par le pilote : le périmètre (rien hors de `mac/` et du workflow), les essais sur l'arbre fusionné, les photos et la capture de la fenêtre.

Ce qui s'écarte de la fiche :
- ESLint lit le code avec TypeScript 6 (`typescript-6`) : typescript-eslint ne lit pas encore TypeScript 7, que le reste utilise.
- Deux licences d'outils hors de la liste, sans que rien d'eux soit embarqué : lightningcss (MPL-2.0, par vite) et minimatch (BlueOak-1.0.0, par eslint). Acceptées pour des outils.
- La prise du moteur est dans le dossier temporaire de l'utilisateur : un chemin de prise Unix ne dépasse pas 103 octets.

Pas vérifié : la fenêtre visible à l'œil (seulement sa capture, fenêtre cachée).

## Vague 1 (22 décembre 2026)

Quatre sessions en parallèle, fusionnées sans conflit. Sur l'arbre fusionné : `make -C mac essais` à 0 échec en 100 secondes (31 essais des contrats, 58 du moteur passés trois fois, 484 essais unitaires et 39 de l'app entière).

### S01 · Le moteur : la console DS, la sortie, le rendu : Opus 5.6, `xhigh`

- La console DS : `source/coeur` compilé tel quel ; elle charge, lit depuis une mesure, joue au clavier, coupe ou isole une piste. Une seule par processus.
- La sortie Core Audio, et une sortie muette pour `--sans-son`. `--rendre`, `--importer`, `--demo` (la démo en `.sds`). L'export passe par un autre processus et donne le fichier de `--rendre`, octet pour octet.
- Mesuré : le rendu de la démo est celui du cœur seul, chaque échantillon, sur 56 s ; les images du rééchantillonneur à −130 dB (visée : −120) ; ondulation de 0,000003 dB jusqu'à 15 kHz (visée : 0,01) ; aucun décalage ; import des versions 1 à 7, et 6 000 fichiers abîmés sans planter ; 2,5 % d'un cœur à 48 kHz.
- Au-dessus de 15 kHz le son descend (−6 dB à 15,7 kHz) : c'est le prix de l'absence d'images, et la DS ne monte pas plus haut.
- Pas vérifié : la vraie carte son (l'écoute, le branchement à chaud, le changement de fréquence), jamais ouverte par une session. À écouter : `make -C mac ecoute` écrit `demo-ds.wav` et ses cinq pistes.

### S02 · L'app : la coque : Opus 5.6, `high`

- Le moteur relancé cinq fois s'il tombe, tué et relancé s'il se tait dix secondes ; les fichiers (ouvrir, enregistrer, récents, export) ; la carte lue seulement, et le moteur ne relit qu'une copie du `.sds` ; le pont, où chaque message est vérifié d'après `messages.json` ; le magasin ; un faux moteur et un faux pont pour les essais ; le menu d'Electron remplacé.
- Mesuré : 197 420 valeurs en 3 s partent en 165 lots, 58 au plus par seconde ; fermée, arrêtée ou tuée net, l'app ne laisse aucun processus ; aucune prise réseau ouverte ; 41 imports pendant qu'on efface la carte, 41 réponses, aucun plantage.
- Pas vérifié : une vraie carte R4 arrachée, la fenêtre visible, les boîtes de dialogue de macOS, le menu.

### S03 · L'interface : les composants : Opus 5.6, `high`

- 41 composants Svelte (`composants/index.ts`, mode d'emploi dans `composants/LISEZMOI.md`), la galerie (`npm run galerie`, `--ouvrir` pour l'essayer), les gestes de la cellule essayés avec de vrais événements.
- Mesuré, en pixels différents de la maquette : la planche de style de 0,00 à 0,27 % ; les sept modules de l'écran Son de 0,00 à 0,15 % ; les curseurs du mixage 0,05 à 0,08 % ; ses spectres 0,75 et 1,15 %. 30 dessins animés : 1 800 images comptées, aucune sautée.
- Là où la maquette et le registre divergent, le registre gagne (la jauge d'un unisson de 5 voix, « 0 dt », huit formes de LFO).
- Pas vérifié : le toucher réel, VoiceOver, la charge de la carte graphique.

### S04 · Le modèle : le projet : Opus 5.6, `high`

- Le projet `.atelier` version 1, sa validation, ses opérations (`regler`, `verrouiller`, `poser_pas`, `poser_effet`, `deplacer_effet`, `poser_fil`, `dessiner`, `poser_son`, insérer, retirer et déplacer un accord ou une scène, `nommer`, `ensemble`, `remettre`), l'historique, `compiler`, l'import.
- Mesuré : mille opérations au hasard sur trois projets puis tout annuler rendent le projet de départ, octet pour octet ; après mille étapes un faux moteur est dans le même état qu'après un rechargement ; environ 5 000 fichiers abîmés refusés sans planter.
- Ajouté au registre : `fut_jeu.muet` (496 réglages).
- Elle a trouvé un défaut du générateur, hors de sa fiche : voir ci-dessous.

### Le pilote, à la fusion

- **Un défaut de `generer.py`, corrigé** : l'écrivain TypeScript du protocole écrivait dans son ancien tampon dès qu'une trame dépassait 256 octets, donc un projet entier ne pouvait pas partir au moteur. Il prend maintenant sa place avant d'écrire ; un essai code un lot de mille réglages et un `.sds` de 5 000 octets. Le contournement de S04 est retiré.
- Les deux contrats écrits en parallèle s'accordent : le lecteur de S04 lit le vrai vidage de la démo écrit par S01.
- Regardé à l'image : la planche et l'écran Son de la galerie, contre leurs maquettes.
