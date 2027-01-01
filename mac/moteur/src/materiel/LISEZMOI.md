# materiel : la sortie son (S01, S401 pour l'iPhone), les claviers et l'horloge Core MIDI (S40)

- `anneau.h` : l'anneau entre le fil qui calcule et le rappel de la carte, en 64 bits, sans verrou.
- `rappel.*` : tout ce que fait le fil du son. Il dit d'abord à son `Apport` combien de trames la carte demande, et à quelle heure (`demande`). Il prend dans l'anneau le son de la console DS (éteint en 2 ms quand l'anneau manque), le fait passer par son `Apport` (le moteur Atelier, qui y mêle ses pistes : `lien/moteur.cpp`), compte les décrochages, et éteint le tout en 2 ms quand on le coupe. `[[clang::nonblocking]]`, vérifié par RealtimeSanitizer.
  - `a_zero` : tout se calcule, et ce qui part à la carte est mis à zéro au dernier moment (`ATELIER_A_ZERO`, pour les essais dans le simulateur d'un iPhone, qui joue sur les haut-parleurs du Mac).
- `chrono.h` : le temps que prend chaque appel de la carte, en part de sa durée (S404). Le rappel ne regarde l'heure que si le banc d'un téléphone le lui demande.
- `session.h` : la session audio d'un iPhone est au programme, pas à une sortie ; qui la rend aux autres apps, et quand (`SessionPartagee`, essayée sur le Mac). Sans elle, une sortie fermée coupait le son de celle qui s'ouvrait après elle.
- `tampons.*` : ce que le fil du son fait des tampons d'une carte, sur un Mac comme sur un iPhone ; et `SuiteDesAppels`, qui lit un tour manqué à l'heure des appels.
- `sortie.*` : ce qu'est une sortie. Trois existent :
  - `sortie_coreaudio.*` : la carte, par `AudioDevice`, sans AudioUnit ni conversion de macOS. La fréquence de la carte ne change que si on la demande. Ses entrées, si elle en a, sont écartées avant de démarrer : sinon macOS demanderait le micro. Si elle est débranchée, change de fréquence, ou si le système en choisit une autre, `changement()` dit de la rouvrir. `groupe()` donne son groupe de travail audio (`os_workgroup`), où entrent les fils de piste.
  - `sortie_ios.*` : celle d'un iPhone ou d'un iPad (plus bas).
  - `sortie_muette.*` : `--sans-son`. Un fil appelle le rappel à la cadence d'une carte, à la priorité du sien ; rien ne s'ouvre, et la liste des cartes n'est même pas lue.

- `entree.*` : ce qu'est une entrée, et `Arrivee`, ce que le fil du son de la sortie en lit en direct (plus bas, « L'entrée »). Trois existent :
  - `entree_coreaudio.*` : un second rappel sur une carte du Mac, celle qui joue ou une autre. Il ne fait qu'écouter.
  - `entree_poussee.*` : le micro d'un iPhone, que la coque apporte par `atelier_entree`.
  - `entree_essai.*` : `--sans-son`. Un câble (`cable.h`) ramène ce que joue la sortie muette, avec un retard connu.
- `carte_coreaudio.h` : lire et régler une carte du Mac, ce que la sortie et l'entrée font pareil.
- `ruban.*`, `carnet.h`, `horloge.*` : ce qui est entré depuis 67 secondes ; un carnet entre un fil du son et un autre ; la droite qui passe entre les points d'une horloge.

- `midi.*` : ce qu'est le MIDI du Mac, vu du moteur (`Midi`, et la `Reception` qu'il appelle), et la lecture de ce que Core MIDI donne (`lire_mots`). Deux existent :
  - `midi_coremidi.*` : les ports du Mac. Un client, un port pour écouter, un pour envoyer : rien que les autres apps voient, aucune permission demandée. Rien ne s'ouvre avant que l'app le demande (`midi_lire`). Les messages arrivent dans un fil à Core MIDI, chacun avec son heure.
  - `midi_essai.*` : de faux ports pour l'app entière à l'essai (`--faux-midi <dossier>`, refusé sans `--sans-son` : une app publiée ne peut pas les allumer). L'essai écrit ce qui est branché et ce que joue chaque appareil ; le moteur note ce qui en part, avec sa trame et l'heure. Le format : l'en-tête.
  - aucun : `--sans-son` seul, donc tous les autres essais.
- Les octets d'un message : `decouper` lit des messages mis bout à bout, `mots_de` les met en mots, `Exclusif` rassemble un exclusif reçu par morceaux, `en_listes` (dans `midi_coremidi.h`) range un envoi dans des listes de Core MIDI. Tout cela s'essaie sans ouvrir de port.
- `ancre.h` : l'heure du Mac en trames de la carte, et l'inverse. Chaque bloc donne un point ; une boucle lente passe entre eux. Un réveil qui tremble de 0,1 ms, et parfois de 3, sur une carte à 80 millionièmes de sa fréquence : 4 trames d'étendue, au lieu de 141.

## L'entrée

