# live : « En ce moment » et le live

La zone de droite du Live, à la place du panneau du son (S110 de `mac/PLAN-COMPO.md`). Elle n'a rien à elle : `Moment` et `PanneauLive` de `lieux/jouer/`, importés.

- **La hauteur** (`place.ts`) : la carte de Jouer en entier, et le reste à la course des faders. Quand il leur resterait moins de 72 px (la fenêtre de 1180 × 760), la carte courte de Jouer complet (`EnCeMoment`), et dessous « quand part une scène lancée ».
- **Rien n'est au projet**, sauf ce départ (`morceau.depart`) : les doses du live sont à `etat/live.svelte.ts`, par `live.doser`, `live.tenir` et `live.lacher`. Un pad tenu se lâche quand la zone s'en va.
- **Pas de carte « Le morceau »** : « Exporter » est dans la barre.
- **Si `Moment` ou `PanneauLive` changent de hauteur**, `CARTE` et `PANNEAU` de `place.ts` sont à reprendre : `essais/app/compo-live.test.ts` dit ce qui dépasse.
