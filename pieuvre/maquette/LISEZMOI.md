# TakoTakt DS avec les dessins de la pieuvre : la maquette

Demandée le 27 décembre 2026. Ses mots, dans l'ordre :

1. « Pour la ds je veux adapter l'ux actuelle qui est très bien pour y mettre les visuels de la pieuvre, là ça change trop » (devant une DS réinventée, `build/ds-essai/` de l'autre worktree).
2. « Améliore l'ui de l'app aussi / Attention je veux vraiment que ce soit homogène ».
3. « Tu peux faire des abréviations quand elles sont évidentes sur les mots ».
4. Devant cinq pages tout en blanc : « tu peux quand même mettre de la couleur en discret », « pas forcément les teintes du jeu, choisis les couleurs les plus design et agréables ».
5. Devant les mêmes avec la couleur : « Oui, continue ».
6. Devant toutes les pages, à ma question « L'écran du haut : je garde un dessin partout, ou je remets les tableaux là où ils manquent ? » : « Garde les dessins et crée-en des nouveaux pour toutes les situations en prenant en compte la charte ».
7. Devant l'ensemble : « Y'a beaucoup d'éléments encadrés qui n'ont pas lieu d'être ».
8. « Enlève la barre du dessus sur les boutons play, scenes etc. ; sur les côtés et en bas de l'écran du haut j'ai l'impression que c'est très proche du bord ».
9. Devant des marges de 16 pixels : « Trop de marge du coup, mets-en autant que sur l'écran du bas ».

10. Devant les marges de l'écran du bas : « Parfait », et la demande d'en faire une vraie ROM (`../PLAN.md`).

**Où on en est** : la maquette est acceptée. Elle fait foi pour la ROM : chaque état est dans `reference/`, ses deux écrans aux vrais pixels (`node reference.mjs` les refait, `--verifier` les compare). La page qu'on touche : l'artefact privé « TakoTakt DS · maquette », https://claude.ai/artifact/AFUNP57q5UVgFgcSSFGDky . Depuis P02, toutes les pages du jeu y sont, la nouvelle page Son comprise.

## Les règles (les mêmes sur toutes les pages)

