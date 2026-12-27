# grille : écrire une piste, dans la fenêtre à deux modes (S104)

**Un kit n'y vient plus** (S310, S340) : il a ses huit lignes, `../futs/`, qui reprennent d'ici `Surface.svelte` (tous les gestes), `ecriture`, `Numeros`, `Mesures` et `Invite`.

La zone du centre en Compo : l'en-tête, l'accord sous lequel on écrit, les pas en pads (ou en rouleau), leurs numéros, la force des pas dans une grande fenêtre, les mesures du motif. D'après `editeur2` de `outils/maquettes_compo.py` ; planches `compo/Compo`, `CompoMelodie`, `CompoQuatre`, `CompoMoyen`, `CompoGrand`, `CompoGrandMelodie`, `CompoGrandQuatre`.

| Fichier                                                          | Quoi                                                                                                               |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `Zone.svelte`                                                    | la mise en page                                                                                                    |
| `Tete`, `Octaves`, `Accords`, `Noms`, `Numeros`, `Force`, `Pied` | chacun sa ligne ; `Pied` : les mesures (`Mesures.svelte`), « La gamme \| Toutes », « Voir »                        |
| `Surface.svelte`                                                 | la seule zone sous la main, pads ou rouleau ; les cadres, ce qu'on entoure, le repère de l'APC                     |
| `Pads.svelte`, `Rouleau.svelte`                                  | deux dessins des mêmes pas, sans aucun geste                                                                       |
| `ecriture.svelte.ts`                                             | `ecriture` : ce qu'on voit, ce qu'on tient, tous les gestes. Sans écran                                            |
| `grille.ts`                                                      | `GrilleDeCompo` (deux octaves, toutes les notes), `vueDe` (plusieurs mesures côte à côte), `traitsDe` (le rouleau) |
| `geometrie.ts`                                                   | où tombe chaque pas, ce qu'il y a sous la main, la voie de la force                                                |
| `gestes.ts`                                                      | ce que deviennent plusieurs pas à la fois ; vider, allonger le motif                                               |
| `pose.svelte.ts`                                                 | une valeur (`pose`) ou une liste (`poseListe`) dérivée du projet, récrite seulement quand elle change              |
| `vue.ts`, `../../../textes/compo-grille.ts`                      | les sept vues ; les textes                                                                                         |
| `Invite.svelte`, `invite.ts`                                     | sur un motif sans note : trois idées et les autres chemins ; leur audition (S215)                                  |

Importés tels quels : `GrilleDePiste`, `gestes.ts` et `idees.ts` de `lois/`, `couper` et `isoler` de `../scenes/matrice/`, `miniatureDe` et `lecture` de `ecrans/morceau/`. Rien n'y a changé.

## Ce qui se montre

- **Les mesures vont par pages** : 1 et 2, puis 3 et 4. « Voir » en demande une, deux ou quatre ; le nombre qui tient de lui-même suit la fenêtre qu'on tire.
- **Au-delà de la fin du motif**, les pas redisent ceux d'avant, plus pâles ; y écrire change l'original, et sa mesure s'allume en bas.
- **Le rouleau** : quand `modes.taille.rouleau` le dit. Les gestes y sont exactement ceux des pads.
- **Deux octaves** dès que quinze rangées gardent 28 de haut (`octavesDe`) : de 1680 × 1050 à 2560 × 1440, mais pas à 1920 × 1080, où la bande porte le mixage.
- **Toutes** : chaque demi-ton entre les mêmes bornes (13 ou 25 rangées), les notes hors de la gamme en gris. Le choix vaut pour toutes les mélodies du projet (`compo.notes`). La Basse ne l'a pas : elle écrit des degrés de l'accord.
- **Un temps occupe toujours la même place**, qu'il ait un pas ou huit. À 1/32, un motif n'a que deux mesures (64 pas).
- L'octave et le rang de l'idée se gardent sous les clés de Composer (`composer.bas.<tranche>`, `composer.idee.<tranche>`) : on les retrouve d'une fenêtre à l'autre.

## Les gestes

Ceux de Composer (`../../../modes/zones/grille/lois/LISEZMOI.md`, « Les gestes »), d'une mesure à l'autre. En plus :

| Geste                              | Ce qu'il fait                                                                                                         |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Maj-clic ; Maj et glisser ; ⌘A     | ajoute un pas à ceux qu'on a choisis, ou l'ôte ; entoure ; tout le motif                                              |
| sur l'un des pas choisis           | mener, tirer le bord, Option et glisser, Suppr, les flèches : tous ensemble. Un clic ne garde que lui                 |
| ⌘C, ⌘X ; ⌘V                        | copie, coupe les pas choisis, avec tout ce qu'ils portent ; les colle (voir plus bas)                                 |
| ⌘D                                 | les redit juste après eux, au temps qui suit s'ils durent plus d'un temps ; tout le motif choisi : il double          |
| la voie de la force                | un trait règle chaque pas qu'il traverse ; au-dessus de la voie, de 100 à 127 ; Option rend la force d'une note neuve |
| une place en pointillé             | allonge le motif jusque-là : il y redit ce qu'on y entendait, rien ne change à l'oreille                              |
| ✕, au survol de la dernière mesure | l'ôte                                                                                                                 |
| la molette sur une mélodie ; ⌄ ⌃   | d'autres notes, rangée par rangée ; une octave                                                                        |
| l'accord ; le nom du son           | ouvre le tiroir des accords, sur lui (`lieux.accord`) ; la feuille des sons                                           |

