# piste : « Nouvelle piste »

Ce qu'ouvre une place libre de la bande des pistes (S105), d'après `compo/CompoAjouter`. Tout ce qu'elle fait est dans `modes/zones/pistes/` : `bande.nouvelle` (la place demandée, la sorte montrée), `creer`, `PREMIERS_SONS`.

- **L'ouvrir** : `bande.demander(place)`, qui propose la première sorte que le morceau n'a pas, sinon une mélodie. `lieux.ouvrir('piste', place)` l'ouvre aussi.
- **Un clic sur une sorte crée la piste**, avec son premier son, et la choisit : une seule annulation. Les cinq sortes se proposent toujours, une batterie de plus comprise ; seule la dernière place, quand c'est la tranche de la batterie qui reste, ne prend qu'une batterie : les autres sont grisées et disent pourquoi. Au clavier : les flèches, Entrée, Échap.
- **Au MiniLab** (S111) : la molette choisit la sorte (`bande.montrer`), l'appui la crée, puis la molette écoute ses sons. Le focus suit la sorte montrée, pour qu'Entrée crée celle qu'on voit ; une étiquette le dit quand il est branché. À l'APC : le bouton d'une place libre ouvre la feuille, le represser la ferme.
- **Le premier son se touche** : la piste est créée et la feuille des sons s'ouvre sur elle.
- **Elle se pose au-dessus de sa place** et rend le voile de la fenêtre transparent (sa seule règle `:global`) : un clic ailleurs la ferme.
- Les places se suivent sans trou : demandée plus loin que la première libre, elle dit où ira la piste.

Contre la planche : 1,39 % (`permis` 2 %). Le générateur y écrase l'icône de la Basse sous trois lignes de texte : le texte tient ici en deux, et l'icône est entière. Il propose aussi une seconde batterie : la vue compare donc la feuille sur un morceau sans batterie, où la piste demandée à la place 7 ira à la 6.
