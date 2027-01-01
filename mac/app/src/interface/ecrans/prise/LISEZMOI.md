# ecrans/prise : une prise, sans écran

REC SAMPLE, pour le Mac (`../../bureau/banque/`) et l'iPhone (`../../bras/`) : ce qu'on enregistre, d'où que ça vienne, jusqu'au fichier rangé.

| Fichier           | Quoi                                                                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `loi.ts`          | des fonctions pures : recoller une boucle de CATCH à son vrai niveau, tailler, écrire le WAV, les crêtes du dessin                                   |
| `prise.svelte.ts` | `prise` : l'origine, les mesures, commencer et arrêter, la prise faite et ses deux bouts, `ranger`, `garder`, `jeter` ; le mode d'emploi est en tête |

- L'entrée est à `../../etat/entree.svelte.ts`, CATCH à `../../etat/attraper.ts`. Une prise de l'entrée qu'on ne taille pas se range à l'octet près, telle que le moteur l'a rendue.
- **Rien ne change son niveau.** 24 bits ; en flottants si un bras dépasse la pleine échelle.
- **Comptée en mesures**, elle dit ses temps dans l'en-tête (« acid ») : LOOP et CHOP n'ont pas à les deviner. Taillée sur un temps, elle dit ceux qui restent ; ailleurs, plus rien.
- Trop tôt pour CATCH (`souci` vaut « tot »), elle attend que les mesures passent, puis redemande.

Essai : `essais/unitaires/prise.test.ts`.
