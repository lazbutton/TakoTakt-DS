// La table des textes : voir textes.h. Le français est celui du code, l'anglais celui de l'écran.
#include <stdint.h>
#include <stdio.h>
#include <string.h>

#include "textes.h"

// Les libellés, les valeurs, les noms des sons d'usine. TRIÉE (l'ordre des octets, celui de strcmp) : l'essai le vérifie.
// « Bas|filtre » : le mot « Bas » quand on le demande pour « filtre ».
static const struct { const char *fr, *en; } MOTS[] =
{
    { " · par la box", " · VIA BOX" }, { "+1 oct.", "+1 OCT" }, { "+Basse", "+BASS" }, { "-1 oct.", "-1 OCT" }, { "1 mes.", "1 BAR" },
    { "1 mes.|départ", "BAR" }, { "2 mes.", "2 BARS" }, { "2 oct.", "2 OCT" }, { "2e sample", "SAMPLE 2" }, { "3 fûts", "KIT" },
    { "4 mes.", "4 BARS" }, { "505", "505" }, { "5te bas", "LOW 5" }, { "5te bas|pas", "LO5" }, { "606", "606" }, { "707", "707" },
    { "78", "78" }, { "7e", "7TH" },
    { "8 bits", "8 BIT" }, { "808", "808" },
    { "808 brève", "808 SHORT" }, { "808 ouvert", "808 OPEN" }, { "808 sale", "808 DIRT" }, { "808 tenue", "808 LONG" }, { "909", "909" },
    { "909 ouvert", "909 OPEN" }, { "ADRESSE DU CHEF", "LEADER" }, { "Accord", "CHORD" }, { "Accord dub", "DUB CHORD" }, { "Accords", "CHORDS" },
    { "Accords|mixage", "CHORD" }, { "Accords|onglet", "CHORD" }, { "Accord|fût", "TUNE" }, { "Accordéon", "ACCORDION" }, { "Acidcore", "ACIDCORE" },
    { "Acide", "ACID" }, { "Acide carré", "ACID SQUARE" }, { "Acide lent", "SLOW ACID" }, { "Acide sale", "ACID DIRT" }, { "Acoustique", "ACOUSTIC" },
    { "Adresse", "IP" }, { "Agogo", "AGOGO" }, { "Ambre", "AMBER" }, { "Anneau", "RING" }, { "Annuler", "CANCEL" }, { "Appelle", "CALLING" },
    { "Arpège", "ARP" }, { "Arrêt", "STOP" }, { "Arrêter", "STOP" }, { "Attaque", "ATTACK" }, { "Attend", "WAITING" },
    { "Attend l'Atelier…", "WAITING FOR THE MAC" },
    { "Au pied", "FOOT CHICK" }, { "Au tempo", "IN TIME" }, { "Aube", "DAWN" }, { "Aucun", "NONE" }, { "Aucun chef", "NO LEADER YET" },
    { "Aucun message MIDI", "NO MIDI YET" },
    { "Aucun projet enregistré", "NO SONG SAVED" }, { "Aucun réseau", "NO NETWORK" }, { "Aucun son", "NO SOUND" }, { "Aucun trouvé", "NONE FOUND" },
    { "Aucune", "NONE" },
#ifndef ARM9
    { "Aucune version publiée", "NOTHING PUBLISHED" }, { "Aurore", "AURORA" }, { "Auto", "AUTO" },
#endif
    { "Autre", "OTHER" }, { "Baguette", "STICK" }, { "Baguettes", "STICKS" }, { "Balai", "BRUSH" }, { "Balayage", "SWEEP" }, { "Bande", "TAPE" },
    { "Bande|filtre", "BP" }, { "Bas", "DOWN" }, { "Bas 24", "LP 24" }, { "Base", "BASIC" }, { "Basse", "BASS" }, { "Basse FM", "FM BASS" },
    { "Basse acide", "ACID" }, { "Basse boom", "BOOM BASS" }, { "Basse console", "CHIP BASS" }, { "Basse dub", "DUB BASS" },
    { "Basse house", "HOUSE BASS" }, { "Basse psy", "PSY BASS" }, { "Basse ronde", "ROUND BASS" }, { "Basse sync", "SYNC BASS" },
    { "Basse tek", "TEK BASS" }, { "Basse tenue", "LONG BASS" }, { "Basse tribe", "TRIBE BASS" }, { "Bastringue", "HONKY TONK" },
    { "Bas|filtre", "LP" }, { "Batterie", "DRUMS" }, { "Berlin", "BERLIN" }, { "Bloc grave", "LOW BLOCK" }, { "Bol", "BOWL" }, { "Bongo", "BONGO" },
    { "Boucle", "LOOP" }, { "Boule", "BALL" }, { "Boum", "BOOM" }, { "Bourdon", "DRONE" }, { "Boîte", "MACHINE" }, { "Boîte mus.", "MUSIC BOX" },
    { "Break", "BREAK" },
    { "Briquet", "LIGHTER" }, { "Broyé", "CRUSHED" },
    { "Bruit", "NOISE" }, { "Bruitage", "FX" }, { "Brume", "MIST" }, { "Bulle", "BUBBLE" }, { "Bégaie", "STUTTER" },
    { "Bégaiement", "STUTTER" }, { "CASQUE, SONS ET PROCESSEUR", "MACHINE" }, { "CETTE DS", "THIS DS" }, { "CHEF", "LEADER" },
    { "CHEFS TROUVÉS", "LEADERS" }, { "CHEF|état", "LEAD" }, { "COMMENT", "HOW" }, { "COULEUR D'ACCENT", "ACCENT" }, { "Cabasa", "CABASA" },
    { "Caisse", "SNARE" },
    { "Calé", "LOCK" }, { "Canal", "CHANNEL" }, { "Caoutchouc", "RUBBER" }, { "Carré", "SQUARE" }, { "Carré 2", "SQR -2" },
    { "Carré doux", "SOFT SQUARE" }, { "Carte", "CARD" }, { "Carton", "BOX" }, { "Casque", "PHONES" }, { "Cassette", "TAPE" },
    { "Cathédrale", "CATHEDRAL" }, { "Centre", "C" }, { "Cercle", "CROSSTICK" }, { "Chaleur", "ANALOG" }, { "Chance", "CHANCE" },
    { "Charley", "HAT" }, { "Chef", "LEADER" }, { "Chef perdu", "LEADER LOST" }, { "Cherche", "LOOKING FOR" },
    { "Cherche l'Atelier…", "LOOKING FOR THE MAC" }, { "Chercher", "SEARCH" }, { "Chinoise", "CHINA" }, { "Chœur", "CHOIR" },
    { "Chœur ah", "CHOIR AH" }, { "Chœur oh", "CHOIR OH" }, { "Ciseaux", "SCISSORS" }, { "Claire", "BRIGHT" }, { "Clap", "CLAP" },
    { "Clap 808", "CLAP 808" }, { "Clap 909", "CLAP 909" },
    { "Clap caisse", "CLAP SNARE" }, { "Clap sale", "DIRTY CLAP" }, { "Clap sec", "DRY CLAP" }, { "Claque", "BURST" },
    { "Clarinette", "CLARINET" }, { "Clave", "CLAVE" },
    { "Clavecin", "HARPSICHORD" }, { "Claves", "CLAVES" }, { "Clavier", "KEYS" }, { "Clavinet", "CLAV" }, { "Cloche", "BELL" },
    { "Cloche FM", "FM BELL" },
    { "Cloche vache", "COWBELL" }, { "Club", "CLUB" }, { "Clé", "KEY" }, { "Clé connue", "KEY KNOWN" }, { "Complet", "FULL" }, { "Conga", "CONGA" },
    { "Connecter au Mac", "CONNECT" }, { "Connecté", "JOINED" }, { "Connexion…", "JOINING" }, { "Console", "CONSOLE" },
    { "Contrebasse", "DOUBLE BASS" }, { "Copie…", "COPY" },
    { "Corde", "PLUCK" }, { "Cordes", "STRINGS" }, { "Cordes disco", "DISCO STR" }, { "Cordes graves", "DARK STR" }, { "Cordes vives", "BRIGHT STR" },
    { "Couper", "MUTE" }, { "Couplet", "VERSE" }, { "Coupure", "CUTOFF" }, { "Coupé", "MUTED" }, { "Coupée", "MUTED" }, { "Courbe", "CURVE" },
    { "Crash 909", "909 CRASH" }, { "Crash sec", "SHORT CRASH" }, { "Creux", "NOTCH" }, { "Cristal", "CRYSTAL" }, { "Crunch", "CRUNCH" },
    { "Cuivres", "BRASS" }, { "Cuivres secs", "BRASS STAB" }, { "Cycle", "CYCLE" }, { "Cymb. envers", "REV CYMBAL" }, { "Cymbale", "CYMBAL" },
    { "Cymbales", "CYMBALS" }, { "Célesta", "CELESTA" }, { "D'un trait", "STRAIGHT" }, { "DMX", "DMX" }, { "Date", "DATE" },
    { "De l'Atelier", "FROM THE MAC" }, { "Deep", "DEEP" }, { "Demi-t.", "SEMI" }, { "Densité", "DENSITY" }, { "Derrière", "BEHIND" },
    { "Descente", "FALL" }, { "Disco", "DISCO" }, { "Dispersion", "SCATTER" }, { "DnB", "DNB" }, { "Doigts", "FINGERS" }, { "Dorien", "DORIAN" },
    { "Dorien|court", "DOR" }, { "Double", "DOUBLE" }, { "Douce", "SOFT" }, { "Drop 2", "DROP 2" }, { "Du Mac", "IMPORT" }, { "Dub", "DUB" },
    { "Dub techno", "DUB TEK" }, { "Dupliquer", "DUPLICATE" }, { "Dur", "HARD" }, { "Dure", "HARD" }, { "Durée", "LENGTH" }, { "Début", "START" },
    { "Déclin", "DECAY" }, { "Décrochages", "DROPOUTS" }, { "Démo", "DEMO" }, { "Départ", "START" }, { "Départ|voix", "PHASE" },
    { "Dérive", "DRIFT" }, { "Désacc.", "DETUNE" }, { "Désaccord", "DETUNE" }, { "Détroit", "DETROIT" }, { "Dôme", "DOME" },
    { "EN COURS", "CURRENT" }, { "ENVOI|MIDI", "OUT" }, { "EXT", "EXT" }, { "Effacer", "ERASE" }, { "Effet", "AMOUNT" },
    { "En retard", "LATE" },
    { "En veille", "RESTING" }, { "En veille|MIDI", "RESTING · NO MIDI" }, { "Enregistrer", "SAVE" }, { "Ensemble", "GROUP" },
    { "Ensemble|MIDI", "USED BY THE GROUP" }, { "Ensemble|réseau", "USED BY THE GROUP" }, { "Entre", "COMES IN" }, { "Env", "ENV" },
    { "Env. cycle", "ENV CYCLE" }, { "Env. place", "ENV PLACE" }, { "Envers", "REVERSE" }, { "Envoi", "SEND" }, { "Envoyer", "SEND" },
    { "Envoyer le projet", "SEND SONG" },
    { "Essaim", "SWARM" }, { "Externe", "EXT" }, { "FM", "FM" }, { "Fais-en un dans le Lab", "MAKE ONE IN THE LAB" }, { "Fantôme", "GHOST" },
    { "Favori", "FAVOURITE" }, { "Fermer la session", "CLOSE SESSION" }, { "Fermé", "CLOSED" }, { "Fermée par le Mac", "CLOSED BY THE MAC" },
    { "Fermé|réseau", "LOCKED" }, { "Feutre", "FELT" }, { "Filtre", "FILTER" }, { "Filtre|type", "TYPE" }, { "Fin", "OUTRO" },
    { "Fin|départ", "END" }, { "Flûte", "FLUTE" }, { "Flûte de pan", "PAN FLUTE" }, { "Fond.", "ROOT" }, { "Fondam.", "ROOT" }, { "Forme", "SHAPE" },
    { "Fouet", "WHIP" }, { "Frappes", "ROLLS" }, { "Free", "FREE" }, { "Frenchcore", "FRENCHCORE" }, { "Fretless", "FRETLESS" }, { "Froid", "COLD" },
    { "Funk", "FUNK" }, { "Gabber", "GABBER" }, { "Gamelan", "GAMELAN" }, { "Gamme", "SCALE" },
    { "Garder", "KEEP" }, { "Garder dans la scène", "KEEP IN SCENE" },
    { "Garder ici", "KEEP" }, { "Gardé", "KEPT" }, { "Gated", "GATED" }, { "Gel", "FREEZE" }, { "Gestes", "HOLD" },
    { "Gifle", "SMACK" },
#ifndef ARM9
    { "GitHub ne répond pas", "NO ANSWER FROM GITHUB" },
#endif
    { "Glas", "DARK BELL" }, { "Glisse", "GLIDE" }, { "Glissé", "PORTAMENTO" }, { "Glockenspiel", "GLOCKEN" }, { "Gong", "GONG" },
    { "Goutte", "DRIP" }, { "Gr. 1", "GROUP 1" }, { "Gr. 2", "GROUP 2" }, { "Gr. 3", "GROUP 3" }, { "Grain", "CLOUD" }, { "Grains", "GRAINS" },
    { "Grave", "SUB" }, { "Grenouille", "FROG" }, { "Grognement", "GROWL" }, { "Gros shaker", "BIG SHAKER" }, { "Grosse", "FAT" },
    { "Guiro", "GUIRO" }, { "Guitare muet", "MUTED GTR" }, { "Guitare sat.", "DIST GUITAR" }, { "Général", "MAIN" }, { "H-B", "BOTH" },
    { "HORLOGE", "CLOCK" }, { "Hangar", "HANGAR" }, { "Hard", "HARD" }, { "Hardstyle", "HARDSTYLE" }, { "Harm. verre", "GLASS HARP" },
    { "Harpe", "HARP" }, { "Hasard", "RANDOM" }, { "Haut", "UP" }, { "Hauteur", "PITCH" }, { "Haut|filtre", "HP" }, { "Hexagone", "HEXA" },
    { "Hoover", "HOOVER" }, { "Horloge", "CLOCK" },
    { "Horloge reçue", "CLOCK IN" }, { "Hors", "OUT" }, { "House", "HOUSE" }, { "House ouv.", "HOUSE OPEN" }, { "Hurlant", "SCREAM" },
    { "INT", "INT" }, { "Ignorer", "IGNORE" }, { "Illisible", "CAN'T READ IT" },
    { "Illisible|titre", "BAD FILE" },
    { "Impact", "IMPACT" },
#ifndef ARM9
    { "Installation par iOS…", "IOS IS INSTALLING" },
    { "Installer", "INSTALL" },
#endif
    { "Instrument", "INSTRUMENT" }, { "Interne", "INT" }, { "Intervalle", "INTERVAL" }, { "Intro", "INTRO" }, { "Inversée", "INVERTED" },
    { "Jazz", "JAZZ" }, { "Jeu", "MODE" }, { "Jouer", "PLAY" }, { "Jouet", "TOY" }, { "Jungle", "JUNGLE" }, { "Kalimba", "KALIMBA" },
    { "Kick", "KICK" },
    { "Kit", "KIT" }, { "Koto", "KOTO" }, { "L'écho s'éteint…", "THE ECHO FADES" }, { "LFO", "LFO" }, { "LFO 1", "LFO 1" }, { "LFO 2", "LFO 2" },
    { "LFO cycle", "LFO CYCLE" }, { "LFO place", "LFO PLACE" }, { "LFO taille", "LFO SIZE" }, { "Largeur", "WIDTH" }, { "Laser", "LASER" },
    { "Lead FM", "FM LEAD" }, { "Lead carré", "SQUARE LEAD" }, { "Lead chant", "VOCAL LEAD" }, { "Lecture", "PLAY" }, { "Legato", "LEGATO" },
    { "Les 2", "BOTH" }, { "Les réseaux ouverts, ou réglés dans la console", "OPEN ONES · OR SET IN THE CONSOLE" }, { "Lever du jour", "SUNRISE" },
    { "Libre", "FREE" }, { "Lier", "LINK" }, { "Lilas", "LILAC" }, { "Limaille", "FILINGS" }, { "Linn", "LINN" }, { "Linn ouv.", "LINN OPEN" }, { "Lo-fi", "LO-FI" },
    { "Loin", "FAR" }, { "Longueur", "LENGTH" }, { "Lydien", "LYDIAN" },
    { "Lydien|court", "LYD" }, { "Lâche sur le 1", "LET GO ON THE 1" }, { "Léger", "LIGHT" }, { "MEMBRES", "PLAYERS" }, { "MIDI", "MIDI" },
    { "MIROIR|état", "MIRROR" }, { "Mac", "MAC" }, { "Mac : Configuration audio et MIDI › Réseau", "MAC · AUDIO MIDI SETUP · NETWORK" },
    { "Mains", "HANDS" }, { "Maintien", "SUSTAIN" }, { "Majeur", "MAJOR" }, { "Majeur|court", "MAJ" }, { "Maracas", "MARACAS" },
    { "Marche", "MARCH" }, { "Marimba", "MARIMBA" }, { "Max", "MAX" }, { "Mener", "LEAD" },
    { "Mental", "MENTAL" }, { "Menthe", "MINT" }, { "Mesure suivante", "NEXT BAR" }, { "Mesures", "BARS" }, { "Millénium", "MILLENIUM" },
    { "Min.harm.", "HARM MIN" }, { "Min.harm.|court", "HARM" },
    { "Mineur", "MINOR" },
    { "Mineur|court", "MIN" }, { "Minimal", "MINIMAL" }, { "Miroir", "MIRROR" }, { "Miroir de", "MIRROR OF" },
#ifndef ARM9
    { "Mises à jour sur GitHub", "UPDATES FROM GITHUB" },
#endif
    { "Mix", "MIX" }, { "Mix 1·2", "MIX" }, { "Mixage", "MIX" }, { "Mixolyd.", "MIXOLYD" }, { "Mixolyd.|court", "MIX" }, { "Mode", "MODE" },
    { "Modifié", "CUSTOM" }, { "Moines", "MONKS" }, { "Mono", "MONO" }, { "Montée", "RISER" }, { "Moteur", "ENGINE" }, { "Muet", "MUTE" },
    { "Muet|réseau", "SILENT" }, { "Mur", "SOUNDWALL" }, { "Mène", "LEADING" }, { "Mène|chef", "LEADS" }, { "Médiator", "PICK BASS" },
    { "Mélodie", "MELODY" }, { "Mélodie|mixage", "MELO" }, { "Métal", "METAL" }, { "Nappe", "PAD" }, { "Nappe hachée", "GATED PAD" },
    { "Nappe pompée", "PUMP PAD" }, { "Neige", "SNOW" }, { "Niveau", "LEVEL" }, { "Nom", "A-Z" }, { "Non", "OFF" }, { "Normal", "NORMAL" },
    { "Note", "NOTE" }, { "Nouveau", "NEW" }, { "Nouvelle copie", "NEW COPY" }, { "Nuage", "CLOUD" }, { "Nuages tout faits", "READY CLOUDS" },
    { "Nuances", "TOUCH" }, { "Nuit", "NIGHT" }, { "Numérique", "DIGITAL" }, { "Nylon", "NYLON" }, { "Octave", "OCTAVE" }, { "Octave|basse", "OCT" },
    { "Océan", "OCEAN" }, { "Oiseau", "BIRD" }, { "Orchestre", "ORCH HIT" }, { "Orgue", "ORGAN" }, { "Orgue house", "ORGAN STAB" },
    { "Orgue rock", "ROCK ORGAN" }, { "Osc", "OSC" }, { "Osc 1", "OSC 1" }, { "Osc 2", "OSC 2" }, { "Oui", "ON" }, { "Ouvert", "OPEN" },
    { "Ouvrir", "OPEN" },
    { "PAS", "STEP" }, { "PISTE", "TRACK" }, { "Pad FM", "FM PAD" }, { "Pad PWM", "PWM PAD" }, { "Pad chaud", "WARM PAD" },
    { "Pad large", "WIDE PAD" }, { "Pad octave", "OCTAVE PAD" }, { "Pad pulsé", "PULSE PAD" }, { "Pano", "PAN" }, { "Par la box", "VIA THE BOX" },
    { "Par note", "EACH" }, { "Par piste", "TRACK" }, { "Parole", "TALK" }, { "Part en fondu", "STARTS WITH A FADE" },
    { "Part libre", "STARTS FREE" }, { "Part à la note", "STARTS ON NOTE" }, { "Partager", "SHARE" }, { "Pas", "STEPS" },
    { "Pas d'horloge", "NO CLOCK" },
    { "Pas de Mac", "NO MAC" }, { "Pas de Wi-Fi", "NO WI-FI" }, { "Pas de carte", "NO CARD" }, { "Pas de session", "NO SESSION" },
    { "Pas en mode DSi", "NOT IN DSI MODE" }, { "Pas reçu", "NOT RECEIVED" }, { "Peak", "PEAK" }, { "Percu.", "PERC" }, { "Percus.", "PERC" },
    { "Perdu", "LOST" },
    { "Personne encore", "NOBODY YET" }, { "Phrygien", "PHRYGIAN" }, { "Phrygien|court", "PHR" }, { "Piano DX", "DX PIANO" },
    { "Piano FM", "FM PIANO" }, { "Piano doux", "SOFT EP" }, { "Piano house", "HOUSE PIANO" }, { "Piano jouet", "TOY PIANO" },
    { "Piano élec.", "E. PIANO" }, { "Piccolo", "PICCOLO" }, { "Piep", "PIEP" }, { "Piste", "TRACK" }, { "Pistes", "TRACKS" },
    { "Pistolet", "BLASTER" }, { "Pizzicato", "PIZZICATO" }, { "Place", "PLACE" }, { "Pli", "FOLD" }, { "Plongeon", "DIVE" }, { "Pluck", "PLUCK" },
    { "Pluck bulle", "BUBBLE PLK" }, { "Pluck sombre", "DARK PLUCK" }, { "Pluck trance", "TRANCE PLK" }, { "Pluck verre", "GLASS PLK" },
    { "Pluie", "RAIN" }, { "Plus", "MORE" }, { "Pointe", "NEEDLE" }, { "Poly", "POLY" }, { "Pompe", "PUMP" }, { "Pont", "BRIDGE" },
    { "Port", "PORT" },
    { "Poussière", "DUST" }, { "Processeur", "CPU" }, { "Projet", "SONG" }, { "Préparation…", "GETTING READY" }, { "Psy", "PSY" },
    { "Public", "AUDIENCE" }, { "Pédale", "PEDAL" }, { "Qualité", "TYPE" }, { "Quarte", "4TH" },
    { "Quinte", "5TH" }, { "Quitter", "LEAVE" }, { "Quitter l'ensemble", "LEAVE" }, { "Quoi", "WHAT" }, { "RENDRE EN WAV", "RENDER TO WAV" },
    { "REPRENDRE DANS LE LAB", "TAKE TO THE LAB" }, { "REÇU|MIDI", "IN" }, { "Radio", "RADIO" }, { "Radio refusée", "THE RADIO SAYS NO" },
    { "Raggatek", "RAGGA" }, { "Rampe", "RAMP" },
    { "Rave", "RAVE STAB" },
#ifndef ARM9
    { "Recherche sur GitHub…", "LOOKING ON GITHUB" },
#endif
    { "Recherche…", "SEARCHING" }, { "Reese", "REESE" }, { "Reese large", "WIDE REESE" }, { "Refaire", "AGAIN" }, { "Refrain", "CHORUS" },
    { "Refusée", "REFUSED" }, { "Rejoindre", "JOIN" }, { "Rejoint", "JOINED" }, { "Relâche", "RELEASE" }, { "Rembobinage", "REWIND" },
    { "Remets-la", "PUT IT BACK" }, { "Rendre", "RENDER" }, { "Rendus|section", "WAV" },
    { "Renommer", "RENAME" },
    { "Renvers.", "INVERT" }, { "Reprendre", "TAKE" }, { "Reprise", "CONTINUE" }, { "Ressort", "SPRING" }, { "Retour", "RETURN" },
    { "Retour au Wi-Fi", "BACK TO THE WI-FI" },
    { "Retour sur le 1", "BACK ON THE 1" }, { "Retour|page", "BACK" }, { "Revenir à la scène", "REVERT SCENE" }, { "Reçoit", "RECEIVING" },
    { "Reçoit le morceau", "GETTING THE SONG" }, { "Reçu", "RECEIVED" }, { "Ride", "RIDE" }, { "Rien|LFO", "NOTHING" }, { "Rim", "RIM" },
    { "Rimshot", "RIMSHOT" }, { "Robot", "ROBOT" }, { "Rock", "ROCK" }, { "Rond", "ROUND" }, { "Rose", "ROSE" }, { "Roulement", "ROLL" },
    { "Rumble", "RUMBLE" }, { "Réglages", "SETUP" },
    { "Réglages Wi-Fi de la console", "CONSOLE SETTINGS" }, { "Réglages seuls", "SETTINGS ONLY" }, { "Réseaux", "NETWORKS" }, { "Réso", "RESO" },
    { "SELECT tenu : quitter", "HOLD SELECT TO LEAVE" }, { "SESSION DU MAC", "MAC SESSION" }, { "SOLO", "SOLO" }, { "SP-12", "SP12" },
    { "SUIT|état", "FOLLOW" },
    { "SYNTHÉ · ACCORDS · SÉQUENCEUR", "SYNTH · CHORDS · SEQUENCER" }, { "Sa part", "BLEND" }, { "Salon", "PARLOR" }, { "Sample", "SAMPLE" },
    { "Sans réponse", "NO ANSWER" }, { "Sans titre", "UNTITLED" }, { "Satur.", "DRIVE" }, { "Scie", "SAW" }, { "Scène", "SCENE" },
    { "Scènes", "SCENES" }, { "Se cale", "SETTLING" }, { "Se connecte au Wi-Fi…", "CONNECTING TO WI-FI" }, { "Sec", "DRY" }, { "Sens", "ORDER" },
    { "Serré", "CLOSE" }, { "Serré|fût", "TIGHT" }, { "Ses accords", "OWN CHORDS" }, { "Session arrêtée", "SESSION STOPPED" }, { "Session du Mac ouverte", "CONNECTED" },
    { "Session en veille", "SESSION RESTING" }, { "Session ouverte", "SESSION OPEN" }, { "Seule", "ALONE" }, { "Shaker", "SHAKER" },
    { "Sifflet", "WHISTLE" }, { "Sinus", "SINE" }, { "Sinus 2", "SINE -2" }, { "Sirène", "SIREN" }, { "Smpl", "SMPL" }, { "Solo", "LEAD" },
    { "Solo acide", "ACID LEAD" }, { "Sombre", "DARK" }, { "Son", "SOUND" }, { "Son + clic", "CLICK" }, { "Son ici", "SOUND HERE" },
    { "Son ici|court", "SOUND" }, { "Son perso", "CUSTOM" }, { "Sons", "SOUNDS" }, { "Soprano", "SOPRANO" }, { "Sort", "GOES OUT" },
    { "Sortie", "OUTPUT" }, { "Sortie|mixage", "OUT" }, { "Souffle", "WIND" }, { "Sous-sol", "BASEMENT" }, { "Splash", "SPLASH" }, { "Stab", "STAB" },
    { "Stab crié", "SCREAM STAB" }, { "Stab doux", "SOFT STAB" }, { "Stab house", "HOUSE STAB" }, { "Stab large", "WIDE STAB" },
    { "Stab métal", "METAL STAB" }, { "Stab quinte", "FIFTH STAB" }, { "Stab tek", "TEK STAB" }, { "Stabs", "STABS" }, { "Steel drum", "STEEL DRUM" },
    { "Studio", "STUDIO" }, { "Stéréo", "STEREO" }, { "Sub", "SUB" }, { "Sub glissé", "SLIDE SUB" }, { "Suit", "FOLLOWING" }, { "Suivante", "NEXT" },
    { "Suivi", "KEY" }, { "Super scie", "SUPER SAW" }, { "Supprimer", "DELETE" }, { "Supprimer la scène", "DELETE SCENE" }, { "Swing", "SWING" },
    { "Sync", "SYNC" }, { "Sync grave", "SYNC GROWL" }, { "Sync lead", "SYNC LEAD" }, { "Synthé", "SYNTH" }, { "Séparé", "SPLIT" },
    { "TAKOTAKT LAB", "TAKOTAKT LAB" }, { "Tabla", "TABLA" }, { "Table", "TABLE" }, { "Taille", "SIZE" }, { "Tambourin", "TAMBOURINE" },
    { "Taper", "TAP" },
    { "Techno", "TECHNO" }, { "Tek", "TEK" }, { "Temple", "TEMPLE" }, { "Tempo", "TEMPO" },
    { "Tempo|LFO", "SYNC" }, { "Tenue", "HOLD" }, { "Tes pas et tes sons restent les tiens", "YOUR STEPS AND SOUNDS STAY YOURS" },
    { "Teuf", "TEUF" }, { "Texture", "TEXTURE" }, { "Thérémine", "THEREMIN" }, { "Tierce", "3RD" }, { "Timbre", "TONE" },
    { "Timbre|fût", "TONE" }, { "Tom", "TOM" },
    { "Tom aigu", "HIGH TOM" }, { "Tom grave", "LOW TOM" }, { "Tom médium", "MID TOM" }, { "Tonalité", "KEY" }, { "Tout", "ALL" },
    { "Tout le set", "THE SET" },
    { "Train", "TRAIN" }, { "Trajet", "TRIP" }, { "Trap", "TRAP" }, { "Tri.", "TRI" }, { "Triangle", "TRI" }, { "Triangle|fût", "TRIANGLE" },
    { "Tribe", "TRIBE" }, { "Tribecore", "TRIBECORE" }, { "Trop lourd", "TOO BIG" }, { "Tube", "TUBE" }, { "Tutti", "ENSEMBLE" },
    { "Type sat.", "CLIP" }, { "Type sub", "SHAPE" }, { "Tête", "HEAD" }, { "Un projet de", "A SONG FROM" }, { "Un seul", "ONE" },
    { "Un sur deux", "EVERY OTHER" }, { "Unisson", "UNISON" }, { "Usine", "FACTORY" }, { "Vagues", "WAVES" }, { "Valider", "DONE" },
    { "Velours", "VELVET" }, { "Vent", "WIND" }, { "Verre", "GLASS" }, { "Verre chanté", "BLOWN GLASS" }, { "Vers l'Atelier", "TO THE MAC" },
#ifndef ARM9
    { "Version", "VERSION" },
    { "Version de travail", "WORKING VERSION" },
    { "Version publiée", "NEW VERSION" },
#endif
    { "Vibraphone", "VIBRAPHONE" }, { "Vieille bande", "TAPE PAD" }, { "Violon", "VIOLIN" }, { "Violoncelle", "CELLO" }, { "Vitesse", "RATE" },
    { "Vocodeur", "VOCODER" }, { "Voicing", "VOICING" }, { "Voix", "VOICE" },
    { "Voix parlée", "TALKBOX" }, { "Volume", "VOLUME" }, { "Volume|sous-page", "AMP" }, { "Vél. place", "VEL PLACE" }, { "Vélo.", "VEL" },
    { "Vélocité", "VEL" },
    { "West coast", "G FUNK" }, { "Wi-Fi fixe", "FIXED" }, { "Wobble", "WOBBLE" }, { "Wobble croche", "WOBBLE 8" },
    { "Wobble trio", "WOBBLE TRIP" }, { "Wurli", "WURLI" }, { "Xylophone", "XYLO" }, { "Zap", "ZAP" }, { "Zones", "ZONES" }, { "aucun", "NONE" },
    { "aucune", "NONE" },
    { "aucune piste", "NO TRACK" }, { "aux 4 mesures", "IN 4 BARS" }, { "caisse 1/16", "SNARE 1/16" }, { "chef", "LEADER" }, { "chefs", "LEADERS" },
    { "clair", "BRIGHT" }, { "coupe", "CUTS" }, { "cycle", "CYCLE" }, { "cycles", "CYCLES" }, { "dans", "IN" }, { "de", "FROM" },
    { "enregistré", "SAVED" }, { "essai", "TRY" }, { "essai dans", "AGAIN IN" }, { "fin du cycle", "AT THE END" }, { "joue", "PLAYS" },
    { "joueurs", "PLAYERS" }, { "kick et basse", "KICK + BASS" }, { "maj", "MAJ" }, { "mesure", "BAR" }, { "mesures", "BARS" },
    { "ouvert ici", "OPEN NOW" },
    { "pas de carte : rien ne s'enregistre", "NO CARD · NOTHING SAVES" }, { "pas encore enregistré", "NOT SAVED" },
    { "projet sur la carte", "SONG ON CARD" }, { "projets sur la carte", "SONGS ON CARD" }, { "refusés", "REFUSED" }, { "restant", "LEFT" },
    { "réseau", "NETWORK" }, { "réseaux", "NETWORKS" }, { "scène", "SCENE" }, { "scènes", "SCENES" }, { "sombre", "DARK" }, { "synchro…", "SYNC" },
    { "temps", "BEATS" }, { "trouvés", "FOUND" },
    { "un temps", "BEAT" }, { "une mesure", "BAR" }, { "voix", "VOICES" }, { "zone", "ZONE" }, { "zones", "ZONES" },
#ifndef ARM9
    { "À jour", "UP TO DATE" },
#endif
    { "À l'endroit", "FORWARD" }, { "À l'envers", "BACKWARD" }, { "À l'heure", "IN TIME" }, { "À rebours", "REVERSE" },
    { "ÉCHO EN GRAINS", "GRAIN ECHO" },
    { "ÉCHO ET SORTIE", "ECHO AND OUT" }, { "Écart", "SPREAD" }, { "Échec", "CAN'T JOIN" }, { "Écho", "ECHO" }, { "Écran", "SCREEN" },
    { "Écrasé", "CRUSHED" }, { "Égrenage", "STRUM" }, { "Électro", "ELECTRO" }, { "Épaisseur", "THICK" }, { "Éteindre", "OFF" },
    { "Éteint", "OFF" }, { "Étendue", "RANGE" },
    { "Éther", "ETHER" }, { "Étincelle", "SPARK" }, { "Étouffe", "CHOKE" },
    { "Ôter des favoris", "NO FAVOURITE" }, { "à la mesure", "AT THE BAR" },
    { "Œuf", "EGG" },
};

