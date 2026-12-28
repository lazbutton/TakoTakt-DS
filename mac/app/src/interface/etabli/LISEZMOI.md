# etabli : la nouvelle interface (S410 et après, `mac/PLAN-IPHONE.md`)

La page de la maquette (`outils/maquettes_etabli/`, ses planches dans `mac/maquettes/etabli/`), sur le vrai morceau : une ligne en haut (le nom du morceau, les cinq sections, défaire et refaire, la lecture, le tempo), les pistes à gauche, les écrans au milieu avec leurs noms, la bande en bas. C'est la page d'une coque (l'iPhone, l'iPad) ; dans l'app Mac, View › Pocket layout l'ouvre par-dessus la fenêtre, qui ne change pas.

Tout y est noir, sans bord. Un écran est un dessin du Pupitre de deux sur un ; un mot dans un cadre se touche ; un cadre en pointillé : c'est l'app qui propose ; rien ne défile ; sous un doigt, aucune cible sous 44 points. Les règles : « Les noms convenus » du plan.

Rien d'Electron ni de Node ici : la page ne connaît que `window.atelier` (`pont/api.ts`).

## Les fichiers du socle

| Fichier                                         | Quoi                                                                                                                                                                       |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `../etat/etabli.svelte.ts`                      | `etabli` : la section, l'étape du son, lequel d'une série, le volet d'une place, la rangée d'un téléphone, ce qui est ouvert à la place des écrans ; gardé avec le morceau |
| `Brique.svelte`, `brique.ts`                    | un dessin du Pupitre et ses quatre molettes ; les lois sans écran (de combien tourne un réglage, la molette sous le doigt)                                                 |
| `places.ts`                                     | ce qu'une section donne au socle : `Place`, `Ecran`, `Acte`                                                                                                                |
| `Lieu.svelte`                                   | les écrans d'une section et leurs noms, à toutes les tailles ; la bande ; la place de l'étagère                                                                            |
| `taille.ts`                                     | la mise en page, `mesurer()` de la maquette, en une fonction pure                                                                                                          |
| `battement.svelte.ts`                           | la seule boucle d'image, et ce que le moteur dit en ce moment (`battement.direct`)                                                                                         |
| `briques.svelte.ts`                             | les briques de la page, et ce qui passe un instant sur l'une d'elles (`briques.passer`)                                                                                    |
| `images.svelte.ts`                              | un écran hors du Pupitre (`BriqueLibre`) qui bouge avec le morceau : `images.n`, à lire dans son dessin                                                                    |
| `boucle.svelte.ts`                              | la partie qui tourne (S430) : LOOP, dans toutes les sections ; à COMPOSE, la dernière partie                                                                               |
| `toile.ts`, `lettres.ts`, `Mot.svelte`          | dessiner au trait des écrans : une toile libre, un mot, un dessin réduit à son objet                                                                                       |
| `Etabli.svelte`, `Haut.svelte`, `Pistes.svelte` | la page, sa ligne du haut, ses pistes                                                                                                                                      |
| `trouver.ts`                                    | ce qui se pose seul : les sections, les feuilles, la bande, l'étagère                                                                                                      |
| `pieces/`                                       | ce que plusieurs sections prennent : couper, écouter seule, choisir la piste (`pistes.ts`) ; ce qu'on tient du doigt (`Tenu.svelte`) ; une chaîne d'effets (`chaine/`)     |
| `page.html`, `entree.ts`, `poser.ts`            | l'entrée de la page ; la poser par-dessus la fenêtre du Mac                                                                                                                |
| `recus.ts`                                      | le fichier que le système donne à l'app (« Ouvrir avec », S411) : un `.atelier` s'ouvre, un `.sds` s'importe ; branché par `entree.ts`                                     |
| `vie.svelte.ts`, `panne/` | ce qui arrive à l'app, et ce qui ne va pas, dit d'un dessin (S452) |
| `lumiere.svelte.ts`                             | la lumière de la page, réglée à SONG › SCREEN (S442)                                                                                                                       |

## L'état : `etabli`

