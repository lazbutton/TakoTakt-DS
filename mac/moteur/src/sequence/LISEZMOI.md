# sequence : le séquenceur Atelier

Il joue un morceau dans le fil du son et rend des événements datés à l'échantillon (`noyau/evenement.h`). Pour un projet de la DS, il joue ce que joue `source/coeur/sequenceur.c`. Il ne connaît ni les voix, ni le protocole, ni l'interface.

- `morceau.*` : `Morceau`, ce qui se joue. Les noms et les unités du registre (`contrats/reglages/morceau.json`, `pas.json`). `regler(tranche, rang, id, valeur)` et `verrouiller(…)` prennent les champs des messages `reglage` et `verrou`, et rendent faux pour ce qui n'est pas au séquenceur. Taille fixe (~160 Ko) : il se construit hors du fil du son, jamais sur la pile.
- `sequenceur.*` : `Sequenceur`. `charger`, `lire`, `arreter`, `lancer_scene`, `regler`…, puis `avancer(n, file)` à chaque bloc et `place()` pour la position. Tout est `[[clang::nonblocking]]`, et s'appelle du fil du son seulement, entre deux blocs.
- `commandes.*` : `Commandes`, ce qu'un autre fil lui demande. Sans attente ; un envoi se prend en entier ou pas du tout ; un morceau entier passe par la même file (`charger`), et celui d'avant revient par `rendu()`, à libérer hors du fil du son.
- `depuis_ds.*` : le morceau d'un `projet_t`, par les mêmes réglages que l'import de l'app (`contrats/PROJET.md`).

## Ce qu'il joue

- **Le temps** se compte en impulsions, 24 par noire. Un instant se calcule depuis le dernier changement de tempo : rien ne dérive, et la taille des blocs ne change rien.
- **Le swing** : le pas impair tombe à « swing » % de sa paire. Celui du morceau vaut pour les doubles croches de toutes les pistes (une piste à la croche reste droite, les triples suivent) ; celui d'un motif, au-dessus de 50 %, le remplace pour les paires de ses propres pas. Les triolets restent droits.
- **La durée** : la fin tombe sur l'impulsion la plus proche du pas, plus sa durée, comme sur la DS. Le décalage déplace la note entière.
- **Le roulement** partage le pas en frappes égales ; la dernière tient jusqu'à la fin de la note. **L'élan** : à +20 %, chaque frappe vaut 20 % de moins que la suivante, et la dernière est entière ; à −20 %, la première est entière et on descend.
- **Humain** à 100 % : ±20 ms et ±30 de vélocité, au plus.
- **Suit : Non** : la note du pas tient lieu d'accord. Un arpège monte alors ses octaves.
- **Un pas qui glisse** : la note d'avant tient jusqu'à lui et finit juste après son départ, au même échantillon. L'instrument en Mono ou en Legato y voit deux notes liées. La même note se prolonge, sans nouveau départ.
- **Un verrou** se dit juste avant la note, et tient jusqu'au prochain pas de la piste qui fait quelque chose (une note, ou d'autres verrous) : la fin d'un son garde son réglage. Un pas sans note peut verrouiller. Un fût garde ainsi les verrous de son propre son ; ce que tous les fûts partagent (les effets, la tranche), il ne le garde que le temps de son pas. Une chance qui ne sort pas, une piste coupée : pas de verrou.
- **Le hasard** ne dépend que de la graine (`semer`), de la voie et du pas : couper une piste ou partir d'ailleurs ne change pas les tirages des autres.
- **Les coupures** (`tranche.muet`, `fut_jeu.muet`) et la scène partagent un même état, comme sur la DS : une scène qui part les remplace, une coupure posée ensuite change la scène. L'écoute seule l'emporte sur les deux. Une piste coupée ne lance plus rien ; ce qui sonne finit.
- **À l'arrêt** : chaque note finit, chaque verrou est rendu, puis `Arret`. `Scene` se dit au départ de la lecture, et chaque fois qu'une scène commence.
- **Un pas qui part en avance** (décalage négatif) se décide à cet instant. Tout le reste se décide à sa place : un pas changé juste avant s'entend.

## La DS, à l'identique

`essais/sequence/equivalence.cpp` : la démo et 200 projets au hasard, sur 16 mesures, scènes, coupures et écoute seule comprises. La référence est le cœur lui-même, lu par ses messages MIDI (datés à la trame ; son synthé prend les notes au début du bloc de 32). L'écart reste sous deux trames. Pour les chances : 1 000 mesures.

Deux défauts de la DS s'y voient, tous deux dans des accords égrenés :

- **Repris** (`RESTE_DS`) : quand l'égrenage retarde une note plus que ne dure son pas, sa durée devient négative dans un entier sans signe (`evt_ajouter`). La note tient jusqu'à ce qu'elle soit rejouée, ou jusqu'à l'arrêt. C'est ce qu'on entend sur la console.
- **Pas repris** : `evts_traiter` parcourt son tableau pendant qu'une note relancée en retire une ligne ; une note due peut passer derrière lui, et part une impulsion trop tard. Cela dépend de l'ordre du tableau, pas de la musique. L'essai compte ces cas (793 sur 505 442) et n'en laisse passer aucun autre. Contre une copie de la DS corrigée sur ce point : aucun écart, sur 5 000 projets.

## Les limites

`Morceau::VERROUS` (8 192 par morceau), `Sequenceur::ACTIFS_MAX` (512 verrous tenus à la fois), `ATTENTE_MAX` (1 024 notes à venir). Au-delà, `verrouiller` rend faux, ou `oublies()` compte. Une file d'événements pleine ne perd rien : la suite part au bloc suivant, et `retenus()` le compte. L'horloge externe est à S40.
