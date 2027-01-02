# bras : TakoTakt sur iPhone, tenu debout (S501 et après, `mac/PLAN-IPHONE-DEBOUT.md`)

L'écran de la maquette `outils/maquettes_bras/` (elle fait foi, avec ses planches `mac/maquettes/bras/`), sur le vrai morceau et le vrai moteur. Une seule toile, d'un bord à l'autre, en vecteurs ; huit bras, un par piste. Couché, l'iPhone montre le spectacle (`spectacle/`). L'établi (`../etabli/`) est à l'iPad et au Mac : l'iPhone ne le pose jamais, il ne lui emprunte que des lois et des dessins. `poser.ts` choisit, d'après l'appareil et le sens où on le tient. Tourner le téléphone n'arrête pas le son.

Rien du morceau n'est gardé ici : il se lit dans `atelier` et s'écrit par `atelier.regler` et `atelier.faire`, jamais par `magasin.envoyer`.

## Les fichiers

| Fichier                                      | Quoi                                                                                                                                                  |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page.ts`                                    | **le contrat d'une page** et d'une feuille : à lire d'abord                                                                                           |
| `pages/<nom>/page.ts`                        | une page, trouvée seule : `tracks`, `steps`, `sound`, `chords`, `scenes`, `touch`, `mix`, `view`                                                      |
| `feuilles/<nom>/feuille.ts`                  | ce qui s'ouvre à la place d'une page (`bras.ouvrir(nom)`) : `type`, `sons`, `fichiers`, `effets`, `plus`, `neuf`, `general`, `panne`, `scene`, `song` |
| `etat.svelte.ts`                             | `bras` : le mode, l'onglet, la feuille, la croix (LE cadre de l'écran)                                                                                |
| `traits.ts`, `signes.ts`                     | dessiner l'interface : `trait`, `mot`, `lib`, `nombre`, `choix`, `sous`, `cadre`… sous les noms de la maquette ; les teintes des bras                 |
| `doigts.ts`                                  | ce que fait une cible (`Actes`) : toucher, tenir, glisser, être suivie, jouer                                                                         |
| `place.ts`                                   | où va chaque chose, en une fonction pure                                                                                                              |
| `toile.ts`                                   | la toile : l'écran en unités, les vues, les bandes                                                                                                    |
| `ecran.svelte.ts`                            | ce qui se redessine, quand, et ce qui se touche                                                                                                       |
| `cadre.ts`                                   | la ligne du haut, la charnière, les bras, les onglets et la lecture                                                                                   |
| `bande.svelte.ts`, `accords.ts`              | ce qu'on joue en bas : les sept accords de la gamme, le piano, les pads                                                                               |
| `pas/`, `grille/`                            | STEPS : les seize pas, la grille, et ce qu'ils partagent (`pas/LISEZMOI.md`)                                                                          |
| `sound/`, `chords/`                          | les lois et les cases de SOUND et de CHORDS (leur `LISEZMOI.md`)                                                                                      |
| `idee.ts`, `idee-loi.ts`, `veille.svelte.ts` | IDEA : ce que la pieuvre propose pour une variation, et quand elle le reprend                                                                         |
| `trouver.svelte.ts`                          | les pages et les feuilles, trouvées seules                                                                                                            |
| `plus/`                                      | MORE, le reste d'un bras (`plus/LISEZMOI.md`)                                                                                                         |
| `live/`                                      | ce qu'on joue en LIVE (`live/LISEZMOI.md`)                                                                                                            |
| `spectacle/`                                 | le téléphone couché (`spectacle/LISEZMOI.md`)                                                                                                         |
| `scenes/`                                    | SCENES : ce qu'on lance, ce qu'on écrit (`scenes/LISEZMOI.md`)                                                                                        |
| `morceau/`                                   | la feuille du morceau : ouvrir, nommer, partager, régler (`morceau/LISEZMOI.md`)                                                                      |
| `boucle/`                                    | LOOP : attraper, les huit tranches (`boucle/LISEZMOI.md`)                                                                                             |
| `fichiers/`                                  | FILES : des samples, des boucles et des sons du Lab à soi, choisis comme les autres (`fichiers/LISEZMOI.md`)                                          |
| `rec/`                                       | REC (`rec/LISEZMOI.md`)                                                                                                                               |
| `sousledoigt.svelte.ts`                      | ce que plusieurs doigts règlent à la fois : entendu tant qu'on tient, écrit au lever, un « défaire » chacun                                           |
| `gestes.ts`                                  | ce qu'on fait d'un bras : couper, écouter seul, son volume, ajouter, copier, ôter, changer de type                                                    |
| `general/`                                   | ce qui sort : le général et les deux retours, que MASTER ouvre dans MIX (`general/LISEZMOI.md`)                                                       |
| `imprime/`                                   | les bras du Mac : ce qu'on entend d'un bras à plug-in, et ce qui ne s'y entend pas (`imprime/LISEZMOI.md`)                                            |
| `banc/`                                      | le banc de l'app entière, que l'iPhone ouvre dans une page à lui (`banc/LISEZMOI.md`)                                                                 |
| `Toile.svelte`, `poser.ts`                   | le seul composant ; quelle interface la page montre                                                                                                   |

## Poser une page

```ts
// pages/sound/page.ts : l'onglet SOUND s'allume, rien d'autre à inscrire
export const page: Page = {
  besoins: () => ({ page: 150, bande: 58, rail: true }), // en unités ; bande : le piano, les accords ou les pads
  dessiner(X, y, h) {
    const a = { tranche: atelier.piste, rang: 0, id: 'filtre1.coupure' } as const;
    mot(X.E, 35, y + 4, 'CUTOFF', { a: 'c' });
    X.cible(4, y, 62, 40, {
      nom: 'réglage filtre1.coupure',
      faire: () => (bras.croix = a.id),
      valeur: () => versNorme(R, atelier.valeur(a)),
      glisser: (d, v0, g) => atelier.regler(a, deNorme(R, v0 + d / 90), g.numero),
    });
  },
  dessin: () => pageDe(atelier.projet, a), // le dessin du haut : une page du Pupitre (../pupitre/pages.ts)
  surLeDessin: () => ({ nom: 'dessin', valeur, glisser }), // le doigt sur ce dessin
};
```

- **Les unités.** L'écran fait 256 de large ; une unité vaut 1,535 point sur 393. 44 points font 28,7 unités sur un Pro, 30 sur un SE : une colonne de 31 et une rangée de 30 passent partout.
- **La hauteur.** `h` est ce qu'elle a, au moins ce qu'elle a demandé, sauf sur le plus petit iPhone : se ranger d'après `h`. Trop demander rétrécit le dessin du haut (jusqu'à 62 %).
- **Se redessiner.** Rien à demander : ce qu'on lit de Svelte en dessinant redessine la page quand cela change, une fois par image au plus. `X.pasEntier` : à chaque pas de la lecture. `X.pas`, `X.niveau(tranche)` : à chaque image. Sous `if (X.joue)`, une page à l'arrêt ne coûte rien. `dessiner`, `dessin` et `besoins` n'écrivent aucun `$state`.
- **Une cible** a un nom unique à l'écran. Celle qu'on règle par `glisser` reçoit `g.numero`, le même tout le long du geste : un seul « défaire ». `suivre` va du début à la fin sous un même numéro aussi. `tenir` rend de quoi lâcher.
- **Plusieurs doigts règlent ensemble** : l'historique ne suit qu'un geste à la fois. Un réglage glissé passe donc par `sousLeDoigt.ecrire(operation, g.numero)` (TRACKS, SOUND, CHORDS, MIX) ; ce qui s'affiche se lit dans `atelier.essai ?? atelier.projet`. Une opération qui dépend de ce que font les autres doigts se donne en fonction du morceau (KNOBS : les molettes d'un bras qui n'en a pas ne se posent qu'une fois, avec ce qu'on tourne). Les cases de STEPS, la longueur et une scène écrivent encore à chaque mouvement.
- **Un geste interrompu** (un appel, la page qui passe derrière) : ce qui jouait se tait, un réglage reste où il est, `faire` n'a pas lieu, `lacher(true)` est appelé (`lacher(false)` quand le doigt s'est levé de lui-même). Ce qu'une page tient d'elle-même se lâche dans `lacher`.
- **Un dessin qui n'est pas au Pupitre** (le boulier d'`etabli/ecrans/`) : `dessin: () => ({ ...pageDuBoulier(…), sien: { FICHE, dessiner } })`. Une annonce passe toujours devant lui.
- **Un seul cadre** à l'écran (`cadre`) : ce que dit `bras.croix`. Elle se vide en changeant de bras, d'onglet ou de feuille.
- **L'ambre** (`AMBRE`, `attend`) est à ce qui attend la mesure, et à rien d'autre.
- **Le point de retour** (S724) : le drapeau de la charnière, entre REC et COMPO. Un toucher sans point le pose ; ensuite, il y ramène tout le morceau, en jouant, d'un seul « défaire » (`modele/retour.ts`) ; le tenir le repose. Blanc : le morceau en a bougé. Il n'est pas écrit dans le fichier, et un autre morceau l'oublie.
- **Une annonce** passe sur le dessin du haut : `annoncer(…)` de l'établi, tel quel. Un toucher l'ôte.
- **Les textes** : `../textes/bras-<fiche>.ts`, en anglais, en capitales.

## À savoir

- **Ce que coûte une image**, à trois pixels par point, sur le Mac (calcul de la page, `essais/app/bras-socle.test.ts`, relevé dans `mac/build/bras-image-*.txt`) : 0,45 ms en lecture sur TRACKS, 0,2 ms quand seul le dessin du haut bouge, 1,2 à 2,1 ms pour tout redessiner. Tout redessiner et attendre que les pixels soient peints : 7 à 9 ms ; cela n'arrive qu'en changeant de page ou de sens. Pas mesuré sur un iPhone.
- **Rien ne se refait en entier** : l'écran est coupé en sept bandes (`ecran.svelte.ts`), chacune dans un effet de Svelte. Une bande trop haute redessinée à chaque image se voit dans `brasOuverts.ecran.fois`.
- **Le dessin du haut** a droit à quatre unités de plus de chaque côté de sa dalle : à sept ou huit bras, le nom du premier dépasse.
- **Sous plusieurs doigts**, ce qu'une cible règle peut s'en aller (un bras ôté pendant qu'on tire son volume) : l'opération refusée par le modèle (`ErreurOperation`) se perd sans rien dire, tout autre défaut se voit. Un bras qu'un « défaire » vient d'ôter reste à l'écran le temps d'une image : `bras.choisir` l'ignore, et ce qui attend avant d'écrire (une permission, un fichier) regarde d'abord s'il est encore là (une promesse refusée, elle, ne se pardonne pas).
- **Sans aucun bras**, il n'y a que `neuf`. Une feuille qui parle d'un bras s'inscrit dans `D_UN_BRAS` (`etat.svelte.ts`) : sinon, le dernier défait, elle se dessinerait encore, sur rien. L'essai du socle ôte le dernier bras sous chaque feuille du dossier.
- **Sous 44 points** : les touches noires seules (35 × 56).
- **Changer de type** : `changerDeType(tranche, sorte)` et `peutChanger` de `gestes.ts`, au-dessus de l'opération `changer_sorte` du modèle (S512). La piste prend le premier son de son nouveau type et garde ses pas ; revenir à l'ancien type les rend tels quels. Elle peut changer de tranche en route : relire `atelier.piste` après.
- **Un doigt tient, l'autre règle** : une page change ce que fait le dessin du haut d'après son propre état (`ici.tenu`, `pas/`), le geste garde ce qu'il a saisi à la pose.
- **REC** voit passer tout réglage qu'un doigt glisse, d'où qu'il vienne (`rec/LISEZMOI.md`) : une page n'a rien à faire pour lui, sinon donner à `atelier.regler` ou `atelier.faire` le numéro de son geste.
- **Couché**, c'est le spectacle (`spectacle/LISEZMOI.md`), posé et ôté par `poser.ts`.

## Ses essais

`essais/unitaires/bras-socle.test.ts` (la mise en page aux trois tailles, les doigts, les pas d'une ligne, les accords), et `essais/app/bras-socle.test.ts` devant le vrai moteur, après `node outils/construire.mjs` ; ses photos vont dans `mac/build/bras-photos/`. `BRAS_GRAINE=<n>` change le hasard (tiré par `essais/tirage.ts`, qui ne boucle pas), `BRAS_SDS=<fichier>` ouvre un autre morceau de la DS. Pour une page de plus : `ouvrirLesBras(nom, IPHONES.pro)` d'`essais/app/bras.ts`. Des gestes au hasard : `hasard(…)` du même fichier ; son dernier argument dit où va plus d'un geste sur deux, et un échec donne les douze derniers gestes, de quoi le refaire.
