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

- `midi.*` : ce qu'est le MIDI du Mac, vu du moteur (`Midi`, et la `Reception` qu'il appelle), et la lecture de ce que Core MIDI donne (`lire_mots`). Deux existent :
  - `midi_coremidi.*` : les ports du Mac. Un client, un port pour écouter, un pour envoyer : rien que les autres apps voient, aucune permission demandée. Rien ne s'ouvre avant que l'app le demande (`midi_lire`). Les messages arrivent dans un fil à Core MIDI, chacun avec son heure.
  - `midi_essai.*` : de faux ports pour l'app entière à l'essai (`--faux-midi <dossier>`, refusé sans `--sans-son` : une app publiée ne peut pas les allumer). L'essai écrit ce qui est branché et ce que joue chaque appareil ; le moteur note ce qui en part, avec sa trame et l'heure. Le format : l'en-tête.
  - aucun : `--sans-son` seul, donc tous les autres essais.
- Les octets d'un message : `decouper` lit des messages mis bout à bout, `mots_de` les met en mots, `Exclusif` rassemble un exclusif reçu par morceaux, `en_listes` (dans `midi_coremidi.h`) range un envoi dans des listes de Core MIDI. Tout cela s'essaie sans ouvrir de port.
- `ancre.h` : l'heure du Mac en trames de la carte, et l'inverse. Chaque bloc donne un point ; une boucle lente passe entre eux. Un réveil qui tremble de 0,1 ms, et parfois de 3, sur une carte à 80 millionièmes de sa fréquence : 4 trames d'étendue, au lieu de 141.

## Sur un iPhone ou un iPad (S401)

`sortie_ios.mm` : une unité RemoteIO en lecture seule, sous une session audio « playback ». Aucune permission : l'entrée de l'unité reste fermée.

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
