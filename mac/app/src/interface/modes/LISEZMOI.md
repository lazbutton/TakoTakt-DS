# modes : la fenêtre à deux modes, et comment s'y poser

La fenêtre de `mac/PLAN-COMPO.md` : deux modes (Compo, Live), trois zones dans chacun, des tiroirs qui se déplient par-dessus, une mise en page qui suit la taille de la fenêtre. D'après `regler`, `barre2` et `fenetre2` de `outils/maquettes_compo.py`. C'est la seule fenêtre ; celle des quatre lieux, d'avant elle, a été retirée (S115).

Ce fichier doit suffire pour poser une zone, un tiroir, une feuille, une vue, leurs textes et leur essai **sans modifier aucun fichier commun**. Une fiche de `mac/PLAN-SIMPLE.md` (S200 et après) lit d'abord « Au plus simple », juste en dessous des fichiers : cacher derrière Expert, écrire ses textes, nommer son essai, se faire décrire par l'aide.

| Fichier                                           | Quoi                                                                                        |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `Fenetre.svelte`                                  | la fenêtre entière : la barre, les zones à leur place, le tiroir, les feuilles, les touches |
| `Barre.svelte`, `Manettes.svelte`                 | le projet, annuler, COMPO \| LIVE, lire, garder ●, la position, le tempo, la tonalité, etc. |
| `../etat/original.svelte.ts`                      | « DS original », au menu d'un morceau de la DS : la console joue à la place de l'Atelier    |
| `aide/Aide.svelte`                                | la ligne d'aide de la barre (S216) : trouvée seule, comme une zone                          |
| `taille.ts`                                       | `taille(w, h)` : la mise en page d'une fenêtre, un seul calcul pour tous                    |
| `clavier.ts`                                      | ⌃Tab : d'une partie de la fenêtre à l'autre ; le focus rendu par un tiroir, une feuille     |
| `trouver.ts`, `feuilles.ts`                       | trouvent les zones, les tiroirs, l'aide, les feuilles ; ce qui n'est qu'à Expert            |
| `vues.ts`, `vue.ts`                               | ce qu'est une vue, les 17 planches et leur taille ; les vues de la fenêtre (l'exemple)      |
| `teintes.css`                                     | la teinte de plus : `--ambre`                                                               |
| `../etat/modes.svelte.ts`                         | `modes` : le mode, le tiroir, la taille, « Voir », « Expert »                               |
| `../../modele/huit.ts`                            | les huit noms des molettes, d'un instrument et d'un kit                                     |
| `../composants/grille/`                           | les éléments, dont cinq neufs (son `LISEZMOI.md`)                                           |
| `../galerie/compo/`                               | la fenêtre devant un faux moteur, le morceau des planches, la planche des places            |
| `../../../essais/app/compo.ts`, `compo-*.test.ts` | ouvrir la fenêtre dans un essai, à la taille qu'on veut ; les essais                        |
| `../../../essais/unitaires/compo-socle.test.ts`   | la taille contre `donnees.json`, l'état, le morceau, les règles de `modes/`                 |

## Au plus simple (S200 et après)

Le plan `mac/PLAN-SIMPLE.md` allège l'écran sans rien retirer du code. Quatre règles, les mêmes pour toutes ses fiches ; le socle (S200) les pose, `essais/unitaires/simple-socle.test.ts` et `essais/app/simple-socle.test.ts` les tiennent.

### 1. Cacher derrière « Expert »

`modes.expert` (`etat/modes.svelte.ts`) : faux au premier lancement, gardé avec l'app (`localStorage`, clé `modes.expert`), jamais avec le morceau, ni dans l'annulation. L'utilisateur le change par l'interrupteur de la barre, par Présentation › Expert, ou par ⌥⌘E ; l'app l'annonce.

```svelte
<script lang="ts">
  import { modes } from '../../../etat/modes.svelte';
</script>

{#if modes.expert}
  <Volet />
{/if}
```

- **`{#if modes.expert}`, rien d'autre.** Jamais `display: none`, `hidden`, `inert`, une classe ou `[data-expert]` dans une feuille de style (un essai le refuse) : ce qui est caché ne doit prendre ni focus, ni calcul, ni place. Ce que tu caches ne se retire pas du code, et se montre à l'identique quand Expert revient.
- **Ce qui ne se calcule que pour lui** se garde de même : `const chaine = $derived(modes.expert ? lourd() : null)`, un `regarder(…)` posé dans le composant caché plutôt que dans son parent.
- **Le focus** : si ce qu'Expert cachait avait le focus au clavier, la fenêtre le rend à l'interrupteur ; rien à faire dans une zone.
- **Un tiroir ou une feuille qui ne sont qu'à Expert** le disent dans leur fichier, à côté de `pleine` : la fenêtre les referme quand on le quitte, et ne les laisse pas s'ouvrir sans lui (`tiroirExpert` de `trouver.ts`, `feuilleExperte` de `feuilles.ts`). Ce qui les ouvrait se cache de son côté, par `{#if modes.expert}`.

  ```svelte
  <script lang="ts" module>
    export const expert = true;
  </script>
  ```

- **Le changer en code** : `modes.basculerExpert()` (ce que fait l'utilisateur : il s'annonce) ; `modes.mettreExpert(oui)` sans rien dire (un essai, la galerie). `data-expert="oui"` ou `"non"` sur la fenêtre le dit aux essais, et à eux seuls.
- **Un essai d'aujourd'hui qui touche ce que tu caches allume Expert d'abord** ; il ne se retire pas, il ne s'affaiblit pas (voir « Dans un essai »).

### 2. Écrire ses textes