```ts
import { etabli } from '../etat/etabli.svelte';

etabli.section; // 'song' | 'compose' | 'sound' | 'mix' | 'live'
etabli.aller('mix');
etabli.etape; // l'étape du son de la piste choisie ('pick' d'abord) ; un instrument et un kit ont chacun la leur
etabli.passerA('tone');
etabli.quelDe('iris'); // lequel d'une série cet écran montre : 0 pour FILTER 1, 1 pour FILTER 2
etabli.regler('iris', 1);
etabli.voletDe('mix.3'); // l'écran que montre la place 3 de la page « mix », quand plusieurs se la partagent
etabli.amenerLeVolet('mix.3', 1);
etabli.rangeeDe('mix'); // sur un téléphone : la rangée de deux écrans qu'on voit
etabli.amener('mix', 1);
etabli.choix; // ce qui est ouvert à la place des écrans : 'pistes', 'plan'… ; null : rien
etabli.ouvrir('pistes'); // redemandée, elle se referme
etabli.fermer();
```

La piste choisie reste `atelier.piste` ; lire et changer le morceau : `../etat/LISEZMOI.md` (`atelier.regler`, `atelier.faire`, jamais `magasin.envoyer`). Tout, sauf `choix`, s'enregistre avec le morceau, ne s'annule pas, ne le dit pas modifié.

## Poser une section

Un dossier, un fichier : `sections/<nom>/Section.svelte`, où le nom est `song`, `compose`, `sound`, `mix` ou `live`. Rien à inscrire : la page la trouve. Tant qu'elle manque, sa place dit son nom.

Une section donne ses **places** et dessine ses **écrans** ; le socle fait le reste (les noms, les rangées, le téléphone, la bande) :

```svelte
<script lang="ts">
  import { atelier } from '../../../etat/atelier.svelte';
  import { pageDe } from '../../../pupitre/pages';
  import Brique from '../../Brique.svelte';
  import Lieu from '../../Lieu.svelte';
  import type { Place } from '../../places';

  const places: readonly Place[] = [
    { ecrans: [{ id: 'iris', noms: ['Filter 1', 'Filter 2'] }] }, // les mots : textes/etabli-<fiche>.ts
    { ecrans: [{ id: 'diapason', noms: ['Body'] }] },
  ];
  /** Les quatre molettes de l'iris : la coupure, la résonance et le mordant du filtre choisi, le bruit du son. */
  const filtre = (quel: number) => {
    const a = (id: IdReglage) => ({ tranche: atelier.piste, rang: 0, id });
    return quel === 0
      ? [a('filtre1.coupure'), a('filtre1.reso'), a('filtre1.saturation'), a('melange.bruit')]
      : [a('filtre2.coupure'), a('filtre2.reso'), a('filtre2.saturation'), a('melange.bruit')];
  };
</script>

<Lieu page="tone" {places}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'iris'}
      {@const f = pose.quel === 0 ? 'filtre1' : 'filtre2'}
      {@const a = (nom: string) => ({ tranche: atelier.piste, rang: 0, id: `${f}.${nom}` }) as const}
      <Brique
        id="iris"
        page={pageDe(atelier.projet, a('coupure'))}
        molettes={[a('coupure'), a('reso'), a('saturation'), null]}
        largeur={pose.largeur}
        ou={pose.ou}
      />
    {/if}
  {/snippet}
</Lieu>
```

