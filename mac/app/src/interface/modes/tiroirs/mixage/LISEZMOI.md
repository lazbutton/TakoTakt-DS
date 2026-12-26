# mixage : le tiroir, et les tranches de la bande

S107 de `mac/PLAN-COMPO.md`, et S117 pour les volets des retours et du général. Les mêmes tranches à deux endroits : le tiroir qui recouvre la bande en places (`Tiroir.svelte`, `modes.deplierLeMixage()`), et la bande elle-même quand `modes.taille.bande` vaut `'tranches'`, où le tiroir ne s'ouvre pas (`zones/pistes/Zone.svelte`). D'après `tiroir_mixage`, `tranche2`, `tranche_etroite2`, `bande_tranches` et `tranche_large` d'`outils/maquettes_compo.py` ; ses planches : `compo/CompoMixage`, `CompoMoyen`, `CompoGrand`, `CompoGrandMelodie`.

| Fichier                 | Quoi                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `Tiroir.svelte`         | la tête de la bande, une tranche par piste, les places libres, les retours et le général                                             |
| `Piste.svelte`          | la tranche d'une piste, en une colonne (le tiroir) ou en deux (la bande d'une grande fenêtre)                                        |
| `Bus.svelte`            | un retour, ou le général : M et S, sa chaîne, son long fader et ses niveaux                                                          |
| `Sorties.svelte`        | le filet, les deux retours, le général ; lequel a son volet ouvert, et Échap                                                         |
| `Volet.svelte`          | le cadre d'un volet : son titre, sa croix, à gauche de sa tranche                                                                    |
| `VoletDuRetour.svelte`  | l'écho : calé ou libre, temps, retour ; la réverbe : lieu, durée ; pano et largeur                                                   |
| `VoletDuGeneral.svelte` | ce qui sort, puis le plafond, la largeur, le limiteur, le continu                                                                    |
| `CeQuiSort.svelte`      | l'intensité et sa courbe, la crête, ce que retient le limiteur, la largeur mesurée                                                   |
| `recente.svelte.ts`     | l'intensité de la dernière minute, le temps où le volet est ouvert                                                                   |
| `PanoEtLargeur.svelte`  | le pano et la largeur d'une piste au même endroit                                                                                    |
| `Effets.svelte`         | la chaîne d'une tranche : poser, couper, déplacer, retirer ; « +2 » quand elle ne tient pas                                          |
| `futs/`                 | le mixage d'un kit (S324) : `LesFuts` (la rangée), `Fut`, `Kit` ; « Tracks \| Drums » de la tête, `futs.mixage`, `modes.mixeLesFuts` |
| `mesures.ts`            | ce que mesurent les tranches, sans écran : la course des faders, les lignes, la place du spectre                                     |
| `vue.ts`                | sa vue (`Mixage`) ; celles de la bande en tranches sont dans `zones/pistes/vue.ts`                                                   |

Ses textes : `textes/simple-bande.ts` (S214), `textes/compo-mixage.ts`, `textes/compo-sorties.ts` pour les volets, et ceux de la chaîne et des molettes, qui sont à `textes/mixer.ts`. Ses essais : `essais/app/simple-bande.test.ts` (hors Expert), `compo-mixage.test.ts` et `compo-sorties.test.ts` (Expert allumé) ; `minute.test.ts`.

## Ce qu'elles font

- **Hors Expert** (S214), une tranche n'a que son nom, ses deux envois, son pano, son long fader, M et S : la chaîne d'effets, la lettre de la largeur (le pano seul reste) et les volets des retours et du général ne sont pas là, ni rien de ce qui ne se calculerait que pour eux (`mesurerEnColonne` et `mesurerBus` prennent « sans chaîne »). Le nom d'un retour ou du général n'est alors qu'un nom. Le fader d'une colonne prend la place de la chaîne. Dans une grande bande, le spectre n'est pas une commande : il ne se montre ni ne se calcule. Quitter Expert referme le volet ouvert, qui ne revient pas avec lui. Tout ce qui suit dit ce qu'il y a en Expert.
- **Une tranche de piste** : toute la piste comme à sa place (`zones/pistes/gestes.ts` pour couper et écouter seule, `bande.fader(place)` pour le long fader, qui suit « Les faders » : volumes, panos, envois, macros), plus sa chaîne, les envois à l'écho et à la réverbe, et le pano. Son haut est son bouton : un clic la choisit, en Live la coupe ; le motif, le spectre et les vides aussi. Dans la bande, un clic droit ouvre le menu de la piste partout sur la tranche. Un contrôleur qui tient un fader (`bande.tenus`, de 0 à 7, 8 pour le général) en cerne la poignée.
- **Une tranche de fût** (`futs/Fut.svelte`) : comme celle d'une piste, son bouton est sur son nom et le reste, hors de ce qui s'y règle, se touche comme lui. Sur toute la hauteur, son milieu passait sous le fader dans une petite fenêtre. Sous 108 de large, ses molettes se serrent.
- **La chaîne** : les gestes sont ceux de `modes/tiroirs/mixage/pieces/chaine.ts`. Un clic sur une pastille ouvre couper, monter, descendre, retirer, et « Ouvrir dans Sculpter » (le tiroir du son, à ses effets) ; au clavier, Suppr retire, Option ↑ ↓ déplace. Ce qui ne tient pas dans la hauteur se range derrière « +2 » : rien ne défile ni ne se coupe à moitié.
- **Les retours et le général** : les gestes de `modes/tiroirs/mixage/pieces/gestes.ts`. Le général a son limiteur en pastille. Le « + » se montre au survol, dans le coin : les planches n'en montrent pas.
- **La bande** : le motif, le spectre et la courbe des égaliseurs, puis la chaîne et les molettes à gauche, le fader à droite. Sous 178 de large (une fenêtre étroite et haute, 1180 × 1100 par exemple), elle prend la forme du tiroir.
- **Le spectre** ne se montre que si 70 points de haut lui restent : 150 à 2560 × 1440 avec deux effets, 89 à 2560 × 1300, jamais à 1920 de large, où les molettes s'empilent. Le moteur ne le calcule que ce temps-là (`regarder`).

