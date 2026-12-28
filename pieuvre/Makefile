# TakoTakt avec la pieuvre : la ROM. L'interface est ici (source/), tout le reste se compile en place, depuis ../source.
#
#   make -C pieuvre             takotakt-pieuvre.nds
#   make -C pieuvre MESURE=2    takotakt-pieuvre-mesure2.nds : la démo lancée au démarrage, pour lire la charge et la mémoire
#                               (outils/mesurer.sh). 1, 3, 4, 5, SAUTS=1 : comme dans le Makefile de la racine, qui les explique.
#   make -C pieuvre/essais      les essais, sur le Mac
#   make -C pieuvre clean
#
# Ne pas mettre de commentaire « # » au bout des lignes de réglage : make garderait les espaces dans la valeur.
BLOCKSDS	?= /opt/wonderful/thirdparty/blocksds/core

ifneq ($(MESURE),)
NAME		:= takotakt-pieuvre-mesure$(MESURE)
GAME_TITLE	:= Pieuvre mesure $(MESURE)
GAME_SUBTITLE	:= Demo lancee au demarrage
DEFINES		:= -DMESURE=$(MESURE)
else ifeq ($(SAUTS),1)
NAME		:= takotakt-pieuvre-sauts
GAME_TITLE	:= Pieuvre sauts
GAME_SUBTITLE	:= Essai : aller et retour au Lab
DEFINES		:= -DESSAI_SAUTS
else
NAME		:= takotakt-pieuvre
GAME_TITLE	:= TakoTakt pieuvre
GAME_SUBTITLE	:= Synthe, accords, sequenceur
endif
GAME_AUTHOR	:= BlocksDS
GAME_ICON	:= ../icon.gif

# Les sons de TakoTakt Lab : le lecteur de sample et le fichier .son.
DEFINES		+= -DSAMPLES

# Tout ../source, sauf l'interface d'aujourd'hui et son dessin : leurs remplaçants sont dans source/ui.
SOURCEDIRS	:= source
SOURCES_C	:= $(filter-out ../source/ds/ui.c ../source/ds/dessin.c,$(shell find ../source -name '*.c'))

# Le son (maxmod) et le Wi-Fi (dswifi) tournent en partie sur l'ARM7 : il faut le cœur ARM7 qui a les deux.
ARM7ELF		:= $(BLOCKSDS)/sys/arm7/main_core/arm7_dswifi_maxmod.elf
LIBS		:= -ldswifi9 -lmm9 -lnds9
LIBDIRS		:= $(BLOCKSDS)/libs/dswifi $(BLOCKSDS)/libs/maxmod $(BLOCKSDS)/libs/libnds

# Un cran de plus, pour que les objets de ../source restent dans le dossier de cette ROM.
override BUILDDIR := build/$(NAME)/objets
include $(BLOCKSDS)/sys/default_makefiles/rom_arm9/Makefile

# Comme à la racine : le make de macOS prendrait la règle %.c pour les .arm.c, et les compilerait en Thumb.
$(BUILDDIR)/%.arm.c.o: CFLAGS += -marm -mlong-calls
$(ROM): $(GAME_ICON)

# La mémoire rapide des données : la même que celle de la racine, qui dit pourquoi.
LDFLAGS += -Wl,--defsym=__dtcm_data_size=6144
