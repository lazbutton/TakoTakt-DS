# bureau : la nouvelle fenêtre du Mac (S601 et après, `mac/PLAN-MAC.md`)

L'écran de la maquette `outils/maquettes_bureau/` (elle fait foi, avec ses planches `mac/maquettes/bureau/`), sur le vrai morceau et le vrai moteur, à la souris. Une seule toile, d'un bord à l'autre, en vecteurs. La fenêtre d'avant (`../modes/`) s'ouvre toujours d'office : View › New window, Classic window (`quelle.svelte.ts`, le choix se garde). Passer de l'une à l'autre n'arrête pas le son.

Rien du morceau n'est gardé ici : il se lit dans `atelier` et s'écrit par `atelier.regler` et `atelier.faire`, jamais par `magasin.envoyer`. La toile, les traits, les teintes et les gestes d'un bras sont ceux de l'iPhone (`../bras/`) : on les importe, on n'y écrit pas.

## Les fichiers

| Fichier                               | Quoi                                                                                                                                                             |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page.ts`                             | **le contrat** d'un lieu, d'une feuille, d'un panneau, d'une bande, d'une zone : à lire d'abord                                                                  |
| `lieux/<nom>/lieu.ts`                 | un lieu, trouvé seul : `compo`, `sound`, `mix`, `live` ; sans fichier, il est éteint. Celui de COMPO attend la grille (S610)                                     |
| `feuilles/<nom>/feuille.ts`           | ce qui s'ouvre à la place d'un lieu (`bureau.ouvrir(nom)`) : `type`, `neuf`, `panne`                                                                             |
| `panneaux/<nom>/panneau.ts`           | le réglage, à droite : un lieu le nomme (`droite: () => 'son'`) ; COMPO nomme déjà `son` (S602)                                                                  |
| `bandes/<nom>/bande.ts`               | ce qu'on joue, en bas : un lieu la nomme (`bas: () => 'clavier'`)                                                                                                |
| `rec/rec.ts`                          | le rond REC de la barre (`Rec` de `page.ts`) ; sans lui, il est éteint (S614)                                                                                    |
| `etat.svelte.ts`                      | `bureau` : le lieu, la feuille, la croix (LE cadre de l'écran), un nom qu'on écrit                                                                               |
| `place.ts`                            | où va chaque chose, en une fonction pure ; `ligneDuBras` pour un trait qui part d'un bras                                                                        |
| `souris.ts`                           | ce que fait une cible (`Actes`) : cliquer, double-cliquer, bouton droit, tirer, suivre, jouer, la molette, ⇧                                                     |
| `clavier.ts`                          | les touches de la fenêtre ; un lieu, un panneau, une bande passent avant (`touche`)                                                                              |
| `traits.ts`                           | dessiner : tout ce que l'iPhone a (`trait`, `mot`, `lib`, `nombre`, `choix`, `sous`, `cadre`…), et `bouton`, `mots`, `champ`, `chevronBas`. N'importer que d'ici |
| `dessin.ts`                           | `poserUnDessin` : un dessin du Pupitre, n'importe où, à n'importe quelle taille                                                                                  |
| `toile.ts`, `ecran.svelte.ts`         | la toile en rectangles ; ce qui se redessine, quand, le fondu, le survol                                                                                         |
| `barre.ts`, `colonne.ts`, `gestes.ts` | la barre du haut, les bras, ce qu'on fait d'un bras                                                                                                              |
| `commandes.ts`, `Feuilles.svelte`     | le menu de macOS ; les feuilles d'avant (départ, import, export, réglages), posées telles quelles tant que la fenêtre n'a pas les siennes                        |
| `Fenetre.svelte`, `quelle.svelte.ts`  | le seul composant ; laquelle des deux fenêtres                                                                                                                   |

## Poser un lieu

```ts
// lieux/mix/lieu.ts : MIX s'allume dans la barre et au menu, rien d'autre à inscrire
export const lieu: Lieu = {
  besoins: () => ({ bras: false, droite: true, bas: 0 }), // la colonne, le panneau, ce qu'on joue (sa hauteur ; 0 : rien)
  droite: () => 'son',
  zones: (b, P) => [
    {
      nom: 'les faders',
      x: b.x,
      y: b.y + 100,
      l: b.l,
      h: b.h - 100,
      dessiner(X, l, h) {
        // Ici, (0, 0) est le coin de la zone.
        const a = { tranche: atelier.piste, rang: 0, id: 'tranche.volume' } as const;
        mot(X.E, 0, 0, 'VOLUME');
        X.cible(0, 20, 60, h - 20, {
          nom: 'volume',
          valeur: () => versNorme(R, atelier.valeur(a)),
          glisser: (d, v0, g) => atelier.regler(a, deNorme(R, v0 + d / 120), g.numero),
          double: (g) => atelier.regler(a, R.defaut, g.numero),
          molette: true,
        });
      },
    },
  ],
};
```

- **Les unités** sont celles de l'iPhone : un mot y a la même taille. La fenêtre en fait 960 × 618 au plus petit (1180 × 760 points), 960 × 600 à 1440 × 900, 1129 × 635 à 1920 × 1080, 1506 × 847 à 2560 × 1440. Une unité vaut de 1,23 à 1,7 point, jamais plus : ce qui grandit, c'est le milieu. **24 points font 19,6 unités** dans la plus petite fenêtre : une cible en fait 20.
- **Se ranger d'après `b`**, la boîte du milieu (ou celle du panneau : 256 unités de large, une page de l'iPhone y tient telle quelle). `zones` et `besoins` ne lisent que ce qui change les places.
- **Découper.** Une zone se refait en entier dès que ce qu'elle a lu change. Tout changement du morceau refait celles qui lisent `atelier.projet` ; `X.pasEntier`, à chaque pas ; `X.pas`, `X.niveau`, `poserUnDessin`, à chaque image. Ce qui bouge à chaque image a donc sa zone, la plus petite possible, et une grille n'en lit rien : sa tête de lecture est une zone étroite à côté, ou se contente de `X.pasEntier`.
- **Deux zones ne se recouvrent pas.** Ce qui dépasse se dit (`air`), et la voisine le laisse. Ce qui traverse tout l'écran (le fil de SOUND) se trace dans `traverser`, en unités de la fenêtre : chaque zone en montre sa part.
- **Une cible** a un nom unique à l'écran. Tirer : `glisser` (le chemin, vers la droite ou vers le haut ; `g.sens` dit par où elle est partie, `g.dx` et `g.dy` chaque axe) ; ⇧ y est dix fois plus fin sans rien faire. Peindre, un pavé, un fader qui suit la souris : `suivre`. Une grille de mille cases est **une** cible à `suivre`, pas mille.
- **Un geste, un « défaire »** : passer `g.numero` (le `numero` de `suivre`) à `atelier.regler` ou `atelier.faire`. Les crans de molette qui se suivent en font un seul.
- **La molette ne fait rien** sans `molette` : on survole sans dérégler. À ne pas mettre sur ce qui défile.
- **Le survol** entoure d'un filet gris ce qui se touche ; `nue: true` l'ôte d'une grille ou d'un dessin.
- **Le bouton droit** : `droit`. Une cible de l'iPhone qui a un `long` le reçoit là.
- **Tout se lâche** quoi qu'il arrive (la souris lâchée dehors, l'app passée derrière) : `lacher(true)` est appelé. Ce qu'une zone tient d'elle-même se lâche là.
- **Un nom qu'on écrit** : `bureau.nommer('scene', avant, (nom) => …)`, et `champ(X.E, x, y, bureau.saisie)` à sa place tant que `bureau.saisie?.quoi === 'scene'`.
- **Un seul cadre** (`cadre`) : ce que dit `bureau.croix`, la même que `bras.croix`. **L'ambre** (`AMBRE`, `attend`) est à ce qui attend la mesure, et à rien d'autre.
- **Le fondu** se fait seul quand le lieu, la feuille ou le panneau change ; `page: () => 'filtre'` le demande à l'intérieur d'un lieu.
- **Un emprunt à l'iPhone** : sa `Contexte` et ses `Actes` sont acceptés tels quels ; `X.dans(x, y, (Y) => dessinerCela(Y, …))` pose ailleurs une pièce qui compte de 0.
- **Une annonce** (`annoncer(…)` de l'établi) passe sur la pieuvre de la colonne ; sans colonne, nulle part.
- **Les textes** : `../textes/bureau-<fiche>.ts`, en anglais, en capitales. Aucun contrôleur, ni dessiné ni nommé.

## À savoir

- **La barre** est centrée sur les trois feux de macOS, et le nom du morceau commence après eux. Ses vides déplacent la fenêtre (`ecran.prises`) : une cible de plus dans la zone « barre » s'en ôte d'elle-même.
- **Le menu** suit la fenêtre que la page dit montrer (`menu.montrer` du pont) : ⌘1 à ⌘4 sont COMPO, SOUND, MIX, LIVE dans la nouvelle ; un lieu pas fait y est éteint.
- **La taille de l'interface** (⌘+) grossit la page, comme dans l'autre fenêtre : `place.ts` n'en sait rien.
- **Ce que coûte une image**, à deux pixels par point (calcul de la page, relevé dans `mac/build/bureau-image-*.txt`) : 0,9 ms en lecture et 1,4 ms pour tout redessiner à 2560 × 1440, à peu près autant aux trois autres tailles. Tout redessiner et attendre que les pixels soient peints : 11 à 13 ms à 2560 × 1440 ; cela n'arrive qu'en changeant de lieu ou de taille.
- **Passer d'une fenêtre à l'autre** n'envoie aucun message au moteur (`mac/build/bureau-passage.txt`).
- **Les contrôleurs** du menu s'ouvrent dans la fenêtre d'avant.

## Dans un essai

`essais/unitaires/bureau-<nom>.test.ts` pour les lois ; `essais/app/bureau-<nom>.test.ts` devant le vrai moteur, après `node outils/construire.mjs` : `ouvrirLeBureau(nom, TAILLES.portable)` d'`essais/app/bureau.ts`, avec une vraie souris. Dans la page, `window.bureauOuvert` a tout (`atelier`, `bureau`, `ecran`, `poserUnLieu`…) ; `ecran.releve` dit combien de fois chaque zone s'est dessinée, et ce que cela a coûté. `b.plaintes()` relève les erreurs dans la page même : le journal de l'app ne les entend pas. `BUREAU_GRAINE=<n>` change le hasard ; `morceauxDeLaDs` (`bureau-morceaux.ts`) donne trente morceaux de la DS.
