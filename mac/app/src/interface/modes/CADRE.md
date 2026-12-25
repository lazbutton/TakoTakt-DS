# Le cadre de la fenêtre : feuilles, vues, textes, essais

La fenêtre est celle de `LISEZMOI.md` (ce dossier) : ses modes, ses zones, ses tiroirs. Ici, ce qui vaut pour tout ce qu'on y pose.

| Fichier                          | Quoi                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------- |
| `Fenetre.svelte`, `Barre.svelte` | la fenêtre entière, sa barre                                                 |
| `Annonces.svelte`, `Vide.svelte` | ce que l'app annonce ; la place d'une zone ou d'une feuille qui manque       |
| `trouver.ts`, `feuilles.ts`      | trouvent les zones, les tiroirs, les feuilles                                |
| `actions.ts`, `commandes.ts`     | exporter, importer ; les commandes du menu et des réglages                   |
| `../ecrans/morceau/`             | la gamme, la force, la boucle, la lecture au pas près, les silences dits     |
| `../etat/lieux.svelte.ts`        | `lieux` : la feuille ouverte, le pas tenu, la mesure, l'accord, les manettes |
| `../composants/grille/`          | les éléments (son `LISEZMOI.md`)                                             |
| `../galerie/grille/`             | la fenêtre devant un faux moteur, avec le morceau des maquettes              |

## Lire et changer le projet

Tout est dans `../etat/LISEZMOI.md` ; l'essentiel :

```ts
import { atelier } from '../../etat/atelier.svelte';

atelier.projet; // le projet ($state.raw : un nœud qui n'a pas changé reste le même objet)
atelier.valeur({ tranche: 3, rang: 0, id: 'tranche.volume' }); // un réglage, dans son unité
atelier.regler(adresse, valeur, geste); // un réglage : envoyé au moteur, enregistré, annulable
atelier.faire({ op: 'poser_pas', … }, geste); // toute opération de modele/ (son LISEZMOI.md)
atelier.annuler(); // ⌘Z
```

