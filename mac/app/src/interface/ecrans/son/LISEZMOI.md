# L'écran Son (S20)

D'après `mac/maquettes/Main.png`. `Ecran.svelte` pose le fil du son, puis quatre colonnes sur deux rangées : les trois oscillateurs, le mélange, les filtres (deux colonnes), les enveloppes, les LFO. La barre du son au-dessus est dans `../../cadre/EntetePiste.svelte`. La batterie n'a pas cet écran : son onglet « Son » est `../batterie/`.

## Les fichiers

| Fichier                                                                                | Ce qu'il montre                                         |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `Fil.svelte`                                                                           | l'onde à chaque étage, mesurée dès que la piste sonne   |
| `Oscillateur.svelte`                                                                   | l'onde et les voix de l'unisson, ou la table en relief  |
| `Melange.svelte`, `Glisse.svelte`                                                      | les harmoniques du mélange et le bruit ; la glisse      |
| `Filtres.svelte`                                                                       | la réponse, les raies des notes tenues, les deux points |
| `Enveloppes.svelte`, `Enveloppe.svelte`                                                | les trois enveloppes, avec leurs points                 |
| `Lfos.svelte`                                                                          | les quatre LFO ; dessiné, le dessin de `../modulation/` |
| `CyclesLfo.svelte`                                                                     | la forme d'un LFO, deux cycles, et sa tête de lecture   |
| `faces.ts`                                                                             | la face de chaque module, l'enveloppe et le LFO montrés |
| `piste.ts`                                                                             | lire et changer les réglages de la piste choisie        |
| `ondes.ts`, `tables.ts`, `filtre.ts`, `loiEnveloppe.ts`, `modulations.ts`, `glisse.ts` | les lois des dessins, sans Svelte                       |

## Ce qu'il faut savoir

- **Chaque cellule est un réglage du registre** : `atelier.regler`, donc enregistré, annulable et envoyé au moteur. Aucune opération nouvelle au modèle.
- **Les dessins sont calculés d'après les réglages**, pas mesurés : les ondes (`voix/oscillateurs/unite.h`, sans anti-repliement), les tables (les recettes de `mac/sons/tables/usine.h`, à 64 harmoniques), la réponse des filtres (`voix/filtres/lois.h`), la loi des enveloppes (`voix/enveloppes/LISEZMOI.md`). Changer une de ces lois du moteur, c'est la reporter ici.
- **Le fil, lui, est mesuré** dès que la piste sonne du côté Atelier : du mélange aux effets, deux périodes de l'onde (les sondes du moteur), à une même échelle, la plus haute crête des quatre emplissant l'étage. Ses bouts sont fondus pour rejoindre le fil. L'étage des oscillateurs n'a pas de sonde : il reste dessiné. Au silence, tout redevient le dessin.
- **La seconde face** (« ⋯ », gardée avec le projet) : une façade a huit cellules. La phase d'une table, la stéréo d'une onde tordue, la table ; la couleur du bruit, le sous-oscillateur et l'ampli ; la saturation du filtre 2 et le mélange du 1. Le mélange en a une **troisième** : ce que l'unisson empile (`melange.unisson`), la glisse et sa loi (`melange.glisse_loi`), qui n'ont pas de place sur la maquette.
- **La glisse** (`glisse.ts`, `Glisse.svelte`) se dessine sur sa face, et sur la première tant qu'on tient sa cellule : une note qui monte d'une octave, et l'instant où elle arrive. L'axe fait quatre fois la durée, pour comparer les deux lois : « Droite » arrive au bout de la durée, « Expo » (celle de la DS) à 3,7 fois.
- **Un temps sous 1 ms** (l'import de la DS en écrit) n'a pas de place à lui sur sa jauge : `versNorme` puis `deNorme` le rendraient à zéro. Une cellule ou un point revenu à son départ rend donc la valeur exacte, et un point à deux axes ne règle que ceux où le doigt est allé (`composants/gestes.ts`, `Poignee.svelte`).
- **Sans cellule**, réglés ailleurs : `env_*.courbe_attaque` (le point au milieu de l'attaque, quand elle a 24 pixels), `lfo*.lissage` et les fils (onglet Modulation), `lfo*.stereo` (sans effet dans le moteur).
- **Le côté DS** (`piste.cote` à 0) : la console joue le `.sds`, les réglages de l'Atelier ne s'entendent pas ; le fil le dit.
- **La jauge d'une cellule modulée** montre ce que balaient les fils autour de la valeur ; son point est là où ils la mènent en ce moment (`../modulation/sources.ts`). Une source que le moteur ne dit pas (une enveloppe, la vélocité, la note) : pas de point.
- **Un LFO** montre deux cycles de sa forme, sans grille ni temps, comme la maquette : sa vitesse est dans la cellule d'à côté. Dessiné, il prend l'écran de Modulation (un cycle, la grille où vont les points, les temps) : on le retouche là aussi. Le moteur dit la place dans un cycle, pas lequel : la tête change de cycle quand elle repart du début.
- **La jauge de « Vers »** : la part de la course du réglage visé (±34 c sur 100), pleine au-delà. Un fil vers une hauteur va jusqu'à quatre octaves : sur sa propre étendue, un vibrato paraîtrait vide.
- **Une fenêtre basse** : le fil passe à 72, les écrans des modules se tassent jusqu'à 60 ; la table en relief devient son onde sous 100.

## Grisés

Son précédent et suivant, Varier, Garder : il n'y a pas encore de sonothèque (`mac/sons/` n'a que les tables, et aucun message ne liste les préréglages de la DS). S26, S30 et S31 les allumeront.

## L'écart avec la maquette

Mesuré par `essais/app/cadre.test.ts` à 1440 × 900 ; les cellules tombent sur la maquette.

| Zone       | Écart | Pourquoi                                                                                                                      |
| ---------- | ----- | ----------------------------------------------------------------------------------------------------------------------------- |
| le fil     | 5,8 % | les traces suivent les réglages ; « Flûte » sans « modifié » dans l'en-tête                                                   |
| Osc 1      | 0,8 % | « 0 dt » (l'unité du registre), la jauge d'unisson, la phase des copies                                                       |
| Osc 2      | 1,8 % | le triangle part de sa crête, comme à la DS                                                                                   |
| Osc 3      | 5,3 % | les vraies tables d'ondes, en relief                                                                                          |
| Mélange    | 2,1 % | le bruit et les harmoniques des vraies ondes ; « ⋯ »                                                                          |
| Filtres    | 1,6 % | la réponse de `lois.h`, les raies des notes tenues ; « ⋯ »                                                                    |
| Enveloppes | 4,8 % | la loi du moteur, l'échelle de temps, le point de la courbe d'attaque                                                         |
| LFO        | 0,3 % | pas de tête de lecture dans la scène (un LFO libre, que le moteur ne dit pas) ; huit formes au registre, la maquette en a six |

## Les essais

`essais/unitaires/son-*.test.ts` (les lois), `essais/app/son.test.ts` (chaque cellule change le projet et s'annule, les points, les boutons, le fil, les fenêtres petites ; dans l'app entière devant le faux moteur, une coupure réglée part au moteur). La scène de la maquette : `../../galerie/son.ts`.
