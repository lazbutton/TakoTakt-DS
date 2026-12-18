# Essais sur le Mac : make -C essais
#
#   essais     le cœur (synthé, accords, séquenceur, MIDI réseau, projets)
#   interface  toute l'application sur une fausse DS (essais/captures/)
#
# (Le cœur et l'interface ne dépendent de la DS que par libnds, que le banc
# remplace : essais/hote/nds.h et essais/faux_ds.c.)

COEUR := ../source/coeur
DS := ../source/ds
SRC_COEUR := $(COEUR)/synthe.c $(COEUR)/rendu.itcm.arm.c $(COEUR)/accords.c \
             $(COEUR)/projet.c $(COEUR)/sequenceur.c $(COEUR)/rtpmidi.c $(COEUR)/batterie.arm.c \
             $(COEUR)/ensemble.c
OPTIONS := -std=gnu11 -O1 -g -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations \
           -fsanitize=address,undefined -fno-sanitize-recover=undefined -DESSAI_HOTE

tout: essais interface
	./essais
	mkdir -p captures && ./interface

essais: essais.c $(SRC_COEUR) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -o $@ essais.c $(SRC_COEUR) -lm

interface: interface.c faux_ds.c png.c faux_ds.h hote/nds.h $(SRC_COEUR) $(wildcard $(COEUR)/*.h) \
           $(DS)/ui.c $(DS)/dessin.c $(DS)/images.c $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -Ihote -o $@ interface.c faux_ds.c png.c $(SRC_COEUR) $(DS)/ui.c $(DS)/dessin.c \
		$(DS)/images.c -lm

clean:
	rm -rf essais interface demo.wav batterie.wav captures *.dSYM

.PHONY: tout clean
