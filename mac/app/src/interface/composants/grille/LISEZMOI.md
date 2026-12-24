# composants/grille : les éléments de la nouvelle interface

Chaque élément de `outils/maquettes_grille_base.py` (et ceux de la planche `grille/Systeme`) en composant Svelte 5, aux mêmes mesures et aux mêmes teintes. Tout s'importe de `composants/grille/index.ts` ; les éléments de l'ancienne interface (`../`) restent à elle, avec leurs propres mesures.

```svelte
<script lang="ts">
  import { Bouton, Carte, Molette, Pad, Segments } from '../../composants/grille';
</script>

<Carte souple marge="14px 16px 12px">
  <Segments etiquette="Mesure" noms={['1', '2', '3', '4']} choisi={mesure} choisir={(rang) => lieux.regarder(rang)} />
  <Pad etiquette="Kick, pas 5" allume force={forceDe(velocite)} tenu onclick={…} />
  <Molette id="macro.valeur" nom="Brillance" numero={1} {valeur} changer={(v, geste) => atelier.regler(adresse, v, geste)} />
  <Bouton icone="de" corps={12} hauteur={30}>Idées</Bouton>
</Carte>
```

Pour les voir : `node outils/galerie.ts --grille Systeme` (la planche du système, `galerie/grille/Systeme.svelte`), puis `mac/build/galerie/photos/grille-Systeme.png`.

## Ce que tous partagent

- **La teinte de la piste** est `--piste`, posée sur la fenêtre : tout la prend. `teinte="citron"` (un nom de `teintes.css`) la change pour un élément ; `style={enTeinte('rose')}` pour une zone.
- **Changer** : `changer(valeur, geste)`. La valeur est dans l'unité du registre ; un même numéro de geste (tout un glissé, une touche tenue, un tour de molette) fait une seule annulation. Personne ne garde de valeur : c'est le parent qui la rend.
- **Ce qui porte un réglage** (`Molette`, `PetitFader`, `Glissiere`) a tous les gestes d'une cellule (`../manette.svelte.ts`) : glisser, Maj pour dix fois plus fin, double clic ou Entrée pour taper, Option-clic ou Suppr pour la valeur par défaut, les flèches, Page haut et bas, Début et Fin, la molette de la souris quand on le tient. Sa racine porte `data-reglage="<id>"`, son élément `role="slider"` et ses valeurs : un essai le trouve ainsi.
- **Les teintes** : `teintes.css` ajoute `--kick`, `--caisse`, `--charley` pour tous, et sous `.grille` (la fenêtre, la planche de la galerie) `--discret` et `--legende` des nouvelles maquettes. Aucune couleur en dur ; un mélange : `color-mix(in srgb, var(--piste) 34%, var(--panneau))`.
- **Les textes** ne s'écrivent pas ici : ils arrivent par les propriétés (`etiquette`, `nom`) depuis `textes/`.

## Les éléments

| Élément                                     | S'en servir                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Carte`                                     | une zone de l'écran : fond de façade, coins de 14. `marge`, `rayon`, `panneau` (sur un panneau), `souple` (prend la place qui reste)                                                                                                                                                                                           |
| `Bouton`                                    | 32 de haut, coins de 9 : `icone`, `plein` (rempli de la teinte), `colore` (son texte la prend), `hauteur`, `corps`, `teinte`, `enfonce` ; sans texte, `etiquette` est obligatoire                                                                                                                                              |
| `BoutonNu`                                  | une icône dans un carré de 28, sans fond : `icone`, `etiquette`, `cote`, `taille`, `ton`, `disabled`                                                                                                                                                                                                                           |
| `Segments`                                  | un choix toujours visible : `noms`, `choisi`, `choisir(rang)`, `etiquette` ; `forme="pastilles"` (SIMPLE \| COMPLET), `largeur` (les choix se la partagent), `hauteur`, `corps`, `neutre` (gris, sans teinte), `grises`                                                                                                        |
| `Puce`                                      | une étiquette courte : `teintee`, `pleine`, `teinte`, `hauteur`, `corps`, `icone`                                                                                                                                                                                                                                              |
| `Touche`                                    | une touche du Mac, pour dire un raccourci                                                                                                                                                                                                                                                                                      |
| `Cap`                                       | un titre de zone en capitales : `ton`, `taille`                                                                                                                                                                                                                                                                                |
| `Pad`                                       | ce qu'on touche partout : `allume`, `force` (0 à 1), `queue` (la suite d'une note), `tenu`, `joue` (la lecture y passe), `temps` (premier pas d'un temps), `fantome` (où tomberait la note), `verrou` ; `largeur`, `hauteur`, `rayon` ; sans `etiquette`, c'est un décor ; `garde` : un `div` qui garde le focus après un clic |
| `Couronne`                                  | le dessin d'une molette et de ses quinze diodes : `place` (0 à 1), `taille`, `centre`, `eteinte`, `tenue`, `mod` (une diode citron)                                                                                                                                                                                            |
| `Molette`                                   | une couronne vivante, son numéro, son nom, sa valeur : `id`, `valeur`, `changer`, `nom`, `etiquette`, `numero`, `taille`, `largeur`, `centre`, `eteinte`, `mod`, `tenue` (un contrôleur la tient)                                                                                                                              |
| `Glissiere`                                 | une réglette horizontale : `id`, `valeur`, `changer`, `largeur`, `centre`, `etiquette`                                                                                                                                                                                                                                         |
| `PetitFader`                                | un fader court (la tranche du dock) : `id`, `valeur`, `changer`, `nom`, `centre`, `texte` (à la place de la valeur), `tenu`                                                                                                                                                                                                    |
| `FaderDroit`                                | une dose de 0 à 1 qui n'est pas au registre (le live) : `dose`, `changer(dose)`, `etiquette`, `dit`, `hauteur`, `largeur`, `tenu`                                                                                                                                                                                              |
| `Etiquette`                                 | la pastille blanche qui dit quel contrôleur tient une zone, posée sur le bord du haut d'un élément en `position: relative` : `gauche`                                                                                                                                                                                          |
| `Repere`                                    | les quatre coins blancs autour de ce que montrent les pads d'un contrôleur, dans un élément en `position: relative` de la taille de la zone : `texte`, `bas`, `droite`                                                                                                                                                         |
| `Numero`                                    | le numéro d'une piste (sa place, de 1 à 8) sur un carré de sa teinte : `n`, `taille` (18 dans une place, 20 dans une tranche), `eteint` (on ne l'entend pas)                                                                                                                                                                   |
| `BoutonMS`                                  | couper une piste, l'écouter seule : `sorte` (`'couper'` : rouge allumé, `'seule'` : citron), `lettre` et `etiquette` (de `textes/`), `actif`, `onclick`                                                                                                                                                                        |
| `Miniature`                                 | le motif d'une piste en petit, un décor : `notes` et `rangees` (de `miniatureDe`, `fenetre/boucle.ts`), `largeur`, `hauteur`, `lecture` (le pas, ou null), `choisie`, `eteinte`, `debut` et `pas` (une mesure : `debut={16} pas={16}`), `nue` (sans fond ni traits), `opacite`, `grande` (dans une tranche)                    |
| `FaderDePlace`                              | le fader d'une place, 20 de large : `id`, `valeur`, `changer`, `etiquette`, `hauteur`, `eteint`, `tenu` ; il porte n'importe quel réglage (le volume, le pano, un envoi, une macro) et a tous les gestes d'une cellule                                                                                                         |
| `NiveauDePlace`                             | son niveau, en diodes de 4 × 3 : `niveaux` (une colonne chacun, de 0 à 1 : `placeDb` de `composants/courbes` ; deux pour le général), `hauteur`, `eteint`                                                                                                                                                                      |
| `Feuille`                                   | la carte d'une feuille (la fenêtre pose le voile) : `etiquette`, `largeur`, `hauteur`, `marge`, `ecart`                                                                                                                                                                                                                        |
| `Icone`                                     | une icône des nouvelles maquettes : `nom` (`ICONES` de `icones.ts`), `taille`, `epaisseur`                                                                                                                                                                                                                                     |
| `Logo`, `Menu`, `Saisie`, `Toile`, `Voyant` | ceux d'avant la grille, tels quels (`../LISEZMOI.md`)                                                                                                                                                                                                                                                                          |