// Les messages, tels que le code les compose : %s et %d y prennent la place de ce qu'il y met. En anglais, %1 remet le premier tel
// quel (un nom de l'utilisateur) et ~1 le premier traduit (une piste, une scène). Le premier modèle qui convient l'emporte : le
// plus précis d'abord. Trente-cinq signes tiennent au pied de l'écran.
static const struct { const char *fr, *en; } MESSAGES[] =
{
    { "%s du chef de l'ensemble", "~1 COME FROM THE LEADER" },
    { "%s : volume %d", "~1 · VOLUME %2" },
    { "%s : écho %d", "~1 · ECHO %2" },
    { "Casque : le synthé à gauche, la batterie à droite", "PHONES · SYNTH LEFT, DRUMS RIGHT" },
    { "Casque : le son à gauche, le clic à droite", "PHONES · SOUND LEFT, CLICK RIGHT" },
    { "Casque : stéréo", "PHONES · STEREO" },
    { "Processeur léger : %d voix", "CPU LIGHT · %1 VOICES" },
    { "Processeur normal : %d voix", "CPU NORMAL · %1 VOICES" },
    { "Processeur au maximum : %d voix", "CPU MAX · %1 VOICES" },
    { "Pas de carte : pas de Lab", "NO CARD, NO LAB" },
    { "takotakt-lab.nds n'est pas sur la carte", "THE LAB IS NOT ON THE CARD" },
    { "TakoTakt Lab s'ouvre…", "OPENING TAKOTAKT LAB" },
    { "Pas assez de mémoire pour le Lab", "NOT ENOUGH MEMORY FOR THE LAB" },
    { "takotakt-lab.nds ne se lit pas", "THE LAB CAN'T BE READ" },
    { "Échec de l'écriture", "CAN'T WRITE ON THE CARD" },
    { "Projet reçu de %s", "A SONG FROM %1" },
    { "Projet reçu : Réglages › Ensemble", "A SONG CAME · SETUP, GROUP" },
    { "Projet reçu illisible (autre version)", "A SONG FROM ANOTHER VERSION" },
    { "« %s » reçu par %d DS", "%1 · RECEIVED BY %2" },
    { "Projet reçu par %d DS sur %d", "RECEIVED BY %1 OF %2" },
    { "Le morceau est dans l'Atelier", "THE SONG IS ON THE MAC" },
    { "L'Atelier ne sait pas le lire : mets-le à jour", "THE MAC APP NEEDS AN UPDATE" },
    { "Pas de Wi-Fi : Réglages › MIDI", "NO WI-FI · SEE SETUP, MIDI" },
    { "Choisis un réseau : Réglages › MIDI", "PICK A NETWORK · SETUP, MIDI" },
    { "Aucun Atelier : ouvre son onglet Wi-Fi", "NO MAC · OPEN ITS WI-FI TAB" },
    { "L'Atelier ne répond plus", "THE MAC STOPPED ANSWERING" },
    { "« %s » reçu du Mac", "%1 IS ON YOUR CARD" },
    { "Cette DS ne sait pas le lire", "THIS DS CAN'T READ IT" },
    { "La carte est pleine", "THE CARD IS FULL" },
    { "Rien n'est venu du Mac", "NOTHING CAME FROM THE MAC" },
    { "Choisis cette DS dans l'Atelier", "PICK THIS DS ON THE MAC" },
    { "Un morceau arrive du Mac", "A SONG IS COMING FROM THE MAC" },
    { "Quitte d'abord l'ensemble", "LEAVE THE GROUP FIRST" },
    { "Départ demandé au chef", "ASKED THE LEADER TO START" },
    { "Arrêt demandé au chef", "ASKED THE LEADER TO STOP" },
    { "Horloge externe : lance la lecture sur le Mac", "EXTERNAL CLOCK · PLAY ON THE MAC" },
    { "Arrêt à la mesure", "STOPS ON THE BAR" },
    { "Horloge externe : le tempo vient du Mac", "EXTERNAL CLOCK · THE MAC'S TEMPO" },
    { "Effacer les pas ? Appuie encore", "ERASE THE STEPS ? PRESS AGAIN" },
    { "%s effacé", "~1 ERASED" },
    { "Piste effacée", "TRACK ERASED" },
    { "Joue un accord au clavier MIDI", "PLAY A CHORD ON THE KEYBOARD" },
    { "Apprentissage fini", "DONE LEARNING" },
    { "Connecte d'abord le Wi-Fi (MIDI)", "JOIN THE WI-FI FIRST · MIDI" },
    { "Connecte d'abord le Wi-Fi", "JOIN THE WI-FI FIRST" },
    { "Tu mènes l'ensemble", "YOU LEAD THE GROUP" },
    { "La prise réseau refuse", "THE NETWORK SAYS NO" },
    { "Règle d'abord l'adresse du chef", "SET THE LEADER'S ADDRESS FIRST" },
    { "Miroir : écrit au chef…", "MIRROR · ASKING THE LEADER" },
    { "Écrit au chef…", "ASKING THE LEADER" },
    { "Envoi de « %s »", "SENDING %1" },
    { "Un miroir ne reçoit pas le projet", "A MIRROR DOESN'T GET THE SONG" },
    { "Aucun membre à qui l'envoyer", "NOBODY TO SEND IT TO" },
    { "Ouvrir le projet reçu ? Appuie encore", "OPEN THIS SONG ? PRESS AGAIN" },
    { "« %s » ouvert", "%1 OPENED" },
    { "Pas de carte : Ouvrir, ou Ignorer", "NO CARD · OPEN OR IGNORE" },
    { "« %s » gardé", "%1 KEPT" },
    { "Projet reçu ignoré", "SONG IGNORED" },
    { "Par la box : sur le Wi-Fi", "VIA THE BOX · ON THE WI-FI" },
    { "Sans box : DS à DS", "NO BOX · DS TO DS" },
    { "La radio sert à l'ensemble", "THE GROUP IS USING THE RADIO" },
    { "Envoi arrêté", "SENDING STOPPED" },
    { "Réception arrêtée", "RECEIVING STOPPED" },
    { "Son ici coupé quand un miroir suit", "SILENT HERE WITH A MIRROR" },
    { "Son ici, miroir ou pas", "SOUND HERE, MIRROR OR NOT" },
    { "Tu quitteras l'ensemble. Appuie encore", "YOU LEAVE THE GROUP. PRESS AGAIN" },
    { "L'envoi au Mac s'arrêtera. Appuie encore", "SENDING STOPS. PRESS AGAIN" },
    { "La réception s'arrêtera. Appuie encore", "RECEIVING STOPS. PRESS AGAIN" },
    { "La lecture s'arrêtera. Appuie encore", "PLAYING STOPS. PRESS AGAIN" },
    { "Les membres perdront le chef. Appuie encore", "THEY LOSE YOU. PRESS AGAIN" },
    { "Ensemble quitté", "YOU LEFT THE GROUP" },
    { "Wi-Fi toujours allumé", "WI-FI ALWAYS ON" },
    { "Wi-Fi en veille quand rien n'est en MIDI", "WI-FI RESTS WHEN MIDI IS UNUSED" },
    { "Pas de carte : rien d'enregistré", "NO CARD · NOTHING SAVED" },
    { "« %s » enregistré", "%1 SAVED" },
    { "Choisis un projet dans la liste", "PICK A SONG IN THE LIST" },
    { "Ouvrir ce projet ? Appuie encore", "OPEN IT ? PRESS AGAIN" },
    { "Projet illisible", "THIS SONG CAN'T BE READ" },
    { "Supprimer de la carte ? Appuie encore", "DELETE FROM THE CARD ? PRESS AGAIN" },
    { "Projet supprimé", "SONG DELETED" },
    { "Échec de la suppression", "CAN'T DELETE IT" },
    { "Nouveau projet vide ? Appuie encore", "AN EMPTY SONG ? PRESS AGAIN" },
    { "Nouveau projet", "NEW SONG" },
    { "Ouvrir la démo ? Appuie encore", "OPEN THE DEMO ? PRESS AGAIN" },
    { "Démo ouverte", "DEMO OPENED" },
    { "L'ensemble de %s est complet", "THE GROUP OF %1 IS FULL" },
    { "Rejoint %s…", "JOINING %1" },
    { "%s ne répond plus", "%1 STOPPED ANSWERING" },
    { "Impossible de rejoindre %s", "CAN'T JOIN %1" },
    { "Les autres samples ne tiennent pas", "THE OTHERS DON'T FIT" },
    { "Pas d'autre sample sur la carte", "NO OTHER SAMPLE ON THE CARD" },
    { "%s : octave %d", "~1 · OCTAVE %2" },
    { "Appris : %s", "LEARNED %1" },
    { "Suivante annulée", "NEXT SCENE CANCELLED" },
    { "« %s » joue telle quelle", "~1 IS AS YOU KEPT IT" },
    { "Retour à « %s » à la mesure", "BACK TO ~1 ON THE BAR" },
    { "Retour à « %s »", "BACK TO ~1" },
    { "Gardé dans « %s »", "KEPT IN ~1" },
    { "« %s » : ce qui joue", "~1 · WHAT PLAYS NOW" },
    { "Le set garde au moins une scène", "KEEP AT LEAST ONE SCENE" },
    { "Arrête la lecture pour supprimer une scène", "STOP TO DELETE A SCENE" },
    { "Supprimer cette scène ? Appuie encore", "DELETE THIS SCENE ? PRESS AGAIN" },
    { "Scène supprimée", "SCENE DELETED" },
    { "« %s » a ses accords", "~1 HAS ITS OWN CHORDS" },
    { "« %s » joue les accords %s", "~1 PLAYS CHORDS %2" },
    { "%s ne joue que les accords A", "~1 ONLY PLAYS CHORDS A" },
    { "Toutes les scènes ont les mêmes accords", "ALL SCENES HAVE THE SAME CHORDS" },
    { "« %s » est seule à les jouer", "ONLY ~1 PLAYS THESE CHORDS" },
    { "Tape encore, en mesure", "KEEP TAPPING, IN TIME" },
    { "Tempo : %d BPM", "TEMPO %1" },
    { "%d fûts sans leur sample", "%1 DRUMS MISS THEIR SAMPLE" },
    { "%d pistes sans leur sample", "%1 TRACKS MISS THEIR SAMPLE" },
    { "%s : sample absent de la carte", "~1 · SAMPLE NOT ON THE CARD" },
    { "%s : sample trop lourd", "~1 · SAMPLE TOO BIG" },
    { "%s : sample illisible", "~1 · SAMPLE CAN'T BE READ" },
    { "%s : second sample absent", "~1 · SAMPLE 2 IS MISSING" },
    { "%s : second sample trop lourd", "~1 · SAMPLE 2 IS TOO BIG" },
    { "%s : second sample illisible", "~1 · SAMPLE 2 CAN'T BE READ" },
    { "Des réglages : un fût prend un sample", "SETTINGS ONLY · DRUMS NEED A SAMPLE" },
    { "Trop lourd : %s Ko, il en reste %s Ko", "TOO BIG · %1 KB, %2 LEFT" },
    { "Pas assez de mémoire pour ce sample", "NOT ENOUGH MEMORY FOR IT" },
    { "Ce sample ne se lit pas", "THIS SAMPLE CAN'T BE READ" },
    { "%s Ko chargés, il en reste %s Ko", "%1 KB LOADED, %2 LEFT" },
    { "Nuage : joué d'un trait sur cette console", "CLOUD PLAYS STRAIGHT HERE" },
    { "Arrête la lecture pour l'écouter", "STOP TO HEAR IT" },
    { "Pas la place pour l'écouter : touche encore", "NO ROOM TO HEAR IT · TAP AGAIN" },
    { "Arrête la lecture d'abord", "STOP PLAYING FIRST" },
    { "Renommé : enregistre le projet", "RENAMED · SAVE THE SONG" },
    { "Renommé", "RENAMED" },
    { "La liste est pleine", "THE LIST IS FULL" },
    { "Copié", "COPIED" },
    { "Son supprimé", "SOUND DELETED" },
    { "Aucun son du Lab ne correspond", "NO LAB SOUND MATCHES" },
    { "Miroir quitté : le projet est à toi", "MIRROR LEFT · THE SONG IS YOURS" },
    { "Miroir de %s · SELECT tenu : quitter", "MIRROR OF %1 · HOLD SELECT TO LEAVE" },
    { "%s rétablie à la mesure", "~1 BACK ON THE BAR" },
    { "%s rétabli à la mesure", "~1 BACK ON THE BAR" },
    { "%s coupée à la mesure", "~1 OUT ON THE BAR" },
    { "%s coupé à la mesure", "~1 OUT ON THE BAR" },
    { "%s : retour annulé", "~1 STAYS OUT" },
    { "%s : coupure annulée", "~1 STAYS IN" },
    { "%s coupée", "~1 MUTED" },
    { "%s coupé", "~1 MUTED" },
    { "%s rétablie", "~1 IS BACK" },
    { "%s rétabli", "~1 IS BACK" },
    { "Le nom est complet", "THE NAME IS FULL" },
    { "%d pas : le motif se répète", "%1 STEPS · THE PATTERN REPEATS" },
    { "%d pas", "%1 STEPS" },
    { "La page suit la lecture", "THE PAGE FOLLOWS THE SONG" },
    { "La page reste, la lecture continue", "THE PAGE STAYS, THE SONG GOES ON" },
    { "Wi-Fi rallumé : le projet se sert du MIDI", "WI-FI ON · THE SONG USES MIDI" },
    { "Wi-Fi en veille : rien n'est en MIDI", "WI-FI RESTS · NO MIDI IN USE" },
    { "Mac : %s", "MAC %1" },
    { "%s majeur", "%1 MAJOR" }, { "%s mineur", "%1 MINOR" }, { "%s dorien", "%1 DORIAN" }, { "%s phrygien", "%1 PHRYGIAN" },
    { "%s lydien", "%1 LYDIAN" }, { "%s mixolyd.", "%1 MIXOLYD" }, { "%s min.harm.", "%1 HARM MIN" },
    { "Étiquette : %s", "TAG · ~1" },
    { "Fin du set", "END OF THE SET" },
    // (d'une machine forte : la DS ne les dit que comme miroir)
    { "Un rendu est déjà en cours", "ALREADY RENDERING" },
    { "La carte refuse le fichier", "CAN'T WRITE ON THE CARD" },
    { "Pas de partage ici", "NO SHARING HERE" },
    { "%s.wav est rendu", "%1.WAV IS READY" },
    { "Glisse vers le Lab : %s", "SWIPE TO THE LAB · %1" },
    { "Rendu annulé", "RENDER CANCELLED" },
    { "Un sample a changé : à refaire", "A SAMPLE CHANGED · START AGAIN" },
    { "La carte est pleine ou absente", "THE CARD IS FULL OR MISSING" },
    { "Radio refusée", "THE RADIO SAYS NO" },
    { "Pas en mode DSi", "NOT IN DSI MODE" },
};