- **Jamais `magasin.envoyer` pour ce qui est au projet** : ce ne serait ni enregistré ni annulable.
- `geste` : le numéro que donnent les éléments (`changer(valeur, geste)`), ou `nouveauGeste()` de `composants/grille` ; un même numéro fait une seule annulation.
- Les adresses : la tranche d'une piste (`atelier.places`), 5 et 6 (les retours), 7 (le général), `auMorceau(id, rang)` pour le morceau, un accord, une scène. Le rang : le pas, le fût, la macro, l'emplacement.
- **Faire entendre une note sans la garder** (●) : `atelier.prises.ecarter(tranche, note)`, puis `atelier.jeu.jouer(tranche, note, vélocité)` et `atelier.jeu.relacher(note)`, `magasin.pret` vérifié avant. Sans la première ligne, toute note jouée par l'app pendant la lecture passe pour une prise. Si la piste ne s'entend pas, la fenêtre le dit d'elle-même (`ecrans/morceau/silences.ts`).
- Ce qu'on entend : `atelier.joue`, `magasin.position` (`pas_morceau`, en doubles croches), `atelier.entendues`, `atelier.niveaux`. Au pas près, sans se réveiller à chaque image : `lecture.position`, `lecture.joue`.
- **La gamme** : `gammeDe(projet)`, `echelon(gamme, note)`, `noteDeLEchelon(gamme, rang)`, `degreDe(tonique, accord)` (`ecrans/morceau/gamme.ts` ; le triton se dit « #iv » sous un accord mineur ou diminué, le quatrième degré du lydien, et « bV » sous un accord majeur). **La force** d'une note : `forceDe(vélocité)` de 0 à 1, `FORCES` = doux 45, moyen 72, fort 100 (`force.ts`, à côté) ; c'est ce que prend `<Pad force>`. **La boucle** : `miniatureDe(projet, tranche)`, `accordsDeLaBoucle(projet)`, `rangDeLAccordAuPas(projet, pas)` (`boucle.ts`, à côté). Les noms d'accords : `etat/accords.ts`.

## Poser une feuille

Écrire `feuilles/<nom>/Feuille.svelte`. La fenêtre pose le voile (sous la barre, à y = 52), centre la feuille, lui donne le focus, et la ferme sur Échap ou sur un clic dans le voile ; ce qui est derrière ne se touche plus (`inert`).

```svelte
<script lang="ts">
  import { Bouton, Feuille } from '../../composants/grille';
  import { lieux } from '../../etat/lieux.svelte';

  const pour = $derived(lieux.feuille?.pour); // ce que lui dit celui qui l'ouvre
</script>

<Feuille etiquette="…" largeur={560}>
  …
  <Bouton onclick={() => lieux.fermer()}>…</Bouton>
</Feuille>
```

- `<Feuille largeur hauteur marge ecart>` : la carte de la feuille (coins de 18, son ombre, son filet). `grille/Sons` : 1168 × 640, marge `18px 20px 20px` ; `grille/Exporter` : 560 de large, marge 20, écart 10.
- **Une feuille qui prend toute la fenêtre** (le départ) : `<script lang="ts" module>export const pleine = true;</script>`. Pas de voile, tout l'écran sous la barre, et la barre réduite à l'app, au mode et aux contrôleurs.
- **Qui les ouvre** : « Changer » et « Varier » de la zone du son (`sons-complet`), le nom du son dans la grille (`sons`), Exporter (la barre, ⌘E, le menu : `exporter`), « Importer de la DS » (le menu du projet, le menu de macOS : `importer`), les contrôleurs de la barre (`manettes`). `depart` s'ouvre par ⌘N, « Nouveau » et « Revenir au départ » du menu du projet, et au lancement s'il n'y a pas de dernier morceau à rouvrir (`feuilles/depart/ouvrir.ts`). Ce qu'on a dit abandonner pour y aller ne se redemande pas (`atelier.laisserLaPlace`), jusqu'à ce qu'on revienne au projet : la fenêtre le rend alors (`reprendreLaPlace`).
- Une touche que la feuille veut pour elle : `preventDefault`, la fenêtre la laisse (Échap compris).

## Les textes

Un fichier par fiche, `textes/<fiche>.ts`. Aucun mot écrit dans un `.svelte` de `modes/`, `feuilles/` ou `composants/grille/` : `essais/unitaires/grille-regles.test.ts` le refuse, comme une couleur en dur ou une teinte qui n'existe pas. Des mots courts ; les altérations s'écrivent `#` et `b`.

## Déclarer une vue

Un fichier `vue.ts` dans son dossier : la galerie et un seul essai le trouvent.

```ts
import type { VueGrille } from '../galerie/grille/types';

export const VUES: readonly VueGrille[] = [
  {
    nom: 'Exporter', // unique ; la vue de la galerie est « #grille-Exporter »
    planche: 'grille/Exporter',
    etat: { feuille: 'exporter', lecture: null },
    poser: async ({ atelier, lieux, pont, dire, souffler }) => {
      atelier.regler({ tranche: 7, rang: 0, id: 'tranche.volume' }, 0); // ce que l'état ne dit pas
      dire([{ type: 'voix', total: 9, pistes: [4, 1, 3, 1, 0] }]); // une télémétrie du faux moteur
      await souffler();
    },
    zones: {
      'la carte': { x: 440, y: 200, largeur: 560, hauteur: 500 },
      'les niveaux': { x: 16, y: 590, largeur: 400, hauteur: 200, permis: 0.03, raison: 'les niveaux bougent' },
    },
  },
];
```

- **Un `vue.ts` n'importe que des types** (`import type`) : il est lu dans la page, et sous Node sans Svelte ni fenêtre. Ce dont `poser` a besoin lui est donné.
- **L'état** : la fenêtre s'ouvre devant un faux moteur avec le morceau des maquettes, en Compo, sur la première piste, la lecture au pas 8 (« 1.3.1 ») ; `etat` change ce qu'il nomme (`lecture: null` : à l'arrêt ; les champs : `EtatDeVue` de `galerie/grille/types.ts`). Le dernier geste est le swing du morceau à 51 % : il y a de quoi annuler.
- **Une zone** tient sous 1 % de pixels différents ; au-delà, `permis` et sa `raison` (un essai refuse l'un sans l'autre). Dire l'écart mesuré dans le `LISEZMOI.md` de son dossier. Les trois feux de la fenêtre sont à macOS : une zone de la barre part de x = 76.
- **Voir** : `node outils/galerie.ts --grille Exporter` photographie, fenêtre cachée, les vues dont le nom commence ainsi et écrit l'écart de chaque zone (`mac/build/galerie/photos/grille-<nom>.png`, et `ecarts/` pour l'image des écarts). **Toujours regarder l'image.**
- **L'essai** : `ATELIER_ESSAIS=app npx vitest run essais/app/grille-vues -t Exporter` (il construit la galerie lui-même). Le relevé de toutes les zones : `mac/build/ecarts-grille.txt`.
- La planche du système (`grille/Systeme`, 1440 × 1300) est refaite pour ses éléments seulement : `galerie/grille/Systeme.svelte`.

## Le morceau des maquettes

