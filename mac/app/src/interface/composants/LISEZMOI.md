# composants : les éléments des maquettes, vivants

Chaque fonction de `outils/maquettes_mac_base.py` (et les écrans de `maquettes_mac.py` qui servent à plusieurs pages) en composant Svelte 5, aux mêmes mesures et aux mêmes teintes. Tout s'importe de `composants/index.ts` :

```svelte
<script lang="ts">
  import { Cellule, Module, Onde, Rang } from '../composants';
</script>

<Module titre="Osc 1" droite="Sinus" choisir={(ancre) => …} allume={oui} basculer={() => …}>
  {#snippet ecran()}<Onde points={onde} />{/snippet}
  <Rang>
    <Cellule id="osc1.onde" valeur={v} changer={(valeur, geste) => …} premiere />
    <Cellule id="osc1.fin" valeur={v} changer={…} modulation={{ de: 0.38, a: 0.62, ici: 0.57 }} />
  </Rang>
</Module>
```

Pour les voir et les essayer : `node outils/galerie.ts --ouvrir`. Sans `--ouvrir`, la galerie est photographiée fenêtre cachée et comparée aux maquettes (`mac/build/galerie/photos/`). Voir `../galerie/LISEZMOI.md`.

## Ce que tous partagent

- **La teinte de la piste** est la variable CSS `--piste` : on la pose sur la fenêtre (`style={enTeinte('bleu')}`), tout la prend, les toiles comprises. `teinte="citron"` la change pour un module, une cellule, un choix, un bouton. Les encres sur une teinte ou sur l'ivoire (`--encre`…), l'anneau de focus : `composants.css`.
- **Changer** : `changer(valeur, geste)`. La valeur est dans l'unité du registre. `geste` est un numéro, le même pour tout un glissé, une touche tenue ou un tour de molette : deux changements de même numéro ne font qu'une annulation. Personne ne garde de valeur : c'est le parent qui la rend.
- **Les textes** sont dans `textes/composants.ts` ; les noms de réglages, de choix et de pistes, dans le registre.

## Les composants