#define NB(t) ((int)(sizeof(t) / sizeof((t)[0])))

static int chercher_rang(const char *fr)
{
    int a = 0, b = NB(MOTS) - 1;
    while (a <= b)
    {
        int m = (a + b) / 2, d = strcmp(fr, MOTS[m].fr);
        if (!d)
            return m;
        if (d < 0)
            b = m - 1;
        else
            a = m + 1;
    }
    return -1;
}

static const char *chercher(const char *fr)
{
    const int m = chercher_rang(fr);
    return m < 0 ? NULL : MOTS[m].en;
}

// Une page redemande les mêmes mots trente fois par seconde : le rang de chacun se retient, d'après l'adresse du texte (et celle de ce pour
// quoi on le demande). Le texte est relu : à la même adresse, il a pu changer.
#define VUS 64
static struct
{
    const char *fr, *pour;
    int32_t rang;
} DEJA[VUS];

static bool dit_bien(const char *cle, const char *fr)
{
    while (*fr && *cle == *fr)
    {
        cle++;
        fr++;
    }
    return !*fr && (!*cle || *cle == '|');
}

#ifdef ESSAI_HOTE
// Les textes demandés qui ne sont pas dans la table, chacun une fois : l'essai les montre. (Un nom de scène à l'utilisateur y a sa place,
// un mot de l'interface non.)
char textes_manques[64][48];
static void manque(const char *s)
{
    bool minuscules = false;
    for (const char *p = s; *p && !strchr("0123456789+-", *s); p++)
        minuscules |= *p >= 'a' && *p <= 'z';
    for (int i = 0; minuscules && i < 64; i++)
    {
        if (!strncmp(textes_manques[i], s, 47))
            return;
        if (!textes_manques[i][0])
        {
            snprintf(textes_manques[i], 48, "%s", s);
            return;
        }
    }
}
#endif

