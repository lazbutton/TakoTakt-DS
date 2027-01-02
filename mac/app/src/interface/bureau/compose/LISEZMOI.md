# COMPOSE : la page (S800)

Tout le morceau en haut, une section qu'on écrit dessous, le son du bras à droite, ce qu'on joue en bas. La maquette fait foi : `outils/maquette_compose/`, ses planches `mac/maquettes/compose/`. L'app s'ouvre dessus (S832) ; l'ancienne page, COMPO et SOUND, est à View › Classic page (`bureau.classique`).

La page ne dessine rien. `../lieux/compose/lieu.ts` demande à `place.ts` où va chaque pièce, et pose celles qu'il trouve.

| Fichier             | Quoi                                                                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| `piece.ts`          | **le contrat** d'une pièce, et leurs dix noms                                                              |
| `place.ts`          | où va chaque pièce, en une fonction pure ; les colonnes de la carte, où tombe un pas                       |
| `etat.svelte.ts`    | `compose` : la section qu'on montre, ce qui est ouvert, la séparation, ce qu'on tire                       |
| `lecture.svelte.ts` | `lecture` : LOOP ou SONG, ce qu'on entend, ce qui attend la barre                                          |
| `<nom>/piece.ts`    | une pièce : `poulpe`, `console`, `carte`, `accords`, `ligne`, `editeur`, `son`, `banque`, `mesures`, `fil` |

## Poser une pièce

```ts
// compose/carte/piece.ts : rien à inscrire, la page la trouve à la construction
export const piece: Piece = {
  zones: (C) => [{ nom: 'la carte', ...C.carte, dessiner: carte }],
  touche: (e) => false,
};
```

- **Ce qui n'est pas ouvert vaut `null`** dans `C` (`accords`, `ligne`, `editeur`, `grille`, `son`, `banque`) : la pièce rend alors `[]`. Une pièce qui manque laisse sa place vide.
- **`C.r`** est la hauteur d'un bras, la même dans la console, sur la carte et sous la main de la pieuvre. `ligneDeCompose(C, i, choisi)` rend sa ligne ; `null` quand la carte est repliée et que ce n'est pas le bras choisi.
- **`C.grille`** dit où tombent les pas, quel que soit le bras : la règle d'accords s'aligne dessus, et une bande sans noms commence là elle aussi.
- **`colonnes(mesures, l)`** : les noms, la ligne HARMONY et la carte prennent les mêmes. Une section est large comme elle dure, jamais sous 22 unités ; un morceau court ne remplit pas la carte.
- **Les deux lignes d'en-tête font 18 unités**, 22 points dans la plus petite fenêtre : une cible y déborde d'une unité de chaque côté (`C.cible` : vingt-quatre points, en unités).
- **Le panneau de droite** garde de quoi montrer neuf lignes d'effets ; il reste 90 à 110 unités à `C.mesures`.
- **Ce que `zones` lit** range la page : n'y lire que ce qui change les places.

## Le fil

`fil/` (S803) : de la règle d'accords au son du bras, puis à ce qui sort. Chaque note que joue le bras choisi y court en une demi-seconde, à sa teinte et selon sa force. Elle entre à la hauteur qu'elle a dans la grille ; par le haut quand on ne l'y voit pas : tout le son est ouvert, elle est hors des lignes, ou le bras joue une autre lettre que celle qu'on regarde.

- **Son heure est celle de la tête de lecture** (`X.pas`), et rien ne se lance. Une note qui n'a qu'une chance de jouer n'y court pas : le moteur ne dit pas lesquelles ont joué. Ni le swing ni le décalage d'un pas n'y sont, comme dans la grille.
- **Où est la grille** : la zone « la grille » ou « la bande » que rend la pièce `editeur`. Sans elle, tout entre par le haut.
- **Il part à 27 unités sous le haut de la règle d'accords** (`DEPART`), là où les accords tendent leur corde dans la maquette.

## La séparation

`compose.partage` : ce qu'on a donné à ce qu'on écrit, en unités ; négatif, à la carte. Gardé dans l'app, pas dans le morceau. Ce qu'il vaut vraiment est `C.partage`, et `C.bornes` dit jusqu'où il se tire : `valeur: () => C.partage`, `glisser: (_, v0, g) => (compose.partage = v0 - g.dy)`. Les bras se serrent jusqu'à 24 points, puis la carte se replie d'un coup sur les noms et le bras choisi : entre les deux, il n'y aurait que des lignes trop basses pour la souris.

## LOOP et SONG

- **`compose.choisir(section, tranche?)`** montre une section, et en LOOP y passe à la barre. En SONG, elle se regarde sans que la lecture bouge. `compose.montrer` ne touche jamais à la lecture.
- **Elle s'allume dès le clic** : `lecture.attend` la dit avant que le moteur ait répondu. `temps` ne change qu'au temps ; `lecture.avance`, lui, change à chaque image : le lire dans une zone étroite.
- **LOOP est tenu par le moteur** (`partie_tenue`) : la page ne relance rien, et la section tourne encore dans MIX. Passer par LIVE, ou par l'ancienne page, rend la lecture d'avant.
- **« Lire » part du début de la section**, d'où qu'il vienne (la barre, l'espace, un contrôleur) : `atelier.menerLeMorceau(() => compose.section)`.
- **À la barre** : `atelier.lancerScene`, donc ce que dit « morceau.depart » (une mesure, d'office). `section_lancer` (57300, S802) le fera quoi qu'il dise.
- **La page attend** tant qu'une main est occupée à la section qu'on voit (`laMain.tient`, `main.svelte.ts`) : un champ, un menu, ce que la souris règle ou tire, sa molette, une flèche, un pas tenu d'un pad, un bouton qu'on tourne. Pas ce qui joue tant qu'on le tient. Lâché, elle rejoint (`suivie.ts`) ce qu'on entend, sauf si l'on est allé ailleurs entre-temps.
- **La page suit** ce qu'on entend : en SONG, et quand une scène est lancée d'ailleurs. Pas tant qu'une section demandée attend encore.

## Bouger sans tout redessiner

- **Un mouvement** part par `lancer(cle, duree)` (`../mouvement.ts`) ; la zone qui en lit l'âge (`X.age(cle, duree)`, en secondes) se refait tant qu'il vit, et elle seule, même à l'arrêt.
- **Une zone `dessus: true`** va sur une seconde toile, transparente : une tête de lecture y passe à chaque image sans que la grille se refasse. Celles-là peuvent se recouvrir ; la dernière est devant, et prend la souris la première.
- **Devant tout, dans tous les lieux** (une bulle, un menu) : `../<dossier>/dessus.ts`, `export const dessus: Panneau`. Trouvé seul ; son `touche` passe avant celui du lieu.

## Essayer

`ouvrirLeBureau(nom, TAILLES.portable, { lieu: 'compose' })` ; dans la page, `bureauOuvert.compose`, `.lecture`, `.mouvements`, `.poserUnePiece(nom, piece)`, `.poserUnDessus(nom, panneau)`. Les lois : `essais/unitaires/compose-place.test.ts` ; devant le moteur : `essais/app/compose-socle.test.ts`.
