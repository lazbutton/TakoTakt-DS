# Sculpter › Mouvement (S78)

La planche `grille/SculpterMouvement` : les LFO, les enveloppes, la table des fils.

- `Page.svelte` : trois rangées et la table. La planche dessine trois LFO et une enveloppe ; la troisième rangée montre le LFO 3 ou 4 (les deux boutons sur son écran), la quatrième l'enveloppe Mod, celle du filtre, celle du volume ou le suiveur (le menu sur son écran). La batterie n'a que le suiveur. Le choix se garde avec le projet (`sculpter.lfo`, `sculpter.enveloppe`).
- `RangeeLfo.svelte`, `DessinLfo.svelte` : un LFO et son écran (le dessin au crayon et ses grilles, au survol). La cellule « Sens » n'est pas un réglage du LFO : elle règle `fil.sens` de tous ses fils. `lfo.stereo` n'est pas montré (le moteur l'ignore).
- `RangeeEnveloppe.svelte`, `EcranSuiveur.svelte` : l'enveloppe (la courbe d'attaque se règle au survol de son écran) ou le suiveur.
- `Fils.svelte`, `LigneDeFil.svelte` : qui fait bouger quoi et de combien. « Lier » : la source, puis le réglage (dans la liste, ou en le touchant). Un clic sur une ligne ouvre les huit réglages du fil ; Suppr le retire.
- `mouvement.ts` : ce qui se calcule sans écran.

Recopié de l'ancien écran Modulation, sans le modifier : les gestes du dessin d'un LFO (`Dessin.svelte`) et la courbe du suiveur (`Suiveur.svelte`). Ses lois et ses gestes sur les fils s'importent (`lois.ts`, `fils.ts`).

Essais : `essais/unitaires/grille-sculpter-mouvement.test.ts`, `essais/app/grille-sculpter-mouvement.test.ts`.
