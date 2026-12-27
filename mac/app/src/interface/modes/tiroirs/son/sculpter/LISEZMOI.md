# modes/tiroirs/son/sculpter : le son d'une piste, en entier

Le lieu Sculpter (S76), d'après `sculpter` et ses fonctions dans `outils/maquettes_grille.py`. Il pose ce que six pages partagent : l'en-tête, le fil du son, la rangée de huit réglages, « Ce qui bouge », le clavier. Il écrit une page, `pages/essentiel/` ; les autres sont à S77 (`source`, `filtres`), S78 (`mouvement`, `effets`) et S79 (`fut`).

**Ce fichier doit suffire pour écrire une page** sans toucher à rien d'ici.

| Fichier                                                  | Quoi                                                                                                   |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `Lieu.svelte`, `pages.ts`                                | le lieu ; trouve les pages                                                                             |
| `etat.svelte.ts`                                         | `sculpter` : la page ouverte, la source qu'on tient, le réglage visé                                   |
| `Tete.svelte`                                            | les pistes ; le son (précédent, suivant, Varier, Croiser, Garder) ; DS \| ATELIER                      |
| `Fil.svelte`, `FilDuKit.svelte`                          | le fil du son ; à la batterie, le kit et ses huit fûts                                                 |
| `Etape`, `MiniOnde`, `MiniBarres`, `etages.ts`, `kit.ts` | un étage du fil et ses petits dessins ; ce qu'ils tracent quand rien ne se mesure                      |
| `Corps.svelte`, `Rangee.svelte`, `Reglage.svelte`        | **pour une page** : la carte, la rangée, le réglage                                                    |
| `bande.ts`                                               | la bande citron d'un réglage, à tous les rangs (l'emplacement d'un effet, un fût)                      |
| `reglages.ts`                                            | **pour une page** : décrire un réglage ; `lire`, `regler`, `choixOuNon`                                |
| `Ecran.svelte`, `dessins/`                               | **pour une page** : un écran ; une onde, un filtre, une enveloppe, des barres, les barres d'un spectre |
| `Source.svelte`, `noms.ts`                               | **pour une page** : une source qu'on glisse ; nommer une source, un but, une dose                      |
| `CeQuiBouge.svelte`, `PuceDeFil.svelte`                  | les fils de la piste, et de quoi en poser                                                              |
| `Essayer.svelte`, `clavier.ts`                           | le petit clavier                                                                                       |
| `pages/essentiel/`                                       | la page L'essentiel : l'exemple                                                                        |
| `vue.ts`                                                 | la vue `Sculpter`, contre `grille/Sculpter`                                                            |

## Écrire une page

Écrire `pages/<nom>/Page.svelte` : le lieu la trouve. Tant qu'elle manque, un mot tient sa place.

**Sa place** : 1408 × 578 à (16, 204) à 1440 × 900 ; 1156 × 458 dans la plus petite fenêtre (1180 × 760). C'est une rangée souple, écart 10 : une page pose une carte (`Corps`), ou deux côte à côte (la table des fils : une seconde `<Carte>` de 372). Rien ne défile, rien ne sort. La page n'est pas refaite quand on change de piste : tout se lit dans un `$derived`.

```svelte
<script lang="ts">
  import Corps from '../../Corps.svelte';
  import Enveloppe from '../../dessins/Enveloppe.svelte';
  import Rangee from '../../Rangee.svelte';
  import type { ReglageDeRangee } from '../../reglages';
  import { TEXTES as T } from '../../../../textes/sculpter-….ts';

  const REGLAGES: readonly ReglageDeRangee[] = [
    { id: 'env_filtre.delai' },
    { id: 'env_filtre.attaque' },
    { id: 'env_filtre.maintien', nom: T.maintien },
    // … huit en tout ; null laisse une place vide
  ];
</script>

<Corps etiquette={T.nom}>
  <Rangee nom={T.enveloppe} note={T.duFiltre} reglages={REGLAGES} source="env_filtre">
    {#snippet ecran(l, h)}<Enveloppe {l} {h} prefixe="env_filtre" pointille />{/snippet}
  </Rangee>
</Corps>
```

### La rangée

`<Rangee nom note reglages>` : le nom, l'écran, huit places.

