# bras/rec : REC (S523)

Ce qu'on joue s'écrit au pas le plus proche, ce qu'on tourne s'écrit en verrous, pas après pas, dans la variation qui joue. `lois.ts`, sans écran : où tombe une note, ce qu'elle écrit. `rec.svelte.ts` : `rec`, l'état et la prise ; `Toile.svelte` le branche, `../cadre.ts` le montre.

- **À l'arrêt, REC attend ▶** (un rond rouge, vide). Il écrit : le rond est plein. La lecture arrêtée, l'app derrière, un appel, le téléphone tourné : la prise se ferme et reste, REC s'éteint.
- **Une prise, un seul « défaire »** : `atelier.ouvrirUnePrise`. Tout ce qui se fait pendant ce temps, d'où que ça vienne, en est. Défaire pendant la prise retire tout ce qu'elle a écrit ; elle continue.
- **Le morceau ne s'enregistre pas tout seul pendant une prise** (cela la couperait en deux) : il s'enregistre dès qu'elle se ferme.
- **L'heure d'une note** est celle du doigt : le moteur dit où en était ce qu'on entendait quand il l'a reçue (`note_jouee`, le retard de la sortie n'y compte pas), moins le temps passé dans la page. Reste le trajet de la page au moteur : 5 ms de médiane, 7 au pire dans l'essai (`mac/build/bras-rec.txt`). Sur l'iPhone, il n'est pas mesuré.
- **AT STEP ou FREE** (S723, `etat/metronome.svelte.ts`, dans SETTINGS). Au pas, la note tombe sur le pas le plus proche. Libre, elle y tombe aussi, et garde son avance ou son retard dans `pas.decalage` (`frappe.decalage` pour un kit), swing compris (`ecartAuPas`). Le registre borne ce décalage à 125 ms : au-delà (un pas long, un tempo lent), la note est ramenée à 125. Une prise au pas n'ôte pas le décalage qu'a déjà un pas.
- **Pendant le décompte**, une note jouée plus d'un pas avant le départ n'est pas de la prise.
- **Une note en avance** sur son pas attend qu'il soit passé pour s'écrire (`sansRetour`), sinon elle se rejouerait dans la foulée.
- **On rejoue par-dessus sans effacer** : seul le pas joué change, et il garde ses verrous. D'un accord joué, la note la plus haute reste. Une piste d'accords n'écrit que le coup : elle joue l'accord du morceau, pas celui qu'on a touché.
- **Ce qu'on tourne** : le son change pour de bon tant qu'on tourne, c'est ce qu'on entend ; chaque pas que passe la lecture prend la valeur du moment ; le doigt levé, le son revient où il était. Trois pas devant, les vieux verrous de ce réglage s'effacent, et reviennent si on ne les atteint pas. Seulement ce qu'on glisse, et qui se verrouille : un choix touché, un réglage du pas s'écrivent comme d'habitude.
- **Pour un kit**, un réglage de fût va à la frappe de ce fût, ce que le kit partage à celle du fût choisi.
- **Au plus** 16 verrous par pas et 8 000 par morceau (`VERROUS_PAR_PAS`, `VERROUS_EN_TOUT`) : le moteur en tient 8 192. Au-delà, le pas garde les siens et n'en prend pas d'autre.
- **Ce qu'un réglage visait a disparu** pendant la prise (un bras d'un autre type, un effet remplacé) : il se perd, le reste s'écrit.

Essais : `essais/unitaires/bras-rec.test.ts`, `essais/app/bras-rec.test.ts`.
