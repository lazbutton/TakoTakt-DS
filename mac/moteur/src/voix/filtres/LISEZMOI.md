# filtres : les deux filtres d'une voix

Écrit par S11. Un seul module (`filtres.cpp`, inscrit au rang `VRAI`) : les deux filtres et leur routage. Il traite sur place, à la fréquence haute, le son que rendent les oscillateurs.

| Fichier | Quoi |
|---|---|
| `filtres.cpp` | le module : ce qu'il lit du registre, les coefficients une fois par trame, les boucles par type, le routage |
| `lois.h` | **ce que vaut chaque réglage** une fois arrivé au calcul. Une loi ne s'écrit qu'ici : le module, ses essais et l'import (S14) la lisent |
| `accord.h` | un filtre d'état numérique accordé sur le filtre analogique (ses pôles, puis sa sortie) |
| `noyaux.h` | ce qui se calcule à chaque échantillon : le filtre d'état et sa saturation, le peigne, le filtre de la DS |
| `sature.h` | la courbe de saturation et son anti-repliement (ADAA du second ordre) |
| `depuis_ds.h` | des réglages `P_…` de la DS à ceux d'un filtre de type DS, pour S14 |

Les essais et les mesures : `mac/moteur/essais/voix/filtres/` (`paillasse.h` : le module seul, nourri d'un signal qu'on choisit).

## Les réglages (`mac/contrats/reglages/filtre.json`)

Chaque filtre (`filtre1.*`, `filtre2.*`) :

| Réglage | Ce qu'il fait |
|---|---|
| `actif` | éteint, le filtre laisse passer le son reçu. Allumé ou éteint en jouant, il entre ou sort en 5 ms |
| `type` | Bas 12, Bas 24, Haut, Bande, Coupe, Peigne, Formant, DS bas, DS bande, DS haut (0 à 9), AOU (10) |
| `coupure` | en Hz. Le Formant et l'AOU ne la lisent pas (leur voyelle la remplace) |
| `reso` | la résonance, selon le type (plus bas) |
| `env` | en demi-tons : de combien l'enveloppe du filtre (`env_filtre`, de 0 à 1) déplace la coupure |
| `suivi` | en % de l'écart de la note à C3 (60). À 100 % la coupure suit le clavier |
| `velocite` | à 100 %, de −23,4 à +23,4 demi-tons autour de la vélocité 64 (la loi de la DS) |
| `saturation` | la saturation dans la boucle (plus bas) |
| `voyelle` | pour le Formant : A, É, I, O, OU, de 0 à 100 %, 25 % par voyelle |
| `bouche` | pour l'AOU : fermée à 0 (OU), O à 50 %, ouverte à 100 (A) |
| `melange` | en série : la part du son filtré contre le son reçu. En parallèle : le niveau du filtre dans la somme |

