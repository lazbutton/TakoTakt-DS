# bras/plus : MORE, le reste d'un bras (S540)

La feuille `../feuilles/plus/feuille.ts`, ouverte sous TYPE : ce qui n'est ni le type d'un bras, ni ses pas, et que seul l'établi savait faire.

- **VOLUME, PAN, ECHO, REVERB** : où il est dans le mélange (`cases.ts`). Plusieurs doigts à la fois passent par `../sousledoigt.svelte.ts` : un « défaire » chacun.
- **NAME** : le clavier du téléphone (`../morceau/clavier.ts`).
- **VARY, COMPARE, KEEP** sont ceux de l'établi (`etabli/sections/sound/garde.svelte.ts`). COMPARE se tient : tout est comme quand on a pris ce son, et rien ne s'écrit. KEEP range le son dans sa famille, avec ceux d'usine. Une boucle attrapée n'en a aucun des trois.
- **LOAD**, pour un kit : un fichier de son sur le fût choisi, quatre secondes au plus ; choisis à plusieurs, ils vont aux fûts d'après (`modes/zones/futs/samples.svelte.ts`). START, END, WAY, LEVEL le coupent, sans jamais se croiser.
- **LEVEL, PAN, ECHO, REVERB du fût choisi**, tant qu'il n'a pas de fichier de son. Un son de la DS joué tel quel prend sa couleur au premier geste (`donnerLaCouleur`), sinon son volume ne s'entendrait pas.

Essai : `essais/app/bras-plus.test.ts` ; ses photos dans `mac/build/bras-photos/plus-…`.
