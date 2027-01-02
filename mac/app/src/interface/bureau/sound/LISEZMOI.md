# sound : finir le son d'un bras (S620, S621)

Le lieu SOUND (`../lieux/sound/lieu.ts` ne fait que ranger les zones), et tout le son à la place des notes de COMPOSE (`../compose/son/`, son `LISEZMOI.md`) : les mêmes pièces, rangées deux fois. De la ligne du bras, un fil se déroule en chaîne : ses étapes, puis ses effets ; celle qu'on choisit vient en grand, ses réglages à droite.

| Fichier          | Quoi                                                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `etapes.ts`      | sans écran : les étapes d'un bras, leurs pages, les réglages de chacune (un `Groupe` de `../panneaux/reglage/`)                   |
| `effets.ts`      | sans écran : les vingt-six par famille ; `inserer`, `remplacer`, `oter`, `basculer` ; tous les réglages d'un effet                |
| `etat.svelte.ts` | `son` : la tranche, l'étape, la page, ce qu'on choisit ; poser, ranger, ôter                                                      |
| `place.ts`       | où va chaque chose, et le fil ; dans SOUND (`placeDeSound`), à la place des notes (`placeSurPlace`) : chacune ne lit que sa boîte |
| `chaine.ts`      | les vignettes sur le fil, leur état, le niveau entre elles                                                                        |
| `choix.ts`       | choisir un effet : une rangée par famille, un nom qu'on tape                                                                      |
| `cote.ts`        | à droite : le nom du son, les pages (les fûts d'un kit), les réglages, TURN OFF, SWAP, REMOVE                                     |
| `enLigne.ts`     | dans COMPO, sous les réglages du bras : ALL SETTINGS, et une ligne par effet                                                      |
| `greffons.ts`    | **le contrat des plugins** (S622) : ce qu'ils ajoutent au choix d'un effet, à la chaîne, au panneau                               |

Ce qui fait bouger, et comparer (S621) :

| Fichier                   | Quoi                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------ |
| `liens.ts`                | sans écran : relier une source à un réglage, doser, délier ; ce que mène un LFO ; où un réglage en est |
| `bouge.ts`                | MOVED BY, la liste d'un LFO, MOVE A SETTING, le point sur une jauge                                    |
| `peindre.ts`, `ruban.ts`  | STEP BY STEP : ce qu'un pas a à lui, et l'écran                                                        |
| `courbe.ts`, `spectre.ts` | un spectre et la réponse des filtres, sans écran ; ce qui va où dans la bande du bas                   |
| `voir/`                   | l'onde, le filtre qu'on tire, l'enveloppe, les LFO, qui bouge quoi : son `LISEZMOI.md`                 |
| `comparer.ts`             | HOLD TO COMPARE, ACCEPT                                                                                |

- **Une étape est un nom** : `osc`, `filtre`, `env`, `lfo` ; `kit`, `fut` ; `boucle` ; `synthe` ; `fx3`, l'effet de l'emplacement 3. La chaîne du modèle a des trous, l'écran n'en montre pas : `pris(p, tranche)` donne les emplacements dans l'ordre. Une étape qui n'existe plus retombe sur celle d'avant.
- **Une étape dit son état** (S825) : un grain sur le fil, ou un rond vide quand elle est éteinte ; sous son nom, ses deux valeurs (`direLEtape`, `../compose/son/dire.ts`). Entre elle et la suivante, le niveau de ce qui en sort, buté contre un trait quand il est plein (`niveauApres`, `../compose/son/niveau.ts`).
- **Une zone par étape** : sa vignette figée et ses mots ne se refont que si ce qu'elle porte change (`son.portes`) ; par-dessus, à chaque image, le fil, les niveaux, et dans SOUND la vignette de l'étape choisie.
- **Tout le son est-il à l'écran ?** `son.visible`, jamais `bureau.lieu === 'sound'`. L'ouvrir : `son.ouvrir()`, puis `son.aller(étape)`.
- **Il y a toujours un réglage choisi** (`phareDe`) : c'est lui que le grand dessin montre, et que MOVED BY et le ruban prennent.
- **Un effet a tous ses réglages** : les quatre de son dessin, puis les autres dans l'ordre du registre. Un réglage ajouté au registre s'y montre seul. Une vitesse calée se tourne par divisions, à sa place ; l'égaliseur a trois pages.
- **Un double clic** rend le réglage tel que le son l'avait quand on l'a pris (`avant`, `../../etabli/sections/sound/garde.svelte.ts`) ; celui d'un effet venu depuis, sa valeur du registre.
- **Ranger** passe par `deplacer_effet` : ce qui visait l'effet (un LFO, un pas) le suit. Le moteur efface le bras 5 ms, à l'entrée de chaque effet : −105 dB au-dessus de 3,5 kHz sous une note tenue. Tiré de plusieurs places d'un coup, rien ne se perd (`moteur/src/effets/LISEZMOI.md`).
- **Ce que l'iPhone laisse de côté** (`LAISSES`, `../../bras/sound/groupes.ts`) l'est ici aussi, sauf les enveloppes : le grain du bruit et du sub, la phase d'un oscillateur, l'ordre des filtres ne se règlent que dans l'ancienne fenêtre.
- **MOVED BY** pose un vrai fil : LFO 1 à 4, ENV (la troisième enveloppe, celle de la page MOD), KICK (le suiveur, qui creuse d'office), VEL. Un clic relie à 25 %, ou à 1 % vers une hauteur ; un second ôte. Un kit n'a que KICK et VEL. Un son dont le suiveur écoute autre chose que le kick ne propose pas KICK.
- **MOVE A SETTING** (`son.lier`) : on se promène dans la chaîne, et les réglages qu'on peut mener ont leur jauge en pointillé. Rien ne s'y règle pendant ce temps. Échap, CANCEL ou un réglage cliqué ramènent au LFO.
- **Le point sur une jauge** suit les LFO et le kick. Ce que valent l'enveloppe et la force d'une note, le moteur ne le dit pas : pas de point.
- **Le ruban** nomme le fût, ou KIT quand le réglage est à tout le kit (`deQui`). Il passe par `ecriture.ecrire` de COMPO : la phrase qu'on entend, et une idée qui attend se retouche. Un réglage qui ne va pas aux pas laisse la place à la force. Le bouton droit rend une note au son.
- **HIT a cinq pages** : MAIN (les huit, LEVEL, PAN, LOOPS, LATE, CHOKE), puis BODY, SNAP, NOISE, COLOR, avec tous leurs réglages, ceux du téléphone d'abord (`../../bras/sound/couches.ts`). NOISE en a quatorze : ses rangs en tiennent cinq à partir du deuxième (`Groupe.cinq`), et aucune page ne passe trois rangs. Un double clic rend ce que le son avait quand on l'a pris. TUNE TO KEY est au bout du dernier rang de BODY.
- **Un fût qui joue un fichier** a une page de plus, FILE : START, END, WAY et GAIN, son niveau (`casesDesCoupes` de `../../bras/sound/sample.ts`, la loi de l'iPhone).
- **Un bras qui joue un fichier** a une page de plus après BODY, GRAINS (S751) : comment il se lit, et ses grains ; ce sont les deux dernières pages de SAMPLE de l'iPhone. OSC 1 garde les deux premières.
- **MAKE** (S752, `faire.svelte.ts`), sous les réglages d'OSC 1 d'un bras qui joue un fichier : PLUCK, TALK, PAD ou TAPE, les calculs de TakoTakt Lab avec leurs réglages de départ. Le fichier du bras devient celui qu'ils font, avec les réglages que le Lab lui donne ; les effets, le mixage et les pas restent ; un seul « défaire » rend le fichier d'avant. Offert d'un seul son : ni des tranches (CHOP, KEYS), ni une table d'ondes. Le calcul prend une seconde ou deux, et le résultat est jeté si le bras a changé de fichier pendant ce temps.
- **Un fût de la DS joué tel quel** ignore ses molettes : le premier trait, le premier lien le passe en couches (`son.preparer`), du même « défaire ».
- **PLAY A MACHINE**, sous OSC 1 ou sous KIT, fait partir les notes du bras par le MIDI : l'étape MACHINE prend la place de ses voix, avec ses sorties (les numéros de CLOCK AND KEYS), ses huit molettes et son canal, puis le contrôle qu'envoie chacune. Ses effets restent, pour ce qui reviendrait d'elle. PLAY HERE rend ses voix. Les lois sont à `../../bras/sound/machine.ts`.
- **Comparer** n'écrit rien : le son d'avant s'essaie, le bras baissé 30 ms avant (`atelier.enSourdine`). L'« avant » est le son tel qu'on l'a pris ou accepté ; il ne se garde pas avec le morceau. Un bras qui change de type (un kit, un instrument, une boucle) l'oublie, une annulation comprise (`garde.svelte.ts` de l'établi).
- **Le spectre** se demande par `regards` (`effets: tranche`), le temps que SOUND est là. Avant le fader ; rien d'un bras du côté DS.
- **Une image** (`mac/build/bureau-sound-image-*.txt`) : 1,4 ms en lecture, 3,2 en réglant, à 2560 × 1440 comme au plus petit.

## Un bras branché à l'entrée

Ses étapes : `entree`, `filtre`, `env` (sans VOLUME), `lfo`, puis ses effets. On le branche par USE THE INPUT, sous OSC, ou dans la feuille des types ; REMOVE rend ses voix. Sous GAIN et SIDE : ce qu'il entend, le nom de l'entrée et son retard, le niveau qui arrive, TURN ON quand elle est fermée (`../../etat/LISEZMOI.md`, « Un bras branché à l'entrée »). S'il joue aussi une machine, l'étape MACHINE vient d'abord, avec USE THE INPUT tant qu'il n'est pas branché ; ses notes partent alors en avance, et la ligne de l'entrée dit quand l'avance n'est pas encore prise.

## L'écho, la réverbe et ALL

MIX y mène (le nom d'un effet, ou ADD AN EFFECT) : `son.ouvrirLeBus(5)`, qui l'ouvre dans COMPOSE, à la place des notes (S825). On y voit alors leur chaîne à eux, comme celle d'un bras, et `son.tranche` dit laquelle ; BACK TO MIX ou Échap ramènent à MIX, sur la même tranche. Aller ailleurs, ou cliquer un bras, le même compris (`bureau.fois`), rend la place à son son.

- **Leur première étape** (`bus`) a ce que la tranche a d'elle-même : VOLUME, PAN, WIDTH ; pour ALL, CEILING.
- **Ce que MIX pose dans ALL** (l'égaliseur, GLUE, PUSH) s'y voit aussi : ce sont de vrais effets.
- **Ce qui est à un bras n'y est pas** : la colonne, MOVED BY, STEP BY STEP, COMPARE, le clavier. Aucun fil ni aucun pas ne les mène.
- **La couleur** se demande par `son.teinte`, jamais par la place du bras : ils n'en ont pas (null).

## Un fichier coupé

Quand le bras joue un fichier passé par CHOP, la page OSC 1 montre sous SLICE et CUT les cinq gestes de l'iPhone : SPLIT, JOIN, EVEN, HITS, SHUFFLE (`../../bras/sound/decoupe.svelte.ts` : `sePeut`, `faireLeGeste`). Chacun est un « défaire ».

## Les plugins (S622)

`greffons/` tient la place que laisse `greffons.ts`. Ce que le moteur en dit, et ce qu'on lui demande, passe par `atelier.plugins` (`../../etat/LISEZMOI.md`, « Les plugins »).

| Fichier          | Quoi                                                                                                                    |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `greffons.ts`    | la liste (PLUG-INS, YOUR PLUG-IN SYNTHS), SCAN AGAIN, OPEN WINDOW, les huit réglages, MAC, PHONE et DS                  |
| `loi.ts`         | sans écran : la place que prend un bouton, ce que le bras devient ailleurs                                              |
| `etat.svelte.ts` | ce qui se fait tout seul : demander la liste, ouvrir la fenêtre de celui qu'on pose, faire venir le bouton qu'on tourne |

- **Le bouton qu'on tourne dans sa fenêtre vient dans les huit**, tant que SOUND montre ce plugin : à la première place libre, sinon à celle qu'on a touchée il y a le plus longtemps. Une place que quelque chose mène (un LFO, une macro, un pas) ne cède jamais. Ce qui part reste réglé où il est, dans le plugin.
- **Pendant REC**, il y vient où que l'on soit dans l'app, et s'écrit pas après pas (`../LISEZMOI.md`, « REC »).
- **Une place vide** se montre éteinte (KNOB 3) et ne se touche pas.
- **La valeur s'écrit comme le plugin l'écrit** (`enClair`), redemandée quand elle change ; d'ici là, en centièmes. Un bouton à douze crans au plus avance de l'un à l'autre.
- **Il manque, ou le moteur l'a écarté** : la ligne MAC le dit, et SCAN AGAIN prend la place d'OPEN WINDOW. Rien ne s'en perd.
- **PHONE et DS** disent d'avance ce que ces appareils entendront (`ailleurs`). La liste exacte de ce que la DS perd viendra avec l'envoi (S643).
- **PRINT** (`imprimer.ts`, sur `atelier.impressions`) n'est là que pour un bras qui a un plugin, ou qu'on a déjà imprimé. Avant : le poids, prévu large, et la place qui reste. Pendant : où il en est, STOP ; la musique continue. Après : PRINT AGAIN (clair quand le bras a changé depuis, ou qu'une variation manque), HEAR IT (l'imprimé à la place du plugin, sans rien écrire), UNDO PRINT. Ce qui l'empêche, un kit par exemple, est écrit à sa place.
- **Les quatre lettres de PHONE** : claires, un téléphone les joue telles quelles ; grise, une scène la joue et elle n'est pas imprimée : il y joue les voix du bras, sans le plugin. Imprimé puis changé : CHANGED.
- **Un morceau que l'app de l'iPhone ne sait pas encore lire** (`LUE_PAR_L_IPHONE`, `modele/ecrire.ts` : le seul nombre à changer) : PHONE dit NOT YET pour tous ses bras, les lettres imprimées restent à côté, et la pieuvre l'annonce une fois, quand il cesse de l'être.
- **À l'écran, « plug-in »**, jamais le nom de la norme : c'est une marque. Un essai ne charge que les plugins du dépôt (`ATELIER_PLUGINS`), et aucun nom de vrai plugin n'entre ici.
- **Un plugin sans fenêtre** ne met rien dans les huit : c'est en y tournant un bouton qu'il y vient. La pieuvre dit « It has no window ».
- **Ce que cela coûte** : une image entière 2,8 ms à 2560 × 1440, 1,8 en lecture (`build/bureau-greffons-vitesse-grande.txt`).

Essais : `essais/unitaires/bureau-greffons.test.ts`, `essais/app/bureau-greffons.test.ts`.
