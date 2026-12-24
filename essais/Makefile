# Essais sur le Mac : make -C essais
#
#   essais     le cœur (synthé, accords, séquenceur, MIDI réseau, projets) ;
#              « ./essais prereglages » écrit chaque préréglage en WAV (prereglages/)
#              « ./essais tekno » écrit quatre projets de tekno (tekno-N.sds) et huit mesures de chacun (tekno-N.wav)
#   carte      source/ds/stockage.c sur un dossier du Mac (essais/carte-essai/)
#   interface  toute l'application sur une fausse DS (essais/captures/)
#   liste      le même essai, avec la liste de dessin de l'app iPhone à la place de dessin.c
#              (ios/TakoTaktDS/liste.c) : à chaque image, la liste rejouée en pixels redonne l'écran
#   iphone     l'app de l'iPhone sans sa coque Swift (ios/TakoTaktDS/*.c)
#   trois_ds   la version 3DS sans libctru (3ds/source/, sauf materiel.c)
#
# (Le cœur et l'interface ne dépendent de la DS que par libnds, que le banc
# remplace : essais/hote/nds.h et essais/faux_ds.c ; la carte, par
# essais/hote/fat.h et essais/carte.c. L'app de l'iPhone, ios/TakoTaktDS/,
# rend cette fausse libnds vraie : elle ne va pas avec faux_ds.c.)

COEUR := ../source/coeur
DS := ../source/ds
IOS := ../ios/TakoTaktDS
SRC_COEUR := $(COEUR)/synthe.c $(COEUR)/rendu.itcm.arm.c $(COEUR)/accords.c \
             $(COEUR)/projet.c $(COEUR)/sequenceur.c $(COEUR)/rtpmidi.c $(COEUR)/batterie.arm.c \
             $(COEUR)/ensemble.c $(COEUR)/envoi.c
OPTIONS := -std=gnu11 -O1 -g -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations \
           -fsanitize=address,undefined -fno-sanitize-recover=undefined -DESSAI_HOTE

tout: essais carte interface liste iphone trois_ds
	./essais
	./carte
	mkdir -p captures && ./interface
	./liste
	./iphone
	./trois_ds

essais: essais.c $(SRC_COEUR) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -o $@ essais.c $(SRC_COEUR) -lm

carte: carte.c hote/fat.h hote/nds.h $(DS)/stockage.c $(SRC_COEUR) $(wildcard $(COEUR)/*.h) $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -Ihote -o $@ carte.c $(DS)/stockage.c $(SRC_COEUR) -lm

# La pile et la boucle fermée du Lab (synthé compilé avec LABO, 32 voix) ;
# pile_temoin, le même sans LABO, donne le son de TakoTakt DS à retrouver.
SRC_PILE := $(COEUR)/synthe.c $(COEUR)/rendu.itcm.arm.c $(COEUR)/batterie.arm.c
pile: pile.c $(SRC_PILE) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -o pile_temoin pile.c $(SRC_PILE) -lm
	./pile_temoin > pile_temoin.txt
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -DLABO -o $@ pile.c $(SRC_PILE) -lm

essai_pile: pile
	./pile

tout: essai_pile
clean: clean_pile
clean_pile:
	rm -rf pile pile_temoin pile_temoin.txt
.PHONY: essai_pile clean_pile

interface: interface.c faux_ds.c png.c faux_ds.h hote/nds.h $(SRC_COEUR) $(wildcard $(COEUR)/*.h) \
           $(DS)/ui.c $(DS)/dessin.c $(DS)/images.c $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -Ihote -o $@ interface.c faux_ds.c png.c $(SRC_COEUR) $(DS)/ui.c $(DS)/dessin.c \
		$(DS)/images.c -lm

liste: interface.c faux_ds.c png.c faux_ds.h hote/nds.h $(SRC_COEUR) $(wildcard $(COEUR)/*.h) \
       $(DS)/ui.c $(IOS)/liste.c $(DS)/dessin.c $(DS)/images.c $(wildcard $(DS)/*.h) $(wildcard $(IOS)/*.h)
	cc $(OPTIONS) -Ihote -o $@ interface.c faux_ds.c png.c $(SRC_COEUR) $(DS)/ui.c $(IOS)/liste.c \
		$(DS)/images.c -lm

iphone: iphone.c png.c faux_ds.h $(IOS)/console.c $(IOS)/son.c $(IOS)/reseau_iphone.c $(IOS)/maj.c $(wildcard $(IOS)/*.h) hote/nds.h hote/fat.h \
        $(SRC_COEUR) $(wildcard $(COEUR)/*.h) $(DS)/ui.c $(IOS)/liste.c $(DS)/dessin.c $(DS)/images.c $(DS)/stockage.c \
        $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -Ihote -o $@ iphone.c png.c $(IOS)/console.c $(IOS)/son.c $(IOS)/reseau_iphone.c $(IOS)/maj.c $(SRC_COEUR) \
		$(DS)/ui.c $(IOS)/liste.c $(DS)/images.c $(DS)/stockage.c -lm

TROIS := ../3ds/source
trois_ds: trois_ds.c png.c faux_ds.h $(wildcard $(TROIS)/*.[ch]) $(IOS)/reseau_iphone.c hote/nds.h hote/fat.h \
          $(SRC_COEUR) $(wildcard $(COEUR)/*.h) $(DS)/ui.c $(DS)/dessin.c $(DS)/images.c $(DS)/stockage.c \
          $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -Ihote -Dmain=console_main -c -o trois_ds_console.o $(TROIS)/console.c
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -D__3DS__ -Ihote -include $(TROIS)/console.h -c -o trois_ds_reseau.o $(IOS)/reseau_iphone.c
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -Ihote -o $@ trois_ds.c png.c trois_ds_console.o trois_ds_reseau.o \
		$(TROIS)/son.c $(TROIS)/agrandir.c $(SRC_COEUR) $(DS)/ui.c $(DS)/dessin.c $(DS)/images.c $(DS)/stockage.c -lm

clean:
	rm -rf essais carte interface liste iphone trois_ds trois_ds_*.o trois-ds-essai demo.wav batterie.wav tekno*.wav tekno*.sds prereglages captures carte-essai iphone-essai iphone-chef *.dSYM

.PHONY: tout clean
