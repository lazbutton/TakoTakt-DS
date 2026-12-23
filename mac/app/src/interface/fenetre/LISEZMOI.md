# fenetre : la nouvelle interface, et comment s'y poser

La fenêtre de `mac/PLAN-INTERFACE.md` : quatre lieux (Composer, Jouer, Sculpter, Mixer), deux modes (Simple, Complet). C'est elle qui s'ouvre depuis S82. L'ancienne (`cadre/`, `ecrans/`) est toujours là : le menu Présentation passe de l'une à l'autre, et l'app s'en souvient (`localStorage`, clé `interface`) ; qui avait choisi l'une la garde. D'après `fenetre`, `barre`, `ensemble` et `dock` de `outils/maquettes_grille_base.py` et `outils/maquettes_grille.py`.

Ce fichier doit suffire pour poser un lieu, une feuille, une page, une vue, leurs textes et leur essai **sans modifier aucun fichier commun**.

| Fichier                                             | Quoi                                                                                              |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `Fenetre.svelte`                                    | la fenêtre entière : la barre, le lieu, les feuilles et leur voile, les annonces, les touches     |
| `Barre.svelte`, `Manettes.svelte`                   | le projet, annuler, les lieux, lire, garder ●, la position, le tempo, la tonalité, le mode, etc.  |
| `Boucle.svelte`, `boucle.ts`                        | la vue d'ensemble : la règle, la progression, les cinq pistes en miniature, la loupe, la lecture  |
| `Dock.svelte`                                       | le son de la piste : précédent, suivant, Changer, Varier, huit macros, la tranche, couper, isoler |
| `Annonces.svelte`, `Vide.svelte`                    | ce que l'app annonce ; la place d'un lieu ou d'une feuille qui manque                             |
| `trouver.ts`, `actions.ts`                          | trouve les lieux et les feuilles ; exporter, importer (la barre, les touches, le menu)            |
| `gamme.ts`, `force.ts`                              | la gamme du morceau, le degré d'un accord ; la force d'une note                                   |
| `lecture.svelte.ts`                                 | où en est la lecture, au pas près : ce que lit tout ce qui ne glisse pas                          |
| `silences.ts`                                       | dit, une fois, qu'une note jouée est sur une piste qu'on n'entend pas                             |
| `vues.ts`, `vue.ts`                                 | ce qu'est une vue ; celles de la fenêtre (l'exemple)                                              |
| `../etat/lieux.svelte.ts`                           | `lieux` : où l'on est                                                                             |
| `../composants/grille/`                             | les éléments (son `LISEZMOI.md`)                                                                  |
| `../galerie/grille/`                                | la fenêtre devant un faux moteur, le morceau des maquettes, la planche du système                 |
| `../../../essais/app/grille.ts`, `grille-*.test.ts` | ouvrir la fenêtre dans un essai ; les essais                                                      |

## Les noms

```
src/interface/
  lieux/<nom>/Lieu.svelte        composer, accords, jouer, composer-complet, jouer-complet, sculpter, mixer
  lieux/sculpter/pages/<nom>/    essentiel, source, filtres, mouvement, effets, fut (S76 les trouve)
  feuilles/<nom>/Feuille.svelte  sons, sons-complet, exporter, depart, importer, manettes, reglages
  <dossier>/vue.ts               ce qu'il compare à sa planche
  textes/<fiche>.ts              ses textes
essais/app/grille-<nom>.test.ts  ses essais
```

## Poser un lieu

Écrire `lieux/<nom>/Lieu.svelte`. C'est tout : `trouver.ts` le trouve. Tant qu'il manque, un mot tient sa place.

**Quel lieu se montre** (`lieux.montre`) : à Composer, `composer` (en complet `composer-complet`) quand une piste est choisie, `accords` quand c'est un accord de la progression, dans les deux modes ; à Jouer, `jouer` ou `jouer-complet` ; `sculpter` et `mixer` n'existent qu'en complet.

**Sa place**, à 1440 × 900 (un essai la vérifie) :