- **Une place, un écran** : `{ ecrans: [{ id, noms: ['SPACE'] }] }`.
- **Une série** (lequel on règle) : plusieurs `noms` pour un écran, `['OSC 1', 'OSC 2', 'OSC 3']`. Le socle écrit les noms, garde le choix (`etabli.quelDe(id)`) et le donne à l'écran (`pose.quel`).
- **Un écran partagé** (des volets) : plusieurs écrans pour une place, `{ ecrans: [{ id: 'plafond', noms: ['MASTER'] }, { id: 'echo', noms: ['ECHO'] }] }`. Leurs noms sont au-dessus, celui qu'on voit en blanc ; en toucher un autre l'amène, et rien d'autre ne bouge. L'état : `etabli.voletDe(cleDeLaPlace(page, rang))`. Amener un volet sans qu'on le touche (THIS NOTE quand on tient une note) : `etabli.amenerLeVolet(…)`.
- **Les mots d'action** : `actes: [{ mot: 'CLEAR', faire }]` sur un écran ; `allume` quand la chose est en marche, `propose` pour un cadre en pointillé.
- **Une place large** : `large: true` (la grille de COMPOSE) ; la place d'après se met en colonne à sa droite.
- **`page`** : la clé de la page, unique. C'est sous elle que l'état garde les volets et la rangée ; une étape de SOUND a la sienne (`inst:tone`, `kit:hit`).
- **Sur un téléphone** (844 × 390, à l'horizontal) : une seule ligne de noms, deux écrans côte à côte. Les rangées sont celles de l'iPad : les places 0 et 1, puis 2 et 3. Toucher un nom amène son écran avec son voisin de rangée. Une section n'a rien à faire pour cela.
- **`depart`** : la rangée qu'un téléphone montre tant qu'on n'en a amené aucune (COMPOSE s'ouvre sur sa grille, la seconde).
- **Les tailles** : le socle donne à chaque écran sa largeur (`pose.largeur`) ; il est deux fois moins haut. Ne rien mesurer soi-même.
- **Les textes** : `interface/textes/etabli-<fiche>.ts`, en anglais. Les dessins écrivent en capitales : on écrit comme on veut.

## Poser une étape de SOUND

`sections/sound/etapes/<nom>/Etape.svelte` : la section les trouve seule et leur donne le fil des étapes, qu'elles passent tel quel à leur lieu (`<Lieu page="inst:tone" {places} {...fil}>`). Le mode d'emploi : `sections/sound/LISEZMOI.md`. Ce que le socle sait du fil : `Lieu` range ses trois morceaux selon la taille (sur un téléphone, les trois sur une seule ligne de 44 points ; ailleurs le nom et les mots sur une ligne, les onglets dessous) :

- `gauche` : le nom du son et ses deux flèches (`serre` : la place manque, elles s'en vont ; `pleine` : ce que `gauche` prendrait avec elles) ; `droite` : COMPARE, KEEP, VARY.
- `onglets` : reçoit `{ largeur, hauteur }` d'un onglet ; `etapes` : combien il y en a (6 pour un instrument, 5 pour un kit).
- `rangee` : une ligne à la place des noms des écrans (les familles, à PICK). Elle reste quand une feuille s'ouvre, et la ferme elle-même.
- `feuille` : `{ titre, contenu }`, ce qui s'ouvre à la place des écrans sans quitter l'étape (la liste des sons, celle des effets) ; sans `rangee`, le socle écrit le titre et CLOSE.

## Poser une brique

```svelte
<Brique
  id="phare"
  page={pageDe(atelier.projet, pano)}
  molettes={[pano, largeur, echo, reverbe]}
  largeur={pose.largeur}
  ou={pose.ou}
/>
```

- **`page`** : ce qu'elle montre, une page de `../pupitre/pages.ts` (`pageDe(projet, adresse)`, `pageDUnFil`, `pageDeLaChaine`, `pageDesFuts`…) : le dessin, et ses valeurs lues dans le vrai morceau. S'il y manque une page, on l'y ajoute **à la fin**, sans rien changer à ce que la mini-fenêtre du Mac montre. Rien dans `../pupitre/ecrans/` ne se change à la main.
- **Un mot que le dessin n'a pas** (« LFO 3 », « 5.2 HZ », le nom d'un effet) : `dits` d'une page, par molette ; il s'écrit à la place du choix que désigne la valeur, le temps d'une image. La mini-fenêtre du Mac n'en remplit aucun.
- **`molettes`** : ce qu'écrit chacune des quatre. Une adresse du projet (`{ tranche, rang, id }`) : la brique tourne le réglage dans sa course (un centième par cran, le long de sa courbe ; un choix, un par cran) et l'écrit par `atelier.regler`, le même geste tout le long d'un glissé : **une seule annulation**. Une molette à soi : `{ tourner(crans, geste), toucher?(deux, geste), choix? }`, pour ce qui n'est pas un réglage (choisir la place d'un effet, la lettre d'un nom). `null` : elle ne se tourne pas.
- **Les gestes** : glisser de bas en haut ou de gauche à droite ; la roulette ; un toucher avance un choix d'un ; deux touchers sur un nombre le rendent à sa valeur d'origine. On touche le nom ou la valeur d'une molette, sinon sa colonne (un quart de l'écran).
- **`plus`** : ce que le dessin lit par-dessus ce que dit sa page (`{ piste: '' }` laisse un cartouche vide ; `{ nom: 'LP 24' }`).
- **`toucher(x, y, mot)`** : un toucher qui n'est pas pour une molette (un verre, une étoile, un mot du dessin) ; le point est en points de la dalle (128 × 64). Rendre vrai : c'est pris. Rendre une suite, `{ bouge(x, y), fin(annule) }` : le doigt est à l'écran jusqu'à ce qu'il se lève (glisser d'une étoile à l'autre, PICK).
- **`dessin`** : le dessin, s'il n'est pas au Pupitre mais a sa `FICHE` et ses quatre molettes (le boulier de `ecrans/`) ; sa page donne alors son état seul.
- **`lueur`** : sa lumière, de 0 à 1.
- Elle ne se redessine que si son état change, si la lecture tourne, ou si quelque chose passe dessus. Ce qui doit la faire bouger sans changer son état : `battement.tenir(secondes)`. À l'arrêt, plus une image ne se dessine : l'essai du socle le compte (`battement.images`).
- Ce qu'elle montre est le morceau, ou ce qu'on essaie (`atelier.essai`) : glisser d'une étoile à l'autre fait donc bouger les dessins sans rien écrire.
- **Un dessin qui échoue** laisse son écran noir et le dit une fois au journal ; le morceau continue.
- **Un écran qui n'est pas un dessin du Pupitre** (la grille, le boulier, l'arc, le gué : S413) : `BriqueLibre.svelte`, sur une `ToileLibre` de `toile.ts`.

