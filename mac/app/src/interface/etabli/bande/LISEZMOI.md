# bande : ce qu'on joue en bas de l'établi (S412)

Les touches d'un instrument, les huit fûts d'un kit, les scènes (LIVE et SONG), les pistes qu'on coupe (MIX). Elle remplit la place qu'on lui donne : c'est l'établi qui la mesure.

```svelte
<Bande quoi={quoiEnBas(etabli.section, atelier.kit)} largeur={l} hauteur={h} />
```

| Fichier               | Quoi                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `Bande.svelte`        | la pièce : les doigts, ce que chaque cible fait, le dessin à l'image suivante, ce qui lâche tout             |
| `quoi.ts`             | ce qu'elle porte, d'après la section et la piste choisie                                                     |
| `doigts.ts`           | quel doigt tient quoi ; en glissant, la suivante est prise avant que la sienne se lâche                      |
| `clavier.ts`          | les touches : combien, où, laquelle est sous le doigt, sa force, par quel do elles commencent                |
| `dessin.ts`           | les touches et les ronds, au trait de la maquette                                                            |
| `prise.svelte.ts`     | la phrase qu'on vient de jouer, à l'arrêt comme en lecture, gardée pour la grille (S432)                     |
| `vibration.svelte.ts` | une vibration courte par touche ; `vibration.oui = false` la coupe, l'app s'en souvient (`etabli.vibration`) |

## À savoir

- **Rien ne reste tenu.** Un doigt levé, repris par le système, une page qui perd la main ou passe derrière, une feuille par-dessus, une bande qui porte autre chose, la pièce qui s'en va : tout se lâche. Une note se lâche sur la piste où elle a commencé.
- **Une note n'attend pas.** `note`, `frappe` et `frappe_piste` sont pressées (`presseDEnvoi`, `etat/envois.ts`) : leur lot part à la fin de la tâche en cours, avec ce qui attendait devant lui. La vibration et le dessin viennent après.
- **La force** : plus bas sur la touche, plus fort, comme partout dans l'app (`composants/touches.ts`).
- **Les touches noires** se touchent un peu plus large qu'elles ne se dessinent (32 points pour 26 sur l'iPhone). Un doigt posé sur un bord garde sa touche jusqu'à 4 points au-delà.
- **Le premier do** est celui de la maquette (deux octaves plus bas pour une basse), ou celui qui montre le motif de la piste s'il est écrit ailleurs. Il se choisit en arrivant sur la piste et ne bouge plus pendant qu'on joue.
- **Une scène, une piste** se jouent en les touchant, jamais en glissant dessus. À l'arrêt, toucher une scène lance le morceau à partir d'elle (`atelier.lancerScene`), comme sur le Mac.
- Les cibles sont aussi des boutons (VoiceOver, Entrée sur un rond) ; ils ne prennent pas les doigts, la bande les suit elle-même d'une touche à l'autre.

Ses essais : `essais/unitaires/etabli-bande.test.ts` ; `essais/app/etabli-bande.test.ts`, devant le vrai moteur, avec de vrais doigts.
