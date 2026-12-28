# sound : le fil des étapes (S420)

`Section.svelte` trouve les étapes et leur donne le fil : le nom du son et ses deux flèches, un onglet par étape, COMPARE, KEEP, VARY. Les six d'un instrument : `pick`, `source`, `tone`, `shape`, `motion`, `effects` ; les cinq d'un kit : `kit`, `hit`, `sample`, `feel`, `effects`. Une étape qui manque dit son nom.

## Poser une étape

Un fichier, `etapes/<nom>/Etape.svelte`, rien à inscrire. Elle reçoit le fil et le passe tel quel à son lieu :

```svelte
<script lang="ts">
  import type { Fil } from '../../etapes';
  const fil: Fil = $props();
</script>

<Lieu page="inst:motion" places={PLACES} {...fil}>
  {#snippet ecran(e, pose)}…{/snippet}
</Lieu>
```

- **Au plan** : `export const auPlan` dans son `<script module>`, avec `pour: 'inst'` (ou `'kit'`), `rang` (sa place dans le fil, de 0) et `aller: () => etabli.passerA('motion')`. `effects` vaut pour les deux : sans `pour`.
- **Une feuille à elle** (la liste des effets) : `<Lieu … feuille={etabli.choix === 'effets' ? { titre, contenu } : null}>`, ouverte par `etabli.ouvrir('effets')`. Le nom ne doit pas être celui d'un dossier du socle.
- **L'image de son onglet** est dans `etapes.ts` (`IMAGES`) : l'écran de `pages.ts` que montre sa première place, sur l'oscillateur, le filtre, le LFO, l'emplacement ou le fût qu'on y règle (`etabli.quelDe('spirographe' | 'iris' | 'montagnes' | 'bateau' | 'lampions')`, `futs.choisi`). Une étape qui en veut un autre exporte `image = (p, tranche) => Page | null` de son `<script module>`.
- **Le point de son onglet** : ce que l'étape porte du son est dans `etapes.ts` (`PORTE`). Un réglage de plus sur ses écrans s'y ajoute.

## Le son d'avant

`garde.svelte.ts` (`avant`) tient, par piste, le son tel qu'on l'a pris ou gardé en dernier. C'est un repère : rien ne s'en écrit dans le morceau, rien ne s'annule, et il se reprend à l'ouverture d'un morceau (rouvrir l'app l'oublie donc). Il est noté par piste et par origine du son : annuler le choix d'un son retrouve celui d'avant.

- **COMPARE** ne paraît que si le son a changé. Tant qu'on le tient, `atelier.essayer` fait entendre le son d'avant, et tous les écrans le montrent ; lâché, tout revient. Le morceau n'en sait rien.
- **KEEP** range le son dans « My sounds » (`sonotheque.garder`, comme le Mac) et en fait le son d'avant. Le morceau ne change pas : rien à annuler.
- **VARY** pose une autre version (`sonotheque.varier`) : une annulation par toucher. Le son d'avant reste celui qu'il était.
- `avant.prendre(entree)`, `avant.voisin(±1)`, `avant.varier()`, `avant.revenir()` : ce sont eux qu'un écran appelle, jamais `sonotheque.charger` : le repère suit, et le son s'entend une fois si la lecture est arrêtée (`avant.entendre(tranche)`).
- **Sans claquement** : changer un son entier sous une note tenue lâchait une bouffée d'aigus, de −40 à −55 dB, 4 à 10 ms après (mesuré, cinq nappes de suite). Tous ces gestes passent par `atelier.enSourdine(tranche, changer)` : le fader de la piste descend 30 ms avant et remonte 40 ms après. La bouffée retombe à −75 dB au pire, les aigus du son lui-même. Un geste de plus qui change tout un son y passe aussi. ⌘Z, lui, n'y passe pas.
- Dans une étape, ce qu'on montre est `atelier.essai ?? atelier.projet` quand on le lit soi-même ; une `Brique` le fait d'elle-même.

## La place sur un téléphone

Le nom, les onglets et les mots se partagent 640 points à 844 × 390. Un onglet garde 44 points : le nom se coupe (`PLACE_DU_NOM`), et les deux flèches s'en vont quand il le faut (`pleine`, que `Lieu` compare).

## PICK

- **Le ciel** (`ciel.ts`, `etapes/pick/choisir.ts`) : une famille est une constellation, un son une étoile, dans l'ordre du nom, douze par page ; les flèches et la molette SOUND passent d'une page à l'autre. Un toucher prend l'étoile ; on glisse de l'une à l'autre et chacune s'entend sans rien écrire ; la dernière est prise quand le doigt se lève, sauf hors du ciel, où le son d'avant revient. Les places des étoiles sont recopiées du dessin, l'essai les compare.
- **ALL NAMES** (`etapes/pick/Noms.svelte`) : la famille en toutes lettres, par pages si elle ne tient pas. Sur un téléphone, elle prend la place de la bande.
- **Elle** (`Joue.svelte`) : l'instrument de la piste, qu'on touche pour l'entendre ; pour un kit aussi.