Un geste, une annulation.

**Où l'on colle** : au pas qu'on tient (au premier, s'il y en a plusieurs) ; si l'on a demandé une autre mesure depuis (son bouton, sous la grille), ou si l'on ne tient rien, dans cette mesure, à la même place que dans la leur. Copier une mesure dans une autre : l'entourer, ⌘C, « Mesure 3 », ⌘V. Ce qui dépasse la fin du motif n'y est pas. D'un instrument à l'autre, les pas passent, sans les verrous d'un effet que l'autre n'a pas ; entre la batterie et un instrument, rien ne se colle. Une frappe garde son fût. ⌘A, ⌘C, ⌘X, ⌘V, ⌘D valent où que soit le focus, tant que rien ne recouvre la grille.

## La grille vide qui propose (S215)

Un motif **sans note** (aucun pas actif dans sa longueur : des verrous seuls, ou ce qui dort après la fin, n'en font pas une) montre trois idées, dessinées sur leur première mesure, et une ligne pour les deux autres chemins : poser un pad, ou jouer au clavier du Mac et au MiniLab. Tout s'en va à la première note et revient si le motif redevient vide.

| Geste                             | Ce qu'il fait                            |
| --------------------------------- | ---------------------------------------- |
| survoler une idée ; ← → sur elles | l'entendre dans la boucle, sans l'écrire |
| s'en aller                        | le morceau revient                       |
| clic, Entrée                      | l'écrire, d'une annulation               |
| ⌥Tab                              | y mener le clavier                       |

- **Elles tiennent dans l'en-tête**, entre le nom du son et les boutons : la grille et ses pads ne bougent pas. Sous 900 de large (1180 × 760), « Idées » et « Doubler » n'y gardent que leur icône.
- **L'audition** (`invite.ts`) passe par `atelier.essayer` : le projet, l'historique et les contrôleurs n'en savent rien. À l'arrêt, la boucle part après 200 ms et s'arrête quand on s'en va ; écrire la laisse jouer. En lecture, on ne touche pas au transport.
- **Lesquelles** : les trois de `lois/idees.ts` qui suivent la dernière qu'« Idées » a écrite. En écrire une de l'invite ne fait pas avancer ce rang : ⌘Z rend les trois mêmes.

## Pour les autres zones et les contrôleurs

```ts
import { ecriture } from '../modes/zones/grille/ecriture.svelte';

ecriture.choisis; // les pas choisis, par leur rang dans la piste (dans un kit, fût × 64 + pas)
ecriture.choisirCeux([4, 68]); // ceux-là et eux seuls ; [] : aucun
ecriture.page; // les huit pas des pads, de 0 à 7          ecriture.allerALaPage(3)
ecriture.octaves; // 1 ou 2                                  ecriture.premiereRangee  0 ou 7
ecriture.changerOctave(1); // l'autre octave, sinon la grille monte ; faux : rien n'a bougé
ecriture.regarder(2); // montre cette mesure ; les pads y vont
(ecriture.vider(), ecriture.doubler(), ecriture.proposer(), ecriture.ajouterUneMesure(2));
ecriture.grille; // GrilleDeCompo : genre, longueur, colonnes, bas, mesure(m), hauteur(r)
```

- Le pas tenu reste `lieux.pasTenu` (sa `rangee` comptée du haut), la mesure regardée `lieux.mesure`. `choisis` s'oublie seul quand on tient un autre pas ou change de piste.
- Le repère de l'APC se montre dès que `lieux.manettes` dit `apc` et `reperes`, sauf si `pads` est faux (ses pads montrent les notes, ou les scènes) ; il suit `page` et `premiereRangee` (`ecriture.pads`).
- Après la fin du motif, la grille redit ses pas : `page` est celle qu'elle redit, et les coins entourent la redite (S111).

## Le calcul par image

À 1 664 pads (deux mesures à 1/32, toutes les notes sur deux octaves, la voie), 2560 × 1440, refait par S113 le 24 décembre 2026 ; avant et après mesurés en alternance dans la même minute, trois fois, à une charge de 6 à 9 (d'autres sessions compilaient) :

| Une image                           | La bande en places     | La bande en tranches  |
| ----------------------------------- | ---------------------- | --------------------- |
| rien d'autre qu'une couleur changée | 1,4 à 1,9 → 0,3 à 0,4  | 1,6 à 1,7 → 0,3       |
| la lecture                          | 1,1 à 1,6 → 0,7 à 0,9  | 1,2 à 1,25 → 0,7      |
| une note posée                      | 3,5 à 4,95 → 2,0 à 2,8 | 4,2 à 4,3 → 2,4 à 2,5 |

2 ms étaient visées pour une note : on y est presque la bande en places, pas en tranches. **Ce qui reste** d'une note : 1,1 à 1,3 ms de script, dont 0,2 pour le modèle et l'envoi au moteur, le reste réparti sur quelque trois cents fonctions relues ; 1 ms pour le navigateur (assembler les calques, repeindre le bloc touché, les styles). La moitié de ce que Svelte relisait pour rien venait de deux endroits qui dérivaient du projet sans passer par `pose` : les huit macros du panneau du son (`zones/son/LesMacros.svelte`) et les diodes des retours (`tiroirs/mixage/Bus.svelte`). Corrigés à la fusion : 1,9 à 2,1 en places (2,6 dans la passe la plus lente), 2,05 à 2,1 en tranches.

**La machine calme** (charge de 4 à 6, le soir même, ces corrections comprises) : une note coûte 1,5 ms en places, 1,6 en tranches (3,0 et 3,5 avant S113) ; la lecture 0,45, le prix fixe 0,2. Les 2 ms y sont tenues ; pas sous une charge de 15 : 2,0 et 2,4.

L'essai (`plus de 1 280 pads…`) compte en **étalons**, un calcul toujours le même mesuré avant chaque geste, parce que la vitesse d'un cœur change du simple au triple sur une machine chargée. L'interface en souffre plus que lui : la lecture va de 0,5 à 0,8 étalon sous la charge, et une passe malheureuse en a donné 1,67. Il prend donc le plus rapide de dix tours, et la meilleure de huit passes au plus ; il s'arrête à la première où tout tient. Un vrai réveil de trop est dans toutes : la grille d'avant S113 échoue aux huit.

**Depuis le 26 décembre 2026, la page est occupée un dixième de seconde avant chaque mesure**, hors du temps compté. Sans cela, macOS met une page cachée, qui travaille une milliseconde toutes les seize, sur un cœur économe, et l'en change sans prévenir : une note y coûte 4,2 ms au lieu de 1,5, et l'essai échouait deux fois sur trois sur une machine calme. Avec, les chiffres ne varient plus que de 3 % d'un lancement à l'autre, et sont ceux du 24 au soir : 1,5 ms en places, 1,6 en tranches, 0,5 la lecture, 0,2 le prix fixe.

Deux règles :

- **Dans une boucle de mille pads, ne rien lire qui dérive du projet**, même si la valeur ne change pas : tout se réveille. Passer par `pose`, ou par `poseListe` pour ce que parcourt un `{#each}` ; un objet refait à chaque fois se compare par `memesChamps`. `col.temps`, lu par chaque pad, en réveillait vingt-six par note.
- **Ce qui se répète se dessine par blocs** : `contain: layout` sur un élément **qui a une taille**, et Chromium garde son dessin tant que rien n'y change. Posé en absolu sans largeur ni hauteur, il mesure 0 × 0 et ne garde rien : c'est ce qui faisait repeindre tous les pads. Dans un tel bloc, `z-index` ne passe plus devant ses voisins : ce qui doit en sortir est un popover. Et cacher (`visibility`) coûte moins qu'ôter : un élément ôté refait la mise en page et l'assemblage de la zone.

## L'écart mesuré (24 décembre 2026)

La zone entière : batterie 0,08 %, mélodie 0,00 %, deux mesures à 1920 0,06 %, à 2560 0,04 %, deux octaves 0,04 %, quatre mesures en pads 0,04 %. Ce qui reste : le nom des modèles de fûts (ceux du kit Néon, la planche en dit d'autres), les deux chevrons d'octave, que les planches n'ont pas.

`compo/CompoQuatre` montre la sixième piste, « Acide », que le morceau des planches a depuis S105 : la zone entière se compare, en-tête compris (0,07 %). L'en-tête prend le nom que le projet donne à la piste (`atelier.nomDe`).

## Les essais

`essais/unitaires/compo-grille.test.ts` (la même grille que Composer sur 200 mélodies au hasard, aucune note cachée, la géométrie à toutes les tailles et vitesses, chaque geste et son annulation à l'octet près), `essais/app/compo-grille.test.ts` (de vrais événements, les six tailles, le calcul par image, le vrai moteur), `essais/app/compo-vues.test.ts -t Grille`, `essais/unitaires/simple-grille.test.ts` et `essais/app/simple-grille.test.ts` (l'invite : sans écran ; les six tailles et le vrai moteur). Pas vérifié : l'oreille, le toucher.