- **L'UX ne bouge pas** : mêmes pages, mêmes places, mêmes cibles (la géométrie est celle de l'interface d'avant), mêmes onglets, mêmes gestes, mêmes touches.
- **Un seul crayon** : tout passe par la toile en trait fin des dessins (`dessins/toile-hd.js`), sur du noir, 5 bits par couleur comme la DS. Un trait d'interface a l'épaisseur d'un trait de dessin.
- **Les mêmes lettres** : celles des dessins (`dessins/lettres.js`), en anglais et en capitales. Trois tailles : les libellés (7 pixels et demi), les noms (10), les valeurs en trait fin (18) ; une quatrième, fine (9), là où il faut un dièse ou un « m » dans une petite case (la note d'un pas, un degré). On abrège quand c'est évident (VEL, CHORD, MELO, MA7).
- **L'écran du haut** : une ligne d'état, UN dessin (248 × 124, tel quel, à peine réduit), une bande, le pied. Ses marges sont celles de l'écran du bas : 4 pixels pour les traits (`essai.mjs` vérifie que rien ne s'y allume), 6 pour les mots, le pied à la hauteur des noms d'onglets. Le dessin est celui de ce qu'on règle en bas : il suit la croix. Quand elle est sur un réglage, sa part du dessin passe en blanc et le reste s'éteint (la « molette tournée » de la charte).
- **Les deux écrans disent la même valeur** : ce que le dessin écrit est ce que la case écrit (3.2K, pas 66).
- **Un réglage que le son n'entend pas** : sa valeur et sa jauge en gris. Un seul choix possible : pas de jauge. **Un mot au pied de l'écran du haut** prend la place du reste ; en ambre s'il attend une réponse.
- **Un dessin qui passe** (un « moment ») : après un geste qui fait quelque chose (effacer, couper, garder, enregistrer, envoyer), son dessin prend l'écran du haut une seconde ou deux, puis celui de la page revient. Ce sont ses dessins de moments, tels quels.
- **Blanc** : ce qui est choisi, ce qui joue ; **gris** : le reste. **Un cadre** : la croix est ici, et rien d'autre ; un seul par écran au plus, aucun en haut (`essai.mjs` les compte). Un bouton est son mot ou son icône ; ce qui mène ailleurs porte un chevron. **Un trait dessous** : celui qu'on a choisi parmi ses voisins (une piste, un fût, une page, une scène ; pas les onglets du bas : celui où l'on est est en blanc, sans trait) ou ce qui est allumé (un pas, un pad qui sonne, un geste tenu) ; à peine visible quand c'est éteint ; **ambre et en tirets** : ce qui attend la mesure. **Barré** : ce qui est coupé.
- **La couleur, en discret** : elle ne remplit rien, elle teinte un trait fin. Elle dit QUI : une teinte par piste (CHORDS rose, BASS bleu, ARP menthe, MELODY lilas, DRUMS aqua), sur le souligné de la piste, ses pas allumés, ses jauges, le trait sous son pad quand il sonne, ses voix. L'ambre, la seule chaude, dit ce qui ATTEND la mesure. Rien d'autre n'est en couleur : les dessins, les valeurs, la croix restent blancs. Les teintes ne sont pas celles du jeu : cinq douces de même clarté et de même force (OKLCH 0,80 / 0,13, une tous les 50° du rose à la menthe), dans `outils.js`.
- **La pieuvre avec parcimonie** : à l'accueil ; dans les moments (ils sont à elle) ; au piano de l'onglet ♪, en chef d'orchestre devant les cinq pistes, au carillon de la tonalité, sous le casque, en nœud pour la charge ; ailleurs, cachée dans un dessin à l'arrêt (les `cachette` : une cabine de la roue, une constellation, au pied du poteau, en dernier caneton), jamais plus d'une fois par écran.

## Quel dessin pour quelle situation

« Neuf » : dessiné pour la DS, de moi, selon sa charte (`dessins/REGLES.md` ; le vérificateur `dessins/rendre.mjs` n'a « rien à redire » sur aucun). « Adapté » : un de ses dessins, quelques lignes changées par `adapter.mjs` ou recomposé. Le reste : ses dessins tels quels.

| Situation | Dessin | |
|---|---|---|
| Accueil | `pieuvre` | |
| Compo › Pas : Accords | `tulipes` : une tulipe par coup, sa hauteur est sa force, sa durée court sur le sol, en bouton si elle a peu de chance | **neuf** |
| Compo › Pas : Basse, Mélodie | `oiseaux` | |
| Compo › Pas : Arpège | `grenouille` | |
| Compo › Pas : Batterie | `vague` | adapté : trois fûts |
| Compo › Pas : le segment PISTE (longueur, octave) | `escargot` | |
| Compo › Accords | `flute` | |
| Compo › Accords : la tonalité | `annonce-carillon` | |
| Compo › Accords : les scènes et leurs accords | `flute` | le panneau seul change, à la place des cinq réglages |
| Compo › Accords : la croix sur un degré | `poteau` : un poteau indicateur, une flèche par accord qui vient souvent ensuite ; en blanc, celui qui est déjà écrit après | **neuf** |
| Compo › Son : OSC | `balance` ; GLIDE et MODE : `patineur` | **neuf** ; adapté : sans VELO ni BEND |
| Compo › Son : FILTER | `iris` | adapté : les valeurs comme en bas, sans son cartouche |
| Compo › Son : ENV (AMP, FILTER, PITCH) | `montagnes` : celle qu'on règle, sa tenue et sa courbe ; les autres derrière en pointillé | adapté |
| Compo › Son : LFO 1, LFO 2 | `bateau` : ses huit formes, l'autre LFO derrière en pointillé | adapté |
| Compo › Son : MORE, TONE | `balance` ; LO-FI : `colline` ; SUB : `spirographe` ; CLIP : `ampoule` ; BURST : `iris` | adaptés |
| Compo › Son : MORE, VOICE | `spirographe` ; STEREO, VOLUME, PAN, ECHO : `phare` | adapté |
| Compo › Son : un son du Lab | `ciseaux` : son onde, sa boucle entre les deux paires ; introuvable : `annonce-loupe` | adapté |
| Compo › Son : la carte vide ou absente | `cactus` | adapté : ses mots |
| Compo › Son : un fût en sample | `ciseaux` | adapté |
| Écrire un nom ; une clé ; une recherche | `plume` ; `coquillages` ; `ciel` | ses minuscules servent aussi au clavier |
| Live › Tenir, un son qui se lit à une place | `kaleidoscope`, tant que le stylet y est | adapté : sans WARP ni AMOUNT |
| Compo › Son : ♪ | `joue-piano` | |
| Compo › Son : la vue des sons | `ciel` | adapté : sans VARY ni DB, la famille sans son cadre |
| Compo › Son : la batterie | `goutte` | DRIVE et NOISE dits DECAY et LEVEL |
| Compo › Réglages › Lecture | `metronome` ; l'horloge : `coucou` ; l'écho : `ricochets` ; le casque : `annonce-casque` ; le processeur : `pieuvre-noeud` | l'écho sans DRIFT |
| Compo › Réglages › Pistes | `vue-chef` | |
| Compo › Réglages › MIDI | `ficelle` (personne, le Wi-Fi, la session) | |
| Compo › Réglages › MIDI › Réseaux | `coquillages` : un coquillage par réseau, sa taille est le signal, ouvert ou fermé ; la mer monte tant qu'on cherche | **neuf** |
| Compo › Réglages › Projet | `disques` | adapté : la tonalité sans son cadre |
| Compo › Réglages › Écran | `crayons` : un crayon par teinte, celui de l'accent trace le trait | **neuf** |
| Compo › Réglages › Groupe | `canetons` : celui qui mène devant, les autres à la file, le nôtre en blanc ; en miroir, son reflet | **neuf** |
| Live › Jouer, Scènes, Mixage | `roue` | adapté : la scène tourne en boucle, la suivante sans son cadre |
| Live › Tenir | `tenus` : son ruban, pour les quatre gestes de la DS (le filtre le pince, la coupure le rompt, le roulement l'enroule, l'écho le noue) | adapté : recomposé de `ruban` et `ruban2` |
| Moment : une scène part | `carton-intro`, `-verse`, `-drop`, `-break`, `-outro` | |
| Moment : enregistré, ouvrir, copier, envoyer au Mac | `annonce-coffre`, `pieuvre-attend`, `annonce-copie`, `bouteille` | |
| Moment : effacer, une page de plus, couper une piste (à l'arrêt) | `annonce-balai`, `annonce-etire`, `pieuvre-chut` | |
| Moment : apprendre les accords, un accord de plus | `pieuvre-enregistre`, `annonce-copie` | |
| Moment : garder, revenir à la scène, taper le tempo, renommer | `bocal`, `yoyo`, `pieuvre-tape`, `plume` | |
| Moment : ça n'a pas marché (pas de Wi-Fi, il faut une clé) | `annonce-oups` | |

Ce qui a un dessin chez lui et que la maquette ne déclenche pas encore : la surcharge (`volcan`), un sample introuvable (`annonce-loupe`), le solo (`pieuvre-seule`), un projet reçu (`pigeon`), un morceau neuf (`annonce-oeuf`), la veille (`veille-…`), le passage d'un mode à l'autre (`passe-…`). Écartés parce qu'ils diraient des choses que la DS n'a pas : `nid` (REPEAT, TIMING, GLIDE), `gue` (ses noms de scènes sont fixes), `bougies` et `bras-mixage` (des décibels, la DS compte de 0 à 127), `verres` (huit fûts, huit kits).

## Ce que l'écran du haut ne dit toujours pas

- **Réglages › MIDI** : les compteurs MIDI et la charge du processeur poste par poste (le nœud dit la charge en un nombre).
- **Accords** : les intervalles en chiffres (la flûte les montre en tuyaux).
- **Pas** : la piste entière d'un coup d'œil quand elle a plusieurs pages (l'escargot la montre dans le segment PISTE).
- **Live** : « JOUENT » et « MODIFIÉE » restent sur l'écran du bas (les pads, le bouton REVERT).
- **Deux libellés qui ne sont pas à l'aplomb** : l'escargot écrit OCTAVE en quatrième place, le panneau en seconde ; les oiseaux écrivent STEP, NOTE, LENGTH, VELOCITY quand le panneau dit NOTE, VEL, LENGTH, CHANCE. Ce sont ses dessins, laissés tels quels.

## Les fichiers

- `dessins/` : ceux de ses 181 écrans dont la maquette se sert, copiés du Pupitre (`ecrans-trait/`, ne rien y changer), avec leur charte (`REGLES.md`) et leur vérificateur (`rendre.mjs`). `dessins-ds/` : ceux qu'`adapter.mjs` refait pour la DS, en changeant quelques lignes sans les récrire. `dessins-neufs/` : les sept que j'ai écrits (six objets neufs, et `tenus`, son ruban recomposé), au même format que les siens (`FICHE`, `dessiner`, `cachette`) : ils se rendent aussi en points, comme sur le Pupitre.
- `neuf.mjs` : `node neuf.mjs <sortie.png> <nom> [agrandissement] [--cachette]` : un dessin neuf dans tous ses états, en trait fin et en points. `planche-neufs.mjs` refait `images/_neufs.png`. Le vérificateur de sa charte : depuis un dossier qui a `images/` et `dessins-neufs/`, `node <ici>/dessins/rendre.mjs ../dessins-neufs/<nom>` ; il doit finir par « rien à redire ».
- `ecran.js` : un écran de DS (256 × 192, rouge, vert, bleu) ; une `Vue` est la toile des dessins posée dessus, à `z` pixels par point, avec la teinte du crayon.
- `outils.js` : les teintes, le trait, les cadres, les mots, les pictos, `dessin()` (un dessin tel quel, sa cachette).
- `morceau.js` : la démo du jeu (`projet_defaut`), ses mots en anglais, l'état de la maquette.
- `pages.js` : `rendre(S)` dessine les deux écrans d'un état et rend ses cibles ; `A`, ce que font les touches et le stylet ; `avancer`, le temps qui passe.
- `index.html`, `style.css`, `maquette.js` : la page qu'on touche. Le stylet à la souris ou au doigt ; au clavier : les flèches, A B X Y L R, Entrée (START), Maj (SELECT). Sans le son.
- `planche.mjs` : `node planche.mjs [page…] [--toutes]` refait `images/<page>.png` (aujourd'hui | avec les dessins, deux fois agrandi sans lissage) et `images/_toutes.png`.
- `bas.mjs` : `node bas.mjs <sortie.png> <agrandissement> <colonnes> <page…>` : les écrans du bas seuls, en grille (`images/_bas.png`).
- `voir.mjs` : `node voir.mjs <sortie.png> 3 <page…>` : des pages de près.
- `essai.mjs` : `node essai.mjs [gestes] [graine]` : chaque page se dessine, aucune cible de Compo sous 24 × 22 (le piano : des touches de 16, comme dans le jeu), aucune cible sur une autre, et des milliers de gestes au hasard ne cassent rien. 0 échec exigé.
- `publier.mjs` : la liste des fichiers que la page charge (`--json` pour l'outil des artefacts). Republier : les mêmes fichiers, avec `slug` 4ae786f9-0705-4621-9f3a-f44cade7ce3e et la dernière version.
- `banc-trait/` : la ROM d'essai qui mesure le trait sur la puce de la DS.

Les captures « avant » venaient de l'interface d'avant, retirée le 1er janvier 2027 : sans elles, la planche ne montre que la maquette.
Voir la page sans l'artefact : `python3 -m http.server 8139 --bind 127.0.0.1` dans ce dossier, puis http://127.0.0.1:8139/ (à fermer ensuite).

## Ce que la maquette ne fait pas

Le son. Les rendus en WAV, que la DS n'a pas. L'édition fine : on allume un pas, on glisse un réglage, on coupe une piste, on lance une scène ; pas plus. Le Wi-Fi, la session du Mac et le groupe sont joués : trois réseaux inventés, deux autres joueurs qui arrivent au bout d'une recherche. Les messages du pied de l'écran du haut.

## Pas vérifié

Les dessins neufs : son avis (ils suivent sa charte et passent son vérificateur, mais c'est lui qui juge s'ils sont de la même main). Ce que ce trait fin coûterait au processeur de la vraie DS (le dessin d'aujourd'hui est fait de rectangles et d'une police en images ; un trait lissé se calcule, ou se garde en images toutes faites). La lisibilité et les teintes sur l'écran d'une vraie DS : les images sont aux vrais pixels, mais vues sur un Mac. La page sur son iPhone et son iPad (essayée à la taille d'un téléphone dans le navigateur de l'app, pas sur l'appareil).
