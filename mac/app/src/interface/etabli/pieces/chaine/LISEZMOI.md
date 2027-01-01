# chaine : une chaîne d'effets (S424)

La guirlande de lampions, l'effet de la place choisie, la feuille des effets. La même pièce pour une piste (instrument ou kit, SOUND › EFFECTS), pour les deux retours et pour le général (MIX) : seule la tranche change.

| Fichier                 | Quoi                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| `Lampions.svelte`       | la guirlande : toucher un lampion le choisit, le tirer le déplace                                   |
| `EffetChoisi.svelte`    | l'effet de la place choisie ; ADD AN EFFECT sur une place vide ; un plugin éteint, ON MAC ONLY      |
| `ListeDesEffets.svelte` | la feuille : les vingt-six effets par leur dessin, et EMPTY                                         |
| `gestes.ts`             | `Chaine`, `placeDe`, `choisir`, `prendre`, `emmener`, les molettes de la guirlande, `actesDeLEffet` |
| `loi.ts`, `pages.ts`    | sans écran : les places, l'ordre des effets, ce que mène chaque molette ; ce que lisent les dessins |

## S'en servir

```svelte
<script lang="ts">
  const chaine: Chaine = { tranche: 5, id: 'lampions.echo' }; // 5 et 6 : les retours ; 7 : le général
  const places = $derived([
    { ecrans: [{ id: chaine.id, noms: ['Echo'] }] },
    { ecrans: [{ id: 'effet.echo', noms: [CHAINE.effet], actes: actesDeLEffet(chaine) }] },
  ]);
</script>

{#snippet liste({ largeur, hauteur })}<ListeDesEffets {chaine} {largeur} {hauteur} />{/snippet}
<Lieu
  page="mix:echo"
  {places}
  feuille={etabli.choix === feuilleDe(chaine) ? { titre: CHAINE.feuille, contenu: liste, sansBande: true } : null}
>
  {#snippet ecran(e, pose)}
    {#if e.id === chaine.id}<Lampions {chaine} {pose} />{:else}<EffetChoisi {chaine} {pose} id={e.id} />{/if}
  {/snippet}
</Lieu>
```

- **`id`** est le nom de l'écran de la guirlande, et la clé de sa place choisie (`etabli.quelDe(id)`) : une chaîne, un nom. `lampions` est celle de la piste choisie. Un seul des deux écrans peut se montrer sans l'autre : ils ne se connaissent que par cette clé.
- **`pose`** (facultatif) : appelé quand un effet vient d'être posé, pour le faire entendre à l'arrêt.
- **`pageDeLaPlace(p, tranche, place)`** et **`pageDesLampions(tranche, place)`** : pour le plan (`auPlan`).

## À savoir

- **Un seul geste, une annulation** : tirer un lampion sur trois places, ou faire défiler EFFECT, se défait d'un ⌘Z. En faisant défiler, repasser par l'effet d'avant le rend avec ses réglages.
- **AMOUNT** est un vrai réglage de l'effet, celui qui le dose (`DOSES` de `loi.ts`) ; l'égaliseur n'en a pas un seul, AMOUNT y vaut MIX. La mini-fenêtre du Mac montre 70 à cet endroit.
- **Un temps ou une vitesse calés sur le morceau** se tournent par divisions (`molettesDe`).
- **Un plugin** (posé sur le Mac) ne se règle, ne se change, ne se tire ni ne s'ôte ici ; un autre effet peut passer devant ou derrière lui. Il s'enregistre tel quel, son état compris.
- **Un écho ou une réverbe posés sur un retour** sont tout entiers mouillés, comme sur le Mac (`mouille`).
- **Sous 44 points** : les lampions, à 37 × 60 environ sur l'iPhone (huit sur un écran) ; on prend le plus proche du doigt, et SLOT fait la même chose.

Essais : `essais/unitaires/etabli-effects.test.ts`, `essais/app/etabli-effects.test.ts` (au spectre de la piste).