const char *dire_pour(const char *fr, const char *pour)
{
    if (!fr)
        return "";
    const unsigned k = ((unsigned)(uintptr_t)fr ^ (unsigned)(uintptr_t)fr >> 6 ^ (unsigned)(uintptr_t)pour) % VUS;
    if (DEJA[k].fr == fr && DEJA[k].pour == pour && dit_bien(MOTS[DEJA[k].rang].fr, fr))
        return MOTS[DEJA[k].rang].en;
    char cle[48];
    int rang = -1;
    if (pour && snprintf(cle, sizeof(cle), "%s|%s", fr, pour) < (int)sizeof(cle))
        rang = chercher_rang(cle);
    if (rang < 0)
        rang = chercher_rang(fr);
#ifdef ESSAI_HOTE
    if (rang < 0)
        manque(fr);
#endif
    if (rang < 0)
        return fr;
    DEJA[k].fr = fr;
    DEJA[k].pour = pour;
    DEJA[k].rang = rang;
    return MOTS[rang].en;
}

const char *dire(const char *fr)
{
    return dire_pour(fr, NULL);
}

void dire_valeur(char *vers, int taille, const char *fr, const char *pour)
{
    const char *en = dire_pour(fr, pour);
    if (en != fr)
    {
        snprintf(vers, (size_t)taille, "%s", en);
        return;
    }
    // « G 12 », « D 12 » : à gauche, à droite
    if ((fr[0] == 'G' || fr[0] == 'D') && fr[1] == ' ' && fr[2] >= '0' && fr[2] <= '9')
    {
        snprintf(vers, (size_t)taille, "%c%s", fr[0] == 'G' ? 'L' : 'R', fr + 2);
        return;
    }
    // Un nombre et son unité, qui ne s'écrit pas ; sauf les milliers (« 3,2k » : 3.2K) et les secondes (« 1,2s » : 1.2S)
    const char *p = fr;
    int n = 0;
    if (*p == '+' || *p == '-')
        vers[n++] = *p++;
    if (*p < '0' || *p > '9')
    {
        snprintf(vers, (size_t)taille, "%s", fr);
        return;
    }
    for (; n < taille - 2 && ((*p >= '0' && *p <= '9') || *p == ',' || *p == '/' || *p == '.'); p++)
        vers[n++] = *p == ',' ? '.' : *p;
    while (*p == ' ')
        p++;
    static const char *const UNITES[] = { "", "ms", "Hz", "c", "%", "pas", "BPM", "temps", "oct.", "voix", "dt", "grains", "cycle", "cycles", "/s" };
    for (int i = 0; i < NB(UNITES); i++)
        if (!strcmp(p, UNITES[i]))
        {
            vers[n] = 0;
            return;
        }
    if (!strcmp(p, "k") || !strcmp(p, "kHz"))
        snprintf(vers + n, (size_t)(taille - n), "K");
    else if (!strcmp(p, "s"))
        snprintf(vers + n, (size_t)(taille - n), "S");
    else
        snprintf(vers, (size_t)taille, "%s", fr);
}