- **En anglais**, d'après le glossaire de `mac/PLAN-SIMPLE.md` (la colonne de gauche ne se lit plus nulle part), le point pour les décimales, la ponctuation collée (« Expert on: every control », pas « on : »). Le code, les commentaires et ce fichier restent en français.
- **Dans un fichier à soi** : `textes/simple-<fiche>.ts` (`simple-depart.ts`, `simple-bande.ts`… ; `textes/simple.ts` est celui du socle). Seules S204 et S205 modifient un fichier de textes qui existe, et n'en changent que les valeurs : une clé ne change ni de nom ni de forme. Une commande de menu de plus va pourtant dans `textes/menus.ts` (`COMMANDES`, à la fin) : le processus principal le lit.
- Aucun mot dans un `.svelte` (`compo-socle` le refuse), aucune lettre accentuée dans un `textes/simple*.ts` (`simple-socle` le refuse).
- **Les huit molettes** ont leurs noms dans `src/modele/huit.ts` (ils s'importent de `modele`) : `HUIT_D_UN_INSTRUMENT` (Cutoff, Reso, Drive, Noise, Vibrato, Decay, Width, Space) et `HUIT_D_UN_KIT` (Tune, Tone, Drive, Noise, Snap, Decay, Width, Space), dans l'ordre des molettes ; `lesHuit(kit)` ; `suitLesHuit(noms, kit)` dit si les macros d'un son portent ces noms dans cet ordre. Ne les récris nulle part.

### 3. Nommer et passer son essai

- `essais/app/simple-<nom>.test.ts` pour l'app entière ou la galerie (`simple-depart`, `simple-bande`…), `essais/unitaires/simple-<nom>.test.ts` sans fenêtre.
- **Un élément se trouve par sa constante de texte** (`c.toucher(SIMPLE.expert.nom)`, `[aria-label=${s(T.ouvrir)}]`) ou par un attribut `data-…`, **jamais par un mot écrit en dur** : S204 et S205 changent les mots pendant que tu écris.
- **Expert dans un essai** : `ouvrirCompo(nom, taille, { expert: true })` (ou `ouvrirLaGrille(nom, { expert: true })`, `ouvrirCompoDuo`) l'ouvre allumé ; `c.expert(oui)` le change en cours de route, sans annonce, et attend que la fenêtre ait suivi ; `(await c.ou()).expert` le lit. Dans la galerie : `etat: { expert: true }` dans un `vue.ts` (sans rien, la vue s'ouvre éteinte, même après une vue qui l'avait), ou `window.compo.modes.mettreExpert(true)`.
- **Les planches ne jugent plus** : `compo-vues` et `grille-vues` relèvent toujours l'écart de chaque zone (`mac/build/ecarts-compo.txt`, `ecarts-grille.txt`, un « ! » devant ce qui passe la tolérance d'avant) et n'échouent plus sur lui. Ton écran se photographie aux six tailles et se regarde : `node outils/galerie.ts --compo <début>`, ou `g.photographier` dans ton essai, comme le fait `simple-socle` pour la barre.

**Ménager la machine** (consigne de l'utilisateur, 25 décembre 2026 ; elle passe avant ta fiche). Une douzaine de sessions travaillent sur dix cœurs :

- **N'essaie que ce qui touche tes fichiers.** La passe entière (`make -C mac essais`, `essais-app`, un Vitest sans nom de fichier) ne se fait qu'une fois, à la fin du plan, par S230 : elle n'est dans le « Fini quand » d'aucune autre fiche. Dis dans ton message de fin ce que tu as passé et ce que tu n'as pas passé.
- **Deux fils au plus** : `npx vitest run <tes fichiers> --maxWorkers=2` ; `FILS=2` pour un `make -C mac …`. Un essai qui ouvre l'app ou la galerie (`essais/app/`) : **un fichier à la fois**, `--maxWorkers=1`. Jamais de mode watch, jamais deux suites lancées ensemble.
- **Une seule app à la fois**, et rien ne reste derrière toi : `afterEach(toutFermer)`, puis `ps` ; n'arrête que ce que tu as lancé, par son numéro.
- **Un essai qui ouvre l'app ou la galerie passe par une des trois files de l'Atelier** (depuis le 25 décembre 2026 à 16 h 05), `takotakt-atelier-1.verrou`, `-2` ou `-3` selon ta consigne : trois apps au plus à la fois sur la machine. Les types et les essais sans fenêtre partent directement, à deux fils. Une compilation du moteur garde `takotakt-essais.verrou`. Sans `taskpolicy -b`. Si un verrou n'arrive pas en une heure, relance une fois, puis dis-le et arrête-toi là.

  ```sh
  lockf -k -t 3600 "${TMPDIR:-/tmp}/takotakt-atelier-1.verrou" \
    env ATELIER_ESSAIS=app npx vitest run essais/app/simple-<nom> --maxWorkers=1
  npm run verifier
  ```

- **Un échec sous la charge** (un délai dépassé, pas une attente fausse) se repasse une fois, seul, avant de conclure, et se dit ; il ne s'affaiblit pas. Ce qui compte le temps réel (`make -C mac cadence`) se laisse au pilote.
- **Un changement de texte ou de style ne se teste pas.** Pas de paquet (`make -C mac paquet`, `essais-paquet`, electron-builder). Pas de sous-agent qui lance des essais.
- Si ton écran change ce que d'autres essais touchent (tu caches derrière Expert un élément qu'ils cherchent), passe ceux-là aussi, un à un : `grep -l` sur son `aria-label` ou sa constante de texte te dit lesquels.

