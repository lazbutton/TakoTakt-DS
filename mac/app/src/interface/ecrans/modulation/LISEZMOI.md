# ecrans/modulation : les modulations, sans écran

- `lois.ts` : les lois du moteur (formes, segments, courbes et sens d'un fil, suiveur), la grille, les gestes sur les points. `essais/unitaires/modulation-lois.test.ts`.
- `sources.ts` : où en sont les sources (les LFO et le suiveur selon le moteur, les macros selon le projet), la place du réglage qu'elles mènent, la tête d'un LFO. `essais/unitaires/regards.test.ts`.
- `fils.ts` : poser, doser, retirer, dessiner, par `atelier`. **Retirer un fil pendant qu'une note sonne** ramène d'abord sa quantité à zéro, attend que le moteur y glisse (le lissage du fil plus 30 ms, 50 au moins), puis l'ôte, du même geste. Livrés ensemble par une machine chargée, le moteur laisse quand même au premier ordre le temps de glisser (`moteur/src/voix/modulation/LISEZMOI.md`). `essais/unitaires/modulation.test.ts`.
- `ecoute.ts` : les frappes que le suiveur écoute, tirées du projet.

## Ce que ces lois montrent, et ne montrent pas

- La courbe du suiveur et celle du fil sont calculées ici d'après le projet et les lois du moteur : ce ne sont pas
  des mesures. Elles ne comptent ni le lissage, ni le décalage d'une autre source.
- La forme « Hasard » est un exemple : le moteur tire au sort à chaque note.
- La tête de lecture d'un LFO est celle du moteur (sa dernière voix), à sa vraie valeur : la montée, le lissage et
  le tirage au sort l'écartent de la courbe. Un LFO dont aucun fil ne se sert ne tourne pas : calé sur le morceau, il
  garde une tête calculée ; sinon, il n'en a pas.
- « Stéréo » est sans effet dans le moteur : la note du registre le dit (« Sans effet : … »), la cellule se grise.