`filtres.routage` : en série (le filtre 2 reçoit ce que rend le filtre 1) ou en parallèle (les deux reçoivent le même son, leurs sorties s'ajoutent ; les deux éteints, le son passe).

Ce qui déplace la coupure s'ajoute en demi-tons, pour tous les types, Formant compris (ses trois formants se déplacent ensemble) : `coupure × 2^((env × enveloppe + suivi × (note − 60) + vélocité) / 12)`, bornée de 10 Hz au dixième de la fréquence haute (38,4 kHz). La coupure menée par un fil arrive sans borne (S35) : les types DS la prennent telle quelle et ne bornent que le tout, comme la console ; les autres la ramènent d'abord dans sa course (20 Hz à 20 kHz), comme avant. Le clavier est la hauteur de la voix telle qu'elle glisse (`lot.hauteur`) ; pour les types DS, la note jouée (`lot.note`), comme sur la console.

## Les types

| Type | La théorie (s : la fréquence en multiples de la coupure) | La résonance, de 0 à 100 % |
|---|---|---|
| Bas 12 | 1 / (s² + k s + 1) | k de √2 (la réponse la plus plate) à −0,05 ; il s'entretient à partir de 96,6 % |
| Haut | s² / (s² + k s + 1) | comme Bas 12 |
| Bande | s / (s² + k s + 1), une crête de 1 / k | comme Bas 12 |
| Coupe | (s² + 1) / (s² + k s + 1) | k de √2 (un creux large) à 0,02 (une fente). Il ne s'entretient pas |
| Bas 24 | (1 + K) / ((1 + s)⁴ + K) : un filtre en échelle, le grave tenu à 1 | K = 4 ρ⁴, ρ = résonance / 96,6 % ; au-delà il s'entretient, à sa coupure |
| Peigne | g / (1 − r × e^(−2πj f / coupure)) : une ligne à retard rebouclée | r de 0,5 à 1,04 ; il s'entretient à partir de 92,6 %. g tient le niveau d'un bruit jusqu'à r = 0,9 |
| Formant, AOU | trois passe-bande de crête 1 en parallèle, signes alternés | leur finesse, de 2,5 à 30 ; le niveau monte comme sa racine |
| DS bas, bande, haut | le filtre de la console, à 32 728,5 Hz | k de 2 à 0,08, comme `P_RESO` |

- **Le filtre d'état** (Bas 12, Haut, Bande, Coupe, et les deux moitiés du Bas 24) n'a pas de retard dans sa boucle (ZDF). Deux retouches par trame l'amènent à 0,003 dB du filtre analogique jusqu'à 18 kHz (`accord.h`) : ses pôles sont posés où tombent ceux de l'analogique (z = exp(s T)), et sa sortie mélange « haut », « bande » et « bas » pour passer par la réponse de l'analogique en bas, à la coupure et tout en haut. Sans cela, à 384 kHz, un passe-bas tombe 0,13 dB trop bas à 18 kHz, un Bas 24 le double.
- **Le Bas 24** : les quatre pôles de l'échelle font deux filtres d'état à la suite. La paire A résonne et porte la saturation ; la paire B, amortie, suit.
- **Le Peigne** : son retard vaut une période de la coupure (23,4 Hz au plus bas : la ligne a 16 384 cases). Dans sa boucle, un amortissement léger (0,5 % par tour à 20 kHz) et un passe-haut qui en retire le continu (à 0,05 % de la coupure). Son retard ne saute pas : un demi-échantillon par échantillon au plus (85 ms pour toute sa course), sans quoi la ligne claque.
- **Le Formant** : les voyelles sont dans `lois.h` (`TABLE_VOYELLES`, des moyennes arrondies d'une voix d'homme). Entre deux voyelles, les fréquences glissent en octaves et les niveaux en dB.
- **L'AOU** (S700) : le même calcul que le Formant, les mêmes voyelles, sur un autre chemin. Balayer le Formant de A à OU le fait passer par É et I, dont le deuxième formant remonte à 2 250 Hz : il dit « aéiou ». L'AOU n'a que OU, O et A : ses trois formants ne font que monter quand la bouche s'ouvre (le deuxième de 760 à 820, puis à 1 250 Hz). Elle est fermée à 0 pour qu'une enveloppe l'ouvre comme une coupure : en retombant en 170 à 250 ms, elle dit « aou ». `formant_de_la_bouche` de `lois.h` ; `a_formants(type)` pour « une voyelle lui tient lieu de coupure ».
- **Les types DS** : sur la console, le filtre est un filtre d'état calculé à 32 728,5 Hz, et sa réponse est étirée par cette fréquence-là (un passe-bas y a un zéro à 16 364 Hz) : c'est sa couleur. On garde ses équations telles quelles, et ses deux mémoires deviennent des lignes à retard d'une trame de la DS (11,7 échantillons à 384 kHz). Sa coupure est bornée comme sur la console (8,2 Hz à 14 746 Hz) et se compte à 32 768 Hz, la fréquence de sa table.

## La saturation

Une courbe (`sature.h`) : droite jusqu'à 1, un coude de 1 à 2, un plafond à 1,5. Sous 1 elle ne fait rien, au bit près : **un filtre sans saturation est linéaire** tant que le son reste sous 1,4 fois la pleine échelle (à résonance nulle).

- Dans le filtre d'état, elle est **dans la boucle** : ce qui entre et ce que la résonance réinjecte se partagent la courbe (`noyaux.h`). Un son poussé fort s'écrête et sa résonance s'efface ; un filtre qui s'entretient y trouve son niveau (+2,5 dB en crête à 0 % de saturation). Dans le Peigne aussi. Le Formant et les types DS saturent avant de filtrer.
- `saturation` pousse le son dans la courbe, de −6 dB (0 %) à +24 dB (100 %), et la sortie est ramenée pour qu'un petit signal garde son niveau à 0 % et qu'un son écrêté ne dépasse pas 1,3. À 100 % un petit signal sort donc 22 dB plus fort.
- Types DS : la saturation de la console (le son multiplié par 1 à 16, borné, puis 1,5 y − 0,5 y³), avant le filtre. À 0 % elle n'existe pas.
- **Anti-repliement** : la courbe n'est jamais calculée en un point. Ce qu'elle retire est moyenné en triangle le long des deux segments qui joignent trois échantillons, par ses deux primitives (ADAA du second ordre) ; la part droite du signal, elle, passe sans retard ni perte. Dans la boucle, l'équation qui en sort n'a qu'une inconnue : Newton la résout en deux ou trois pas, et d'un seul coup sur le plafond de la courbe.
- **La garde** : dès que la saturation sert, un passe-bas à 36 kHz (quatre pôles, −0,02 dB à 18 kHz) passe devant. L'anti-repliement suppose que le son varie peu d'un échantillon au suivant ; une scie qui porte ses harmoniques jusqu'à 173 kHz le met en défaut de 20 dB.

**Un unisson de voix entières** (`melange.unisson` « Voix », S35) : si le filtre 1 est d'un type DS, en série, `rendre_voix` passe chaque voix seule par sa saturation et son filtre (une mémoire par voix : `EtatsVoix`, sept au plus), puis lui donne son gain et son côté ; le filtre 2 reçoit leur somme. Sur la console, deux voix désaccordées saturées à part gardent leurs harmoniques ; saturées ensemble, leur somme fabrique des raies entre elles : 38 dB sous la troisième harmonique devant un seul filtre, 142 dB voix par voix (`voix_entieres_chacune_sa_saturation`). Avec un autre type, ou en parallèle : la somme des voix, puis le chemin ordinaire.

Tous les types ont **un échantillon de retard** à la fréquence haute (celui du lissage de la saturation), allumés ou éteints : allumer un filtre en jouant ne décale rien.

## Mesuré (`make -C mac banc`, MacBook Pro M4, le 22 décembre 2026)

| Visée de la fiche | Mesure |
|---|---|
| La réponse suit la théorie à ±0,1 dB jusqu'à 18 kHz | **±0,003 dB** pour les filtres d'état et le Bas 24, ±0,014 dB pour le Peigne, ±0,005 dB pour le Formant ; à 44,1, 48 et 96 kHz ; coupures de 63 Hz à 20 kHz, résonance de 0 à 93 % (7 500 points) |
| L'auto-oscillation juste à 2 cents de 50 Hz à 10 kHz | **0,14 cent au pire** (Bas 12, Bas 24, Haut, Bande, Peigne ; à 44,1 et 48 kHz) |
| Un balayage de 20 Hz à 20 kHz en 1 ms stable et sans clic | **tenu** pour tous les types : le son reste borné, retrouve ensuite celui d'un filtre posé d'emblée à 20 kHz (au bit près pour les filtres d'état, à −108 dB pour le Formant), et son plus grand saut reste 6 dB sous celui d'un sinus de 24 kHz de même crête. Le Peigne, lui, met 85 ms à suivre : son retard ne saute pas |
| Le repliement de la saturation à fond sous −90 dB | **−96 dB** sur C6 (scie à pleine échelle, harmoniques jusqu'à 173 kHz) pour les passe-bas ; −93 à −95 dB pour le Haut ouvert, le Peigne, le Formant et les types DS. **Manqué** dans deux cas, voir plus bas |
| Le type DS suit le filtre de la DS à ±0,5 dB | **±0,21 dB** de 40 à 127 de coupure, les trois sorties, jusqu'à 12 kHz ; ±0,05 dB sur toute une crête de résonance |

**Le repliement, en détail** (la plus forte raie étrangère par rapport à la plus forte harmonique de la sortie, saturation à 100 %, 48 kHz) :

| | C2 | C6 | C8 |
|---|---|---|---|
| Bas 12 ou Bas 24 ouvert, la scie jusqu'à 173 kHz | −114 dB | −96 dB | −84 dB |
| les mêmes, la scie jusqu'à 20 kHz | −123 dB | −105 dB | −94 dB |
| Haut résonant à 5 kHz, la scie jusqu'à 173 kHz | −67 dB | −70 dB | −70 dB |

- **Sur C8** la visée n'est tenue que si l'oscillateur s'arrête vers 20 kHz (une table par octave). Avec des harmoniques jusqu'à 173 kHz : −84 dB.
- **Quand le filtre retire lui-même le gros du son** (un Haut ou une Bande au-dessus de la note, un Bas 12 à 200 Hz sous une note à 1 kHz), le chiffre remonte jusqu'à −67 dB. La saturation fabrique son repliement une fois pour toutes, 96 dB sous le son saturé ; le filtre retire ensuite la fondamentale mais pas le repliement qui tombe dans sa bande passante. Ce qui reste du son s'en rapproche d'autant.
- À 70 % de saturation : −109 dB ; à 50 % : −114 dB.

**Le type DS, en détail.** La mesure : le même son joué trois fois par le cœur de la DS (bas, bande, haut) ; `haut + k × bande + bas` redonne l'entrée du filtre, et le rapport de chaque sortie à cette entrée est sa réponse, harmonique par harmonique. Sous 40 de coupure (82 Hz), la console calcule avec des coefficients de quelques unités et son filtre n'est plus tout à fait un filtre : l'écart monte à 0,6 dB (3 à 10 harmoniques mesurables). On ne compare pas non plus là où la console atténue de plus de 30 dB : son passe-haut ne descend pas sous −40 dB (l'arrondi de ses produits), celui de l'Atelier si.

**Le coût**, pour une voix, à 48 kHz, en part d'un cœur (la machine était partagée avec trois autres sessions : à 20 % près) :

| | Réglages fixes | Coupure modulée | Deux côtés différents |
|---|---|---|---|
| Un filtre : Bas 12, Haut, Bande ou Coupe | 0,38 % | 0,50 % | 0,82 % |
| Un filtre : Bas 24 | 0,39 % | 0,59 % | 0,96 % |
| Un filtre : Peigne | 0,23 % | 0,28 % | 0,47 % |
| Un filtre : Formant | 0,37 % | 0,40 % | 0,72 % |
| Un filtre : DS | 0,12 % | 0,19 % | 0,28 % |
| Bas 12 ou Bas 24, la saturation à 50 % sur une scie forte | 1,2 % | 1,3 % | 2,3 % |
| **Les deux filtres** : Bas 12 puis Haut | 0,74 % | 0,87 % | 1,53 % |
| **Les deux filtres** : Bas 24 puis Formant | 0,75 % | 0,96 % | 1,66 % |
| Les deux, des Bas 24 saturés, en parallèle | 2,2 % | 2,3 % | 4,2 % |

Dans le moteur entier, un Bas 12 par voix : 0,37 % par voix (16 voix tenues, avec puis sans). Pour 32 voix et leurs deux filtres : de 24 à 31 % d'un cœur si la gauche et la droite reçoivent le même son, le double sinon. La saturation coûte quand la courbe travaille sans cesse (un son fort, poussé) : la garde, et une équation à résoudre à chaque échantillon. Ce qu'il resterait à gagner (S41) : les coefficients d'une coupure modulée (une exponentielle, une tangente, un sinus et un cosinus par trame et par filtre : un quart du coût), et les deux côtés calculés ensemble.

## À savoir

- **Un filtre qui s'entretient** ne part pas de rien : à l'attaque d'une note, le filtre d'état reçoit une petite poussée (−26 dB), le Peigne une période de sinus dans sa ligne. Si la résonance passe le seuil pendant une note sans aucun son à l'entrée, un plancher (−60 dB) le relance.
- **Tant que la gauche et la droite reçoivent le même son, un seul côté se calcule** (deux fois moins cher). Un oscillateur qui n'étale rien en stéréo doit donc écrire exactement les mêmes nombres des deux côtés.
- **Rien ne s'alloue dans le fil du son.** Les lignes du Peigne (131 Ko par filtre et par côté) sont demandées dans `preparer()` ; le système ne les donne vraiment qu'aux voix qui s'en servent.
- Le type d'un filtre qui change pendant une note vide sa mémoire (pas de fondu). Le routage aussi saute.
- La sortie de la DS passe par un passe-haut à 5 Hz (`sortir`, dans `rendu.itcm.arm.c`) : il n'est pas dans le type DS, qui n'imite que le filtre de la voix.

## Pour S14 : d'un son de la DS à un filtre de type DS

`depuis_ds.h` refait le calcul en entiers de `cuire` (`source/coeur/synthe.c`) et l'écrit dans l'unité du registre ; un essai le vérifie contre le cœur de la DS.

| Réglage de la DS | Réglage de l'Atelier | Conversion |
|---|---|---|
| `P_FILTRE` (0 bas, 1 bande, 2 haut) | `filtre1.type` | `ds_vers_type` : 7, 8, 9 |
| `P_COUPURE` | `filtre1.coupure` (Hz) | `ds_vers_coupure` : la note 20 + p × 112 / 127 |
| `P_RESO` | `filtre1.reso` (%) | `ds_vers_reso` |
| `P_ENV_FILTRE` | `filtre1.env` (demi-tons) | `ds_vers_env` : (p − 64) × 1,125 |
| `P_SUIVI` | `filtre1.suivi` (%) | `ds_vers_suivi` |
| `P_VELOCITE` | `filtre1.velocite` (%) | `ds_vers_velocite`. La part qui va au volume est à `ampli.velocite` |
| `P_SATURATION` | `filtre1.saturation` (%) | `ds_vers_saturation` |
| `P_LFO_FILTRE` | la quantité d'un fil du LFO vers `filtre1.coupure` (%) | `ds_vers_lfo_filtre` |

Le reste : `filtre1.actif` à 1, `filtre1.melange` à 100, `filtre2.actif` à 0. La saturation de la DS écrête à la pleine échelle de ses oscillateurs (une scie seule y va de −1 à 1) : les oscillateurs de l'Atelier doivent arriver au filtre au même niveau. L'enveloppe du filtre de la DS mène aussi la hauteur ou l'indice de FM (`P_ENV_MOD`) : c'est à la grille.
