# zones/live-futs : le live des fûts (S323)

À la place de `zones/live`, quand `futs.panneau` est vrai ; « Song | Drums » (`Lequel.svelte`) est le même dans les deux panneaux. Il s'ouvre à part des scènes par fût. Planche `batterie/DrumsLive`.

- `Energie.svelte` : la main sur l'énergie (`live.energie`), de −50 à +50 ; elle reste où on la laisse, rien n'en va au projet.
- `Fill.svelte`, `Rouler.svelte` : ce qu'on tient, par `Tenue` (`zones/futs/tenue.svelte.ts`) : un pad quitté, la fenêtre perdue, une feuille ouverte ou le panneau qui s'en va le lâchent.
- Les quatre molettes sont les macros 1, 3, 6 et 8 du kit : elles, s'écrivent au projet.
- `place.ts` : la course du fader prend ce que laissent les pads.