## Les plugins dans la chaîne (S223)

En tête de ce que propose le « + », « Your plugins… » ouvre `ListeDePlugins.svelte` : ceux du Mac, par éditeur, avec une recherche où reste le curseur (↑ ↓ vont de l'un à l'autre, Entrée pose). Un menu de deux cents lignes aurait enterré les effets de l'app : la liste est une marche plus loin. L'ouvrir demande la liste au moteur ; la toute première fois il fait se présenter chaque plugin, et le bas de la liste dit où il en est.

Un plugin posé est une pastille comme une autre, avec « Open » en tête de son menu ; son voyant est éteint tant qu'on ne l'entend pas (`data-plugin` dit où il en est). `EtatDePlugin.svelte` (« Open », et une phrase) sert à la rangée d'« Essentials » et à la page Effets. La page Effets a la même liste.

## Les volets des retours et du général

Leurs tranches n'ont la place que d'une chaîne et d'un fader ; ce qui se réglait et se lisait à Mixer est dans un volet que **leur nom** ouvre et ferme. Il s'ouvre à gauche de sa tranche, par-dessus ses voisines, le même dans le tiroir et dans la bande, sans jamais sortir du mixage. Au repos, un petit signe dans la marge du nom dit qu'il s'ouvre : rien d'autre ne change.

- **Un seul à la fois**, et il reste ouvert pendant qu'on mène un fader ou qu'on choisit une piste : on lit l'intensité en mixant. Son nom, sa croix ou Échap le ferment (Échap ferme le volet, puis le tiroir) ; il s'en va avec le tiroir.
- **Les réglages** sont les molettes et les bascules de `modes/tiroirs/mixage/pieces/` (`Rond`, `Bascule`), sur les mêmes adresses. « Calé | Libre » est `echo.synchro` : la molette du temps mène alors `echo.temps_pas` ou `echo.temps`. Un retour sans son effet propose de le poser.
- **La courbe** : le morceau quand il joue (`modes/tiroirs/mixage/pieces/trace.svelte.ts`) ; en Compo, où l'on joue la boucle, la dernière minute, une case par demi-seconde. Elle repart de rien à chaque ouverture.
- **Ce qui se calcule** : fermé, le volet n'existe pas, n'écoute rien et ne dessine rien. Le moteur, lui, mesure l'intensité, la crête et la baisse du limiteur en permanence (dans `niveaux` et `baisses`) : `ecoute` ne commande que les sondes et les spectres, que ces volets ne demandent pas.
- **Ce qu'il cache** : à 1440 × 900, la moitié de la place 8 et le haut des retours sous le volet du général ; leurs faders restent à portée dans le tiroir, pas dans la bande.

**La largeur d'une piste** : `PanoEtLargeur.svelte`, à la place de la molette de pano de `Piste.svelte`. Une lettre au coin, au survol, échange le pano et la largeur ; elle reste visible quand la largeur n'est pas à 100 %.

## Ce qu'elles coûtent

À 2560 × 1440, une note posée par image coûte 2,4 à 2,5 ms, la bande en tranches, pour 2,0 à 2,2 repliée (S113 ; 4,2 à 4,3 et 3,5 à 3,7 avant elle, à la même charge). Ce qu'il a fallu : une tranche est un bloc à part (`contain: layout`), que le navigateur garde dessiné ; ses mesures (`large`, `course`…), que la bande calcule d'après la chaîne la plus longue, donc d'après le projet, sont relues une seule fois par `pose` au lieu de réveiller chaque diode et chaque molette ; son motif a son propre `pose`. Restent les diodes des retours et du général (`Bus.svelte`), qui se réveillent encore à chaque note. Ce qui s'ajoute à une tranche passe par `pose`. Le détail et l'essai : `zones/grille/LISEZMOI.md`, « Le calcul par image ». Les volets des retours et du général, et la largeur d'une piste, n'y ajoutent rien (S117).

## Ce que les planches ne montrent pas

M et S sur les retours et le général ; « +2 » ; la forme en une colonne d'une bande étroite. Le tiroir n'a ni menu de piste ni glissé (la bande les a) : on replie pour les retrouver. Restent à Mixer seulement : le spectre et la courbe d'égaliseur des retours et du général, la crête tenue des pistes et des retours. L'export est dans la barre.

## Les écarts mesurés (24 décembre 2026)

| Vue (planche)                                    | Zone                    | Pixels différents |
| ------------------------------------------------ | ----------------------- | ----------------- |
| `Mixage` (`compo/CompoMixage`)                   | le tiroir, 1408 × 574   | 0,33 %            |
| `PistesMoyen` (`compo/CompoMoyen`)               | la bande, 1888 × 415    | 0,90 %            |
| `PistesGrand` (`compo/CompoGrand`)               | la bande, 2520 × 575    | 0,56 %            |
| `PistesGrandMelodie` (`compo/CompoGrandMelodie`) | la bande et ses repères | 0,74 %            |

Ce qui reste : M et S des retours, « 6/16 » au lieu de « Ruban » (le registre n'a pas d'écho « ruban »), les diodes des molettes (15 au lieu de 13, celles de `modes/tiroirs/mixage/pieces/Rond.svelte`).