- **Avec `ecran`** (un snippet qui reçoit sa largeur et sa hauteur en points) : 128 de haut, un écran de 264 × 104, des réglages de 120. Quatre rangées remplissent la page. Dans une fenêtre basse elles se tassent ensemble (l'écran descend à 88) ; ne pas compter sur 104.
- **Sans `ecran`** : la rangée basse, 82 de haut, des réglages de 152 (`SculpterEffets`, `SculpterFut`).
- `large`, `tete`, `cellule` : les largeurs de l'écran, du nom, d'un réglage. `SculpterMouvement` : `large={172} tete={84} cellule={87}`.
- `allume` et `basculer` : le voyant ; avec `basculer`, c'est un bouton. `source="lfo1"` : le nom de la rangée se glisse sur un réglage.
- `suite={{ cachees, ouverte, basculer }}` : une seconde face. Un bouton sous le nom, « ⋯ n de plus », puis « Retour » ; `cachees` à 0, pas de bouton. La page garde la face (`Garde`, avec le projet) et donne à `reglages` ceux de la face montrée ; `nom`, si celui de la rangée ne suffit pas à la reconnaître. Pour une rangée haute : la rangée basse n'a pas la place. L'exemple : `pages/source/Melange.svelte`.
- Autre chose que des réglages : du contenu à la place de `reglages` (les macros de L'essentiel).
- Un grand écran au-dessus des rangées : `<Ecran hauteur={178}>{#snippet children(l, h)}…{/snippet}</Ecran>`. Il ne se tasse pas seul : lui donner moins sous 820 de haut.

### Le réglage

`{ id }` suffit : la rangée lit la piste choisie, écrit par `atelier.regler`, montre la bande citron de ce que balaient les fils et le point où ils en sont. Il a tous les gestes d'une cellule : glisser, Maj pour finir, double clic ou Entrée pour taper ou choisir dans une liste, Option-clic ou Suppr pour le défaut, les flèches, la molette de la souris quand on le tient ; un geste, une annulation. Un réglage qui se module porte `data-cible` : une source s'y lie, sans rien faire de plus.

| Champ              | Sert à                                                                                                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rang`             | l'emplacement d'un effet, le fût ; 0 sinon                                                                                                                                 |
| `nom`, `unite`     | écrire autrement que le registre (`unite: ''` : sans)                                                                                                                      |
| `choix`            | les noms des choix en entier, dans l'ordre du registre                                                                                                                     |
| `pourquoi`         | il ne s'entend pas en ce moment : grisé, et sa bulle dit pourquoi. Il se règle quand même                                                                                  |
| `valeur`,`changer` | un réglage fait de plusieurs (« Mélange ») : garder le `geste` reçu pour tout ce qu'on écrit, c'est ce qui n'en fait qu'une annulation. Avec `valeur`, pas de bande citron |
| `texte`, `menu`    | un texte à la place de la valeur ; une liste à soi. `choixOuNon(id, actif, choix, nom)` en fait un « Non » qui coupe le module, le reste l'allume                          |

Dans un essai : `[data-reglage="<id>"][data-rang="<rang>"] [tabindex]`, ou son `aria-label` : « Filtre, Coupure » (la rangée, puis son nom).

### Lire la piste

- `lire(id, rang)` et `regler(id, valeur, geste, rang)` de `reglages.ts` : la piste choisie. Le reste, dont les effets et les opérations du modèle : `atelier` (`../../etat/LISEZMOI.md`).
- `oscDe`, `filtresDe`, `enveloppeDe`, `noteTenue`, `frequenceNote` de `ecrans/son/piste.ts` donnent aux lois ce qu'il leur faut.
- **Le moteur** : le lieu demande déjà les sondes et les modulations de la piste ; une page lit `atelier.regards.onde(tranche, etage)` et `.modulations(tranche)` sans rien redemander. Le spectre, elle le demande : `regarder(() => ({ spectres: true }))` (L'essentiel le fait). Rien ne se calcule quand personne ne regarde.
- **Où l'on est** : `sculpter.page`, `sculpter.aller('filtres')`. Les kits ont leur propre page gardée, la même pour tous. Le fût choisi est `choix.fut` de `ecrans/batterie/choix.ts` : le fil du kit l'écrit, la page `fut` le lit.

### Les dessins

Tous prennent `l` et `h`, ceux du snippet `ecran`. `Onde` (`points` de −1 à 1, `copies`, `teinte="citron"` pour un LFO), `Filtre` (`reponse` en dB sur `AXE`, `barres`, `points` à attraper), `Enveloppe` (`prefixe`, `teinte`, `pointille` ; ses quatre points s'attrapent), `Barres`. `dessins/spectre.ts` : l'axe de 20 Hz à 20 kHz, les barres d'une mesure ou de raies. Un dessin de plus : du SVG, chez soi.

### Une source

`<Source source="lfo1" nu>…</Source>` rend son contenu glissable vers un réglage ; un clic la prend en main, et le réglage touché ensuite la reçoit. `sculpter.lier(cible)` pose le fil. `nomDeSource`, `nomDeCible`, `combien` (`noms.ts`) disent les mêmes mots que « Ce qui bouge » : la table des fils de `mouvement` doit s'en servir. Poser, doser et retirer un fil : `ecrans/modulation/fils.ts`.

### Sa vue, son essai

Un `vue.ts` dans le dossier de la page, comme partout. Il ne peut rien importer : ouvrir la page par `atelier.noterEcran('sculpter.page', 'filtres')`, celle du kit par `atelier.noterEcran('sculpter.page.kit', 'fut')`, le fût par `atelier.noterEcran('batterie.fut', 0)`. Les valeurs, les fils et la télémétrie de la planche : recopier de `vue.ts` d'ici ce qui sert. `window.sculpter` (posé par cette vue, dans la galerie seulement) donne `atelier`, `lieux` et `pont` à un essai.

## Les effets, dans L'essentiel

`pages/essentiel/RangeeDEffets.svelte` (S213), posée hors Expert seulement, au bas de la page, pour un instrument comme pour un kit. C'est le seul endroit où l'on pose un effet hors Expert.

- **La chaîne est celle du mixage, telle quelle** : `tiroirs/mixage/Effets.svelte`, couchée par la feuille de style de la rangée. Poser, couper, monter (vers la gauche), descendre, retirer viennent d'elle : un effet qu'on y ajoute, une liste qui change, arrivent ici sans rien faire. Elle est posée avec `bus`, qui ôte de son menu « Open in Shape » (on y est) ; ce que `bus` change à son allure est défait ici.
- **L'effet choisi** : un clic sur une pastille le choisit, en plus d'ouvrir son menu ; y arriver au clavier aussi. C'est l'emplacement de la page Effets (`sculpter.emplacement`). `Effets.svelte` ne dit pas ce qu'elle fait : `choisi.ts` compare la chaîne à la précédente, prend l'effet qu'on vient de poser, suit celui qu'on déplace.
- **Dessous, une rangée basse** (`Rangee`) : le voyant qui le coupe, son nom, ses huit premiers réglages (la première rangée de `rangeesDe`, écrite par `montres.ts`, comme à la page Effets). Le reste d'un effet qui en a plus est à la page Effets, en Expert.
- Sa hauteur ne change pas, vide ou non : poser un premier effet ne déplace rien.
- La ligne d'aide : `data-aide="sculpter-effets"` (`textes/simple-sculpter.ts`).

**Un plugin** (S223) n'a pas de réglages à montrer, ils sont dans sa fenêtre : `RangeeDePlugin.svelte` prend la place de la rangée, à la même hauteur, avec son nom, son éditeur, « Open » (ou ce qui l'empêche) et son mélange. À la page Effets, « Open » est au milieu de l'écran de l'effet. L'état et la liste : `etat/LISEZMOI.md`, « Les plugins ».

## Le fil du son

| Étage       | Ce qu'il montre                                                                  | Mène à        |
| ----------- | -------------------------------------------------------------------------------- | ------------- |
| L'essentiel | les huit macros                                                                  | `essentiel`   |
| Source      | l'onde du mélange (sonde 1) ; combien d'oscillateurs s'entendent                 | `source`      |
| Filtres     | l'onde après les filtres (sonde 2) ; en série, en parallèle, coupés              | `filtres`     |
| Ampli       | l'onde après l'ampli (sonde 3)                                                   | `filtres`     |
| Effets      | l'onde après les effets (sonde 4) ; combien, sur huit                            | `effets`      |
| Sortie      | la crête de la piste, en diodes et en dB                                         | le lieu Mixer |
| Mouvement   | la forme du premier LFO qui mène quelque chose, et où le moteur dit qu'il en est | `mouvement`   |

- Les quatre ondes sont celles que mesure le moteur, à une même échelle : un filtre qui retire, un ampli qui s'éteint se voient. Quand la piste ne sonne pas, ou quand la DS la joue, c'est un dessin d'après les réglages (`etages.ts`). `data-mesure` le dit. Le moteur n'a pas de sonde avant le mélange.
- **Un kit** (la batterie, ou un autre : `atelier.kit`) : « Le kit », puis ses huit fûts ; un clic sur un fût le choisit et ouvre `fut`. Le moteur ne mesure pas l'onde d'un fût : sa forme est calculée d'après ses réglages (`kit.ts`). « Le kit » ouvre `essentiel`, qui montre à la batterie ses macros, sa tranche, le volume des huit fûts, et deux boutons vers ses effets et ses fils : ils n'ont pas d'étage sur la planche, et seraient sans cela hors d'atteinte.

## Ce qui bouge

- Une puce par fil : la source (à glisser), son but, sa dose. Glisser la dose la règle ; double clic la tape ; la flèche devient une croix au survol ; Option-clic ou Suppr retire. Survoler une puce allume le réglage qu'elle mène, s'il est à l'écran.
- « Lier » ouvre les vingt et une sources. Une source en main allume ce qui se lie et pâlit le reste ; Échap, ou un clic ailleurs, renonce. Tout se fait aussi au clavier.
- Une macro qu'on assigne dans la fenêtre à deux modes (`sculpter.macro`) se tient comme une source, mais survit à un changement de page : c'est elle qui se lie, par sa propre fonction.
- Un fil neuf vaut 25 % de la course, 48 centièmes pour une hauteur (`quantiteDePose`). Déjà posé, on le dit et rien ne change.
- Ne sont listés que les fils : ce qu'un réglage fait de lui-même (`filtre1.env`, `filtre1.suivi`, `ampli.velocite`) est à sa cellule.

## Importé, recopié des anciens écrans

- **Importé tel quel** : les lois et la lecture de la piste (`ecrans/son/` : `ondes`, `filtre`, `loiEnveloppe`, `modulations`, `piste`), les fils (`ecrans/modulation/` : `fils`, `lois`, `sources`), le kit (`ecrans/batterie/` : `choix`, `dessins`, `fut`), `ecrans/sonotheque/sonotheque.svelte.ts`, et de `composants/` la manette des gestes, la poignée, la saisie, le menu. À garder quand l'ancienne interface partira (S83).
- **Recopié** : l'assemblage du fil (`Fil.svelte` → `etages.ts`, `Fil.svelte`), l'enveloppe et ses points (`Enveloppe.svelte` → `dessins/Enveloppe.svelte`), les points du filtre et les raies (`Filtres.svelte` → `pages/essentiel/Page.svelte`), la jauge (`composants/Jauge.svelte` → `Reglage.svelte`).

## À savoir

- « Varier », « Croiser » et le nom du son ouvrent la feuille des sons (`lieux.ouvrir('sons-complet', …)`), avec `'varier'` ou `'croiser'`.
- « Mélange » est l'équilibre des deux premiers oscillateurs (`pages/essentiel/equilibre.ts`) : il garde leur somme, et aucun ne passe 100. Sa bande de modulation n'est pas montrée ; une source glissée dessus mène le niveau du second.
- Le clavier change d'octave seul quand on joue hors de lui. À la batterie, chaque fût est sur sa note (`fut.note`) ; les autres touches ne font rien.
- La piste est dans la clé des réglages : en changer (d'un contrôleur) finit le geste en cours.

## L'écart avec la planche (23 décembre 2026, à 1440 × 900)

| Zone                                     | Pixels différents    | Pourquoi                                                                 |
| ---------------------------------------- | -------------------- | ------------------------------------------------------------------------ |
| l'en-tête ; le clavier                   | 0,00 %               |                                                                          |
| le fil du son                            | 0,17 %               | « 3 sur 8 » effets, dix-sept diodes pour −12,6 dB                        |
| les macros                               | 0,36 %               | trois macros du morceau de la planche ne mènent rien                     |
| les réglages : source, filtre, enveloppe | 0,32 ; 0,21 ; 0,13 % | les jauges à la place que dit le registre                                |
| les noms des rangées                     | 0,43 %               | un demi-point de hauteur                                                 |
| la source, son écran                     | 12,01 %              | l'onde calculée des oscillateurs mêlés ; la planche en dessine une autre |
| le filtre, son écran                     | 6,26 %               | la réponse des deux filtres, et le point du second                       |
| l'enveloppe, son écran                   | 6,84 %               | la loi du moteur et son échelle de temps ; la planche, des droites       |
| ce qui bouge                             | 2,41 %               | « Lier » reste visible au bout de la liste ; la planche le rogne         |

## Les essais

Tous les essais de ce dossier ouvrent Expert, sauf `simple-sculpter` (`essais/unitaires/` et `essais/app/`), qui essaie L'essentiel seul.

`essais/unitaires/grille-sculpter.test.ts` (les noms et les doses, l'équilibre, le clavier, le spectre, les dessins du fil). `essais/app/grille-sculpter.test.ts` : dans la galerie, les tailles de fenêtre, chaque réglage de L'essentiel (il change le projet, il s'annule d'un coup, et le vrai moteur rend un autre son hors ligne), les points des dessins, le fil et ce qu'il demande, les pages, lier et délier, la batterie, le clavier ; puis l'app entière avec le vrai moteur. Pour aller plus vite, le lancer en deux fois côte à côte : `-t "chacun change"`, et le reste.