| Composant                                    | S'en servir                                                                                                                                                                                                                              |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Module`                                     | `titre`, `ecran` (snippet), `droite` et `choisir(ancre)`, `outils` (snippet à droite du titre), `allume` et `basculer`, `tenu`, `hauteur` de l'écran, `teinte` ; les rangées dedans                                                      |
| `Ecran`, `Charniere`, `Facade`               | ses trois parts ; seules : `<Ecran seul hauteur={100}>`, `<Facade seule marge="10px">`                                                                                                                                                   |
| `Rang`                                       | une rangée de cellules                                                                                                                                                                                                                   |
| `Cellule`                                    | `id`, `valeur`, `changer` ; `modulation`, `tenue` (sinon : quand elle a le focus), `prendre()`, `sansEffet`, `pourquoi` (grisée, et sa bulle dit la raison), `premiere` (pas de filet à gauche), `part` de la rangée, `legende`          |
| `CelluleLibre`                               | l'aspect d'une cellule pour ce qui n'est pas un réglage : `legende`, `texte`, `unite`, `place`, `onclick`                                                                                                                                |
| `Jauge`                                      | `place` de 0 à 1, `centre`, `segments={[rang, nombre]}`, `modulation`                                                                                                                                                                    |
| `Bouton`                                     | `icone`, `plein`, `hauteur`, `enfonce`, le texte dedans ; sans texte, `etiquette` est obligatoire                                                                                                                                        |
| `BoutonNu`                                   | une icône sans fond : `icone`, `etiquette`, `enfonce`, `teinte` quand il l'est                                                                                                                                                           |
| `Choix`                                      | un choix toujours visible : `noms`, `choisi`, `choisir(rang)`, `etiquette`, `forme` : `segments`, `pastilles` (DS \| ATELIER), `ecran` (petits onglets d'un titre), `pages` (onglets soulignés) ; `grises` : les rangs pas encore permis |
| `Menu`                                       | la liste qui s'ouvre : `options`, `choisi`, `choisir`, `fermer(rendre)`, `ancre` (l'élément qui l'appelle), `traits` (les rangs où commence un groupe)                                                                                   |
| `Puce`, `Case`, `Recherche`                  | un filtre qu'on allume ; une case à cocher ; un champ de recherche                                                                                                                                                                       |
| `Liste`                                      | `lignes={[{ nom, detail }]}`, `choisie`, `choisir(rang)`                                                                                                                                                                                 |
| `Tableau`                                    | `colonnes`, `lignes`, `cle(ligne)`, `contenu` (snippet : ligne, colonne, choisie ou non), `choisie`, `choisir`, `ouvrir`, `cocher`                                                                                                       |
| `Fader`                                      | le curseur d'une tranche : `valeur` et `changer` (`tranche.volume`), `niveaux` et `cretes` en dB, `nom`                                                                                                                                  |
| `Niveau`                                     | des diodes qui bougent : `valeurs` de 0 à 1 par voie (`placeDb` pour des dB), `cretes`, `diodes`, `vertical`                                                                                                                             |
| `Diodes`, `Voyant`, `Titre`, `Logo`, `Icone` | des diodes fixes (`teintes`) ; un voyant ; un titre en petites capitales ; le logo ; une icône (`nom`)                                                                                                                                   |
| `Clavier`                                    | `largeur`, `hauteur`, `premiere`, `octaves`, `tenues` (les notes qui sonnent), `secondes` (à peine teintées), `jouer(note, velocite)`, `relacher(note)`                                                                                  |
| `Pad`, `PadFrappe`                           | un pas (`allume`, `joue`, `force`) ; un pad ivoire (`frapper(velocite)`, `lever()`, `disabled`)                                                                                                                                          |
| `Molette`                                    | `nom`, `valeur` de 0 à 1, `changer`, `rappel` (revient au milieu)                                                                                                                                                                        |
| `Macro`, `Dock`                              | une macro (`numero`, `nom`, `valeur`, `changer`) ; le bas de la fenêtre : `macros`, `changerMacro(rang, valeur, geste)`, et dedans de quoi jouer                                                                                         |
| `Onde`, `Relief`, `Harmoniques`, `Spectre`   | des dessins : `points` et `copies` ; `images`, `courante`, `position` ; `parts` ; `couches` (en dB) et `courbe`                                                                                                                          |
| `Enveloppe`                                  | `prefixe` (`env_ampli`…), `valeurs`, `changer(id, valeur, geste)`, `derriere` (les autres), quatre points qu'on attrape                                                                                                                  |
| `Filtre`                                     | `reponse` et `seule` (dB, à intervalles égaux en octaves), `raies`, `balayage`, `points` : chacun dit les réglages de ses deux directions                                                                                                |
| `Poignee`                                    | un point qu'on attrape, sur n'importe quel dessin                                                                                                                                                                                        |
| `Toile`                                      | un `<canvas>` : `dessin(pinceau, donnees)` et `donnees` ; pour un dessin de plus, l'écrire dans `dessins.ts`                                                                                                                             |

## Les gestes

Glisser (de côté ou de haut en bas), Maj pour dix fois plus fin, double clic ou Entrée pour taper (un choix ouvre sa liste, une bascule bascule), Option-clic ou Suppr pour la valeur par défaut, flèches, Page haut et bas, Début et Fin, la molette de la souris sur ce qu'on tient. `manette.svelte.ts` reçoit les événements ; `gestes.ts` et `saisie.ts` font les calculs, sans écran. Une cellule laisse passer Espace, les lettres et tout ce qui a ⌘, Ctrl ou Option : ils sont à l'app. Ce qu'elle a pris a `defaultPrevented`.

Sans unité, un nombre tapé prend celle de l'écran (« 4 » devant « 3.3 kHz » : 4 kHz), sauf s'il sortirait des bornes (« 800 » : 800 Hz). La virgule tapée vaut le point ; « On », « Off », « L 12 », « R 30 » se lisent comme l'écran les écrit.

## Les dessins

- Une seule boucle d'image, `boucle.ts`. Une toile se redessine à l'image qui suit un changement de ses données (une autre référence : un tableau neuf, pas le même rempli à nouveau), de sa taille ou de `--piste` ; au repos, rien ne tourne.
- Ce qui bouge à chaque image se branche par `suivre(f)` : `f` change l'état, et les dessins de la même image le voient.
- 30 dessins animés : de l'ordre de 1,4 ms de calcul par image sur un M4, 120 images par seconde sans en sauter une (`#cadence`, `essais/app/galerie.test.ts`). Le travail de la carte graphique n'y est pas compté.

## Ce que les essais vérifient

`essais/unitaires/` : `gestes`, `saisie` (relit ce que le registre écrit, pour tous les réglages), `courbes`, `touches`, `composants` (aucune couleur en dur, contraste d'au moins 4,5, icônes des maquettes, aucun texte hors de `textes/`). `essais/app/galerie.test.ts` : chaque geste avec de vrais événements, tout au clavier, la teinte, la boucle d'image, l'écart avec les maquettes.
