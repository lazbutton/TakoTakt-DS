# bande : ce qu'on joue en bas de l'établi (S412)

Les touches d'un instrument, les huit fûts d'un kit, les scènes (LIVE et SONG), les pistes qu'on coupe (MIX). Le socle la pose, la mesure et lui dit ce qu'elle porte (`largeur`, `hauteur`, `touches`, `quoi` : `../LISEZMOI.md`, « Poser une feuille, la bande, l'étagère »).

| Fichier               | Quoi                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `Bande.svelte`        | la pièce : les doigts, ce que chaque cible fait, le dessin à l'image suivante, ce qui lâche tout             |
| `doigts.ts`           | quel doigt tient quoi ; en glissant, la suivante est prise avant que la sienne se lâche                      |
| `clavier.ts`          | les touches : où, laquelle est sous le doigt, sa force, par quel do elles commencent                         |
| `dessin.ts`           | les touches et les ronds, au trait de la maquette                                                            |
| `pistes.ts`           | une piste sous un doigt, en MIX : touchée, elle se coupe ; tenue, elle s'écoute seule (S440)                 |
| `prise.svelte.ts`     | la phrase qu'on vient de jouer, à l'arrêt comme en lecture, gardée pour la grille (S432)                     |
| `vibration.svelte.ts` | une vibration courte par touche ; `vibration.oui = false` la coupe, l'app s'en souvient (`etabli.vibration`) |

## À savoir

- **Rien ne reste tenu.** Un doigt levé, repris par le système, une page qui perd la main ou passe derrière, une feuille par-dessus, une bande qui porte autre chose, la pièce qui s'en va : tout se lâche. Une note se lâche sur la piste où elle a commencé.
- **Une note n'attend pas.** `note`, `frappe` et `frappe_piste` sont pressées (`presseDEnvoi`, `etat/envois.ts`) : leur lot part à la fin de la tâche en cours, avec ce qui attendait devant lui. La vibration et le dessin viennent après.
- **La force** : plus bas sur la touche, plus fort, comme partout dans l'app (`composants/touches.ts`).
- **Les touches noires** se touchent un peu plus large qu'elles ne se dessinent (32 points pour 26 sur l'iPhone). Un doigt posé sur un bord garde sa touche jusqu'à 4 points au-delà.
- **Le premier do** est celui de la maquette (deux octaves plus bas pour une basse), ou celui qui montre le motif de la piste s'il est écrit ailleurs. Il se choisit en arrivant sur la piste et ne bouge plus pendant qu'on joue.
- **Une scène, une piste** se jouent en les touchant, jamais en glissant dessus. À l'arrêt, toucher une scène lance le morceau à partir d'elle (`atelier.lancerScene`), comme sur le Mac.
- **Une piste se coupe au lever**, pas à la pose : c'est en se levant que le doigt dit s'il touchait ou s'il tenait (350 ms). L'écoute seule tenue est écrite puis ôtée par le même geste : le morceau et l'annulation n'en gardent rien. Un doigt repris par le système lâche ce qu'il tient et ne coupe rien.
- Les cibles sont aussi des boutons (VoiceOver, Entrée sur un rond) ; ils ne prennent pas les doigts, la bande les suit elle-même d'une touche à l'autre.
- **Sous 44 points** : les touches noires seules, 32 × 41 sur l'iPhone ; des blanches de 44 n'en laissent pas plus. Ce ne sont pas des `button`, donc `cibles()` d'`essais/app/etabli.ts` ne les voit pas : l'essai de la bande les mesure à part.

Ses essais : `essais/unitaires/etabli-bande.test.ts` ; `essais/app/etabli-bande.test.ts`, devant le vrai moteur, avec de vrais doigts.