### 4. Se faire décrire par l'aide

La barre garde une place à la ligne d'aide (`aide/Aide.svelte`, S216), entre la tonalité et l'interrupteur : tout ce qui reste de la part de droite, coupé s'il dépasse ; elle ne déplace rien. À 1250 de large et en dessous elle n'est pas posée du tout.

- **Rien à faire pour être décrit** : la ligne reconnaît les éléments à leur sorte (un réglage par `data-reglage`, un pad, une place, une case de scène, un fader, un bouton par son `aria-label`). Donne donc un `aria-label` juste à tout ce qui se touche.
- **Un élément neuf qui a des gestes à lui** porte `data-aide="<clé>"`, et sa ligne va dans ton fichier de textes, sous un export nommé `AIDE` : les fiches ne se voient pas, c'est par lui que S216 te trouve (`lignesDAide()` de `trouver.ts` les ramasse dans tous les `textes/simple*.ts`).

  ```ts
  // textes/simple-grille.ts
  export const AIDE = {
    'grille-idee': 'Idea · hover: listen · click: write · Enter: write',
  } as const satisfies Record<string, string>;
  ```

  La clé commence par le nom de ta fiche (`grille-…`, `bande-…`) : deux fiches ne peuvent pas prendre la même, un essai le refuse. La ligne dit d'abord ce qu'est l'élément, puis ses gestes, séparés par « · », le geste avant les deux-points ; l'essentiel en premier, la place est courte (le tableau plus bas).

- **Chaque geste écrit est vrai** : ton essai le joue.

| Fenêtre     | La place de l'aide, sans contrôleur | Les deux contrôleurs branchés |
| ----------- | ----------------------------------- | ----------------------------- |
| 1180 × 760  | pas posée                           | pas posée                     |
| 1440 × 900  | 221                                 | 96                            |
| 1680 × 1050 | 341                                 | 216                           |
| 1920 × 1080 | 461                                 | 336                           |
| 2560 × 1345 | 781                                 | 656                           |
| 2560 × 1440 | 781                                 | 656                           |

