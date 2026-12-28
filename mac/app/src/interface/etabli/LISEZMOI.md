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
| `toile.ts`, `lettres.ts`, `Mot.svelte`          | dessiner au trait des écrans : une toile libre, un mot, un dessin réduit à son objet                                                                                       |
| `Etabli.svelte`, `Haut.svelte`, `Pistes.svelte` | la page, sa ligne du haut, ses pistes                                                                                                                                      |
| `trouver.ts`                                    | ce qui se pose seul : les sections, les feuilles, la bande, l'étagère                                                                                                      |
| `essai/`                                        | deux sections d'essai, qui partent quand les vraies arrivent                                                                                                               |
| `page.html`, `entree.ts`, `poser.ts`            | l'entrée de la page ; la poser par-dessus la fenêtre du Mac                                                                                                                |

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
    { ecrans: [{ id: 'iris', noms: ['FILTER 1', 'FILTER 2'] }] },
    { ecrans: [{ id: 'diapason', noms: ['BODY'] }] },
  ];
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
- **Les tailles** : le socle donne à chaque écran sa largeur (`pose.largeur`) ; il est deux fois moins haut. Ne rien mesurer soi-même.
- **Les textes** : `interface/textes/etabli-<fiche>.ts`, en anglais. Les dessins écrivent en capitales : on écrit comme on veut.

## Poser une étape de SOUND

`sections/sound/etapes/<nom>/Etape.svelte`. C'est la section SOUND (S420) qui les trouve et pose le fil des étapes ; une étape est une page comme une autre : elle rend `<Lieu page="inst:<nom>" …>`. Ce que le socle sait du fil : `Lieu` prend trois morceaux de plus, que la section lui passe, et les range selon la taille (sur un téléphone, les trois sur une seule ligne de 44 points ; ailleurs le nom et les mots sur une ligne, les onglets dessous) :

```svelte
<Lieu page="inst:tone" {places} {gauche} {onglets} {droite} etapes={6}>
```

- `gauche` : le nom du son et ses deux flèches ; `droite` : COMPARE, KEEP, VARY.
- `onglets` : reçoit `{ largeur, hauteur }` d'un onglet ; `etapes` : combien il y en a (6 pour un instrument, 5 pour un kit).
- `rangee` : une ligne à la place des noms des écrans (les familles, à PICK).
- `feuille` : `{ titre, contenu }`, ce qui s'ouvre à la place des écrans sans quitter l'étape (la liste des sons, celle des effets) ; le socle écrit le titre et CLOSE.

`essai/Sound.svelte` en est un exemple entier, à remplacer.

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
- **`molettes`** : ce qu'écrit chacune des quatre. Une adresse du projet (`{ tranche, rang, id }`) : la brique tourne le réglage dans sa course (un centième par cran, le long de sa courbe ; un choix, un par cran) et l'écrit par `atelier.regler`, le même geste tout le long d'un glissé : **une seule annulation**. Une molette à soi : `{ tourner(crans, geste), toucher?(deux, geste), choix? }`, pour ce qui n'est pas un réglage (choisir la place d'un effet, la lettre d'un nom). `null` : elle ne se tourne pas.
- **Les gestes** : glisser de bas en haut ou de gauche à droite ; la roulette ; un toucher avance un choix d'un ; deux touchers sur un nombre le rendent à sa valeur d'origine. On touche le nom ou la valeur d'une molette, sinon sa colonne (un quart de l'écran).
- **`plus`** : ce que le dessin lit par-dessus ce que dit sa page (`{ piste: '' }` laisse un cartouche vide ; `{ nom: 'LP 24' }`).
- **`toucher(x, y, mot)`** : un toucher qui n'est pas pour une molette (un verre, une étoile, un mot du dessin) ; le point est en points de la dalle (128 × 64). Rendre vrai : c'est pris.
- **`lueur`** : sa lumière, de 0 à 1.
- Elle ne se redessine que si son état change, si la lecture tourne, ou si quelque chose passe dessus. Ce qui doit la faire bouger sans changer son état : `battement.tenir(secondes)`.
- **Un écran qui n'est pas un dessin du Pupitre** (la grille, le boulier, l'arc, le gué : S413) : `BriqueLibre.svelte`, sur une `ToileLibre` de `toile.ts`.

## Dessiner hors des écrans