## Poser une chaîne d'effets

`pieces/chaine/` (S424, son `LISEZMOI.md`) : la guirlande, l'effet de la place choisie et la feuille des effets, pour une piste, un retour ou le général.

## Dessiner hors des écrans

- `<Mot texte="VARY" cadre propose />` : un mot au trait des écrans (`r` : le rayon des grandes lettres, 0 pour les petites capitales ; `k` : pixels par point ; `gris` de 0 à 15).
- `icone(canvas, ECRANS['iris'], etat, w, h, { zone: zoneDe('iris') })` : un dessin réduit à son objet (une piste, un onglet).
- `ToileLibre` : une toile de la taille qu'on veut, transparente ; `ToileEcran` : celle d'un grand écran.
- Les teintes sont dans `etabli.css` (`--etabli-fond`, `--etabli-vif`, `--etabli-fil`) : aucune couleur ailleurs. Aucun mot dans un `.svelte` non plus : `essais/unitaires/etabli-socle.test.ts` parcourt ce dossier, et refuse les deux.
- Les lettres des dessins (`petit`, `fin`, leurs largeurs) s'importent de `lettres.ts` : le fichier de types de `../pupitre/ecrans/lettres.js` n'en nomme que deux, et rien ne se change là-bas.

## Faire passer une annonce

`briques.passer(ecran, etat, duree, sur?)` fait passer un dessin du Pupitre sur une brique de la page, puis l'écran revient. Sans `sur` : l'étagère s'il y en a une, sinon le premier grand écran **qu'on ne règle pas**. Rend faux s'il n'y avait nulle part où passer. `briques.posees` dit celles de la page, dans l'ordre. C'est la place laissée à S414 (`annonces/`), qui décide quoi annoncer.

## Poser une feuille, la bande, l'étagère

- **Une feuille** s'ouvre à la place des écrans, dans toute section : `<nom>/Feuille.svelte` dans ce dossier (`pistes/`, `plan/` : S414), ouverte par `etabli.ouvrir('<nom>')`. Son `<script module>` peut dire `export const titre = 'TRACKS'` (le socle l'écrit, avec CLOSE) et `export const sansBande = true` (sur un téléphone, elle prend aussi la place de la bande). Elle reçoit `{ largeur, hauteur }`. Le « + » des pistes ouvre `pistes`, le nom du morceau ouvre `plan` : tant qu'elles manquent, leur place dit leur nom.
- **La bande** (S412) : `bande/Bande.svelte`, qui reçoit `{ largeur, hauteur, touches, quoi }` : sa taille en points, combien de touches blanches y tiennent à 44 points, et ce qu'elle porte (`'touches'`, `'futs'`, `'scenes'`, `'pistes'` : `enBas()` de `places.ts`). Sa hauteur est ce qui reste sous les écrans ; elle ne les pousse jamais.
- **L'étagère** (S451) : `etagere/Etagere.svelte`, sur un moniteur de 2100 points et plus ; elle reçoit `{ largeur, combien }`.

