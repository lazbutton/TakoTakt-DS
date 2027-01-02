# mixage : les tranches, les retours, le général, les mesures

Écrit par S19 sur l'ossature de S06. L'export, qui s'en sert hors ligne : `outils/LISEZMOI.md`.

| Fichier | Quoi |
|---|---|
| `fader.*` | le bout d'une tranche : volume, largeur, pano, muet, écoute seule, envois, niveaux |
| `fondu.h` | la forme d'un fondu court, en S : sans angle, rien ne s'en entend dans l'aigu ; la `Porte`, qui tait un son en 5 ms |
| `ligne_retard.h` | ce qu'une tranche attend pour tomber avec les autres |
| `maitre.*` | le bout du général : le limiteur, puis les mesures de ce qui sort |
| `intensite.*` | l'intensité en LUFS (ITU-R BS.1770) |
| `prises.h`, `spectre.*` | ce que l'écran regarde : le spectre des tranches, l'onde à chaque étage du fil |
| `etages.h` | le niveau le long de la chaîne d'une tranche (S812) |
| `fin.*` | à l'export, un effet qui sature calculé deux fois plus fin |

## Le chemin du son

Chaque piste → ses effets → son fader → son attente → le général ; ses envois → leur attente → les retours. Chaque retour → ses effets → son fader → son attente → le général. **Le son de la console DS entre dans le général** avec les pistes de l'Atelier. Le général → ses effets → son fader → les effets du live (`../live/LISEZMOI.md`) → sa porte (coupé, il se tait là) → le coupe-continu → le limiteur → la carte.

## Les lois du fader

- **Volume** : en dB ; tout en bas (−90), fermé.
- **Largeur** : le milieu ne bouge pas, les côtés vont de rien (0 %, mono) au double (200 %). La somme des deux côtés ne change jamais.
- **Pano** : une balance. Il baisse un côté en ligne droite (à 50 %, −6 dB) sans toucher à l'autre. Au centre, le son passe au bit près.
- **Envois** : après tout cela ; ou avant le pano, si `tranche.envois_avant` le dit (S46). C'est ce que fait la DS : l'écho d'une piste décentrée y garde son niveau, après le pano il en perdrait jusqu'à 6 dB. Coupé par défaut, allumé par l'import sur les quatre pistes d'instrument. Au centre, les deux sont les mêmes, au bit près. Ce qu'un fût envoie de lui-même suit le volume et le muet de la batterie, ni son pano ni sa largeur, et saute ses effets.
- **Un réglage qu'un pas verrouille** saute dans la table : le fader y va en 2 ms.
- **Muet, écoute seule** : 5 ms, sans clic. L'écoute seule l'emporte, comme sur la DS.

## Couper, écouter seule (S88)

Décidé dans `Atelier::tour`. Deux groupes, la même règle dans chacun : dès que l'un est écouté seul, seuls ceux-là s'entendent, **même coupés**.

- **Les pistes** : ce groupe dit qui joue, et donc qui alimente les retours.
- **Les retours** : ce groupe dit lesquels sonnent. Quand l'un est écouté seul, le son direct des pistes se tait ; elles l'alimentent toujours.
- **Une piste et un retour seuls ensemble** : on entend cette piste, et ce retour, qu'elle est seule à alimenter. L'autre retour se tait.

| | Le son des pistes | Ce qu'elles envoient | Les retours qui sonnent |
|---|---|---|---|
| rien | celles qui ne sont pas coupées | les mêmes | ceux qui ne sont pas coupés |
| un retour seul | aucune | celles qui ne sont pas coupées | lui |
| une piste seule | elle | elle | ceux qui ne sont pas coupés |
| une piste et un retour seuls | elle | elle | lui |

- **Un retour coupé** se tait après son fader, sa queue comprise. Ses effets tournent toujours : rendu, la queue en est là où elle en serait, au bit près.
- **Le général coupé** coupe tout, ce que tient un geste du live compris (sa porte est après cet étage). **L'écouter seul ne fait rien** : tout y passe déjà.
- **La console DS** est du son direct : un retour écouté seul la fait taire avec les pistes, sauf si une piste est écoutée seule aussi. Une des trois pistes de plus (S102) écoutée seule la fait taire de même : la console ne la connaît pas, et jouerait les siennes. Son écho est à elle, mêlé à son son : couper le retour Écho n'y touche pas, l'écouter seul le fait taire. Ses niveaux et ses spectres suivent (`Releve::console`).
- **Un geste du live qui force une piste** (`Meneur::forcent`) la fait entendre aussi quand un retour est écouté seul. Pas du côté DS, comme pour une piste écoutée seule.
- **Une scène** ne coupe ni ne rétablit un retour : ces réglages ne vont pas au séquenceur.
- 5 ms, en S. Au repos la porte ne multiplie rien : le son passe au bit près. Un projet qui s'ouvre avec un retour coupé n'en laisse rien passer.
- Pendant l'écoute d'un `.sds` seul, un retour écouté seul ne compte pas (`lien/moteur.cpp`) ; le général coupé, si.

