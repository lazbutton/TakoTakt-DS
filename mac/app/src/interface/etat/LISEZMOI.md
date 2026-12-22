# etat : ce que l'interface sait et ce qu'elle peut faire

- `atelier.svelte.ts` : `atelier`, l'app ouverte. C'est par lui que passe un écran (voir plus bas).
- `import.svelte.ts` : `imports`, la liste d'Importer.
- `accords.ts` : le nom d'un accord, ses notes, celui qui joue à un pas du morceau, comme la DS (un essai compare aux noms écrits par son code).
- `vues.ts` : ce qu'on montre d'un projet : le motif en miniature, le nom d'un son, la tonalité, qui s'entend.
- `jeu.svelte.ts` : les notes et les fûts tenus à la main. `niveaux.svelte.ts` : les niveaux qui redescendent doucement.

- `magasin.svelte.ts` : `magasin`, que `entree.ts` branche sur `window.atelier`. Des `$state` à lire (`moteur`, `position`, `niveaux`, `voix`, `charge`, `sondes`, `spectres`, `sorties`, `exportAvance`, `exportFini`, `erreur`), `envoyer(...messages)`, `relancer()`.
- `envois.ts` : ce qui se remplace dans un envoi (`reglage`, `molette`, `ecoute`).
- `faux.ts` : `FauxPont`, un faux `window.atelier` pour essayer un écran sans Electron ni moteur : `new Magasin().brancher(pont)`, `pont.demarrer()`, `pont.avancer()` (un pas de télémétrie), `pont.lots` (ce que l'interface a envoyé).
- `telemetrie-essai.json` : cette télémétrie, écrite d'avance : l'arrêt, puis deux mesures à 124. `essais/app/faux-moteur.ts` rejoue la même.

## Depuis un écran

```ts
import { atelier } from '../../etat/atelier.svelte';

const tranche = $derived(atelier.piste);
const adresse = $derived({ tranche, rang: 0, id: 'filtre1.coupure' } as const);
// <Cellule id="filtre1.coupure" valeur={atelier.valeur(adresse)} changer={(v, g) => atelier.regler(adresse, v, g)} />
atelier.faire({ op: 'poser_effet', tranche, emplacement: 2, effet }); // toute opération de modele/
```

- `regler`, `faire`, `annuler`, `refaire` changent le projet, l'envoient au moteur, et disent à l'app qu'il reste à enregistrer. **Ne jamais envoyer un réglage au magasin soi-même** : il ne serait ni dans le projet, ni annulable. `magasin.envoyer` sert à ce qui n'est pas dans le projet : `scene`, `molette`, `ecoute`.
- `geste` est le numéro que donnent les composants : un même numéro, une seule annulation.
- `atelier.projet` est un `$state.raw` : un nœud qui n'a pas changé reste le même objet (`===`).
- Jouer : `atelier.jeu.jouer(tranche, note, velocite)`, `relacher(note)`, `frapper(fut, velocite)`. Lire : `basculerLecture()`, `joue`.
- `atelier.entendu` est le projet qu'on entend : pendant une écoute, celui de la carte. `atelier.ecoute !== null` : la position et les niveaux ne sont pas ceux du projet ouvert.
- Dire quelque chose : `atelier.annoncer(texte, erreur)`.
- Un état de l'écran à garder avec le projet (le zoom) : comme `piste` et `onglet`, noté par `noterEcran` dans `ecrire`.

## Les règles

- **`projetEntier`** : celui qui tient le projet y pose de quoi le redonner en entier (`projet_debut` … `projet_fin`). Le magasin l'appelle à chaque moteur neuf ; rien d'autre à faire quand le moteur est relancé. La lecture, elle, ne reprend pas seule.
- `envoyer` rend faux quand il n'y a pas de moteur. Les messages sont alors perdus, et c'est sans suite : l'opération est dans le projet, qui repartira en entier.
- Les envois partent au repos à la fin de la tâche en cours, puis tous les soixantièmes de seconde au plus : une note jouée pendant qu'on tourne un bouton attend au plus 17 ms.
- La télémétrie redevient `null` dès que le moteur tombe. Un export coupé par une panne du moteur ne reçoit jamais son `export_fini` : `exportAvance` redevient `null`.
- `document.documentElement.dataset.moteur` porte l'état du moteur une fois affiché (`App.svelte`) : les essais de l'app entière l'attendent. Un cadre nouveau garde cette ligne.