## Dire ce qui ne va pas, et la vie de l'app (S452)

`vie.svelte.ts`, branché par `entree.ts` dans une coque seulement. Rien à appeler pour une section :

- **Une erreur se dit en passant par `atelier.annoncer(texte, true)`**, comme partout dans l'app : la pieuvre hausse les épaules sur le premier écran libre, avec deux ou trois mots. Ces mots sont dans `textes/etabli-vie.ts` (`enCourt`) : une phrase d'erreur neuve s'y ajoute, sinon le dessin dit « That failed ». Une bonne nouvelle (`annoncer(texte)`) ne se montre pas. Une chose à la fois ; ce qui n'a pas d'écran où passer attend.
- **Le moteur** : tombé ou muet, un dessin ; parti pour de bon, la feuille `panne/`, avec RESTART. ▶ y ramène.
- **Au démarrage**, la pieuvre et son réveil. `?calme` à la suite de l'adresse l'ôte : `ouvrirEtabli` le met toujours, sauf `{ reveil: true }`.
- **Ce qu'un doigt tient** se lâche au `blur` de la fenêtre : l'app passée derrière l'annonce. Une pièce qui tient quelque chose écoute `blur`.
- **Ce qui sait refaire son image** (`Dessinable.lacher`) la lâche quand la mémoire manque et que l'app est derrière.

## Les tailles

`taille.ts` est `mesurer()` de la maquette, sans la page : `mesurer(fenetre, quoi)` rend tout (la largeur d'un écran, les écarts, la hauteur de la bande, la colonne des pistes). Trois façons de tenir :

- **`court`** : l'iPhone à l'horizontal (moins de 520 points de haut). Une ligne de 44 en haut, les pistes en colonne (deux colonnes au-delà de cinq), une ligne de noms, deux écrans, la bande.
- **`couche`** et **`debout`** : l'iPad et le Mac. Deux écrans par rangée ; debout, l'un sous l'autre.
- **l'étagère** : à 2100 points de large et plus, une colonne d'écrans à droite.

Un téléphone tenu debout n'a pas de mise en page : l'app ne se tient qu'à l'horizontal.

- **Sous un doigt** (`mesure.doigt`, la page le sait par `pointer: coarse`) : les noms et les mots prennent 44 points sans rien déplacer, le « + » des pistes aussi. Une pièce de plus qui se touche fait de même, dans son style : `@media (pointer: coarse)`, et toujours à l'horizontal d'un téléphone (`.court`, ou `@media (max-height: 519px) and (orientation: landscape)`).
- **Les marges sûres** de l'appareil (l'encoche, la barre du bas) sont ôtées de la place de la page avant tout calcul (`etabli.css`, `mesure.svelte.ts`).
- **Un écart avec la maquette**, voulu : elle tenait un écran à 250 points au moins, et débordait de 5 points sur un iPhone SE (667 × 375) dès la sixième piste. Ici, sur un téléphone, un écran prend ce qu'il y a.
- Les planches jugent : `essais/unitaires/etabli-socle.test.ts` compare `mesurer()` aux mesures des 47 planches, au point près.

## Essayer