## Le pad, dans ses dix états

Éteint (rien), un temps (`temps`), la lecture y passe (`joue`), doux, moyen, fort (`allume` et `force` : `forceDe(45)`, `forceDe(72)`, 1), la suite d'une note (`allume queue`), tenu (`tenu`), verrouillé (`verrou`), où tomberait la note (`fantome`). Un pad fait 56 × 34 au moins.

## À savoir

- `icones.ts` est fabriqué d'`ICONES` de `maquettes_grille_base.py`, forme pour forme ; un essai compare les deux. Une icône de plus s'ajoute aux deux.
- `Segments` sans `neutre` prend la teinte de la piste ; les maquettes passent `None` pour un choix qui n'est à aucune piste (un format de fichier) : `neutre`.
- `FaderDroit` n'a pas les gestes d'une cellule (ni saisie, ni Maj) : glisser, les flèches, Début, Fin, Suppr.
- Ce qui n'est pas encore ici et que les maquettes dessinent : le long fader d'une colonne et ses diodes (`fader`, `niveaux` de `maquettes_grille_base.py`), pour Jouer et Mixer ; le pad du live (`pad_live`).

## Les éléments de la fenêtre à deux modes (S100)

`Numero`, `BoutonMS`, `Miniature`, `FaderDePlace` et `NiveauDePlace` sont ce que la bande des pistes, le mixage et le live se partagent (`place()`, `fader_piste()`, `bouton_ms()` et `vignette()` d'`outils/maquettes_compo.py`). `galerie/compo/Places.svelte` les assemble en places, là où `compo/Compo` les dessine : `node outils/galerie.ts --compo Places`.

- Une place : `FaderDePlace` puis `NiveauDePlace`, à 3 l'un de l'autre (27 de large à eux deux).
- `NiveauDePlace` : à 0 ou moins, rien ne s'allume. Les diodes allumées sont dessinées une fois ; le niveau ne fait que les découvrir, d'une hauteur calée sur une diode : un relevé du moteur ne change qu'un nombre par colonne.
- `Miniature` ne se touche pas et ne se nomme pas : c'est ce qui la porte qui le fait. Sa lecture avance au pas, par `transform`.
- La teinte de plus, `--ambre`, est dans `modes/teintes.css` (les teintes de ce dossier sont celles de `K`, qui ne l'a pas) : `style={enTeinte('ambre')}`.

## Ce que les essais vérifient

`essais/unitaires/grille-regles.test.ts` : les teintes contre `K`, aucune couleur en dur, chaque teinte employée existe, les icônes des maquettes, aucun texte hors de `textes/`. `essais/app/grille-vues.test.ts` : la vue `Systeme` contre `grille/Systeme.png`, quatre zones à 0,00 %. `essais/app/compo-vues.test.ts` : la vue `Places` contre `compo/Compo.png` (trois places à 0,00 %, deux à 0,17 et 0,76 % : les notes de D et l'arpège, comme la boucle). `essais/app/grille-socle.test.ts` : une molette glissée, au clavier, à la molette de la souris et tapée ; un fader ; les segments.