En pixels, mesuré le 25 décembre 2026 par `essais/app/simple-socle.test.ts`, qui l'écrit dans `mac/build/simple-barre.txt` ; un nom de morceau plus long n'y change rien (c'est la part de gauche qui se coupe). **Sur le portable, les deux contrôleurs branchés, il ne reste que 96 pixels** : la ligne doit dire l'essentiel d'abord, et se couper proprement.

## Les noms

```
src/interface/
  modes/zones/<nom>/Zone.svelte       grille, son, pistes (Compo) ; scenes, live, pistes (Live)
  modes/tiroirs/<nom>/Tiroir.svelte   mixage, son, accords
  feuilles/<nom>/Feuille.svelte       comme aujourd'hui (../modes/CADRE.md, « Poser une feuille »)
  <dossier>/vue.ts                    ce qu'il compare à sa planche : il exporte VUES_COMPO
  textes/<fiche>.ts                   ses textes (textes/simple-<fiche>.ts pour une fiche de PLAN-SIMPLE)
essais/app/compo-<nom>.test.ts        ses essais (essais/app/simple-<nom>.test.ts pour une fiche de PLAN-SIMPLE)
```

## Ouvrir la fenêtre

C'est la seule fenêtre : `App.svelte` la montre. Les réglages gardés à l'app d'avant elle (`fenetre`, `fenetre.choisie`) ne se lisent plus.

## Poser une zone

Écrire `zones/<nom>/Zone.svelte`. C'est tout : `trouver.ts` la trouve. Tant qu'elle manque, un mot tient sa place.

**Sa place** vient de `modes.taille.zones[nom]`, en pixels depuis le coin de la fenêtre ; la fenêtre l'y pose, un essai la vérifie aux six tailles de `mac/maquettes/compo/donnees.json` :

| Fenêtre     | `grille`, `scenes`    | `son`, `live`          | `pistes`               | La bande |
| ----------- | --------------------- | ---------------------- | ---------------------- | -------- |
| 1180 × 760  | 820 × 496 à (16, 66)  | 316 × 496 à (848, 66)  | 1148 × 170 à (16, 574) | places   |
| 1440 × 900  | 1080 × 636 à (16, 66) | 316 × 636 à (1108, 66) | 1408 × 170 à (16, 714) | places   |
| 1680 × 1050 | 1320 × 786 à (16, 66) | 316 × 786 à (1348, 66) | 1648 × 170 à (16, 864) | places   |
| 1920 × 1080 | 1528 × 571 à (16, 66) | 348 × 571 à (1556, 66) | 1888 × 415 à (16, 649) | tranches |
| 2560 × 1345 | 2114 × 761 à (20, 70) | 392 × 761 à (2148, 70) | 2520 × 480 à (20, 845) | tranches |
| 2560 × 1440 | 2114 × 761 à (20, 70) | 392 × 761 à (2148, 70) | 2520 × 575 à (20, 845) | tranches |

La barre fait 52 de haut ; la marge de la fenêtre 14 en haut, 16 sur les côtés et en bas, 12 entre deux zones (18, 20 et 14 à partir de 2400 de large). Une zone est une carte : fond `--facade`, coins de 14 (`<Carte>`). Le fond de la fenêtre est `--ecran`. Rien ne défile : une zone se dessine dans la place qu'elle reçoit.

```svelte
<script lang="ts">
  import { Carte } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { modes } from '../../../etat/modes.svelte';

  const t = $derived(modes.taille); // jamais lue une fois pour toutes : la fenêtre se tire
  const tranche = $derived(atelier.piste);
</script>

<Carte souple marge="16px 20px 14px 16px">…</Carte>
```

- Sa racine prend la place qui reste : `<Carte souple>`, ou `flex: 1; min-height: 0; min-width: 0`. Son parent est une colonne souple, à la taille exacte de la zone.
- **Aucune zone ne refait le calcul de la taille** : la largeur d'un pad, le nombre de mesures, la forme de la bande se lisent dans `modes.taille` (voir « La taille »).
- **La bande des pistes est la même zone dans les deux modes** (`pistes`) : elle n'est pas refaite quand on passe de Compo à Live ; elle lit `modes.mode` pour ce que fait un clic sur une place.
- **La teinte** : `--piste` est posée sur la fenêtre (`modes.teinte`) : celle de la piste choisie en Compo, rose en Live. Tout élément la prend ; `style={enTeinte('ambre')}` la change pour une place. Elle vient encore de la tranche (`TRANCHES`) : avec le modèle à huit pistes (S101), elle viendra du projet, à cet endroit seulement.
- **Les teintes** : celles de `../modes/CADRE.md`, et de plus `--ambre`. Aucune couleur en dur (un essai le refuse) ; un mélange s'écrit `color-mix(in srgb, var(--piste) 34%, var(--panneau))`.

## Poser une pièce d'un kit

L'écran de la batterie (`mac/PLAN-BATTERIE.md`, S300 et après). Quand la piste choisie est un kit (`aUnKit(p, tranche)`), `modes.zones` met des zones à la place de celles de tous, à la même place exactement :

| Zone d'un kit                             | À la place de | Se montre quand                                                         |
| ----------------------------------------- | ------------- | ----------------------------------------------------------------------- |
| `zones/futs/` (posée par S300)            | `grille`      | la piste choisie est un kit, et `zones/futs/lignes/Piece.svelte` est là |
| `zones/fut/Zone.svelte` (le panneau)      | `son`         | la piste choisie est un kit                                             |
| `zones/scenes-futs/Zone.svelte` (le Live) | `scenes`      | `futs.scenes`, et la batterie de la tranche 4 est là                    |
| `zones/live-futs/Zone.svelte`             | `live`        | `futs.panneau`, et la batterie de la tranche 4 est là                   |

Un fichier qui manque laisse la zone d'aujourd'hui : rien n'est à inscrire. `modes.enFuts` dit que le centre est celui d'un kit.

**Le centre est fait de pièces** : `zones/futs/<pièce>/Piece.svelte`, où la pièce est `tete`, `lignes`, `loupe`, `pied`, `kits` ou `forme`. Elle se trouve seule ; tant qu'elle manque, sa place reste vide. Elle ne reçoit aucune propriété : son parent est une boîte en colonne souple, à la taille exacte de `modes.taille.futs.pieces[<pièce>]` ; elle lit le reste dans `modes.taille.futs` et `futs`. Rien ne la coupe : une poignée peut déborder d'un pixel ou deux. `modes/zones/futs/Zone.svelte` ne se modifie pas.

| `futs.vue` | Les pièces montrées, de haut en bas                         |
| ---------- | ----------------------------------------------------------- |
| `'lignes'` | `tete`, `lignes` (et les numéros des pas), `loupe`, `pied`  |
| `'kits'`   | `tete`, `kits` (la place des lignes et de la loupe), `pied` |
| `'forme'`  | `tete`, `lignes` (tassées), `forme`, `pied`                 |

```ts
const t = modes.taille.futs; // en pixels, depuis l'intérieur des marges de la zone
t.pieces.loupe; // { x, y, largeur, hauteur } : la place de chaque pièce
t.pas; // { x, y, largeur, hauteur } : les pas des huit lignes ; t.pas.x vaut aussi pour la loupe et la forme
t.pad; // [largeur, hauteur] d'un pas ; debutDuPas(i, t.pad[0]) : où il commence, compté de t.pas.x
(t.ecartDesLignes, t.mesures, t.padsDesFuts); // 5 ou 3 ; 1, 2 ou 4 ; 156 ou 190 (la colonne de gauche)
(t.niveaux, t.numerosY, t.forme); // la colonne de droite ; les numéros ; les lignes sont tassées
```

**L'état** est `futs` (`etat/futs.svelte.ts`, dont l'en-tête dit tout) : `futs.choisi`, `futs.choisir(f)`, `futs.toucher(f, { entendre, force })`, `futs.vue`, `futs.voie`, `futs.onglet`, `futs.epingles` et `futs.epingler(f)`, `futs.scenes`, `futs.panneau`, `futs.teinte(f)`. La frappe tenue est `lieux.pasTenu` (`rangee` : le fût), les frappes choisies `ecriture.choisis` (fût × 64 + pas) ; la première mesure montrée, `ecriture.premiere`. Choisir un autre fût lâche la frappe tenue et ramène le panneau au fût.

**La teinte d'un fût** : `style={enTeinte(futs.teinte(f))}` sur ce qui est à lui, puis `var(--piste)` ; dans une toile, `teintes.piste`, ou `teintes.grave`, `medium`, `aigu`.

**Les textes** : `textes/futs-<fiche>.ts`, en anglais, avec `AIDE` (des clés `futs-…`) ; les noms des fûts et des voies sont dans `textes/futs.ts` (`FUTS.nom(f)`, `FUTS.voies`). **Les essais** : `essais/unitaires/futs-<nom>.test.ts`, `essais/app/futs-<nom>.test.ts`, qui ouvre l'app par `ouvrirFuts(nom, taille)` d'`essais/app/futs.ts` ; le morceau des planches `batterie/…` est `morceauDesFuts()` (`galerie/futs/morceau.ts`).