« Démo », 124 à la noire, en B majeur : `galerie/grille/morceau.ts` le fait de `mac/maquettes/grille/donnees.json`. Trois accords (Bmaj7 deux mesures, Bm7, D), cinq pistes sur quatre mesures (les accords plaqués sur un motif de 16 pas, la basse en degrés, l'arpège qui monte sur deux octaves, la mélodie sur la gamme depuis B3, les huit fûts), six scènes (72 mesures), les volumes, les envois, les panoramiques, et les cinq sons d'usine dont les macros portent les noms des planches : `solos/flute_pousse`, `basses/reese_pousse`, `nappes/choeur_pousse`, `solos/lead_chant_pousse`, `kits/neon`.

- Dans la page : `morceauDesMaquettes(sons)` ; la galerie le pose seule. Sous Node : `morceau()` de `essais/unitaires/morceau.ts`, et `ecrireProjet(morceau())` en fait un `.atelier`.
- **Ce qu'il n'a pas** : les volumes des trois fûts (`donnees.json` les donne en dB, `fut_couleur.volume` est en %) ; les modèles des fûts que nomment les planches (ce sont ceux du kit Néon qui jouent) ; les doses du live.

## Les contrôleurs à l'écran

- `lieux.manettes` : `{ apc, minilab, bcr, reperes }`. La barre les montre (`Manettes.svelte`) ; `etat/manettes.svelte.ts` l'écrit.
- **Les repères** ne se montrent que si `lieux.manettes.reperes` : ce que tient le MiniLab est alors entouré et nommé (le son, les macros) ; `<Repere>` et `<Etiquette>`.

## Les touches, la souris

- Espace lit et arrête ; ⌘N, ⌘O, ⌘S, ⇧⌘S, ⌘E, ⌘Z, ⇧⌘Z ; la rangée du milieu joue les blanches, celle du dessus les noires, Z et X changent d'octave ; à la batterie, la rangée du milieu frappe les fûts. Échap ferme la feuille.
- **La fenêtre ôte le focus à tout `<button>` touché à la souris**, pour qu'Espace reste à la lecture. Une grille qu'on parcourt aux flèches est faite de `<Pad garde>` (un `div role="button"` qui garde le focus).
- **Une commande de menu de plus** : `textes/menus.ts` et `principal/menus.gabarit.ts` ; ce qu'elle fait dans la fenêtre : `lieux.commande`, posé par `Fenetre.svelte`, et `commandes.ts`.

## Dans un essai

- **Sans fenêtre** : `essais/unitaires/*.test.ts` ou `src/**/*.test.ts` (Vitest) ; `morceau()` donne le projet.
- **Devant un faux moteur** : la galerie. `construireGalerie(dossier)`, `lancerGalerie(dossier)`, `g.ouvrir('grille-<nom de vue>', largeur, hauteur)`, `g.executer(POSEE)`, puis de vrais événements (`g.cliquer`, `g.glisser`, `g.touche`, `g.ecrire`, `g.milieu(sélecteur)`). `window.galerie.dire(lot)` fait parler le faux moteur.
- **Avec le vrai moteur** : `essais/app/compo.ts` (`ouvrirCompo`), et `grille.ts` pour le morceau des maquettes de la grille (`ouvrirLaGrille`, `lieu`, `choisir`, `changerDeSon`). `afterEach(toutFermer)`.
- Tout se trouve par son `aria-label`, ou par `data-reglage="<id>"` ; la fenêtre dit `data-mode`, un tiroir `data-tiroir`, une zone `data-zone`, le voile `data-feuille`.
- Entendre sans horloge : `sonne`, `tait`, ou le niveau moyen sur un tour de boucle (240 relevés à 124).
- `node outils/construire.mjs` d'abord si l'essai ouvre l'app et que l'interface a changé.

## À savoir

- **La lecture au pas près** : `lecture.position` et `lecture.joue` ne changent que quand le pas change. `magasin.position` change à chaque image et réveille tout ce qui la lit : seul ce qui glisse d'une image à l'autre la prend. Ce qui bouge à chaque image se mène par `transform`, pas par `left`.
- **La tonalité** se choisit dans la barre et s'annule, mais **le moteur ne la lit pas**.
- Les réglages et le menu de macOS se branchent dans `../entree.ts` (`brancherReglages` de `commandes.ts`), après l'atelier.
- `document.documentElement.dataset.moteur` est posé par `App.svelte`.
- ESLint refuse `Set` et `Map` dans un `.svelte.ts` : les mettre dans un `.ts`. `{@const}` est déprécié : `{const x = $derived(…)}`.