| Ce qui se montre                              | x, y    | largeur × hauteur | Autour                                        |
| --------------------------------------------- | ------- | ----------------- | --------------------------------------------- |
| `composer`, `accords` en simple               | 16, 340 | 1408 × 428        | la boucle (262) dessus, le dock (104) dessous |
| `composer-complet`, `accords` en complet      | 16, 292 | 1408 × 476        | la boucle (214), le dock                      |
| `jouer`, `jouer-complet`, `sculpter`, `mixer` | 16, 66  | 1408 × 818        | rien : toute la place sous la barre           |

La barre fait 52 de haut ; la marge de la fenêtre 14 en haut, 16 sur les côtés et en bas ; 12 entre deux zones. Une zone est une carte : fond `--facade`, coins de 14 (`<Carte>`). Le fond de la fenêtre est `--ecran`.

**Dans une fenêtre plus petite** (la plus petite fait 1180 × 760) : sous 860 de haut la boucle prend ses hauteurs du mode complet (214), sous 800 elle se tasse encore (188) ; sous 820 les marges passent à 10, 12 et 8, et le dock à 96. À 1180 × 760 un lieu de Composer a 1156 × 386 (à y = 258), les autres 1156 × 686. Rien ne défile : un lieu se dessine dans la place qu'il reçoit.

```svelte
<script lang="ts">
  import { Carte } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';

  const tranche = $derived(atelier.piste); // jamais lue une fois pour toutes : le lieu n'est pas refait
</script>

<Carte souple marge="14px 16px 12px">…</Carte>
```

- Sa racine prend la place qui reste : `<Carte souple>`, ou `flex: 1; min-height: 0; min-width: 0`. Un lieu peut poser plusieurs cartes côte à côte (Jouer) : son parent est une colonne souple, à lui de faire sa rangée.
- La boucle et le dock sont déjà là autour de Composer : le lieu n'en dessine pas. Ailleurs, il a tout.
- **La teinte** : `--piste` est posée sur la fenêtre (`lieux.teinte`) : celle de la piste à Composer et à Sculpter, rose ailleurs (Accords, Jouer, Mixer). Tout élément la prend ; `style={enTeinte('citron')}` la change pour une zone.
- **Les teintes** : `var(--rose)`, `var(--panneau)`… et de plus `--kick`, `--caisse`, `--charley` ; sous la fenêtre, `--discret` et `--legende` sont ceux des nouvelles maquettes. Aucune couleur en dur (un essai le refuse) ; un mélange s'écrit `color-mix(in srgb, var(--piste) 34%, var(--panneau))` (c'est `mel(K['panneau'], c, .34)`).

## Où l'on est : `lieux`

```ts
import { lieux } from '../../etat/lieux.svelte';

lieux.lieu; // 'composer' | 'jouer' | 'sculpter' | 'mixer'      lieux.aller('jouer')
lieux.mode; // 'simple' | 'complet'                             lieux.choisirMode('complet')
lieux.montre; // le dossier de lieux/ qui se montre
lieux.accord; // l'accord choisi dans la progression, ou null   lieux.choisirAccord(1)
lieux.mesure; // la mesure regardée, de 0 à 3                    lieux.regarder(2)
lieux.pasTenu; // { pas, rangee } ou null                       lieux.tenir({ pas: 4, rangee: 0 }), lieux.tenir(null)
lieux.feuille; // { nom, pour } ou null                         lieux.ouvrir('sons', pour), lieux.fermer()
lieux.ouvrirPardessus('reglages', pour); // la fermer rend celle qui était ouverte
lieux.manettes; // ce que la barre et le dock montrent des contrôleurs (S71 l'écrit)
```

- **La piste choisie est `atelier.piste`**, une seule pour l'écran et les contrôleurs. La choisir : `lieux.choisirPiste(t)` (elle rend la main à la piste si c'était la progression, et lâche le pas tenu) ; `atelier.choisirPiste(t)` seul laisserait Composer sur les accords.
- `pasTenu.pas` est le rang du pas dans le motif (0 à 63), `rangee` la rangée de la grille du lieu comptée du haut (à la batterie, le fût). `tenir` regarde aussi sa mesure. Un lieu qui choisit plusieurs pas garde les siens chez lui ; le pas tenu est celui que les contrôleurs voient.
- Le lieu et la mesure se gardent avec le projet (`grille.lieu`, `grille.mesure`, par `etat/garder.ts`) ; le mode et l'interface sont à l'app (`localStorage` : `grille.mode`, `interface`). L'état propre à un lieu se garde de même : `new Garde('composer.quoi', 0, parmi(4))`.
- Changer de lieu ferme la feuille, lâche le pas tenu et finit un essai de son (`atelier.finirEssai`).