## La taille : `modes.taille`

`taille(w, h, { voir, replie })` de `taille.ts`, une fonction pure : la règle de `regler()` des maquettes, recopiée. La fenêtre la mesure à son arrivée et chaque fois qu'on la tire (`modes.mesurer`) ; la mise en page se dessine dans l'image même où la taille change.

```ts
const t = modes.taille;
t.mesures; // 1, 2 ou 4 : les mesures que la grille montre en pads
t.tiennent; // celles qui tiennent d'elles-mêmes (un pad de 34 au moins)
t.rouleau; // les mesures demandées ne tiennent pas en pads : les montrer en rouleau, dans la même grille
t.pad; // [largeur, hauteur] d'un pad, pour huit rangées (64 × 60 au plus)
t.grille; // [largeur, hauteur] de la grille, sans les noms de ses rangées
(t.ecartPad, t.ecartTemps, t.ecartMesure); // 5, 7, 16 ; debutDuPas(i, t.pad[0]) : où commence le pas i
t.nomsDesRangees; // 84, ou 96 dans une grande fenêtre
t.mesure; // [116, 40] ou [150, 44] : une mesure du motif, sous la grille
t.voieDeLaForce; // la force des pas sous la grille (1300 de haut au moins)
t.panneauDuSon; // 316, 348 ou 392
(t.bande, t.hauteurBande); // 'places' (170) ou 'tranches' (ce qui reste, 410 au moins)
(t.place, t.motif); // [150, 112], [94, 28] à 1440 : une place, son motif en petit
(t.tranche, t.retour, t.general); // dans la bande en tranches : 187, 78, 116 à 1920
t.grand; // 2400 de large au moins : les mesures des grandes fenêtres
(t.marge, t.margeHaut, t.ecart, t.rangDuHaut);
(t.zones.grille, t.tiroirs.mixage); // { x, y, largeur, hauteur }
```

- **« Voir 1 · 2 · 4 »** : `modes.voirMesures(4)`, `modes.voirMesures(null)` pour celles qui tiennent ; `modes.voir` dit ce qu'on a demandé. Demandées, des mesures se montrent en pads tant qu'un pad garde 20 de large (`PAD_QUI_SE_TOUCHE` : les planches n'en donnent que deux repères, 23 se touche sur `compo/CompoGrandQuatre`, 7 non sur `compo/CompoQuatre`) ; en dessous, `t.rouleau` est vrai et la mise en page reste celle des mesures qui tiennent. Le choix est à l'app (`localStorage`).
- **Les tranches dans la bande** : dès que la fenêtre laisse 410 de haut au mixage sans aplatir les pads, `t.bande` vaut `'tranches'`. `modes.replierLeMixage()` la remet en places (la grille prend la hauteur), `modes.deplierLeMixage()` la rend.
- **Tout grossir** (S113 ; ⌘ +, ⌘ −, ⌘ 0) : l'app change le zoom de la page (`../../principal/LISEZMOI.md`, « La fenêtre »), et `window.innerWidth` rapetisse d'autant : à 150 %, une fenêtre de 2560 × 1440 se met en page comme une de 1706 × 960. Rien n'est à prévoir dans une zone, tant qu'elle ne lit que `modes.taille` et des pixels de la page. L'app refuse un cran qui passerait sous 1180 × 760 ; en dessous, la mise en page resterait celle de 1180 × 760.

## Où l'on est : `modes`, et `lieux`

```ts
import { modes } from '../../../etat/modes.svelte';

modes.mode; // 'compo' | 'live'                modes.aller('live'), modes.basculer()
modes.zones; // les trois zones du mode
modes.tiroir; // le tiroir déplié, ou null     modes.ouvrirTiroir('son'), fermerTiroir(), basculerTiroir('accords')
modes.mixageDeplie; // dans son tiroir, ou dans la bande d'une grande fenêtre
modes.deplierLeMixage(); // « Mixage » : le tiroir, ou les tranches si la fenêtre a la hauteur
modes.replierLeMixage(); // « Replier »
modes.couverte('grille'); // le tiroir déplié recouvre-t-il cette zone ?
```

- Le mode se garde avec le projet (`modes.mode`, par `etat/garder.ts`) ; « Voir », la bande repliée et « Expert » (`modes.expert`, « Au plus simple ») sont à l'app. Le tiroir n'est gardé nulle part.
- Changer de mode replie le tiroir, lâche le pas tenu et finit un essai de son.
- **`lieux`** porte ce que les feuilles et les contrôleurs lisent : `lieux.feuille`, `lieux.ouvrir('sons')`, `lieux.fermer()`, `lieux.pasTenu`, `lieux.tenir(…)`, `lieux.mesure`, `lieux.regarder(…)`, `lieux.accord`, `lieux.choisirAccord(…)`, `lieux.manettes`. **La piste choisie est `atelier.piste`** (sa tranche) ; la choisir : `lieux.choisirPiste(tranche)`. La zone du son dit quelle feuille des sons elle veut (`lieux.ouvrir('sons')` ou `'sons-complet'`).
- Lire et changer le projet : `CADRE.md`, « Lire et changer le projet ».

## Poser un tiroir

Écrire `tiroirs/<nom>/Tiroir.svelte`, et l'ouvrir par `modes.ouvrirTiroir('<nom>')`. Un seul à la fois. La fenêtre le pose à sa place, lui donne son fond (`--facade`, coins de 14, son filet, son ombre), et le replie sur Échap, sur un clic dans ce qu'il assombrit, ou quand on change de mode.

| Tiroir    | Sa place (`modes.taille.tiroirs`)                           | À 1440 × 900           | Ce qu'il recouvre |
| --------- | ----------------------------------------------------------- | ---------------------- | ----------------- |
| `mixage`  | en bas, toute la largeur, 574 de haut (`compo/CompoMixage`) | 1408 × 574 à (16, 310) | les trois zones   |
| `son`     | le rang du haut : la grille et le son                       | 1408 × 636 à (16, 66)  | la grille, le son |
| `accords` | la place de la grille                                       | 1080 × 636 à (16, 66)  | la grille         |
| un autre  | le rang du haut                                             |                        |                   |

- **Ce qu'un tiroir recouvre s'assombrit et ne se touche plus (`inert`) ; le reste vit** : sous le son en grand, on choisit encore une piste dans la bande ; sous les accords, on règle encore les macros.
- Le tiroir du mixage n'existe que là où la bande est en places : `modes.ouvrirTiroir('mixage')` ne fait rien quand elle porte les tranches. Passer par `modes.deplierLeMixage()` et `replierLeMixage()`, qui font ce qu'il faut dans les deux cas ; ce qui dessine les tranches lit `modes.taille.bande`.
- Sa racine prend la place qui reste (`flex: 1; min-height: 0`), avec sa propre marge : `12px 14px 14px` sur `compo/CompoMixage`.

## Poser une feuille

`feuilles/<nom>/Feuille.svelte`, `lieux.ouvrir('<nom>', pour)`, `lieux.fermer()` (`../modes/CADRE.md`, « Poser une feuille »). Un essai les ouvre toutes les ouvre à 1180 × 760, 1440 × 900 et 2560 × 1440).

