# Essais sur le Mac : make -C essais
#
#   essais     le cœur (synthé, accords, séquenceur, MIDI réseau, projets) ;
#              « ./essais prereglages » écrit chaque préréglage en WAV (prereglages/)
#   carte      source/ds/stockage.c sur un dossier du Mac (essais/carte-essai/)
#   interface  toute l'application sur une fausse DS (essais/captures/)
#
# (Le cœur et l'interface ne dépendent de la DS que par libnds, que le banc
# remplace : essais/hote/nds.h et essais/faux_ds.c ; la carte, par
# essais/hote/fat.h et essais/carte.c.)

COEUR := ../source/coeur
DS := ../source/ds
SRC_COEUR := $(COEUR)/synthe.c $(COEUR)/rendu.itcm.arm.c $(COEUR)/accords.c \
             $(COEUR)/projet.c $(COEUR)/sequenceur.c $(COEUR)/rtpmidi.c $(COEUR)/batterie.arm.c \
             $(COEUR)/ensemble.c $(COEUR)/envoi.c
OPTIONS := -std=gnu11 -O1 -g -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations \
           -fsanitize=address,undefined -fno-sanitize-recover=undefined -DESSAI_HOTE

tout: essais carte interface
	./essais
	./carte
	mkdir -p captures && ./interface

essais: essais.c $(SRC_COEUR) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -o $@ essais.c $(SRC_COEUR) -lm

carte: carte.c hote/fat.h hote/nds.h $(DS)/stockage.c $(SRC_COEUR) $(wildcard $(COEUR)/*.h) $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -Ihote -o $@ carte.c $(DS)/stockage.c $(SRC_COEUR) -lm

interface: interface.c faux_ds.c png.c faux_ds.h hote/nds.h $(SRC_COEUR) $(wildcard $(COEUR)/*.h) \
           $(DS)/ui.c $(DS)/dessin.c $(DS)/images.c $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -Ihote -o $@ interface.c faux_ds.c png.c $(SRC_COEUR) $(DS)/ui.c $(DS)/dessin.c \
		$(DS)/images.c -lm

clean:
	rm -rf essais carte interface demo.wav batterie.wav prereglages captures carte-essai *.dSYM

.PHONY: tout clean
