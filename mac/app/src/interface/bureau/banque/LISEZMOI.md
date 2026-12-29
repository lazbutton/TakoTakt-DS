# banque : la banque de sons (S613)

Le nom du son, à droite de COMPO, ouvre la feuille `banque` : les sons du bras choisi, par famille, ou ce qu'on tape. Un kit y montre les siens, une case par fût.

| Fichier          | Quoi                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------ |
| `etat.svelte.ts` | `banque` : ce qu'on regarde, ce qu'on essaie, VARY et BLEND, prendre, rendre, garder |
| `liste.ts`       | chercher, ranger en colonnes, défiler, ce qu'une touche écrit ; sans écran           |
| `sons.ts`        | la tête (ce qu'on tape, BACK, DONE), les familles, les noms                          |
| `kits.ts`        | une ligne par kit, une case par fût                                                  |

La feuille est `../feuilles/banque/`, le panneau du son qu'on essaie `../panneaux/banque/`. Pour un kit, le panneau reste celui de COMPO : les réglages du fût choisi.

## À savoir

- **On entend avant de prendre.** Cliquer un nom le fait entendre et n'écrit rien : il est souligné en pointillé. DONE, Entrée ou un double clic l'écrivent, d'un seul « défaire ». BACK, Échap, un autre bras, un autre lieu, « défaire » rendent le son d'avant. La maquette, elle, écrivait dès le clic.
- **Un son tel quel** se prend par `../../bras/sound/prendre.ts`. Une variation, un mélange, par la sonothèque (`chargerEcoute`), qui leur laisse leur nom.
- **Tout change en sourdine** (`atelier.enSourdine`), sauf BLEND qu'on tire : le fader battrait à chaque pas. Un mélange toutes les 60 ms au plus.
- **BLEND** paraît dès qu'on essaie un autre son que celui du bras : c'est à lui qu'on le mêle.
- **Les 307 sons** font 242 lignes, les trente-quatre kits compris : soixante-cinq ont une seconde version, ORIGINAL ou PUSHED, dans le panneau.
- **Régler un fût du kit qu'on essaie le prend**, du même « défaire » (`aPrendre`, lu par `../panneaux/son/huit.ts`).
- **Les lettres cherchent**, l'espace seule reste la lecture. Sur un kit, elles jouent les fûts.
- **Garder** range dans YOURS sous un nom à soi (« Mes sons », à l'app et non au morceau) ; un nom déjà pris reçoit un numéro.
- **Un son se lit d'un fichier, et le bras se baisse 30 ms avant qu'on l'entende** : d'ici là, on a pu passer à un autre bras, ou celui-ci devenir autre chose. Chaque geste garde sa `Demande` (son numéro, son bras, un kit ou non), et `tientEncore` la juge avant d'agir.

Mesuré, à deux pixels par point : l'ouvrir la première fois, 6 à 10 ms ; ensuite, moins de 4 (`mac/build/bureau-banque-*.txt`).

Essais : `essais/unitaires/bureau-banque.test.ts`, `essais/app/bureau-banque.test.ts`.
