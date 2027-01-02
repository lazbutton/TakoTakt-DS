# lien : la prise du moteur et le protocole de son côté

- `serveur.*` : la prise Unix, le secret, le bonjour, l'arrêt quand l'entrée standard se ferme. L'entrée fermée, il lit d'abord ce que l'app avait écrit dans la prise avant de partir (ses adieux aux contrôleurs, son au revoir : elle ferme l'entrée dans le même geste, et un moteur qui tarde trouve les deux ensemble), puis il finit ; l'essai : `faux_ports_les_adieux_se_lisent_meme_l_entree_deja_fermee`. N'y entre que le processus qui a lancé ce moteur (`LOCAL_PEERPID`), avec le secret, une connexion à la fois ; avant le bonjour, un kilo-octet au plus. Il n'attend jamais l'app : ce qu'elle ne lit pas reste dans une file, 20 Mo au plus (S731 : une minute dépliée en fait douze) ; la position et les niveaux se jettent plutôt que de s'y ajouter.
  - **Quand un plugin retient le fil principal** (un bouton de sa fenêtre qu'on tient, une question qu'il pose), la prise est servie de l'intérieur de sa boucle, par `entretemps` : les pings ont leur réponse, et ce qui touche aux plugins attend dans l'ordre (`../plugins/LISEZMOI.md`, « Sa fenêtre »). Sans plugin, rien de tout cela ne sert : `servir` attend par `poll`.
- `moteur.*` : ce que le moteur fait de chaque message (`recu`), et ce qu'il dit de lui-même (`dire`). **Apprendre un message au moteur, c'est l'ajouter à `recu`** ; le reste répond `ignore`.
- `passage.*` : le moteur Atelier dans le fil du son. Il mêle ses pistes au son de la console, et lui passe ce que le séquenceur vient de décider pour elle.
- `projet.*` : le projet tel que l'app l'a dit. Le moteur en tient un double, message après message, et sait le redire d'un trait ; `relire` le pose sur un moteur neuf.
- `journal.*` : ce que le moteur reçoit, message par message, avec la trame (`atelier-moteur --journal <fichier>`, S49). Pour rejouer une panne sans l'app : `essais/garde/LISEZMOI.md`. Une option du programme, pas un message : l'app ne la demande jamais.
- `verrous.h` : les verrous que le séquenceur a la place de garder, et ceux qui attendent.
- `claviers.*` : les claviers MIDI branchés, ce que joue chacun, sa pédale, ses notes tenues. Ses messages arrivent dans le fil de Core MIDI ; les notes et l'horloge partent droit au fil du son, le reste (molettes, boutons, un clavier qui arrive) attend la ronde, qu'un tuyau réveille.
- Les bras qui jouent une machine, plus bas : `claviers.*` tient leur port et ce qui y sonne.
- `moteur_midi.cpp` : la part du MIDI dans `Moteur` : ses messages, et ce que la ronde en porte.
- `export.*` : l'export, dans un autre processus (`--rendre --messages`) : la musique continue. Dans l'app d'un téléphone, c'est `embarque/export_ici.*` (S400), qui prend la console du moteur quand le morceau a une piste du côté de la DS.

## Qui mène

