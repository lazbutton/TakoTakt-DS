# impression : un bras rendu en boucles (PRINT, S642)

Un bras joué par un plugin s'imprime : ce qu'il joue, effets compris, devient une boucle par variation utilisée, rangée dans le morceau à côté du bras vivant. Un appareil qui n'a pas le plugin (l'iPhone, un autre Mac) joue l'imprimé ; celui qui l'a joue le vivant. Le format : `contrats/PROJET.md`, « Un bras imprimé ».

- `aac.*` : l'AAC du système (AudioToolbox, sur le Mac et l'iPhone), dans des trames ADTS que tout programme sait lire. 256 kbit/s, le choix de l'utilisateur (29 décembre 2026) : huit secondes pèsent 334 Ko en base 64 (421 au pire), contre 2 048 sans compression.
- `boucle.*` : ce que porte le message `piste_imprimee`, décodé et raccordé, hors du fil du son.
- `serre.*` : un long sample rangé en AAC et déplié (S731), pour un fût comme pour un `.son` ; le format est en tête de `serre.h`. Une minute en stéréo : rangée en 0,2 à 0,3 s, dépliée en 25 ms, prête pour un fût en 0,36 s (`--banc impression_serre`, M4). La couture d'une boucle ne casse pas plus que le reste (−53 à −65 dB).
- `lecteur.*` : il la joue, dans le fil du son. Une par piste, dans sa tranche (`noyau/tranche.*`).
- `imprimer.*` : le rendu hors ligne, `atelier-moteur --imprimer`. Pas dans la bibliothèque de l'iPhone, qui n'imprime pas.

## Pourquoi une boucle suffit

Dans le séquenceur, un pas se compte depuis le début du morceau, pas depuis la scène ni depuis le lancement d'une variation : ce que joue un instrument ne dépend que de sa variation et de sa place, à la boucle de son motif et de la suite d'accords près. La boucle dure le plus petit multiple commun des deux ; on la lit à la place où en est le morceau, d'où qu'on parte.

Un morceau dont les sections repartent (`morceau.repart`, S802) la lit à la place de sa section : le séquenceur dit alors cette place-là, et la boucle revient à son début en 5 ms. La boucle est rendue avec la suite d'accords A, celle du morceau : sous une autre, un bras qui suit les accords ne peut pas jouer la sienne (c'est l'app qui le refuse).

Le séquenceur dit où il en est à chaque double croche (`Sorte::Imprime`). Au tempo de l'impression, le lecteur y est déjà et n'y change rien : la boucle passe d'un bout à l'autre sans une couture. À un autre tempo, il se recale à chaque fois en 5 ms : la hauteur reste juste, le son hache d'autant plus que le tempo s'éloigne.

## Où elle entre

Après la chaîne d'effets de la piste, avant son fader (`Tranche::rendre`) : les effets du bras sont déjà dans la boucle, et sa chaîne reste là pour ce que ses voix jouent encore, un clavier ou une variation sans boucle. Elle attend le retard de l'instrument et de la chaîne, pour tomber avec eux. **Une variation qui n'a pas de boucle joue ses notes** (`Morceau::joue_sa_boucle`) : au bit près le bras vivant, sans les plugins qui manquent (`impression_une_variation_sans_boucle_joue_ses_notes`).

## Ce qu'elle ne garde pas

- Le hasard (chances, humain, arpège au hasard) : un tour est figé, il revient à chaque fois.
- Ce qui sonne encore d'une variation quand on passe à une autre : l'imprimé coupe en 5 ms là où le vivant laisserait finir.
- Roulement, les molettes et les réglages tournés à la main : le bras est déjà rendu. Break, les coupures, le fader, les envois et les effets du général, eux, jouent.
- Un kit ne s'imprime pas : ce qu'il joue dépend aussi de sa scène (Energy, les fills), et ses samples voyagent déjà.