## Les éléments

`import { Bouton, Carte, Miniature, Numero, … } from '../../../composants/grille';`. Les cinq que cette fenêtre ajoute, pour ce que plusieurs zones se partagent : `Numero` (le numéro d'une piste), `BoutonMS` (couper, écouter seule), `Miniature` (le motif en petit, d'après `miniatureDe` de `../ecrans/morceau/boucle.ts`), `FaderDePlace` (le fader d'une place) et `NiveauDePlace` (son niveau). Leur mode d'emploi : `../composants/grille/LISEZMOI.md` ; assemblés en places : `../galerie/compo/Places.svelte`, qui tient `compo/Compo` à 0,00 % sur trois places.

## Les textes

Un fichier par fiche, `textes/<fiche>.ts` (`textes/modes.ts` est celui de la fenêtre : les noms des modes et des zones, les places vides, les lettres M et S). Aucun mot écrit dans un `.svelte` de `modes/` : `essais/unitaires/compo-socle.test.ts` le refuse, comme une couleur en dur ou une teinte qui n'existe pas. Le reste de la barre est dans `cadre.ts` et `fenetre.ts`.

## Déclarer une vue

Un fichier `vue.ts` dans son dossier, qui exporte `VUES_COMPO` : la galerie et un seul essai le trouvent (dans `modes/`, `feuilles/` et `galerie/compo/`).

```ts
import type { VueCompo } from '../../vues';

export const VUES_COMPO: readonly VueCompo[] = [
  {
    nom: 'GrilleGrand', // unique ; la vue de la galerie est « #compo-GrilleGrand »
    planche: 'compo/CompoGrand', // elle dit aussi la taille de la fenêtre photographiée : 2560 × 1440
    etat: { piste: 4, pasTenu: { pas: 4, rangee: 0 } }, // mode, piste, tiroir, voir, replie, mesure, pasTenu, accord, feuille, manettes, lecture, expert
    poser: async ({ atelier, modes, lieux, pont, dire, souffler }) => {
      atelier.regler({ tranche: 7, rang: 0, id: 'tranche.volume' }, 0); // ce que l'état ne dit pas
      await souffler();
    },
    zones: {
      'la grille': { x: 20, y: 70, largeur: 2114, hauteur: 761 },
      'la bande': { x: 20, y: 845, largeur: 2520, hauteur: 575, permis: 0.03, raison: 'les niveaux bougent' },
    },
  },
];
```

- **Un `vue.ts` n'importe que des types** (`import type`) : il est lu dans la page, et sous Node sans Svelte ni fenêtre. Ce dont `poser` a besoin lui est donné.
- **Une feuille qui a aussi une vue de la grille** exporte les deux : `VUES` (pour `grille/…`) et `VUES_COMPO`.
- **L'état** : la fenêtre s'ouvre devant un faux moteur avec le morceau des planches, en Compo, sur la batterie (la tranche 4), la lecture au pas 8 (« 1.3.1 »), sans tiroir, les mesures qui tiennent ; `etat` change ce qu'il nomme (`lecture: null` : à l'arrêt). Le dernier geste est le swing du morceau à 51 % : il y a de quoi annuler.
- **La taille** est celle de la planche (`PLANCHES_COMPO` de `vues.ts`) : 1440 × 900, 1920 × 1080 pour `compo/CompoMoyen`, 2560 × 1440 pour `compo/CompoGrand`, `CompoGrandMelodie` et `CompoGrandQuatre`.
- **Une zone** tenait sous 1 % de pixels différents ; au-delà, `permis` et sa `raison` (un essai refuse l'un sans l'autre). **Depuis S200 les planches ne jugent plus** : l'écart se relève toujours, il ne fait plus échouer (« Au plus simple », 3). Les trois feux de la fenêtre sont à macOS : une zone de la barre part de x = 76.
- **Une planche de la batterie** (`planche: 'batterie/Drums'`, S300) ouvre la vue sur le morceau de ces planches, la batterie choisie ; `etat.futs` dit le fût, la vue, la voie, l'onglet. `node outils/galerie.ts --compo Futs` les photographie.
- **Voir** : `node outils/galerie.ts --compo GrilleGrand` photographie, fenêtre cachée, les vues dont le nom commence ainsi et écrit l'écart de chaque zone (`mac/build/galerie/photos/compo-<nom>.png`, et `ecarts/` pour l'image des écarts). **Toujours regarder l'image.**
- **L'essai** : `ATELIER_ESSAIS=app npx vitest run essais/app/compo-vues -t GrilleGrand` (il construit la galerie lui-même). Le relevé de toutes les zones : `mac/build/ecarts-compo.txt`.