| Promesse | Visée | Mesure (`couper.cpp`) |
|---|---|---|
| Un geste ne claque pas : un sinus grave tenu (110 Hz à pleine échelle ; 208 Hz à moitié pour la console), au-dessus de 3,5 kHz, le pire de trente | sous −70 dB | −95 dB (le général), −99 (un retour seul), −105 (un retour coupé), −110 (la console) |
| Coupé, la queue comprise | rien | zéro, exactement |
| Rendu, contre un moteur qu'on n'a pas touché | le même son | au bit près, quatorze cas |

## Tout tombe ensemble (`Atelier::aligner`)

Ce que le séquenceur décide au même instant arrive au même instant au général.

- **Les pistes**, les huit : la plus en retard (ses voix, ses effets : un Limiteur, 660 trames) donne le ton, les autres attendent. Le son d'une piste n'en change pas, au bit près.
- **Les retours** : le son direct attend les effets du retour le plus en retard.
- **Les deux côtés** : la console DS calcule d'avance et sonne bien après (de 639 à 2 060 trames). Tant qu'une piste est de son côté, ce que le séquenceur fait jouer à l'Atelier attend des tours entiers, et son son ce qui reste, moins d'un tour. La position du morceau attend avec ses notes : un LFO calé sur le tempo reste calé.
- **Une note du clavier ou d'un pad n'attend pas la console** : elle part tout de suite.
- La dernière piste de la DS passée à l'Atelier en jouant, l'attente reste jusqu'à l'arrêt : la rendre ferait sauter la musique en avant. La première passée à la DS la pose : les pistes de l'Atelier marquent alors, une fois, une pause de cette durée (13 à 34 ms).
- Un effet posé en jouant décale les autres pistes : elles y vont en 5 ms, sans clic (−106 dB au-dessus de 3,5 kHz, S46).
- Au-delà de 16 320 trames (0,34 s à 48 kHz), plus rien ne s'aligne.

**Décider plus tôt** (`Atelier::devancer`) : pour un bras qui joue une machine et l'entend par l'entrée (`../lien/LISEZMOI.md`), le son d'ici attend de 22 à 42 ms de plus (mesuré sur le câble), comme il attend déjà la console quand elle est plus lente. Le plus grand des deux vaut, en tours entiers puis en trames. Il ne change qu'à l'arrêt (`Atelier::avance` : ce qui est pris). Sans un tel bras, 0, et les mêmes octets qu'avant.

`Atelier::retard()` : de l'instant décidé à la sortie, tout compris. `Atelier::alignement()` : le détail.

**Mesuré**, le même kick des deux côtés (`make -C mac banc`, `aligner_les_deux_cotes`) :

| Bloc | Avant S19, à 48 kHz | 44,1 kHz | 48 kHz | 96 kHz |
|---|---|---|---|---|
| 64 | 13,5 ms | 0,032 ms | 0,037 ms | 0,033 ms |
| 128 | 16,1 ms | 0,032 ms | 0,035 ms | 0,037 ms |
| 256 | 21,5 ms | 0,031 ms | 0,035 ms | 0,032 ms |
| 512 | 32,1 ms | 0,031 ms | 0,030 ms | 0,035 ms |

Ce qui reste est la grille de la DS : une frappe y tombe sur une de ses trames (0,03 ms). Ses notes, elle les prend au début d'un bloc de 32 : jusqu'à 1 ms plus tôt que l'Atelier. C'est elle, telle quelle.

**Ce qui n'est pas aligné** : la Pompe et le suiveur entendent une piste après ses effets. Un Limiteur sur la piste du kick les fait réagir 13,8 ms plus tard.

## Le général

- **L'égaliseur et la colle** sont des effets comme les autres, dans ses emplacements (Égaliseur, Compresseur), comme sur la maquette.
- **Le coupe-continu** (`general.continu`, S35) : un passe-haut d'un pôle à 5,09 Hz devant le limiteur, celui de la sortie de la console DS (`sortir`, `source/coeur/rendu.itcm.arm.c`), à 10⁻¹³ près. Un son qui n'est pas symétrique (une saturation, une FM, une synchro) porte du continu tant que la note dure : il mange la marge du limiteur, et la note finie le rend en un coup sourd. **Coupé par défaut** (le son passe au bit près) : la console a déjà le sien, et un projet importé s'exporte comme elle le rend, à l'octet près. Décidé par l'utilisateur le 22 décembre 2026 : c'est l'app qui l'allume, dès qu'une piste est du côté Atelier (`piste.cote` à 1), et pas le moteur ni l'import. L'app le fait (`mac/app/src/modele/continu.ts`) : la première piste passée à l'Atelier l'allume, la dernière revenue à la DS le coupe, dans la même annulation. Il perd 0,27 dB à 20 Hz, un centième à 100 Hz. S'allume et se coupe en 5 ms, sans clic. Coût : 0,03 % d'un cœur.
- **Le limiteur** est à part, après le fader : poussé, un volume ne dépasse pas. `general.plafond` le règle, `general.limiteur` le coupe. 3 ms d'anticipation, 100 ms de relâche, en vraie crête. Sous le plafond, le son passe au bit près.
- Il retarde tout de 208 trames à 48 kHz (4,3 ms), coupé ou non : le couper ne décale rien.
- `Maitre::assainir()` : le garde-fou (`noyau/LISEZMOI.md`) y a trouvé autre chose que du son ; le limiteur, le coupe-continu et les mesures se vident. L'intensité du morceau garde ce qu'elle avait.
- `OptionsAtelier::maitre` : le vrai moteur et l'export l'ont. L'établi des essais ne l'a pas : on y mesure un module sans rien derrière lui.

