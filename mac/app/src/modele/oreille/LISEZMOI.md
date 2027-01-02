# oreille : ce que l'app propose

S433 de `mac/PLAN-IPHONE.md`. Les lois de la maquette de l'établi (`outils/maquettes_etabli/theorie.js`), sur le vrai projet : du TypeScript pur, ni écran, ni réseau, ni modèle de langage. Le même projet et la même graine rendent la même chose, sur le Mac comme sur l'iPhone.

```ts
import { oreille } from '../../modele';

const x = oreille.suggestion(atelier.projet, tranche); // null : rien à proposer
x.mot; // « ENDS HOME », le mot du cadre pointillé
x.notes; // à dessiner en pointillé
atelier.faire(x.operation); // la prendre : une annulation
```

Elle s'emploie toujours sous son nom, `oreille.` : `varier` et `lireLigne` disent autre chose ailleurs dans le modèle.

- **Une proposition n'écrit rien.** `Proposition` a un `mot` et une `operation`. La prendre : `atelier.faire(x.operation)`, et ⌘Z rend le morceau d'avant, aux mêmes octets.
- **L'entendre avant de la prendre** (IDEAS, VARY, DOUBLE, une réponse) : `atelier.essayer(x.operation)`, comme l'invite d'un motif vide (`interface/modes/zones/grille/invite.ts`, `Audition`). KEEP : `atelier.faire(x.operation)`, qui met fin à l'essai. BACK : `atelier.finirEssai()`.
- **Elle ne vaut que pour le projet dont elle vient.** Le projet change : la redemander (un `$derived` suffit). Prise plus tard, elle écrirait par-dessus ce qui a changé.
- **`null`** : rien à proposer, une tranche sans piste, ou ce qu'on demande n'a pas de sens pour cette piste. Rien ne lève d'erreur.
- **La graine** est un nombre quelconque : la tirer au hasard à chaque toucher, la garder pour redonner la même.

## Pour une piste

Toutes rendent `PropositionDeNotes | null` : `tranche` ; `longueur`, celle du motif une fois prise ; `notes`, les notes neuves et celles qui changent ; `ote`, les pas dont la note s'en va ou change (sur un kit, fût × 64 + pas). Une `NoteProposee` a son `pas`, sa `duree` en pas, sa `velocite`, et une seule de ces trois : `note` (celle qu'on entend, octave et transposition du motif comprises), `degre` (le rang de `pas.degre`) ou `fut` ; aucune pour les accords et l'arpège.

| Appel                       | Mot                            | Ce qu'elle pose                                                                                                                             |
| --------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `suggestion(p, t)`          | celui de la loi                | ce que l'app glisse d'elle-même : pour une basse, `degager` puis `repondre` ; pour une mélodie, `finir` puis `repondre` (sous deux mesures) |
| `finir(p, t)`               | `ENDS HOME`                    | la phrase redescend sur la tonique, en trois notes au plus ; sans place, sa dernière note y va                                              |
| `repondre(p, t)`            | `ANSWER`                       | la phrase une seconde fois, dont la fin rentre ; le motif double                                                                            |
| `degager(p, t)`             | `CLEARS KICK`                  | les notes qui tombent sur le kick du premier kit passent une croche plus loin                                                               |
| `idee(p, t, graine)`        | `IDEA`                         | IDEAS : une mesure neuve, dans le rôle de la piste ; un kit aussi                                                                           |
| `varier(p, t, graine, de?)` | `VARY`                         | VARY : une à trois notes changent ; sur un kit, jusqu'à sept frappes. `de` : le premier de `des(graine)`, les deux dés à montrer            |
| `doubler(p, t)`             | `ANSWER`, `ONE BAR`            | DOUBLE : `repondre` ; quand 64 pas ne suffisent plus, retour à une mesure, le reste dort. `null` pour un kit                                |
| `former(p, t, i)`           | `ARCH`, `RISE`, `FALL`, `WAVE` | les hauteurs suivent la courbe de `FORMES[i]`, le rythme reste                                                                              |
| `etirer(p, t, sauts)`       | `WIDER`, `CLOSER`              | des sauts plus grands ou plus petits, de 0 à 100                                                                                            |
| `peupler(p, t, combien)`    | `MORE NOTES`, `FEWER NOTES`    | tant de notes                                                                                                                               |
| `aerer(p, t, espace)`       | `MORE SPACE`, `LESS SPACE`     | tant de silence, de 0 à 100                                                                                                                 |

`lireLigne(p, t)` dit où en est la ligne (`forme`, `sauts`, `combien`, `espace`) : le départ des quatre derniers. La page de la maquette ne les appelle pas ; leurs mots, sauf les quatre formes, sont d'ici.