## Le morceau des planches

« Démo », 124 à la noire, en B majeur : `galerie/compo/morceau.ts` le fait de `mac/maquettes/compo/donnees.json`. C'est le morceau des maquettes de la grille (`../modes/CADRE.md`, « Le morceau des maquettes » : un essai vérifie que les deux `donnees.json` disent le même), avec ce que `pistes` dit d'autre : les panoramiques (l'arpège à G 18, la mélodie à D 12), les envois, les volumes, les macros.

- Dans la page : `morceauCompo(sons)` ; la galerie le pose seule. Sous Node : `morceauCompo()` de `essais/app/compo.ts` (ou de `essais/unitaires/compo-morceau.ts`), et `ecrireProjet(morceauCompo())` en fait un `.atelier`.
- **Six pistes** : `PISTES_DES_PLANCHES` (la place, le nom, la sorte, le son, la teinte, le niveau que montre la planche), la sixième comprise (« Acide », `acide` de `donnees.json`), avec le nom et la teinte de chacune (S105) ; `PISTES_DU_MORCEAU` : les cinq premières. **Ce qu'il n'a pas** : les chaînes d'effets (`effets`), que pose la vue du mixage (S107) comme le fait `modes/tiroirs/mixage/pieces/vue.ts`.

## Les touches, la souris

- **Tab passe de Compo à Live**, comme la gâchette R de la DS. Dans une feuille, Tab reste au focus. On parcourt donc la fenêtre autrement : « Au clavier », plus bas.
- Échap ferme la feuille, sinon replie le tiroir. Espace lit et arrête ; ⌘N, ⌘O, ⌘S, ⇧⌘S, ⌘E, ⌘Z, ⇧⌘Z ; le clavier du Mac joue la piste choisie, comme aujourd'hui. Une zone qui veut une touche l'arrête par `preventDefault`.
- La fenêtre ôte le focus à tout `<button>` touché à la souris, pour qu'Espace reste à la lecture ; une grille qu'on parcourt aux flèches est faite de `<Pad garde>`.
- ⌘A, ⌘C, ⌘X, ⌘V, ⌘D : tous les pas ; copier, couper, coller, redire les pas choisis (`zones/grille/LISEZMOI.md`). Le menu Édition les fait aussi.
- **Le menu de macOS**, Présentation : Compo (⌘1), Live (⌘2), le son en grand (⌘3), le mixage (⌘4), les accords (⌘5), Contrôleurs, Expert (⌥⌘E). Ce qu'on y choisit se montre : la feuille ouverte se referme, et le tiroir d'avant. Leurs identifiants (`composer`, `jouer`, `sculpter`, `mixer`, `accords`) sont ceux des lieux de la fenêtre d'avant, où ils mènent toujours. `mode` (Simple ou complet) n'est qu'à elle : son entrée ne se voit plus.

## Au clavier

`clavier.ts`. Tout ce qui se touche s'atteint sans souris, et l'on voit où l'on est (`essais/app/compo-parcours-clavier.test.ts` s'arrête sur chaque élément de chaque zone et de chaque tiroir, et réclame son anneau).

| Touche             | Où elle va                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| ⌃Tab, ⌃⇧Tab        | d'une partie de la fenêtre à la suivante, à celle d'avant : la barre, le tiroir déplié, puis chaque zone découverte |
| ⌥Tab, ⇧Tab         | d'un élément au suivant, à celui d'avant (Chromium le fait seul, comme Safari)                                      |
| les flèches        | d'un pas à l'autre dans la grille, d'une piste à l'autre dans la bande, dans la matrice, dans un choix              |
| Entrée ; Maj + F10 | presser ; le menu d'une place                                                                                       |
| Échap              | ferme la feuille, sinon replie le tiroir                                                                            |

- **⌃Tab revient dans une partie là où on l'a laissée** ; la première fois, à l'élément qui porte `data-arrivee` (la grille, la piste choisie, Lire), à la case de la matrice où l'on est, sinon au premier. Sans focus nulle part, il va au milieu de la fenêtre, puis revient à la dernière partie où l'on était. Une zone de plus n'a rien à déclarer.
- **Ouverts au clavier, un tiroir prend le focus, et lui comme une feuille le rendent en se fermant** à ce qui les a ouverts (`Retour`). À la souris, rien n'a le focus : la barre d'espace reste à la lecture.

## Dans un essai