**Deux horloges.** L'entrée et la sortie ne comptent pas ensemble, même quand elles annoncent la même fréquence : vingt à cent cinquante millionièmes d'écart, deux millisecondes en quinze secondes. L'heure de Mach est ce qu'elles ont en commun. Chaque tampon qui entre porte celle de sa première trame, chaque bloc qui sort aussi (`Rappel::sortira` : ce que dit la carte ; à défaut, celle de l'appel, plus tout le retard). `horloge.h` en tire la cadence de chacune, par une médiane : un saut ou un réveil en retard ne la tirent pas à eux.

**Une prise** (`lien/prise.h`) n'est qu'un début et une fin sur le ruban, trouvés après coup. Le fil de l'entrée écrit sur le ruban et ne sait rien d'elle : ni verrou, ni mémoire, ni compte à tenir. Un fil des ordres retenu cinq secondes n'y perd rien.

**En direct** (`Arrivee::lire`) : le ruban, lu à une distance fixe de l'heure. Assez loin pour que le tampon attendu soit arrivé à coup sûr : le bloc de la sortie et un tour, le tampon de l'entrée et le temps qu'il met, une milliseconde. `retard()` y ajoute les deux cartes, `retard_d_entree()` celle de l'entrée seulement : ce dont une note doit partir en avance pour qu'une machine réponde à sa place. La lecture avance au rapport des deux horloges et se recale d'un dixième de centième de ton au plus. Ce qui manque s'éteint en deux millisecondes, et le recul s'allonge d'une.

**La permission.** macOS donne le micro à l'app, pas au moteur : il écoute sous son nom. Refusé, il ne le dit pas, et la carte ne rend que du silence ; l'app regarde donc sa permission d'abord (`app/src/principal/micro.ts`). `lister()` n'en demande aucune.

**Sur un iPhone**, l'entrée n'est jamais celle de l'unité qui joue : sur un vrai appareil, un moteur de son qui l'a ouverte ne repart plus une fois revenu à « jouer » seul, et l'app reste muette ; le simulateur ne le montre pas. La coque ouvre donc le micro avec un moteur à elle (`iphone/Atelier/Micro.swift`), fait à l'ouverture, jeté à la fermeture. La session, elle, est à la sortie (`Sortie::avec_le_micro`) : « jouer et enregistrer » tant qu'il est ouvert, et la sortie se rouvre à chaque changement.

Ce qui s'essaie sans rien ouvrir : `essais/materiel/entree.cpp` (les pièces), `essais/lien/entree.cpp` (le moteur entier, deux cartes qui s'écartent, un câble entre elles). Pas vérifié : ce que disent de leurs retards les cartes de chacun, un casque Bluetooth, un vrai iPhone.

## Sur un iPhone ou un iPad (S401)

`sortie_ios.mm` : une unité RemoteIO en lecture seule, sous une session audio « playback » (« play and record » tant que le micro est ouvert, plus haut). Aucune permission pour elle : l'entrée de l'unité reste toujours fermée.

- **La fréquence et le bloc** sont ceux que l'appareil donne. On lui demande 48 kHz et 256 trames (5 ms ; `sortie` peut demander autre chose), il en fait ce qu'il veut : le simulateur rend 512. L'écran verrouillé, iOS peut demander jusqu'à 4 096 trames d'un coup : l'unité les accepte, et la sortie se rouvre une fois pour que la console DS prenne l'avance qu'il faut.
- **Un appel, Siri** (S452) : le son s'éteint en 2 ms, si iOS laisse encore passer un appel de la carte (sinon il a déjà coupé). La sortie est alors `suspendue()`, et ne se reprend jamais d'elle-même, quoi que conseille iOS à la fin de l'appel. À sa ronde suivante, le moteur arrête la lecture, ferme la sortie et le dit (`Moteur::interrompre`) ; un geste (lire, une note) la rouvre. Essayé sur le Mac, avec une sortie que l'essai prend : `essais/materiel/suspendue.cpp`.
- **Un casque, à fil ou Bluetooth** : le système choisit la sortie, pas l'app ; `sorties` ne dit que celle-là. Si la fréquence, le bloc ou le retard ont changé, `changement()` dit de rouvrir, et la musique continue. Un casque retiré ne met pas en pause : le son passe au haut-parleur.
- **Le service audio d'iOS qui redémarre** : de même.
- **L'app derrière** : elle joue encore, si l'`Info.plist` de l'app a `UIBackgroundModes` avec `audio`. Elle le dit au moteur (`atelier_veille`, `ATELIER_DERRIERE`), qui s'endort de lui-même au premier silence : sinon la sortie resterait ouverte une minute.
- **Fermée**, elle rend le son aux autres apps une demi-seconde plus tard, sauf si elle s'est rouverte.
- **Les décrochages** : iOS n'en prévient pas. Un trou dans l'heure des appels en est un, et l'anneau de la console vide aussi, comme sur le Mac.
- **Les fils de piste** entrent dans le groupe de travail de l'unité (`kAudioOutputUnitProperty_OSWorkgroup`). S'ils n'y entrent pas, `fils_du_son` le dit.
- **Le MIDI** : `midi_coremidi.*` se compile et se lie tel quel. Un clavier en USB y est comme sur le Mac ; un clavier Bluetooth doit d'abord être appairé par l'app (`CABTMIDICentralViewController`, à elle), et une session réseau, allumée par elle. Rien ne s'ouvre avant `midi_lire`. Pas essayé dans un iOS.

Elle s'essaie dans un simulateur, sans un son : `essais/embarque/LISEZMOI.md`. **Ce que le simulateur ne dit pas** : le vrai retard et le vrai bloc (il a ceux du Mac), le Bluetooth, un vrai appel, l'écran verrouillé, la charge de la puce.

**Voir un vrai appareil** : `atelier-moteur --midi`, à lancer à la main (`outils/LISEZMOI.md`).

Aucun essai n'ouvre un port : ils y mettent `MidiALaMain` (`essais/lien/regie.h`), des messages écrits d'avance. Aucun essai n'ouvre la carte du Mac : ses tampons se fabriquent (`remplir_tampons`, `essais/materiel/rappel.cpp`).