// `s` suit-il le modèle `m` ? Rend ce que prennent ses %s et ses %d. Un message coupé (`court`) suit un modèle dont il a le début.
#define PRISES 4
typedef struct { const char *de; int n; } prise_t;
static bool suit(const char *m, const char *s, prise_t *q, int nq, bool court)
{
    while (*m)
    {
        if (*m == '%' && (m[1] == 's' || m[1] == 'd'))
        {
            const bool chiffres = m[1] == 'd';
            m += 2;
            if (nq == PRISES)
                return false;
            for (int n = 0;; n++)
            {
                q[nq] = (prise_t){ s, n };
                if (n && suit(m, s + n, q, nq + 1, court))
                    return true;
                if (!s[n] || (chiffres && !((s[n] >= '0' && s[n] <= '9') || (s[n] == '-' && !n))))
                    return false;
            }
        }
        if (!*s)
            return court;
        if (*m++ != *s++)
            return false;
    }
    return !*s;
}

void dire_message(char *vers, int taille, const char *fr, int coupe)
{
    // Entier d'abord ; puis, s'il a été coupé, le modèle dont il a le plus long début
    int lui = -1, mieux = 7;
    prise_t q[PRISES];
    for (int i = 0; i < NB(MESSAGES) && lui < 0; i++)
        if (suit(MESSAGES[i].fr, fr, q, 0, false))
            lui = i;
    if (lui < 0 && (int)strlen(fr) >= coupe - 3)
        for (int i = 0; i < NB(MESSAGES); i++)
        {
            const int debut = (int)strcspn(MESSAGES[i].fr, "%");
            if (debut > mieux && suit(MESSAGES[i].fr, fr, q, 0, true))
            {
                lui = i;
                mieux = debut;
            }
        }
    if (lui >= 0)
    {
        for (int k = 0; k < PRISES; k++)
            q[k] = (prise_t){ "", 0 };
        suit(MESSAGES[lui].fr, fr, q, 0, mieux > 7);
        int n = 0;
        for (const char *e = MESSAGES[lui].en; *e && n < taille - 1; e++)
        {
            if ((*e != '%' && *e != '~') || e[1] < '1' || e[1] > '4')
            {
                vers[n++] = *e;
                continue;
            }
            char nom[48];
            const prise_t *p = &q[e[1] - '1'];
            snprintf(nom, sizeof(nom), "%.*s", p->n, p->de);
            n += snprintf(vers + n, (size_t)(taille - n), "%s", *e == '~' ? dire(nom) : nom);
            if (n >= taille)
                n = taille - 1;
            e++;
        }
        vers[n] = 0;
        return;
    }
    snprintf(vers, (size_t)taille, "%s", fr);
}

void dire_tout(char *vers, int taille, const char *fr)
{
    const char *en = chercher(fr);
    if (!en)
        dire_message(vers, taille, fr, 1 << 20);
    else
        snprintf(vers, (size_t)taille, "%s", en);
}

#ifdef ESSAI_HOTE
int textes_essai(int i, const char **fr, const char **en)
{
    if (i < NB(MOTS))
    {
        *fr = MOTS[i].fr;
        *en = MOTS[i].en;
        return 1;
    }
    i -= NB(MOTS);
    if (i >= NB(MESSAGES))
        return 0;
    *fr = MESSAGES[i].fr;
    *en = MESSAGES[i].en;
    return 2;
}
#endif