## Lire et changer le projet

Tout est dans `../etat/LISEZMOI.md` ; l'essentiel :

```ts
import { atelier } from '../../etat/atelier.svelte';

atelier.projet; // le projet ($state.raw : un nœud qui n'a pas changé reste le même objet)
atelier.valeur({ tranche: 3, rang: 0, id: 'tranche.volume' }); // un réglage, dans son unité
atelier.regler(adresse, valeur, geste); // un réglage : envoyé au moteur, enregistré, annulable
atelier.faire({ op: 'poser_pas', … }, geste); // toute opération de modele/ (son LISEZMOI.md)
atelier.annuler(); // ⌘Z
```

- **Jamais `magasin.envoyer` pour ce qui est au projet** : ce ne serait ni enregistré ni annulable.
- `geste` : le numéro que donnent les éléments (`changer(valeur, geste)`), ou `nouveauGeste()` de `composants/grille` ; un même numéro fait une seule annulation.
- Les adresses : tranche 0 à 4 (les pistes), 5 et 6 (les retours), 7 (le général), `auMorceau(id, rang)` pour le morceau, un accord, une scène. Le rang : le pas, le fût, la macro, l'emplacement.
- **Faire entendre une note sans la garder** (●) : `atelier.prises.ecarter(tranche, note)`, puis `atelier.jeu.jouer(tranche, note, vélocité)` et `atelier.jeu.relacher(note)`, `magasin.pret` vérifié avant. Sans la première ligne, toute note jouée par l'app pendant la lecture passe pour une prise. Si la piste ne s'entend pas, la fenêtre le dit d'elle-même (`silences.ts`).
- Ce qu'on entend : `atelier.joue`, `magasin.position` (`pas_morceau`, en doubles croches), `atelier.entendues`, `atelier.niveaux`. Au pas près, sans se réveiller à chaque image : `lecture.position`, `lecture.joue`.
- **La gamme** : `gammeDe(projet)`, `echelon(gamme, note)`, `noteDeLEchelon(gamme, rang)`, `degreDe(tonique, accord)` (`gamme.ts` ; le triton se dit « #iv » sous un accord mineur ou diminué, le quatrième degré du lydien, et « bV » sous un accord majeur). **La force** d'une note : `forceDe(vélocité)` de 0 à 1, `FORCES` = doux 45, moyen 72, fort 100 (`force.ts`) ; c'est ce que prend `<Pad force>`. **La boucle** : `miniatureDe(projet, tranche)`, `accordsDeLaBoucle(projet)`, `rangDeLAccordAuPas(projet, pas)` (`boucle.ts`). Les noms d'accords : `etat/accords.ts`.

## Poser une feuille

Écrire `feuilles/<nom>/Feuille.svelte`. La fenêtre pose le voile (sous la barre, à y = 52), centre la feuille, lui donne le focus, et la ferme sur Échap ou sur un clic dans le voile ; ce qui est derrière ne se touche plus (`inert`).

```svelte
<script lang="ts">
  import { Bouton, Feuille } from '../../composants/grille';
  import { lieux } from '../../etat/lieux.svelte';

  const pour = $derived(lieux.feuille?.pour); // ce que lui dit celui qui l'ouvre
</script>

<Feuille etiquette="…" largeur={560}>
  …
  <Bouton onclick={() => lieux.fermer()}>…</Bouton>
</Feuille>
```

- `<Feuille largeur hauteur marge ecart>` : la carte de la feuille (coins de 18, son ombre, son filet). `grille/Sons` : 1168 × 640, marge `18px 20px 20px` ; `grille/Exporter` : 560 de large, marge 20, écart 10.
- **Une feuille qui prend toute la fenêtre** (le départ) : `<script lang="ts" module>export const pleine = true;</script>`. Pas de voile, tout l'écran sous la barre, et la barre réduite à l'app, au mode et aux contrôleurs.
- **Qui les ouvre** : « Changer » du dock, `lieux.ouvrirSons()` (`sons` en simple, `sons-complet` en complet) ; le dé du dock, `lieux.ouvrirSons('varier')` après `sonotheque.encore()` ; Exporter (la barre, ⌘E, le menu), `exporter` dès que la feuille existe, et d'ici là le WAV d'un tour comme avant ; « Importer de la DS » (le menu du projet, le menu de macOS), `importer` ; les contrôleurs de la barre, `manettes`. `depart` s'ouvre au lancement (`feuilles/depart/ouvrir.ts`) et par « Revenir au départ » du menu du projet. Ce qu'on a dit abandonner pour y aller ne se redemande pas (`atelier.laisserLaPlace`), jusqu'à ce qu'on revienne au projet : la fenêtre le rend alors (`reprendreLaPlace`).
- Une touche que la feuille veut pour elle : `preventDefault`, la fenêtre la laisse (Échap compris).

## Une page de Sculpter

`lieux/sculpter/pages/<nom>/Page.svelte` : c'est le lieu Sculpter (S76) qui les trouve, comme `trouver.ts` trouve les lieux. Un `vue.ts` posé dans le dossier d'une page est trouvé comme les autres.

## Les éléments

`import { Bouton, Carte, Molette, Pad, … } from '../../composants/grille';` : le mode d'emploi est `../composants/grille/LISEZMOI.md`. Ceux de l'ancienne interface (`../composants`) s'importent aussi ; ils n'ont pas les mesures des nouvelles maquettes.

## Les textes

Un fichier par fiche, `textes/<fiche>.ts` (`textes/fenetre.ts` est celui de la fenêtre). Aucun mot écrit dans un `.svelte` de `fenetre/`, `lieux/`, `feuilles/` ou `composants/grille/` : `essais/unitaires/grille-regles.test.ts` le refuse, comme une couleur en dur ou une teinte qui n'existe pas. Des mots courts ; les altérations s'écrivent `#` et `b`.

## Déclarer une vue

Un fichier `vue.ts` dans son dossier : la galerie et un seul essai le trouvent.

```ts
import type { VueGrille } from '../../fenetre/vues';

export const VUES: readonly VueGrille[] = [
  {
    nom: 'Jouer', // unique ; la vue de la galerie est « #grille-Jouer »
    planche: 'grille/Jouer',
    etat: { lieu: 'jouer', lecture: 33 }, // mode, piste, accord, mesure, pasTenu, feuille, manettes, lecture
    poser: async ({ atelier, lieux, pont, dire, souffler }) => {
      atelier.regler({ tranche: 7, rang: 0, id: 'tranche.volume' }, 0); // ce que l'état ne dit pas
      dire([{ type: 'voix', total: 9, pistes: [4, 1, 3, 1, 0] }]); // une télémétrie du faux moteur
      await souffler();
    },
    zones: {
      'la matrice': { x: 16, y: 66, largeur: 1132, hauteur: 470 },
      'les faders': { x: 16, y: 590, largeur: 1132, hauteur: 294, permis: 0.03, raison: 'les niveaux bougent' },
    },
  },
];
```

- **Un `vue.ts` n'importe que des types** (`import type`) : il est lu dans la page, et sous Node sans Svelte ni fenêtre. Ce dont `poser` a besoin lui est donné.
- **L'état** : la fenêtre s'ouvre devant un faux moteur avec le morceau des maquettes, en simple, à Composer, sur la première piste, la lecture au pas 8 (« 1.3.1 ») ; `etat` change ce qu'il nomme (`lecture: null` : à l'arrêt). Le dernier geste est le swing du morceau à 51 % : il y a de quoi annuler.
- **Une zone** tient sous 1 % de pixels différents ; au-delà, `permis` et sa `raison` (un essai refuse l'un sans l'autre). Dire l'écart mesuré dans le `LISEZMOI.md` de son dossier. Les trois feux de la fenêtre sont à macOS : une zone de la barre part de x = 76.
- **Voir** : `node outils/galerie.ts --grille Jouer` photographie, fenêtre cachée, les vues dont le nom commence ainsi et écrit l'écart de chaque zone (`mac/build/galerie/photos/grille-<nom>.png`, et `ecarts/` pour l'image des écarts). **Toujours regarder l'image.**
- **L'essai** : `ATELIER_ESSAIS=app npx vitest run essais/app/grille-vues -t Jouer` (il construit la galerie lui-même). Le relevé de toutes les zones : `mac/build/ecarts-grille.txt`.
- La planche du système (`grille/Systeme`, 1440 × 1300) est refaite pour ses éléments seulement : `galerie/grille/Systeme.svelte`.

