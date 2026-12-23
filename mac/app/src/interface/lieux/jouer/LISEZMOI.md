# lieux/jouer : Jouer, en mode simple (S69)

D'après `matrice`, `jouer_gauche`, `effets_live` et `jouer_droite` de `outils/maquettes_grille.py` ; la planche est `grille/Jouer`, et `grille/JouerDuo` avec les repères des contrôleurs.

| Fichier                                | Quoi                                                                                     |
| -------------------------------------- | ---------------------------------------------------------------------------------------- |
| `Lieu.svelte`, `place.ts`              | l'assemblage ; les mesures selon la place (`placer(largeur, hauteur, colonnes)`)         |
| `Matrice.svelte`, `TeteScenes.svelte`  | les têtes de colonnes, une rangée par scène ; `colonnes` : celles qu'on veut             |
| `Scene.svelte`                         | une scène : lancer, annuler, sa durée, son menu ; une place vide en ajoute une           |
| `Tranche.svelte`, `General.svelte`     | sous une colonne : couper, isoler, le fader, le niveau ; le général                      |
| `LongFader.svelte`, `Diodes.svelte`    | le long fader d'un réglage du registre ; une colonne de diodes, avec sa crête            |
| `Moment.svelte`                        | « En ce moment »                                                                         |
| `PanneauLive.svelte`, `PadLive.svelte` | le live : quatre faders, huit pads à tenir                                               |
| `colonnes.ts`                          | les treize colonnes (`COLONNES`, `HUIT`), leurs réglages, leur nom, les durées proposées |
| `gestes.ts`                            | ce qu'on fait d'une colonne ou d'une scène : à appeler aussi d'un contrôleur             |
| `isoler.ts`                            | n'écouter qu'un fût, sans réglage au registre                                            |
| `mesures.svelte.ts`                    | le niveau des fûts, lissé ; les crêtes tenues du général                                 |

L'état partagé est dans `etat/live.svelte.ts`, la lecture du morceau dans `etat/atelier.svelte.ts` (`etat/LISEZMOI.md`, « Le morceau et le live »).

## Ce qu'il fait

- **Lire lit le morceau** tant que ce lieu est montré, d'où il s'est arrêté ; « Lire du début », à l'arrêt, repart de zéro. Passer à Composer n'arrête rien : la touche suivante y lira la boucle. La boucle qui jouait en arrivant continue, et « En ce moment » le dit (« la boucle tourne ») ; une scène lancée y tourne à son tour.
- **Une scène** se lance en touchant sa rangée. Demandée, elle porte une croix, « En ce moment » dit dans combien de mesures elle part, et la toucher encore (ou Annuler) y renonce. Celle qui suit d'elle-même porte le même « ensuite », sans la croix.
- **La rangée qui joue montre ce qu'on entend** : pleine si la colonne sonne, sombre si elle est coupée, un cadre si elle sonne sans que la scène la demande (écoutée seule). À l'arrêt, les têtes ne disent que les coupures.
- **Une durée** se choisit par quatre mesures : une scène ne fait pas repartir la boucle de quatre. Une autre, venue de la DS, reste dans la liste.
- **Une scène neuve** part de la dernière.
- **Les faders** règlent ce que dit `live.banque` : le même réglage que l'APC (`modele/manettes/vues.ts`, `adresseDeFader`). « Macros » : les huit de la piste choisie, qu'on choisit en touchant la tête de sa colonne ; les niveaux se cachent alors.
- **Isoler un fût** : la batterie écoutée seule et ses autres fûts coupés, en une annulation. Un deuxième casque ajoute un fût ; le dernier relâché rend les coupures d'avant (gardées avec l'écran, `jouer.isoles`, et crues seulement si le projet y répond encore). Limite : un fût que la scène ne joue pas reste muet, alors qu'une piste isolée joue quand même. Le séquenceur sait isoler un fût ; il manque un réglage `fut_jeu.solo`.

## S'en servir ailleurs

- **Jouer complet** : `<Matrice colonnes={COLONNES} largeur scenes hauteur />`, `<Tranche>`, `<General>`, `<PanneauLive hauteur={…} />`, `gestes.ts` (`doublerLaScene`, `deplacerLaScene`, `retirerLaScene`, `nommerLaScene`) ; `$effect(() => atelier.menerLeMorceau())`. Les cinq derniers fûts n'ont pas de teinte à eux : ils prennent celle de la batterie.
- **Mixer** : `<PanneauLive>`, `<LongFader>` (toute hauteur), `<Diodes crete>`.
- **Le live au moteur** : fait par S63, dans `etat/live.svelte.ts`. Mener le panneau, d'où qu'on vienne, c'est `live.doser(effet, dose)` ; ce que chaque geste fait au son : `mac/moteur/src/live/LISEZMOI.md`.
- **Un contrôleur** : `live.doser`, `live.tenir(effet, dose)`, `live.banque`, `live.moment.scene`, `atelier.demandee`, `atelier.lancerScene`, `isoler(COLONNES[5 + fut])`. Les repères se posent seuls dès que `lieux.manettes.reperes`.

## L'écart mesuré (23 décembre 2026, à 1440 × 900)

| Zone                                                      | `Jouer` | `JouerReperes` (`JouerDuo`) |
| --------------------------------------------------------- | ------- | --------------------------- |
| la matrice                                                | 0,07 %  | 0,07 %                      |
| les faders                                                | 0,20 %  | 0,20 %                      |
| les scènes, le général, en ce moment, le live, le morceau | 0,00 %  | 0,00 %                      |

La matrice : les modèles des trois fûts sont ceux du kit Néon qui joue (Cœur, Acier, Fil), la planche en nomme d'autres. Les faders : le volume d'un fût est en % au registre (`fut_couleur.volume`), la planche l'écrit en dB ; ses repères sont donc aux quarts.

## Ce que les essais vérifient

`essais/unitaires/jouer-deroule.test.ts` : lire, reprendre, lancer, annuler, le moment, le live, les colonnes, isoler, la place. `essais/app/grille-jouer.test.ts` : chaque geste dans la galerie, quatre tailles de fenêtre ; puis, avec le vrai moteur, le morceau lu jusqu'au bout, une scène lancée et annulée, couper, écouter seule, un fût seul, une case éteinte.