## Les accords

- `lesAccords(p)` : ceux du morceau, `{ fondamentale, qualite, nom, tension }`. La tension va de 0, la tonique, à 1, la dominante avec sa sensible : c'est ce que tire l'arc.
- `accordQuiIraitMieux(p, rang)` : l'accord à essayer à cette place sous ce que chante la mélodie pendant qu'il joue, s'il est nettement meilleur. Son mot est son nom (`C#7`) ; `accord` a sa tension.
- `accordsDuTon(p)`, `accordALaTension(p, voulue)` : la corde qu'on tire. `poserLAccord(rang, accord)` en fait l'opération.

Le renversement, l'octave et la durée de l'accord remplacé restent. Un accord proposé a trois notes, ou quatre si le morceau aime cela (`morceau.septiemes`, ou plus de la moitié de ses accords). La vraie dominante est toujours une septième : en mineur, sa sensible n'est pas dans la gamme, et c'est la seule note qui en sorte.

## Les parties

- `partieSuivante(p)` : la scène qui viendrait après la dernière (`mot` : `BREAK` ; `mesures`, son cycle ; `pistes`, les tranches qu'elle ferait jouer). La prendre l'insère, nommée « Break ». `null` après huit scènes, ou après un OUTRO.
- `quiJoueDans(p, scene)` : sa pile. `empiler(p, scene, combien)` : l'opération qui la monte ou la descend ; chaque piste entre ou sort dans l'ordre que dit l'oreille, les autres ne bougent pas.
- `lesParties(p)` : ce qu'est chaque scène, et son énergie. `clarte` et `monte` la lisent, pour un dessin.

**Ce qui reste de l'énergie de la maquette** : la part des pistes que la scène fait jouer, de 0 à 100. Un nom connu (« Drop », « Verse 2 ») dit ce qu'est la scène ; sinon elle se devine : pleine (90 % et plus), c'est un DROP, un PEAK s'il y a eu un BREAK ; plus vide que celle d'avant, un BREAK ; plus pleine, un BUILD ou un RISE. `scene.energie`, qui est celle de la batterie, n'est ni lue ni écrite. Les fûts d'une scène proposée jouent tous.

## Du projet aux lois, et retour (`passage.ts`)

Une loi ne connaît que des degrés : 0 est la tonique du C3, sept par octave.

| La piste                           | À l'aller                                                 | Au retour                         |
| ---------------------------------- | --------------------------------------------------------- | --------------------------------- |
| écrit ses notes (`motif.suit` à 0) | la note qu'on entend, dans la gamme du morceau            | `pas.note`                        |
| une basse qui suit les accords     | R, 3, 5, 7, 8, 5b : les degrés −14, −12, −10, −8, −7, −17 | `pas.degre`, le plus proche       |
| les accords, l'arpège              | le rythme seul : l'accord décide les notes                | la place, la durée, la force      |
| un kit                             | une ligne par fût, un point ou une force de 1 à 9         | `frappe.actif`, `frappe.velocite` |

- **Seuls les pas qu'une loi change s'écrivent.** Les autres restent le même objet. Une note déplacée ou redite emporte ses verrous, sa chance, son glissé ; un pas sans note garde ses verrous.
- **Une note hors de la gamme reste où elle est**, et aucune proposition n'en pose : redite par une réponse, elle entre dans la gamme.
- **Une basse** est aussi une piste qui écrit ses notes en bas du clavier (leur médiane sous E2), ou, vide, qui a un son de basse.
- **Les notes qui dormaient** après la fin du motif s'en vont si une réponse prend leur place ; annuler les rend.
- **Les durées** : la maquette a des demi-pas, le projet non. Elles s'arrondissent.
- **Les autres divisions** : le poids d'une place et la croche de `degager` se comptent en temps, pas en pas. Une idée remet le motif à la double croche.

## Là où elle s'écarte de la maquette

- Les accords et l'arpège n'ont pas de hauteur à varier : `varier` y coupe une note en deux, ou change sa force. Une idée d'arpège règle le sens et les octaves du motif. `suggestion` ne leur dit rien : redits, ils sonneraient pareil.
- La maquette monte la septième de la mélodie à la sensible sous la dominante ; le moteur joue les notes écrites. `accordQuiIraitMieux` n'y compte donc pas. Sur le morceau des planches, la réponse est la même.
- Le tri d'une variation est écrit à la main (`trierAuHasard`) : la maquette trie avec une comparaison tirée au hasard, dont l'ordre dépend du navigateur.
- Hors du mineur, les accords de la gamme, leur tension et les degrés qui sonnent partout sont une généralisation d'ici, sans témoin.

Restent dans la maquette `plaque`, `sensible` et `deplacement` : ils fabriquent les notes que son fil du son joue, ce que fait le moteur.

## Les fichiers

`lois.ts` (les lignes, les rythmes), `accords.ts`, `parties.ts` : les lois, sans projet. `gamme.ts` : les gammes et les accords, écrits ici une seconde fois, car le modèle n'importe rien de l'interface ; un essai les compare. `passage.ts`, puis `propositions.ts` : ce que l'app appelle.

Les essais : `essais/unitaires/oreille-*.test.ts`. `oreille-lois` compare chaque loi à la maquette, importée telle quelle ; `oreille-projet`, le morceau des planches ; `oreille-tirages`, mille morceaux et les cinq départs.

## Pour une section, et pour le morceau (`forme.ts`, S801)

- **`varierDans(p, section, t, graine)`** : VARY, dans une seule section. La prendre : chacune de ses `etapes`, dans l'ordre, sous un même numéro de geste (la copie, la lettre, les notes) ; `operation` les fait d'un coup, pour l'essayer. `avec` : il n'y avait plus de place, ces sections changeraient aussi.
- **`arranger(p, section)`** : ARRANGE. INTRO, BUILD, DROP, BREAK, OUTRO à la place des sections d'aujourd'hui ; le DROP est la section elle-même, et la lecture la suit (`rang`). Ce qui change d'une section à l'autre est qui joue, et le roulement. Se dessine d'après `sections`, ne s'essaie pas (`atelier.essayer` ne sait pas défaire un changement de rang) ; se prend par `atelier.faire(x.operation)`, **sans numéro de geste** : avec un numéro, « défaire » ne dirait pas au moteur où est passée la section qui joue. Ses sections repartent de leur premier pas (`morceau.repart`) quand rien de ce qu'on entend n'en change.
- **`roulement`** (S827), à la dernière mesure du BUILD : croches, croches, doubles, triples, de plus en plus fort, à la caisse, ou au premier fût qu'on y entende. Il est sur un motif à lui (`chezElle`) ; un kit qui se tait dans le BUILD n'y joue que lui (`seul`). Ses frappes portent la condition **Last** : elles ne jouent qu'au dernier passage avant la fin de la section, quelle que soit la longueur de la boucle ; en LOOP, le BUILD tourne donc sans rouler, et roule quand une autre section attend. Une frappe du motif n'est jamais remplacée. Sinon, `'kit'` (aucun kit là) ou `'place'` (ses huit lettres sont prises) : l'écran le dit.
- **`sonneDans(p, section, t)`** : fait-il entendre quelque chose là ? Une boucle plus longue que la section peut n'y passer que par des pas vides. VARY et le dé s'en servent pour ne faire taire personne.

## Le dé (`des.ts`, S827)

`jeter(p, sorte, { section, tranche, graine })` : `'rythme'`, `'accords'`, `'effets'` ou `'section'`. La même graine, sur le même morceau, redonne la même chose. Il se prend comme VARY, par ses `etapes`, sous un même numéro. `null` : rien à tirer là (le bras s'y tait, une boucle n'a pas de rythme).

| Sorte     | Ce qui change                                                                           | Ce qui reste                                                                                          |
| --------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `rythme`  | où tombent les notes, leur durée, leur force ; un kit entier                            | les hauteurs et leur ordre (celles hors de la gamme s'en vont), la longueur, la division              |
| `accords` | les accords de la section, dans sa suite à elle (`detacher`)                            | leur nombre, leurs durées, leurs octaves ; un seul accord en devient quatre                           |
| `effets`  | une couleur, un mouvement, un espace, ou deux des trois ; dans toutes les sections      | un plugin, le mixage (compresseur, pompe, EQ…), ce que mène un fil ou un verrou (`emplacementsTenus`) |
| `section` | chaque bras qui joue, d'un rythme ou d'une variation ; ses accords, trois fois sur cinq | qui joue, et les effets                                                                               |

Rien n'en sort de la gamme : ni la vraie dominante du mineur, ni un effet qui déplace une note (l'anneau, un résonateur, un vibrato large). Aucun bras qu'on entendait ne se tait.

**Mesuré** : mille tirages par sorte et mille morceaux arrangés, rejoués pas à pas par un témoin (`essais/unitaires/compose-oreille.test.ts`) ; 140 chaînes, sur un son de chacune des dix familles, entre −6,6 et +2,8 LU du son nu (`compose-oreille-moteur.test.ts`, « ATELIER_BANC=14 »).