## Le morceau des maquettes

« Démo », 124 à la noire, en B majeur : `galerie/grille/morceau.ts` le fait de `mac/maquettes/grille/donnees.json`. Trois accords (Bmaj7 deux mesures, Bm7, D), cinq pistes sur quatre mesures (les accords plaqués sur un motif de 16 pas, la basse en degrés, l'arpège qui monte sur deux octaves, la mélodie sur la gamme depuis B3, les huit fûts), six scènes (72 mesures), les volumes, les envois, les panoramiques, et les cinq sons d'usine dont les macros portent les noms des planches : `solos/flute_pousse`, `basses/reese_pousse`, `nappes/choeur_pousse`, `solos/lead_chant_pousse`, `kits/neon`.

- Dans la page : `morceauDesMaquettes(sons)` ; la galerie le pose seule. Sous Node : `morceau()` de `essais/unitaires/morceau.ts`, et `ecrireProjet(morceau())` en fait un `.atelier`.
- **Ce qu'il n'a pas** : les volumes des trois fûts (`donnees.json` les donne en dB, `fut_couleur.volume` est en %) ; les modèles des fûts que nomment les planches (ce sont ceux du kit Néon qui jouent) ; les doses du live.

## Les contrôleurs à l'écran

- `lieux.manettes` : `{ apc, minilab, bcr, lies, reperes }`. La barre les montre (`Manettes.svelte` : branché, absent, liés) ; S71 l'écrit depuis `etat/manettes.svelte.ts`.
- **Les repères** ne se montrent que si `lieux.manettes.reperes`. Le dock entoure et nomme alors ce que tient le MiniLab (le son, les huit macros). Un lieu entoure ce que montrent les pads : dans un élément en `position: relative` qui a la taille de la zone, `<Repere texte="APC · les pads : pas 1 à 8" droite />` (quatre coins blancs qui la débordent de 6, sans prendre de clic) ; `<Etiquette>` pour une zone déjà bordée.

## Les touches, la souris

- Comme l'ancien cadre : Espace lit et arrête ; ⌘N, ⌘O, ⌘S, ⇧⌘S, ⌘E, ⌘Z, ⇧⌘Z ; la rangée du milieu joue les blanches, celle du dessus les noires, Z et X changent d'octave ; à la batterie, la rangée du milieu frappe les fûts. Échap ferme la feuille. Un lieu qui veut une touche l'arrête par `preventDefault`.
- **La fenêtre ôte le focus à tout `<button>` touché à la souris**, pour qu'Espace reste à la lecture. Une grille qu'on parcourt aux flèches est faite de `<Pad garde>` (un `div role="button"` qui garde le focus).
- **Le menu de macOS** suit l'interface montrée (S82) : la page dit laquelle (`window.atelier.menu.montrer`, `App.svelte`), le processus principal pose le sien. Présentation a ici les quatre lieux (⌘1 à ⌘4), le mode (⌘5) et les contrôleurs ; dans l'ancienne, ses six écrans. Ce que fait chaque commande dans cette fenêtre : `lieux.commande`, posé par `Fenetre.svelte` ; le reste : `ecrans/reglages/commandes.ts`. Une commande de plus : `textes/menus.ts` (et `A_LA_NOUVELLE` si l'ancienne ne l'a pas), `principal/menus.gabarit.ts`.

## Dans un essai

- **Sans fenêtre** : `essais/unitaires/*.test.ts` ou `src/**/*.test.ts` (Vitest) ; `morceau()` donne le projet.
- **Devant un faux moteur** : la galerie. `construireGalerie(dossier)`, `lancerGalerie(dossier)`, `g.ouvrir('grille-<nom de vue>', largeur, hauteur)`, `g.executer(POSEE)`, puis de vrais événements (`g.cliquer`, `g.glisser`, `g.touche`, `g.ecrire`, `g.milieu(sélecteur)`) : `essais/app/grille-socle.test.ts` est l'exemple. `window.galerie.dire(lot)` fait parler le faux moteur.
- **Avec le vrai moteur** : `ouvrirLaGrille(nom)` de `essais/app/grille.ts` ouvre l'app, le morceau des maquettes, puis la nouvelle fenêtre par le menu ; elle rend ce que rend `partir` de `parcours.ts` (`toucher(aria-label)`, `touche`, `regler(id, …touches)`, `lire`, `arreter`, `annuler`, `sonne(tranche)`, `tait(tranche)`, `crete`, `releves`, `photo`, `sansReproche`) et de plus `lieu('jouer')`, `mode('complet')`, `choisir(tranche)`, `ou()`. `{ projet }` pour un autre projet, `{ faux: true }` pour le faux moteur en processus. `afterEach(toutFermer)`.
- Tout se trouve par son `aria-label`, ou par `data-reglage="<id>"` (une molette, un fader, une glissière) ; la fenêtre dit `data-lieu` et `data-mode`, le voile `data-feuille`, la racine de la page `data-interface`.
- Entendre sans horloge : `sonne`, `tait`, ou le niveau moyen sur un tour de boucle (240 relevés à 124). Une macro change souvent le timbre plus que la crête : la Brillance de la basse du morceau fait 5 dB au niveau moyen, 0,6 à la crête.
- `ATELIER_ESSAIS=app npx vitest run essais/app/grille-<nom>` ; `node outils/construire.mjs` d'abord si l'essai ouvre l'app et que l'interface a changé.

## À savoir

- **La barre** : le milieu n'est pas au milieu de la fenêtre, il est entre ce qui reste à gauche et à droite, comme sur les maquettes. La position réserve deux chiffres de mesure : la touche de lecture ne bouge pas en lisant. Sous 1400 de large les contrôleurs perdent leur nom, sous 1330 Exporter son mot, sous 1250 tout se resserre.
- **La position** : à Composer, la mesure se compte dans les quatre de la boucle, comme la tête de lecture ; ailleurs c'est celle du morceau.
- **Ce qui va mal** : un point rouge à droite de la barre, et sa bulle, quand le calcul du son passe 80 % du temps ou que des fils ne sont pas prioritaires (`magasin.fils`). INT | EXT, la charge, les voix et la sortie ne sont plus dans la barre : Réglages les a.
- **La tonalité** se choisit dans la barre (la tonique, puis le mode, dans une liste) : elle change les degrés de la boucle et s'annule, mais **le moteur ne la lit pas** : rien ne s'en entend tant qu'une fiche ne s'en sert pas (S61 ramène dans la gamme ce qu'on joue).
- **La boucle** dessine chaque piste d'après son motif (`motif.sens`, `motif.suit`), pas d'après son numéro : un motif plus court que quatre mesures y est recopié, une note hors de la gamme tombe entre deux rangées. Elle dit la même chose que la grille de Composer (un essai les compare sur 200 motifs au hasard) : un accord y a toutes ses notes et pas plus, l'arpège n'avance que sur les pas qui jouent et repart à chaque accord. Au hasard, elle montre une des notes possibles. À l'arrêt, pas de tête de lecture.
- **La loupe** entoure ce que montre le lieu : une mesure en simple ; à `composer-complet`, la fenêtre du rouleau (`edition.vue` d'`ecrans/pas/`, une par piste), dont la règle met les mesures en blanc quand elle n'en montre qu'une ou deux ; la progression entière à `accords` en complet.
- **Ce que coûte la boucle** : ses miniatures sont trois `<path>` au plus par mesure, un par force (`traitsDe`), et non un `<rect>` par note : une frappe ne redessine que les siens. Sa tête de lecture a sa propre couche et se mène par `transform`, calée sur un pixel ; par `left`, elle demandait une mise en page et faisait repeindre la fenêtre à chaque image. Ce qui bouge à chaque image se mène ainsi.
- **La lecture au pas près** : `lecture.position` et `lecture.joue` (`lecture.svelte.ts`) ne changent que quand le pas change. `magasin.position` change à chaque image et réveille tout ce qui la lit : une grille de pads y regarde alors chacun des siens pour rien. Seul ce qui glisse d'une image à l'autre la prend.
- **En rapports** (l'essai « 640 notes » de `grille-composer.test.ts` : le coût d'une image où ne change qu'un carré de 4 px), le 23 décembre 2026 : la lecture 3,66 à 3,90 → 2,72 à 2,90 ; peindre 14,8 à 16,4 → 6,3 à 6,9, dont l'allègement de la grille elle-même (S65).
- **Le dock** : précédent, suivant et Varier sont ceux de la sonothèque (`ecrans/sonotheque/sonotheque.svelte.ts`), tels quels ; la famille, les deux mots et la forme viennent de la fiche du son d'où vient celui de la piste. Il n'a pas l'apprentissage d'un bouton MIDI par clic droit de l'ancien dock : Réglages › Claviers l'a.
- Les réglages et le menu de macOS se branchent à l'import de `cadre/ecrans.ts`, que `trouver.ts` importe : une seule fois pour les deux interfaces. À garder quand l'ancienne partira (S83).
- `document.documentElement.dataset.moteur` et `.interface` sont posés par `App.svelte`.
- ESLint refuse `Set` et `Map` dans un `.svelte.ts` : les mettre dans un `.ts`. `{@const}` est déprécié : `{const x = $derived(…)}`.

## Ce que les essais vérifient

`essais/unitaires/grille-regles.test.ts` (les teintes contre `K`, aucune couleur en dur, les icônes des maquettes, aucun texte hors de `textes/`, un `vue.ts` sans import), `grille-socle.test.ts` (l'état, la gamme, la force, la boucle, le morceau, chaque vue déclarée). `essais/app/grille-vues.test.ts` (chaque vue contre sa planche), `grille-socle.test.ts` (les tailles de fenêtre, les gestes, le menu, le vrai moteur).

Les retouches (S85) : `essais/unitaires/grille-retouches.test.ts`, `essais/app/grille-retouches.test.ts`.

## L'écart mesuré (23 décembre 2026, à 1440 × 900)

| Vue (planche)                      | Zones                          | Pixels différents    |
| ---------------------------------- | ------------------------------ | -------------------- |
| `Socle` (`grille/Main`)            | la barre ; la boucle ; le dock | 0,00 ; 0,77 ; 0,00 % |
| `SocleMelodie` (`ComposerMelodie`) | la boucle ; le dock            | 0,77 ; 0,07 %        |
| `SocleAccord` (`Accord`)           | la barre ; la boucle ; le dock | 0,00 ; 0,77 ; 0,00 % |
| `SocleComplet` (`ComposerComplet`) | la barre ; la boucle ; le dock | 0,02 ; 0,73 ; 0,07 % |
| `SocleJouer`, `SocleSculpter`      | la barre                       | 0,00 %               |
| `SocleDuo` (`ComposerDuo`)         | la barre à droite ; le dock    | 0,00 ; 0,07 %        |
| `Systeme` (`grille/Systeme`)       | le pad, les éléments           | 0,00 %               |

Les 0,77 % de la boucle : la planche fait avancer l'arpège sur les silences et donne quatre notes à D, qui n'en a que trois ; ce qu'on voit est ce qu'on entend. Les 0,07 % du dock : le panoramique de la mélodie, à G 12. Sa poignée est placée par le registre (à 0,44 de la course ; la maquette la dessine à 0,38), et « G 12 » s'écrit avec une espace entière, la maquette avec une espace fine. Hors des zones : les trois feux de la fenêtre, et la touche ● de `ComposerDuo`, rouge pleine sur la planche (quelque chose à garder), au repos ici.