- **Un projet de l'app** (`projet_debut` … `projet_fin`, et un moteur neuf) : le séquenceur Atelier (`sequence/conducteur.*`). Il joue toutes les pistes ; celles du côté DS, par la console, qui n'emploie plus son propre séquenceur. `transport`, `scene` et la `position` sont les siens.
- **Un `.sds` seul** (`ds_projet` hors d'un projet : l'écoute d'Importer) : la console, avec son séquenceur. C'est la DS, telle quelle. Le séquenceur Atelier se tait jusqu'au prochain projet.
- **L'export** rend le projet comme on l'entend, les deux côtés mêlés, avec ce que l'app a changé jusque-là et les coupures de la scène qui joue (`outils/LISEZMOI.md`). Un `.sds` seul s'exporte comme l'app l'ouvrirait.

**L'écart entre les deux côtés.** La console calcule d'avance et sonne `FilConsole::retard()` trames après l'instant décidé ; le moteur Atelier, bien plus tôt. `Moteur::ouvrir` le lui dit (`Atelier::console`), et il l'attend : il reste 0,03 ms, la grille de la DS (`mixage/LISEZMOI.md`, « Tout tombe ensemble »). `Atelier::retard()` est donc le retard de tout, et la position dite s'en déduit.

## Les claviers

- **Ce que joue un clavier** : la piste choisie dans l'app (`midi_piste`), une piste fixe, ou celle de son canal comme la DS (1 à 4, et 10 pour la batterie). Jamais vu, il joue la piste choisie ; une session MIDI réseau (la DS), celle du canal.
- **La batterie, et toute piste qui est un kit** (`Claviers::kits`, que `piste.sorte` tient à jour) : les notes General MIDI des fûts (Kick C1, Caisse D1, Charley F#1…, et leurs voisines) de B0 à B2 ; à partir de C3, une touche blanche par fût, comme au clavier du Mac ; plus bas, comme la DS.
- **La pédale** (contrôle 64) garde les notes. La molette (1), la hauteur et le toucher vont à la piste. Les autres boutons vont à l'app (`controle_midi`), qui sait lequel mène quelle macro : le réglage est ainsi dans le projet, et s'annule.
- **La carte fermée** : une note l'ouvre ; en EXT, une horloge qui bat aussi, et elle la garde ouverte.
- **Deux horloges à la fois** : la première garde la main, tant qu'elle ne se tait pas une seconde.
- **Une limite** : quand on suit une horloge, les effets de l'Atelier prennent son tempo ; l'écho de la console DS garde celui du morceau.
- **Pendant l'écoute d'un `.sds`**, la console mène : les notes y vont par le fil des ordres, l'horloge ne fait rien.

## Un bras qui joue une machine (fil G)

`piste.machine` fait partir les notes d'une piste par le MIDI, sur `piste.canal`, au port que dit `piste_port` (57270). Ses voix se taisent, ou la console si elle la jouait ; un kit joue les notes General MIDI de ses fûts.

- **Deux étages.** Au fil du son, `sequence/dehors.*` change en messages ce que le séquenceur, un clavier ou l'app font jouer, et les date de l'heure où on l'entendrait ici : la même règle que l'horloge, donc les deux ensemble. Au fil des ordres, `Claviers::porter` les donne au port. La ronde passe alors toutes les deux millisecondes, dès que la carte s'ouvre (la première note ne s'annonce pas) : une note n'est décidée qu'un bloc et le retard du moteur avant son heure, l'horloge quarante millisecondes. Sur la sortie muette, qui n'ajoute aucun retard, elle part 9 ms avant son heure d'ordinaire, 2,5 au pire (`atelier-essais --banc dehors_l_avance`) ; une vraie carte en donne plusieurs de plus.
- **Aucune note ne reste tenue.** Chaque étage note ce qui sonne dehors. Le premier finit tout quand le bras se tait (coupé, une autre écoutée seule, sa scène ne le joue plus, arrêt, un autre morceau), change de canal, devient un kit ou reprend ses voix ; une fin que la file n'a pas prise se redit au tour d'après. Le second finit ce qui reste quand le fil du son ne tourne plus (la carte se ferme, l'app s'endort), quand le port change et quand le moteur s'en va, toujours après la dernière note partie, même datée plus tard.
- **Le câble retiré**, rien ne peut plus finir : au retour du port, et la première fois qu'un moteur parle à un port sur un canal (le précédent est peut-être tombé), tout s'y relâche d'abord : la pédale, le contrôle 123, puis les 128 notes, pour les machines qui n'écoutent qu'elles.
- **À une même place** : la fin de la note d'avant une milliseconde plus tôt, les contrôles une demie, la note à l'heure ; et pour un pas qui glisse, la fin de celle d'avant une demie après. Deux notes liées, c'est ce qui fait glisser une machine à une voix.
- **Les molettes** (`macro.valeur`) partent en contrôles (`piste.cc1` à `cc8`, 0 : aucun) quand elles tournent, qu'un pas ou une scène les retienne ou les rende. Ouvrir un morceau n'en envoie aucune : le son de la machine reste celui qu'on lui a fait.
- **`machine_joue`** (57280) dit à l'app chaque note partie, port branché ou pas : ses voix se taisent, et rien d'autre ne ferait vivre son dessin.
- **Hors ligne** (l'export, PRINT), rien ne part, et ce bras est muet.
- **Il l'entend aussi par l'entrée** (`piste.machine` et `piste.entree` ensemble). L'heure d'une note est celle où on l'entendrait ici ; son son refait ce chemin, et celui de l'entrée en plus. Ses messages partent donc plus tôt d'autant (`sequence::Dehors::revenir`, d'après `Arrivee::retard_d_entree`), et le séquenceur les décide assez tôt pour cela : `Atelier::devancer` fait attendre tout le reste (`../mixage/LISEZMOI.md`), plus six millisecondes pour le fil des ordres. Mesuré sur le câble simulé, à 44,1, 48 et 96 kHz, l'entrée à une autre fréquence que la sortie ou non : le coup de la machine ressort à 0,05 ms au plus de la place de sa note, de 30 à 79 ms de chemin (`essais/lien/bras_entree.cpp`). Ce que la machine met elle-même à répondre n'y est pas : il ne se mesure pas ici. La sortie s'annule dans ce compte : une carte qui se trompe sur elle-même ne décale rien, une entrée qui se trompe, si.
- **Cette avance se prend à l'arrêt** : en pleine lecture, elle ferait un trou. Branché en jouant, le bras est en retard, `tard` dit de combien, et l'arrêt suivant le remet à sa place.
- **Ce qu'on joue à la main** n'attend pas l'avance, ni sur ce bras ni sur un autre ; sa machine, elle, s'entend après tout le chemin.

## Les surfaces de contrôle (S61)

Un contrôleur a des pads qui commandent, et parfois des touches qui jouent. Le moteur ne sait rien d'un appareil en particulier : l'app lui dit ce qui, chez celui-là, est une surface.

- **Ce qui est à la surface** (`midi_surface` : des canaux entiers, et des boutons nommés sur les autres) ne joue rien, n'ouvre pas la carte, et va à l'app **tel quel** par `surface_midi` : ses octets, et l'heure où il est arrivé. Pressions, molette, programme et exclusifs courts (128 octets) compris. **Le reste de l'appareil joue** comme n'importe quel clavier : la même note entre au même échantillon, avec ou sans une pluie de pads (à 44,1, 48 et 96 kHz ; deux à cinq trames de l'heure juste au pire, sous une carte qui tremble de 0,1 ms : la mesure de S40).
- Un bouton d'une surface nommé dans `controles` n'arrive plus par `controle_midi`. C'est ce qu'il faut à une molette sans fin : la coque ne garde que le dernier `controle_midi` de chaque bouton par image, et des crans s'y perdraient.
- Ce qui était tenu quand son canal devient une surface finit aussitôt. Débranché puis rebranché, un appareil garde son rôle. `midi_entree` avec `active` 0 le fait taire en entier.
- Le fil des ordres occupé (une carte qui s'ouvre), la file se remplit : la pression, qui revient sans cesse, se perd la première ; un pad relâché passe.
- **Parler à un appareil** (`midi_envoyer`, vers l'identifiant de sa *sortie*) : des messages entiers bout à bout, 4 096 octets au plus, partis tout de suite, dans l'ordre, du fil des ordres. Un seul illisible : rien ne part, et `erreur` 1. Débranché, même au milieu : ils se perdent sans un mot, et `midi_ports` dit la suite.
- **Ramener dans la gamme** (`midi_gamme`, clavier par clavier ; `gamme.*`) : la note la plus proche de `morceau.tonique` et `morceau.mode` ; à égalité, la plus basse. `note_jouee` dit la note ramenée, celle qu'on entend. Deux touches ramenées à la même note : elle repart à la seconde, finit avec la dernière. Ni la batterie, ni la surface, ni l'écoute d'un `.sds` seul ne sont ramenées.
- **L'ordre entre un pad et une touche** (S73). `surface_midi` part aussitôt ; `note_jouee` fait le détour du fil du son, un bloc. Un pad **relâché** se dit donc après les touches jouées avant lui, sur n'importe quel appareil : il attend leur `note_jouee` (`Claviers::attend_une_note`), et ce qui le suit avec lui. Sans touche avant lui, il n'attend rien ; une note perdue ne le retient pas plus d'un quart de seconde. L'app compte dessus : tenir un pas, jouer sa note, tout lâcher d'un coup. Un pad qu'on enfonce n'attend jamais.
- Quand le moteur ou l'app s'arrête, les pads restent comme ils sont : c'est à l'app d'éteindre avant de partir.

## Les pistes de plus (S102)

Les tranches 8, 9 et 10 prennent **les mêmes messages** que les quatre premiers instruments : `reglage`, `effet`, `fil`, `lfo_dessin`, `verrou`, `note`, `molette`, `midi_piste`, `midi_entree` (`vers`), `ecoute` (`sondes`). Rien ne va à la console : `piste.cote` n'y fait rien, sans erreur.

Ce que le moteur dit ne portait que huit tranches, ou cinq pistes, et un message ne change pas. **La suite** est donc dans cinq messages neufs, qui commencent tous par `premiere`, la tranche de leur premier élément (8) :

| Message | La suite de | Quand il part |
|---|---|---|
| `niveaux_suite` (10200) | `niveaux.tranches` | avec lui tant que l'une d'elles sonne, puis une fois au silence |
| `voix_suite` (10201) | `voix.pistes` ; `voix.total` les compte déjà | quand cela change |
| `jouent_suite` (10202) | `jouent.pistes` | quand cela change, et après chaque projet |
| `baisses_suite` (10203) | `baisses.tranches` | quand cela change |
| `spectres_suite` (10204) | `spectres.tranches` | avec eux tant que l'une d'elles sonne, puis une fois au silence |

Un projet qui ne se sert pas de ces pistes n'en reçoit que `jouent_suite`, une fois. `sondes`, `modulations`, `son_ecarte` et `note_jouee` disent leur tranche : ils n'ont pas changé. L'app ne lit pas encore la suite.

## Un kit de plus (S116)

Une piste d'instrument à qui l'on dit `piste.sorte` 1 devient un kit et prend, par les mêmes messages, ce que prend la batterie : les réglages de portée `fut` et `frappe`, ses fils, ses effets. L'ordre ne compte pas : aucune adresse ne dépend de ce qu'est la piste. De neuf :

| Message | Ce qu'il fait |
|---|---|
| `verrou_frappe` (11600) | Le verrou d'une frappe, au rang fût × 64 + pas. `verrou` au même rang, sur la tranche d'un instrument, est celui d'un pas. Sur la batterie, les deux sont le même |
| `frappe_piste` (11601) | Un pad, dans le kit de cette piste. Une piste qui n'en est pas un : rien, ni erreur, ni carte ouverte |
| `niveaux_futs` (11610), vers l'app | La crête de ses huit fûts, un message par kit, avec `niveaux` tant qu'il sonne, puis une fois au silence. Ceux de la batterie restent dans `niveaux` |

- `note_jouee` dit le fût, comme pour la batterie. `voix` compte ses fûts qui sonnent à sa piste, hors du total. `jouent` et `jouent_suite` disent s'il joue ; rien n'y dit ses fûts, qu'aucune scène ne change : `fut_jeu.muet` suffit à l'app.
- **Un clavier** y frappe des fûts, coupures comprises. `note` sur un kit y joue le fût dont `fut.note` est cette note, comme sur la batterie. Le canal 10 d'une session reste à la batterie ; le canal 1 à 4 joue ce qu'est la piste, donc un kit si elle en est un.
- **L'écoute seule d'un de ses fûts** vaut écoute seule de sa piste pour le mixage et la console (`EcouteDesFuts`), tant que la piste est un kit.
- **L'écoute d'un `.sds`** rend à la console ses cinq pistes : un kit posé sur l'une d'elles s'en va, comme son côté Atelier. L'app renvoie son projet ensuite.

## Les plugins (S203)

Un plugin VST3 dans un emplacement : `../plugins/LISEZMOI.md`. Les messages se suivent pour un même emplacement : `effet` (la sorte `plugin`), `plugin` (lequel), `plugin_etat`, `plugin_tenir` (ce que tiennent ses places) ; puis les réglages, comme pour un autre effet. `Moteur::aux_plugins` les donne au rangement du projet qui joue, ou à celui du projet qui se construit.

| Message | Ce qu'il fait |
|---|---|
| `plugin` (20300) | Charge ce plugin et le met là. Répond `plugin_dit` : « attend » d'abord (charger peut être long), puis ce qu'il en est. Inconnu : une recherche part, si aucune n'a eu lieu, et le plugin arrive quand elle le trouve |
| `entree_des_bras` (57290, vers l'app) | Les bras dont le son vient de l'entrée (`piste.entree`) : s'entendent-ils, de combien ce qui entre tarde à sortir, et, pour un bras qui joue aussi une machine, de combien elle arrive encore après sa place (`tard`) (`moteur_machine.cpp`). Part quand cela change, à 0,1 ms près ; un morceau qui n'en a aucun n'en dit rien |
| `piste_synthe` (64100, S641) | Un synthé en plugin joue cette piste à la place de ses voix, ou n'en joue plus. Les messages ci-dessous le nomment par l'emplacement 8 |
| `piste_imprimee` (64200, S642) | Une boucle imprimée d'une piste, décodée ici (6 ms pour huit secondes) : elle joue quand `piste.imprime` vaut 1 (`impression/LISEZMOI.md`). Illisible : `erreur` 11, et celle d'avant reste |
| `imprimer` (64210, S642) | Rend un bras en boucles, d'un projet donné tout prêt, dans un processus à part (`atelier-moteur --imprimer`), à la place d'un export : un seul à la fois. Répond `impression_avance`, une `imprimee` par variation où quelque chose sonne, `impression_finie`. Un projet vide l'arrête. Sur un téléphone : `impression_finie` à 0 |
| `imprimer_lettres` (57310, S831) | Le même, pour les seize variations : seize bits au lieu de huit. L'app ne s'en sert que pour une lettre d'après H |
| `plugin_etat` (20301) | Lui donne cet état, sans le recharger. Refusé : `erreur` 8, il garde le sien. Il manque : l'état attend avec l'emplacement |
| `plugin_etat_lire` (20302) | `plugin_etat_dit`, un à la fois, quand l'app a lu ce qui précède |
| `plugins_lire` (20303) | `plugins` (les effets) puis `plugins_synthes` (64110, les synthés), tout de suite avec ce qu'on sait, puis à chaque paquet regardé, puis une dernière fois (`cherche` 0). `refaire` 1 : tout est regardé de nouveau, et les écartés reviennent |
| `plugin_ouvrir` (22200, S222) | Ouvre la fenêtre du plugin, au nom du plugin et de la piste que dit l'app ; déjà ouverte, elle repasse devant. Répond `plugin_fenetre` : 2 (elle s'ouvre), puis 1, ou 0 et pourquoi |
| `plugin_fermer` (22201, S222) | La ferme |
| `plugin_fenetre` (22210, S222), vers l'app | Elle s'ouvre ou se ferme, quelle qu'en soit la cause |
| `plugin_change` (22211, S222), vers l'app | L'état d'un plugin a changé dans sa fenêtre : à relire par `plugin_etat_lire`. Quatre fois par seconde au plus, puis une dernière |
| `plugin_tenir` (64000, S640) | Quels boutons tiennent les huit places, toutes à la fois. Répond `plugin_places` (64010) : leur nom, leur unité, leurs crans, et ceux que le plugin n'a plus |
| `plugin_boutons_lire` (64001) | La liste de ses boutons, par morceaux : `plugin_boutons` (64011), un par ronde quand l'app a lu le précédent |
| `plugin_valeur_lire` (64002) | Une valeur écrite par le plugin, ou celle qu'il a : `plugin_valeur` (64012) |
| `plugin_etat_charger` (64003) | Lui donne cet état, et ses places le suivent : `plugin_tourne` pour chacune, puis `plugin_change` |
| `plugin_tourne` (64013), vers l'app | Un bouton vient de bouger chez le plugin. Tenu, sa place l'a déjà suivi, et l'export aussi. Trente fois par seconde au plus |
| `plugin_dit` (20310), vers l'app | Quand cela change : il arrive, il manque, il se refuse, il est écarté, son retard a changé |

Tant qu'un plugin est là, une ronde a lieu dix fois par seconde au moins, même la carte fermée. Charger un plugin occupe le fil des ordres : la musique continue, les messages attendent.

## Une prise de l'entrée

`moteur_entree.cpp` (les messages 57230 à 57245), `prise.h` (la place, la longueur, la relecture), `materiel/LISEZMOI.md`, « L'entrée » (ce qui entre).

- **Sa place.** On joue sur ce qu'on entend : la barre sort du moteur à telle trame (`live/reperes.h`), arrive à l'oreille à telle heure, et ce qu'on joue à cette heure est à telle trame du ruban. Les retards des deux cartes sont ôtés par construction.
- **Son départ.** Sous le doigt ; au premier son (remonté jusqu'où il sort du silence, dix millisecondes au plus) ; à la barre qui vient. Un doigt en retard d'un dixième de seconde prend celle qui vient de passer : elle est déjà sur le ruban. À l'arrêt, la barre attend la lecture.
- **Sa longueur.** Comptée en mesures au tempo de son départ, à l'horloge de la carte qui joue ; une minute au plus, sinon deux fois moins de mesures. Libre et partie d'une barre, elle se referme sur la barre la plus proche si le doigt n'en est qu'à un dixième de seconde.
- **Son son.** Copié au bit près quand les deux horloges s'écartent de moins d'un quart de milliseconde sur toute la prise ; sinon relu par un sinus cardinal sur 96 trames. Son niveau n'est jamais touché. En 24 bits, à la fréquence de l'entrée ; à la moitié quand le fichier dépasserait ce que l'app relit (32 Mo : une minute de stéréo à 96 kHz).
- **Ce qui l'arrête** (débranchée, endormi, une autre entrée) la laisse avec ce qu'elle avait, sans compte de mesures.

## Ce que fait chaque message

Deux côtés jouent : la console DS, et le moteur Atelier (`noyau/atelier.h`). `piste.cote` dit qui joue chaque piste (0 : la DS ; 1 : l'Atelier, par défaut). Un réglage va aux deux : chacun prend ce qu'il joue.

| Message | Ce qu'il fait |
|---|---|
| `projet_debut` … `projet_fin` | Un projet entier, des deux côtés. Le moteur Atelier le construit à côté et l'échange à la fin, sans bloquer le son. Rien ne change avant la fin ; alors le séquenceur Atelier prend son morceau, la console charge son `ds_projet` (vide s'il n'en a pas), puis prend les réglages ci-dessous, **partis de leurs valeurs par défaut** : une piste coupée dans le `.sds` et pas dans le projet s'entend. Répond `position` (au début, à l'arrêt) |
| `ds_projet` seul | Charge ce projet, tel que la DS le joue (l'écoute d'Importer) : la console mène, ses cinq pistes passent du côté DS. Arrête la lecture. Répond `position`, ou `erreur` 3 et rien ne change |
| `transport` | Lit depuis cette mesure (déjà en lecture : repart de là), ou arrête |
| `scene` | Attend selon `morceau.depart` (à l'arrêt : tout de suite) ; redemandée, s'annule. Pendant le déroulé : au plus tard à la fin de la scène qui joue, puis l'ordre reprend |
| `section_lancer` (57300, S802) | Une scène, à la prochaine barre, quoi que dise `morceau.depart` (à l'arrêt : tout de suite) ; redemandée, elle attend toujours (`Sequenceur::lancer_section`). Un rang qu'aucune scène n'a : rien. Pendant l'écoute d'un `.sds` : `ignore` |
| `lire_deroule` (6200, S62) | Lit le morceau, scène après scène, depuis cette mesure de cette scène, et s'arrête à la fin (`sequence/LISEZMOI.md`, « Le déroulé »). Déjà en lecture : repart de là. `transport` l'arrête, ou lit la boucle. Une scène qui n'existe pas : rien. Pendant l'écoute d'un `.sds` : `ignore`, la console n'a pas de déroulé |
| `verrou` | Un pas verrouille un réglage de sa piste, ou le relâche. Hors de sa portée, sur un pas qui n'existe pas, ou d'un réglage qui ne se verrouille pas : `erreur` 1. Une piste du côté DS n'en joue rien. Le séquenceur en garde 8 192 par morceau : ceux de trop attendent qu'une place se libère, et l'app l'apprend par `erreur` 7, une fois par envoi qui en ajoute (S46). L'export, lui, prend les premiers dans l'ordre des adresses : au-delà de 8 192, ce ne sont pas forcément les mêmes |
| `note`, `frappe` | Le clavier et les pads, au côté de leur piste (toute piste : 0 à 4, 8 à 10). La DS a trois fûts : les autres ne font rien de son côté |
| `tout_relacher` | Des deux côtés |
| `scene_deplacer` (8200, S82) | Déplace une scène parmi les huit places, d'un coup avec le nombre de scènes : insérer, c'est y amener la dernière place, retirer, l'y emmener. La lecture suit la scène qui joue, celle qui attend et celle où le morceau s'est arrêté (`sequence/LISEZMOI.md`, « Le déroulé ») |
| `piste_variation` (51000, S510) | Lance la variation d'une seule piste (0 à 15), ou la rend à sa scène (255). Au séquenceur (`Sequenceur::lancer_variation`), jamais au projet. Pendant l'écoute d'un `.sds` seul, ou d'une adresse fausse : `ignore` |
| `piste_case` (51001) | Lance une case de scène pour une seule piste : une lettre (0 à 3, puis 5 à 16), rien (4), ou ce que dit sa scène (255). Au séquenceur (`Sequenceur::lancer_case`), jamais au projet ; elle partage l'attente de `piste_variation`. Carte fermée : tout de suite, et la console note ce qui se coupe. Pendant l'écoute d'un `.sds` seul, ou d'une adresse fausse : `ignore` |
| `partie_tenue` (45200, S452) | Dans le déroulé, la scène qui finit repart de son début : celle qui joue (1), ou la dernière seulement (2) ; 0 la rend. Au séquenceur (`Sequenceur::tenir`), jamais au projet ni à l'export |
| `effet`, `effet_deplacer` | Le moteur Atelier pose, retire (sorte 0), déplace un effet. Une sorte que personne ne fait encore : `ignore` (quoi 2, la tranche, l'emplacement, la sorte) |
| `fil`, puis `fil.*` par `reglage` | La table des fils de modulation de la piste, dans le moteur Atelier |
| `lfo_dessin` | Le dessin d'un LFO d'une piste, gardé par le moteur Atelier (`lot.dessins`) ; sans point : retiré |
| `molette` | La molette de hauteur, celle de modulation, le toucher d'une piste du côté Atelier |
| `reglage`, `reglages` | La console suit `tranche.muet` et `tranche.solo` (tranches 0 à 4 ; l'écoute seule l'emporte sur le muet ; ceux des retours et du général ne vont qu'au mixage, S88), `fut_jeu.solo` (S86 : elle et le mixage ne connaissent que l'écoute seule d'une piste, donc `EcouteDesFuts` leur dit que la batterie l'est dès qu'un de ses fûts l'est, et le séquenceur choisit le fût ; pendant l'écoute d'un `.sds`, c'est donc toute la batterie), `piste.cote`, `morceau.tempo`, `morceau.swing`, `morceau.depart`, `fut_jeu.muet` (rangs 0 à 2). Le moteur Atelier prend tout ce qui a une place dans la table d'une tranche (l'instrument, les fûts, les effets posés, les macros, la tranche), `fil.*` et `morceau.tempo`. Le séquenceur prend le morceau, les accords, les scènes, les motifs, les pas, les frappes et les coupures ; ceux d'un même `reglages` sont pris au même tour. Un pas changé vaut au tour suivant (1,3 ms) |
| `midi_lire` | Ouvre le MIDI du Mac la première fois ; répond `midi_ports`, qui revient à chaque clavier branché ou débranché |
| `midi_entree` | Ce qu'on fait d'un clavier, même absent : l'écouter ou non, ce qu'il joue, si son horloge peut mener. Écarté ou débranché, ses notes tenues se relâchent |
| `midi_sortie`, `midi_piste` | Où part l'horloge du morceau ; la piste que jouent les claviers |
| `fut_echantillon` | Le sample d'un fût : préparé ici (ses copies par octave, 20 ms pour quatre secondes en stéréo), donné au moteur par la voie des ordres, gardé pour l'onde du fût et redit à l'export. Illisible : l'erreur `echantillon`, et le fût garde le sien |
| `fut_echantillon_serre` (57210) | Le même, en AAC (S731) : un fût a l'un ou l'autre. Déplié puis préparé ici : 0,4 s pour une minute |
| `sample_serrer`, `sample_deplier` (57211, 57212) | Ranger un long sample en AAC, ou le déplier pour l'écran : dans un fil à part, sans rien changer à ce qui joue. Réponses à jeton : `sample_serre`, `sample_deplie` (57220, 57221) |
| `son_lab` (35000) | Un son du Lab (`.son`), par son nom de fichier. Relu ici, CRC compris (quelques millisecondes pour un mégaoctet), gardé pour la console, les voix et l'export. Illisible : l'erreur `son_lab`, et ce nom n'a plus de son. Entre `projet_debut` et `projet_fin`, il est du projet qui vient ; hors de là, il attend le `ds_projet` seul qui suit |
| `piste_son` (35001) | Ce que joue une piste à la place de son premier oscillateur : le nom d'un `son_lab` déjà dit, depuis sa boucle ou non, dans quel sens. Vaut tout de suite, sans claquer sous une note tenue. Un nom vide ou inconnu rend l'oscillateur ; une tranche qui n'est pas une piste : `erreur` 1 |
| `fut_onde_lire` | L'onde d'un fût, calculée par `batterie::Ondes` hors du fil des ordres. Son tuyau réveille la prise (`Serveur::reveiller_pour`), et la ronde envoie les `fut_onde` prêtes |
| `midi_surface`, `midi_gamme` | Ce qui, d'un appareil, va à l'app sans rien jouer ; si ses notes se ramènent dans la gamme. Même absent |
| `midi_envoyer` | Des octets MIDI à un appareil, tout de suite |
| `sorties_lire`, `sortie` | Répondent `sorties`. Une sortie qui ne s'ouvre pas : `erreur` 4, et celle d'avant reste |
| `ecoute_effets` (64004, S640) | La tranche dont elle veut le spectre avant et après les effets : `spectre_effets` (64014). `../mixage/LISEZMOI.md` |
| `ecoute` | Ce que l'app veut regarder : le fil d'une tranche (`sondes`, puis `modulations` si c'est une piste), les `spectres`. Rien ne se calcule sans elle |
| `ecoute_mesures` (57301, S812) | Ce qu'elle veut mesurer de plus : les niveaux et les enveloppes d'une tranche, la charge de chacune. Rien ne se calcule sans elle |
| `exporter` | Le projet tel qu'on l'entend (tout ce que l'app en a dit, les coupures de la scène, l'écoute seule). `mesures` 0 : un tour. Une section qui a ses accords, ou qui repart (S802), se rend depuis la mesure où elle a commencé (`Demande::depuis`) : la boucle tombe au même endroit de ses motifs qu'à l'oreille. Lue par le déroulé, elle reprend ses accords à chaque tour de son cycle (`Demande::tenue`) ; par `transport`, elle les laisse tourner. Un morceau d'avant se rend comme avant, de la première mesure. `frequence` 0 : 48 000 ; de 44 100 à 96 000. `format` 0 : 24 bits, 1 : 32 flottants, 2 : 16 bits avec un tramage (S63). Un seul à la fois |
| `exporter_deroule` (6201, S62) | Le morceau entier, de sa première scène à la fin de la dernière, avec ce qui s'éteint ; `quoi` 1 : ses pistes, une par fichier. Les coupures sont celles du projet, et rien de la scène qui joue à ce moment. Mêmes réponses qu'`exporter`, dont il partage la place : un seul des deux à la fois |
| `live_dose` (6300, S63) | La dose d'un geste du live (`../live/LISEZMOI.md`), de 0 à 1 (Energy, de −1 à 1) : Break, Roulement, Fill et Energy au séquenceur, les autres à l'étage du général. Ni au projet, ni à l'export ; n'ouvre pas la carte. Un geste inconnu : `ignore` (quoi 1, `rang` le geste). Pendant l'écoute d'un `.sds`, Break et Roulement ne font rien : la console mène |
| `live_viser` (51300, S513) | Les pistes que prend un geste du live, un bit chacune ; 255 : tout, comme au départ (`../live/LISEZMOI.md`, « Viser des pistes »). Break et Roulement au séquenceur, les autres à l'étage. Fill, Energy, un geste inconnu : `ignore` (quoi 1, `rang` le geste). Reste d'un projet à l'autre, comme la dose |
| `live_axe` (51301, S513) | Le doigt d'un geste : 0 en travers, 1 en hauteur, de −1 à 1. Filtre, Écho, Bits, Réverbe ; un autre geste, un autre axe : `ignore` |
| `attraper` (51100, S511) | Ce qui vient de passer, coupé en huit samples (`../live/LISEZMOI.md`, « Attraper »). `attrapee` (51110) répond tout de suite, même à l'arrêt ou carte fermée : la boucle qui vient, ou pourquoi il n'y en a pas ; `attrapee_mesure` (51112), juste après elle, la mesure du morceau d'où elle vient. Puis `attrapee_son` (51111), un morceau de 64 Ko à la fois, quand l'app a lu ce qui précède et assez tôt avant la télémétrie suivante : elle ne l'attend jamais. Redemandé, ce qui partait encore s'arrête. `attraper_piste` (57260) : de même, pour une seule piste. Le calcul (`boucle.*`) se fait à mesure, dans ce fil-ci |
| `fut_rouler` (30100, S301) | Un fût d'un kit roule (`../sequence/LISEZMOI.md`, « Les fûts d'un kit »). Le prendre ouvre la carte, comme une frappe ; une piste qui n'est pas un kit n'en fait rien ; lâcher passe toujours |

Ce qu'il dit, trente fois par seconde au plus, et seulement s'il y a du neuf : au repos il se tait. `position`, `niveaux` et `voix` sont ceux de ce qu'on **entend**, le retard de la carte compris.

- `position` : à l'arrêt, elle garde l'endroit où la lecture s'est arrêtée. Elle suit le retard du moteur, le même des deux côtés.
- `deroule` (6202, S62) : tant que le déroulé joue, avec `position` : la scène, sa mesure et sa durée, le pas depuis son début, celle qui suivra (255 : la fin), si on l'a demandée, les mesures avant elle. Une fois à l'arrêt, là où il s'est arrêté (`lecture` 0 ; `fini` 1 : au bout). Ce qu'on **entend**, comme `position`. Rien ne part tant qu'aucun `lire_deroule` n'est venu. `position` garde son sens : `scene_suivante` n'y dit que la scène demandée.
- `niveaux` : tranches 0 à 4 (les cinq premières pistes ; du côté DS sans leur écho, du côté Atelier après leur fader), 5 et 6 (les retours : l'écho de la console et ce que l'Atelier y envoie), 7 (le général de l'Atelier, par où passe aussi le son de la console) ; les fûts (les trois de la DS, ou les huit de l'Atelier si la batterie est de son côté). `intensite` (trois secondes), `intensite_morceau` et `vraie_crete` (depuis le début de la lecture) sont ceux de ce qui sort, limiteur compris ; −200 : le silence. Un sinus au plus fort fait 0 dB de crête et −3 dB en RMS.
- `voix` : le total est celui des voix des deux côtés (32 chacun au plus), les pistes de plus comprises ; le cinquième nombre est celui des fûts qui sonnent, hors du total.
- `note_jouee` : chaque note jouée à la main, au clavier MIDI ou dans l'app (`note`, `frappe`), avec la place du morceau qu'on entendait. Rien pendant l'écoute d'un `.sds`.
- `surface_midi` : ce qui arrive d'une surface de contrôle, message par message, dès qu'il arrive.
- `horloge_midi` : l'horloge reçue, en EXT : aucune, elle bat, elle est suivie ; et son tempo. `position.tempo` est alors le sien.
- `charge` : deux fois par seconde, tant que ça joue. Le temps de calcul de la console, plus le temps passé par le moteur Atelier dans le fil du son.
- `son_ecarte` (4900, S49) : le garde-fou a joué (`noyau/LISEZMOI.md`). `tranche`, et `etage`, le premier en cause : 0, ce qui la joue ou ce qui y entre ; 1, ses effets ou son fader ; 2, le bout du général. Une fois par seconde au plus pour une tranche. C'est un défaut du moteur, jamais un geste de l'utilisateur.
- `fils_du_son` (4100, S41) : à l'ouverture d'une carte, **seulement si** des fils de piste n'ont pas pu entrer dans son groupe de travail audio (`fils`, `hors_groupe`). Ils calculent quand même ; c'est là qu'un décrochage s'expliquerait. Jamais avec `--sans-son` (pas de groupe).
- Les `niveaux` ne partent que s'il y a eu un relevé du moteur Atelier depuis le dernier envoi (S41) : sinon il y manquerait ses pistes et son général, et l'écran dirait le silence le temps d'une image. Ce que la console a mesuré entre-temps s'ajoute à l'envoi suivant.
- `spectres` (75), `sondes` (74) : demandés par `ecoute`. 64 bandes par tranche ; six étages de 128 points, celui des oscillateurs toujours vide. Plus rien ne sonne : les étages partent vides, une fois.
- `niveaux_etages` (57303), `enveloppes` (57304), `charge_bras` (57302) : demandés par `ecoute_mesures`. Les deux premiers avec les niveaux, trente fois par seconde, puis une fois au silence ; les enveloppes se redisent seulement quand elles ont bougé. Celle de la modulation est au repos tant qu'aucun fil ne s'en sert. La charge, deux fois par seconde : le temps que chaque tranche a pris, sur la durée du son ; à l'arrêt, encore deux fois. **Un bras du côté DS y vaut presque rien** : la console le calcule, et ne sait pas dire ce que chacun lui prend.
- `export_mesure` (57305) : un par fichier écrit, avant `export_fini` ; l'intensité et la vraie crête de ce qui est dans le fichier, écrêtage compris.
- `variations` (51010, S510) : la variation que joue chaque piste, celle qui l'attend, et la mesure du morceau où elle partira (celle que compte `position.mesure`), quand on l'entend. Part quand cela change ; carte fermée, dès qu'un message la change. **Un morceau où toutes jouent la première et où rien n'attend n'en dit rien** : l'app le suppose. L'export de la boucle rend celles qu'on entend (`ProjetDit::en_trames`), celui du déroulé celles des scènes.
- `cases` (51011) : la case qui attend chaque piste (0 à 3, 4 : elle se taira, 5 : ce que dit sa scène, 6 à 17 : E à P, 255 : aucune), et la mesure où elle partira, quand on l'entend. Part quand cela change : qui n'en lance pas n'en reçoit jamais. La lettre d'une case est aussi dans `variations` ; une fois partie, `jouent` dit qui joue.
- `jouent` (1900) : ce que les coupures et la scène laissent jouer, quand on l'entend. Part quand cela change, et après chaque projet ; carte fermée, dès qu'une piste ou un fût se coupe ou se rétablit (S46). Pas pendant l'écoute d'un `.sds` seul.
- `baisses` (1901) : de combien les effets de dynamique et le limiteur du général baissent le son, au plus fort depuis le dernier message, au centième de dB. Un effet d'une autre famille : 0. Une Porte fermée ou une Pompe à fond : 90 au plus.
- `largeur` (6310, S63) : ce que les deux voies de la sortie ont de commun, au centième, de −1 à 1 (`../mixage/LISEZMOI.md`). Rien ne part tant que le son est mono, et le silence l'est.
- `modulations` (1902) : la phase et la valeur des quatre LFO, le suiveur, de la piste que l'app regarde. Un LFO dont aucun fil ne se sert ne tourne pas : phase −1.

Une sortie changée en jouant (un casque branché) : la lecture continue de là où elle en est, à la nouvelle fréquence. Carte fermée, rien ne lit les files du fil du son : le moteur les vide lui-même (`a_l_arret`), un réglage ne se perd jamais.

**Devant l'app** (S73) : `--faux-midi <dossier>` donne au moteur lancé des ports écrits d'avance (`../materiel/midi_essai.h`), seulement avec `--sans-son` ; l'app ne le donne jamais, ce sont ses essais (`app/essais/app/faux-ports.ts`).

**Essayer** : `essais/lien/regie.h` fait tourner le moteur entier dans l'essai, par ses messages, l'essai donnant lui-même les blocs de la carte. Tout y est répétable, et `Espion` note ce que le séquenceur fait jouer.

La carte s'ouvre au premier son demandé et se ferme après une minute de repos : ouverte, elle empêcherait le Mac de dormir.
