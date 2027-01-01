# ecrans : la logique commune aux lieux et aux feuilles

Les écrans de l'ancienne interface sont partis (S83). Il reste ici ce que plusieurs lieux ou feuilles se partagent : des lois, des dessins, des états. Les dossiers gardent leur nom d'écran, parce que `modele/varier.niveau.ts` importe `son/ondes`. Ce qui ne servait qu'à un seul lieu ou à une seule feuille est rangé avec lui.

| Dossier       | Quoi                                                             | Qui s'en sert                                   |
| ------------- | ---------------------------------------------------------------- | ----------------------------------------------- |
| `batterie/`   | les gestes d'un fût, ses dessins, le fût choisi                  | Composer, Sculpter                              |
| `modulation/` | les lois des fils, des LFO et du suiveur, où en sont les sources | Sculpter, les sons                              |
| `pas/`        | la partition d'une piste, les pas, les verrous                   | Composer (simple et complet), Jouer, la fenêtre |
| `son/`        | les lois des ondes, des filtres et des enveloppes, `Glisse`      | Sculpter, les sons, `modele/varier.niveau.ts`   |
| `prise/`      | un enregistrement, jusqu'au fichier rangé                        | REC SAMPLE, sur le Mac et sur l'iPhone          |
| `sonotheque/` | le catalogue, la carte, Varier, Croiser, « Mes sons »            | les feuilles de sons, le dock, les contrôleurs  |

Les lois que ces fichiers dessinent (les ondes, les filtres, les enveloppes, les LFO) sont recopiées du moteur en TypeScript : une loi changée dans le moteur s'y reporte.