## Les mesures

- **L'intensité** : le filtre K et l'énergie de chaque dixième de seconde dans le fil du son ; les trois secondes, le morceau et ses deux seuils dans celui des messages.
- Celle du morceau et la vraie crête repartent quand la lecture commence.
- **Le spectre** : 64 bandes de 20 Hz à 20 kHz, en dB par bande ; un sinus à pleine échelle fait 0 dB. Une piste du côté DS a le sien : la console la recalcule seule (`ds/niveaux.*`).
- **La largeur** de ce qui sort (S63) : la somme de gauche × droite et les deux énergies, sur 0,3 s. 1 : les deux voies sont les mêmes ; 0 : rien de commun ; en dessous, elles s'effacent en mono.
- **Les sondes** : deux périodes de la note, 128 points, prises au même endroit de l'onde à chaque image, tous les étages au même instant. **L'étage « Oscillateurs » reste vide** : les oscillateurs s'ajoutent directement à leur mélange, leur son d'avant n'existe nulle part.
- **L'onde n'est plus bornée** (S812) : 1 est la pleine échelle, un son poussé la dépasse, et cela se voit. Qui la dessine la met à la hauteur de sa boîte.
- **Le niveau à chaque étage** (S812, `niveaux_etages`, demandé par `ecoute_mesures`) : crête et efficace de chaque côté, avant le fader. Les voix s'y mesurent toutes ensemble, à la fréquence haute, et non la dernière seule comme les sondes : c'est leur somme qui entre dans les effets. Quatre étapes, aux rangs des sondes : les oscillateurs (toujours −200), le mélange, les filtres, et « ampli », **ce qui entre dans la chaîne** ; un kit, un plugin ou un retour n'ont que celle-là. Puis les huit emplacements ; un vide dit ce qui y entre. Une note qui s'éteint compte encore, au mélange et aux filtres, de tout le niveau de ses oscillateurs. Une boucle imprimée entre après la chaîne : elle n'y est pas.
- **Avant et après les effets** (`ecoute_effets`, S640) : une tranche à la fois, prise en entrant dans sa chaîne et en en sortant, les deux avant le fader. Sans effet les deux courbes sont donc les mêmes ; « avant » est lu plus tôt, de tout le retard de la chaîne, tant que la prise le garde encore (0,17 s à 48 kHz). Une piste du côté DS n'en a pas : la console la joue sans ces effets.
- Rien ne se calcule tant que l'app ne le demande pas (`ecoute`, `ecoute_mesures`), et regarder ne change pas le son, au bit près.

| Promesse | Visée | Mesure |
|---|---|---|
| Signaux d'essai 1 à 5 et 9 de la norme (EBU Tech 3341) | ±0,1 LU | 0,024 LU au plus, à 44,1, 48 et 96 kHz |
| Vraie crête, signaux 15 à 19 | +0,2 / −0,4 dB | tenue |
| Le limiteur, en vraie crête, 12 dB de trop | jamais au-dessus du plafond | tenu, à −0,3 et −6 dB |
| Coût du bout du général | | 1,1 % d'un cœur |
| Coût de l'alignement, sur le projet de charge | | de 0 à 2 points d'un cœur, l'ordre du bruit de la machine |

Pas refaits : les signaux 6 (cinq canaux : le moteur est stéréo), 7 et 8 (de vraies musiques).

## La queue des effets

Une chaîne s'arrête quand sa sortie est restée sous −140 dB plus longtemps que le plus long silence que ses effets peuvent faire (`Effet::silence_s()`, 8 s par défaut), et non plus 30 s après la fin de son entrée. Rien n'est coupé tant que ça s'entend. **Un effet qui peut se taire plus de 8 s avant de sonner encore doit le dire** par `silence_s()` ; un effet qui s'éteint tout de suite peut dire 0, et rend son calcul plus tôt.

## Essayer

`essais/mixage/` : `aligner.cpp`, `couper.cpp` (S88), `general.cpp`, `intensite.cpp`, `ecran.cpp`, `export.cpp`, `repliement.cpp` (un effet qui sature, sur la vraie scie des voix), `mesures.cpp` (S812 : les niveaux, les enveloppes, la charge, l'intensité d'un export).