- `<Mot texte="VARY" cadre propose />` : un mot au trait des écrans (`r` : le rayon des grandes lettres, 0 pour les petites capitales ; `k` : pixels par point ; `gris` de 0 à 15).
- `icone(canvas, ECRANS['iris'], etat, w, h, { zone: zoneDe('iris') })` : un dessin réduit à son objet (une piste, un onglet).
- `ToileLibre` : une toile de la taille qu'on veut, transparente ; `ToileEcran` : celle d'un grand écran.
- Les teintes sont dans `etabli.css` (`--etabli-fond`, `--etabli-vif`, `--etabli-fil`) : aucune couleur ailleurs.

## Faire passer une annonce

`briques.passer(ecran, etat, duree, sur?)` fait passer un dessin du Pupitre sur une brique de la page, puis l'écran revient. Sans `sur` : l'étagère s'il y en a une, sinon le premier grand écran **qu'on ne règle pas**. Rend faux s'il n'y avait nulle part où passer. `briques.posees` dit celles de la page, dans l'ordre. C'est la place laissée à S414 (`annonces/`), qui décide quoi annoncer.

## Poser une feuille, la bande, l'étagère

- **Une feuille** s'ouvre à la place des écrans, dans toute section : `<nom>/Feuille.svelte` dans ce dossier (`pistes/`, `plan/` : S414), ouverte par `etabli.ouvrir('<nom>')`. Son `<script module>` peut dire `export const titre = 'TRACKS'` (le socle l'écrit, avec CLOSE) et `export const sansBande = true` (sur un téléphone, elle prend aussi la place de la bande). Elle reçoit `{ largeur, hauteur }`. Le « + » des pistes ouvre `pistes`, le nom du morceau ouvre `plan` : tant qu'elles manquent, leur place dit leur nom.
- **La bande** (S412) : `bande/Bande.svelte`, qui reçoit `{ largeur, hauteur, touches, quoi }` : sa taille en points, combien de touches blanches y tiennent à 44 points, et ce qu'elle porte (`'touches'`, `'futs'`, `'scenes'`, `'pistes'` : `enBas()` de `places.ts`). Sa hauteur est ce qui reste sous les écrans ; elle ne les pousse jamais.
- **L'étagère** (S451) : `etagere/Etagere.svelte`, sur un moniteur de 2100 points et plus ; elle reçoit `{ largeur, combien }`.

## Les tailles

`taille.ts` est `mesurer()` de la maquette, sans la page : `mesurer(fenetre, quoi)` rend tout (la largeur d'un écran, les écarts, la hauteur de la bande, la colonne des pistes). Trois façons de tenir :

- **`court`** : l'iPhone à l'horizontal (moins de 520 points de haut). Une ligne de 44 en haut, les pistes en colonne (deux colonnes au-delà de cinq), une ligne de noms, deux écrans, la bande.
- **`couche`** et **`debout`** : l'iPad et le Mac. Deux écrans par rangée ; debout, l'un sous l'autre.
- **l'étagère** : à 2100 points de large et plus, une colonne d'écrans à droite.

Un téléphone tenu debout n'a pas de mise en page : l'app ne se tient qu'à l'horizontal.

## Essayer

- Sans fenêtre : `npx vitest run essais/unitaires/etabli-socle.test.ts` (les tailles contre `mac/maquettes/etabli/donnees.json`, les lois d'une brique, l'état).
- Devant le vrai moteur, sans Electron entre la page et lui : `ouvrirEtabli(nom, taille, options)` d'`essais/app/etabli.ts`, au-dessus de la coque d'essai (`essais/app/coque-essai.ts`). Elle rend la coque (`page`, `attendre`, `photo`, `commande`…) et de plus : `section(nom)`, `piste(place)`, `brique(id)` (sa place à l'écran, ses valeurs), `glisser(id, molette, crans)` et `toucher(…)` avec de vrais doigts, `valeur(adresse)`, `sansDefiler()`, `cibles()` (ce qui se touche sous 44 points), `annuler()`. Par la file de l'app, un fichier à la fois ; `afterEach(toutFermerLesCoques)`. Une app pas reconstruite (`node outils/construire.mjs`) essaie la page d'avant.
- Un essai d'écran : `essais/app/etabli-<nom>.test.ts`, un seul, court, à 844 × 390 (`TAILLES.iphone` d'`etabli.ts`), le geste principal devant le vrai moteur.
- Tout tourne dans Chromium ; l'iPhone est WebKit : rien de plus récent qu'iOS 17.