- **Sans fenêtre** : `essais/unitaires/*.test.ts` ; `morceauCompo()` donne le projet, `taille(w, h)` la mise en page.
- **Devant un faux moteur** : la galerie. `construireGalerie(dossier)`, `lancerGalerie(dossier)`, `g.ouvrir('compo-<nom de vue>', largeur, hauteur)` **à la taille qu'on veut**, `g.executer(POSEE)`, puis de vrais événements (`g.cliquer`, `g.glisser`, `g.touche`, `g.ecrire`, `g.milieu(sélecteur)`). `window.compo` donne `{ atelier, modes, lieux, pont }` (dans la galerie seulement), `window.galerie.dire(lot)` fait parler le faux moteur. `essais/app/compo-socle.test.ts` est l'exemple.
- **Avec le vrai moteur** : `ouvrirCompo(nom, taille?, depart?)` de `essais/app/compo.ts` ouvre l'app et le morceau des planches, et lui donne sa taille : `ouvrirCompo('compo-grille', GRAND)` (`PORTABLE` 1440 × 900, `MOYEN` 1920 × 1080, `GRAND` 2560 × 1440 ; sans rien, le portable ; en essai, la fenêtre cachée peut dépasser l'écran de la machine). Elle rend ce que rend `partir` de `parcours.ts` (`toucher(aria-label)`, `touche`, `frapper`, `regler(id, …touches)`, `lire`, `arreter`, `annuler`, `sonne(tranche)`, `tait(tranche)`, `crete`, `releves`, `photo`, `sansReproche`) et de plus `mode('live')`, `aLaTaille(l, h)`, `tiroir('son' | 'mixage' | null)` (par le menu), `entendre(tranche, oui)` (vingt relevés neufs), `expert(oui)` (sans annonce), `ou()` (le mode, le tiroir, la feuille, la bande, Expert, la place de chaque zone). `{ projet }` pour un autre projet, `{ faux: true }` pour le faux moteur en processus, `{ expert: true }` pour l'ouvrir en Expert. `afterEach(toutFermer)`.
- Tout se trouve par son `aria-label`, ou par `data-reglage="<id>"` ; la fenêtre dit `data-fenetre="modes"`, `data-mode`, `data-bande`, `data-mesures`, `data-expert` ; une zone est `section[data-zone="grille"]`, le tiroir `section[data-tiroir]`, le voile d'une feuille `[data-feuille]`.
- `HORS_D_ATTEINTE` (`compo.ts`) : ce qui se touche et sort de la fenêtre, ou passe sous autre chose.
- `ATELIER_ESSAIS=app npx vitest run essais/app/compo-<nom>` ; `node outils/construire.mjs` d'abord si l'essai ouvre l'app et que l'interface a changé.

## À savoir

- **La barre** : trois parts ; la lecture est au milieu de la fenêtre à toutes les tailles (un essai). Un long nom de projet se coupe avant de la pousser. Sous 1400 de large les contrôleurs perdent leur nom, sous 1250 tout se resserre et le tempo perd son unité. Elle ne montre que deux contrôleurs, l'APC et le MiniLab, comme les planches. À droite, depuis S200 : la place de l'aide, l'interrupteur « Expert » (`role="switch"`, trouvé par `SIMPLE.expert.nom`), les contrôleurs, Exporter ; sous le départ (la barre réduite), ni aide ni interrupteur.
- **La position** : en Compo, la mesure se compte dans les quatre de la boucle ; en Live, c'est celle du morceau.
- **La tonalité** se choisit et s'annule, mais le moteur ne la lit que pour ramener dans la gamme ce que joue un contrôleur : de la barre seule, rien ne s'en entend.
- **Chaque zone a son calque** (`will-change: transform`, S113) : ce qui change dans l'une ne fait pas repeindre les autres. Un `z-index` posé dans une zone ne passe donc pas devant la voisine : ce qui doit en sortir est un popover, comme les menus.
- **L'ombre d'un tiroir** s'arrête sous la barre (elle l'assombrissait, pour un tiroir du haut).
- ESLint refuse `Set` et `Map` dans un `.svelte.ts` : les mettre dans un `.ts`. `{@const}` est déprécié : `{const x = $derived(…)}`.

## L'écart mesuré (24 décembre 2026)

Depuis S200 la barre a un interrupteur de plus, que les planches n'ont pas : ses vues s'en écartent (le relevé du 25 décembre 2026 est dans `mac/build/ecarts-compo.txt`), et plus rien n'en échoue. Le tableau dit ce que la fenêtre tenait la veille.

| Vue (planche)                       | Taille      | Zones                                                    | Pixels différents                  |
| ----------------------------------- | ----------- | -------------------------------------------------------- | ---------------------------------- |
| `Socle` (`compo/Compo`)             | 1440 × 900  | la barre                                                 | 0,00 %                             |
| `SocleDuo` (`compo/CompoReperes`)   | 1440 × 900  | la barre à gauche ; à droite, le duo branché             | 0,00 ; 0,00 %                      |
| `SocleMixage` (`compo/CompoMixage`) | 1440 × 900  | la barre, le mixage déplié                               | 0,00 %                             |
| `SocleSon` (`compo/Compo`)          | 1440 × 900  | la barre, le son en grand                                | 0,00 %                             |
| `SocleMoyen` (`compo/CompoMoyen`)   | 1920 × 1080 | la barre                                                 | 0,00 %                             |
| `SocleGrand` (`compo/CompoGrand`)   | 2560 × 1440 | la barre                                                 | 0,00 %                             |
| `Places` (`compo/Compo`)            | 1440 × 900  | les places des Accords, Basse, Arpège, Mélodie, Batterie | 0,17 ; 0,00 ; 0,76 ; 0,00 ; 0,00 % |

Les 0,17 % des Accords et les 0,76 % de l'Arpège sont ceux de la boucle que montrait la planche : la planche donne quatre notes à D, qui n'en a que trois, et fait avancer l'arpège sur les silences ; ce qu'on voit est ce qu'on entend. Hors des zones : les trois feux de la fenêtre, et la touche ● de `compo/CompoReperes`, rouge pleine sur la planche (quelque chose à garder), au repos ici.
