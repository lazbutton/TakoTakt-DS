# materiel : la sortie son (S01), les claviers et l'horloge Core MIDI (S40)

- `anneau.h` : l'anneau entre le fil qui calcule et le rappel de la carte, en 64 bits, sans verrou.
- `rappel.*` : tout ce que fait le fil du son. Il vide l'anneau dans la carte, compte les décrochages, éteint le son en 2 ms quand l'anneau manque ou qu'on le coupe. `[[clang::nonblocking]]`, vérifié par RealtimeSanitizer.
- `sortie.*` : ce qu'est une sortie. Deux existent :
  - `sortie_coreaudio.*` : la carte, par `AudioDevice`, sans AudioUnit ni conversion de macOS. La fréquence de la carte ne change que si on la demande. Ses entrées, si elle en a, sont écartées avant de démarrer : sinon macOS demanderait le micro. Si elle est débranchée, change de fréquence, ou si le système en choisit une autre, `changement()` dit de la rouvrir.
  - `sortie_muette.*` : `--sans-son`. Un fil appelle le rappel à la cadence d'une carte ; rien ne s'ouvre, et la liste des cartes n'est même pas lue.

Aucun essai n'ouvre la carte : ses tampons se fabriquent (`remplir_tampons`, `essais/materiel/rappel.cpp`).
