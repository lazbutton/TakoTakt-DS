# materiel : la sortie son (S01), les claviers et l'horloge Core MIDI (S40)

- `anneau.h` : l'anneau entre le fil qui calcule et le rappel de la carte, en 64 bits, sans verrou.
- `rappel.*` : tout ce que fait le fil du son. Il dit d'abord à son `Apport` combien de trames la carte demande, et à quelle heure (`demande`). Il prend dans l'anneau le son de la console DS (éteint en 2 ms quand l'anneau manque), le fait passer par son `Apport` (le moteur Atelier, qui y mêle ses pistes : `lien/moteur.cpp`), compte les décrochages, et éteint le tout en 2 ms quand on le coupe. `[[clang::nonblocking]]`, vérifié par RealtimeSanitizer.
- `sortie.*` : ce qu'est une sortie. Deux existent :
  - `sortie_coreaudio.*` : la carte, par `AudioDevice`, sans AudioUnit ni conversion de macOS. La fréquence de la carte ne change que si on la demande. Ses entrées, si elle en a, sont écartées avant de démarrer : sinon macOS demanderait le micro. Si elle est débranchée, change de fréquence, ou si le système en choisit une autre, `changement()` dit de la rouvrir. `groupe()` donne son groupe de travail audio (`os_workgroup`), où entrent les fils de piste.
  - `sortie_muette.*` : `--sans-son`. Un fil appelle le rappel à la cadence d'une carte ; rien ne s'ouvre, et la liste des cartes n'est même pas lue.

- `midi.*` : ce qu'est le MIDI du Mac, vu du moteur (`Midi`, et la `Reception` qu'il appelle), et la lecture de ce que Core MIDI donne (`lire_mots`). Deux existent :
  - `midi_coremidi.*` : les ports du Mac. Un client, un port pour écouter, un pour envoyer : rien que les autres apps voient, aucune permission demandée. Rien ne s'ouvre avant que l'app le demande (`midi_lire`). Les messages arrivent dans un fil à Core MIDI, chacun avec son heure.
  - `midi_essai.*` : de faux ports pour l'app entière à l'essai (`--faux-midi <dossier>`, refusé sans `--sans-son` : une app publiée ne peut pas les allumer). L'essai écrit ce qui est branché et ce que joue chaque appareil ; le moteur note ce qui en part, avec sa trame et l'heure. Le format : l'en-tête.
  - aucun : `--sans-son` seul, donc tous les autres essais.
- Les octets d'un message : `decouper` lit des messages mis bout à bout, `mots_de` les met en mots, `Exclusif` rassemble un exclusif reçu par morceaux, `en_listes` (dans `midi_coremidi.h`) range un envoi dans des listes de Core MIDI. Tout cela s'essaie sans ouvrir de port.
- `ancre.h` : l'heure du Mac en trames de la carte, et l'inverse. Chaque bloc donne un point ; une boucle lente passe entre eux. Un réveil qui tremble de 0,1 ms, et parfois de 3, sur une carte à 80 millionièmes de sa fréquence : 4 trames d'étendue, au lieu de 141.

**Voir un vrai appareil** : `atelier-moteur --midi`, à lancer à la main (`outils/LISEZMOI.md`).

Aucun essai n'ouvre un port : ils y mettent `MidiALaMain` (`essais/lien/regie.h`), des messages écrits d'avance. Aucun essai n'ouvre la carte : ses tampons se fabriquent (`remplir_tampons`, `essais/materiel/rappel.cpp`).
