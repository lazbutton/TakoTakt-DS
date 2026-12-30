# TakoTakt DS : la ROM.
#
#   make                        crée takotakt.nds
#   open -a melonDS takotakt.nds
#   make -C essais              essais du cœur sur le Mac
#   make clean
#
# Ne pas mettre de commentaire « # » au bout des lignes de réglage : make
# garderait les espaces dans la valeur.

BLOCKSDS	?= /opt/wonderful/thirdparty/blocksds/core

# make BANC=1 : takotakt-banc.nds, le banc du moteur (source/ds/banc.c).
# make MESURE=1 : takotakt-mesure1.nds, la démo en un seul instrument lancée
# au démarrage, la page Réglages ouverte (mesure du processeur) ; MESURE=2 :
# takotakt-mesure2.nds, la démo telle quelle ; MESURE=3 : takotakt-mesure3.nds,
# la démo sans son ici, comme quand un miroir la joue (Réglages › Ensemble ›
# Son ici éteint) ; MESURE=4 : takotakt-mesure4.nds, le projet en cours de la
# carte (CARTE=<dossier> outils/mesurer.sh takotakt-mesure4.nds : celle d'un
# iPhone, ses samples compris) ; MESURE=5 : takotakt-mesure5.nds, le même,
# envoyé à l'Atelier par le Wi-Fi de melonDS (l'app en essai, ATELIER_WIFI=5019,
# doit l'attendre) ; MESURE=6 : takotakt-mesure6.nds, qui attend un morceau de
# l'Atelier (mac/app/outils/envoyer.ts). Chaque valeur a sa ROM et son dossier build/ : les objets
# ne dépendent pas des options de compilation, une ROM commune garderait la
# mesure d'avant.
# make RADIO=1 : la ROM d'essai takotakt-radio.nds, où la veille du Wi-Fi
# éteint aussi la radio (voir reseau.c). Son propre dossier build/.
# make SAUTS=1 : takotakt-sauts.nds, la ROM d'essai qui passe au Lab toute
# seule, et le Lab de même (make -C labo SAUTS=1) : outils/sauts.sh.
ifeq ($(BANC),1)
NAME		:= takotakt-banc
GAME_TITLE	:= TakoTakt banc
GAME_SUBTITLE	:= Mesure du moteur
DEFINES		:= -DBANC
else ifneq ($(MESURE),)
NAME		:= takotakt-mesure$(MESURE)
GAME_TITLE	:= TakoTakt mesure $(MESURE)
GAME_SUBTITLE	:= Demo lancee au demarrage
# Un port à elles : l'Atelier de tous les jours tient peut-être 5009.
DEFINES		:= -DMESURE=$(MESURE) -DPORT_COLIS=5019
else ifeq ($(RADIO),1)
NAME		:= takotakt-radio
GAME_TITLE	:= TakoTakt radio
GAME_SUBTITLE	:= Essai : radio eteinte en veille
DEFINES		:= -DRADIO_ETEINTE
else ifeq ($(SAUTS),1)
NAME		:= takotakt-sauts
GAME_TITLE	:= TakoTakt sauts
GAME_SUBTITLE	:= Essai : aller et retour au Lab
DEFINES		:= -DESSAI_SAUTS
else
NAME		:= takotakt
GAME_TITLE	:= TakoTakt
GAME_SUBTITLE	:= Synthe, accords, sequenceur
endif
GAME_AUTHOR	:= BlocksDS

# Les sons de TakoTakt Lab : le lecteur de sample et le fichier .son.
DEFINES		+= -DSAMPLES

GAME_ICON	:= icon.gif

SOURCEDIRS	:= source

# Le son (maxmod) et le Wi-Fi (dswifi) tournent en partie sur l'ARM7 :
# il faut le cœur ARM7 qui a les deux.
ARM7ELF		:= $(BLOCKSDS)/sys/arm7/main_core/arm7_dswifi_maxmod.elf
LIBS		:= -ldswifi9 -lmm9 -lnds9
LIBDIRS		:= $(BLOCKSDS)/libs/dswifi \
		   $(BLOCKSDS)/libs/maxmod \
		   $(BLOCKSDS)/libs/libnds

include $(BLOCKSDS)/sys/default_makefiles/rom_arm9/Makefile

# Le make de macOS (3.81) prend la première règle qui convient (%.c) et non
# %.arm.c : les fichiers .arm.c seraient compilés en Thumb. On force le mode
# ARM (le dernier -marm l'emporte sur le -mthumb des options communes).
$(BUILDDIR)/%.arm.c.o: CFLAGS += -marm -mlong-calls -mfp16-format=ieee

# La ROM ne dépend d'elle-même que du programme : une icône changée seule
# (python3 outils/icone.py) ne la referait pas.
$(ROM): $(GAME_ICON)

# La mémoire rapide des données (DTCM, 16 Ko) : 6 Ko pour les données au
# lieu de 4 (BlocksDS en prend 1,5 ; le son y met ses voix et ses tables les
# plus lues : RAPIDE, commun.h ; 5 968 octets sur 6 144). La pile y garde
# 7,5 Ko : le calcul du son en prend 4 au plus profond (une voix à sample),
# par-dessus l'interface qui dessine. Au-delà, elle continue dans le haut de la
# mémoire principale, que le tas n'atteint pas : SAMPLES_OCTETS_MAX (sample.h)
# lui en laisse près d'un million d'octets.
LDFLAGS += -Wl,--defsym=__dtcm_data_size=6144