- Sans fenêtre : `npx vitest run essais/unitaires/etabli-socle.test.ts` (les tailles contre `mac/maquettes/etabli/donnees.json`, les lois d'une brique, l'état).
- Devant le vrai moteur, sans Electron entre la page et lui : `ouvrirEtabli(nom, taille, options)` d'`essais/app/etabli.ts`, au-dessus de la coque d'essai (`essais/app/coque-essai.ts`), sur la démo telle que l'app la reprend de la DS (ou `options.projet`). Elle rend la coque (`page`, `attendre`, `photo`, `commande`…) et de plus : `section(nom)`, `piste(place)`, `nom(texte)` (ce qui porte cette étiquette, touché), `ecrans()` (ceux qu'on voit), `brique(id)` (sa place à l'écran, son dessin), `glisser(id, molette, crans)` et `toucher(id, molette, fois)` avec de vrais doigts (la souris sur un Mac), `valeur(adresse)`, `annuler()` et `refaire()` (⌘Z, ⇧⌘Z), `debordements()` (ce qui défile ou sort de la page) et `cibles()` (ce qui se touche sous 44 points). `{ nu: true }` : sans les sections d'essai. Dans la page, `window.etabliOuvert` donne `atelier`, `etabli`, `magasin`, `battement`, `briques`, et les outils des parcours y sont (`window.ici`, `window.haut(tranche, n)` : ce que le moteur dit, les crêtes). Par la file de l'app, un fichier à la fois ; `afterEach(toutFermerLesCoques)`. Une app pas reconstruite (`node outils/construire.mjs`) essaie la page d'avant.
- **Le son du moteur a-t-il changé ?** Se mesure à la crête d'une piste pendant la lecture, sur plus de deux secondes, contre un écart franc (`etabli-socle.test.ts` : l'Arpège perd vingt-cinq décibels filtre fermé, l'essai en demande douze). Jamais à un décibel près : d'un tour du motif à l'autre, une crête bouge de deux ou trois.
- Un élément se trouve par sa constante de texte (`ETABLI.dire.lire`) ou par `data-…` (`data-section`, `data-piste`, `data-ecran`, `data-pose`, `data-place`, `data-feuille`, `data-bande`), jamais par un mot écrit en dur.
- Les photos : `e.photo(nom)` ; l'essai du socle recopie les siennes dans `mac/build/etabli-photos/`, aux cinq tailles, à regarder à côté de `mac/maquettes/etabli/Sound….png`.
- Un essai d'écran : `essais/app/etabli-<nom>.test.ts`, un seul, court, à 844 × 390 (`TAILLES.iphone` d'`etabli.ts`), le geste principal devant le vrai moteur.
- Tout tourne dans Chromium ; l'iPhone est WebKit : rien de plus récent qu'iOS 17.

## L'entrée, et les deux pages d'une coque

- `entree.ts` branche l'app (l'atelier, le dernier morceau, le magasin), pose l'établi, puis suit les fichiers que le système donne à l'app (`recus.ts` : sans écran à lui, il ouvre le morceau à la place de celui qui est là ; ce qui échoue passe par `atelier.annoncer`, que `vie.svelte.ts` montre d'un dessin). `window.atelier` doit déjà y être. `page.html` est sa page quand rien n'est à poser avant elle (Electron) : aucune construction ne la prend aujourd'hui, elle attend le jour où l'établi remplace la fenêtre du Mac.
- Dans une coque (`mac/build/app/coque/`), **`index.html` est l'établi** : c'est la page que l'app de l'iPhone demande (`atelier://app/index.html`). `pont-coque/page/entree.ts` pose le pont, puis charge `entree.ts` d'ici. À côté, **`fenetre.html`** est la fenêtre du Mac par le même pont : aucune coque ne la montre, les essais du pont s'ouvrent sur elle (`ouvrirCoque`, sans option).
- `?nu` à la suite de l'adresse : sans les sections d'essai.
- Dans l'app Mac : View › Pocket layout (`modes/commandes.ts`, `poser.ts`) pose l'établi par-dessus la fenêtre, sur le même morceau, et l'ôte ; la fenêtre reste dessous telle quelle. Sur le Mac, ⌘Z est au menu ; dans une coque, c'est `Etabli.svelte` qui l'entend, avec ⇧⌘Z, la barre d'espace (lire, arrêter) et Échap : il les écoute avant tout le monde et les garde, pour que la fenêtre du Mac, dessous, ne refasse pas le geste. Les autres raccourcis d'un clavier branché sont à S451 (`raccourcis.ts`), qui reprendra ceux-ci.

## Ce que le socle ne fait pas

- Un morceau sans piste montre des places vides et le « + ».
- La ligne des noms d'un téléphone ne garde pas les numéros d'une série qu'on a quittée pour un autre écran de la même place. OSC 1 2 3 n'en ont pas besoin (S421) : TABLE et TUNE sont à la place d'à côté, les deux se voient ensemble.
- Une place partagée n'a qu'un nom par écran : une série dans un volet ne montre que son premier nom sur l'iPad et le Mac.
