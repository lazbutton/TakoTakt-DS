# garde : ce qui ne doit jamais sortir du moteur (S49)

- `kits.cpp` : écouter un kit puis le charger, pendant que tous les fûts frappent ; la suite de messages coupée en deux à chaque endroit. C'est la panne d'origine : sans la correction, Poussière et Forge y rendent un « pas un nombre » 32 fois.
- `menes.cpp` : ce que mène la grille quand le plan des fils change. Un fil de plus qui n'apporte rien ne change rien au son, au bit près, d'un fût ni d'une voix ; un effet remplacé ne lit jamais les réglages de celui d'avant.
- `garde.cpp` : le garde-fou. Un effet d'essai (« le poison », à la place du Pli) lâche une valeur dans chaque tranche ; `--banc garde_le_cout` : ce qu'il coûte.
- `rejouer.h`, `journal.cpp` : rejouer un journal.

## Rejouer une panne de l'app

```sh
# Dans mac/app : l'essai qui échoue parfois, avec le journal de ce que reçoit son moteur.
ATELIER_JOURNAL=1 ATELIER_ESSAIS=app npx vitest run essais/app/sonotheque-moteur.test.ts -t "les kits"
# → mac/build/essais-app/<nom>-<pid>/messages.txt
# Puis, dans le moteur seul, chaque message à la trame où il était arrivé :
JOURNAL=…/messages.txt mac/build/moteur/atelier-essais --banc garde_rejouer
```

Une ligne du journal : la trame du moteur quand le message arrive, celle quand il est fait, ses octets. La panne de S49, prise dans l'app une fois sur trente, se rejouait ainsi à chaque fois, à la même trame, en trois secondes.

`ATELIER_AUTRE_MOTEUR=<chemin>` lance l'app des essais avec un autre moteur que celui de `build/` : pour passer la même recette avant et après.
